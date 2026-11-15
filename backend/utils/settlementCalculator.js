const { calculateWhoOwesWhom } = require("./ledgerCalculator");

const calculateSettlements = (balances) => {
    return calculateWhoOwesWhom(balances);
};

module.exports = {
    calculateSettlements
};