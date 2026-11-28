const prisma = require("../config/prisma");
const { AppError } = require("../utils/errors");

const websiteSelect = {
  websiteLogoUrl: true,
  websiteHeadline: true,
  websitePrimaryColor: true,
  websiteIntro: true,
  websiteContactEmail: true,
  websiteContactPhone: true,
};

function toWebsite(admin) {
  return {
    logoUrl: admin.websiteLogoUrl,
    headline: admin.websiteHeadline,
    primaryColor: admin.websitePrimaryColor || "#1D4ED8",
    intro: admin.websiteIntro,
    contactEmail: admin.websiteContactEmail,
    contactPhone: admin.websiteContactPhone,
  };
}

function positiveId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw new AppError("VALIDATION", "Invalid gym ID");
  return id;
}

async function getAdminWebsite(adminId) {
  const [admin, gyms] = await Promise.all([
    prisma.gymAdmin.findUnique({ where: { id: adminId }, select: websiteSelect }),
    prisma.gym.findMany({
      where: { adminId },
      select: { id: true, name: true, address: true, latitude: true, longitude: true, openingTime: true, closingTime: true, photos: true, amenities: true, approvalStatus: true, isActive: true, websitePublished: true },
      orderBy: { name: "asc" },
    }),
  ]);
  if (!admin) throw new AppError("NOT_FOUND", "Gym admin not found");
  return { website: toWebsite(admin), gyms };
}

async function updateAdminWebsite(adminId, input) {
  const data = {};
  if (Object.hasOwn(input, "logoUrl")) data.websiteLogoUrl = input.logoUrl;
  if (Object.hasOwn(input, "headline")) data.websiteHeadline = input.headline;
  if (Object.hasOwn(input, "primaryColor")) data.websitePrimaryColor = input.primaryColor;
  if (Object.hasOwn(input, "intro")) data.websiteIntro = input.intro;
  if (Object.hasOwn(input, "contactEmail")) data.websiteContactEmail = input.contactEmail;
  if (Object.hasOwn(input, "contactPhone")) data.websiteContactPhone = input.contactPhone;
  if (!Object.keys(data).length) throw new AppError("VALIDATION", "Provide at least one website field");

  const admin = await prisma.gymAdmin.update({ where: { id: adminId }, data, select: websiteSelect });
  return toWebsite(admin);
}

async function setGymWebsitePublished(adminId, rawGymId, websitePublished) {
  const gymId = positiveId(rawGymId);
  const ownedGym = await prisma.gym.findFirst({ where: { id: gymId, adminId }, select: { id: true, name: true, address: true, approvalStatus: true, isActive: true, websitePublished: true, admin: { select: { websiteHeadline: true } } } });
  if (!ownedGym) throw new AppError("NOT_FOUND", "Gym not found");
  if (websitePublished && (ownedGym.approvalStatus !== "APPROVED" || !ownedGym.isActive)) {
    throw new AppError("ALREADY_EXISTS", "Only approved, active gyms can publish a website");
  }
  if (websitePublished && !ownedGym.admin.websiteHeadline?.trim()) {
    throw new AppError("VALIDATION", "Add a shared headline before publishing a gym website");
  }

  const where = { id: gymId, adminId };
  if (websitePublished) Object.assign(where, { approvalStatus: "APPROVED", isActive: true });
  const result = await prisma.gym.updateMany({ where, data: { websitePublished } });
  if (!result.count && websitePublished) throw new AppError("ALREADY_EXISTS", "Gym must remain approved and active to publish");
  const gym = await prisma.gym.findFirst({ where: { id: gymId, adminId }, select: { id: true, name: true, address: true, approvalStatus: true, isActive: true, websitePublished: true } });
  return gym;
}

async function getPublicGymWebsite(rawGymId) {
  const gymId = positiveId(rawGymId);
  const gym = await prisma.gym.findFirst({
    where: { id: gymId, approvalStatus: "APPROVED", isActive: true, websitePublished: true },
    select: {
      id: true,
      name: true,
      address: true,
      latitude: true,
      longitude: true,
      openingTime: true,
      closingTime: true,
      photos: true,
      amenities: true,
      admin: { select: websiteSelect },
      packages: {
        where: { isActive: true },
        select: { id: true, name: true, type: true, price: true, durationDays: true, benefits: true },
        orderBy: { id: "asc" },
      },
    },
  });
  if (!gym) throw new AppError("NOT_FOUND", "Gym not found");
  const { admin, ...publicGym } = gym;
  return { gym: publicGym, website: toWebsite(admin) };
}

module.exports = { getAdminWebsite, updateAdminWebsite, setGymWebsitePublished, getPublicGymWebsite };
