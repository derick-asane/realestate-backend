// src/controllers/userController.js

const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const path = require("path");
const fs = require("fs");

const prisma = new PrismaClient();

// ─── Get All Users (ADMIN only) ───────────────────────────────────────────────

const getAllUsers = async (req, res) => {
  try {
    const { role, search, page = 1, limit = 10 } = req.query;

    const where = {};

    if (role) where.role = role;

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          profilePicture: true,
          role: true,
          createdAt: true,
          _count: {
            select: {
              properties: true,
              appointments: true,
              favorites: true,
              reviews: true,
            },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return res.status(200).json({
      status: true,
      message: "Users fetched successfully",
      data: users,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("GetAllUsers error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get User By ID (ADMIN only) ──────────────────────────────────────────────

const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await prisma.user.findUnique({
      where: { id: parseInt(id) },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        profilePicture: true,
        role: true,
        createdAt: true,
        properties: {
          select: {
            id: true,
            title: true,
            price: true,
            status: true,
            location: true,
            createdAt: true,
          },
        },
        _count: {
          select: {
            properties: true,
            appointments: true,
            favorites: true,
            reviews: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({
        status: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      status: true,
      message: "User fetched successfully",
      data: user,
    });
  } catch (error) {
    console.error("GetUserById error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Update Profile (own account) ────────────────────────────────────────────

const updateProfile = async (req, res) => {
  try {
    const { name, phone } = req.body;

    if (!name && !phone) {
      return res.status(400).json({
        status: false,
        message: "Provide at least one field to update",
      });
    }

    const data = {};
    if (name) data.name = name.trim();
    if (phone) data.phone = phone.trim();

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        profilePicture: true,
        role: true,
        createdAt: true,
      },
    });

    return res.status(200).json({
      status: true,
      message: "Profile updated successfully",
      data: updatedUser,
    });
  } catch (error) {
    console.error("UpdateProfile error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Upload Profile Picture (own account) ────────────────────────────────────

const uploadProfilePicture = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        status: false,
        message: "No image file provided",
      });
    }

    // Delete old profile picture if it exists
    const currentUser = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { profilePicture: true },
    });

    if (currentUser?.profilePicture) {
      const oldPath = path.join(
        __dirname,
        "../../uploads",
        path.basename(currentUser.profilePicture)
      );
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }

    const profilePicture = `/uploads/${req.file.filename}`;

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: { profilePicture },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        profilePicture: true,
        role: true,
      },
    });

    return res.status(200).json({
      status: true,
      message: "Profile picture updated successfully",
      data: updatedUser,
    });
  } catch (error) {
    console.error("UploadProfilePicture error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Update User Role (ADMIN only) ───────────────────────────────────────────

const updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    const allowedRoles = ["USER", "OWNER", "ADMIN"];
    if (!role || !allowedRoles.includes(role)) {
      return res.status(400).json({
        status: false,
        message: "Invalid role. Must be USER, OWNER or ADMIN",
      });
    }

    // Prevent admin from demoting themselves
    if (parseInt(id) === req.user.id) {
      return res.status(400).json({
        status: false,
        message: "You cannot change your own role",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: parseInt(id) },
    });

    if (!user) {
      return res.status(404).json({
        status: false,
        message: "User not found",
      });
    }

    const updatedUser = await prisma.user.update({
      where: { id: parseInt(id) },
      data: { role },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    return res.status(200).json({
      status: true,
      message: `User role updated to ${role}`,
      data: updatedUser,
    });
  } catch (error) {
    console.error("UpdateUserRole error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Delete Account ───────────────────────────────────────────────────────────
// User can delete their own account. ADMIN can delete any account.

const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const targetId = parseInt(id);

    // Only allow self-delete or admin
    if (req.user.id !== targetId && req.user.role !== "ADMIN") {
      return res.status(403).json({
        status: false,
        message: "You do not have permission to delete this account",
      });
    }

    // Prevent admin from deleting themselves
    if (req.user.role === "ADMIN" && req.user.id === targetId) {
      return res.status(400).json({
        status: false,
        message: "Admins cannot delete their own account",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: targetId },
    });

    if (!user) {
      return res.status(404).json({
        status: false,
        message: "User not found",
      });
    }

    await prisma.user.delete({ where: { id: targetId } });

    return res.status(200).json({
      status: true,
      message: "Account deleted successfully",
    });
  } catch (error) {
    console.error("DeleteUser error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  updateProfile,
  uploadProfilePicture,
  updateUserRole,
  deleteUser,
};