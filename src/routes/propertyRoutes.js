// src/routes/propertyRoutes.js

const express = require("express");
const router = express.Router();
const {
  createProperty,
  getAllProperties,
  getPropertyById,
  getMyProperties,
  updateProperty,
  updatePropertyStatus,
  deleteProperty,
  getPropertiesForMap,
} = require("../controllers/propertyController");
const { protect, restrictTo } = require("../middleware/authMiddleware");

// ─── Public routes ────────────────────────────────────────────────────────────
router.get("/",          getAllProperties);
router.get("/map",       getPropertiesForMap);
router.get("/:id",       getPropertyById);

// ─── Protected routes ─────────────────────────────────────────────────────────
router.get("/my/listings", protect, restrictTo("OWNER", "ADMIN"), getMyProperties);
router.post("/",           protect, restrictTo("OWNER", "ADMIN"), createProperty);
router.put("/:id",         protect, updateProperty);
router.patch("/:id/status",protect, updatePropertyStatus);
router.delete("/:id",      protect, deleteProperty);

module.exports = router;