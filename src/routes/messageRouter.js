const express = require("express");
const router = express.Router();

const messageController = require("../controllers/messageController");

router.post("/send", messageController.sendMessage);
router.put("/read/:messageId", messageController.isRead);
router.put("/delete/:messageId", messageController.deleteMessage);
