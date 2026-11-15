const Expense = require("../models/Expense");
const Group = require("../models/Group");
const User = require("../models/User");
const Notification = require("../models/Notification");
const { calculateEqualSplit, calculateExactSplit } = require("../utils/splitCalculator");
const {
    isSettlementDoc,
    calculateGroupLedger,
    calculateWhoOwesWhom,
    calculateExpenseSettlementStatus,
    validateSettlementPayment
} = require("../utils/ledgerCalculator");

// ========================================
// CREATE EXPENSE
// ========================================
const createExpense = async (req, res) => {
    try {
        const {
            description,
            amount,
            category,
            notes,
            groupId,
            payers,
            participants,
            splitType,
            splits
        } = req.body;

        // 1. Check required fields
        if (
            !description ||
            !amount ||
            !groupId ||
            !payers ||
            !participants
        ) {
            return res.status(400).json({
                message: "Please provide description, amount, groupId, payers and participants"
            });
        }

        if (!["equal", "exact"].includes(splitType)) {
            return res.status(400).json({
                message: "splitType must be either equal or exact"
            });
        }

        // 2. Check that amount is positive
        const numAmount = Number(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            return res.status(400).json({
                message: "Expense amount must be greater than 0"
            });
        }

        // 3. Check that payers and participants are arrays
        if (!Array.isArray(payers) || !Array.isArray(participants)) {
            return res.status(400).json({
                message: "Payers and participants must be arrays"
            });
        }

        // 4. Find the group
        const group = await Group.findById(groupId).populate("members", "name email");

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        // 5. Check that logged-in user belongs to the group
        const isLoggedInUserMember = group.members.some(
            (member) => (member._id || member).toString() === req.userId.toString()
        );

        if (!isLoggedInUserMember) {
            return res.status(403).json({
                message: "You are not a member of this group"
            });
        }

        // 6. Check that at least one payer exists
        if (payers.length === 0) {
            return res.status(400).json({
                message: "At least one payer is required"
            });
        }

        // 7. Check that at least one participant exists
        if (participants.length === 0) {
            return res.status(400).json({
                message: "At least one participant is required"
            });
        }

        // 8. Check payer amounts
        const totalPaid = payers.reduce(
            (total, payer) => total + Number(payer.amount || 0),
            0
        );

        // 9. Make sure payer amounts equal expense amount
        if (Math.abs(totalPaid - numAmount) > 0.01) {
            return res.status(400).json({
                message: "Payer amounts must equal the total expense amount"
            });
        }

        // 10. Check that all payers are group members
        const groupMemberIds = group.members.map((m) => (m._id || m).toString());
        for (const payer of payers) {
            const payerIdStr = (payer.userId?._id || payer.userId || payer.user?._id || payer.user)?.toString();
            if (!payerIdStr || !groupMemberIds.includes(payerIdStr)) {
                return res.status(400).json({
                    message: "Every payer must be a member of the group"
                });
            }

            if (Number(payer.amount) <= 0) {
                return res.status(400).json({
                    message: "Payer amount must be greater than 0"
                });
            }
        }

        // 11. Check that all participants are group members
        const formattedParticipantIds = participants.map((p) => (p?._id || p)?.toString());
        for (const participantId of formattedParticipantIds) {
            if (!groupMemberIds.includes(participantId)) {
                return res.status(400).json({
                    message: "Every participant must be a member of the group"
                });
            }
        }

        // Format payer data
        const formattedPayers = payers.map((payer) => ({
            user: (payer.userId?._id || payer.userId || payer.user?._id || payer.user)?.toString(),
            amount: Number(Number(payer.amount).toFixed(2))
        }));

        let calculatedSplits;

        if (splitType === "equal") {
            calculatedSplits = calculateEqualSplit(
                numAmount,
                formattedParticipantIds
            );
        } else {
            if (!Array.isArray(splits) || splits.length !== formattedParticipantIds.length) {
                return res.status(400).json({
                    message: "Exact split must be provided for every participant"
                });
            }

            const formattedSplits = splits.map((s) => ({
                userId: (s.userId?._id || s.userId || s.user?._id || s.user)?.toString(),
                amount: Number(s.amount)
            }));

            calculatedSplits = calculateExactSplit(
                numAmount,
                formattedSplits
            );
        }

        // Create normal expense (DO NOT store generated settlement suggestions inside normal expenses)
        const expense = await Expense.create({
            description: description.trim(),
            amount: Number(numAmount.toFixed(2)),
            category: category || "Other",
            notes: notes || "",
            group: groupId,
            payers: formattedPayers,
            participants: formattedParticipantIds,
            splitType,
            splits: calculatedSplits,
            isSettlement: false,
            settlements: []
        });

        const populatedExpense = await Expense.findById(expense._id)
            .populate("group", "name category")
            .populate("payers.user", "name email")
            .populate("splits.user", "name email");

        // Create real database notifications for group members (except creator)
        try {
            const creatorUser = await User.findById(req.userId);
            const creatorName = creatorUser?.name || "Member";
            const memberIds = new Set();
            for (const s of formattedParticipantIds) {
                if (s && s.toString() !== req.userId.toString()) memberIds.add(s.toString());
            }
            for (const m of group.members || []) {
                const mId = (m._id || m).toString();
                if (mId !== req.userId.toString()) memberIds.add(mId);
            }

            const notifs = Array.from(memberIds).map((mId) => ({
                recipient: mId,
                type: "NEW_EXPENSE",
                title: "New Expense Added",
                message: `${creatorName} added "${expense.description}" • ₹${expense.amount.toFixed(2)}`,
                group: groupId,
                groupName: group.name || "Group",
                expense: expense._id,
                expenseDescription: expense.description,
                relatedUser: req.userId,
                relatedUserName: creatorName,
                amount: expense.amount,
            }));

            if (notifs.length > 0) {
                await Notification.insertMany(notifs);
            }
        } catch (notifErr) {
            console.error("Error creating expense notifications:", notifErr);
        }

        // Fetch all group transactions to return the canonical updated ledger
        const allTransactions = await Expense.find({ group: groupId });
        const ledger = calculateGroupLedger(group.members, allTransactions);

        res.status(201).json({
            message: "Expense created successfully",
            expense: populatedExpense,
            balances: ledger.balances,
            settlements: ledger.whoOwesWhom
        });

    } catch (error) {
        console.error("Create expense error:", error);
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

// ========================================
// GET EXPENSE BY ID
// ========================================
const getExpenseById = async (req, res) => {
    try {
        const expense = await Expense.findById(req.params.id)
            .populate("group", "name category")
            .populate("payers.user", "name email")
            .populate("splits.user", "name email")
            .populate("settlements.from", "name email")
            .populate("settlements.to", "name email")
            .populate("relatedExpenseId", "description amount");

        if (!expense) {
            return res.status(404).json({
                message: "Expense not found"
            });
        }

        res.status(200).json({
            expense
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

// ========================================
// GET GROUP BALANCES
// ========================================
const getGroupBalances = async (req, res) => {
    try {
        const { groupId } = req.params;

        const group = await Group.findById(groupId).populate("members", "name email");

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        const expenses = await Expense.find({ group: groupId });
        const ledger = calculateGroupLedger(group.members, expenses);

        res.status(200).json({
            groupId,
            balances: ledger.balances,
            whoOwesWhom: ledger.whoOwesWhom
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

// ========================================
// GET GROUP SETTLEMENTS (Actual Recorded History)
// ========================================
const getGroupSettlements = async (req, res) => {
    try {
        const { groupId } = req.params;

        const group = await Group.findById(groupId);

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        // Fetch only actual recorded settlements
        const recordedSettlements = await Expense.find({
            group: groupId,
            $or: [{ isSettlement: true }, { category: "Settlement" }]
        })
            .populate("payers.user", "name email")
            .populate("splits.user", "name email")
            .populate("settlements.from", "name email")
            .populate("settlements.to", "name email")
            .populate("relatedExpenseId", "description amount")
            .sort({ createdAt: -1 });

        const settlements = recordedSettlements.map((s) => {
            const fromUser = s.payers?.[0]?.user || s.settlements?.[0]?.from;
            const toUser = s.splits?.[0]?.user || s.settlements?.[0]?.to;
            const relExp = s.relatedExpenseId;

            return {
                _id: s._id,
                expenseId: s._id,
                description: s.description,
                from: fromUser,
                to: toUser,
                fromName: fromUser?.name || "Member",
                toName: toUser?.name || "Member",
                amount: Number(s.amount),
                notes: s.notes || "",
                relatedExpenseId: relExp ? (relExp._id || relExp) : null,
                relatedExpenseName: relExp?.description || s.relatedExpenseName || "",
                createdAt: s.createdAt
            };
        });

        res.status(200).json({
            groupId,
            settlements
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

// ========================================
// GET GROUP SUMMARY
// ========================================
const getGroupSummary = async (req, res) => {
    try {
        const { groupId } = req.params;

        const group = await Group.findById(groupId)
            .populate("members", "name email")
            .populate("createdBy", "name email");

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        if (!group.inviteCode) {
            const crypto = require("crypto");
            group.inviteCode = crypto.randomBytes(3).toString("hex").toUpperCase();
            await group.save();
        }

        const expenses = await Expense.find({ group: groupId })
            .populate("payers.user", "name email")
            .populate("splits.user", "name email")
            .populate("settlements.from", "name email")
            .populate("settlements.to", "name email");

        // Canonical calculation for total expenses, member balances, and who-owes-whom
        const ledger = calculateGroupLedger(group.members, expenses);

        // Format simplified debt suggestions for display
        const optimalSettlements = ledger.whoOwesWhom.map((s) => {
            const fromMember = group.members.find((m) => m._id.toString() === s.from);
            const toMember = group.members.find((m) => m._id.toString() === s.to);
            return {
                from: fromMember
                    ? { _id: fromMember._id, name: fromMember.name, email: fromMember.email }
                    : { _id: s.from, name: s.fromName || "Member", email: s.fromEmail || "" },
                to: toMember
                    ? { _id: toMember._id, name: toMember.name, email: toMember.email }
                    : { _id: s.to, name: s.toName || "Member", email: s.toEmail || "" },
                amount: s.amount
            };
        });

        res.status(200).json({
            group,
            totalExpenses: ledger.totalExpenses,
            balances: ledger.balances,
            settlements: optimalSettlements
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

// ========================================
// UPDATE EXPENSE
// ========================================
const updateExpense = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            description,
            amount,
            category,
            notes,
            payers,
            participants,
            splitType,
            splits,
            relatedExpenseId
        } = req.body;

        const expense = await Expense.findById(id);

        if (!expense) {
            return res.status(404).json({
                message: "Expense not found"
            });
        }

        const group = await Group.findById(expense.group).populate("members", "name email");

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        // Check if modifying a recorded settlement
        if (category === "Settlement" || expense.isSettlement || expense.category === "Settlement") {
            const fromId = (payers && (payers[0]?.userId || payers[0]?.user)) || req.body.fromUserId || expense.payers[0]?.user;
            const toId = (splits && (splits[0]?.userId || splits[0]?.user)) || (participants && participants[0]) || req.body.toUserId || expense.splits[0]?.user;

            const fromUser = await User.findById(fromId);
            const toUser = await User.findById(toId);
            const numAmount = Number(amount);

            if (isNaN(numAmount) || numAmount <= 0) {
                return res.status(400).json({ message: "Valid amount is required" });
            }

            expense.description = `${fromUser?.name || "Member"} paid ${toUser?.name || "Member"}`;
            expense.amount = Number(numAmount.toFixed(2));
            expense.category = "Settlement";
            expense.isSettlement = true;
            if (notes !== undefined) expense.notes = notes;
            if (relatedExpenseId !== undefined) expense.relatedExpenseId = relatedExpenseId || null;
            expense.payers = [{ user: fromId, amount: Number(numAmount.toFixed(2)) }];
            expense.participants = [toId];
            expense.splitType = "exact";
            expense.splits = [{ user: toId, amount: Number(numAmount.toFixed(2)) }];
            expense.settlements = [{ from: fromId, to: toId, amount: Number(numAmount.toFixed(2)) }];

            await expense.save();

            const populated = await Expense.findById(expense._id)
                .populate("group", "name category")
                .populate("payers.user", "name email")
                .populate("splits.user", "name email")
                .populate("settlements.from", "name email")
                .populate("settlements.to", "name email")
                .populate("relatedExpenseId", "description amount");

            return res.status(200).json({
                message: "Settlement updated successfully",
                expense: populated
            });
        }

        // Regular Expense update
        const numAmount = Number(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            return res.status(400).json({ message: "Expense amount must be greater than 0" });
        }

        const formattedParticipantIds = participants.map((p) => (p?._id || p)?.toString());
        const formattedPayers = payers.map((payer) => ({
            user: (payer.userId?._id || payer.userId || payer.user?._id || payer.user)?.toString(),
            amount: Number(Number(payer.amount).toFixed(2))
        }));

        let calculatedSplits;

        if (splitType === "equal") {
            calculatedSplits = calculateEqualSplit(
                numAmount,
                formattedParticipantIds
            );
        } else if (splitType === "exact") {
            if (!Array.isArray(splits) || splits.length !== formattedParticipantIds.length) {
                return res.status(400).json({
                    message: "Exact split must be provided for every participant"
                });
            }

            const formattedSplits = splits.map((s) => ({
                userId: (s.userId?._id || s.userId || s.user?._id || s.user)?.toString(),
                amount: Number(s.amount)
            }));

            calculatedSplits = calculateExactSplit(
                numAmount,
                formattedSplits
            );
        } else {
            return res.status(400).json({
                message: "splitType must be either equal or exact"
            });
        }

        expense.description = description.trim();
        expense.amount = Number(numAmount.toFixed(2));
        if (category) expense.category = category;
        if (notes !== undefined) expense.notes = notes;
        expense.payers = formattedPayers;
        expense.participants = formattedParticipantIds;
        expense.splitType = splitType;
        expense.splits = calculatedSplits;
        expense.isSettlement = false;
        expense.settlements = [];

        await expense.save();

        // Update any existing notifications for this expense
        try {
            const updaterUser = await User.findById(req.userId);
            const updaterName = updaterUser?.name || "Member";
            await Notification.updateMany(
                { expense: id },
                {
                    $set: {
                        expenseDescription: expense.description,
                        amount: expense.amount,
                        message: `${updaterName} updated "${expense.description}" • ₹${expense.amount.toFixed(2)}`
                    }
                }
            );
        } catch (notifErr) {
            console.error("Error updating expense notifications:", notifErr);
        }

        const populatedExpense = await Expense.findById(expense._id)
            .populate("group", "name category")
            .populate("payers.user", "name email")
            .populate("splits.user", "name email");

        const allTransactions = await Expense.find({ group: expense.group });
        const ledger = calculateGroupLedger(group.members, allTransactions);

        res.status(200).json({
            message: "Expense updated successfully",
            expense: populatedExpense,
            balances: ledger.balances,
            settlements: ledger.whoOwesWhom
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

// ========================================
// DELETE EXPENSE / SETTLEMENT
// ========================================
const deleteExpense = async (req, res) => {
    try {
        const { id } = req.params;

        const expense = await Expense.findById(id);

        if (!expense) {
            return res.status(404).json({
                message: "Expense not found"
            });
        }

        // If this expense is being referenced by any settlements, unlink them
        await Expense.updateMany(
            { relatedExpenseId: id },
            { $set: { relatedExpenseId: null } }
        );

        // Cascade delete all notifications related to this expense or settlement
        await Notification.deleteMany({
            $or: [{ expense: id }, { settlement: id }]
        });

        const deletedDoc = await Expense.findByIdAndDelete(id);

        if (!deletedDoc) {
            return res.status(500).json({
                message: "Failed to delete expense from database"
            });
        }

        res.status(200).json({
            message: "Expense deleted successfully",
            deletedId: id
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

// ========================================
// GET GROUP EXPENSES (With Per-Expense Settlement Status)
// ========================================
const getGroupExpenses = async (req, res) => {
    try {
        const { groupId } = req.params;

        const group = await Group.findById(groupId).populate("members", "name email");

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        const groupExpensesList = await Expense.find({
            group: groupId
        })
            .populate("payers.user", "name email")
            .populate("splits.user", "name email")
            .populate("settlements.from", "name email")
            .populate("settlements.to", "name email")
            .populate("relatedExpenseId", "description amount")
            .sort({ createdAt: -1 });

        const groupLedger = calculateGroupLedger(group.members, groupExpensesList);
        const formatted = calculateExpenseSettlementStatus(groupExpensesList, req.userId, groupLedger);

        res.status(200).json({
            groupId,
            expenses: formatted
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

// ========================================
// GET EXPENSE ANALYTICS (Settlements Excluded)
// ========================================
const getExpenseAnalytics = async (req, res) => {
    try {
        const { groupId } = req.params;

        const group = await Group.findById(groupId);

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        const rawExpenses = await Expense.find({
            group: groupId
        });

        // Filter out Settlement entries (repayments, not new spending)
        const expenses = rawExpenses.filter((e) => !isSettlementDoc(e));

        if (expenses.length === 0) {
            return res.status(200).json({
                totalExpenses: 0,
                expenseCount: 0,
                highestExpense: null,
                averageExpense: 0,
                spendingByDescription: []
            });
        }

        const totalExpenses = expenses.reduce(
            (total, expense) => total + Number(expense.amount || 0),
            0
        );

        const highestExpense = expenses.reduce(
            (highest, expense) =>
                Number(expense.amount) > Number(highest.amount)
                    ? expense
                    : highest
        );

        const averageExpense = totalExpenses / expenses.length;

        const spendingMap = {};

        for (const expense of expenses) {
            if (!spendingMap[expense.description]) {
                spendingMap[expense.description] = 0;
            }

            spendingMap[expense.description] += Number(expense.amount || 0);
        }

        const spendingByDescription = Object.entries(spendingMap).map(([description, amount]) => ({
            description,
            amount: Number(amount.toFixed(2))
        }));

        res.status(200).json({
            totalExpenses: Number(totalExpenses.toFixed(2)),
            expenseCount: expenses.length,
            highestExpense: {
                description: highestExpense.description,
                amount: Number(highestExpense.amount)
            },
            averageExpense: Number(averageExpense.toFixed(2)),
            spendingByDescription
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

// ========================================
// GET EXPENSE REPORT (Settlements Excluded)
// ========================================
const getExpenseReport = async (req, res) => {
    try {
        const { groupId } = req.params;

        const group = await Group.findById(groupId).populate("members", "name email");

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        const rawExpenses = await Expense.find({
            group: groupId
        })
            .populate("payers.user", "name email")
            .populate("splits.user", "name email")
            .sort({ createdAt: -1 });

        const expenses = rawExpenses.filter((e) => !isSettlementDoc(e));

        const totalAmount = expenses.reduce(
            (total, expense) => total + Number(expense.amount || 0),
            0
        );

        const report = expenses.map((expense) => ({
            expenseId: expense._id,
            description: expense.description,
            amount: expense.amount,
            splitType: expense.splitType,
            payers: expense.payers,
            splits: expense.splits,
            createdAt: expense.createdAt
        }));

        res.status(200).json({
            group: {
                id: group._id,
                name: group.name
            },
            totalExpenses: Number(totalAmount.toFixed(2)),
            expenseCount: expenses.length,
            expenses: report
        });
    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

// ========================================
// GET ALL EXPENSES FOR USER (Across all groups)
// ========================================
const getAllUserExpenses = async (req, res) => {
    try {
        const userGroups = await Group.find({ members: req.userId }).populate("members", "name email");
        const groupIds = userGroups.map((g) => g._id);

        const expenses = await Expense.find({
            $or: [
                { group: { $in: groupIds } },
                { "payers.user": req.userId },
                { "splits.user": req.userId },
                { "settlements.from": req.userId },
                { "settlements.to": req.userId }
            ]
        })
            .populate("group", "name category")
            .populate("payers.user", "name email")
            .populate("splits.user", "name email")
            .populate("settlements.from", "name email")
            .populate("settlements.to", "name email")
            .populate("relatedExpenseId", "description amount")
            .sort({ createdAt: -1 });

        const uniqueGroupIds = [...new Set(groupIds.map((id) => id.toString()))];
        let formatted = [];
        const processedExpenseIds = new Set();

        for (const gId of uniqueGroupIds) {
            const groupExpenses = expenses.filter((e) => e.group && (e.group._id || e.group).toString() === gId);
            if (groupExpenses.length > 0) {
                const grpObj = userGroups.find((g) => (g._id || g).toString() === gId);
                const groupLedger = calculateGroupLedger(grpObj?.members || [], groupExpenses);
                const processedGroupExpenses = calculateExpenseSettlementStatus(groupExpenses, req.userId, groupLedger);
                for (const pe of processedGroupExpenses) {
                    const idStr = (pe._id || pe.id).toString();
                    if (!processedExpenseIds.has(idStr)) {
                        processedExpenseIds.add(idStr);
                        formatted.push(pe);
                    }
                }
            }
        }

        // Include any remaining user expenses not captured in uniqueGroupIds
        const remainingExpenses = expenses.filter((e) => {
            const idStr = (e._id || e.id).toString();
            return !processedExpenseIds.has(idStr);
        });

        if (remainingExpenses.length > 0) {
            const processedRemaining = calculateExpenseSettlementStatus(remainingExpenses, req.userId);
            for (const pe of processedRemaining) {
                const idStr = (pe._id || pe.id).toString();
                if (!processedExpenseIds.has(idStr)) {
                    processedExpenseIds.add(idStr);
                    formatted.push(pe);
                }
            }
        }

        formatted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        res.status(200).json({ expenses: formatted });
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

// ========================================
// GET DASHBOARD DATA FOR USER (Canonical Balances)
// ========================================
const getUserDashboardData = async (req, res) => {
    try {
        const currentUserIdStr = req.userId.toString();
        const userGroups = await Group.find({ members: req.userId })
            .populate("members", "name email");

        const groupIds = userGroups.map((g) => g._id);

        const allExpenses = await Expense.find({
            $or: [
                { group: { $in: groupIds } },
                { "payers.user": req.userId },
                { "splits.user": req.userId },
                { "settlements.from": req.userId },
                { "settlements.to": req.userId }
            ]
        })
            .populate("group", "name category")
            .populate("payers.user", "name email")
            .populate("splits.user", "name email")
            .populate("settlements.from", "name email")
            .populate("settlements.to", "name email")
            .populate("relatedExpenseId", "description amount")
            .sort({ createdAt: -1 });

        let totalYouOwe = 0;
        let totalYouGet = 0;
        let totalExpensesMonth = 0;
        const recentSettlements = [];
        const categoryMap = {};
        const friendNetBalances = {};

        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

        // 1. Calculate canonical group ledgers for each group
        for (const group of userGroups) {
            const gId = group._id.toString();
            const groupTransactions = allExpenses.filter(
                (e) => e.group && (e.group._id || e.group).toString() === gId
            );

            const ledger = calculateGroupLedger(group.members, groupTransactions);
            const userBalanceEntry = ledger.balances.find((b) => b.userId === currentUserIdStr);

            if (userBalanceEntry) {
                const bal = userBalanceEntry.balance;
                if (bal > 0.009) {
                    totalYouGet += bal;
                } else if (bal < -0.009) {
                    totalYouOwe += Math.abs(bal);
                }
            }

            // Aggregate "Who owes whom" from this group to friend balances
            for (const debt of ledger.whoOwesWhom) {
                if (debt.from === currentUserIdStr) {
                    // User owes debt.to
                    const friendId = debt.to;
                    if (!friendNetBalances[friendId]) {
                        friendNetBalances[friendId] = {
                            userId: friendId,
                            name: debt.toName || "Friend",
                            email: debt.toEmail || "",
                            net: 0
                        };
                    }
                    friendNetBalances[friendId].net -= debt.amount;
                } else if (debt.to === currentUserIdStr) {
                    // debt.from owes User
                    const friendId = debt.from;
                    if (!friendNetBalances[friendId]) {
                        friendNetBalances[friendId] = {
                            userId: friendId,
                            name: debt.fromName || "Friend",
                            email: debt.fromEmail || "",
                            net: 0
                        };
                    }
                    friendNetBalances[friendId].net += debt.amount;
                }
            }
        }

        // 2. Compute monthly spending & category breakdown (Settlements strictly excluded)
        for (const exp of allExpenses) {
            if (isSettlementDoc(exp)) {
                recentSettlements.push({
                    id: exp._id,
                    description: exp.description,
                    from: exp.payers?.[0]?.user || exp.settlements?.[0]?.from,
                    to: exp.splits?.[0]?.user || exp.settlements?.[0]?.to,
                    amount: exp.amount,
                    createdAt: exp.createdAt
                });
                continue;
            }

            const userSplit = exp.splits?.find(
                (s) => (s.user?._id || s.user)?.toString() === currentUserIdStr
            );
            const userAmount = userSplit ? Number(userSplit.amount || 0) : 0;

            if (userAmount > 0) {
                const cat = exp.category || "General";
                categoryMap[cat] = (categoryMap[cat] || 0) + userAmount;

                if (new Date(exp.createdAt) >= startOfMonth) {
                    totalExpensesMonth += userAmount;
                }
            }
        }

        // Format friend balances list
        const friendBalances = Object.values(friendNetBalances).map((f) => {
            const net = Number(f.net.toFixed(2));
            if (net > 0.009) {
                return { ...f, amount: net, type: "get", label: "owes you" };
            } else if (net < -0.009) {
                return { ...f, amount: Math.abs(net), type: "owe", label: "you owe" };
            } else {
                return { ...f, amount: 0, type: "settled", label: "Settled Up" };
            }
        });

        res.status(200).json({
            stats: {
                totalYouOwe: Number(totalYouOwe.toFixed(2)),
                totalYouGet: Number(totalYouGet.toFixed(2)),
                totalGroups: userGroups.length,
                totalExpensesMonth: Number(totalExpensesMonth.toFixed(2))
            },
            recentExpenses: allExpenses.slice(0, 6),
            friendBalances: friendBalances.slice(0, 6),
            recentSettlements: recentSettlements.slice(0, 5),
            categorySpending: Object.entries(categoryMap).map(([category, amount]) => ({
                category,
                amount: Number(amount.toFixed(2))
            }))
        });
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

// ========================================
// RECORD SETTLEMENT PAYMENT
// ========================================
const recordSettlement = async (req, res) => {
    try {
        let { groupId, fromUserId: reqFromUserId, toUserId, amount, notes, relatedExpenseId } = req.body;

        const fromId = (reqFromUserId?._id || reqFromUserId || req.userId)?.toString();
        const toId = (toUserId?._id || toUserId)?.toString();
        const numAmount = Number(amount);

        if (!fromId || !toId || isNaN(numAmount) || numAmount <= 0) {
            return res.status(400).json({
                message: "Please provide valid payer, receiver, and positive amount"
            });
        }

        if (fromId === toId) {
            return res.status(400).json({
                message: "Payer and receiver cannot be the same person"
            });
        }

        // Auto-discover group if not provided
        let targetGroup = null;
        if (groupId) {
            targetGroup = await Group.findById(groupId).populate("members", "name email");
        }

        if (!targetGroup) {
            targetGroup = await Group.findOne({
                members: { $all: [fromId, toId] }
            }).populate("members", "name email");
        }

        if (!targetGroup) {
            targetGroup = await Group.findOne({
                members: req.userId
            }).populate("members", "name email");
        }

        if (!targetGroup) {
            return res.status(404).json({ message: "No active group found for this settlement" });
        }

        // Validate settlement against current group ledger
        const groupTransactions = await Expense.find({ group: targetGroup._id });
        const validation = validateSettlementPayment({
            groupMembers: targetGroup.members,
            allGroupTransactions: groupTransactions,
            fromUserId: fromId,
            toUserId: toId,
            amount: numAmount
        });

        if (!validation.isValid) {
            return res.status(400).json({
                message: validation.error
            });
        }

        const fromUser = await User.findById(fromId);
        const toUser = await User.findById(toId);

        let linkedExpense = null;
        if (relatedExpenseId) {
            linkedExpense = await Expense.findById(relatedExpenseId);
        }

        const description = linkedExpense
            ? `${fromUser?.name || "Member"} paid ${toUser?.name || "Member"} for ${linkedExpense.description}`
            : `${fromUser?.name || "Member"} paid ${toUser?.name || "Member"}`;

        const expense = await Expense.create({
            description,
            amount: Number(numAmount.toFixed(2)),
            category: "Settlement",
            isSettlement: true,
            notes: notes || "Payment Settled",
            relatedExpenseId: linkedExpense ? linkedExpense._id : null,
            group: targetGroup._id,
            payers: [{ user: fromId, amount: Number(numAmount.toFixed(2)) }],
            participants: [toId],
            splitType: "exact",
            splits: [{ user: toId, amount: Number(numAmount.toFixed(2)) }],
            settlements: [{
                from: fromId,
                to: toId,
                amount: Number(numAmount.toFixed(2))
            }]
        });

        const populatedExpense = await Expense.findById(expense._id)
            .populate("group", "name category")
            .populate("payers.user", "name email")
            .populate("splits.user", "name email")
            .populate("settlements.from", "name email")
            .populate("settlements.to", "name email")
            .populate("relatedExpenseId", "description amount");

        // Create structured notifications for both payer and receiver
        try {
            const payerNotif = {
                recipient: fromId,
                type: "SETTLEMENT_RECORDED",
                title: "Settlement Recorded",
                message: `You paid ${toUser?.name || "Member"} ₹${numAmount.toFixed(2)}`,
                group: targetGroup._id,
                groupName: targetGroup.name || "Group",
                settlement: expense._id,
                expense: linkedExpense ? linkedExpense._id : null,
                expenseDescription: linkedExpense ? linkedExpense.description : "",
                relatedUser: toId,
                relatedUserName: toUser?.name || "Member",
                amount: numAmount,
            };

            const receiverNotif = {
                recipient: toId,
                type: "SETTLEMENT_RECORDED",
                title: "Settlement Recorded",
                message: `${fromUser?.name || "Member"} paid you ₹${numAmount.toFixed(2)}`,
                group: targetGroup._id,
                groupName: targetGroup.name || "Group",
                settlement: expense._id,
                expense: linkedExpense ? linkedExpense._id : null,
                expenseDescription: linkedExpense ? linkedExpense.description : "",
                relatedUser: fromId,
                relatedUserName: fromUser?.name || "Member",
                amount: numAmount,
            };

            await Notification.insertMany([payerNotif, receiverNotif]);
        } catch (notifErr) {
            console.error("Error creating settlement notifications:", notifErr);
        }

        // Fetch updated ledger to return in response
        const updatedTransactions = await Expense.find({ group: targetGroup._id });
        const updatedLedger = calculateGroupLedger(targetGroup.members, updatedTransactions);

        res.status(201).json({
            message: "Settlement payment recorded successfully",
            expense: populatedExpense,
            balances: updatedLedger.balances,
            settlements: updatedLedger.whoOwesWhom
        });
    } catch (error) {
        console.error("Record settlement error:", error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

module.exports = {
    createExpense,
    getExpenseById,
    getGroupBalances,
    getGroupSettlements,
    getGroupSummary,
    updateExpense,
    deleteExpense,
    getGroupExpenses,
    getExpenseAnalytics,
    getExpenseReport,
    getAllUserExpenses,
    getUserDashboardData,
    recordSettlement
};