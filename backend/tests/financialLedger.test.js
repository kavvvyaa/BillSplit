/**
 * Comprehensive Automated Regression Test Suite for BillSplit Financial Ledger.
 * Tests all core ledger calculation rules, balances, settlements, "who owes whom",
 * and zero-sum invariants.
 */

const assert = require("assert");
const {
    calculateGroupLedger,
    calculateWhoOwesWhom,
    calculateExpenseSettlementStatus,
    validateSettlementPayment,
    isSettlementDoc
} = require("../utils/ledgerCalculator");
const { calculateEqualSplit, calculateExactSplit } = require("../utils/splitCalculator");

// Helper to check zero-sum balance invariant within ₹0.01 tolerance
function assertZeroSum(balances, testName) {
    const sum = balances.reduce((acc, b) => acc + Number(b.balance || 0), 0);
    assert(
        Math.abs(sum) <= 0.01,
        `[${testName}] Zero-sum invariant violated! Sum of balances is ${sum.toFixed(4)}, expected 0.`
    );
}

function runTests() {
    console.log("=================================================");
    console.log("Running BillSplit Financial Ledger Regression Suite");
    console.log("=================================================\n");

    let passedCount = 0;

    const members = [
        { _id: "userA", name: "Rahul", email: "rahul@test.com" },
        { _id: "userTest", name: "Test", email: "test@test.com" },
        { _id: "userB", name: "Bob", email: "bob@test.com" }
    ];

    // -------------------------------------------------------------
    // Test 1: Equal Split (Single Payer)
    // -------------------------------------------------------------
    {
        const testName = "Test 1: Equal split (₹300 paid by Rahul, split equally among Rahul, Test, Bob)";
        const splits = calculateEqualSplit(300, ["userA", "userTest", "userB"]);
        const expenses = [
            {
                _id: "exp1",
                description: "Lunch",
                amount: 300,
                category: "Food",
                payers: [{ user: "userA", amount: 300 }],
                splits: splits,
                isSettlement: false
            }
        ];

        const ledger = calculateGroupLedger(members, expenses);
        assertZeroSum(ledger.balances, testName);

        const balRahul = ledger.balances.find((b) => b.userId === "userA").balance;
        const balTest = ledger.balances.find((b) => b.userId === "userTest").balance;
        const balBob = ledger.balances.find((b) => b.userId === "userB").balance;

        assert.strictEqual(balRahul, 200, "Rahul should have +₹200");
        assert.strictEqual(balTest, -100, "Test should have -₹100");
        assert.strictEqual(balBob, -100, "Bob should have -₹100");
        assert.strictEqual(ledger.totalExpenses, 300, "Total expenses should be ₹300");

        console.log(`✓ ${testName}`);
        passedCount++;
    }

    // -------------------------------------------------------------
    // Test 2: Multiple Payers
    // -------------------------------------------------------------
    {
        const testName = "Test 2: Multiple Payers (₹300: Rahul pays ₹240, Test pays ₹60, split equally)";
        const splits = calculateEqualSplit(300, ["userA", "userTest", "userB"]);
        const expenses = [
            {
                _id: "exp2",
                description: "Lunch",
                amount: 300,
                category: "Food",
                payers: [
                    { user: "userA", amount: 240 },
                    { user: "userTest", amount: 60 }
                ],
                splits: splits,
                isSettlement: false
            }
        ];

        const ledger = calculateGroupLedger(members, expenses);
        assertZeroSum(ledger.balances, testName);

        const balRahul = ledger.balances.find((b) => b.userId === "userA").balance;
        const balTest = ledger.balances.find((b) => b.userId === "userTest").balance;
        const balBob = ledger.balances.find((b) => b.userId === "userB").balance;

        assert.strictEqual(balRahul, 140, "Rahul should have +₹140");
        assert.strictEqual(balTest, -40, "Test should have -₹40");
        assert.strictEqual(balBob, -100, "Bob should have -₹100");

        // Verify who owes whom
        assert.strictEqual(ledger.whoOwesWhom.length, 2, "Should have 2 settlement suggestions");
        const testToRahul = ledger.whoOwesWhom.find((s) => s.from === "userTest" && s.to === "userA");
        const bobToRahul = ledger.whoOwesWhom.find((s) => s.from === "userB" && s.to === "userA");

        assert(testToRahul, "Should suggest Test -> Rahul");
        assert.strictEqual(testToRahul.amount, 40, "Test should owe Rahul ₹40");
        assert(bobToRahul, "Should suggest Bob -> Rahul");
        assert.strictEqual(bobToRahul.amount, 100, "Bob should owe Rahul ₹100");

        // Per-expense status before settlement
        const perExpenseStatus = calculateExpenseSettlementStatus(expenses, "userTest");
        const lunchStatus = perExpenseStatus.find((e) => e._id === "exp2");
        assert.strictEqual(lunchStatus.isSettled, false, "Lunch should NOT be settled before payment");
        assert.strictEqual(lunchStatus.status, "owe", "Lunch status should be 'owe'");
        assert.strictEqual(lunchStatus.netForUser, -40, "Test should owe ₹40 on Lunch");

        console.log(`✓ ${testName}`);
        passedCount++;
    }

    // -------------------------------------------------------------
    // Test 3: Full Settlement (General & Linked)
    // -------------------------------------------------------------
    {
        const testName = "Test 3: Full Settlement (Test pays Rahul ₹40 via General Settlement, relatedExpenseId = null)";
        const splits = calculateEqualSplit(300, ["userA", "userTest", "userB"]);
        const transactions = [
            {
                _id: "exp2",
                description: "Lunch",
                amount: 300,
                category: "Food",
                createdAt: new Date("2026-08-26T00:00:00Z"),
                payers: [
                    { user: "userA", amount: 240 },
                    { user: "userTest", amount: 60 }
                ],
                splits: splits,
                isSettlement: false
            },
            {
                _id: "settle1",
                description: "Test paid Rahul",
                amount: 40,
                category: "Settlement",
                isSettlement: true,
                createdAt: new Date("2026-08-26T00:05:00Z"),
                relatedExpenseId: null, // General settlement without specific expense link
                payers: [{ user: "userTest", amount: 40 }],
                splits: [{ user: "userA", amount: 40 }],
                settlements: [{ from: "userTest", to: "userA", amount: 40 }]
            }
        ];

        const ledger = calculateGroupLedger(members, transactions);
        assertZeroSum(ledger.balances, testName);

        const balRahul = ledger.balances.find((b) => b.userId === "userA").balance;
        const balTest = ledger.balances.find((b) => b.userId === "userTest").balance;
        const balBob = ledger.balances.find((b) => b.userId === "userB").balance;

        assert.strictEqual(balTest, 0, "Test balance should become ₹0");
        assert.strictEqual(balRahul, 100, "Rahul balance should become +₹100");
        assert.strictEqual(balBob, -100, "Bob balance should remain -₹100");

        // Test must NOT appear in pending who-owes-whom suggestions
        const testInSuggestions = ledger.whoOwesWhom.some(
            (s) => s.from === "userTest" || s.to === "userTest"
        );
        assert.strictEqual(testInSuggestions, false, "Test must disappear from pending settlement suggestions");

        // Total group expenses MUST remain unchanged at ₹300
        assert.strictEqual(ledger.totalExpenses, 300, "Total expenses must remain ₹300 after settlement");

        // Per-expense status check: MUST BE SETTLED / ₹0
        const perExpenseStatus = calculateExpenseSettlementStatus(transactions, "userTest");
        const lunchStatus = perExpenseStatus.find((e) => e._id === "exp2");
        assert.strictEqual(lunchStatus.isSettled, true, "Lunch should be marked as settled for Test");
        assert.strictEqual(lunchStatus.status, "settled", "Status should be 'settled'");
        assert.strictEqual(lunchStatus.netForUser, 0, "netForUser should be 0");

        console.log(`✓ ${testName}`);
        passedCount++;
    }

    // -------------------------------------------------------------
    // Test 4: Partial Settlement
    // -------------------------------------------------------------
    {
        const testName = "Test 4: Partial Settlement (Test owes ₹40, pays ₹15 general payment -> owes ₹25)";
        const splits = calculateEqualSplit(300, ["userA", "userTest", "userB"]);
        const transactions = [
            {
                _id: "exp2",
                description: "Lunch",
                amount: 300,
                category: "Food",
                createdAt: new Date("2026-08-26T00:00:00Z"),
                payers: [
                    { user: "userA", amount: 240 },
                    { user: "userTest", amount: 60 }
                ],
                splits: splits,
                isSettlement: false
            },
            {
                _id: "settle_partial",
                description: "Test paid Rahul",
                amount: 15,
                category: "Settlement",
                isSettlement: true,
                createdAt: new Date("2026-08-26T00:05:00Z"),
                relatedExpenseId: null,
                payers: [{ user: "userTest", amount: 15 }],
                splits: [{ user: "userA", amount: 15 }],
                settlements: [{ from: "userTest", to: "userA", amount: 15 }]
            }
        ];

        const ledger = calculateGroupLedger(members, transactions);
        assertZeroSum(ledger.balances, testName);

        const balTest = ledger.balances.find((b) => b.userId === "userTest").balance;
        assert.strictEqual(balTest, -25, "Test balance should be -₹25");

        const testSuggestion = ledger.whoOwesWhom.find((s) => s.from === "userTest" && s.to === "userA");
        assert(testSuggestion, "Should suggest Test -> Rahul");
        assert.strictEqual(testSuggestion.amount, 25, "Remaining debt in suggestion must be ₹25");

        // Per-expense status for partial payment
        const perExpenseStatus = calculateExpenseSettlementStatus(transactions, "userTest");
        const lunchStatus = perExpenseStatus.find((e) => e._id === "exp2");
        assert.strictEqual(lunchStatus.isSettled, false, "Lunch should NOT be marked settled yet");
        assert.strictEqual(lunchStatus.status, "owe", "Status should be 'owe'");
        assert.strictEqual(lunchStatus.netForUser, -25, "netForUser should be -25");

        console.log(`✓ ${testName}`);
        passedCount++;
    }

    // -------------------------------------------------------------
    // Test 5: Expense Total Invariant
    // -------------------------------------------------------------
    {
        const testName = "Test 5: Expense total does not change after settlements";
        const transactions = [
            { _id: "e1", description: "Lunch", amount: 300, category: "Food", payers: [{ user: "userA", amount: 300 }], splits: calculateEqualSplit(300, ["userA", "userTest", "userB"]), isSettlement: false },
            { _id: "e2", description: "Dinner", amount: 900, category: "Food", payers: [{ user: "userA", amount: 900 }], splits: calculateEqualSplit(900, ["userA", "userTest", "userB"]), isSettlement: false },
            { _id: "e3", description: "Shopping", amount: 200, category: "Shopping", payers: [{ user: "userTest", amount: 200 }], splits: calculateEqualSplit(200, ["userA", "userTest", "userB"]), isSettlement: false },
            { _id: "s1", description: "Settlement payment", amount: 40, category: "Settlement", isSettlement: true, payers: [{ user: "userTest", amount: 40 }], splits: [{ user: "userA", amount: 40 }] }
        ];

        const ledger = calculateGroupLedger(members, transactions);
        assertZeroSum(ledger.balances, testName);

        assert.strictEqual(ledger.totalExpenses, 1400, "totalExpenses must be ₹1400, NOT ₹1440");
        console.log(`✓ ${testName}`);
        passedCount++;
    }

    // -------------------------------------------------------------
    // Test 6: Settlement History Isolation
    // -------------------------------------------------------------
    {
        const testName = "Test 6: Settlement history isolation (Normal expenses produce 0 settlement records)";
        const normalExpenses = [
            { _id: "e1", description: "Lunch", amount: 300, category: "Food", payers: [{ user: "userA", amount: 300 }], splits: calculateEqualSplit(300, ["userA", "userTest"]), isSettlement: false }
        ];

        const recordedSettlements = normalExpenses.filter((e) => isSettlementDoc(e));
        assert.strictEqual(recordedSettlements.length, 0, "Normal expense should produce 0 settlement history records");

        console.log(`✓ ${testName}`);
        passedCount++;
    }

    // -------------------------------------------------------------
    // Test 7: Delete Settlement Restores Balance
    // -------------------------------------------------------------
    {
        const testName = "Test 7: Delete settlement restores previous balance";
        const initialExpense = {
            _id: "exp2",
            description: "Lunch",
            amount: 300,
            payers: [{ user: "userA", amount: 240 }, { user: "userTest", amount: 60 }],
            splits: calculateEqualSplit(300, ["userA", "userTest", "userB"]),
            isSettlement: false
        };
        const settlement = {
            _id: "settle1",
            amount: 40,
            category: "Settlement",
            isSettlement: true,
            payers: [{ user: "userTest", amount: 40 }],
            splits: [{ user: "userA", amount: 40 }]
        };

        // Before settlement
        const ledgerBefore = calculateGroupLedger(members, [initialExpense]);
        const testBalBefore = ledgerBefore.balances.find((b) => b.userId === "userTest").balance;
        assert.strictEqual(testBalBefore, -40, "Initial balance should be -₹40");

        // After settlement
        const ledgerWithSettlement = calculateGroupLedger(members, [initialExpense, settlement]);
        const testBalWith = ledgerWithSettlement.balances.find((b) => b.userId === "userTest").balance;
        assert.strictEqual(testBalWith, 0, "Balance with settlement should be ₹0");

        // After deleting settlement (simulated by filtering it out)
        const ledgerAfterDelete = calculateGroupLedger(members, [initialExpense]);
        const testBalAfter = ledgerAfterDelete.balances.find((b) => b.userId === "userTest").balance;
        assert.strictEqual(testBalAfter, -40, "Balance after deleting settlement must be restored to -₹40");
        assertZeroSum(ledgerAfterDelete.balances, testName);

        console.log(`✓ ${testName}`);
        passedCount++;
    }

    // -------------------------------------------------------------
    // Test 8: Delete Expense
    // -------------------------------------------------------------
    {
        const testName = "Test 8: Delete expense removes its financial effect";
        const expense1 = { _id: "e1", description: "Lunch", amount: 300, payers: [{ user: "userA", amount: 300 }], splits: calculateEqualSplit(300, ["userA", "userTest", "userB"]), isSettlement: false };
        const expense2 = { _id: "e2", description: "Movie", amount: 150, payers: [{ user: "userB", amount: 150 }], splits: calculateEqualSplit(150, ["userA", "userTest", "userB"]), isSettlement: false };

        const ledgerBefore = calculateGroupLedger(members, [expense1, expense2]);
        assert.strictEqual(ledgerBefore.totalExpenses, 450);

        // Delete expense1
        const ledgerAfter = calculateGroupLedger(members, [expense2]);
        assert.strictEqual(ledgerAfter.totalExpenses, 150);
        assertZeroSum(ledgerAfter.balances, testName);

        const balRahul = ledgerAfter.balances.find((b) => b.userId === "userA").balance;
        const balBob = ledgerAfter.balances.find((b) => b.userId === "userB").balance;
        assert.strictEqual(balRahul, -50, "Rahul share in movie is ₹50");
        assert.strictEqual(balBob, 100, "Bob paid ₹150, share ₹50 -> +₹100");

        console.log(`✓ ${testName}`);
        passedCount++;
    }

    // -------------------------------------------------------------
    // Test 9: Edit Expense
    // -------------------------------------------------------------
    {
        const testName = "Test 9: Edit expense recalculates all shares and balances";
        const expenseEdited = {
            _id: "e1",
            description: "Lunch",
            amount: 600, // Changed from 300 to 600
            payers: [{ user: "userA", amount: 600 }],
            splits: calculateEqualSplit(600, ["userA", "userTest", "userB"]),
            isSettlement: false
        };

        const ledger = calculateGroupLedger(members, [expenseEdited]);
        assertZeroSum(ledger.balances, testName);
        assert.strictEqual(ledger.totalExpenses, 600);

        const balRahul = ledger.balances.find((b) => b.userId === "userA").balance;
        const balTest = ledger.balances.find((b) => b.userId === "userTest").balance;
        assert.strictEqual(balRahul, 400, "Rahul should have +₹400");
        assert.strictEqual(balTest, -200, "Test should have -₹200");

        console.log(`✓ ${testName}`);
        passedCount++;
    }

    // -------------------------------------------------------------
    // Test 10: Zero-Sum Invariant
    // -------------------------------------------------------------
    {
        const testName = "Test 10: Zero-Sum Invariant across unequal splits & decimals";
        // ₹100 split 3 ways: 33.33, 33.33, 33.34
        const splits = calculateEqualSplit(100, ["userA", "userTest", "userB"]);
        const sumOfSplits = splits.reduce((acc, s) => acc + s.amount, 0);
        assert.strictEqual(Number(sumOfSplits.toFixed(2)), 100, "Sum of splits must exactly equal total amount");

        const expense = {
            _id: "e_odd",
            description: "Coffee",
            amount: 100,
            payers: [{ user: "userA", amount: 100 }],
            splits: splits,
            isSettlement: false
        };

        const ledger = calculateGroupLedger(members, [expense]);
        assertZeroSum(ledger.balances, testName);

        console.log(`✓ ${testName}`);
        passedCount++;
    }

    // -------------------------------------------------------------
    // Test 11: Duplicate Names & ID-based Linking
    // -------------------------------------------------------------
    {
        const testName = "Test 11: Duplicate expense names handled correctly by ID";
        const lunch1 = { _id: "lunch_id_1", description: "Lunch", amount: 100, payers: [{ user: "userA", amount: 100 }], splits: calculateEqualSplit(100, ["userA", "userTest"]), isSettlement: false };
        const lunch2 = { _id: "lunch_id_2", description: "Lunch", amount: 200, payers: [{ user: "userA", amount: 200 }], splits: calculateEqualSplit(200, ["userA", "userTest"]), isSettlement: false };
        const lunch3 = { _id: "lunch_id_3", description: "Lunch", amount: 300, payers: [{ user: "userA", amount: 300 }], splits: calculateEqualSplit(300, ["userA", "userTest"]), isSettlement: false };

        // Settle specifically against lunch2 (₹100 share owed)
        const settlementForLunch2 = {
            _id: "settle_l2",
            description: "Settlement for Lunch",
            amount: 100,
            category: "Settlement",
            isSettlement: true,
            relatedExpenseId: "lunch_id_2",
            payers: [{ user: "userTest", amount: 100 }],
            splits: [{ user: "userA", amount: 100 }]
        };

        const all = [lunch1, lunch2, lunch3, settlementForLunch2];
        const statusForTest = calculateExpenseSettlementStatus(all, "userTest");

        const l1 = statusForTest.find((e) => e._id === "lunch_id_1");
        const l2 = statusForTest.find((e) => e._id === "lunch_id_2");
        const l3 = statusForTest.find((e) => e._id === "lunch_id_3");

        assert.strictEqual(l1.isSettled, false, "Lunch 1 should still be outstanding (₹50)");
        assert.strictEqual(l2.isSettled, true, "Lunch 2 must be specifically settled");
        assert.strictEqual(l3.isSettled, false, "Lunch 3 should still be outstanding (₹150)");

        console.log(`✓ ${testName}`);
        passedCount++;
    }

    // -------------------------------------------------------------
    // Test 12: Backend Settlement Validation
    // -------------------------------------------------------------
    {
        const testName = "Test 12: Settlement validation rejects invalid payments";
        const expense = {
            _id: "exp_val",
            description: "Dinner",
            amount: 300,
            payers: [{ user: "userA", amount: 300 }],
            splits: calculateEqualSplit(300, ["userA", "userTest", "userB"]),
            isSettlement: false
        };

        // Test owes Rahul ₹100
        // Valid settlement: ₹100
        const validRes = validateSettlementPayment({
            groupMembers: members,
            allGroupTransactions: [expense],
            fromUserId: "userTest",
            toUserId: "userA",
            amount: 100
        });
        assert.strictEqual(validRes.isValid, true, "₹100 payment should be valid");

        // Partial settlement: ₹40
        const partialRes = validateSettlementPayment({
            groupMembers: members,
            allGroupTransactions: [expense],
            fromUserId: "userTest",
            toUserId: "userA",
            amount: 40
        });
        assert.strictEqual(partialRes.isValid, true, "₹40 partial payment should be valid");

        // Overpayment rejection: ₹150 (Test only owes ₹100)
        const overpayRes = validateSettlementPayment({
            groupMembers: members,
            allGroupTransactions: [expense],
            fromUserId: "userTest",
            toUserId: "userA",
            amount: 150
        });
        assert.strictEqual(overpayRes.isValid, false, "Overpayment of ₹150 must be rejected");

        // Self-payment rejection
        const selfRes = validateSettlementPayment({
            groupMembers: members,
            allGroupTransactions: [expense],
            fromUserId: "userTest",
            toUserId: "userTest",
            amount: 50
        });
        assert.strictEqual(selfRes.isValid, false, "Self payment must be rejected");

        // Non-member rejection
        const nonMemberRes = validateSettlementPayment({
            groupMembers: members,
            allGroupTransactions: [expense],
            fromUserId: "strangerUser",
            toUserId: "userA",
            amount: 50
        });
        assert.strictEqual(nonMemberRes.isValid, false, "Non-member payment must be rejected");

        // Zero / negative amount rejection
        const zeroRes = validateSettlementPayment({
            groupMembers: members,
            allGroupTransactions: [expense],
            fromUserId: "userTest",
            toUserId: "userA",
            amount: 0
        });
        assert.strictEqual(zeroRes.isValid, false, "Zero amount must be rejected");

        console.log(`✓ ${testName}`);
        passedCount++;
    }

    // -------------------------------------------------------------
    // Test 13: Exact Screenshot Scenario (Multiple expenses + general settlements = 100% consistent)
    // -------------------------------------------------------------
    {
        const testName = "Test 13: Full Multi-Expense Group Settlement Equilibrium (Screenshot Scenario)";
        const manaliMembers = [
            { _id: "u_test", name: "test" },
            { _id: "u_kavya", name: "Kavya" },
            { _id: "u_jagruti", name: "Jagruti" },
            { _id: "u_pihu", name: "Pihu" },
            { _id: "u_milli", name: "Milli" },
            { _id: "u_arpita", name: "Arpita" }
        ];

        const expDinner = {
            _id: "exp_dinner",
            description: "dinner",
            amount: 2000,
            category: "Food & Dining",
            createdAt: new Date("2026-08-25T23:25:00Z"),
            payers: [{ user: "u_test", amount: 2000 }],
            splits: calculateEqualSplit(2000, manaliMembers.map((m) => m._id)),
            isSettlement: false
        };

        const expShopping = {
            _id: "exp_shopping",
            description: "shopping",
            amount: 900,
            category: "Shopping",
            createdAt: new Date("2026-08-26T00:05:00Z"),
            payers: [{ user: "u_test", amount: 900 }],
            splits: calculateEqualSplit(900, manaliMembers.map((m) => m._id)),
            isSettlement: false
        };

        const expLunch = {
            _id: "exp_lunch",
            description: "lunch",
            amount: 300,
            category: "Food & Dining",
            createdAt: new Date("2026-08-26T00:29:00Z"),
            payers: [
                { user: "u_kavya", amount: 240 },
                { user: "u_test", amount: 60 }
            ],
            splits: calculateEqualSplit(300, ["u_test", "u_kavya", "u_jagruti"]),
            isSettlement: false
        };

        // Initially before settlements
        const ledgerInitial = calculateGroupLedger(manaliMembers, [expDinner, expShopping, expLunch]);
        const statusBefore = calculateExpenseSettlementStatus([expDinner, expShopping, expLunch], "u_test");

        const lunchBefore = statusBefore.find((e) => e._id === "exp_lunch");
        assert.strictEqual(lunchBefore.isSettled, false, "Lunch should initially owe ₹40");
        assert.strictEqual(lunchBefore.netForUser, -40, "Test initially owes ₹40 on Lunch");

        // Now record general settlements to clear all debts between members
        // Kavya pays test, Jagruti pays test, Pihu pays test, Milli pays test, Arpita pays test, and test pays Kavya ₹40
        const settlements = [
            { _id: "s1", amount: 40, category: "Settlement", isSettlement: true, payers: [{ user: "u_test", amount: 40 }], splits: [{ user: "u_kavya", amount: 40 }] },
            { _id: "s2", amount: 383.33, category: "Settlement", isSettlement: true, payers: [{ user: "u_kavya", amount: 383.33 }], splits: [{ user: "u_test", amount: 383.33 }] },
            { _id: "s3", amount: 583.33, category: "Settlement", isSettlement: true, payers: [{ user: "u_jagruti", amount: 583.33 }], splits: [{ user: "u_test", amount: 583.33 }] },
            { _id: "s4", amount: 483.33, category: "Settlement", isSettlement: true, payers: [{ user: "u_pihu", amount: 483.33 }], splits: [{ user: "u_test", amount: 483.33 }] },
            { _id: "s5", amount: 483.33, category: "Settlement", isSettlement: true, payers: [{ user: "u_milli", amount: 483.33 }], splits: [{ user: "u_test", amount: 483.33 }] },
            { _id: "s6", amount: 483.35, category: "Settlement", isSettlement: true, payers: [{ user: "u_arpita", amount: 483.35 }], splits: [{ user: "u_test", amount: 483.35 }] }
        ];

        const allTransactions = [expDinner, expShopping, expLunch, ...settlements];
        const ledgerFinal = calculateGroupLedger(manaliMembers, allTransactions);
        assertZeroSum(ledgerFinal.balances, testName);

        const testBal = ledgerFinal.balances.find((b) => b.userId === "u_test").balance;
        assert(Math.abs(testBal) <= 0.01, `Test balance must be ₹0.00, got ${testBal}`);
        assert.strictEqual(ledgerFinal.whoOwesWhom.length, 0, "Who owes whom must be empty when all dues are cleared");

        // Per-expense status check after settlements
        const statusAfter = calculateExpenseSettlementStatus(allTransactions, "u_test");
        const lunchAfter = statusAfter.find((e) => e._id === "exp_lunch");

        assert.strictEqual(lunchAfter.isSettled, true, "Lunch MUST be settled after ₹40 payment");
        assert.strictEqual(lunchAfter.status, "settled", "Lunch status MUST be 'settled'");
        assert.strictEqual(lunchAfter.netForUser, 0, "Lunch netForUser MUST be 0");

        console.log(`✓ ${testName}`);
        passedCount++;
    }

    // -------------------------------------------------------------
    // Test 14: Movie Night Scenario (Jagruti owes ₹250, pays Arpita ₹150 -> owes ₹100, NOT ₹175)
    // -------------------------------------------------------------
    {
        const testName = "Test 14: Movie Night partial settlement across multiple creditors (Jagruti owes ₹250, settles ₹150 with Arpita -> owes exactly ₹100)";
        const movieMembers = [
            { _id: "u_jagruti", name: "Jagruti" },
            { _id: "u_arpita", name: "Arpita" },
            { _id: "u_pihu", name: "Pihu" },
            { _id: "u_test", name: "test" },
            { _id: "u_milli", name: "Milli" },
            { _id: "u_kavya", name: "Kavya" }
        ];

        // Ticket ₹1500: Pihu paid ₹1500 (or Pihu paid ₹850 + Arpita paid ₹650), each of 6 members has share ₹250
        // Jagruti share is ₹250.
        // Net in group: Arpita gets +150, Pihu gets +100, Jagruti owes -250.
        const expTicket = {
            _id: "exp_ticket",
            description: "Ticket",
            amount: 1500,
            category: "Food & Dining",
            createdAt: new Date("2026-08-26T16:33:00Z"),
            payers: [
                { user: "u_arpita", amount: 400 },
                { user: "u_pihu", amount: 350 },
                { user: "u_test", amount: 250 },
                { user: "u_milli", amount: 250 },
                { user: "u_kavya", amount: 250 }
            ],
            splits: calculateEqualSplit(1500, movieMembers.map(m => m._id)),
            isSettlement: false
        };

        // Before settlement
        const ledgerInitial = calculateGroupLedger(movieMembers, [expTicket]);
        assertZeroSum(ledgerInitial.balances, testName);

        const balJagrutiInitial = ledgerInitial.balances.find(b => b.userId === "u_jagruti").balance;
        assert.strictEqual(balJagrutiInitial, -250, "Jagruti should initially owe -₹250");

        const statusInitial = calculateExpenseSettlementStatus([expTicket], "u_jagruti", ledgerInitial);
        const ticketInitial = statusInitial.find(e => e._id === "exp_ticket");
        assert.strictEqual(ticketInitial.netForUser, -250, "Ticket initial netForUser must be -₹250");
        assert.strictEqual(ticketInitial.status, "owe");

        // Now Jagruti settles ₹150 with Arpita
        const settleArpita = {
            _id: "s_arpita",
            description: "Jagruti paid Arpita",
            amount: 150,
            category: "Settlement",
            isSettlement: true,
            createdAt: new Date("2026-08-26T16:38:00Z"),
            relatedExpenseId: null,
            payers: [{ user: "u_jagruti", amount: 150 }],
            splits: [{ user: "u_arpita", amount: 150 }],
            settlements: [{ from: "u_jagruti", to: "u_arpita", amount: 150 }]
        };

        const allTransactions = [expTicket, settleArpita];
        const ledgerAfter = calculateGroupLedger(movieMembers, allTransactions);
        assertZeroSum(ledgerAfter.balances, testName);

        const balJagrutiAfter = ledgerAfter.balances.find(b => b.userId === "u_jagruti").balance;
        assert.strictEqual(balJagrutiAfter, -100, "Jagruti group balance after paying ₹150 must be -₹100");

        // Settlements suggestions should now only have Jagruti -> Pihu: ₹100
        assert.strictEqual(ledgerAfter.whoOwesWhom.length, 1);
        assert.strictEqual(ledgerAfter.whoOwesWhom[0].from, "u_jagruti");
        assert.strictEqual(ledgerAfter.whoOwesWhom[0].to, "u_pihu");
        assert.strictEqual(ledgerAfter.whoOwesWhom[0].amount, 100);

        // Per-expense status check on Ticket: MUST BE EXACTLY -₹100 (NOT -₹175)
        const statusAfter = calculateExpenseSettlementStatus(allTransactions, "u_jagruti", ledgerAfter);
        const ticketAfter = statusAfter.find(e => e._id === "exp_ticket");

        assert.strictEqual(ticketAfter.isSettled, false, "Ticket should not be settled yet");
        assert.strictEqual(ticketAfter.status, "owe", "Ticket status should be 'owe'");
        assert.strictEqual(ticketAfter.netForUser, -100, "Ticket netForUser MUST BE -₹100.00 (NOT -₹175.00)");

        console.log(`✓ ${testName}`);
        passedCount++;
    }

    // -------------------------------------------------------------
    // Test 15: Analytics Financial Logic & Invariants
    // (Lunch ₹300, Test paid ₹60, share ₹100 -> You owe ₹40 -> Settle ₹40 -> You owe ₹0)
    // -------------------------------------------------------------
    {
        const testName = "Test 15: Analytics Metrics (Total Group Expenses, Paid by You, Your Transactions, You Owe) & Settlement Invariants";
        const members = [
            { _id: "u_rahul", name: "Rahul" },
            { _id: "u_test", name: "Test" },
            { _id: "u_bob", name: "Bob" }
        ];

        const lunchExpense = {
            _id: "exp_lunch_analytics",
            description: "Lunch",
            amount: 300,
            category: "Food & Dining",
            createdAt: new Date("2026-08-26T12:00:00Z"),
            payers: [
                { user: "u_rahul", amount: 240 },
                { user: "u_test", amount: 60 }
            ],
            splits: calculateEqualSplit(300, ["u_rahul", "u_test", "u_bob"]),
            isSettlement: false
        };

        // Before settlement metrics
        const transactionsBefore = [lunchExpense];
        const normalExpensesBefore = transactionsBefore.filter(e => !isSettlementDoc(e));

        const totalGroupExpensesBefore = normalExpensesBefore.reduce((sum, e) => sum + e.amount, 0);
        const paidByTestBefore = normalExpensesBefore.reduce((sum, e) => {
            const p = e.payers?.find(payer => payer.user === "u_test");
            return sum + (p ? Number(p.amount || 0) : 0);
        }, 0);
        const testInvolvedBefore = normalExpensesBefore.filter(e => {
            const isP = e.payers?.some(p => p.user === "u_test" && p.amount > 0);
            const isS = e.splits?.some(s => s.user === "u_test" && s.amount > 0);
            return isP || isS;
        }).length;

        const ledgerBefore = calculateGroupLedger(members, transactionsBefore);
        const testBalBefore = ledgerBefore.balances.find(b => b.userId === "u_test").balance;
        const youOweBefore = testBalBefore < 0 ? Math.abs(testBalBefore) : 0;

        assert.strictEqual(totalGroupExpensesBefore, 300, "Total Group Expenses must be ₹300");
        assert.strictEqual(paidByTestBefore, 60, "Paid by You must be ₹60");
        assert.strictEqual(testInvolvedBefore, 1, "Your Transactions must be 1");
        assert.strictEqual(youOweBefore, 40, "You Owe before settlement must be ₹40");

        // Now record ₹40 settlement: Test pays Rahul ₹40
        const settlementDoc = {
            _id: "settle_rahul_analytics",
            description: "Test paid Rahul",
            amount: 40,
            category: "Settlement",
            isSettlement: true,
            createdAt: new Date("2026-08-26T12:30:00Z"),
            relatedExpenseId: null,
            payers: [{ user: "u_test", amount: 40 }],
            splits: [{ user: "u_rahul", amount: 40 }],
            settlements: [{ from: "u_test", to: "u_rahul", amount: 40 }]
        };

        const transactionsAfter = [lunchExpense, settlementDoc];
        const normalExpensesAfter = transactionsAfter.filter(e => !isSettlementDoc(e));

        const totalGroupExpensesAfter = normalExpensesAfter.reduce((sum, e) => sum + e.amount, 0);
        const paidByTestAfter = normalExpensesAfter.reduce((sum, e) => {
            const p = e.payers?.find(payer => payer.user === "u_test");
            return sum + (p ? Number(p.amount || 0) : 0);
        }, 0);
        const testInvolvedAfter = normalExpensesAfter.filter(e => {
            const isP = e.payers?.some(p => p.user === "u_test" && p.amount > 0);
            const isS = e.splits?.some(s => s.user === "u_test" && s.amount > 0);
            return isP || isS;
        }).length;

        const ledgerAfter = calculateGroupLedger(members, transactionsAfter);
        const testBalAfter = ledgerAfter.balances.find(b => b.userId === "u_test").balance;
        const youOweAfter = testBalAfter < 0 ? Math.abs(testBalAfter) : 0;

        // INVARIANTS: Settlements MUST NOT change Total Group Expenses, Paid by You, or Your Transactions
        assert.strictEqual(totalGroupExpensesAfter, 300, "Total Group Expenses must remain ₹300 after settlement");
        assert.strictEqual(paidByTestAfter, 60, "Paid by You must remain ₹60 after settlement (settlement is not an expense)");
        assert.strictEqual(testInvolvedAfter, 1, "Your Transactions must remain 1 after settlement");
        assert.strictEqual(youOweAfter, 0, "You Owe must become ₹0 after settlement");

        console.log(`✓ ${testName}`);
        passedCount++;
    }

    console.log("\n=================================================");
    console.log(`All ${passedCount} Regression Tests PASSED Successfully!`);
    console.log("=================================================\n");
}

runTests();
