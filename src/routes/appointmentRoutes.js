// src/routes/appointmentRoutes.js

const express = require("express");
const router = express.Router();
const {
  bookAppointment,
  getMyAppointments,
  getPropertyAppointments,
  updateAppointmentStatus,
  cancelAppointment,
  getAllAppointments,
} = require("../controllers/appointmentController");
const { protect, restrictTo } = require("../middleware/authMiddleware");

// ─── Admin routes ─────────────────────────────────────────────────────────────
router.get("/all", protect, restrictTo("ADMIN"), getAllAppointments);

// ─── Owner routes ─────────────────────────────────────────────────────────────
router.get("/property/:id", protect, restrictTo("OWNER", "ADMIN"), getPropertyAppointments);

// ─── User routes ──────────────────────────────────────────────────────────────
router.post("/",              protect, bookAppointment);
router.get("/",               protect, getMyAppointments);
router.patch("/:id/status",   protect, updateAppointmentStatus);
router.patch("/:id/cancel",   protect, cancelAppointment);

module.exports = router;