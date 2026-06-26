// src/controllers/messageController.js

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

// ─── Send Message ─────────────────────────────────────────────────────────────

const sendMessage = async (req, res) => {
  try {
    const { receiverId, message } = req.body;

    if (!receiverId || !message) {
      return res.status(400).json({
        status: false,
        message: "receiverId and message are required",
      });
    }

    if (parseInt(receiverId) === req.user.id) {
      return res.status(400).json({
        status: false,
        message: "You cannot send a message to yourself",
      });
    }

    // Check receiver exists
    const receiver = await prisma.user.findUnique({
      where: { id: parseInt(receiverId) },
    });

    if (!receiver) {
      return res.status(404).json({
        status: false,
        message: "Receiver not found",
      });
    }

    const newMessage = await prisma.message.create({
      data: {
        message: message.trim(),
        senderId: req.user.id,
        receiverId: parseInt(receiverId),
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            profilePicture: true,
          },
        },
        receiver: {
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
      message: "Message sent successfully",
      data: newMessage,
    });
  } catch (error) {
    console.error("SendMessage error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get Conversations List ───────────────────────────────────────────────────
// Returns one entry per unique conversation partner with last message preview

const getConversations = async (req, res) => {
  try {
    // Get all unique users this user has exchanged messages with
    const messages = await prisma.message.findMany({
      where: {
        OR: [
          { senderId: req.user.id },
          { receiverId: req.user.id },
        ],
        isDeleted: false,
      },
      orderBy: { createdAt: "desc" },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            profilePicture: true,
          },
        },
        receiver: {
          select: {
            id: true,
            name: true,
            profilePicture: true,
          },
        },
      },
    });

    // Build unique conversations map — keep only latest message per partner
    const conversationsMap = new Map();

    for (const msg of messages) {
      const partnerId =
        msg.senderId === req.user.id ? msg.receiverId : msg.senderId;
      const partner =
        msg.senderId === req.user.id ? msg.receiver : msg.sender;

      if (!conversationsMap.has(partnerId)) {
        conversationsMap.set(partnerId, {
          partner,
          lastMessage: {
            id: msg.id,
            message: msg.message,
            isRead: msg.isRead,
            createdAt: msg.createdAt,
            isMine: msg.senderId === req.user.id,
          },
        });
      }
    }

    // Count unread messages per conversation
    const conversations = await Promise.all(
      Array.from(conversationsMap.entries()).map(async ([partnerId, convo]) => {
        const unreadCount = await prisma.message.count({
          where: {
            senderId: partnerId,
            receiverId: req.user.id,
            isRead: false,
            isDeleted: false,
          },
        });

        return { ...convo, unreadCount };
      })
    );

    return res.status(200).json({
      status: true,
      message: "Conversations fetched successfully",
      data: conversations,
    });
  } catch (error) {
    console.error("GetConversations error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get Messages with a Specific User ───────────────────────────────────────

const getMessageThread = async (req, res) => {
  try {
    const { userId } = req.params;
    const { page = 1, limit = 30 } = req.query;
    const partnerId = parseInt(userId);

    // Check partner exists
    const partner = await prisma.user.findUnique({
      where: { id: partnerId },
      select: {
        id: true,
        name: true,
        profilePicture: true,
        role: true,
      },
    });

    if (!partner) {
      return res.status(404).json({
        status: false,
        message: "User not found",
      });
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [messages, total] = await Promise.all([
      prisma.message.findMany({
        where: {
          OR: [
            { senderId: req.user.id, receiverId: partnerId },
            { senderId: partnerId, receiverId: req.user.id },
          ],
          isDeleted: false,
        },
        skip,
        take: parseInt(limit),
        orderBy: { createdAt: "asc" },
        include: {
          sender: {
            select: {
              id: true,
              name: true,
              profilePicture: true,
            },
          },
        },
      }),
      prisma.message.count({
        where: {
          OR: [
            { senderId: req.user.id, receiverId: partnerId },
            { senderId: partnerId, receiverId: req.user.id },
          ],
          isDeleted: false,
        },
      }),
    ]);

    // Mark all unread messages from partner as read
    await prisma.message.updateMany({
      where: {
        senderId: partnerId,
        receiverId: req.user.id,
        isRead: false,
      },
      data: { isRead: true },
    });

    return res.status(200).json({
      status: true,
      message: "Messages fetched successfully",
      data: messages,
      partner,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("GetMessageThread error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Delete Message (soft delete) ────────────────────────────────────────────

const deleteMessage = async (req, res) => {
  try {
    const { id } = req.params;

    const message = await prisma.message.findUnique({
      where: { id: parseInt(id) },
    });

    if (!message) {
      return res.status(404).json({
        status: false,
        message: "Message not found",
      });
    }

    if (message.senderId !== req.user.id) {
      return res.status(403).json({
        status: false,
        message: "You can only delete your own messages",
      });
    }

    // Soft delete — keeps message in DB for receiver's history
    await prisma.message.update({
      where: { id: parseInt(id) },
      data: { isDeleted: true },
    });

    return res.status(200).json({
      status: true,
      message: "Message deleted successfully",
    });
  } catch (error) {
    console.error("DeleteMessage error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

// ─── Get Unread Messages Count ────────────────────────────────────────────────

const getUnreadCount = async (req, res) => {
  try {
    const count = await prisma.message.count({
      where: {
        receiverId: req.user.id,
        isRead: false,
        isDeleted: false,
      },
    });

    return res.status(200).json({
      status: true,
      message: "Unread count fetched",
      data: { unreadCount: count },
    });
  } catch (error) {
    console.error("GetUnreadCount error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal server error",
    });
  }
};

module.exports = {
  sendMessage,
  getConversations,
  getMessageThread,
  deleteMessage,
  getUnreadCount,
};