// src/controllers/propertyImageController.js

const { PrismaClient } = require("@prisma/client");
const path = require("path");
const fs = require("fs");

const prisma = new PrismaClient();

// ─── Upload Images (OWNER only) ───────────────────────────────────────────────

const uploadImages = async (req, res) => {
  try {
    const { id } = req.params;
    const propertyId = parseInt(id);

    // Check property exists and belongs to owner
    const property = await prisma.property.findUnique({
      where: { id: propertyId },
      include: { images: true },
    });

    if (!property) {
      return res.status(404).json({
        status: false,
        message: "Property not found",
      });
    }

    if (property.ownerId !== req.user.id && req.user.role !== "ADMIN") {
      return res.status(403).json({
        status: false,
        message: "You do not have permission to upload images for this property",
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        status: false,
        message: "No image files provided",
      });
    }

    // Limit total images per property to 10
    const currentCount = property.images.length;
    const incomingCount = req.files.length;

    if (currentCount + incomingCount > 10) {
      // Delete the uploaded files since we won't use them
      req.files.forEach((file) => {
        if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      });

      return res.status(400).json({
        status: false,
        message: `A property can have at most 10 images. You already have ${currentCount}, trying to add ${incomingCount}`,
      });
    }

    // Save all image records
    const imageData = req.files.map((file) => ({
      url: `/uploads/properties/${file.filename}`,
      propertyId,
    }));

    await prisma.image.createMany({ data: imageData });

    // Return updated images list
    const updatedImages = await prisma.image.findMany({
      where: { propertyId },
    });

    return res.status(201).json({
      status: true,
      message: `${req.files.length} image(s) uploaded successfully`,
      data: updatedImages,
    });
  } catch (error) {
    console.error("UploadImages error:", error);

    // Clean up uploaded files on error
    if (req.files) {
      req.files.forEach((file) => {
        if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      });
    }

    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get All Images for a Property (public) ───────────────────────────────────

const getPropertyImages = async (req, res) => {
  try {
    const { id } = req.params;

    const property = await prisma.property.findUnique({
      where: { id: parseInt(id) },
    });

    if (!property) {
      return res.status(404).json({
        status: false,
        message: "Property not found",
      });
    }

    const images = await prisma.image.findMany({
      where: { propertyId: parseInt(id) },
    });

    return res.status(200).json({
      status: true,
      message: "Images fetched successfully",
      data: images,
    });
  } catch (error) {
    console.error("GetPropertyImages error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Delete Single Image (OWNER / ADMIN) ──────────────────────────────────────

const deleteImage = async (req, res) => {
  try {
    const { id } = req.params; // image id

    const image = await prisma.image.findUnique({
      where: { id: parseInt(id) },
      include: {
        property: {
          select: { ownerId: true },
        },
      },
    });

    if (!image) {
      return res.status(404).json({
        status: false,
        message: "Image not found",
      });
    }

    if (image.property.ownerId !== req.user.id && req.user.role !== "ADMIN") {
      return res.status(403).json({
        status: false,
        message: "You do not have permission to delete this image",
      });
    }

    // Delete file from disk
    const filename = path.basename(image.url);
    const filePath = path.join(__dirname, "../../uploads/properties", filename);

    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // Delete record from DB
    await prisma.image.delete({ where: { id: parseInt(id) } });

    return res.status(200).json({
      status: true,
      message: "Image deleted successfully",
    });
  } catch (error) {
    console.error("DeleteImage error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Delete All Images for a Property (OWNER / ADMIN) ────────────────────────

const deleteAllImages = async (req, res) => {
  try {
    const { id } = req.params; // property id
    const propertyId = parseInt(id);

    const property = await prisma.property.findUnique({
      where: { id: propertyId },
      include: { images: true },
    });

    if (!property) {
      return res.status(404).json({
        status: false,
        message: "Property not found",
      });
    }

    if (property.ownerId !== req.user.id && req.user.role !== "ADMIN") {
      return res.status(403).json({
        status: false,
        message: "You do not have permission to delete images for this property",
      });
    }

    // Delete all files from disk
    property.images.forEach((image) => {
      const filename = path.basename(image.url);
      const filePath = path.join(
        __dirname,
        "../../uploads/properties",
        filename
      );
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    });

    // Delete all records from DB
    await prisma.image.deleteMany({ where: { propertyId } });

    return res.status(200).json({
      status: true,
      message: "All images deleted successfully",
    });
  } catch (error) {
    console.error("DeleteAllImages error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

module.exports = {
  uploadImages,
  getPropertyImages,
  deleteImage,
  deleteAllImages,
};