// src/controllers/reviewController.js

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

// ─── Create Review (USER only) ────────────────────────────────────────────────

const createReview = async (req, res) => {
  try {
    const { propertyId, rating, comment } = req.body;

    if (!propertyId || !rating || !comment) {
      return res.status(400).json({
        status: false,
        message: "propertyId, rating and comment are required",
      });
    }

    const parsedRating = parseInt(rating);
    if (parsedRating < 1 || parsedRating > 5) {
      return res.status(400).json({
        status: false,
        message: "Rating must be between 1 and 5",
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

    // Prevent owner from reviewing their own property
    if (property.ownerId === req.user.id) {
      return res.status(400).json({
        status: false,
        message: "You cannot review your own property",
      });
    }

    // Check if user already reviewed this property
    const existing = await prisma.review.findUnique({
      where: {
        userId_propertyId: {
          userId: req.user.id,
          propertyId: parseInt(propertyId),
        },
      },
    });

    if (existing) {
      return res.status(409).json({
        status: false,
        message: "You have already reviewed this property",
      });
    }

    const review = await prisma.review.create({
      data: {
        rating: parsedRating,
        comment: comment.trim(),
        userId: req.user.id,
        propertyId: parseInt(propertyId),
      },
      include: {
        client: {
          select: {
            id: true,
            name: true,
            profilePicture: true,
          },
        },
      },
    });

    return res.status(201).json({
      status: true,
      message: "Review submitted successfully",
      data: review,
    });
  } catch (error) {
    console.error("CreateReview error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get Reviews for a Property (public) ─────────────────────────────────────

const getPropertyReviews = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const property = await prisma.property.findUnique({
      where: { id: parseInt(id) },
    });

    if (!property) {
      return res.status(404).json({
        status: false,
        message: "Property not found",
      });
    }

    const [reviews, total] = await Promise.all([
      prisma.review.findMany({
        where: { propertyId: parseInt(id) },
        skip,
        take: parseInt(limit),
        orderBy: { createdAt: "desc" },
        include: {
          client: {
            select: {
              id: true,
              name: true,
              profilePicture: true,
            },
          },
        },
      }),
      prisma.review.count({ where: { propertyId: parseInt(id) } }),
    ]);

    // Calculate average rating
    const allRatings = await prisma.review.findMany({
      where: { propertyId: parseInt(id) },
      select: { rating: true },
    });

    const avgRating =
      allRatings.length > 0
        ? allRatings.reduce((sum, r) => sum + r.rating, 0) / allRatings.length
        : null;

    return res.status(200).json({
      status: true,
      message: "Reviews fetched successfully",
      data: reviews,
      meta: {
        avgRating: avgRating ? parseFloat(avgRating.toFixed(1)) : null,
        total,
      },
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("GetPropertyReviews error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Update Review (owner of review only) ────────────────────────────────────

const updateReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, comment } = req.body;

    if (!rating && !comment) {
      return res.status(400).json({
        status: false,
        message: "Provide at least one field to update",
      });
    }

    const review = await prisma.review.findUnique({
      where: { id: parseInt(id) },
    });

    if (!review) {
      return res.status(404).json({
        status: false,
        message: "Review not found",
      });
    }

    if (review.userId !== req.user.id) {
      return res.status(403).json({
        status: false,
        message: "You can only edit your own reviews",
      });
    }

    const data = {};
    if (rating) {
      const parsedRating = parseInt(rating);
      if (parsedRating < 1 || parsedRating > 5) {
        return res.status(400).json({
          status: false,
          message: "Rating must be between 1 and 5",
        });
      }
      data.rating = parsedRating;
    }
    if (comment) data.comment = comment.trim();

    const updated = await prisma.review.update({
      where: { id: parseInt(id) },
      data,
      include: {
        client: {
          select: {
            id: true,
            name: true,
            profilePicture: true,
          },
        },
      },
    });

    return res.status(200).json({
      status: true,
      message: "Review updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("UpdateReview error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Delete Review (owner of review or ADMIN) ────────────────────────────────

const deleteReview = async (req, res) => {
  try {
    const { id } = req.params;

    const review = await prisma.review.findUnique({
      where: { id: parseInt(id) },
    });

    if (!review) {
      return res.status(404).json({
        status: false,
        message: "Review not found",
      });
    }

    if (review.userId !== req.user.id && req.user.role !== "ADMIN") {
      return res.status(403).json({
        status: false,
        message: "You do not have permission to delete this review",
      });
    }

    await prisma.review.delete({ where: { id: parseInt(id) } });

    return res.status(200).json({
      status: true,
      message: "Review deleted successfully",
    });
  } catch (error) {
    console.error("DeleteReview error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

module.exports = {
  createReview,
  getPropertyReviews,
  updateReview,
  deleteReview,
};