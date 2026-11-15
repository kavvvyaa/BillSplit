const { calculateGroupLedger } = require("./ledgerCalculator");

const calculateGroupBalances = (expenses, members = []) => {
    const ledger = calculateGroupLedger(members, expenses);
    return ledger.balances;
};

module.exports = {
    calculateGroupBalances
};