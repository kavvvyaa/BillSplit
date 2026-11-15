import React from "react";
import Modal from "../common/Modal";
import InitialAvatar from "../common/InitialAvatar";
import { getCategoryIcon } from "./ExpenseTable";
import { useTheme } from "../../context/ThemeContext";
import {
  Calendar,
  Users,
  Tag,
  FileText,
  CreditCard,
  CheckCircle2,
  PieChart,
  Trash2,
  Edit3,
} from "lucide-react";

const getSimplifiedDebts = (payers = [], splits = [], currentUserId) => {
  const balances = {};
  const userMap = {};

  for (const p of payers) {
    const u = p.user || {};
    const uId = (u._id || u.id || u)?.toString();
    if (!uId) continue;
    userMap[uId] = u.name || "Member";
    balances[uId] = (balances[uId] || 0) + Number(p.amount || 0);
  }

  for (const s of splits) {
    const u = s.user || {};
    const uId = (u._id || u.id || u)?.toString();
    if (!uId) continue;
    userMap[uId] = u.name || "Member";
    balances[uId] = (balances[uId] || 0) - Number(s.amount || 0);
  }

  const debtors = [];
  const creditors = [];

  for (const [uId, bal] of Object.entries(balances)) {
    const amount = Math.round(bal * 100) / 100;
    if (amount < -0.01) {
      debtors.push({ uId, amount: Math.abs(amount) });
    } else if (amount > 0.01) {
      creditors.push({ uId, amount });
    }
  }

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const results = [];
  let i = 0, j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const settlementAmount = Math.min(debtor.amount, creditor.amount);

    if (settlementAmount > 0.01) {
      const debtorName = debtor.uId === currentUserId?.toString() ? `${userMap[debtor.uId]} (You)` : userMap[debtor.uId];
      const creditorName = creditor.uId === currentUserId?.toString() ? `${userMap[creditor.uId]} (You)` : userMap[creditor.uId];

      results.push({
        debtorName,
        creditorName,
        amount: Number(settlementAmount.toFixed(2)),
      });
    }

    debtor.amount -= settlementAmount;
    creditor.amount -= settlementAmount;

    if (debtor.amount <= 0.01) i++;
    if (creditor.amount <= 0.01) j++;
  }

  return results;
};

