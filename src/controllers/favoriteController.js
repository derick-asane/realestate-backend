const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

//add favorite property
exports.addFavoriteProperty = async (req, res) => {
  const { userId, propertyId } = req.body;

  try {
    const favorite = await prisma.favorite.create({
      data: {
        userId,
        propertyId,
      },
    });

    if (!favorite) {
      return res.status(500).json({
        message: "ERROR: favorite property not added",
      });
    }

    res.status(201).json({
      data: favorite,
      message: "Favorite property added successfully ...",
      isOk: true,
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};

// Get all favorite properties for a user
exports.getUserFavorites = async (req, res) => {
  const { userId } = req.params;

  try {
    const favorites = await prisma.favorite.findMany({
      where: { userId: parseInt(userId) },
      include: {
        property: {
          include: {
            images: true,
          },
        },
      }, // Include property details
    });

    console.log("fetched", favorites);

    res.status(200).json({
      favorites: favorites,
      message: "Favorite properties retrieved successfully",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};
// Remove favorite property
exports.removeFavoriteProperty = async (req, res) => {
  const { userId, propertyId } = req.body;
  console.log("userId", userId);
  try {
    const favorite = await prisma.favorite.delete({
      // Delete favorite by composite key: "userId_propertyId" is a virtual column( userId and propertyId )

      where: {
        userId_propertyId: {
          userId: parseInt(userId),
          propertyId: parseInt(propertyId),
        },
      },
    });

    if (!favorite) {
      return res.status(404).json({
        message: "Favorite property not found",
      });
    }

    res.status(200).json({
      message: "Favorite property removed successfully ...",
      isOk: true,
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};
