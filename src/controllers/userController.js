const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const bcrypt = require("bcrypt");
const saltRounds = 10; // The cost factor for hashing
exports.createUser = async (req, res) => {
  const { name, email, password, phone, role } = req.body;
  const hashedPassword = await bcrypt.hash(password, saltRounds);

  // Email validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({
      status: false,
      message: "Please provide a valid email address",
    });
  }
  try {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        password: hashedPassword,
        role,
      },
    });

    if (!user) {
      return res.status(404).json({
        message: "Errror creating user !!!",
      });
    }

    res.status(201).json({
      data: user,
      message: "user created successfully ...",
      isOk: true,
    });
  } catch (err) {
    console.error("Error creating user:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

exports.getAllUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany();

    if (!users) {
      return res.status(500).json({
        message: "error fetching users ...",
      });
    }

    res.status(201).json({
      data: users,
      message: "Users fetched successfully ...",
    });
  } catch (err) {
    console.error("error fetching users", err);
    res.status(500).json({
      message: "server error...",
      error: err.Message,
    });
  }
};

exports.getUser = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: {
        id: Number(req.params.id),
      },
    });

    if (!user) {
      return res.status(500).json({
        Message: "user not found ...",
      });
    }

    res.status(200).json({
      data: user,
      message: "user found ...",
    });
  } catch (err) {
    console.log("Error fetching user ...", err);
    return res.status(500).json({
      message: "Server error",
      error: err.Message,
    });
  }
};

exports.updateUser = async (req, res) => {
  const { id } = req.params;

  const { name, email, profilePicture, password, phone } = req.body;
  const hashedPassword = await bcrypt.hash(password, saltRounds);

  try {
    const updatedUser = await prisma.user.update({
      where: {
        id: parseInt(id, 10),
      },
      data: {
        name,
        email,
        password: hashedPassword,
        phone,
        profilePicture,
      },
    });

    if (!updatedUser) {
      return res.status(400).json({
        message: "user not found ...",
      });
    }

    res.status(201).json({
      data: updatedUser,
      message: "User updated successfully ...",
    });
  } catch (err) {
    console.log("Server error ...", err.message);
    return res.status(500).json({
      message: "Server error",
    });
  }
};

exports.deleteUser = async (req, res) => {
  const { id } = req.params;

  try {
    const getUser = await prisma.user.findUnique({
      where: {
        id: Number(id),
      },
    });

    if (!getUser) {
      return res.status(400).json({
        message: "User not found , sorry ...",
      });
    }

    const deletedUser = await prisma.user.delete({
      where: {
        id: Number(id),
      },
    });

    if (!deletedUser) {
      console.log("user not deleted ...");
      return res.status(400).json({
        message: "Error: User not deleted",
      });
    }

    res.status(201).json({
      data: deletedUser,
      message: "User deleted successfully ...",
    });
  } catch (err) {
    console.log("Server error ...".err.Message);

    return res.status(500).json({
      message: "Server error  ...",
      error: err.Message,
    });
  }
};
