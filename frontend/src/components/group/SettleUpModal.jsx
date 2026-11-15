import React, { useState, useEffect } from "react";
import confetti from "canvas-confetti";
import { getMyExpenses, recordSettlement } from "../../api/expenses";
import { useNotification } from "../../context/NotificationContext";
import { useTheme } from "../../context/ThemeContext";
import Modal from "../common/Modal";
import InitialAvatar from "../common/InitialAvatar";
import { ArrowRight, CheckCircle2 } from "lucide-react";

const SettleUpModal = ({
  isOpen,
  onClose,
  groupId,
  groupMembers = [],
  defaultPayerId,
  defaultReceiverId,
  defaultAmount,
  defaultExpenseId = "",
  onSettled,
}) => {
  const { showSuccess, showError } = useNotification();
  const { currencySymbol, formatCurrency } = useTheme();

  const [fromUserId, setFromUserId] = useState(defaultPayerId || "");
  const [toUserId, setToUserId] = useState(defaultReceiverId || "");
  const [amount, setAmount] = useState(defaultAmount || "");
  const [notes, setNotes] = useState("");
  const [relatedExpenseId, setRelatedExpenseId] = useState(defaultExpenseId || "");
  const [groupExpenses, setGroupExpenses] = useState([]);
  const [loading, setLoading] = useState(false);

  // Load available regular expenses for dropdown selection
  useEffect(() => {
    const fetchExpensesForSelect = async () => {
      try {
        const res = await getMyExpenses();
        const regular = (res.expenses || []).filter(
          (e) => e.category !== "Settlement" && !e.isSettlement
        );
        setGroupExpenses(regular);
      } catch (err) {
        console.error("Error loading expenses for SettleUpModal:", err);
      }
    };
    if (isOpen) {
      fetchExpensesForSelect();
    }
  }, [isOpen]);

  // Sync state if defaults change
  useEffect(() => {
    if (defaultPayerId) setFromUserId(defaultPayerId);
    if (defaultReceiverId) setToUserId(defaultReceiverId);
    if (defaultAmount) setAmount(defaultAmount);
    if (defaultExpenseId) setRelatedExpenseId(defaultExpenseId);
    setNotes("");
  }, [defaultPayerId, defaultReceiverId, defaultAmount, defaultExpenseId, isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fromUserId || !toUserId) {
      showError("Please select both payer and receiver");
      return;
    }
    if (fromUserId === toUserId) {
      showError("Payer and receiver cannot be the same person");
      return;
    }
    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      showError("Please enter a valid amount greater than 0");
      return;
    }

    try {
      setLoading(true);
      await recordSettlement({
        groupId,
        fromUserId,
        toUserId,
        amount: numAmount,
        notes: notes.trim() || "Payment Settled",
        relatedExpenseId: relatedExpenseId || null,
      });

      // Trigger celebratory confetti
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
      });

      showSuccess(`Payment of ${formatCurrency(amount)} recorded successfully!`);
      if (onSettled) {
        onSettled();
      }
      onClose();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to record settlement");
    } finally {
      setLoading(false);
    }
  };

  const getMemberName = (id) => {
    const member = groupMembers.find((m) => (m._id || m.id || m).toString() === id?.toString());
    return member?.name || "Member";
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Record a Payment"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button
            type="submit"
            form="settle-form"
            className="btn btn-primary"
            disabled={loading}
          >
            {loading ? "Recording..." : "Record Payment"}
          </button>
        </>
      }
    >
      <form id="settle-form" onSubmit={handleSubmit}>
        {/* Visual Party Transfer Card */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-around",
            padding: "16px",
            backgroundColor: "var(--bg-muted)",
            borderRadius: "var(--radius-lg)",
            marginBottom: "20px",
          }}
        >
          <div className="flex flex-col items-center gap-1">
            <InitialAvatar name={getMemberName(fromUserId)} size="md" />
            <span className="font-semibold" style={{ fontSize: "12px" }}>
              {getMemberName(fromUserId)}
            </span>
            <span className="text-muted" style={{ fontSize: "11px" }}>
              Payer
            </span>
          </div>

          <div className="flex flex-col items-center">
            <span className="font-bold text-primary" style={{ fontSize: "14px" }}>
              {amount ? formatCurrency(amount) : `${currencySymbol}0.00`}
            </span>
            <ArrowRight size={20} color="var(--primary)" />
            <span className="text-muted" style={{ fontSize: "10px" }}>pays</span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <InitialAvatar name={getMemberName(toUserId)} size="md" />
            <span className="font-semibold" style={{ fontSize: "12px" }}>
              {getMemberName(toUserId)}
            </span>
            <span className="text-muted" style={{ fontSize: "11px" }}>
              Receiver
            </span>
          </div>
        </div>

        {/* Paid By Select */}
        <div className="form-group">
          <label className="form-label">Who Paid?</label>
          <select
            className="select-field"
            value={fromUserId}
            onChange={(e) => setFromUserId(e.target.value)}
            required
          >
            <option value="" disabled>Select payer</option>
            {groupMembers.map((m) => {
              const id = (m._id || m.id || m).toString();
              return (
                <option key={id} value={id}>
                  {m.name || "Member"}
                </option>
              );
            })}
          </select>
        </div>

        {/* Paid To Select */}
        <div className="form-group">
          <label className="form-label">Paid To Whom?</label>
          <select
            className="select-field"
            value={toUserId}
            onChange={(e) => setToUserId(e.target.value)}
            required
          >
            <option value="" disabled>Select receiver</option>
            {groupMembers
              .filter((m) => (m._id || m.id || m).toString() !== fromUserId.toString())
              .map((m) => {
                const id = (m._id || m.id || m).toString();
                return (
                  <option key={id} value={id}>
                    {m.name || "Member"}
                  </option>
                );
              })}
          </select>
        </div>

        {/* Select Expense to Settle */}
        <div className="form-group">
          <label className="form-label">
            Link to Specific Expense <span className="form-label-optional">(Optional)</span>
          </label>
          <select
            className="select-field"
            value={relatedExpenseId}
            onChange={(e) => {
              const chosenId = e.target.value;
              setRelatedExpenseId(chosenId);
              const found = groupExpenses.find((x) => (x._id || x.id) === chosenId);
              if (found && !amount) {
                const userSplit = found.splits?.find(
                  (s) => (s.user?._id || s.user?.id || s.user)?.toString() === fromUserId.toString()
                );
                if (userSplit) {
                  setAmount(userSplit.amount);
                }
              }
            }}
          >
            <option value="">General Settlement (All Dues)</option>
            {groupExpenses.map((exp) => (
              <option key={exp._id || exp.id} value={exp._id || exp.id}>
                {exp.description} ({formatCurrency(exp.amount)})
              </option>
            ))}
          </select>
        </div>

        {/* Amount */}
        <div className="form-group">
          <label className="form-label">Amount ({currencySymbol})</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            className="input-field"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>

        {/* Notes */}
        <div className="form-group">
          <label className="form-label">
            Notes <span className="form-label-optional">(Optional)</span>
          </label>
          <input
            type="text"
            className="input-field"
            placeholder="e.g. Paid via UPI / Cash / Bank"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
};

export default SettleUpModal;
