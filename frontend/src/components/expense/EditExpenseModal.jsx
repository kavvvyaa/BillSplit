import React, { useState, useEffect } from "react";
import { updateExpense } from "../../api/expenses";
import { useNotification } from "../../context/NotificationContext";
import { useTheme } from "../../context/ThemeContext";
import Modal from "../common/Modal";
import InitialAvatar from "../common/InitialAvatar";
import {
  Receipt,
  Utensils,
  Plane,
  Building,
  ShoppingBag,
  ShoppingCart,
  Fuel,
  User,
  Users,
  Check,
} from "lucide-react";

const CATEGORIES = [
  { label: "Food & Dining", icon: Utensils },
  { label: "Travel", icon: Plane },
  { label: "Accommodation", icon: Building },
  { label: "Shopping", icon: ShoppingBag },
  { label: "Groceries", icon: ShoppingCart },
  { label: "Fuel", icon: Fuel },
  { label: "Other", icon: Receipt },
];

const EditExpenseModal = ({ isOpen, onClose, expense, groupMembers = [], onExpenseUpdated }) => {
  const { currencySymbol, formatCurrency } = useTheme();
  const { showSuccess, showError } = useNotification();

  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food & Dining");
  const [notes, setNotes] = useState("");
  const [splitType, setSplitType] = useState("equal");
  const [payerMode, setPayerMode] = useState("single");
  const [singlePayerId, setSinglePayerId] = useState("");
  const [multiplePayerAmounts, setMultiplePayerAmounts] = useState({});
  const [selectedParticipants, setSelectedParticipants] = useState([]);
  const [exactAmounts, setExactAmounts] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (expense) {
      setDescription(expense.description || "");
      setAmount(expense.amount?.toString() || "");
      setCategory(expense.category || "Food & Dining");
      setNotes(expense.notes || "");
      setSplitType(expense.splitType || "equal");

      // Payers initialization
      const payers = expense.payers || [];
      if (payers.length > 1) {
        setPayerMode("multiple");
        const mulMap = {};
        payers.forEach((p) => {
          const uId = (p.user?._id || p.user?.id || p.user)?.toString();
          if (uId) mulMap[uId] = p.amount;
        });
        setMultiplePayerAmounts(mulMap);
      } else if (payers.length === 1) {
        setPayerMode("single");
        const uId = (payers[0].user?._id || payers[0].user?.id || payers[0].user)?.toString();
        setSinglePayerId(uId || "");
      }

      // Participants initialization
      const splits = expense.splits || [];
      const parts = splits.map((s) => (s.user?._id || s.user?.id || s.user)?.toString()).filter(Boolean);
      setSelectedParticipants(parts.length > 0 ? parts : groupMembers.map((m) => (m._id || m.id || m).toString()));

      const exMap = {};
      splits.forEach((s) => {
        const uId = (s.user?._id || s.user?.id || s.user)?.toString();
        if (uId) exMap[uId] = s.amount;
      });
      setExactAmounts(exMap);
    }
  }, [expense, groupMembers]);

  if (!expense) return null;

  const numAmount = parseFloat(amount) || 0;
  const participantCount = selectedParticipants.length || 1;
  const equalSharePerPerson = numAmount > 0 ? numAmount / participantCount : 0;

  const totalPaidByMultiple = Object.values(multiplePayerAmounts).reduce(
    (sum, val) => sum + (parseFloat(val) || 0),
    0
  );

  const handleToggleParticipant = (memberId) => {
    const id = memberId.toString();
    setSelectedParticipants((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) {
          showError("At least one member must be selected for the split");
          return prev;
        }
        return prev.filter((p) => p !== id);
      }
      return [...prev, id];
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!description.trim()) {
      showError("Please enter what you spent on");
      return;
    }
    if (!numAmount || numAmount <= 0) {
      showError("Please enter a valid amount");
      return;
    }
    if (selectedParticipants.length === 0) {
      showError("Please select at least one participant");
      return;
    }

    let payers = [];
    if (payerMode === "single") {
      payers = [{ userId: singlePayerId || (groupMembers[0]?._id || groupMembers[0]?.id), amount: numAmount }];
    } else {
      payers = Object.entries(multiplePayerAmounts)
        .filter(([_, amt]) => parseFloat(amt) > 0)
        .map(([uId, amt]) => ({ userId: uId, amount: parseFloat(amt) }));

      if (payers.length === 0) {
        showError("Please enter amount for at least one payer");
        return;
      }

      if (Math.abs(totalPaidByMultiple - numAmount) > 0.01) {
        showError(`Total paid by payers (${formatCurrency(totalPaidByMultiple)}) must equal expense amount (${formatCurrency(numAmount)})`);
        return;
      }
    }

    let splits = [];
    if (splitType === "exact") {
      splits = selectedParticipants.map((pId) => ({
        userId: pId,
        amount: parseFloat(exactAmounts[pId] || 0),
      }));

      const totalExact = splits.reduce((sum, s) => sum + s.amount, 0);
      if (Math.abs(totalExact - numAmount) > 0.01) {
        showError(`Exact splits total (${formatCurrency(totalExact)}) does not match expense amount (${formatCurrency(numAmount)})`);
        return;
      }
    }

    try {
      setLoading(true);
      const data = await updateExpense(expense._id || expense.id, {
        description: description.trim(),
        amount: numAmount,
        category,
        notes: notes.trim(),
        payers,
        participants: selectedParticipants,
        splitType,
        splits: splitType === "exact" ? splits : undefined,
      });

      showSuccess("Expense updated successfully!");
      if (onExpenseUpdated) onExpenseUpdated(data.expense);
      onClose();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to update expense");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="720px"
      title="Edit Expense"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Description */}
        <div className="form-group">
          <label className="form-label">Expense Description / Title</label>
          <div className="input-wrapper">
            <Receipt className="input-icon-left" size={18} />
            <input
              type="text"
              className="input-field has-icon-left"
              placeholder="e.g. Dinner, Taxi, Groceries"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              autoFocus
            />
          </div>
        </div>

        {/* Total Amount */}
        <div className="form-group">
          <label className="form-label">Total Amount ({currencySymbol})</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            className="input-field"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            style={{ fontSize: "18px", fontWeight: 700 }}
            required
          />
        </div>

        {/* Category */}
        <div className="form-group">
          <label className="form-label">Category</label>
          <select
            className="select-field"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c.label} value={c.label}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {/* Who Paid */}
        <div className="form-group">
          <div className="flex justify-between items-center mb-2">
            <label className="form-label mb-0">Who Paid?</label>
            <div style={{ display: "inline-flex", backgroundColor: "var(--bg-muted)", borderRadius: "var(--radius-md)", padding: "3px" }}>
              <button
                type="button"
                className={`btn btn-sm ${payerMode === "single" ? "btn-primary" : "btn-ghost"}`}
                style={{ padding: "4px 10px", fontSize: "12px" }}
                onClick={() => setPayerMode("single")}
              >
                <User size={13} /> Single Payer
              </button>
              <button
                type="button"
                className={`btn btn-sm ${payerMode === "multiple" ? "btn-primary" : "btn-ghost"}`}
                style={{ padding: "4px 10px", fontSize: "12px" }}
                onClick={() => setPayerMode("multiple")}
              >
                <Users size={13} /> Multiple Payers
              </button>
            </div>
          </div>

          {payerMode === "single" ? (
            <select
              className="select-field"
              value={singlePayerId}
              onChange={(e) => setSinglePayerId(e.target.value)}
              required
            >
              {groupMembers.map((m) => {
                const id = (m._id || m.id || m).toString();
                return (
                  <option key={id} value={id}>
                    {m.name || "Member"}
                  </option>
                );
              })}
            </select>
          ) : (
            <div style={{ border: "1px solid var(--border-color)", borderRadius: "var(--radius-lg)", padding: "12px", backgroundColor: "var(--bg-subtle)", display: "flex", flexDirection: "column", gap: "8px" }}>
              <div className="flex justify-between items-center mb-1">
                <span className="text-muted font-medium" style={{ fontSize: "12px" }}>
                  Amounts paid by each member:
                </span>
              </div>

              {groupMembers.map((member) => {
                const memberId = (member._id || member.id || member).toString();
                return (
                  <div key={memberId} style={{ display: "flex", itemsCenter: "center", justifyContent: "space-between", padding: "6px 10px", borderRadius: "var(--radius-md)", backgroundColor: "var(--bg-card)" }}>
                    <div className="flex items-center gap-2">
                      <InitialAvatar name={member.name || "Member"} size="xs" />
                      <span className="font-semibold" style={{ fontSize: "13px" }}>{member.name || "Member"}</span>
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      className="input-field"
                      style={{ width: "90px", padding: "4px 8px", fontSize: "12px" }}
                      value={multiplePayerAmounts[memberId] || ""}
                      onChange={(e) => setMultiplePayerAmounts({ ...multiplePayerAmounts, [memberId]: e.target.value })}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Notes */}
        <div className="form-group">
          <label className="form-label">Notes (Optional)</label>
          <input
            type="text"
            className="input-field"
            placeholder="Add optional notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {/* Split Type */}
        <div className="form-group">
          <label className="form-label">Split Type</label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <button
              type="button"
              className={`btn ${splitType === "equal" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setSplitType("equal")}
            >
              Equal Split
            </button>
            <button
              type="button"
              className={`btn ${splitType === "exact" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setSplitType("exact")}
            >
              Exact Split
            </button>
          </div>
        </div>

        {/* Split Between Participants Checklist */}
        <div className="form-group">
          <div className="flex justify-between items-center mb-2">
            <label className="form-label mb-0">
              Split between ({selectedParticipants.length})
            </label>
            <button
              type="button"
              className="text-primary font-semibold"
              style={{ fontSize: "12px" }}
              onClick={() => {
                if (selectedParticipants.length === groupMembers.length) {
                  setSelectedParticipants(groupMembers.length > 0 ? [(groupMembers[0]._id || groupMembers[0].id || groupMembers[0]).toString()] : []);
                } else {
                  setSelectedParticipants(groupMembers.map((m) => (m._id || m.id || m).toString()));
                }
              }}
            >
              {selectedParticipants.length === groupMembers.length ? "Deselect Others" : "Select All"}
            </button>
          </div>

          <div className="flex flex-col gap-1">
            {groupMembers.map((member) => {
              const memberId = (member._id || member.id || member).toString();
              const isSelected = selectedParticipants.includes(memberId);

              return (
                <div key={memberId} className="split-member-row">
                  <div className="flex items-center gap-3">
                    <InitialAvatar name={member.name || "Member"} size="sm" />
                    <span className="font-semibold" style={{ fontSize: "13px" }}>
                      {member.name || "Member"}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    {splitType === "equal" ? (
                      <span className="text-muted font-medium" style={{ fontSize: "13px" }}>
                        {isSelected ? formatCurrency(equalSharePerPerson) : "—"}
                      </span>
                    ) : (
                      <input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        disabled={!isSelected}
                        className="input-field"
                        style={{ width: "90px", padding: "4px 8px", fontSize: "12px" }}
                        value={exactAmounts[memberId] || ""}
                        onChange={(e) =>
                          setExactAmounts({
                            ...exactAmounts,
                            [memberId]: e.target.value,
                          })
                        }
                      />
                    )}

                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleToggleParticipant(memberId)}
                      style={{
                        width: "16px",
                        height: "16px",
                        accentColor: "var(--primary)",
                        cursor: "pointer",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 justify-end mt-4 pt-3" style={{ borderTop: "1px solid var(--border-subtle)" }}>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={loading || !description.trim() || !numAmount}>
            {loading ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default EditExpenseModal;
