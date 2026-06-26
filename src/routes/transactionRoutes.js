// src/routes/transactionRoutes.js

const express = require("express");
const router = express.Router();
const {
  createTransaction,
  getMyTransactions,
  getPropertyTransactions,
  updateTransactionStatus,
  getAllTransactions,
} = require("../controllers/transactionController");
const { protect, restrictTo } = require("../middleware/authMiddleware");

// ─── Admin routes ─────────────────────────────────────────────────────────────
router.get("/all",              protect, restrictTo("ADMIN"), getAllTransactions);
router.patch("/:id/status",     protect, restrictTo("ADMIN"), updateTransactionStatus);

// ─── Owner routes ─────────────────────────────────────────────────────────────
router.get("/property/:id",     protect, restrictTo("OWNER", "ADMIN"), getPropertyTransactions);

// ─── User routes ──────────────────────────────────────────────────────────────
router.post("/",                protect, createTransaction);
router.get("/",                 protect, getMyTransactions);

module.exports = router;