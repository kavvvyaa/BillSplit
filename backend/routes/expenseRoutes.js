const express = require("express");

const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const groupMemberMiddleware = require("../middleware/groupMemberMiddleware");
const expenseAccessMiddleware = require("../middleware/expenseAccessMiddleware");

const {
    createExpense, getExpenseById, getGroupBalances,
    getGroupSettlements, getGroupSummary, updateExpense,
    deleteExpense, getGroupExpenses, getExpenseAnalytics,
    getExpenseReport, getAllUserExpenses, getUserDashboardData,
    recordSettlement
} = require("../controllers/expenseController");

// Global user routes
router.get("/my", authMiddleware, getAllUserExpenses);
router.get("/user", authMiddleware, getAllUserExpenses);
router.get("/user/dashboard", authMiddleware, getUserDashboardData);
router.post("/settle", authMiddleware, recordSettlement);

// Expense CRUD & Group routes
router.post("/", authMiddleware, groupMemberMiddleware, createExpense);
router.get("/group/:groupId", authMiddleware, groupMemberMiddleware, getGroupExpenses);
router.get("/group/:groupId/balances", authMiddleware, groupMemberMiddleware, getGroupBalances);
router.get("/group/:groupId/settlements", authMiddleware, groupMemberMiddleware, getGroupSettlements);
router.get("/group/:groupId/summary", authMiddleware, groupMemberMiddleware, getGroupSummary);
router.get("/group/:groupId/analytics", authMiddleware, groupMemberMiddleware, getExpenseAnalytics);
router.get("/group/:groupId/report", authMiddleware, groupMemberMiddleware, getExpenseReport);

router.get("/:id", authMiddleware, getExpenseById);
router.put("/:id", authMiddleware, expenseAccessMiddleware, updateExpense);
router.delete("/:id", authMiddleware, expenseAccessMiddleware, deleteExpense);

module.exports = router;