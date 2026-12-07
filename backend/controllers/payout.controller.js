const payoutService = require('../services/payout.service');
const { ok, created, asyncHandler } = require('../utils/responses');
const { z } = require('zod');

const payoutRequestSchema = z.object({
    gymId: z.coerce.number().int().positive(),
    payoutMethod: z.enum(['BANK_TRANSFER', 'TELEBIRR']),
    payoutAccountName: z.string().trim().min(2).max(120),
    payoutAccountNumber: z.string().trim().min(4).max(80),
    payoutBankName: z.string().trim().min(2).max(120).optional(),
}).strict().superRefine((value, ctx) => {
    if (value.payoutMethod === 'BANK_TRANSFER' && !value.payoutBankName) {
        ctx.addIssue({ code: 'custom', path: ['payoutBankName'], message: 'Bank name is required for bank transfer' });
    }
});

exports.getMyEarnings = asyncHandler(async (req, res) => {
    const result = await payoutService.getMyEarnings(req.auth);
    return ok(res, result);
});

exports.requestPayout = asyncHandler(async (req, res) => {
    const body = payoutRequestSchema.parse(req.body || {});
    const result = await payoutService.requestPayout(req.auth, body);
    return created(res, result);
});

exports.getMyPayouts = asyncHandler(async (req, res) => {
    const result = await payoutService.getMyPayouts(req.auth);
    return ok(res, result);
});

exports.getAdminPayouts = asyncHandler(async (req, res) => {
    const result = await payoutService.getAdminPayouts(req.auth, req.query);
    return ok(res, result);
});

exports.markPayoutPaid = asyncHandler(async (req, res) => {
    const result = await payoutService.markPayoutPaid(req.auth, req.params.id, req.body);
    return ok(res, result);
});

exports.rejectPayout = asyncHandler(async (req, res) => {
    const result = await payoutService.rejectPayout(req.auth, req.params.id, req.body);
    return ok(res, result);
});

exports.requestGymPayout = asyncHandler(async (req, res) => {
    const body = payoutRequestSchema.parse(req.body || {});
    return created(res, await payoutService.requestGymPayout(req.auth, body));
});
exports.getGymLedger = asyncHandler(async (req, res) => ok(res, await payoutService.getGymLedger(req.auth, req.query.gymId)));
