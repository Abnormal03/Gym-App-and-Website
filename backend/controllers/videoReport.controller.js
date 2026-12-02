const { z } = require('zod');
const service = require('../services/videoReport.service');
const { ok, asyncHandler } = require('../utils/responses');

const reportInput = z.object({
  reason: z.enum(['SPAM', 'INAPPROPRIATE', 'MISLEADING', 'COPYRIGHT', 'OTHER']),
  details: z.string().trim().max(1000).optional(),
}).strict();

exports.reportIntro = asyncHandler(async (req, res) => ok(res, { report: await service.reportProviderIntro(req.auth, req.params.providerId, reportInput.parse(req.body || {})) }));
exports.reportChat = asyncHandler(async (req, res) => ok(res, { report: await service.reportChatVideo(req.auth, req.params.threadId, req.params.messageId, reportInput.parse(req.body || {})) }));
exports.list = asyncHandler(async (req, res) => {
  const query = z.object({ status: z.enum(['PENDING', 'DISMISSED', 'ACTIONED', 'ALL']).default('PENDING') }).strict().parse(req.query);
  return ok(res, { reports: await service.listVideoReports(query.status) });
});
exports.resolve = asyncHandler(async (req, res) => {
  const input = z.object({ action: z.enum(['DISMISS', 'REMOVE_VIDEO']), note: z.string().trim().max(1000).optional() }).strict().parse(req.body || {});
  return ok(res, { report: await service.resolveVideoReport(req.auth, req.params.id, input) });
});