const ViewExpenseModal = ({ isOpen, onClose, expense, currentUserId, onDeleteExpense, onEditExpense }) => {
  const { formatCurrency } = useTheme();

  if (!expense) return null;

  const groupName = expense.group?.name || "General Group";
  const dateFormatted = new Date(expense.createdAt || Date.now()).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  // Calculate status for current user
  const getUserStatus = () => {
    if (expense.status === "settled" || expense.isSettled) {
      return { label: "Settled", type: "settled" };
    }
    if (expense.netForUser !== undefined) {
      const net = Number(expense.netForUser || 0);
      if (net > 0.01) return { label: `You get ${formatCurrency(net)}`, type: "get", amount: net };
      if (net < -0.01) return { label: `You owe ${formatCurrency(Math.abs(net))}`, type: "owe", amount: Math.abs(net) };
      return { label: "Settled", type: "settled" };
    }
    return { label: "Recorded", type: "settled" };
  };

  const status = getUserStatus();
  const simplifiedDebts = getSimplifiedDebts(expense.payers || [], expense.splits || [], currentUserId);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Expense Details"
      footer={
        <div className="flex justify-between items-center w-full">
          <div className="flex items-center gap-2">
            {onEditExpense && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  onClose();
                  onEditExpense(expense);
                }}
              >
                <Edit3 size={15} />
                <span>Edit Expense</span>
              </button>
            )}

            {onDeleteExpense && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  onClose();
                  onDeleteExpense(expense._id || expense.id);
                }}
              >
                <Trash2 size={15} />
                <span>Delete Expense</span>
              </button>
            )}
          </div>

          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {/* Header Header Card */}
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
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "var(--radius-lg)",
              backgroundColor: "var(--bg-card)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              boxShadow: "var(--shadow-sm)",
            }}
          >
            {getCategoryIcon(expense.category || expense.description)}
          </div>

          <div style={{ flex: 1 }}>
            <h3 className="font-bold text-main" style={{ fontSize: "17px" }}>
              {expense.description}
            </h3>
            <div className="flex items-center gap-2 mt-1">
              <span
                className={`badge ${
                  status.type === "get"
                    ? "badge-success"
                    : status.type === "owe"
                    ? "badge-danger"
                    : "badge-primary"
                }`}
              >
                {status.label}
              </span>
              <span className="text-muted" style={{ fontSize: "12px" }}>
                Category: {expense.category || "General"}
              </span>
            </div>
          </div>

          <div className="text-right">
            <div className="text-muted" style={{ fontSize: "11px" }}>
              Total Amount
            </div>
            <div className="font-extrabold text-main" style={{ fontSize: "18px" }}>
              {formatCurrency(expense.amount)}
            </div>
          </div>
        </div>

        {/* Who Initially Paid */}
        <div className="card" style={{ padding: "16px", backgroundColor: "var(--bg-card)" }}>
          <div className="flex items-center gap-2 mb-3" style={{ color: "var(--primary)" }}>
            <CreditCard size={17} />
            <h4 className="font-semibold text-main" style={{ fontSize: "14px" }}>
              Who Initially Paid
            </h4>
          </div>

          <div className="flex flex-col gap-2">
            {(expense.payers || []).map((payer, idx) => {
              const u = payer.user || {};
              const pId = (u._id || u.id || u)?.toString();
              const pName = u.name || "Member";
              const isMe = pId === currentUserId?.toString();

              return (
                <div
                  key={pId || idx}
                  className="flex justify-between items-center p-2 rounded-lg"
                  style={{ backgroundColor: "var(--bg-subtle)" }}
                >
                  <div className="flex items-center gap-2">
                    <InitialAvatar name={pName} size="xs" />
                    <span className="font-semibold" style={{ fontSize: "13px" }}>
                      {pName} {isMe && "(You)"}
                    </span>
                  </div>

                  <span className="font-bold text-main" style={{ fontSize: "14px" }}>
                    {formatCurrency(payer.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Split Breakdown */}
        <div className="card" style={{ padding: "16px", backgroundColor: "var(--bg-card)" }}>
          <div className="flex items-center gap-2 mb-3" style={{ color: "var(--primary)" }}>
            <PieChart size={17} />
            <h4 className="font-semibold text-main" style={{ fontSize: "14px" }}>
              Split Breakdown ({expense.splitType === "exact" ? "Exact Amounts" : "Equally Split"})
            </h4>
          </div>

          <div className="flex flex-col gap-2">
            {(expense.splits || []).map((split, idx) => {
              const u = split.user || {};
              const sId = (u._id || u.id || u)?.toString();
              const sName = u.name || "Member";
              const isMe = sId === currentUserId?.toString();

              return (
                <div
                  key={sId || idx}
                  className="flex justify-between items-center p-2 rounded-lg"
                  style={{ backgroundColor: "var(--bg-subtle)" }}
                >
                  <div className="flex items-center gap-2">
                    <InitialAvatar name={sName} size="xs" />
                    <span className="font-semibold" style={{ fontSize: "13px" }}>
                      {sName} {isMe && "(You)"}
                    </span>
                  </div>

                  <span className="font-bold text-muted" style={{ fontSize: "13px" }}>
                    Share: {formatCurrency(split.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Who Needed to Pay Whom for this Expense (Simplified / Analysed) */}
        <div className="card" style={{ padding: "16px", backgroundColor: "var(--bg-card)" }}>
          <div className="flex items-center gap-2 mb-3" style={{ color: "var(--primary)" }}>
            <Users size={17} />
            <h4 className="font-semibold text-main" style={{ fontSize: "14px" }}>
              Net Settlement for this Expense (Analysed)
            </h4>
          </div>

          <div className="flex flex-col gap-2">
            {simplifiedDebts.length === 0 ? (
              <p className="text-muted" style={{ fontSize: "12px" }}>
                No net dues (everyone paid their exact share).
              </p>
            ) : (
              simplifiedDebts.map((d, idx) => (
                <div
                  key={idx}
                  className="flex justify-between items-center p-2 rounded-lg"
                  style={{ backgroundColor: "var(--bg-subtle)" }}
                >
                  <div className="flex items-center gap-2" style={{ fontSize: "13px" }}>
                    <span className="font-semibold text-danger">{d.debtorName}</span>
                    <span className="text-muted" style={{ fontSize: "11px" }}>owes</span>
                    <span className="font-semibold text-success">{d.creditorName}</span>
                  </div>

                  <span className="font-bold text-main" style={{ fontSize: "14px" }}>
                    {formatCurrency(d.amount)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Metadata Details */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", fontSize: "13px" }}>
          <div className="p-3 rounded-lg" style={{ backgroundColor: "var(--bg-subtle)" }}>
            <span className="text-muted flex items-center gap-1 mb-1" style={{ fontSize: "11px" }}>
              <Calendar size={13} /> Date & Time
            </span>
            <span className="font-semibold">{dateFormatted}</span>
          </div>

          <div className="p-3 rounded-lg" style={{ backgroundColor: "var(--bg-subtle)" }}>
            <span className="text-muted flex items-center gap-1 mb-1" style={{ fontSize: "11px" }}>
              <Users size={13} /> Group
            </span>
            <span className="font-semibold">{groupName}</span>
          </div>

          <div className="p-3 rounded-lg" style={{ backgroundColor: "var(--bg-subtle)", gridColumn: "span 2" }}>
            <span className="text-muted flex items-center gap-1 mb-1" style={{ fontSize: "11px" }}>
              <FileText size={13} /> Notes
            </span>
            <span className="font-semibold">{expense.notes || "No notes added for this expense"}</span>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default ViewExpenseModal;
