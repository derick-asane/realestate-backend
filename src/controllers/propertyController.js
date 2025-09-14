const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
const path = require("path");
const fs = require("fs");
const winstonLogger = require("../services/winston");
// Create property with images
exports.createProperty = async (req, res) => {
  console.log("req.body:", req.body);
  console.log("req.files:", req.files);
  const {
    title,
    description,
    price,
    location,
    latitude,
    purpose,
    longitude,
    bedrooms,
    bathrooms,
    size,
    propertyType,
    status,
    ownerId,
  } = req.body;

  // Validate required fields
  if (!title || !price || !ownerId) {
    return res.status(400).json({
      message: "Title, price, and ownerId are required",
    });
  }
  try {
    // Start a database transaction
    const result = await prisma.$transaction(async (prisma) => {
      // Create the property first
      const property = await prisma.property.create({
        data: {
          title,
          description,
          price: parseFloat(price),
          location,
          latitude: latitude ? parseFloat(latitude) : null,
          longitude: longitude ? parseFloat(longitude) : null,
          bedrooms: parseInt(bedrooms),
          bathrooms: parseInt(bathrooms),
          purpose,
          size: parseFloat(size),
          propertyType,
          status,
          ownerId: parseInt(ownerId),
        },
      });

      // Handle image uploads if any files were uploaded
      if (req.files && req.files.length > 0) {
        const imageData = req.files.map((file, index) => ({
          propertyId: property.id,
          url: `/uploads/properties/${file.filename}`, // Store relative path
          // fileName: file.filename,
          // originalName: file.originalname,
          // mimeType: file.mimetype,
          // size: file.size,
          // order: index + 1, // Order of images for display
        }));

        // Create image records in bulk
        await prisma.image.createMany({
          data: imageData,
        });
      }

      // Return property with images
      const propertyWithImages = await prisma.property.findUnique({
        where: { id: property.id },
        include: {
          images: true,
          owner: true,
        },
      });

      return propertyWithImages;
    });

    res.status(201).json({
      data: result,
      message: "Property created successfully with images",
      isOk: true,
    });
  } catch (err) {
    // If there's an error, clean up uploaded files
    if (req.files && req.files.length > 0) {
      req.files.forEach((file) => {
        const filePath = path.join("uploads/properties", file.filename);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      });
    }

    console.error("Property creation error:", err);
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};

//get all properties
exports.getAllProperties = async (req, res) => {
  try {
    const properties = await prisma.property.findMany({
      include: {
        images: true,
        owner: true,
        favorites: true,
      },
    });

    if (!properties) {
      return res.status(500).json({
        message: "Error fetching properties",
      });
    }

    res.status(200).json({
      data: properties,
      message: "Properties fetched successfully ...",
    });
  } catch (err) {
    console.log("Server error ...");
    return res.status(500).json({
      message: `server error ${err.message}`,
    });
  }
};
//get users properties
exports.getOwnersProperties = async (req, res) => {
  const { id } = req.query;

  try {
    const ownerProperties = await prisma.property.findMany({
      where: {
        ownerId: Number(id),
      },
      include: {
        images: true,
      },
    });

    if (!ownerProperties) {
      return res.status(404).json({
        messsage: "No property found for this user",
      });
    }

    res.status(200).json({
      data: ownerProperties,
      message: "User properties fetched successfully ...",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error ${err.message}`,
    });
  }
};

//get property by id
exports.getPropertyById = async (req, res) => {
  const { id } = req.params;

  try {
    const property = await prisma.property.findUnique({
      where: {
        id: Number(id),
      },
      include: {
        images: true,
        features: true,
      },
    });

    if (!property) {
      return res.status(404).json({
        message: "Property not found",
      });
    }

    res.status(200).json({
      data: property,
      message: "Property fetched successfully ...",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error ${err.message}`,
    });
  }
};

// Update property with image handling
exports.updateProperty = async (req, res) => {
  console.log("Received PUT request body:", req.body);
  console.log("Received PUT request files:", req.files); // Added for debugging
  const { id } = req.params;
  winstonLogger.info(`Attempting to update property with ID: ${id}`); // Log attempt

  try {
    // 1. Parse the JSON strings
    const { editingProperty, imagesToRemove } = req.body; // Destructure JSON strings
    const parsedProperty = JSON.parse(editingProperty); // Parse property data
    const parsedImagesToRemove = JSON.parse(imagesToRemove || "[]"); // Parse imagesToRemove (handle null case)
    console.log("Parsed property data:", parsedProperty);
    const newImages = req.files;
    // Use a transaction to ensure atomicity
    const result = await prisma.$transaction(async (prisma) => {
      // 1. Delete old images
      if (parsedImagesToRemove && parsedImagesToRemove.length > 0) {
        // First, fetch the image records to get their file paths
        const imagesToDelete = await prisma.image.findMany({
          where: {
            id: {
              in: parsedImagesToRemove.map(Number),
            },
          },
        });

        // Delete the files from the file system
        imagesToDelete.forEach((image) => {
          const filePath = path.join(__dirname, "..", "..", image.url);
          console.log("Attempting to delete file at:", filePath); // Added for debugging
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            console.log("File deleted successfully.");
          } else {
            console.warn("File not found, skipping deletion:", filePath);
          }
        });

        // Then, delete the records from the database
        await prisma.image.deleteMany({
          where: {
            id: {
              in: parsedImagesToRemove.map(Number),
            },
          },
        });
      }

      // 2. Update the property's text data
      const updatedProperty = await prisma.property.update({
        where: { id: Number(id) },
        data: {
          title: parsedProperty.title,
          description: parsedProperty.description,
          price: parseFloat(parsedProperty.price),
          location: parsedProperty.location,
          latitude: parsedProperty.latitude
            ? parseFloat(parsedProperty.latitude)
            : null,
          longitude: parsedProperty.longitude
            ? parseFloat(parsedProperty.longitude)
            : null,
          bedrooms: parseInt(parsedProperty.bedrooms),
          bathrooms: parseInt(parsedProperty.bathrooms),
          size: parseFloat(parsedProperty.size),
          propertyType: parsedProperty.propertyType,
          status: parsedProperty.status,
        },
      });

      // 3. Add new images
      if (req.files && req.files.length > 0) {
        console.log("New images to add:", req.files.length); // Added for debugging
        const imageData = req.files.map((file) => ({
          propertyId: Number(id),
          url: `/uploads/properties/${file.filename}`,
        }));
        await prisma.image.createMany({
          data: imageData,
        });
      }

      // Return the updated property with all its images
      const propertyWithImages = await prisma.property.findUnique({
        where: { id: updatedProperty.id },
        include: {
          images: true,
          owner: true,
        },
      });

      return propertyWithImages;
    });

    res.status(200).json({
      data: result,
      message: "Property updated successfully",
      isOk: true,
    });
  } catch (err) {
    // If there's an error, clean up any newly uploaded files
    if (req.files && req.files.length > 0) {
      req.files.forEach((file) => {
        const filePath = path.join("uploads/properties", file.filename);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      });
    }
    winstonLogger.error(`Error updating property with ID: ${id}`, {
      error: err.message,
      stack: err.stack,
    });

    console.error("Property update error:", err);
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};

//.....................................................................................
// Delete property with images and physical files
exports.deleteProperty = async (req, res) => {
  const propertyId = parseInt(req.params.id, 10); // Get ID from URL parameter and convert to integer

  // Validate propertyId
  if (isNaN(propertyId)) {
    return res.status(400).json({
      message: "Invalid Property ID provided.",
      isOk: false,
    });
  }

  try {
    // Start a database transaction
    const result = await prisma.$transaction(async (prisma) => {
      // 1. Find all images associated with the property BEFORE deleting them
      // We need their filenames to delete physical files later
      const imagesToDelete = await prisma.image.findMany({
        where: { propertyId: propertyId },
        select: { url: true }, // Only retrieve the URL, which contains the filename
      });

      // 2. Delete all image records for the property from the database
      await prisma.image.deleteMany({
        where: { propertyId: propertyId },
      });

      // 3. Delete the property itself from the database
      // This will throw an error if the property doesn't exist, which is handled by the catch block
      const deletedProperty = await prisma.property.delete({
        where: { id: propertyId },
      });

      return { deletedProperty, imagesToDelete };
    });

    // If the transaction is successful, proceed to delete physical files
    const { deletedProperty, imagesToDelete } = result;

    if (imagesToDelete.length > 0) {
      imagesToDelete.forEach((image) => {
        // Extract filename from the URL, assuming URL is /uploads/properties/filename.ext
        const filename = path.basename(image.url);
        const filePath = path.join(
          __dirname,
          "..",
          "uploads",
          "properties",
          filename
        );
        // console.log(`Attempting to delete file: ${filePath}`); // Debugging line

        if (fs.existsSync(filePath)) {
          try {
            fs.unlinkSync(filePath);
            // console.log(`Successfully deleted file: ${filePath}`); // Debugging line
          } catch (fileErr) {
            console.error(`Error deleting physical file ${filePath}:`, fileErr);
            // Even if file deletion fails, we don't roll back DB transaction.
            // You might want to log this or notify an admin.
          }
        } else {
          // console.log(`File not found, skipping: ${filePath}`); // Debugging line
        }
      });
    }

    res.status(200).json({
      message: `Property '${deletedProperty.title}' and its images deleted successfully.`,
      isOk: true,
      data: deletedProperty,
    });
  } catch (err) {
    if (err.code === "P2025") {
      // Prisma error code for record not found
      return res.status(404).json({
        message: `Property with ID ${propertyId} not found.`,
        isOk: false,
      });
    }
    console.error("Property deletion error:", err);
    return res.status(500).json({
      message: `Server error during property deletion: ${err.message}`,
      isOk: false,
    });
  }
};
//..............................................................................

// Get properties by user ID
exports.getUserProperties = async (req, res) => {
  const { id } = req.params;

  try {
    const userProperties = await prisma.property.findMany({
      where: {
        ownerId: Number(id),
      },
      include: {
        images: true,
        features: true,
      },
    });

    if (!userProperties) {
      return res.status(404).json({
        message: "No properties found for this user",
      });
    }

    res.status(200).json({
      data: userProperties,
      message: "User properties fetched successfully ...",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error ${err.message}`,
    });
  }
};

// Search properties
exports.searchProperties = async (req, res) => {
  const { query } = req.query;

  try {
    const properties = await prisma.property.findMany({
      where: {
        OR: [
          { title: { contains: query, mode: "insensitive" } },
          { description: { contains: query, mode: "insensitive" } },
          { location: { contains: query, mode: "insensitive" } },
        ],
      },
      include: {
        images: true,
        features: true,
      },
    });

    if (!properties || properties.length === 0) {
      return res.status(404).json({
        message: "No properties found matching the search criteria",
      });
    }

    res.status(200).json({
      data: properties,
      message: "Properties searched successfully ...",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error ${err.message}`,
    });
  }
};

//get all properties with reviews
exports.getAllPropertiesWithReviews = async (req, res) => {
  try {
    const properties = await prisma.property.findMany({
      include: {
        reviews: {
          include: {
            user: true, // Include user details for each review
          },
        },
      },
    });

    if (!properties || properties.length === 0) {
      return res.status(404).json({
        message: "No properties found",
      });
    }

    res.status(200).json({
      data: properties,
      message: "Properties with reviews fetched successfully ...",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error ${err.message}`,
    });
  }
};
// get all owner properties with reviews
exports.getOwnerPropertiesWithReviews = async (req, res) => {
  const { ownerId } = req.params;

  try {
    const properties = await prisma.property.findMany({
      where: {
        ownerId: parseInt(ownerId),
      },
      include: {
        reviews: {
          include: {
            user: true, // Include user details for each review
          },
        },
      },
    });

    if (!properties || properties.length === 0) {
      return res.status(404).json({
        message: "No properties found for this owner",
      });
    }

    res.status(200).json({
      data: properties,
      message: "Owner properties with reviews fetched successfully ...",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error ${err.message}`,
    });
  }
};
