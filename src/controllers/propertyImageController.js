const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

//create image

exports.createPropertyImage = async (req, res) => {
  const { propertyId } = req.params;
  const { imageUrl } = req.body;
  try {
    const propertyImage = await prisma.image.create({
      data: {
        propertyId: parseInt(propertyId),
        url: imageUrl,
      },
    });

    if (!propertyImage) {
      return res.status(500).json({
        message: "ERROR: property image not created",
      });
    }

    res.status(201).json({
      data: propertyImage,
      message: "Property image created successfully ...",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};

//delete image
exports.deletePropertyImage = async (req, res) => {
  const { id } = req.params;

  try {
    const propertyImage = await prisma.image.delete({
      where: { id: parseInt(id) },
    });

    if (!propertyImage) {
      return res.status(404).json({
        message: "Property image not found",
      });
    }

    res.status(200).json({
      message: "Property image deleted successfully",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};
