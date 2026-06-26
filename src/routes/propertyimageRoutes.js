// src/routes/propertyImageRoutes.js

const express = require("express");
const router = express.Router();
const {
  uploadImages,
  getPropertyImages,
  deleteImage,
  deleteAllImages,
} = require("../controllers/propertyImageController");
const { protect, restrictTo } = require("../middleware/authMiddleware");
const { uploadMultiple } = require("../services/multer");

// ─── Public routes ────────────────────────────────────────────────────────────
router.get("/:id/images", getPropertyImages);

// ─── Protected routes ─────────────────────────────────────────────────────────
router.post(
  "/:id/images",
  protect,
  restrictTo("OWNER", "ADMIN"),
  uploadMultiple,
  uploadImages
);
router.delete(
  "/:id/images",
  protect,
  deleteAllImages
);
router.delete(
  "/images/:id",
  protect,
  deleteImage
);

module.exports = router;