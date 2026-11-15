const Expense = require("../models/Expense");
const Group = require("../models/Group");

const expenseAccessMiddleware = async (req, res, next) => {
    try {
        const { id } = req.params;

        const expense = await Expense.findById(id);

        if (!expense) {
            return res.status(404).json({
                message: "Expense not found"
            });
        }

        const currentUserId = req.userId.toString();

        // 1. If expense is attached to a group, check group membership or creator
        if (expense.group) {
            const groupId = (expense.group._id || expense.group).toString();
            const group = await Group.findById(groupId);

            if (group) {
                const isMember = group.members.some(
                    (memberId) => (memberId._id || memberId).toString() === currentUserId
                );
                const isGroupCreator = group.createdBy?.toString() === currentUserId;

                if (isMember || isGroupCreator) {
                    req.expense = expense;
                    req.group = group;
                    return next();
                }
            }
        }

        // 2. Check if user is an upfront payer, split participant, settlement party, or creator of the expense
        const isPayer = (expense.payers || []).some(
            (p) => (p.user?._id || p.user?.id || p.user)?.toString() === currentUserId
        );
        const isSplit = (expense.splits || []).some(
            (s) => (s.user?._id || s.user?.id || s.user)?.toString() === currentUserId
        );
        const isSettlementParty = (expense.settlements || []).some(
            (st) =>
                (st.from?._id || st.from?.id || st.from)?.toString() === currentUserId ||
                (st.to?._id || st.to?.id || st.to)?.toString() === currentUserId
        );
        const isPaidBy = expense.paidBy?.toString() === currentUserId;

        if (isPayer || isSplit || isSettlementParty || isPaidBy) {
            req.expense = expense;
            return next();
        }

        return res.status(403).json({
            message: "You are not authorized to modify or delete this expense"
        });

    } catch (error) {
        return res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

module.exports = expenseAccessMiddleware;