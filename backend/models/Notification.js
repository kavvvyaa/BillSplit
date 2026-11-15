const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
    {
        recipient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        type: {
            type: String,
            enum: [
                "NEW_EXPENSE",
                "SETTLEMENT_RECORDED",
                "PAYMENT_DUE",
                "PAYMENT_RECEIVED",
                "EXPENSE_UPDATED",
                "GROUP_ACTIVITY",
            ],
            required: true,
            index: true,
        },
        title: {
            type: String,
            required: true,
            trim: true,
        },
        message: {
            type: String,
            required: true,
            trim: true,
        },
        group: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Group",
            index: true,
            default: null,
        },
        groupName: {
            type: String,
            default: "",
        },
        expense: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expense",
            index: true,
            default: null,
        },
        expenseDescription: {
            type: String,
            default: "",
        },
        settlement: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expense",
            index: true,
            default: null,
        },
        relatedUser: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
        relatedUserName: {
            type: String,
            default: "",
        },
        amount: {
            type: Number,
            default: 0,
        },
        isRead: {
            type: Boolean,
            default: false,
            index: true,
        },
    },
    {
        timestamps: true,
    }
);

// Compound index for fast queries and duplicate prevention
notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
