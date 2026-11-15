require("dotenv").config();
const dns = require("dns");
try { dns.setServers(["8.8.8.8", "1.1.1.1"]); } catch (e) {}
const mongoose = require("mongoose");
const Expense = require("../models/Expense");
const Group = require("../models/Group");
const User = require("../models/User");

async function inspect() {
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI || "mongodb://localhost:27017/billsplit";
    console.log("Connecting to:", mongoUri);
    await mongoose.connect(mongoUri);

    console.log("--- USERS ---");
    const users = await User.find({});
    users.forEach(u => console.log(`User: ${u.name} | id: ${u._id} | email: ${u.email}`));

    console.log("\n--- GROUPS ---");
    const groups = await Group.find({});
    groups.forEach(g => console.log(`Group: ${g.name} | id: ${g._id} | members: ${g.members.length}`));

    console.log("\n--- EXPENSES & SETTLEMENTS ---");
    const expenses = await Expense.find({}).sort({ createdAt: 1 });
    expenses.forEach(e => {
        console.log(`\nExpense: "${e.description}" | ID: ${e._id} | Amount: ₹${e.amount} | Cat: ${e.category} | isSettlement: ${e.isSettlement} | relatedExpenseId: ${e.relatedExpenseId}`);
        console.log(`  Payers:`, JSON.stringify(e.payers));
        console.log(`  Splits:`, JSON.stringify(e.splits));
        console.log(`  Settlements Array:`, JSON.stringify(e.settlements));
    });

    await mongoose.disconnect();
}

inspect().catch(err => {
    console.error(err);
    process.exit(1);
});
