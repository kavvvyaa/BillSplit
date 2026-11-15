const { calculateExpenseSettlementStatus } = require("./ledgerCalculator");

const calculatePerExpenseSettlementStatus = (allGroupExpenses, currentUserId) => {
    return calculateExpenseSettlementStatus(allGroupExpenses, currentUserId);
};

module.exports = {
    calculatePerExpenseSettlementStatus
};
