const express = require("express");

const router = express.Router();

const propertyImageController = require("../controllers/propertyImageController");

router.post("/create/:propertyId", propertyImageController.createPropertyImage);
router.delete("/delete/:id", propertyImageController.deletePropertyImage);

module.exports = router;
