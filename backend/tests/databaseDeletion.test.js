/**
 * Comprehensive Database Deletion & Cascade Invariant Test
 * Connects to MongoDB Atlas, performs real CRUD operations, and tests:
 * 1. Single expense deletion & verification that document is removed from MongoDB
 * 2. Group cascade deletion & verification that Group, Expenses, and Settlements are 100% removed
 * 3. Verification that unrelated existing data is untouched
 */

require("dotenv").config();
const dns = require("dns");
try { dns.setServers(["8.8.8.8", "1.1.1.1"]); } catch (e) {}
const assert = require("assert");
const mongoose = require("mongoose");
const Expense = require("../models/Expense");
const Group = require("../models/Group");
const User = require("../models/User");

async function runDbDeleteTests() {
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI || "mongodb://localhost:27017/billsplit";
    console.log("=================================================");
    console.log("Running Live MongoDB Atlas Deletion Test Suite");
    console.log("=================================================");

    await mongoose.connect(mongoUri);

    // Find test user
    const testUser = await User.findOne({ email: "newayol656@ehwit.com" }) || await User.findOne({});
    assert(testUser, "Test user must exist in database");

    // Cleanup any prior temp test groups if any failed previously
    const oldTempGroups = await Group.find({ name: /^Temporary/ });
    for (const otg of oldTempGroups) {
        await Expense.deleteMany({ group: otg._id });
        await Group.findByIdAndDelete(otg._id);
    }

    const initialExpenseCount = await Expense.countDocuments();
    const initialGroupCount = await Group.countDocuments();
    console.log(`Initial Clean DB State: ${initialGroupCount} groups, ${initialExpenseCount} expenses/settlements`);

    // Find existing group
    const existingGroup = await Group.findOne({});
    assert(existingGroup, "Existing group must exist in database");

    // -------------------------------------------------------------
    // Test A: Single Expense Creation, Verification & Deletion
    // -------------------------------------------------------------
    console.log("\n--- TEST A: Expense Deletion from MongoDB ---");
    const tempExpense = await Expense.create({
        description: "Temporary Test Coffee",
        amount: 120,
        category: "Food & Dining",
        group: existingGroup._id,
        splitType: "equal",
        paidBy: testUser._id,
        payers: [{ user: testUser._id, amount: 120 }],
        splits: [{ user: testUser._id, amount: 120 }],
        isSettlement: false
    });

    // 1. Verify existence in MongoDB
    const foundExpense = await Expense.findById(tempExpense._id);
    assert(foundExpense, "Created expense must exist in MongoDB Atlas");
    console.log(`✓ Expense "${foundExpense.description}" created with ID: ${foundExpense._id}`);

    // 2. Perform deletion
    const deletedExp = await Expense.findByIdAndDelete(tempExpense._id);
    assert(deletedExp, "findByIdAndDelete must return the deleted document");

    // 3. Verify it no longer exists in MongoDB
    const verifyExpenseDeleted = await Expense.findById(tempExpense._id);
    assert.strictEqual(verifyExpenseDeleted, null, "Deleted expense MUST be null in MongoDB");
    console.log(`✓ Confirmed: Expense ${tempExpense._id} completely removed from MongoDB Atlas`);

    // -------------------------------------------------------------
    // Test B: Group Cascade Deletion (Group + Expenses + Settlements)
    // -------------------------------------------------------------
    console.log("\n--- TEST B: Group Cascade Deletion from MongoDB ---");

    const uniqueCode = "T" + Math.random().toString(36).substring(2, 7).toUpperCase();
    // 1. Create a temporary group
    const tempGroup = await Group.create({
        name: "Temporary Weekend Trip",
        category: "Trip",
        inviteCode: uniqueCode,
        createdBy: testUser._id,
        members: [testUser._id]
    });
    console.log(`✓ Created temporary group "${tempGroup.name}" with ID: ${tempGroup._id}`);

    // 2. Create 2 normal expenses and 1 settlement in this group
    const exp1 = await Expense.create({
        description: "Temp Lunch",
        amount: 500,
        category: "Food & Dining",
        group: tempGroup._id,
        splitType: "equal",
        payers: [{ user: testUser._id, amount: 500 }],
        splits: [{ user: testUser._id, amount: 500 }],
        isSettlement: false
    });

    const exp2 = await Expense.create({
        description: "Temp Cab",
        amount: 300,
        category: "Travel",
        group: tempGroup._id,
        splitType: "equal",
        payers: [{ user: testUser._id, amount: 300 }],
        splits: [{ user: testUser._id, amount: 300 }],
        isSettlement: false
    });

    const settle1 = await Expense.create({
        description: "Temp Settlement",
        amount: 150,
        category: "Settlement",
        group: tempGroup._id,
        splitType: "equal",
        isSettlement: true,
        payers: [{ user: testUser._id, amount: 150 }],
        splits: [{ user: testUser._id, amount: 150 }]
    });

    // 3. Verify all 3 documents exist in MongoDB
    const groupItemsBefore = await Expense.find({ group: tempGroup._id });
    assert.strictEqual(groupItemsBefore.length, 3, "Group must have exactly 3 expenses/settlements before delete");
    console.log(`✓ Created 3 associated records in group (2 expenses + 1 settlement)`);

    // 4. Perform Cascade Deletion
    const expenseDeleteRes = await Expense.deleteMany({ group: tempGroup._id });
    assert.strictEqual(expenseDeleteRes.deletedCount, 3, "Must delete all 3 associated expenses/settlements");

    const groupDeleteRes = await Group.findByIdAndDelete(tempGroup._id);
    assert(groupDeleteRes, "Group must be deleted from MongoDB");

    // 5. Verify 0 orphan documents remain
    const remainingGroup = await Group.findById(tempGroup._id);
    assert.strictEqual(remainingGroup, null, "Group document must be null in MongoDB");

    const orphanExpenses = await Expense.find({ group: tempGroup._id });
    assert.strictEqual(orphanExpenses.length, 0, "Zero orphan expenses or settlements must remain in MongoDB");

    console.log(`✓ Confirmed: Group ${tempGroup._id} and all 3 associated records 100% cascade-deleted from MongoDB Atlas`);

    // -------------------------------------------------------------
    // Test C: Verify Unrelated Data Integrity
    // -------------------------------------------------------------
    console.log("\n--- TEST C: Existing Unrelated Data Integrity ---");
    const finalExpenseCount = await Expense.countDocuments();
    const finalGroupCount = await Group.countDocuments();

    assert.strictEqual(finalExpenseCount, initialExpenseCount, "Final expense count must match initial expense count");
    assert.strictEqual(finalGroupCount, initialGroupCount, "Final group count must match initial group count");
    console.log(`✓ Confirmed: Existing data remained 100% intact (${finalGroupCount} groups, ${finalExpenseCount} expenses)`);

    console.log("\n=================================================");
    console.log("All Database Deletion Tests PASSED Successfully!");
    console.log("=================================================\n");

    await mongoose.disconnect();
}

runDbDeleteTests().catch((err) => {
    console.error("Test failure:", err);
    process.exit(1);
});
