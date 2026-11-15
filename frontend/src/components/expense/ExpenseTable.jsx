import React, { useState } from "react";
import { useTheme } from "../../context/ThemeContext";
import InitialAvatar from "../common/InitialAvatar";
import ViewExpenseModal from "./ViewExpenseModal";
import {
  Utensils,
  Plane,
  Building,
  ShoppingBag,
  ShoppingCart,
  Fuel,
  Receipt,
  MoreVertical,
  Trash2,
  Calendar,
  Eye,
  Edit3,
} from "lucide-react";

export const getCategoryIcon = (category = "") => {
  const cat = category.toLowerCase();
  if (cat.includes("food") || cat.includes("dining") || cat.includes("dinner") || cat.includes("lunch") || cat.includes("cafe")) {
    return <Utensils size={16} color="#F59E0B" />;
  }
  if (cat.includes("travel") || cat.includes("taxi") || cat.includes("cab") || cat.includes("flight") || cat.includes("trip")) {
    return <Plane size={16} color="#3B82F6" />;
  }
  if (cat.includes("stay") || cat.includes("hotel") || cat.includes("accommodation") || cat.includes("room")) {
    return <Building size={16} color="#8B5CF6" />;
  }
  if (cat.includes("grocer")) {
    return <ShoppingCart size={16} color="#10B981" />;
  }
  if (cat.includes("shopping")) {
    return <ShoppingBag size={16} color="#EC4899" />;
  }
  if (cat.includes("fuel") || cat.includes("petrol")) {
    return <Fuel size={16} color="#F97316" />;
  }
  return <Receipt size={16} color="#5B46F6" />;
};

