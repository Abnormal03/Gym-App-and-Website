const prismaModule = require('../config/prisma');
const prisma = prismaModule.prisma || prismaModule;
const { AppError } = require('../utils/errors');
const { toId, adminGymIds, assertAdminOwnsGym } = require('../utils/scope');
const { toMoney } = require('../utils/money');
const { getNumberSetting, setSetting } = require('./platformSetting.service');

const calculateSaasFee = async (gross) => {
    const percent = await getNumberSetting('SAAS_PAYOUT_FEE_PERCENT');
    if (percent < 0 || percent > 100) throw new AppError('VALIDATION', 'Invalid SaaS payout fee percentage');
    return toMoney(Number(gross) * percent / 100);
};
const getPayoutFeePolicy = async () => ({ saasPercent: await getNumberSetting('SAAS_PAYOUT_FEE_PERCENT') });
const updatePayoutFeePolicy = async (saasPercent) => {
    const value = Number(saasPercent);
    if (!Number.isFinite(value) || value < 0 || value > 100) throw new AppError('VALIDATION', 'SaaS payout fee percentage must be between 0 and 100');
    await setSetting('SAAS_PAYOUT_FEE_PERCENT', value);
    return { saasPercent: value };
};

/** E-45: Provider earnings summary per gym + ledger */
const getMyEarnings = async (auth) => {
    const providerId = auth.providerId;

    const earnings = await prisma.earning.findMany({
        where: { providerId },
        include: {
            gym: { select: { id: true, name: true } },
            session: { select: { id: true, startsAt: true } },
        },
        orderBy: { createdAt: 'desc' },
    });

    const gymMap = new Map();

    for (const e of earnings) {
        if (!gymMap.has(e.gymId)) {
            gymMap.set(e.gymId, {
                gymId: e.gymId,
                gymName: e.gym?.name || 'Unknown Gym',
                available: 0,
                requested: 0,
                paid: 0,
            });
        }
        const b = gymMap.get(e.gymId);
        const amount = Number(e.amount);
        if (e.status === 'AVAILABLE') b.available = toMoney(b.available + amount);
        else if (e.status === 'REQUESTED') b.requested = toMoney(b.requested + amount);
        else if (e.status === 'PAID') b.paid = toMoney(b.paid + amount);
    }

    const balances = Array.from(gymMap.values());

    const ledger = earnings.map((e) => ({
        id: e.id,
        amount: Number(e.amount),
        status: e.status,
        gymId: e.gymId,
        gymName: e.gym?.name || null,
        sessionId: e.sessionId,
        orderItemId: e.orderItemId,
        payoutRequestId: e.payoutRequestId,
        createdAt: e.createdAt,
    }));

    return { balances, ledger, payoutFeePolicy: await getPayoutFeePolicy() };
};

const normalizePayoutDestination = (input) => {
    const payoutMethod = input?.payoutMethod;
    const payoutAccountName = typeof input?.payoutAccountName === 'string' ? input.payoutAccountName.trim() : '';
    const payoutAccountNumber = typeof input?.payoutAccountNumber === 'string' ? input.payoutAccountNumber.trim() : '';
    const payoutBankName = typeof input?.payoutBankName === 'string' ? input.payoutBankName.trim() : '';
    if (!['BANK_TRANSFER', 'TELEBIRR'].includes(payoutMethod)) {
        throw new AppError('VALIDATION', 'Choose bank transfer or Telebirr for the payout destination');
    }
    if (payoutAccountName.length < 2 || payoutAccountName.length > 120) {
        throw new AppError('VALIDATION', 'Payout account name must be between 2 and 120 characters');
    }
    if (payoutAccountNumber.length < 4 || payoutAccountNumber.length > 80) {
        throw new AppError('VALIDATION', 'Payout account number must be between 4 and 80 characters');
    }
    if (payoutMethod === 'BANK_TRANSFER' && (payoutBankName.length < 2 || payoutBankName.length > 120)) {
        throw new AppError('VALIDATION', 'Bank name must be between 2 and 120 characters');
    }
    return {
        payoutMethod,
        payoutAccountName,
        payoutAccountNumber,
        payoutBankName: payoutMethod === 'BANK_TRANSFER' ? payoutBankName : null,
    };
};

