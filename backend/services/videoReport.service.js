const prismaModule = require('../config/prisma');
const prisma = prismaModule.prisma || prismaModule;
const { AppError } = require('../utils/errors');
const { ensureThreadMembership } = require('./chatThread.service');

const reporterFor = (auth) => {
  if (auth.role === 'MEMBER') return { reporterRole: auth.role, reporterId: Number(auth.userId ?? auth.id) };
  if (['TRAINER', 'PHYSIOTHERAPIST', 'NUTRITION_CONSULTANT'].includes(auth.role)) {
    return { reporterRole: auth.role, reporterId: Number(auth.providerId ?? auth.id) };
  }
  throw new AppError('FORBIDDEN', 'Your account cannot report videos');
};

async function reportProviderIntro(auth, providerIdValue, input) {
  const reporter = reporterFor(auth);
  const providerId = Number(providerIdValue);
  if (!Number.isSafeInteger(providerId) || providerId <= 0) throw new AppError('VALIDATION', 'Provider ID is invalid');
  const provider = await prisma.provider.findFirst({
    where: { id: providerId, isActive: true, approvalStatus: 'APPROVED' },
    select: { id: true, name: true, introVideoUrl: true },
  });
  if (!provider?.introVideoUrl) throw new AppError('NOT_FOUND', 'Provider intro video not found');
  return prisma.videoReport.create({ data: {
    targetType: 'PROVIDER_INTRO', providerId, ...reporter, ...input,
    videoUrlSnapshot: provider.introVideoUrl,
    targetLabelSnapshot: `${provider.name} — provider intro video`,
  } });
}

async function reportChatVideo(auth, threadId, messageIdValue, input) {
  const reporter = reporterFor(auth);
  const thread = await ensureThreadMembership(auth, threadId);
  const messageId = Number(messageIdValue);
  if (!Number.isSafeInteger(messageId) || messageId <= 0) throw new AppError('VALIDATION', 'Message ID is invalid');
  const message = await prisma.message.findFirst({ where: { id: messageId, threadId: thread.id, type: 'VIDEO', deletedAt: null, videoRemovedAt: null } });
  if (!message?.videoUrl) throw new AppError('NOT_FOUND', 'Chat video not found');
  return prisma.videoReport.create({ data: {
    targetType: 'CHAT_MESSAGE', messageId, ...reporter, ...input,
    videoUrlSnapshot: message.videoUrl,
    targetLabelSnapshot: `Chat video in conversation ${thread.id}`,
    targetBodySnapshot: message.body || null,
  } });
}

async function listVideoReports(status = 'PENDING') {
  return prisma.videoReport.findMany({
    where: status === 'ALL' ? {} : { status },
    include: {
      provider: { select: { id: true, name: true, type: true, introVideoUrl: true } },
      message: { select: { id: true, threadId: true, type: true, videoUrl: true, videoRemovedAt: true, body: true } },
    },
    orderBy: [{ status: 'asc' }, { createdAt: 'asc' }],
  });
}

async function resolveVideoReport(auth, reportIdValue, input) {
  const reportId = Number(reportIdValue);
  const superAdminId = Number(auth.superAdminId ?? auth.id);
  if (!Number.isSafeInteger(reportId) || reportId <= 0) throw new AppError('VALIDATION', 'Report ID is invalid');
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw`SELECT "id" FROM "VideoReport" WHERE "id" = ${reportId} FOR UPDATE`;
    if (!locked[0]) throw new AppError('NOT_FOUND', 'Video report not found');
    const report = await tx.videoReport.findUnique({ where: { id: reportId } });
    if (!report) throw new AppError('NOT_FOUND', 'Video report not found');
    if (report.status !== 'PENDING') throw new AppError('CONFLICT', 'Video report has already been resolved');

    if (input.action === 'REMOVE_VIDEO') {
      if (report.targetType === 'PROVIDER_INTRO' && report.providerId) {
        await tx.provider.update({ where: { id: report.providerId }, data: { introVideoUrl: null } });
      } else if (report.targetType === 'CHAT_MESSAGE' && report.messageId) {
        await tx.message.update({ where: { id: report.messageId }, data: { videoUrl: null, videoRemovedAt: new Date() } });
      }
    }

    return tx.videoReport.update({ where: { id: reportId }, data: {
      status: input.action === 'REMOVE_VIDEO' ? 'ACTIONED' : 'DISMISSED',
      resolutionNote: input.note || null,
      handledBySuperAdminId: superAdminId,
      handledAt: new Date(),
    } });
  });
}

module.exports = { reportProviderIntro, reportChatVideo, listVideoReports, resolveVideoReport };
