const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();



// Protected test route
router.get("/protected", authMiddleware, (req, res) => {
    res.status(200).json({
        message: "You accessed a protected route successfully",
        userId: req.userId
    });
});

module.exports = router;