/** E-46: Provider requests ALL available earnings for a gym and supplies a payout destination */
const requestPayout = async (auth, input) => {
    const gymId = toId(input?.gymId, 'gymId');
    const destination = normalizePayoutDestination(input);
    const providerId = auth.providerId;

    return prisma.$transaction(async (tx) => {
        // Lock provider row
        await tx.$queryRaw`
            SELECT "id" FROM "Provider" WHERE "id" = ${providerId} FOR UPDATE
        `;
        const provider = await tx.provider.findUnique({
            where: { id: providerId },
            select: { gymId: true, type: true },
        });
        if (!provider) throw new AppError('NOT_FOUND', 'Provider not found');

        const available = await tx.earning.findMany({
            where: {
                providerId,
                gymId,
                status: 'AVAILABLE',
            },
        });

        if (available.length === 0) {
            throw new AppError('BALANCE_TOO_LOW', 'No available earnings for payout at this gym');
        }

        const sum = available.reduce((acc, e) => acc + Number(e.amount), 0);
        const totalAmount = toMoney(sum);
        const saasFeeAmount = await calculateSaasFee(totalAmount);
        const netAmount = toMoney(totalAmount - saasFeeAmount);

        if (totalAmount <= 0) {
            throw new AppError('BALANCE_TOO_LOW', 'No available earnings for payout at this gym');
        }

        const payoutRequest = await tx.payoutRequest.create({
            data: {
                providerId,
                gymId,
                amount: totalAmount,
                saasFeeAmount,
                netAmount,
                status: 'PENDING',
                payoutRoute: 'SUPER_ADMIN',
                ...destination,
            },
        });

        await tx.earning.updateMany({
            where: {
                id: { in: available.map((e) => e.id) },
            },
            data: {
                status: 'REQUESTED',
                payoutRequestId: payoutRequest.id,
            },
        });

        return payoutRequest;
    });
};

/** E-47: Provider payout history */
const getMyPayouts = async (auth) => {
    const providerId = auth.providerId;

    return prisma.payoutRequest.findMany({
        where: { providerId },
        include: {
            gym: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
    });
};

/** E-62: Admin lists payout requests across owned gyms */
const getAdminPayouts = async (auth, { status, gymId }) => {
    const ownedGymIds = await adminGymIds(auth.adminId);
    if (ownedGymIds.length === 0) return [];

    let targetGymIds = ownedGymIds;
    if (gymId) {
        const id = toId(gymId, 'gymId');
        await assertAdminOwnsGym(auth.adminId, id);
        targetGymIds = [id];
    }

    const where = {
        gymId: { in: targetGymIds },
        payeeType: 'GYM',
    };

    if (status) {
        const validStatuses = ['PENDING', 'PAID', 'REJECTED'];
        if (!validStatuses.includes(status)) {
            throw new AppError('VALIDATION', `Invalid status ${status}`);
        }
        where.status = status;
    }

    return prisma.payoutRequest.findMany({
        where,
        include: {
            provider: {
                select: {
                    id: true,
                    name: true,
                    type: true,
                    email: true,
                    phone: true,
                    sharePercent: true,
                },
            },
            gym: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
    });
};

/** E-63: Admin marks payout request paid */
const markPayoutPaid = async (auth, payoutIdParam, { method, reference }) => {
    const payoutRequestId = toId(payoutIdParam, 'payoutRequestId');

    const validMethods = ['CASH', 'BANK_TRANSFER', 'TELEBIRR', 'OTHER'];
    const chosenMethod = method && validMethods.includes(method) ? method : 'OTHER';

    return prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw`
            SELECT "id", "gymId", "status", "payoutRoute" FROM "PayoutRequest"
            WHERE "id" = ${payoutRequestId}
            FOR UPDATE
        `;
        const locked = rows[0];

        if (!locked) throw new AppError('NOT_FOUND', 'Payout request not found');
        if (locked.payoutRoute !== 'GYM_ADMIN') throw new AppError('FORBIDDEN', 'This payout is managed by the platform');

        const gym = await tx.gym.findUnique({
            where: { id: locked.gymId },
            select: { adminId: true },
        });
        if (!gym || gym.adminId !== auth.adminId) {
            throw new AppError('FORBIDDEN', 'You do not own this gym');
        }

        if (locked.status !== 'PENDING') {
            throw new AppError('VALIDATION', 'Only pending payout requests can be marked as paid');
        }

        const updated = await tx.payoutRequest.update({
            where: { id: payoutRequestId },
            data: {
                status: 'PAID',
                paidMethod: chosenMethod,
                paidReference: reference || null,
                decidedAt: new Date(),
                decidedByAdminId: auth.adminId,
            },
        });

        await tx.earning.updateMany({
            where: { payoutRequestId },
            data: { status: 'PAID' },
        });

        return updated;
    });
};

