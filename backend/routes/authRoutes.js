const express = require("express");
const { registerUser, verifyOtp, resendOtp, loginUser, getMe, updateProfile, searchUsers } = require("../controllers/authController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", registerUser);
router.post("/verify-otp", verifyOtp);
router.post("/resend-otp", resendOtp);
router.post("/login", loginUser);
router.get("/me", authMiddleware, getMe);
router.put("/profile", authMiddleware, updateProfile);
router.get("/users", authMiddleware, searchUsers);

module.exports = router;