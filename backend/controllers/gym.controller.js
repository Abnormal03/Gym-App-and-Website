const {
  getGymsService,
  gymDetails,
  createGym,
  registerGymApplication,
  getMyGymRegistration,
  UpdateDetails,
  checkOwnership,
  isAvailable,
  searchGymsService,
  getGymStreakLeaderboardService,
} = require("../services/gym.service");

const sendError = (res, error, fallbackMessage) => {
  const message = error.message || fallbackMessage;

  const badRequestErrors = [
    "Invalid ID",
    "Invalid gym ID",
    "Invalid user ID",
    "Invalid admin ID",
    "Gym name is required",
    "Gym address is required",
    "Gym name cannot be empty",
    "Gym address cannot be empty",
    "Capacity must be a positive integer",
    "Invalid latitude",
    "Invalid longitude",
    "Opening time and closing time are required",
    "Invalid opening time",
    "Invalid closing time",
    "isActive must be a boolean",
    "Photos must be an array",
    "Amenities must be an array",
    "No gym details provided to update",
    "Slot start and end are required",
    "Invalid slot range",
    "Booking start must be in the future",
    "Invalid gym capacity",
    "No gym details provided to update",
  ];

  if (
    badRequestErrors.includes(message) ||
    message.startsWith("Unsupported gym fields:")
  ) {
    return res.status(400).json({
      success: false,
      message,
    });
  }

  if (message === "Gym not found") {
    return res.status(404).json({
      success: false,
      message,
    });
  }

  if (message === "Gym is not active") {
    return res.status(409).json({
      success: false,
      message,
    });
  }

  console.error(`${fallbackMessage}:`, error);

  return res.status(500).json({
    success: false,
    message: fallbackMessage,
  });
};

const GetGyms = async (req, res) => {
  try {
    const gyms = await getGymsService();

    return res.status(200).json({
      success: true,
      ...(gyms.length === 0 ? { message: "No gyms found" } : {}),
      gyms,
    });
  } catch (error) {
    return sendError(res, error, "Failed to get gyms");
  }
};

const getGymDetails = async (req, res) => {
  try {
    const gymId = Number(req.params.id);

    if (!Number.isSafeInteger(gymId) || gymId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid gym ID",
      });
    }

    const details = await gymDetails(gymId);

    return res.status(200).json({
      success: true,
      gymDetails: details,
    });
  } catch (error) {
    return sendError(res, error, "Failed to get gym details");
  }
};


const { z } = require("zod");
const gymRegistrationSchema = z.object({
  ownerName: z.string().trim().min(2).max(100),
  ownerEmail: z.string().trim().email().max(120),
  password: z.string().min(8).max(72).regex(/[A-Za-z]/).regex(/\d/),
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().min(3).max(300),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  openingTime: z.string().trim().min(1).max(20),
  closingTime: z.string().trim().min(1).max(20),
  capacity: z.coerce.number().int().positive(),
  photos: z.array(z.string().url()).max(20).optional(),
  amenities: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
}).strict();

const registerGym = async (req, res, next) => {
  try {
    const input = gymRegistrationSchema.parse(req.body);
    const result = await registerGymApplication(input);
    const token = require("jsonwebtoken").sign({ userId: result.admin.id, role: "gym_admin_pending" }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "7d" });
    return res.status(201).json({ success: true, ...result, token });
  } catch (error) {
    if (error?.name === "ZodError") return res.status(400).json({ success: false, message: "Invalid gym registration", errors: error.flatten() });
    if (error?.code === "P2034") return res.status(409).json({ success: false, message: "Registration could not be accepted. Check the email and gym details." });
    if (error?.code === "ALREADY_EXISTS") return res.status(409).json({ success: false, message: error.message });
    return sendError(res, error, "Failed to submit gym registration");
  }
};

const myGymRegistration = async (req, res, next) => {
  try { return res.json({ success: true, registration: await getMyGymRegistration(req.auth.id) }); }
  catch (error) { return next(error); }
};

const addGym = async (req, res) => {
  try {
    const {
      name,
      address,
      latitude,
      longitude,
      openingTime,
      closingTime,
      capacity,
      photos,
      amenities,
    } = req.body;

    if (
      !name ||
      !address ||
      latitude === undefined ||
      longitude === undefined ||
      !openingTime ||
      !closingTime ||
      capacity === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Full detail is needed",
      });
    }

    const gym = await createGym({
      name,
      address,
      latitude,
      longitude,
      openingTime,
      closingTime,
      capacity,
      photos,
      amenities,
      adminId: req.user.id,
    });

    return res.status(201).json({
      success: true,
      gym,
    });
  } catch (error) {
    return sendError(res, error, "Failed to add gym");
  }
};

const updateGym = async (req, res) => {
  try {
    const gymId = Number(req.params.id);

    if (!Number.isSafeInteger(gymId) || gymId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid gym ID",
      });
    }

    const isOwner = await checkOwnership(req.user.id, gymId);

    if (!isOwner) {
      return res.status(403).json({
        success: false,
        message: "You are not the owner of this gym",
      });
    }

    const updatedGym = await UpdateDetails({
      id: gymId,
      adminId: req.user.id,
      ...req.body,
    });

    return res.status(200).json({
      success: true,
      updatedGym,
    });
  } catch (error) {
    if (error.message === "Gym not found") {
      return res.status(404).json({
        success: false,
        message: error.message,
      });
    }

    if (error.message === "You are not the owner of this gym") {
      return res.status(403).json({
        success: false,
        message: error.message,
      });
    }

    return sendError(res, error, "Failed to update gym");
  }
};

const checkAvailability = async (req, res) => {
  try {
    const { id } = req.params;
    const { slot_start, slot_end } = req.query;

    const available = await isAvailable(id, slot_start, slot_end);

    return res.status(200).json({
      success: true,
      available,
    });
  } catch (error) {
    return sendError(res, error, "Failed to check availability");
  }
};

const searchGyms = async (req, res) => {
  try {
    const name = req.query.name?.trim();
    const location = req.query.location?.trim();

    if (!name && !location) {
      return res.status(400).json({
        success: false,
        message: "Please provide a gym name or location",
      });
    }

    const gyms = await searchGymsService(name, location);

    return res.status(200).json({
      success: true,
      ...(gyms.length === 0 ? { message: "No gyms found" } : {}),
      gyms,
    });
  } catch (error) {
    return sendError(res, error, "Failed to search gyms");
  }
};

const getGymStreakLeaderboard = async (req, res) => {
  try {
    const gymId = req.params.id;
    const callerUserId = req.user?.id ?? req.auth?.userId;

    if (!callerUserId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await getGymStreakLeaderboardService(gymId, callerUserId);

    return res.status(200).json({
      success: true,
      data: result,
      gymId: result.gymId,
      gymName: result.gymName,
      leaderboard: result.leaderboard,
      caller: result.caller,
    });
  } catch (error) {
    if (error && error.code === "NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: error.message,
      });
    }

    if (error && error.code === "VALIDATION") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return sendError(res, error, "Failed to fetch gym streak leaderboard");
  }
};

module.exports = {
  GetGyms,
  getGymDetails,
  addGym,
  registerGym,
  myGymRegistration,
  updateGym,
  checkAvailability,
  searchGyms,
  getGymStreakLeaderboard,
};
