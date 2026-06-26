// src/services/multer.js

const multer = require("multer");
const path = require("path");
const fs = require("fs");

// ─── Ensure upload directories exist ─────────────────────────────────────────
const uploadDir = path.join(__dirname, "../../uploads/properties");
const avatarDir = path.join(__dirname, "../../uploads/avatars");

if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
if (!fs.existsSync(avatarDir)) fs.mkdirSync(avatarDir, { recursive: true });

// ─── Storage: property images ─────────────────────────────────────────────────
const propertyStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const unique = `property_${Date.now()}_${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, unique);
  },
});

// ─── Storage: avatar images ───────────────────────────────────────────────────
const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, avatarDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const unique = `avatar_${Date.now()}_${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, unique);
  },
});

// ─── File filter: images only ─────────────────────────────────────────────────
const imageFilter = (req, file, cb) => {
  if (file.mimetype.startsWith("image/")) {
    cb(null, true);
  } else {
    cb(new Error("Only image files are allowed"), false);
  }
};

// ─── Multer instances ─────────────────────────────────────────────────────────
const uploadProperty = multer({
  storage: propertyStorage,
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB per file
});

const uploadAvatar = multer({
  storage: avatarStorage,
  fileFilter: imageFilter,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB for avatars
});

// ─── Exports ──────────────────────────────────────────────────────────────────
module.exports = {
  uploadMultiple: uploadProperty.array("images", 10),
  uploadSingle: uploadAvatar.single("profilePicture"),
};