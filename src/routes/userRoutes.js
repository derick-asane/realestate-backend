const express = require("express");

const router = express.Router();

const userController = require("../controllers/userController");
const loginController = require("../controllers/authController");

//route to create a new user
router.post("/create", userController.createUser);

//route to fetch all users
router.get("/", userController.getAllUsers);

//route to get a particular user
router.get("/:id", userController.getUser);

//route to update a particular user

router.put("/update/:id", userController.updateUser);

///route to delete a user

router.delete("/delete/:id", userController.deleteUser);

//route to login a user
router.post("/auth", loginController.loginUser);

module.exports = router;
