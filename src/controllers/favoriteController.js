// src/controllers/favoriteController.js

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

// ─── Toggle Favorite (add if not exists, remove if exists) ────────────────────

const toggleFavorite = async (req, res) => {
  try {
    const { propertyId } = req.body;

    if (!propertyId) {
      return res.status(400).json({
        status: false,
        message: "propertyId is required",
      });
    }

    // Check property exists
    const property = await prisma.property.findUnique({
      where: { id: parseInt(propertyId) },
    });

    if (!property) {
      return res.status(404).json({
        status: false,
        message: "Property not found",
      });
    }

    // Check if already favorited
    const existing = await prisma.favorite.findUnique({
      where: {
        userId_propertyId: {
          userId: req.user.id,
          propertyId: parseInt(propertyId),
        },
      },
    });

    if (existing) {
      // Remove favorite
      await prisma.favorite.delete({
        where: {
          userId_propertyId: {
            userId: req.user.id,
            propertyId: parseInt(propertyId),
          },
        },
      });

      return res.status(200).json({
        status: true,
        message: "Property removed from favorites",
        data: { favorited: false },
      });
    }

    // Add favorite
    const favorite = await prisma.favorite.create({
      data: {
        userId: req.user.id,
        propertyId: parseInt(propertyId),
      },
      include: {
        property: {
          select: {
            id: true,
            title: true,
            price: true,
            location: true,
          },
        },
      },
    });

    return res.status(201).json({
      status: true,
      message: "Property added to favorites",
      data: { favorited: true, favorite },
    });
  } catch (error) {
    console.error("ToggleFavorite error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get My Favorites (USER) ──────────────────────────────────────────────────

const getMyFavorites = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [favorites, total] = await Promise.all([
      prisma.favorite.findMany({
        where: { userId: req.user.id },
        skip,
        take: parseInt(limit),
        orderBy: { createdAt: "desc" },
        include: {
          property: {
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
                },
              },
            },
          },
        },
      }),
      prisma.favorite.count({ where: { userId: req.user.id } }),
    ]);

    return res.status(200).json({
      status: true,
      message: "Favorites fetched successfully",
      data: favorites,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("GetMyFavorites error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Check if Property is Favorited ───────────────────────────────────────────

const checkFavorite = async (req, res) => {
  try {
    const { propertyId } = req.params;

    const favorite = await prisma.favorite.findUnique({
      where: {
        userId_propertyId: {
          userId: req.user.id,
          propertyId: parseInt(propertyId),
        },
      },
    });

    return res.status(200).json({
      status: true,
      message: "Favorite status fetched",
      data: { favorited: !!favorite },
    });
  } catch (error) {
    console.error("CheckFavorite error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

module.exports = { toggleFavorite, getMyFavorites, checkFavorite };