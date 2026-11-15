const mongoose = require("mongoose");

const expenseSchema = new mongoose.Schema(
    {
        description: {
            type: String,
            required: true
        },

        amount: {
            type: Number,
            required: true
        },

        category: {
            type: String,
            default: "Other"
        },

        notes: {
            type: String,
            default: ""
        },

        isSettlement: {
            type: Boolean,
            default: false
        },

        relatedExpenseId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Expense",
            default: null
        },

        relatedExpenseName: {
            type: String,
            default: ""
        },

        group: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Group",
            required: true
        },

        payers: [
            {
                user: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "User",
                    required: true
                },

                amount: {
                    type: Number,
                    required: true
                }
            }
        ],

        participants: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User"
            }
        ],
        splitType: {
            type: String,
            enum: ["equal", "exact"],
            required: true
        },

        splits: [
            {   
                user: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "User",
                    required: true
                },

                amount: {
                type: Number,
                required: true
                }
            }
        ],
        settlements: [
        {
            from: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                required: true
            },
            to: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                required: true
            },
            amount: {
                type: Number,
                required: true
            }
        }
    ],
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Expense", expenseSchema);