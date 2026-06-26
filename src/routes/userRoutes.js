// src/routes/userRoutes.js

const express = require("express");
const router = express.Router();
const {
  getAllUsers,
  getUserById,
  updateProfile,
  uploadProfilePicture,
  updateUserRole,
  deleteUser,
} = require("../controllers/userController");
const { protect, restrictTo } = require("../middleware/authMiddleware");
const { uploadSingle } = require("../services/multer");

// ─── Admin routes ─────────────────────────────────────────────────────────────
router.get("/",              protect, restrictTo("ADMIN"), getAllUsers);
router.get("/:id",           protect, restrictTo("ADMIN"), getUserById);
router.patch("/:id/role",    protect, restrictTo("ADMIN"), updateUserRole);
router.delete("/:id",        protect, deleteUser);

// ─── Own account routes ───────────────────────────────────────────────────────
router.put("/profile",       protect, updateProfile);
router.post("/profile/picture", protect, uploadSingle, uploadProfilePicture);

module.exports = router;