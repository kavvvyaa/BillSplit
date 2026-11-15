const mongoose = require("mongoose");
const dotenv = require("dotenv");
dotenv.config();

const dns = require("dns");
try { dns.setServers(["8.8.8.8", "1.1.1.1"]); } catch (e) {}

const User = require("../models/User");
const Group = require("../models/Group");
const Expense = require("../models/Expense");
const Notification = require("../models/Notification");
const { createExpense, deleteExpense, recordSettlement } = require("../controllers/expenseController");
const { deleteGroup } = require("../controllers/groupController");

const runNotificationTests = async () => {
    try {
        console.log("=================================================");
        console.log("Running BillSplit Live MongoDB Notification Suite");
        console.log("=================================================");

        await mongoose.connect(process.env.MONGO_URI);
        console.log("✓ Connected to MongoDB Atlas");

        // 1. Setup temporary test users & group
        const u1 = await User.create({
            name: "Notif User Alpha",
            email: `notif_alpha_${Date.now()}@test.com`,
            password: "password123",
        });
        const u2 = await User.create({
            name: "Notif User Beta",
            email: `notif_beta_${Date.now()}@test.com`,
            password: "password123",
        });

        const testGroup = await Group.create({
            name: "Notification Test Trip",
            createdBy: u1._id,
            members: [u1._id, u2._id],
            inviteCode: "NOTIF1",
        });

        console.log("✓ Test users & group created");

        // TEST 1: Expense Creation creates Notification for member
        const mockReqExpense = {
            userId: u1._id.toString(),
            body: {
                description: "Test Kayaking",
                amount: 800,
                category: "Activities",
                groupId: testGroup._id.toString(),
                payers: [{ userId: u1._id.toString(), amount: 800 }],
                participants: [u1._id.toString(), u2._id.toString()],
                splitType: "equal",
            },
        };

        let createdExpense = null;
        const mockResExpense = {
            status: (code) => ({
                json: (data) => {
                    createdExpense = data.expense;
                },
            }),
        };

        await createExpense(mockReqExpense, mockResExpense);
        console.log(`✓ Expense created with ID: ${createdExpense._id}`);

        // Verify notification in MongoDB for u2
        const notifForU2 = await Notification.findOne({
            recipient: u2._id,
            expense: createdExpense._id,
        });

        if (!notifForU2 || notifForU2.type !== "NEW_EXPENSE") {
            throw new Error("Failed TEST 1: Expected NEW_EXPENSE notification in MongoDB for User Beta");
        }
        console.log("✓ TEST 1 Passed: NEW_EXPENSE notification created with structured group & expense relationships");

        // TEST 2: Unread count check
        const unreadCountBeta = await Notification.countDocuments({
            recipient: u2._id,
            isRead: false,
        });
        if (unreadCountBeta !== 1) {
            throw new Error(`Failed TEST 2: Expected 1 unread notification for User Beta, got ${unreadCountBeta}`);
        }
        console.log("✓ TEST 2 Passed: Unread count accurate in MongoDB (1 unread)");

        // TEST 3: Mark as read
        await Notification.findByIdAndUpdate(notifForU2._id, { isRead: true });
        const unreadCountAfter = await Notification.countDocuments({
            recipient: u2._id,
            isRead: false,
        });
        if (unreadCountAfter !== 0) {
            throw new Error(`Failed TEST 3: Expected 0 unread notifications after markAsRead, got ${unreadCountAfter}`);
        }
        console.log("✓ TEST 3 Passed: Mark as read updates MongoDB isRead flag and decrements count");

        // TEST 4: Settlement creation creates notifications for both parties
        const mockReqSettle = {
            userId: u2._id.toString(),
            body: {
                groupId: testGroup._id.toString(),
                fromUserId: u2._id.toString(),
                toUserId: u1._id.toString(),
                amount: 400,
                notes: "Settled Kayaking share",
                relatedExpenseId: createdExpense._id.toString(),
            },
        };

        let createdSettlement = null;
        const mockResSettle = {
            status: (code) => ({
                json: (data) => {
                    createdSettlement = data.expense;
                },
            }),
        };

        await recordSettlement(mockReqSettle, mockResSettle);
        console.log(`✓ Settlement recorded with ID: ${createdSettlement._id}`);

        const settleNotifs = await Notification.find({
            settlement: createdSettlement._id,
        });

        if (settleNotifs.length !== 2) {
            throw new Error(`Failed TEST 4: Expected 2 settlement notifications in MongoDB, got ${settleNotifs.length}`);
        }
        console.log("✓ TEST 4 Passed: SETTLEMENT_RECORDED notifications created for both payer and receiver");

        // TEST 5: Expense Deletion removes related notifications
        const mockReqDelExp = {
            userId: u1._id.toString(),
            params: { id: createdExpense._id.toString() },
        };
        const mockResDelExp = {
            status: (code) => ({
                json: () => {},
            }),
        };

        await deleteExpense(mockReqDelExp, mockResDelExp);

        const expNotifsRemaining = await Notification.find({
            expense: createdExpense._id,
        });

        if (expNotifsRemaining.length !== 0) {
            throw new Error(`Failed TEST 5: Expected 0 expense notifications remaining after delete, got ${expNotifsRemaining.length}`);
        }
        console.log("✓ TEST 5 Passed: Deleting expense completely removes related notifications from MongoDB");

        // TEST 6: Group Deletion cascade removes all group notifications
        const mockReqDelGroup = {
            userId: u1._id.toString(),
            params: { groupId: testGroup._id.toString() },
        };
        const mockResDelGroup = {
            status: (code) => ({
                json: () => {},
            }),
        };

        await deleteGroup(mockReqDelGroup, mockResDelGroup);

        const groupNotifsRemaining = await Notification.find({
            group: testGroup._id,
        });

        if (groupNotifsRemaining.length !== 0) {
            throw new Error(`Failed TEST 6: Expected 0 group notifications remaining after group delete, got ${groupNotifsRemaining.length}`);
        }
        console.log("✓ TEST 6 Passed: Deleting group cascade deletes all group notifications from MongoDB");

        // Clean up test users
        await User.deleteMany({ _id: { $in: [u1._id, u2._id] } });
        console.log("✓ Cleaned up temporary test data");

        console.log("=================================================");
        console.log("All Notification System Tests PASSED Successfully!");
        console.log("=================================================");

        process.exit(0);
    } catch (err) {
        console.error("❌ Notification Test Failure:", err);
        process.exit(1);
    }
};

runNotificationTests();
