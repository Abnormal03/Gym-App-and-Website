const express = require("express");
const { requireRole } = require("../middleware/auth.middleware");
const ctrl = require("../controllers/payout.controller");

const router = express.Router();

const providerRoles = requireRole(
  "TRAINER",
  "PHYSIOTHERAPIST",
  "NUTRITION_CONSULTANT",
);
const adminOnly = requireRole("GYM_ADMIN");

router.get("/me/earnings", ...providerRoles, ctrl.getMyEarnings);
router.post("/me/payouts", ...providerRoles, ctrl.requestPayout);
router.get("/me/payouts", ...providerRoles, ctrl.getMyPayouts);

router.get("/admin/payouts", ...adminOnly, ctrl.getAdminPayouts);
router.get("/admin/gym-ledger", ...adminOnly, ctrl.getGymLedger);
router.post("/admin/payouts/request", ...adminOnly, ctrl.requestGymPayout);
router.post("/admin/payouts/:id/mark-paid", ...adminOnly, ctrl.markPayoutPaid);
router.post("/admin/payouts/:id/reject", ...adminOnly, ctrl.rejectPayout);

module.exports = router;
