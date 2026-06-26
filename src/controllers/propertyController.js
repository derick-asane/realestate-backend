// src/controllers/propertyController.js

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

// ─── Create Property (OWNER only) ────────────────────────────────────────────

const createProperty = async (req, res) => {
  try {
    const {
      title,
      description,
      price,
      location,
      latitude,
      longitude,
      bedrooms,
      bathrooms,
      size,
      purpose,
      propertyType,
      features,
    } = req.body;

    // Validate required fields
    if (
      !title ||
      !description ||
      !price ||
      !location ||
      !bedrooms ||
      !bathrooms ||
      !size ||
      !propertyType
    ) {
      return res.status(400).json({
        status: false,
        message:
          "Title, description, price, location, bedrooms, bathrooms, size and propertyType are required",
      });
    }

    const property = await prisma.property.create({
      data: {
        title: title.trim(),
        description: description.trim(),
        price: parseFloat(price),
        location: location.trim(),
        latitude: latitude ? parseFloat(latitude) : null,
        longitude: longitude ? parseFloat(longitude) : null,
        bedrooms: parseInt(bedrooms),
        bathrooms: parseInt(bathrooms),
        size: parseFloat(size),
        purpose: purpose || "RENT",
        propertyType: propertyType.trim(),
        status: "AVAILABLE",
        ownerId: req.user.id,
        // Create features in same transaction if provided
        features: features?.length
          ? {
              create: features.map((f) => ({ feature: f })),
            }
          : undefined,
      },
      include: {
        features: true,
        images: true,
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            profilePicture: true,
          },
        },
      },
    });

    return res.status(201).json({
      status: true,
      message: "Property created successfully",
      data: property,
    });
  } catch (error) {
    console.error("CreateProperty error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get All Properties (public) ─────────────────────────────────────────────

const getAllProperties = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      purpose,
      propertyType,
      status,
      minPrice,
      maxPrice,
      bedrooms,
      bathrooms,
      location,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    const where = {};

    // Only show available properties to public
    // Admin can pass status to filter
    if (status) {
      where.status = status;
    } else {
      where.status = "AVAILABLE";
    }

    if (purpose) where.purpose = purpose;
    if (propertyType) where.propertyType = { contains: propertyType };
    if (bedrooms) where.bedrooms = { gte: parseInt(bedrooms) };
    if (bathrooms) where.bathrooms = { gte: parseInt(bathrooms) };

    if (minPrice || maxPrice) {
      where.price = {};
      if (minPrice) where.price.gte = parseFloat(minPrice);
      if (maxPrice) where.price.lte = parseFloat(maxPrice);
    }

    if (location) {
      where.location = { contains: location };
    }

    if (search) {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
        { location: { contains: search } },
        { propertyType: { contains: search } },
      ];
    }

    // Validate sortBy to prevent injection
    const allowedSortFields = ["createdAt", "price", "bedrooms", "size"];
    const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : "createdAt";
    const safeSortOrder = sortOrder === "asc" ? "asc" : "desc";

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [properties, total] = await Promise.all([
      prisma.property.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: { [safeSortBy]: safeSortOrder },
        include: {
          images: true,
          features: true,
          owner: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              profilePicture: true,
            },
          },
          _count: {
            select: {
              reviews: true,
              favorites: true,
              appointments: true,
            },
          },
        },
      }),
      prisma.property.count({ where }),
    ]);

    return res.status(200).json({
      status: true,
      message: "Properties fetched successfully",
      data: properties,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("GetAllProperties error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get Single Property (public) ────────────────────────────────────────────

const getPropertyById = async (req, res) => {
  try {
    const { id } = req.params;

    const property = await prisma.property.findUnique({
      where: { id: parseInt(id) },
      include: {
        images: true,
        features: true,
        virtualTours: true,
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            profilePicture: true,
          },
        },
        reviews: {
          include: {
            client: {
              select: {
                id: true,
                name: true,
                profilePicture: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        history: true,
        _count: {
          select: {
            reviews: true,
            favorites: true,
            appointments: true,
          },
        },
      },
    });

    if (!property) {
      return res.status(404).json({
        status: false,
        message: "Property not found",
      });
    }

    // Calculate average rating
    const avgRating =
      property.reviews.length > 0
        ? property.reviews.reduce((sum, r) => sum + r.rating, 0) /
          property.reviews.length
        : null;

    return res.status(200).json({
      status: true,
      message: "Property fetched successfully",
      data: {
        ...property,
        avgRating: avgRating ? parseFloat(avgRating.toFixed(1)) : null,
      },
    });
  } catch (error) {
    console.error("GetPropertyById error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get Owner's Properties (OWNER only) ─────────────────────────────────────

const getMyProperties = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;

    const where = { ownerId: req.user.id };
    if (status) where.status = status;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [properties, total] = await Promise.all([
      prisma.property.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: { createdAt: "desc" },
        include: {
          images: true,
          features: true,
          _count: {
            select: {
              reviews: true,
              favorites: true,
              appointments: true,
            },
          },
        },
      }),
      prisma.property.count({ where }),
    ]);

    return res.status(200).json({
      status: true,
      message: "Your properties fetched successfully",
      data: properties,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("GetMyProperties error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Update Property (OWNER only) ────────────────────────────────────────────

const updateProperty = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title,
      description,
      price,
      location,
      latitude,
      longitude,
      bedrooms,
      bathrooms,
      size,
      purpose,
      propertyType,
      status,
      features,
    } = req.body;

    // Check property exists and belongs to this owner
    const existing = await prisma.property.findUnique({
      where: { id: parseInt(id) },
    });

    if (!existing) {
      return res.status(404).json({
        status: false,
        message: "Property not found",
      });
    }

    if (existing.ownerId !== req.user.id && req.user.role !== "ADMIN") {
      return res.status(403).json({
        status: false,
        message: "You do not have permission to update this property",
      });
    }

    const data = {};
    if (title) data.title = title.trim();
    if (description) data.description = description.trim();
    if (price) data.price = parseFloat(price);
    if (location) data.location = location.trim();
    if (latitude !== undefined) data.latitude = parseFloat(latitude);
    if (longitude !== undefined) data.longitude = parseFloat(longitude);
    if (bedrooms) data.bedrooms = parseInt(bedrooms);
    if (bathrooms) data.bathrooms = parseInt(bathrooms);
    if (size) data.size = parseFloat(size);
    if (purpose) data.purpose = purpose;
    if (propertyType) data.propertyType = propertyType.trim();
    if (status) data.status = status;

    // If features are provided, replace all existing features
    if (features?.length) {
      await prisma.propertyFeature.deleteMany({
        where: { propertyId: parseInt(id) },
      });
      data.features = {
        create: features.map((f) => ({ feature: f })),
      };
    }

    const updated = await prisma.property.update({
      where: { id: parseInt(id) },
      data,
      include: {
        images: true,
        features: true,
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
    });

    return res.status(200).json({
      status: true,
      message: "Property updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("UpdateProperty error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Update Property Status (OWNER / ADMIN) ───────────────────────────────────

const updatePropertyStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowedStatuses = [
      "AVAILABLE",
      "RENTED",
      "SOLD",
      "UNDER_MAINTENANCE",
      "DRAFT",
    ];

    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({
        status: false,
        message: `Invalid status. Must be one of: ${allowedStatuses.join(", ")}`,
      });
    }

    const existing = await prisma.property.findUnique({
      where: { id: parseInt(id) },
    });

    if (!existing) {
      return res.status(404).json({
        status: false,
        message: "Property not found",
      });
    }

    if (existing.ownerId !== req.user.id && req.user.role !== "ADMIN") {
      return res.status(403).json({
        status: false,
        message: "You do not have permission to update this property",
      });
    }

    const updated = await prisma.property.update({
      where: { id: parseInt(id) },
      data: { status },
      select: {
        id: true,
        title: true,
        status: true,
      },
    });

    return res.status(200).json({
      status: true,
      message: `Property status updated to ${status}`,
      data: updated,
    });
  } catch (error) {
    console.error("UpdatePropertyStatus error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Delete Property (OWNER / ADMIN) ─────────────────────────────────────────

const deleteProperty = async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await prisma.property.findUnique({
      where: { id: parseInt(id) },
    });

    if (!existing) {
      return res.status(404).json({
        status: false,
        message: "Property not found",
      });
    }

    if (existing.ownerId !== req.user.id && req.user.role !== "ADMIN") {
      return res.status(403).json({
        status: false,
        message: "You do not have permission to delete this property",
      });
    }

    // Prisma cascades deletion of images, features, virtualTours etc.
    // as defined in the schema with onDelete: Cascade
    await prisma.property.delete({ where: { id: parseInt(id) } });

    return res.status(200).json({
      status: true,
      message: "Property deleted successfully",
    });
  } catch (error) {
    console.error("DeleteProperty error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get Properties for Map (public) ─────────────────────────────────────────
// Returns only lat/lng + basic info — lightweight for map pins

const getPropertiesForMap = async (req, res) => {
  try {
    const { purpose, minPrice, maxPrice, propertyType } = req.query;

    const where = {
      status: "AVAILABLE",
      latitude: { not: null },
      longitude: { not: null },
    };

    if (purpose) where.purpose = purpose;
    if (propertyType) where.propertyType = { contains: propertyType };
    if (minPrice || maxPrice) {
      where.price = {};
      if (minPrice) where.price.gte = parseFloat(minPrice);
      if (maxPrice) where.price.lte = parseFloat(maxPrice);
    }

    const properties = await prisma.property.findMany({
      where,
      select: {
        id: true,
        title: true,
        price: true,
        purpose: true,
        propertyType: true,
        latitude: true,
        longitude: true,
        location: true,
        bedrooms: true,
        bathrooms: true,
        images: {
          take: 1,
          select: { url: true },
        },
      },
    });

    return res.status(200).json({
      status: true,
      message: "Map properties fetched successfully",
      data: properties,
    });
  } catch (error) {
    console.error("GetPropertiesForMap error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

module.exports = {
  createProperty,
  getAllProperties,
  getPropertyById,
  getMyProperties,
  updateProperty,
  updatePropertyStatus,
  deleteProperty,
  getPropertiesForMap,
};