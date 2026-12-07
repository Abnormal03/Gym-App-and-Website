const { z } = require('zod');
const service = require('../services/superAdmin.service');
const { AppError } = require('../utils/errors');
const payoutService = require('../services/payout.service');
const prismaModule = require('../config/prisma');
const prisma = prismaModule.prisma || prismaModule;

const querySchema = z.object({ status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).default('PENDING'), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(25) }).strict();
const reasonSchema = z.object({ reason: z.string().trim().min(1).max(1000).optional() }).strict();
async function profile(req, res, next) { try { res.json({ success: true, ...(await service.getProfile(req.auth.superAdminId)) }); } catch(e) { next(e); } }
async function list(req, res, next) { try { const q = querySchema.parse(req.query); const data = await service.listRegistrations(q.status, q.page, q.limit); res.json({ success: true, ...data }); } catch(e) { next(e); } }
async function listPayouts(req, res, next) { try { const payouts = await payoutService.getSuperAdminPayouts(req.query); res.json({ success: true, payouts }); } catch(e) { next(e); } }
async function markPayoutPaid(req, res, next) { try { const body = z.object({ method: z.enum(['CASH', 'BANK_TRANSFER', 'TELEBIRR', 'OTHER']).optional(), reference: z.string().trim().max(200).optional(), chapaFeeAmount: z.coerce.number().min(0).optional() }).strict().parse(req.body || {}); const payout = await payoutService.decideSuperAdminPayout(req.auth, req.params.id, 'PAID', body); res.json({ success: true, payout }); } catch(e) { next(e); } }
async function getPayoutFeePolicy(req, res, next) { try { res.json({ success: true, policy: await payoutService.getPayoutFeePolicy() }); } catch(e) { next(e); } }
async function updatePayoutFeePolicy(req, res, next) { try { const body = z.object({ saasPercent: z.coerce.number().min(0).max(100) }).strict().parse(req.body || {}); res.json({ success: true, policy: await payoutService.updatePayoutFeePolicy(body.saasPercent) }); } catch(e) { next(e); } }
async function listRefundReviews(req, res, next) {
  try {
    const orders = await prisma.order.findMany({
      where: { needsManualRefund: true },
      include: {
        gym: { select: { id: true, name: true } },
        user: { select: { id: true, name: true, email: true } },
        booking: { include: { payment: true } },
        items: { select: { id: true, type: true, label: true, amount: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ success: true, refunds: orders.map((order) => ({
      orderId: order.id, gym: order.gym, user: order.user, bookingId: order.bookingId,
      totalAmount: Number(order.totalAmount), refundNote: order.refundNote, createdAt: order.createdAt,
      payment: order.booking?.payment ? { ...order.booking.payment, amount: Number(order.booking.payment.amount) } : null,
      items: order.items.map((item) => ({ ...item, amount: Number(item.amount) })),
    })) });
  } catch (e) { next(e); }
}
async function confirmManualRefund(req, res, next) {
  try {
    const orderId = z.coerce.number().int().positive().parse(req.params.orderId);
    const { refundReference } = z.object({ refundReference: z.string().trim().max(200).optional() }).strict().parse(req.body || {});
    const superAdminId = req.auth.superAdminId;
    const result = await prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
      if (!lockedRows[0]) throw new AppError('NOT_FOUND', 'Order not found');
      const order = await tx.order.findUnique({ where: { id: orderId }, include: { booking: { include: { payment: true } } } });
      if (!order) throw new AppError('NOT_FOUND', 'Order not found');
      if (!order.needsManualRefund) throw new AppError('ALREADY_EXISTS', 'Order is not awaiting refund review');
      const payment = order.booking?.payment;
      if (!payment || !['success', 'refunded'].includes(payment.status)) throw new AppError('VALIDATION', 'Only a successful payment can be recorded as refunded');
      const refundedAt = payment.refundedAt || new Date();
      const updatedPayment = await tx.payment.update({ where: { id: payment.id }, data: {
        status: 'refunded', refundedAt, refundedBySuperAdminId: superAdminId,
        refundedByAdminId: null, refundReference: refundReference || null,
      } });
      await tx.order.update({ where: { id: orderId }, data: {
        needsManualRefund: false,
        refundNote: `Manual refund confirmed by super admin ${superAdminId} on ${refundedAt.toISOString()}${refundReference ? ` (reference: ${refundReference})` : ''}.`,
      } });
      return { orderId, payment: updatedPayment };
    });
    res.json({ success: true, ...result });
  } catch (e) { next(e); }
}
async function rejectPayout(req, res, next) { try { const body = z.object({ note: z.string().trim().min(1).max(1000) }).strict().parse(req.body || {}); const payout = await payoutService.decideSuperAdminPayout(req.auth, req.params.id, 'REJECTED', body); res.json({ success: true, payout }); } catch(e) { next(e); } }
async function listTrainerApplications(req, res, next) {
  try { const q = querySchema.parse(req.query); const data = await service.listTrainerApplications(q.status, q.page, q.limit); res.json({ success: true, ...data }); } catch (e) { next(e); }
}
async function decideTrainer(req, res, next, decision) {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new AppError('VALIDATION', 'Invalid trainer application ID');
    const body = reasonSchema.parse(req.body || {});
    if (decision === 'REJECTED' && !body.reason) throw new AppError('VALIDATION', 'A reason is required to reject a trainer application');
    const data = await service.decideTrainerApplication(id, req.auth.superAdminId, decision, body.reason);
    return res.json({ success: true, ...data });
  } catch (e) { next(e); }
}
const approveTrainer = (req, res, next) => decideTrainer(req, res, next, 'APPROVED');
const rejectTrainer = (req, res, next) => decideTrainer(req, res, next, 'REJECTED');
async function decide(req, res, next, decision) {
  try {
    const gymId = Number(req.params.gymId);
    if (!Number.isSafeInteger(gymId) || gymId <= 0) throw new AppError('VALIDATION', 'Invalid gym ID');
    const body = reasonSchema.parse(req.body || {});
    if (decision === 'REJECTED' && !body.reason) throw new AppError('VALIDATION', 'A reason is required to reject a gym registration');
    const data = await service.decide(gymId, req.auth.superAdminId, decision, body.reason);
    return res.json({ success: true, ...data });
  } catch(e) { next(e); }
}
const approve = (req,res,next) => decide(req,res,next,'APPROVED');
const reject = (req,res,next) => decide(req,res,next,'REJECTED');
module.exports = { profile, list, approve, reject, listPayouts, markPayoutPaid, rejectPayout, getPayoutFeePolicy, updatePayoutFeePolicy, listRefundReviews, confirmManualRefund, listTrainerApplications, approveTrainer, rejectTrainer };
