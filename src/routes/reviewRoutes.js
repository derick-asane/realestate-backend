const express = require("express");

const router = express.Router();

const reviewController = require("../controllers/reviewController");

router.post("/create/:propertyId", reviewController.createReview);
router.get("/property/:propertyId", reviewController.getPropertyReviews);
router.get("/user/:userId", reviewController.getUserReviews);
router.delete("/delete/:reviewId", reviewController.deleteReview);
