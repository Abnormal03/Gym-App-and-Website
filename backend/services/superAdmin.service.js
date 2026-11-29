const prisma = require('../config/prisma');
const { AppError } = require('../utils/errors');

async function getProfile(superAdminId) {
  const [profile, gyms, gymAdmins] = await Promise.all([
    prisma.superAdmin.findUnique({ where: { id: superAdminId }, select: { id: true, name: true, email: true, createdAt: true } }),
    prisma.gym.count(),
    prisma.gymAdmin.count(),
  ]);
  if (!profile) throw new AppError('NOT_FOUND', 'Platform admin not found');
  return { profile, overview: { gyms, gymAdmins } };
}

async function listRegistrations(status, page, limit) {
  const where = status ? { approvalStatus: status } : {};
  const [registrations, total] = await Promise.all([
    prisma.gym.findMany({ where, orderBy: { reviewRequestedAt: 'desc' }, skip: (page - 1) * limit, take: limit,
      select: { id: true, name: true, address: true, latitude: true, longitude: true, openingTime: true, closingTime: true, capacity: true, photos: true, amenities: true, createdAt: true, reviewRequestedAt: true, isActive: true, approvalStatus: true,
        admin: { select: { id: true, name: true, email: true } },
        approvalAudits: { orderBy: { createdAt: 'desc' }, take: 1, include: { superAdmin: { select: { id: true, name: true, email: true } } } },
      },
    }), prisma.gym.count({ where }),
  ]);
  return { registrations, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

async function decide(gymId, actorId, decision, reason) {
  return prisma.$transaction(async (tx) => {
    const gym = await tx.gym.findUnique({ where: { id: gymId }, select: { id: true, name: true, approvalStatus: true } });
    if (!gym) throw new AppError('NOT_FOUND', 'Gym registration not found');
    if (gym.approvalStatus !== 'PENDING') throw new AppError('ALREADY_EXISTS', 'Only pending registrations can be decided');
    const updated = await tx.gym.update({ where: { id: gymId }, data: { approvalStatus: decision }, select: { id: true, name: true, approvalStatus: true, createdAt: true } });
    const audit = await tx.gymApprovalAudit.create({ data: { gymId, superAdminId: actorId, decision, reason: reason || null }, select: { id: true, gymId: true, superAdminId: true, decision: true, reason: true, createdAt: true } });
    return { registration: updated, audit };
  });
}

async function listTrainerApplications(status, page, limit) {
  const where = { type: 'TRAINER', gymId: null, ...(status ? { approvalStatus: status } : {}) };
  const [applications, total] = await Promise.all([
    prisma.provider.findMany({ where, orderBy: { submittedAt: 'desc' }, skip: (page - 1) * limit, take: limit,
      select: { id: true, type: true, name: true, email: true, phone: true, bio: true, specializations: true, experienceYears: true, certifications: true, createdAt: true, submittedAt: true, approvalStatus: true, reviewedAt: true, rejectionReason: true,
        approvalAudits: { orderBy: { createdAt: 'desc' }, take: 1, select: { decision: true, reason: true, createdAt: true, superAdmin: { select: { id: true, name: true, email: true } } } },
      },
    }), prisma.provider.count({ where }),
  ]);
  return { applications, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

async function decideTrainerApplication(providerId, actorId, decision, reason) {
  return prisma.$transaction(async (tx) => {
    const app = await tx.provider.findFirst({ where: { id: providerId, type: 'TRAINER', gymId: null }, select: { id: true, name: true, approvalStatus: true } });
    if (!app) throw new AppError('NOT_FOUND', 'Trainer application not found');
    if (app.approvalStatus !== 'PENDING') throw new AppError('ALREADY_EXISTS', 'Only pending trainer applications can be decided');
    const changed = await tx.provider.updateMany({ where: { id: providerId, approvalStatus: 'PENDING' }, data: {
      approvalStatus: decision, isActive: decision === 'APPROVED', reviewedAt: new Date(), reviewedBySuperAdminId: actorId,
      rejectionReason: decision === 'REJECTED' ? reason : null,
    } });
    if (changed.count !== 1) throw new AppError('ALREADY_EXISTS', 'Trainer application has already been decided');
    const audit = await tx.providerApprovalAudit.create({ data: { providerId, superAdminId: actorId, decision, reason: decision === 'REJECTED' ? reason : null } });
    return { application: { ...app, approvalStatus: decision }, audit };
  });
}
module.exports = { getProfile, listRegistrations, decide, listTrainerApplications, decideTrainerApplication };
