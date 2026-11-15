const mongoose = require("mongoose");

/**
 * Temporary store for unverified registrations.
 * A document is created when a user submits the registration form.
 * It is deleted once OTP is verified and the User account is created.
 * TTL index automatically purges documents after 10 minutes.
 */
const pendingRegistrationSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        // bcrypt-hashed password (pre-hashed so it's ready to copy into User on verification)
        hashedPassword: {
            type: String,
            required: true
        },

        // bcrypt-hashed OTP
        hashedOtp: {
            type: String,
            required: true
        },

        // ISO timestamp when the OTP was generated (used for 5-min expiry check)
        otpGeneratedAt: {
            type: Date,
            required: true,
            default: Date.now
        },

        // ISO timestamp for 60-second resend cooldown
        lastResendAt: {
            type: Date,
            default: null
        },

        // Track wrong guesses — lock after 5 failed attempts
        attempts: {
            type: Number,
            default: 0
        }
    },
    {
        timestamps: true
    }
);

// TTL index: MongoDB automatically deletes documents 10 minutes after `otpGeneratedAt`
pendingRegistrationSchema.index({ otpGeneratedAt: 1 }, { expireAfterSeconds: 600 });

module.exports = mongoose.model("PendingRegistration", pendingRegistrationSchema);

