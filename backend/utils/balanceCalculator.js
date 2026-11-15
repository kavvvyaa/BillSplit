const calculateBalances = (payers, splits) => {
    const balances = {};

    // Add amounts paid by each user
    for (const payer of payers) {
        const userId = payer.user.toString();

        if (!balances[userId]) {
            balances[userId] = 0;
        }

        balances[userId] += Number(payer.amount);
    }

    // Subtract each user's share
    for (const split of splits) {
        const userId = split.user.toString();

        if (!balances[userId]) {
            balances[userId] = 0;
        }

        balances[userId] -= Number(split.amount);
    }

    return Object.entries(balances).map(
        ([userId, balance]) => ({
            userId,
            balance: Number(balance.toFixed(2))
        })
    );
};

module.exports = {
    calculateBalances
};