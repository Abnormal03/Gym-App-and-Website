const { z } = require("zod");
const websiteService = require("../services/website.service");

const settingsSchema = z.object({
  logoUrl: z.string().url().max(2048).refine((value) => /^https?:\/\//i.test(value), "Logo must use http or https").nullable(),
  headline: z.string().trim().min(1).max(120).nullable(),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a six-digit hex color"),
  intro: z.string().trim().max(500).nullable(),
  contactEmail: z.string().trim().email().max(120).nullable(),
  contactPhone: z.string().trim().min(1).max(40).nullable(),
}).strict().partial().refine((value) => Object.keys(value).length > 0, "Provide at least one website field");

const publicationSchema = z.object({ websitePublished: z.boolean() }).strict();

const getPublicWebsite = async (req, res, next) => {
  try {
    const result = await websiteService.getPublicGymWebsite(req.params.id);
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

const getAdminWebsite = async (req, res, next) => {
  try {
    const result = await websiteService.getAdminWebsite(Number(req.user.id));
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

const updateAdminWebsite = async (req, res, next) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: "Invalid website settings", errors: parsed.error.flatten() });
  try {
    const website = await websiteService.updateAdminWebsite(Number(req.user.id), parsed.data);
    return res.status(200).json({ success: true, website });
  } catch (error) {
    return next(error);
  }
};

const updateGymWebsitePublication = async (req, res, next) => {
  const parsed = publicationSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: "websitePublished must be a boolean" });
  try {
    const gym = await websiteService.setGymWebsitePublished(Number(req.user.id), req.params.gymId, parsed.data.websitePublished);
    return res.status(200).json({ success: true, gym });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getPublicWebsite, getAdminWebsite, updateAdminWebsite, updateGymWebsitePublication };
