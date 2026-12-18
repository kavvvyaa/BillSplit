const mongoose = require("mongoose");
const User = require("../models/User");
const PendingRegistration = require("../models/PendingRegistration");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { sendOtpEmail } = require("../utils/emailService");

// OTP configuration constants
const OTP_EXPIRY_MS = 5 * 60 * 1000;       // 5 minutes
const RESEND_COOLDOWN_MS = 60 * 1000;       // 60 seconds
const MAX_VERIFY_ATTEMPTS = 5;

/*----------------------------
       Initiate Registration (send OTP)
  ----------------------------*/

const registerUser = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ message: "Name, email, and password are required" });
        }

        // Basic email format check
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({ message: "Please provide a valid email address" });
        }

        // Password strength validation
        const passwordErrors = [];
        if (password.length < 8)             passwordErrors.push("at least 8 characters");
        if (!/[a-z]/.test(password))         passwordErrors.push("one lowercase letter");
        if (!/[A-Z]/.test(password))         passwordErrors.push("one uppercase letter");
        if (!/[0-9]/.test(password))         passwordErrors.push("one number");
        if (!/[^A-Za-z0-9]/.test(password))  passwordErrors.push("one special character");

        if (passwordErrors.length > 0) {
            return res.status(400).json({
                message: `Password must contain: ${passwordErrors.join(", ")}.`
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        // Check if email is already registered as a verified user
        let existingUser = await User.findOne({ email: cleanEmail });
        if (!existingUser) {
            existingUser = await User.findOne({
                email: { $regex: `^${cleanEmail.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, $options: "i" }
            });
        }
        if (existingUser) {
            return res.status(400).json({ message: "An account with this email already exists" });
        }

        // Hash the password upfront so it is ready to store when OTP is verified
        const hashedPassword = await bcrypt.hash(password, 10);

        // Generate a plain-text 6-digit OTP and hash it for secure storage
        const plainOtp = crypto.randomInt(100000, 999999).toString();
        const hashedOtp = await bcrypt.hash(plainOtp, 10);
        const now = new Date();

        // Upsert a pending registration (replace if the user is re-registering)
        await PendingRegistration.findOneAndUpdate(
            { email: cleanEmail },
            {
                name: name.trim(),
                email: cleanEmail,
                hashedPassword,
                hashedOtp,
                otpGeneratedAt: now,
                lastResendAt: now,
                attempts: 0
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        // Send OTP email
        await sendOtpEmail(cleanEmail, name.trim(), plainOtp);

        res.status(200).json({
            message: "OTP sent successfully. Please check your email.",
            email: cleanEmail
        });

    } catch (error) {
        console.error("Register (initiate) error:", error);
        res.status(500).json({
            message: "Server error while sending OTP",
            error: error.message
        });
    }
};

/*----------------------------
       Verify OTP & Create User
  ----------------------------*/

const verifyOtp = async (req, res) => {
    try {
        const { email, otp } = req.body;

        if (!email || !otp) {
            return res.status(400).json({ message: "Email and OTP are required" });
        }

        const cleanEmail = email.trim().toLowerCase();
        const pending = await PendingRegistration.findOne({ email: cleanEmail });

        if (!pending) {
            return res.status(400).json({
                message: "No pending registration found for this email. Please register again."
            });
        }

        // Check attempt limit
        if (pending.attempts >= MAX_VERIFY_ATTEMPTS) {
            await PendingRegistration.deleteOne({ email: cleanEmail });
            return res.status(400).json({
                message: "Too many failed attempts. Please register again."
            });
        }

        // Check OTP expiry (5 minutes)
        const otpAge = Date.now() - new Date(pending.otpGeneratedAt).getTime();
        if (otpAge > OTP_EXPIRY_MS) {
            await PendingRegistration.deleteOne({ email: cleanEmail });
            return res.status(400).json({
                message: "OTP has expired. Please register again."
            });
        }

        // Validate OTP
        const isOtpValid = await bcrypt.compare(otp.toString().trim(), pending.hashedOtp);

        if (!isOtpValid) {
            // Increment failed attempts
            pending.attempts += 1;
            await pending.save();

            const remaining = MAX_VERIFY_ATTEMPTS - pending.attempts;
            return res.status(400).json({
                message: remaining > 0
                    ? `Incorrect OTP. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
                    : "Too many failed attempts. Please register again."
            });
        }

        // OTP is valid — create the actual user account
        // Double-check the email hasn't been registered in the meantime
        const alreadyRegistered = await User.findOne({ email: cleanEmail });
        if (alreadyRegistered) {
            await PendingRegistration.deleteOne({ email: cleanEmail });
            return res.status(400).json({ message: "An account with this email already exists" });
        }

        const user = await User.create({
            name: pending.name,
            email: pending.email,
            password: pending.hashedPassword,
            isEmailVerified: true
        });

        // Clean up the pending record
        await PendingRegistration.deleteOne({ email: cleanEmail });

        res.status(201).json({
            message: "Email verified successfully! Your account has been created.",
            user: {
                _id: user._id,
                id: user._id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Verify OTP error:", error);
        res.status(500).json({
            message: "Server error during verification",
            error: error.message
        });
    }
};

/*----------------------------
       Resend OTP
  ----------------------------*/

const resendOtp = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ message: "Email is required" });
        }

        const cleanEmail = email.trim().toLowerCase();
        const pending = await PendingRegistration.findOne({ email: cleanEmail });

        if (!pending) {
            return res.status(400).json({
                message: "No pending registration found. Please register again."
            });
        }

        // Enforce 60-second resend cooldown
        if (pending.lastResendAt) {
            const timeSinceLastResend = Date.now() - new Date(pending.lastResendAt).getTime();
            if (timeSinceLastResend < RESEND_COOLDOWN_MS) {
                const secondsLeft = Math.ceil((RESEND_COOLDOWN_MS - timeSinceLastResend) / 1000);
                return res.status(429).json({
                    message: `Please wait ${secondsLeft} second${secondsLeft === 1 ? "" : "s"} before requesting a new OTP.`,
                    secondsLeft
                });
            }
        }

        // Generate fresh OTP
        const plainOtp = crypto.randomInt(100000, 999999).toString();
        const hashedOtp = await bcrypt.hash(plainOtp, 10);
        const now = new Date();

        // Update the pending record with the new OTP and reset attempt counter
        pending.hashedOtp = hashedOtp;
        pending.otpGeneratedAt = now;
        pending.lastResendAt = now;
        pending.attempts = 0;
        await pending.save();

        await sendOtpEmail(cleanEmail, pending.name, plainOtp);

        res.status(200).json({
            message: "A new OTP has been sent to your email."
        });

    } catch (error) {
        console.error("Resend OTP error:", error);
        res.status(500).json({
            message: "Server error while resending OTP",
            error: error.message
        });
    }
};

