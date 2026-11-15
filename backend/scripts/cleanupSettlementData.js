/**
 * Migration & Cleanup Script for BillSplit Database
 *
 * 1. Removes stale calculated `settlements` arrays stored inside normal regular expenses.
 * 2. Marks actual settlements with `isSettlement: true`.
 * 3. Removes description-based settlement dependencies.
 */

require("dotenv").config();
const mongoose = require("mongoose");
const Expense = require("../models/Expense");

async function migrateData() {
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI || "mongodb://localhost:27017/billsplit";
    console.log("Connecting to MongoDB for migration:", mongoUri);

    try {
        await mongoose.connect(mongoUri);
        console.log("Connected to MongoDB.");

        // 1. Mark existing Category='Settlement' documents with isSettlement=true
        const settlementUpdateRes = await Expense.updateMany(
            { category: "Settlement" },
            { $set: { isSettlement: true } }
        );
        console.log(`Updated ${settlementUpdateRes.modifiedCount} settlements with isSettlement=true.`);

        // 2. Clear stale calculated settlement suggestions from normal regular expenses
        const regularExpensesCleanRes = await Expense.updateMany(
            { category: { $ne: "Settlement" }, isSettlement: { $ne: true } },
            { $set: { settlements: [] } }
        );
        console.log(`Cleared stale settlement suggestions from ${regularExpensesCleanRes.modifiedCount} regular expenses.`);

        console.log("Migration completed successfully.");
    } catch (err) {
        console.error("Migration error:", err);
    } finally {
        await mongoose.disconnect();
        console.log("Disconnected from MongoDB.");
    }
}

if (require.main === module) {
    migrateData();
}

module.exports = migrateData;
