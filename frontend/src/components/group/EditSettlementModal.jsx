import React, { useState, useEffect } from "react";
import Modal from "../common/Modal";
import { updateExpense } from "../../api/expenses";
import { useNotification } from "../../context/NotificationContext";
import { useTheme } from "../../context/ThemeContext";

const EditSettlementModal = ({
  isOpen,
  onClose,
  settlement,
  groupMembers = [],
  onUpdated,
}) => {
  const { showSuccess, showError } = useNotification();
  const { currencySymbol } = useTheme();

  const [fromUserId, setFromUserId] = useState("");
  const [toUserId, setToUserId] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (settlement) {
      const pId = settlement.payers?.[0]?.user?._id || settlement.payers?.[0]?.user || settlement.from?._id || settlement.from || "";
      const rId = settlement.splits?.[0]?.user?._id || settlement.splits?.[0]?.user || settlement.to?._id || settlement.to || "";
      setFromUserId(pId.toString());
      setToUserId(rId.toString());
      setAmount(settlement.amount || "");
      setNotes(settlement.notes || "");
    }
  }, [settlement]);

  if (!settlement) return null;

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
    if (!amount || Number(amount) <= 0) {
      showError("Please enter a valid amount");
      return;
    }

    try {
      setLoading(true);
      await updateExpense(settlement._id, {
        category: "Settlement",
        amount: Number(amount),
        notes: notes || "Payment Settled",
        fromUserId,
        toUserId,
        splitType: "exact",
        payers: [{ userId: fromUserId, amount: Number(amount) }],
        participants: [toUserId],
        splits: [{ userId: toUserId, amount: Number(amount) }],
      });

      showSuccess("Settlement updated successfully!");
      if (onUpdated) onUpdated();
      onClose();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to update settlement");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Settlement"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button
            type="submit"
            form="edit-settle-form"
            className="btn btn-primary"
            disabled={loading}
          >
            {loading ? "Saving Changes..." : "Save Changes"}
          </button>
        </>
      }
    >
      <form id="edit-settle-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Paid By Select */}
        <div className="form-group mb-0">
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
        <div className="form-group mb-0">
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

        {/* Amount */}
        <div className="form-group mb-0">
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
        <div className="form-group mb-0">
          <label className="form-label">
            Payment Notes / Method <span className="form-label-optional">(Optional)</span>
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

export default EditSettlementModal;