/** E-64: Admin rejects payout request */
const rejectPayout = async (auth, payoutIdParam, { note }) => {
    const payoutRequestId = toId(payoutIdParam, 'payoutRequestId');

    return prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw`
            SELECT "id", "gymId", "status", "payoutRoute" FROM "PayoutRequest"
            WHERE "id" = ${payoutRequestId}
            FOR UPDATE
        `;
        const locked = rows[0];

        if (!locked) throw new AppError('NOT_FOUND', 'Payout request not found');
        if (locked.payoutRoute !== 'GYM_ADMIN') throw new AppError('FORBIDDEN', 'This payout is managed by the platform');

        const gym = await tx.gym.findUnique({
            where: { id: locked.gymId },
            select: { adminId: true },
        });
        if (!gym || gym.adminId !== auth.adminId) {
            throw new AppError('FORBIDDEN', 'You do not own this gym');
        }

        if (locked.status !== 'PENDING') {
            throw new AppError('VALIDATION', 'Only pending payout requests can be rejected');
        }

        const updated = await tx.payoutRequest.update({
            where: { id: payoutRequestId },
            data: {
                status: 'REJECTED',
                note: note || null,
                decidedAt: new Date(),
                decidedByAdminId: auth.adminId,
            },
        });

        await tx.earning.updateMany({
            where: { payoutRequestId },
            data: {
                status: 'AVAILABLE',
                payoutRequestId: null,
            },
        });

        return updated;
    });
};

/** Platform settlement queue for independent trainers. */
const getSuperAdminPayouts = async ({ status }) => {
    const where = { payoutRoute: 'SUPER_ADMIN' };
    if (status) {
        if (!['PENDING', 'PAID', 'REJECTED'].includes(status)) throw new AppError('VALIDATION', `Invalid status ${status}`);
        where.status = status;
    }
    return prisma.payoutRequest.findMany({
        where,
        include: {
            provider: { select: { id: true, name: true, type: true, email: true, phone: true, sharePercent: true } },
            gym: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
    });
};

const decideSuperAdminPayout = async (auth, payoutIdParam, decision, { method, reference, note, chapaFeeAmount } = {}) => {
    const payoutRequestId = toId(payoutIdParam, 'payoutRequestId');
    const validMethods = ['CASH', 'BANK_TRANSFER', 'TELEBIRR', 'OTHER'];
    return prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw`
            SELECT "id", "status", "payoutRoute", "amount", "saasFeeAmount", "payoutMethod" FROM "PayoutRequest"
            WHERE "id" = ${payoutRequestId} FOR UPDATE
        `;
        const locked = rows[0];
        if (!locked) throw new AppError('NOT_FOUND', 'Payout request not found');
        if (locked.payoutRoute !== 'SUPER_ADMIN') throw new AppError('FORBIDDEN', 'Payout must be reviewed by the platform');
        if (locked.status !== 'PENDING') throw new AppError('VALIDATION', 'Only pending payout requests can be decided');
        const actualChapaFee = Math.max(0, Number(chapaFeeAmount) || 0);
        if (decision === 'PAID' && actualChapaFee > Number(locked.amount) - Number(locked.saasFeeAmount)) throw new AppError('VALIDATION', 'Chapa fee cannot exceed the amount remaining after SaaS fee');
        const updated = await tx.payoutRequest.update({
            where: { id: payoutRequestId },
            data: decision === 'PAID'
                ? { status: 'PAID', chapaFeeAmount: actualChapaFee, netAmount: toMoney(Number(locked.amount) - Number(locked.saasFeeAmount) - actualChapaFee), paidMethod: validMethods.includes(method) ? method : (validMethods.includes(locked.payoutMethod) ? locked.payoutMethod : 'OTHER'), paidReference: reference || null, decidedAt: new Date(), decidedBySuperAdminId: auth.superAdminId }
                : { status: 'REJECTED', note: note || null, decidedAt: new Date(), decidedBySuperAdminId: auth.superAdminId },
        });
        await tx.earning.updateMany({
            where: { payoutRequestId },
            data: decision === 'PAID' ? { status: 'PAID' } : { status: 'AVAILABLE', payoutRequestId: null },
        });
        await tx.gymLedgerEntry.updateMany({ where: { payoutRequestId }, data: decision === 'PAID' ? { status: 'PAID' } : { status: 'AVAILABLE', payoutRequestId: null } });
        return updated;
    });
};

