const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

// create review
exports.createReview = async (req, res) => {
  const { propertyId, userId, rating, comment } = req.body;

  try {
    const review = await prisma.review.create({
      data: {
        propertyId,
        userId,
        rating,
        comment,
      },
    });

    if (!review) {
      return res.status(500).json({
        message: "ERROR: review not created",
      });
    }

    res.status(201).json({
      data: review,
      message: "Review created successfully ...",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};

// get all reviews for a property
exports.getPropertyReviews = async (req, res) => {
  const { propertyId } = req.params;

  try {
    const reviews = await prisma.review.findMany({
      where: { propertyId: parseInt(propertyId) },
      include: { user: true }, // Include user details
    });

    if (!reviews || reviews.length === 0) {
      return res.status(404).json({
        message: "No reviews found for this property",
      });
    }

    res.status(200).json({
      data: reviews,
      message: "Reviews retrieved successfully",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};

// delete review
exports.deleteReview = async (req, res) => {
  const { id } = req.params;

  try {
    const review = await prisma.review.delete({
      where: { id: parseInt(id) },
    });

    if (!review) {
      return res.status(404).json({
        message: "Review not found",
      });
    }

    res.status(200).json({
      message: "Review deleted successfully",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};

//update review
exports.updateReview = async (req, res) => {
  const { id } = req.params;
  const { rating, comment } = req.body;

  try {
    const review = await prisma.review.update({
      where: { id: parseInt(id) },
      data: {
        rating,
        comment,
      },
    });

    if (!review) {
      return res.status(404).json({
        message: "Review not found",
      });
    }

    res.status(200).json({
      data: review,
      message: "Review updated successfully",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};
//get user reviews
exports.getUserReviews = async (req, res) => {
  const { userId } = req.params;

  try {
    const reviews = await prisma.review.findMany({
      where: { userId: parseInt(userId) },
      include: { property: true }, // Include property details
    });

    if (!reviews || reviews.length === 0) {
      return res.status(404).json({
        message: "No reviews found for this user",
      });
    }

    res.status(200).json({
      data: reviews,
      message: "User reviews retrieved successfully",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};
