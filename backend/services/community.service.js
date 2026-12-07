const prismaModule = require('../config/prisma');
const prisma = prismaModule.prisma || prismaModule;
const { AppError } = require('../utils/errors');

const LINK_PATTERN = /(?:https?:\/\/|ftp:\/\/|www\.|\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}\b)/i;
const CLOUDINARY_IMAGE = /^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/image\/upload\/.+\.(?:jpe?g|png|webp|gif|avif)(?:\?.*)?$/i;
const asId = (v, label = 'ID') => {
  const n = Number(v);
  if (!Number.isSafeInteger(n) || n < 1) throw new AppError('VALIDATION', `${label} is invalid`);
  return n;
};
function validateText(text, max, label) {
  if (typeof text !== 'string' || !text.trim() || text.trim().length > max) throw new AppError('VALIDATION', `${label} must be 1–${max} characters`);
  if (LINK_PATTERN.test(text)) throw new AppError('VALIDATION', 'External links are not allowed');
  return text.trim();
}
const memberId = (auth) => asId(auth.userId ?? auth.id, 'Member ID');

const postInclude = (userId) => ({
  author: { select: { id: true, name: true, photoUrl: true } },
  images: { orderBy: { position: 'asc' }, select: { url: true } },
  _count: { select: { likes: true, comments: { where: { status: 'VISIBLE' } } } },
  likes: { where: { userId }, select: { id: true }, take: 1 },
});
function shapePost(post) {
  const { _count, likes, ...safe } = post;
  return { ...safe, likeCount: _count.likes, commentCount: _count.comments, likedByMe: likes.length > 0 };
}
async function listPosts(auth, { cursor, limit }) {
  const userId = memberId(auth);
  const rows = await prisma.communityPost.findMany({
    where: { status: 'VISIBLE' }, take: limit + 1,
    ...(cursor ? { skip: 1, cursor: { id: asId(cursor, 'Cursor') } } : {}),
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], include: postInclude(userId),
  });
  const hasMore = rows.length > limit;
  const posts = rows.slice(0, limit).map(shapePost);
  return { posts, nextCursor: hasMore ? String(posts.at(-1).id) : null };
}
async function createPost(auth, { text, imageUrls }) {
  const authorId = memberId(auth);
  const body = validateText(text, 2000, 'Post');
  if (!Array.isArray(imageUrls) || imageUrls.length > 4 || imageUrls.some((url) => typeof url !== 'string' || !CLOUDINARY_IMAGE.test(url))) {
    throw new AppError('VALIDATION', 'Add up to four uploaded Cloudinary images');
  }
  const post = await prisma.communityPost.create({ data: {
    authorId, text: body,
    images: { create: imageUrls.map((url, position) => ({ url, position })) },
  }, include: postInclude(authorId) });
  return shapePost(post);
}
async function updatePost(auth, value, { text, imageUrls }) {
  const id = asId(value, 'Post ID'); const authorId = memberId(auth); const body = validateText(text, 2000, 'Post');
  if (!Array.isArray(imageUrls) || imageUrls.length > 4 || imageUrls.some((url) => typeof url !== 'string' || !CLOUDINARY_IMAGE.test(url))) throw new AppError('VALIDATION', 'Add up to four uploaded Cloudinary images');
  const existing = await prisma.communityPost.findUnique({ where: { id }, select: { authorId: true, status: true } });
  if (!existing || existing.status === 'REMOVED') throw new AppError('NOT_FOUND', 'Post not found');
  if (existing.authorId !== authorId) throw new AppError('FORBIDDEN', 'You can only edit your own post');
  if (existing.status !== 'VISIBLE') throw new AppError('CONFLICT', 'This post cannot be edited while it is hidden');
  const post = await prisma.communityPost.update({ where: { id }, data: {
    text: body,
    images: { deleteMany: {}, create: imageUrls.map((url, position) => ({ url, position })) },
  }, include: postInclude(authorId) });
  return shapePost(post);
}
async function deleteOwned(auth, type, value) {
  const id = asId(value, 'Content ID'); const userId = memberId(auth); const now = new Date();
  const model = type === 'post' ? prisma.communityPost : prisma.communityComment;
  const row = await model.findUnique({ where: { id }, select: { id: true, authorId: true, status: true } });
  if (!row || row.status === 'REMOVED') throw new AppError('NOT_FOUND', `${type} not found`);
  if (row.authorId !== userId) throw new AppError('FORBIDDEN', `You can only delete your own ${type}`);
  if (type === 'post') {
    await prisma.$transaction([
      prisma.communityPost.update({ where: { id }, data: { status: 'REMOVED', removedAt: now } }),
      prisma.communityComment.updateMany({ where: { postId: id, status: { not: 'REMOVED' } }, data: { status: 'REMOVED', removedAt: now } }),
    ]);
  } else {
    await model.update({ where: { id }, data: { status: 'REMOVED', removedAt: now } });
  }
  return { id, status: 'REMOVED' };
}
async function listComments(auth, postValue, { cursor, limit }) {
  const userId = memberId(auth); const postId = asId(postValue, 'Post ID');
  const post = await prisma.communityPost.findFirst({ where: { id: postId, status: 'VISIBLE' }, select: { id: true } });
  if (!post) throw new AppError('NOT_FOUND', 'Post not found');
  const comments = await prisma.communityComment.findMany({
    where: { postId, status: 'VISIBLE' }, take: limit + 1,
    ...(cursor ? { skip: 1, cursor: { id: asId(cursor, 'Cursor') } } : {}),
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    include: { author: { select: { id: true, name: true, photoUrl: true } } },
  });
  const hasMore = comments.length > limit; const result = comments.slice(0, limit);
  return { comments: result.map(({ authorId, ...c }) => ({ ...c, isMine: authorId === userId })), nextCursor: hasMore ? String(result.at(-1).id) : null };
}
async function createComment(auth, postValue, { text }) {
  const postId = asId(postValue, 'Post ID'); const authorId = memberId(auth); const body = validateText(text, 1000, 'Comment');
  const post = await prisma.communityPost.findFirst({ where: { id: postId, status: 'VISIBLE' }, select: { id: true } });
  if (!post) throw new AppError('NOT_FOUND', 'Post not found');
  const { authorId: createdBy, ...comment } = await prisma.communityComment.create({ data: { postId, authorId, text: body }, include: { author: { select: { id: true, name: true, photoUrl: true } } } });
  return { ...comment, isMine: createdBy === authorId };
}
async function toggleLike(auth, postValue) {
  const postId = asId(postValue, 'Post ID'); const userId = memberId(auth);
  return prisma.$transaction(async (tx) => {
    const post = await tx.communityPost.findFirst({ where: { id: postId, status: 'VISIBLE' }, select: { id: true } });
    if (!post) throw new AppError('NOT_FOUND', 'Post not found');
    const where = { postId_userId: { postId, userId } };
    const existing = await tx.communityPostLike.findUnique({ where });
    const liked = !existing;
    if (existing) await tx.communityPostLike.delete({ where });
    else await tx.communityPostLike.create({ data: { postId, userId } });
    const likeCount = await tx.communityPostLike.count({ where: { postId } });
    return { liked, likeCount };
  });
}
async function report(auth, targetType, targetValue, { reason, details }) {
  const postId = targetType === 'post' ? asId(targetValue, 'Post ID') : undefined;
  const commentId = targetType === 'comment' ? asId(targetValue, 'Comment ID') : undefined;
  const reporterId = memberId(auth);
  const target = targetType === 'post'
    ? await prisma.communityPost.findFirst({ where: { id: postId, status: { not: 'REMOVED' } }, select: { id: true } })
    : await prisma.communityComment.findFirst({ where: { id: commentId, status: { not: 'REMOVED' } }, select: { id: true } });
  if (!target) throw new AppError('NOT_FOUND', 'Content not found');
  const prior = await prisma.communityReport.findFirst({ where: { ...(postId ? { postId } : { commentId }), reporterId, status: 'PENDING' }, select: { id: true } });
  if (prior) throw new AppError('ALREADY_EXISTS', 'You have already reported this content');
  return prisma.communityReport.create({ data: { postId, commentId, reporterId, reason, details: details?.trim() || null } });
}
async function listReports(status) {
  const reports = await prisma.communityReport.findMany({
    where: status === 'ALL' ? {} : { status }, orderBy: [{ status: 'asc' }, { createdAt: 'asc' }],
    include: {
      post: { include: { author: { select: { id: true, name: true } }, images: { orderBy: { position: 'asc' } } } },
      comment: { include: { author: { select: { id: true, name: true } }, post: { include: { author: { select: { id: true, name: true } } } } } },
    },
  });
  return reports.map(({ reporterId, ...report }) => report);
}
async function resolveReport(auth, value, { action, note }) {
  const id = asId(value, 'Report ID'); const superAdminId = asId(auth.superAdminId ?? auth.id, 'Super Admin ID'); const now = new Date();
  return prisma.$transaction(async (tx) => {
    const report = await tx.communityReport.findUnique({ where: { id } });
    if (!report) throw new AppError('NOT_FOUND', 'Community report not found');
    if (report.status !== 'PENDING') throw new AppError('ALREADY_EXISTS', 'Report has already been resolved');
    const isPostAction = action.endsWith('_POST'); const statusAction = action.startsWith('HIDE_') ? 'HIDDEN' : action.startsWith('REMOVE_') ? 'REMOVED' : null;
    if (statusAction) {
      if (isPostAction && report.postId) await tx.communityPost.update({ where: { id: report.postId }, data: { status: statusAction, hiddenAt: statusAction === 'HIDDEN' ? now : null, removedAt: statusAction === 'REMOVED' ? now : null } });
      else if (!isPostAction && report.commentId) await tx.communityComment.update({ where: { id: report.commentId }, data: { status: statusAction, hiddenAt: statusAction === 'HIDDEN' ? now : null, removedAt: statusAction === 'REMOVED' ? now : null } });
      else throw new AppError('VALIDATION', 'Action does not match the reported content');
    } else if (action !== 'DISMISS') throw new AppError('VALIDATION', 'Invalid moderation action');
    return tx.communityReport.update({ where: { id }, data: { status: action === 'DISMISS' ? 'DISMISSED' : 'ACTIONED', resolutionAction: action, resolutionNote: note?.trim() || null, handledBySuperAdminId: superAdminId, handledAt: now } });
  });
}
module.exports = { listPosts, createPost, updatePost, deleteOwned, listComments, createComment, toggleLike, report, listReports, resolveReport };
