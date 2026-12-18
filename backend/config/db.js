const dns = require("dns");
const mongoose = require("mongoose");

dns.setServers(["8.8.8.8", "1.1.1.1"]);

mongoose.connection.on("disconnected", () => {
    console.warn("MongoDB disconnected. Reconnecting when possible...");
});

mongoose.connection.on("reconnected", () => {
    console.log("MongoDB reconnected successfully.");
});

mongoose.connection.on("error", (err) => {
    console.error("MongoDB connection error:", err.message);
});

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI, {
            family: 4,
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
        });
        console.log("MongoDB connected successfully");
    } catch (error) {
        console.error("MongoDB initial connection failed:", error.message);
        process.exit(1);
    }
};

module.exports = connectDB;