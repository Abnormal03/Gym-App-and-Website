const prismaModule = require('../config/prisma');
const prisma = prismaModule.prisma || prismaModule;
const { AppError } = require('../utils/errors');
const { toId, assertAdminOwnsGym } = require('../utils/scope');

const listMine = (providerId) => prisma.trainerGymPartnership.findMany({
  where: { providerId }, include: { gym: { select: { id: true, name: true, address: true } } }, orderBy: { updatedAt: 'desc' },
});

async function requestAccess(providerId, gymIdParam) {
  const gymId = toId(gymIdParam, 'gymId');
  const provider = await prisma.provider.findUnique({ where: { id: providerId }, select: { id: true, type: true, gymId: true, isActive: true, approvalStatus: true } });
  if (!provider || provider.type !== 'TRAINER' || provider.gymId !== null || !provider.isActive || provider.approvalStatus !== 'APPROVED') throw new AppError('FORBIDDEN', 'Only approved independent trainers can request gym access');
  const gym = await prisma.gym.findFirst({ where: { id: gymId, isActive: true, approvalStatus: 'APPROVED' }, select: { independentTrainerSessionFee: true } });
  if (!gym) throw new AppError('NOT_FOUND', 'Gym not found');
  const current = await prisma.trainerGymPartnership.findUnique({ where: { providerId_gymId: { providerId, gymId } } });
  if (current?.status === 'ACTIVE') throw new AppError('CONFLICT', 'This trainer already has approved access to the gym');
  return prisma.trainerGymPartnership.upsert({
    where: { providerId_gymId: { providerId, gymId } },
    create: { providerId, gymId, agreedSessionFee: gym.independentTrainerSessionFee },
    update: { status: 'PENDING', agreedSessionFee: gym.independentTrainerSessionFee, requestedAt: new Date(), decidedAt: null, decidedByAdminId: null },
    include: { gym: { select: { id: true, name: true } } },
  });
}

async function listForGym(adminId, gymIdParam, status) {
  const gymId = toId(gymIdParam, 'gymId');
  await assertAdminOwnsGym(adminId, gymId);
  if (status && !['PENDING','ACTIVE','REJECTED','REVOKED'].includes(status)) throw new AppError('VALIDATION', 'Invalid partnership status');
  return prisma.trainerGymPartnership.findMany({ where: { gymId, ...(status ? { status } : {}) }, include: { provider: { select: { id: true, name: true, email: true, type: true, specializations: true } } }, orderBy: { requestedAt: 'desc' } });
}

async function decide(adminId, partnershipIdParam, decision) {
  const partnershipId = toId(partnershipIdParam, 'partnershipId');
  return prisma.$transaction(async tx => {
    const p = await tx.trainerGymPartnership.findUnique({ where: { id: partnershipId }, include: { gym: { select: { adminId: true } } } });
    if (!p) throw new AppError('NOT_FOUND', 'Partnership request not found');
    if (p.gym.adminId !== adminId) throw new AppError('FORBIDDEN', 'You do not own this gym');
    if (p.status !== 'PENDING') throw new AppError('CONFLICT', 'Only pending partnership requests can be decided');
    return tx.trainerGymPartnership.update({ where: { id: p.id }, data: { status: decision, decidedAt: new Date(), decidedByAdminId: adminId } });
  });
}

async function proposeFee(actor, partnershipIdParam, fee) {
  const partnershipId = toId(partnershipIdParam, 'partnershipId');
  const amount = Number(fee);
  if (!Number.isFinite(amount) || amount < 0 || amount > 100000) throw new AppError('VALIDATION', 'Session fee must be between 0 and 100000 ETB');
  const p = await prisma.trainerGymPartnership.findUnique({ where: { id: partnershipId }, include: { gym: { select: { adminId: true } } } });
  if (!p || p.status !== 'ACTIVE') throw new AppError('NOT_FOUND', 'Active partnership not found');
  const byProvider = Boolean(actor.providerId);
  if (byProvider ? p.providerId !== actor.providerId : p.gym.adminId !== actor.adminId) throw new AppError('FORBIDDEN', 'You are not a party to this partnership');
  return prisma.trainerGymPartnership.update({ where: { id: p.id }, data: { proposedSessionFee: amount, proposedByProvider: byProvider } });
}

async function acceptFee(actor, partnershipIdParam) {
  const partnershipId = toId(partnershipIdParam, 'partnershipId');
  const p = await prisma.trainerGymPartnership.findUnique({ where: { id: partnershipId }, include: { gym: { select: { adminId: true } } } });
  if (!p || p.status !== 'ACTIVE' || p.proposedSessionFee == null) throw new AppError('NOT_FOUND', 'Pending fee proposal not found');
  const isProvider = Boolean(actor.providerId);
  if (isProvider ? (p.providerId !== actor.providerId || p.proposedByProvider !== false) : (p.gym.adminId !== actor.adminId || p.proposedByProvider !== true)) throw new AppError('FORBIDDEN', 'Only the other partnership party can accept this proposal');
  return prisma.trainerGymPartnership.update({ where: { id: p.id }, data: { agreedSessionFee: p.proposedSessionFee, proposedSessionFee: null, proposedByProvider: null } });
}

async function setGymFee(adminId, gymIdParam, fee) {
  const gymId = toId(gymIdParam, 'gymId');
  await assertAdminOwnsGym(adminId, gymId);
  const amount = Number(fee);
  if (!Number.isFinite(amount) || amount < 0 || amount > 100000) throw new AppError('VALIDATION', 'Session fee must be between 0 and 100000 ETB');
  return prisma.gym.update({ where: { id: gymId }, data: { independentTrainerSessionFee: amount }, select: { id: true, name: true, independentTrainerSessionFee: true } });
}

module.exports = { listMine, requestAccess, listForGym, decide, setGymFee, proposeFee, acceptFee };
