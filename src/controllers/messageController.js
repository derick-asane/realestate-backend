const { PrismaClient } = require("@prisma/client");
const e = require("cors");

const prisma = new PrismaClient();

//send message
exports.sendMessage = async (req, res) => {
  const { senderId, receiverId, content } = req.body;
  if (!senderId || !receiverId || !content) {
    return res.status(400).json({
      message: "Sender ID, Receiver ID, and content are required",
    });
  }
  try {
    const message = await prisma.message.create({
      data: {
        senderId,
        receiverId,
        content,
      },
    });

    if (!message) {
      return res.status(500).json({
        message: "ERROR: message not sent",
      });
    }

    res.status(201).json({
      data: message,
      message: "Message sent successfully ...",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};

//is read
exports.isRead = async (req, res) => {
  const { messageId } = req.params;

  try {
    const message = await prisma.message.update({
      where: { id: parseInt(messageId) },
      data: { isRead: true },
    });

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    res.status(200).json({
      data: message,
      message: "Message marked as read successfully",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};

//delete message: we simply mark it as deleted instead of actually deleting it
// This is to maintain the integrity of the message history
exports.deleteMessage = async (req, res) => {
  const { messageId } = req.params;

  try {
    const message = await prisma.message.update({
      where: { id: parseInt(messageId) },
      data: { isDeleted: true }, // Mark as deleted instead of actually deleting
    });

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    res.status(200).json({
      message: "Message deleted successfully",
    });
  } catch (err) {
    return res.status(500).json({
      message: `Server error: ${err.message}`,
    });
  }
};
