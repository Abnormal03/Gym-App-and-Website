/**
 * Earnings ledgers record provider and gym shares; the super admin pays out of platform-collected funds outside the app.
 * Both functions take `tx` (a Prisma transaction client) so they join the caller's transaction.
 */
const { AppError } = require('../utils/errors');
const { percentOf, sessionEarnings } = require('../utils/money');

/**
 * Credit the provider for ONE completed session of a package. Safe to call twice (second call returns the same row).
 *
 * Amount = package price x provider.sharePercent, split across the package's sessions so the total is exact:
 * every session gets an equal share and the LAST one gets the rounding remainder.
 *   Example: 1000 ETB, 3 sessions, 100%  ->  333.33, 333.33, 333.34
 *
 * CALLER RULES (A5 "complete session"): set the session to COMPLETED with a conditional update first, e.g.
 *   tx.trainingSession.updateMany({ where: { id, status: 'SCHEDULED' }, data: { status: 'COMPLETED', completedAt } })
 * and continue only if count === 1. That is what stops two simultaneous requests from crediting twice.
 */
async function creditSessionEarning(tx, sessionId) {
    const existing = await tx.earning.findUnique({ where: { sessionId } });
    if (existing) return existing;

    const session = await tx.trainingSession.findUnique({
        where: { id: sessionId },
        include: {
            purchase: true,
            provider: { select: { id: true, gymId: true, sharePercent: true } },
            booking: { select: { gymId: true } },
        },
    });
    if (!session) throw new AppError('NOT_FOUND', 'Session not found');
    if (session.status !== 'COMPLETED') throw new AppError('VALIDATION', 'Only completed sessions earn money');
    // The booking gym owns the operational context even when the trainer is private.
    // Payout routing is determined from Provider.gymId, not from this reporting gym.
    const earningGymId = session.booking.gymId;

    const { purchase } = session;
    // How many sessions of this package were already credited = this session's position (0-based).
    const alreadyCredited = await tx.earning.count({
        where: { orderItemId: purchase.orderItemId, sessionId: { not: null } },
    });
    const grossAmounts = sessionEarnings(purchase.pricePaid, purchase.sessionsTotal, session.provider.sharePercent);
    const totalAmounts = sessionEarnings(purchase.pricePaid, purchase.sessionsTotal, 100);
    if (alreadyCredited >= grossAmounts.length) throw new AppError('VALIDATION', 'All sessions of this package were already credited');
    const providerGross = grossAmounts[alreadyCredited];
    let hostFee = 0;
    if (session.provider.gymId == null) {
        if (session.hostGymFee == null) {
            const partnership = await tx.trainerGymPartnership.findFirst({ where: { providerId: session.provider.id, gymId: earningGymId, status: 'ACTIVE' } });
            if (!partnership) throw new AppError('VALIDATION', 'Independent trainer has no active partnership with this gym');
            hostFee = Number(partnership.agreedSessionFee);
        } else hostFee = Number(session.hostGymFee);
        if (hostFee > Number(providerGross)) throw new AppError('VALIDATION', 'Agreed gym access fee exceeds this session share');
    }
    const providerAmount = Math.max(0, Number(providerGross) - hostFee);
    const gymAmount = Math.max(0, Number(totalAmounts[alreadyCredited]) - Number(providerGross) + hostFee);
    const earning = await tx.earning.create({
        data: {
            providerId: session.provider.id,
            gymId: earningGymId,
            orderItemId: purchase.orderItemId,
            sessionId,
            amount: providerAmount,
            status: 'AVAILABLE',
        },
    });
    if (gymAmount > 0) await tx.gymLedgerEntry.create({ data: { gymId: earningGymId, orderItemId: purchase.orderItemId, sessionId, amount: gymAmount, status: 'AVAILABLE', entryType: 'SESSION' } });
    return earning;
}

/**
 * Credit the full gym-booking line item when its order is successfully paid.
 * This is independent of provider assignment and provider session completion.
 * `bookingOrderItemId` makes this posting idempotent at the database level.
 */
async function creditGymBookingLedger(tx, order) {
    if (!order || order.needsManualRefund) return [];

    const items = await tx.orderItem.findMany({
        where: { orderId: order.id, type: 'GYM_BOOKING' },
        select: { id: true, amount: true },
    });
    const credited = [];

    for (const item of items) {
        const amount = Number(item.amount);
        if (!Number.isFinite(amount) || amount <= 0) continue;

        const existing = await tx.gymLedgerEntry.findUnique({
            where: { bookingOrderItemId: item.id },
        });
        if (existing) {
            credited.push(existing);
            continue;
        }

        credited.push(await tx.gymLedgerEntry.create({
            data: {
                gymId: order.gymId,
                orderItemId: item.id,
                bookingOrderItemId: item.id,
                amount,
                status: 'AVAILABLE',
                entryType: 'BOOKING',
            },
        }));
    }

    return credited;
}

/**
 * Credit a nutrition consultant for ONE paid consultation (called when the consultant is assigned, at payment).
 * Consultant share is credited to the provider and the remainder to the order gym. Safe to call twice.
 */
async function creditConsultationEarning(tx, orderItemId, providerId) {
    const existing = await tx.earning.findFirst({ where: { orderItemId, sessionId: null } });
    if (existing) {
        // Already credited. Same consultant = fine (idempotent). A different one means a bug in the caller.
        if (existing.providerId !== providerId) {
            throw new AppError('VALIDATION', 'This consultation was already credited to another consultant');
        }
        return existing;
    }

    const item = await tx.orderItem.findUnique({
        where: { id: orderItemId },
        include: { order: { select: { gymId: true } } },
    });
    if (!item) throw new AppError('NOT_FOUND', 'Order item not found');
    if (item.type !== 'CONSULTATION') throw new AppError('VALIDATION', 'Not a consultation item');

    const provider = await tx.provider.findUnique({
        where: { id: providerId },
        select: { id: true, type: true, sharePercent: true },
    });
    if (!provider) throw new AppError('NOT_FOUND', 'Consultant not found');
    if (provider.type !== 'NUTRITION_CONSULTANT') throw new AppError('VALIDATION', 'Provider is not a consultant');

    const providerAmount = percentOf(item.amount, provider.sharePercent);
    const earning = await tx.earning.create({
        data: {
            providerId: provider.id,
            gymId: item.order.gymId,
            orderItemId,
            sessionId: null,
            amount: providerAmount,
            status: 'AVAILABLE',
        },
    });
    const gymAmount = Math.max(0, Number(item.amount) - providerAmount);
    if (gymAmount > 0) await tx.gymLedgerEntry.create({ data: { gymId: item.order.gymId, orderItemId: item.id, amount: gymAmount, status: 'AVAILABLE', entryType: 'CONSULTATION' } });
    return earning;
}

module.exports = { creditGymBookingLedger, creditSessionEarning, creditConsultationEarning };
