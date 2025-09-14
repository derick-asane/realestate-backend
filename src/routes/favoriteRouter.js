const express = require("express");

const router = express.Router();

const favoriteController = require("../controllers/favoriteController");

router.post("/addfavorite", favoriteController.addFavoriteProperty);
router.delete("/removefavorite", favoriteController.removeFavoriteProperty);
router.get("/user/:userId", favoriteController.getUserFavorites);

module.exports = router;
