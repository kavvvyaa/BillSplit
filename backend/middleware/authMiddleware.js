const jwt = require("jsonwebtoken");

const authMiddleware = (req, res, next) => {
    try {
        // Get the Authorization header
        const authHeader = req.headers.authorization;

        // Check whether the header exists
        if (!authHeader) {
            return res.status(401).json({
                message: "Authorization token is required"
            });
        }

        // Check whether the header starts with Bearer
        if (!authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Invalid authorization format"
            });
        }

        // Get only the token
        const token = authHeader.split(" ")[1];

        // Verify the token
        const secret = (process.env.JWT_SECRET && process.env.JWT_SECRET.trim()) || "antigravity_secret_key_12345";
        const decoded = jwt.verify(
            token,
            secret
        );

        // Store logged-in user's ID in the request
        req.userId = decoded.userId;

        // Continue to the next function
        next();

    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }
};

module.exports = authMiddleware;