const requestGymPayout = async (auth, input) => {
    const gymId = toId(input?.gymId, 'gymId');
    const destination = normalizePayoutDestination(input);
    await assertAdminOwnsGym(auth.adminId, gymId);
    return prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT "id" FROM "Gym" WHERE "id" = ${gymId} FOR UPDATE`;
        const available = await tx.gymLedgerEntry.findMany({ where: { gymId, status: 'AVAILABLE' } });
        const amount = toMoney(available.reduce((sum, row) => sum + Number(row.amount), 0));
        if (amount <= 0) throw new AppError('BALANCE_TOO_LOW', 'No available gym ledger balance');
        const saasFeeAmount = await calculateSaasFee(amount);
        const netAmount = toMoney(amount - saasFeeAmount);
        const request = await tx.payoutRequest.create({ data: { providerId: null, payeeType: 'GYM', gymId, amount, saasFeeAmount, netAmount, status: 'PENDING', payoutRoute: 'SUPER_ADMIN', ...destination } });
        await tx.gymLedgerEntry.updateMany({ where: { id: { in: available.map(row => row.id) } }, data: { status: 'REQUESTED', payoutRequestId: request.id } });
        return request;
    });
};

const getGymLedger = async (auth, gymIdParam) => {
    const gymId = toId(gymIdParam, 'gymId');
    await assertAdminOwnsGym(auth.adminId, gymId);
    const entries = await prisma.gymLedgerEntry.findMany({ where: { gymId }, include: { session: { select: { id: true, startsAt: true } }, orderItem: { select: { id: true, label: true, type: true } }, payoutRequest: { select: { id: true, status: true } } }, orderBy: { createdAt: 'desc' } });
    const summary = { available: 0, requested: 0, paid: 0 };
    for (const row of entries) {
        const key = row.status === 'AVAILABLE' ? 'available' : row.status === 'REQUESTED' ? 'requested' : row.status === 'PAID' ? 'paid' : null;
        if (key) summary[key] = toMoney(summary[key] + Number(row.amount));
    }
    return { gymId, summary, entries: entries.map(row => ({ ...row, amount: Number(row.amount) })), payoutFeePolicy: await getPayoutFeePolicy() };
};

module.exports = {
    getMyEarnings,
    requestPayout,
    requestGymPayout,
    getGymLedger,
    getPayoutFeePolicy,
    updatePayoutFeePolicy,
    getMyPayouts,
    getAdminPayouts,
    markPayoutPaid,
    rejectPayout,
    getSuperAdminPayouts,
    decideSuperAdminPayout,
};
