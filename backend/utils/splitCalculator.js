const calculateEqualSplit = (amount, participants) => {
    const totalAmount = Number(amount);

    const baseShare =
        Math.floor((totalAmount / participants.length) * 100) / 100;

    const splits = participants.map((userId) => ({
        user: userId,
        amount: baseShare
    }));

    const totalDistributed = baseShare * participants.length;

    const remainder = Number(
        (totalAmount - totalDistributed).toFixed(2)
    );

    if (remainder > 0) {
        splits[splits.length - 1].amount = Number((splits[splits.length - 1].amount + remainder).toFixed(2));
    }

    return splits.map((s) => ({
        user: s.user,
        amount: Number(s.amount.toFixed(2))
    }));
};

const calculateExactSplit = (amount, splits) => {
    const totalAmount = Number(amount);

    const totalSplitAmount = splits.reduce(
        (total, split) => total + Number(split.amount),
        0
    );

    if (Math.abs(totalSplitAmount - totalAmount) > 0.01) {
        throw new Error(
            "Exact split amounts must equal the total expense amount"
        );
    }

    return splits.map((split) => ({
        user: split.userId,
        amount: Number(Number(split.amount).toFixed(2))
    }));
};

module.exports = {
    calculateEqualSplit,calculateExactSplit
};