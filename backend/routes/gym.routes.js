const express = require("express");
const router = express.Router();

const {
  GetGyms,
  getGymDetails,
  addGym,
  registerGym,
  myGymRegistration,
  updateGym,
  checkAvailability,
  searchGyms,
  getGymStreakLeaderboard,
} = require("../controllers/gym.controller");

const {
  getGymProvidersController,
  getGymTrainerOffersController,
} = require("../controllers/provider.controller");

const { protect, requireRole } = require("../middleware/auth.middleware");
const { getPublicWebsite } = require("../controllers/website.controller");

// Only gym admins can create or update gyms.
const adminOnly = requireRole("GYM_ADMIN");

// Public gym-owner application and pending owner status
router.post("/register", registerGym);
router.get("/my-registration", ...requireRole("GYM_ADMIN_PENDING"), myGymRegistration);

// Get all gyms
router.get("/", protect, GetGyms);

// Public custom gym pages expose only explicitly published, approved, active gyms.
router.get("/public/:id/website", getPublicWebsite);

// Search gyms
router.get("/search", protect, searchGyms);

// Gym streak leaderboard
router.get("/:id/leaderboard", protect, getGymStreakLeaderboard);
router.get("/:id/streak-leaderboard", protect, getGymStreakLeaderboard);
router.get("/:id/streakLeaderboard", protect, getGymStreakLeaderboard);

// Check gym availability
router.get("/:id/availability", protect, checkAvailability);

// Get providers belonging to a gym
router.get("/:id/providers", protect, getGymProvidersController);
router.get("/:id/trainer-offers", protect, getGymTrainerOffersController);

// Get gym details by ID
router.get("/:id", protect, getGymDetails);

// Create a gym (GYM_ADMIN only)
router.post("/", protect, adminOnly, addGym);

// Update a gym (GYM_ADMIN only)
router.put("/:id", protect, adminOnly, updateGym);

module.exports = router;
