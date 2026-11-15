/**
 * Canonical Financial Ledger Calculator for BillSplit.
 * One single source of truth for all balances, spending totals,
 * dynamic settlement suggestions ("who owes whom"), and settlement-aware expense statuses.
 */

/**
 * Checks if an expense record is a settlement payment rather than a regular expense.
 * Strictly uses structured fields (category / isSettlement) - NEVER description text.
 */
const isSettlementDoc = (doc) => {
    if (!doc) return false;
    return doc.isSettlement === true || doc.category === "Settlement";
};

/**
 * Calculates canonical group ledger data:
 * 1. total normal expenses (settlements strictly excluded from total group spending)
 * 2. each member's total paid on regular expenses
 * 3. each member's total share of regular expenses
 * 4. each member's recorded settlement payments made and received
 * 5. each member's net balance: (paid - share) + settlementsPaid - settlementsReceived
 * 6. dynamic, live "who owes whom" simplified debt suggestions
 * 7. hard zero-sum invariant check
 */
const calculateGroupLedger = (members = [], allGroupTransactions = []) => {
    const regularExpenses = [];
    const recordedSettlements = [];

    for (const item of allGroupTransactions) {
        const doc = item && item.toObject ? item.toObject() : item;
        if (isSettlementDoc(doc)) {
            recordedSettlements.push(doc);
        } else {
            regularExpenses.push(doc);
        }
    }

    // 1. Total normal expenses (Settlement payments NEVER increase total group expenses)
    const totalExpenses = regularExpenses.reduce(
        (sum, exp) => sum + Number(exp.amount || 0),
        0
    );

    // 2. Build member map
    const memberMap = {};

    const getOrInitMember = (userId, userObj = null) => {
        const idStr = (userId?._id || userId?.id || userId)?.toString();
        if (!idStr) return null;

        if (!memberMap[idStr]) {
            let name = "Member";
            let email = "";

            if (userObj && typeof userObj === "object") {
                name = userObj.name || name;
                email = userObj.email || email;
            }

            memberMap[idStr] = {
                userId: idStr,
                userName: name,
                userEmail: email,
                totalPaid: 0,
                totalShare: 0,
                settlementsPaid: 0,
                settlementsReceived: 0,
                netBalance: 0
            };
        } else if (userObj && typeof userObj === "object") {
            if (userObj.name && memberMap[idStr].userName === "Member") {
                memberMap[idStr].userName = userObj.name;
            }
            if (userObj.email && !memberMap[idStr].userEmail) {
                memberMap[idStr].userEmail = userObj.email;
            }
        }

        return memberMap[idStr];
    };

    // Initialize all provided group members
    for (const m of members) {
        getOrInitMember(m._id || m.id || m, m);
    }

    // 3. Process regular expenses
    for (const exp of regularExpenses) {
        for (const payer of exp.payers || []) {
            const u = payer.user;
            const pId = (u?._id || u?.id || u)?.toString();
            const amt = Number(payer.amount || 0);
            if (pId && amt > 0) {
                const mem = getOrInitMember(pId, u);
                if (mem) mem.totalPaid += amt;
            }
        }

        for (const split of exp.splits || []) {
            const u = split.user;
            const sId = (u?._id || u?.id || u)?.toString();
            const amt = Number(split.amount || 0);
            if (sId && amt > 0) {
                const mem = getOrInitMember(sId, u);
                if (mem) mem.totalShare += amt;
            }
        }
    }

    // 4. Process recorded settlements
    for (const st of recordedSettlements) {
        let fromId = null;
        let toId = null;
        let fromUserObj = null;
        let toUserObj = null;
        let amt = Number(st.amount || 0);

        if (st.settlements && st.settlements.length > 0) {
            const s = st.settlements[0];
            fromId = (s.from?._id || s.from?.id || s.from)?.toString();
            toId = (s.to?._id || s.to?.id || s.to)?.toString();
            fromUserObj = s.from;
            toUserObj = s.to;
            amt = Number(s.amount || amt);
        } else if (st.payers && st.payers.length > 0 && st.splits && st.splits.length > 0) {
            fromId = (st.payers[0].user?._id || st.payers[0].user?.id || st.payers[0].user)?.toString();
            toId = (st.splits[0].user?._id || st.splits[0].user?.id || st.splits[0].user)?.toString();
            fromUserObj = st.payers[0].user;
            toUserObj = st.splits[0].user;
        }

        if (fromId && toId && fromId !== toId && amt > 0) {
            const fromMem = getOrInitMember(fromId, fromUserObj);
            const toMem = getOrInitMember(toId, toUserObj);
            if (fromMem) fromMem.settlementsPaid += amt;
            if (toMem) toMem.settlementsReceived += amt;
        }
    }

    // 5. Calculate net balance for each member
    // net balance = (totalPaid - totalShare) + settlementsPaid - settlementsReceived
    // Positive: person is owed money
    // Negative: person owes money
    // Zero: settled
    const balances = Object.values(memberMap).map((m) => {
        const net = (m.totalPaid - m.totalShare) + m.settlementsPaid - m.settlementsReceived;
        const roundedNet = Number(net.toFixed(2));
        return {
            userId: m.userId,
            userName: m.userName,
            userEmail: m.userEmail,
            totalPaid: Number(m.totalPaid.toFixed(2)),
            totalShare: Number(m.totalShare.toFixed(2)),
            settlementsPaid: Number(m.settlementsPaid.toFixed(2)),
            settlementsReceived: Number(m.settlementsReceived.toFixed(2)),
            balance: Math.abs(roundedNet) < 0.005 ? 0 : roundedNet
        };
    });

    // 6. Zero-Sum Invariant Validation
    const balanceSum = balances.reduce((acc, b) => acc + b.balance, 0);
    if (Math.abs(balanceSum) > 0.01) {
        console.error(
            `[ZERO-SUM INVARIANT VIOLATION] Sum of member balances is ${balanceSum}, expected 0.`,
            balances
        );
    }

    // 7. Dynamic "Who Owes Whom" simplified debt suggestions linked to real expense IDs
    const whoOwesWhom = calculateWhoOwesWhom(balances, regularExpenses);

    return {
        totalExpenses: Number(totalExpenses.toFixed(2)),
        balances,
        whoOwesWhom,
        recordedSettlements
    };
};

