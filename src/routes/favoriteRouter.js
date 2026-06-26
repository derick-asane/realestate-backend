// src/routes/favoriteRoutes.js

const express = require("express");
const router = express.Router();
const {
  toggleFavorite,
  getMyFavorites,
  checkFavorite,
} = require("../controllers/favoriteController");
const { protect } = require("../middleware/authMiddleware");

router.post("/",                  protect, toggleFavorite);
router.get("/",                   protect, getMyFavorites);
router.get("/check/:propertyId",  protect, checkFavorite);

module.exports = router;