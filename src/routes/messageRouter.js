// src/routes/messageRoutes.js

const express = require("express");
const router = express.Router();
const {
  sendMessage,
  getConversations,
  getMessageThread,
  deleteMessage,
  getUnreadCount,
} = require("../controllers/messageController");
const { protect } = require("../middleware/authMiddleware");

router.post("/",                protect, sendMessage);
router.get("/",                 protect, getConversations);
router.get("/unread",           protect, getUnreadCount);
router.get("/:userId",          protect, getMessageThread);
router.delete("/:id",           protect, deleteMessage);

module.exports = router;