/**
 * Calculates optimal debt settlement suggestions from current member balances.
 * Debtor pays Creditor until all non-zero balances are resolved.
 * Links debts directly to underlying regular expenses via IDs.
 */
const calculateWhoOwesWhom = (balances, regularExpenses = []) => {
    const creditors = [];
    const debtors = [];

    for (const b of balances) {
        const bal = Number(b.balance || 0);
        const userId = (b.userId?._id || b.userId || b.user?._id || b.user)?.toString();
        const userName = b.userName || b.name || b.user?.name || "Member";
        const userEmail = b.userEmail || b.email || b.user?.email || "";

        if (bal > 0.009) {
            creditors.push({
                userId,
                userName,
                userEmail,
                amount: bal
            });
        } else if (bal < -0.009) {
            debtors.push({
                userId,
                userName,
                userEmail,
                amount: Math.abs(bal)
            });
        }
    }

    // Sort descending by amount for efficient matching
    creditors.sort((a, b) => b.amount - a.amount);
    debtors.sort((a, b) => b.amount - a.amount);

    const settlements = [];
    let cIdx = 0;
    let dIdx = 0;

    while (cIdx < creditors.length && dIdx < debtors.length) {
        const creditor = creditors[cIdx];
        const debtor = debtors[dIdx];

        if (creditor.userId === debtor.userId) {
            cIdx++;
            continue;
        }

        const amount = Math.min(creditor.amount, debtor.amount);

        if (amount > 0.009) {
            // Find regular expenses where debtor was a split participant and creditor was an upfront payer
            const contributing = [];
            for (const exp of regularExpenses) {
                const debtorSplit = exp.splits?.find(
                    (s) => (s.user?._id || s.user?.id || s.user)?.toString() === debtor.userId && Number(s.amount || 0) > 0
                );
                const creditorPayer = exp.payers?.find(
                    (p) => (p.user?._id || p.user?.id || p.user)?.toString() === creditor.userId && Number(p.amount || 0) > 0
                );

                if (debtorSplit && creditorPayer) {
                    contributing.push({
                        expenseId: (exp._id || exp.id)?.toString(),
                        description: exp.description || "Expense",
                        amount: Number(debtorSplit.amount || 0),
                        date: exp.createdAt
                    });
                }
            }

            let forText = "Group expenses";
            let relatedExpenseId = null;
            let relatedExpenseIds = [];

            if (contributing.length === 1) {
                forText = contributing[0].description;
                relatedExpenseId = contributing[0].expenseId;
                relatedExpenseIds = [contributing[0].expenseId];
            } else if (contributing.length > 1) {
                forText = `${contributing.length} expenses`;
                relatedExpenseIds = contributing.map((c) => c.expenseId);
            }

            settlements.push({
                from: debtor.userId,
                fromName: debtor.userName,
                fromEmail: debtor.userEmail,
                to: creditor.userId,
                toName: creditor.userName,
                toEmail: creditor.userEmail,
                amount: Number(amount.toFixed(2)),
                forText,
                relatedExpenseId,
                relatedExpenseIds,
                contributingExpenses: contributing
            });
        }

        creditor.amount = Number((creditor.amount - amount).toFixed(2));
        debtor.amount = Number((debtor.amount - amount).toFixed(2));

        if (creditor.amount <= 0.009) {
            cIdx++;
        }
        if (debtor.amount <= 0.009) {
            dIdx++;
        }
    }

    return settlements;
};

