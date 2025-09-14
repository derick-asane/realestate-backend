const express = require("express");

const router = express.Router();

const propertyController = require("../controllers/propertyController");
const multerMiddleware = require("../services/multer");

router.post(
  "/create",
  multerMiddleware.uploadPropertyImages,
  propertyController.createProperty
);
router.get("/", propertyController.getAllProperties);
router.get("/owner", propertyController.getOwnersProperties);
router.get("/:id", propertyController.getPropertyById);
router.put(
  "/update/:id",
  multerMiddleware.uploadPropertyImages,
  propertyController.updateProperty
);
router.delete("/delete/:id", propertyController.deleteProperty);
router.get("/user/:id", propertyController.getUserProperties);
module.exports = router;
