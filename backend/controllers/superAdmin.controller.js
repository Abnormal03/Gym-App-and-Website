const { z } = require('zod');
const service = require('../services/superAdmin.service');
const { AppError } = require('../utils/errors');
const payoutService = require('../services/payout.service');

const querySchema = z.object({ status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).default('PENDING'), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(25) }).strict();
const reasonSchema = z.object({ reason: z.string().trim().min(1).max(1000).optional() }).strict();
async function profile(req, res, next) { try { res.json({ success: true, ...(await service.getProfile(req.auth.superAdminId)) }); } catch(e) { next(e); } }
async function list(req, res, next) { try { const q = querySchema.parse(req.query); const data = await service.listRegistrations(q.status, q.page, q.limit); res.json({ success: true, ...data }); } catch(e) { next(e); } }
async function listPayouts(req, res, next) { try { const payouts = await payoutService.getSuperAdminPayouts(req.query); res.json({ success: true, payouts }); } catch(e) { next(e); } }
async function markPayoutPaid(req, res, next) { try { const body = z.object({ method: z.enum(['CASH', 'BANK_TRANSFER', 'OTHER']).optional(), reference: z.string().trim().max(200).optional() }).strict().parse(req.body || {}); const payout = await payoutService.decideSuperAdminPayout(req.auth, req.params.id, 'PAID', body); res.json({ success: true, payout }); } catch(e) { next(e); } }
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
module.exports = { profile, list, approve, reject, listPayouts, markPayoutPaid, rejectPayout, listTrainerApplications, approveTrainer, rejectTrainer };