/*----------------------------
       User Login
  ----------------------------*/

const loginUser = async (req, res) => {
    try {
        // Fast-fail if database is disconnected to prevent Mongoose buffering hangs
        if (mongoose.connection.readyState !== 1) {
            console.error("Login attempt rejected: Database not connected (readyState:", mongoose.connection.readyState, ")");
            return res.status(503).json({
                message: "Database connection is not ready. Please try again shortly."
            });
        }

        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        const cleanEmail = email.trim().toLowerCase();
        let user = await User.findOne({ email: cleanEmail });
        if (!user) {
            user = await User.findOne({
                email: { $regex: `^${cleanEmail.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, $options: "i" }
            });
        }

        if (!user) {
            return res.status(400).json({
                message: "Invalid email or password"
            });
        }

        // Auto-sync email normalization in MongoDB if needed
        if (user.email !== cleanEmail) {
            user.email = cleanEmail;
            await user.save().catch(err => console.warn("Email auto-sync warn:", err.message));
        }

        let isPasswordCorrect = await bcrypt.compare(
            password,
            user.password
        );

        // Fallback for legacy unhashed plaintext passwords in MongoDB & auto-upgrade to bcrypt
        if (!isPasswordCorrect && password === user.password) {
            isPasswordCorrect = true;
            user.password = await bcrypt.hash(password, 10);
            await user.save().catch(err => console.warn("Password hash auto-sync warn:", err.message));
        }

        if (!isPasswordCorrect) {
            return res.status(400).json({
                message: "Invalid email or password"
            });
        }

        // Block login if email has not been verified
        if (user.isEmailVerified === false) {
            return res.status(403).json({
                message: "Please verify your email address before signing in."
            });
        }

        const secret = (process.env.JWT_SECRET && process.env.JWT_SECRET.trim()) || "antigravity_secret_key_12345";
        const token = jwt.sign(
            { userId: user._id },
            secret,
            { expiresIn: "30d" }
        );

        res.status(200).json({
            message: "Login successful",
            token,
            user: {
                _id: user._id,
                id: user._id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

/*----------------------------
       Get Current User
  ----------------------------*/

const getMe = async (req, res) => {
    try {
        const user = await User.findById(req.userId).select("-password");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        res.status(200).json({ user });
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

/*----------------------------
       Update Profile
  ----------------------------*/

const updateProfile = async (req, res) => {
    try {
        const { name, phone, location, dateOfBirth } = req.body;
        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        if (name) user.name = name;
        if (phone !== undefined) user.phone = phone;
        if (location !== undefined) user.location = location;
        if (dateOfBirth !== undefined) user.dateOfBirth = dateOfBirth;

        await user.save();

        res.status(200).json({
            message: "Profile updated successfully",
            user: {
                id: user._id,
                _id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                location: user.location,
                dateOfBirth: user.dateOfBirth,
                createdAt: user.createdAt
            }
        });
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

/*----------------------------
       Search Users
  ----------------------------*/

const searchUsers = async (req, res) => {
    try {
        const { query } = req.query;
        if (!query || query.trim().length === 0) {
            const users = await User.find({ _id: { $ne: req.userId } })
                .select("name email")
                .limit(20);
            return res.status(200).json({ users });
        }

        const users = await User.find({
            _id: { $ne: req.userId },
            $or: [
                { name: { $regex: query, $options: "i" } },
                { email: { $regex: query, $options: "i" } }
            ]
        }).select("name email").limit(20);

        res.status(200).json({ users });
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

module.exports = { registerUser, verifyOtp, resendOtp, loginUser, getMe, updateProfile, searchUsers };