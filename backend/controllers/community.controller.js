const { z } = require('zod');
const service = require('../services/community.service');
const { ok, created, asyncHandler } = require('../utils/responses');
const pagination = z.object({ cursor: z.string().optional(), limit: z.coerce.number().int().min(1).max(30).default(15) }).strict();
const reportInput = z.object({ reason: z.enum(['SPAM', 'INAPPROPRIATE', 'MISLEADING', 'HARASSMENT', 'OTHER']), details: z.string().trim().max(1000).optional() }).strict();

exports.listPosts = asyncHandler(async (req, res) => ok(res, await service.listPosts(req.auth, pagination.parse(req.query))));
exports.createPost = asyncHandler(async (req, res) => created(res, { post: await service.createPost(req.auth, z.object({ text: z.string(), imageUrls: z.array(z.string()).max(4).default([]) }).strict().parse(req.body || {})) }));
exports.updatePost = asyncHandler(async (req, res) => ok(res, { post: await service.updatePost(req.auth, req.params.postId, z.object({ text: z.string(), imageUrls: z.array(z.string()).max(4).default([]) }).strict().parse(req.body || {})) }));
exports.deletePost = asyncHandler(async (req, res) => ok(res, await service.deleteOwned(req.auth, 'post', req.params.postId)));
exports.listComments = asyncHandler(async (req, res) => ok(res, await service.listComments(req.auth, req.params.postId, pagination.parse(req.query))));
exports.createComment = asyncHandler(async (req, res) => created(res, { comment: await service.createComment(req.auth, req.params.postId, z.object({ text: z.string() }).strict().parse(req.body || {})) }));
exports.deleteComment = asyncHandler(async (req, res) => ok(res, await service.deleteOwned(req.auth, 'comment', req.params.commentId)));
exports.toggleLike = asyncHandler(async (req, res) => ok(res, await service.toggleLike(req.auth, req.params.postId)));
exports.reportPost = asyncHandler(async (req, res) => created(res, { report: await service.report(req.auth, 'post', req.params.postId, reportInput.parse(req.body || {})) }));
exports.reportComment = asyncHandler(async (req, res) => created(res, { report: await service.report(req.auth, 'comment', req.params.commentId, reportInput.parse(req.body || {})) }));
exports.listReports = asyncHandler(async (req, res) => {
  const { status } = z.object({ status: z.enum(['PENDING', 'DISMISSED', 'ACTIONED', 'ALL']).default('PENDING') }).strict().parse(req.query);
  return ok(res, { reports: await service.listReports(status) });
});
exports.resolveReport = asyncHandler(async (req, res) => {
  const input = z.object({ action: z.enum(['DISMISS', 'HIDE_POST', 'REMOVE_POST', 'HIDE_COMMENT', 'REMOVE_COMMENT']), note: z.string().trim().max(1000).optional() }).strict().parse(req.body || {});
  return ok(res, { report: await service.resolveReport(req.auth, req.params.id, input) });
});