const ExpenseTable = ({ expenses = [], currentUserId, onDeleteExpense, onEditExpense }) => {
  const { formatCurrency } = useTheme();
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [viewModalOpen, setViewModalOpen] = useState(false);

  if (!expenses || expenses.length === 0) {
    return (
      <div className="card text-center" style={{ padding: "48px 24px" }}>
        <Receipt size={40} className="text-muted" style={{ margin: "0 auto 12px" }} />
        <h4 className="font-semibold" style={{ fontSize: "16px", marginBottom: "4px" }}>
          No expenses recorded yet
        </h4>
        <p className="text-muted" style={{ fontSize: "13px" }}>
          Add your first group expense to start splitting effortlessly.
        </p>
      </div>
    );
  }

  const formatDate = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getPayerName = (expense) => {
    if (!expense.payers || expense.payers.length === 0) return "Unknown";
    const firstPayer = expense.payers[0];
    const user = firstPayer.user;
    if (!user) return "Member";
    const name = user.name || "Member";
    const isCurrentUser = (user._id || user.id || user).toString() === currentUserId?.toString();
    return isCurrentUser ? `${name} (You)` : name;
  };

  const getUserShareStatus = (expense) => {
    if (!currentUserId) return null;

    if (expense.category === "Settlement" || expense.isSettlement) {
      return { label: "Settlement", amount: Number(expense.amount || 0), type: "settled" };
    }

    if (expense.isSettled || expense.status === "settled") {
      return { label: "Settled", amount: 0, type: "settled" };
    }

    if (expense.netForUser !== undefined && expense.netForUser !== null) {
      const net = Number(expense.netForUser || 0);
      if (net > 0.01) {
        return { label: "You get", amount: Number(net.toFixed(2)), type: "get" };
      }
      if (net < -0.01) {
        return { label: "You owe", amount: Number(Math.abs(net).toFixed(2)), type: "owe" };
      }
      return { label: "Settled", amount: 0, type: "settled" };
    }

    let amountPaid = 0;
    let amountOwed = 0;

    if (expense.payers && expense.payers.length > 0) {
      expense.payers.forEach((p) => {
        const pId = (p.user?._id || p.user?.id || p.user)?.toString();
        if (pId === currentUserId.toString()) {
          amountPaid += Number(p.amount || 0);
        }
      });
    }

    if (expense.splits && expense.splits.length > 0) {
      expense.splits.forEach((s) => {
        const sId = (s.user?._id || s.user?.id || s.user)?.toString();
        if (sId === currentUserId.toString()) {
          amountOwed += Number(s.amount || 0);
        }
      });
    }

    const net = amountPaid - amountOwed;

    if (net > 0.01) {
      return { label: "You get", amount: Number(net.toFixed(2)), type: "get" };
    }
    if (net < -0.01) {
      return { label: "You owe", amount: Number(Math.abs(net).toFixed(2)), type: "owe" };
    }
    return { label: "Settled", amount: 0, type: "settled" };
  };

  return (
    <div className="card" style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ overflowX: "auto" }}>
        <table className="custom-table">
          <thead>
            <tr>
              <th>Expense</th>
              <th>Group</th>
              <th>Paid By</th>
              <th>Amount</th>
              <th>You Owe / Get</th>
              <th>Date</th>
              <th style={{ width: "60px" }}></th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((expense) => {
              const status = getUserShareStatus(expense);
              const payerName = getPayerName(expense);

              return (
                <tr
                  key={expense._id || expense.id}
                  onClick={() => {
                    setSelectedExpense(expense);
                    setViewModalOpen(true);
                  }}
                  style={{ cursor: "pointer" }}
                >
                  {/* Expense Description & Category Icon */}
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <div
                        style={{
                          width: "36px",
                          height: "36px",
                          borderRadius: "var(--radius-md)",
                          backgroundColor: "var(--bg-muted)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {getCategoryIcon(expense.category || expense.description)}
                      </div>
                      <div>
                        <div
                          className="font-semibold text-main hover:text-primary transition-colors"
                          style={{ fontSize: "14px" }}
                        >
                          {expense.description}
                        </div>
                        <span className="text-muted" style={{ fontSize: "11px" }}>
                          {expense.category || "General"}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Group Name */}
                  <td>
                    <div className="font-medium" style={{ fontSize: "13px" }}>
                      {expense.group?.name || "General Group"}
                    </div>
                  </td>

                  {/* Paid By */}
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <InitialAvatar name={payerName} size="xs" />
                      <span style={{ fontSize: "13px" }}>{payerName}</span>
                    </div>
                  </td>

                  {/* Total Amount */}
                  <td>
                    <span className="font-bold" style={{ fontSize: "14px" }}>
                      {formatCurrency(expense.amount)}
                    </span>
                  </td>

                  {/* You Owe / Get */}
                  <td>
                    {status && (
                      <div className="flex flex-col">
                        <span
                          style={{
                            fontSize: "11px",
                            color:
                              status.type === "get"
                                ? "var(--success)"
                                : status.type === "owe"
                                ? "var(--danger)"
                                : "var(--text-muted)",
                            fontWeight: 500,
                          }}
                        >
                          {status.label}
                        </span>
                        <span
                          className="font-bold"
                          style={{
                            fontSize: "13px",
                            color:
                              status.type === "get"
                                ? "var(--success)"
                                : status.type === "owe"
                                ? "var(--danger)"
                                : "var(--text-muted)",
                          }}
                        >
                          {status.amount > 0 ? formatCurrency(status.amount) : "—"}
                        </span>
                      </div>
                    )}
                  </td>

                  {/* Date */}
                  <td>
                    <div className="text-muted" style={{ fontSize: "12px", whiteSpace: "nowrap" }}>
                      {formatDate(expense.createdAt)}
                    </div>
                  </td>

                  {/* Actions */}
                  <td>
                    <div className="flex items-center gap-1">
                      <button
                        className="btn-icon-only text-muted hover:text-primary"
                        title="View Expense Details"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedExpense(expense);
                          setViewModalOpen(true);
                        }}
                      >
                        <Eye size={16} />
                      </button>

                      {onEditExpense && (
                        <button
                          className="btn-icon-only text-muted hover:text-primary"
                          title="Edit Expense"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditExpense(expense);
                          }}
                        >
                          <Edit3 size={16} />
                        </button>
                      )}

                      {onDeleteExpense && (
                        <button
                          className="btn-icon-only text-muted"
                          title="Delete Expense"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteExpense(expense._id || expense.id);
                          }}
                          style={{ color: "var(--text-subtle)" }}
                          onMouseEnter={(e) => (e.currentTarget.style.color = "var(--danger)")}
                          onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-subtle)")}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* View Expense Modal */}
      {viewModalOpen && selectedExpense && (
        <ViewExpenseModal
          isOpen={viewModalOpen}
          onClose={() => {
            setViewModalOpen(false);
            setSelectedExpense(null);
          }}
          expense={selectedExpense}
          currentUserId={currentUserId}
          onDeleteExpense={onDeleteExpense}
          onEditExpense={onEditExpense}
        />
      )}
    </div>
  );
};

export default ExpenseTable;
