// src/routes/reportRoutes.js

const express = require("express");
const router = express.Router();
const {
  createReport,
  getMyReports,
  getAllReports,
  getReportById,
  updateReportStatus,
  deleteReport,
} = require("../controllers/reportController");
const { protect, restrictTo } = require("../middleware/authMiddleware");

// ─── Admin routes ─────────────────────────────────────────────────────────────
router.get("/all",          protect, restrictTo("ADMIN"), getAllReports);
router.get("/:id",          protect, restrictTo("ADMIN"), getReportById);
router.patch("/:id/status", protect, restrictTo("ADMIN"), updateReportStatus);
router.delete("/:id",       protect, restrictTo("ADMIN"), deleteReport);

// ─── User routes ──────────────────────────────────────────────────────────────
router.post("/",            protect, createReport);
router.get("/",             protect, getMyReports);

module.exports = router;