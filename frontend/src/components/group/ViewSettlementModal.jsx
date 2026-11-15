import React from "react";
import Modal from "../common/Modal";
import InitialAvatar from "../common/InitialAvatar";
import { useTheme } from "../../context/ThemeContext";
import { Check, Calendar, ArrowRight, ShieldCheck, Tag, FileText, Users } from "lucide-react";

const ViewSettlementModal = ({ isOpen, onClose, settlement, onEdit, onDelete }) => {
  const { formatCurrency } = useTheme();

  if (!settlement) return null;

  const payer = settlement.payers?.[0]?.user || settlement.settlements?.[0]?.from || settlement.from || {};
  const receiver = settlement.splits?.[0]?.user || settlement.settlements?.[0]?.to || settlement.to || {};
  const payerName = payer.name || settlement.fromName || "Payer";
  const receiverName = receiver.name || settlement.toName || "Receiver";
  const groupName = settlement.group?.name || settlement.groupName || "Group";
  const dateStr = new Date(settlement.createdAt || Date.now()).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  const getExpenseName = () => {
    if (settlement.relatedExpenseId?.description) return settlement.relatedExpenseId.description;
    if (settlement.relatedExpenseName) return settlement.relatedExpenseName;
    if (settlement.expenseName) return settlement.expenseName;
    return "General Settlement";
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Settlement Details"
      footer={
        <div className="flex justify-between items-center w-full">
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => {
              onClose();
              onDelete(settlement);
            }}
          >
            Delete Settlement
          </button>

          <div className="flex gap-2">
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              Close
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                onClose();
                onEdit(settlement);
              }}
            >
              Edit Settlement
            </button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {/* Top Header Card */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            padding: "18px",
            backgroundColor: "var(--bg-muted)",
            borderRadius: "var(--radius-lg)",
          }}
        >
          <div className="settlement-check-icon" style={{ width: "48px", height: "48px" }}>
            <Check size={22} />
          </div>
          <div>
            <h3 className="font-bold text-main" style={{ fontSize: "16px" }}>
              {payerName} paid {receiverName}
            </h3>
            <div className="flex items-center gap-2 mt-1">
              <span className="badge badge-success">Completed</span>
              <span className="text-muted" style={{ fontSize: "12px" }}>
                Payment Settled • {groupName}
              </span>
            </div>
          </div>
        </div>

        {/* Transfer Visual */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-around",
            padding: "16px",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-lg)",
            backgroundColor: "var(--bg-card)",
          }}
        >
          <div className="flex flex-col items-center gap-1 text-center">
            <InitialAvatar name={payerName} size="md" />
            <span className="font-semibold" style={{ fontSize: "13px" }}>{payerName}</span>
            <span className="text-muted" style={{ fontSize: "11px" }}>Payer</span>
          </div>

          <div className="flex flex-col items-center">
            <span className="font-extrabold text-primary" style={{ fontSize: "17px" }}>
              {formatCurrency(settlement.amount)}
            </span>
            <ArrowRight size={20} color="var(--primary)" />
            <span className="text-muted" style={{ fontSize: "10px" }}>settled</span>
          </div>

          <div className="flex flex-col items-center gap-1 text-center">
            <InitialAvatar name={receiverName} size="md" />
            <span className="font-semibold" style={{ fontSize: "13px" }}>{receiverName}</span>
            <span className="text-muted" style={{ fontSize: "11px" }}>Receiver</span>
          </div>
        </div>

        {/* Detailed Metadata Grid */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", fontSize: "13px" }}>
          <div className="p-3 rounded-lg" style={{ backgroundColor: "var(--bg-subtle)" }}>
            <span className="text-muted flex items-center gap-1 mb-1" style={{ fontSize: "11px" }}>
              <Calendar size={13} /> Date & Time
            </span>
            <span className="font-semibold">{dateStr}</span>
          </div>

          <div className="p-3 rounded-lg" style={{ backgroundColor: "var(--bg-subtle)" }}>
            <span className="text-muted flex items-center gap-1 mb-1" style={{ fontSize: "11px" }}>
              <Users size={13} /> Group
            </span>
            <span className="font-semibold">{groupName}</span>
          </div>

          <div className="p-3 rounded-lg" style={{ backgroundColor: "var(--bg-subtle)" }}>
            <span className="text-muted flex items-center gap-1 mb-1" style={{ fontSize: "11px" }}>
              <Tag size={13} /> Expense
            </span>
            <span className="font-semibold">{getExpenseName()}</span>
          </div>

          <div className="p-3 rounded-lg" style={{ backgroundColor: "var(--bg-subtle)" }}>
            <span className="text-muted flex items-center gap-1 mb-1" style={{ fontSize: "11px" }}>
              <FileText size={13} /> Payment Note
            </span>
            <span className="font-semibold">{settlement.notes || "Paid via UPI / Cash"}</span>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default ViewSettlementModal;
