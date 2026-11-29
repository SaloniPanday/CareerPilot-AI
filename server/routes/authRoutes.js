const express = require("express");
const router = express.Router();

const {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
  changePassword,
} = require("../controllers/authController");

const authMiddleware = require("../middleware/authMiddleware");

router.post("/register", registerUser);
router.post("/login", loginUser);

// Get Logged-in User Profile
router.get("/profile", authMiddleware, getUserProfile);
// Update Logged-in User Profile
router.put("/profile", authMiddleware, updateUserProfile);
// Change Logged-in User Password
router.put("/change-password", authMiddleware, changePassword);

module.exports = router;