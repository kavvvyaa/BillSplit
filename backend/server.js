require("dotenv").config();

const express = require("express");
const connectDB = require("./config/db");
const User = require("./models/User");
const authRoutes = require("./routes/authRoutes");
const testRoutes = require("./routes/testRoutes");
const groupRoutes = require("./routes/groupRoutes");
const expenseRoutes = require("./routes/expenseRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const { verifySmtp } = require("./utils/emailService");

const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());
app.use("/api/auth",authRoutes);
app.use("/api/test",testRoutes);
app.use("/api/groups",groupRoutes);
app.use("/api/expenses",expenseRoutes);
app.use("/api/notifications",notificationRoutes);

const PORT = process.env.PORT || 5000;

app.get("/", (req, res) => {
    res.send("BillSplit Backend is running");
});

const startServer = async () => {
    try {
        console.log("Initializing database connection...");
        await connectDB();

        // Verify SMTP credentials at startup — logs a warning if misconfigured
        verifySmtp();

        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });
    } catch (err) {
        console.error("Failed to start server due to database initialization failure:", err.message);
        process.exit(1);
    }
};

startServer();