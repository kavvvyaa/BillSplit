const mongoose = require("mongoose");

const groupSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        category: {
            type: String,
            default: "Trip"
        },

        description: {
            type: String,
            default: ""
        },

        coverIcon: {
            type: String,
            default: "🌴"
        },

        coverColor: {
            type: String,
            default: "linear-gradient(135deg, #93C5FD, #60A5FA)"
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        members: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User"
            }
        ],

        inviteCode: {
            type: String,
            unique: true,
            required: true
        },
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Group", groupSchema);