/**
 * Calculates per-expense settlement status for regular expenses in a group.
 * Takes into account explicitly linked settlements via `relatedExpenseId`
 * and net member debts.
 */
const calculateExpenseSettlementStatus = (allGroupExpenses = [], currentUserId, groupLedger = null) => {
    if (!allGroupExpenses || allGroupExpenses.length === 0) return [];

    const currentId = currentUserId ? currentUserId.toString() : "";
    const regularExpenses = [];
    const settlementPayments = [];

    // Sort chronologically (oldest first for processing)
    const sorted = [...allGroupExpenses].sort(
        (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
    );

    for (const item of sorted) {
        const doc = item && item.toObject ? item.toObject() : item;
        if (isSettlementDoc(doc)) {
            settlementPayments.push(doc);
        } else {
            regularExpenses.push(doc);
        }
    }

    // 1. Separate settlements into Linked and General
    const linkedSettlementsByExpenseId = {};
    const generalSettlementPool = {}; // key: `${fromId}_${toId}` -> available amount

    for (const st of settlementPayments) {
        const fromId = (
            st.settlements?.[0]?.from?._id ||
            st.settlements?.[0]?.from ||
            st.payers?.[0]?.user?._id ||
            st.payers?.[0]?.user ||
            st.from?._id ||
            st.from
        )?.toString();

        const toId = (
            st.settlements?.[0]?.to?._id ||
            st.settlements?.[0]?.to ||
            st.splits?.[0]?.user?._id ||
            st.splits?.[0]?.user ||
            st.to?._id ||
            st.to
        )?.toString();

        const amt = Number(st.settlements?.[0]?.amount || st.amount || 0);

        if (!fromId || !toId || fromId === toId || amt <= 0) continue;

        const relId = (st.relatedExpenseId?._id || st.relatedExpenseId)?.toString();
        if (relId) {
            if (!linkedSettlementsByExpenseId[relId]) {
                linkedSettlementsByExpenseId[relId] = [];
            }
            linkedSettlementsByExpenseId[relId].push({ fromId, toId, amount: amt });
        } else {
            const poolKey = `${fromId}_${toId}`;
            generalSettlementPool[poolKey] = Number(((generalSettlementPool[poolKey] || 0) + amt).toFixed(2));
        }
    }

    // Total unlinked (general) settlements paid and received by current user in this group
    let availableGeneralPaidByUser = 0;
    let availableGeneralReceivedByUser = 0;

    for (const st of settlementPayments) {
        const fromId = (
            st.settlements?.[0]?.from?._id ||
            st.settlements?.[0]?.from ||
            st.payers?.[0]?.user?._id ||
            st.payers?.[0]?.user ||
            st.from?._id ||
            st.from
        )?.toString();

        const toId = (
            st.settlements?.[0]?.to?._id ||
            st.settlements?.[0]?.to ||
            st.splits?.[0]?.user?._id ||
            st.splits?.[0]?.user ||
            st.to?._id ||
            st.to
        )?.toString();

        const amt = Number(st.settlements?.[0]?.amount || st.amount || 0);
        const hasRelId = Boolean(st.relatedExpenseId?._id || st.relatedExpenseId);

        if (!hasRelId && amt > 0) {
            if (fromId === currentId) {
                availableGeneralPaidByUser += amt;
            }
            if (toId === currentId) {
                availableGeneralReceivedByUser += amt;
            }
        }
    }

    // Process regular expenses chronologically (oldest to newest)
    const processedExpenses = regularExpenses.map((exp) => {
        const expId = (exp._id || exp.id)?.toString();
        const payers = exp.payers || [];
        const splits = exp.splits || [];

        const userPayer = payers.find((p) => (p.user?._id || p.user?.id || p.user)?.toString() === currentId);
        const userPaid = userPayer ? Number(userPayer.amount || 0) : 0;

        const userSplit = splits.find((s) => (s.user?._id || s.user?.id || s.user)?.toString() === currentId);
        const userShare = userSplit ? Number(userSplit.amount || 0) : 0;

        const initialNet = Number((userPaid - userShare).toFixed(2));
        const wasInvolved = Boolean(userPayer || userSplit);

        // Check explicitly linked settlements for this specific expense
        const linkedSettlements = linkedSettlementsByExpenseId[expId] || [];
        let linkedPaidByUser = 0;
        let linkedReceivedByUser = 0;

        for (const st of linkedSettlements) {
            const stAmt = Number(st.amount || 0);
            if (st.fromId === currentId) {
                linkedPaidByUser += stAmt;
            }
            if (st.toId === currentId) {
                linkedReceivedByUser += stAmt;
            }
        }

        let netForUser = 0;
        let isSettled = true;
        let status = "settled";

        if (wasInvolved) {
            if (initialNet > 0.009) {
                // User is creditor (gets back money)
                let remainingGet = Math.max(0, initialNet - linkedReceivedByUser);
                if (remainingGet > 0.009 && availableGeneralReceivedByUser > 0.009) {
                    const deduction = Math.min(remainingGet, availableGeneralReceivedByUser);
                    remainingGet = Math.max(0, remainingGet - deduction);
                    availableGeneralReceivedByUser = Math.max(0, availableGeneralReceivedByUser - deduction);
                }
                remainingGet = Number(remainingGet.toFixed(2));
                isSettled = remainingGet <= 0.009;
                netForUser = isSettled ? 0 : remainingGet;
                status = isSettled ? "settled" : "get";
            } else if (initialNet < -0.009) {
                // User is debtor (owes money)
                let remainingOwe = Math.max(0, Math.abs(initialNet) - linkedPaidByUser);
                if (remainingOwe > 0.009 && availableGeneralPaidByUser > 0.009) {
                    const deduction = Math.min(remainingOwe, availableGeneralPaidByUser);
                    remainingOwe = Math.max(0, remainingOwe - deduction);
                    availableGeneralPaidByUser = Math.max(0, availableGeneralPaidByUser - deduction);
                }
                remainingOwe = Number(remainingOwe.toFixed(2));
                isSettled = remainingOwe <= 0.009;
                netForUser = isSettled ? 0 : -remainingOwe;
                status = isSettled ? "settled" : "owe";
            } else {
                netForUser = 0;
                isSettled = true;
                status = "settled";
            }
        }

        return {
            ...exp,
            userPaid: Number(userPaid.toFixed(2)),
            userShare: Number(userShare.toFixed(2)),
            initialNet,
            netForUser,
            isSettled,
            status
        };
    });

    const formattedSettlements = settlementPayments.map((st) => ({
        ...st,
        isSettlement: true,
        category: "Settlement",
        userPaid: 0,
        userShare: 0,
        netForUser: 0,
        isSettled: true,
        status: "settled"
    }));

    const allFormatted = [...processedExpenses, ...formattedSettlements];
    return allFormatted.sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
};

/**
 * Validates a proposed settlement against the current group ledger.
 */
const validateSettlementPayment = ({
    groupMembers = [],
    allGroupTransactions = [],
    fromUserId,
    toUserId,
    amount
}) => {
    const fromId = fromUserId?.toString();
    const toId = toUserId?.toString();
    const numAmount = Number(amount);

    if (!fromId || !toId) {
        return { isValid: false, error: "Payer and receiver are required." };
    }

    if (fromId === toId) {
        return { isValid: false, error: "Payer and receiver cannot be the same person." };
    }

    if (isNaN(numAmount) || numAmount <= 0) {
        return { isValid: false, error: "Settlement amount must be greater than 0." };
    }

    const memberIds = groupMembers.map((m) => (m._id || m.id || m).toString());
    if (memberIds.length > 0) {
        if (!memberIds.includes(fromId)) {
            return { isValid: false, error: "Payer must be a member of the group." };
        }
        if (!memberIds.includes(toId)) {
            return { isValid: false, error: "Receiver must be a member of the group." };
        }
    }

    // Calculate current ledger
    const ledger = calculateGroupLedger(groupMembers, allGroupTransactions);
    const payerBalance = ledger.balances.find((b) => b.userId === fromId);
    const receiverBalance = ledger.balances.find((b) => b.userId === toId);

    // Payer must owe money (net balance < 0)
    if (!payerBalance || payerBalance.balance >= -0.009) {
        return {
            isValid: false,
            error: "Payer does not have any outstanding dues in this group."
        };
    }

    // Receiver must be owed money (net balance > 0)
    if (!receiverBalance || receiverBalance.balance <= 0.009) {
        return {
            isValid: false,
            error: "Receiver is not owed any money in this group."
        };
    }

    // Check specific debt suggestion or maximum outstanding amount
    const suggestion = ledger.whoOwesWhom.find(
        (s) => s.from === fromId && s.to === toId
    );

    const maxDebtAllowed = suggestion
        ? suggestion.amount
        : Math.min(Math.abs(payerBalance.balance), receiverBalance.balance);

    if (numAmount > maxDebtAllowed + 0.01) {
        return {
            isValid: false,
            error: `Settlement amount (${numAmount}) exceeds the maximum outstanding debt (${maxDebtAllowed.toFixed(2)}).`,
            maxAllowed: maxDebtAllowed
        };
    }

    return { isValid: true, maxAllowed: maxDebtAllowed };
};

module.exports = {
    isSettlementDoc,
    calculateGroupLedger,
    calculateWhoOwesWhom,
    calculateExpenseSettlementStatus,
    validateSettlementPayment
};
