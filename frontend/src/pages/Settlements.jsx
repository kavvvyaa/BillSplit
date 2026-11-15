import React, { useState, useEffect } from "react";
import { getUserGroups } from "../api/groups";
import { getGroupSummary, getMyExpenses, deleteExpense } from "../api/expenses";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useNotification } from "../context/NotificationContext";
import InitialAvatar from "../components/common/InitialAvatar";
import Modal from "../components/common/Modal";
import SettleUpModal from "../components/group/SettleUpModal";
import ViewSettlementModal from "../components/group/ViewSettlementModal";
import EditSettlementModal from "../components/group/EditSettlementModal";
import {
  ArrowLeftRight,
  CreditCard,
  RotateCw,
  HelpCircle,
  Zap,
  CheckCircle2,
  Receipt,
  ArrowRight,
  MoreVertical,
  Calendar,
  Eye,
  Edit2,
  Trash2,
  Check,
  Tag,
} from "lucide-react";

const Settlements = () => {
  const { user } = useAuth();
  const { formatCurrency, currencySymbol } = useTheme();
  const { showSuccess, showError } = useNotification();

  const [groups, setGroups] = useState([]);
  const [selectedGroupId, setSelectedGroupId] = useState("all");
  const [settlements, setSettlements] = useState([]);
  const [balances, setBalances] = useState([]);
  const [allTransactions, setAllTransactions] = useState([]);
  const [settlementHistory, setSettlementHistory] = useState([]);
  const [activeTab, setActiveTab] = useState("overview"); // 'overview' | 'transactions' | 'history'
  const [loading, setLoading] = useState(true);

  // Active dropdown menu for 3-dots
  const [activeMenuId, setActiveMenuId] = useState(null);

  // Modals state
  const [settleModalOpen, setSettleModalOpen] = useState(false);
  const [selectedSettlement, setSelectedSettlement] = useState(null);
  const [selectedDetailSettlement, setSelectedDetailSettlement] = useState(null);

  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewingSettlement, setViewingSettlement] = useState(null);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingSettlement, setEditingSettlement] = useState(null);

  const currentUserId = (user?._id || user?.id)?.toString();

  useEffect(() => {
    fetchSettlementData();
  }, []);

  // Close menus on outside click
  useEffect(() => {
    const handleClickOutside = () => setActiveMenuId(null);
    window.addEventListener("click", handleClickOutside);
    return () => window.removeEventListener("click", handleClickOutside);
  }, []);

  const fetchSettlementData = async () => {
    try {
      setLoading(true);
      const [groupRes, expRes] = await Promise.all([
        getUserGroups(),
        getMyExpenses(),
      ]);

      const userGroups = groupRes.groups || [];
      setGroups(userGroups);

      const expenses = expRes.expenses || [];
      setAllTransactions(expenses);

      // Filter settlement history strictly by structured attributes
      const history = expenses.filter(
        (e) => e.category === "Settlement" || e.isSettlement === true
      );
      setSettlementHistory(history);

      // Fetch canonical group summary for each group to aggregate whoOwesWhom and balances
      await computeCanonicalBalancesAndDebts(userGroups, selectedGroupId);
    } catch (err) {
      console.error("Error fetching settlements:", err);
      showError("Failed to load settlements data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (groups.length > 0) {
      computeCanonicalBalancesAndDebts(groups, selectedGroupId);
    }
  }, [selectedGroupId]);

  const computeCanonicalBalancesAndDebts = async (userGroups, activeGroupId = selectedGroupId) => {
    try {
      const targetGroups = activeGroupId === "all"
        ? userGroups
        : userGroups.filter((g) => (g._id || g.id).toString() === activeGroupId);

      const overallBalancesMap = {};
      const allCalculatedSettlements = [];

      for (const group of targetGroups) {
        const gId = (group._id || group.id).toString();
        try {
          const summary = await getGroupSummary(gId);
          const groupBalances = summary.balances || [];
          const groupSettlements = summary.settlements || [];

          for (const b of groupBalances) {
            const mId = (b.userId?._id || b.userId)?.toString();
            if (mId) {
              if (!overallBalancesMap[mId]) {
                overallBalancesMap[mId] = {
                  userId: mId,
                  userName: b.userName || "Member",
                  userEmail: b.userEmail || "",
                  balance: 0,
                };
              }
              overallBalancesMap[mId].balance += Number(b.balance || 0);
            }
          }

          for (const s of groupSettlements) {
            allCalculatedSettlements.push({
              groupName: group.name,
              groupId: group._id,
              from: s.from,
              fromName: s.fromName || (typeof s.from === "object" ? s.from.name : null),
              to: s.to,
              toName: s.toName || (typeof s.to === "object" ? s.to.name : null),
              amount: s.amount,
              forText: s.forText || s.expenseName || group.name,
              relatedExpenseId: s.relatedExpenseId || null,
              relatedExpenseIds: s.relatedExpenseIds || [],
              contributingExpenses: s.contributingExpenses || [],
            });
          }
        } catch (err) {
          console.error(`Failed to fetch summary for group ${gId}:`, err);
        }
      }

      if (currentUserId && !overallBalancesMap[currentUserId]) {
        overallBalancesMap[currentUserId] = {
          userId: currentUserId,
          userName: user?.name || "You",
          userEmail: user?.email || "",
          balance: 0,
        };
      }

      const memberList = Object.values(overallBalancesMap).map((m) => ({
        ...m,
        balance: Number(m.balance.toFixed(2)),
      }));

      memberList.sort((a, b) => {
        if (a.userId === currentUserId) return -1;
        if (b.userId === currentUserId) return 1;
        return Math.abs(b.balance) - Math.abs(a.balance);
      });

      setBalances(memberList);
      setSettlements(allCalculatedSettlements);
    } catch (err) {
      console.error("Error computing canonical balances:", err);
    }
  };

  const handleOptimizeAgain = () => {
    showSuccess("Settlements re-calculated with minimum cash transactions!");
    fetchSettlementData();
  };

  const handleOpenSettleModal = (settlement = null) => {
    setSelectedSettlement(settlement);
    setSettleModalOpen(true);
  };

  const handleViewDetails = (settlement, e) => {
    if (e) e.stopPropagation();
    setViewingSettlement(settlement);
    setViewModalOpen(true);
    setActiveMenuId(null);
  };

  const handleEditSettlement = (settlement, e) => {
    if (e) e.stopPropagation();
    setEditingSettlement(settlement);
    setEditModalOpen(true);
    setActiveMenuId(null);
  };

  const handleDeleteSettlement = async (settlement, e) => {
    if (e) e.stopPropagation();
    setActiveMenuId(null);

    const payer = settlement.payers?.[0]?.user?.name || settlement.from?.name || "Payer";
    const receiver = settlement.splits?.[0]?.user?.name || settlement.to?.name || "Receiver";

    if (
      !window.confirm(
        `Delete this settlement of ${formatCurrency(settlement.amount)} between ${payer} and ${receiver}? Group balances will be restored.`
      )
    ) {
      return;
    }

    try {
      await deleteExpense(settlement._id);
      showSuccess("Settlement deleted successfully");
      fetchSettlementData();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to delete settlement");
    }
  };

  const totalToSettle = settlements.reduce(
    (sum, s) => sum + Number(s.amount || 0),
    0
  );

  const getSettlementExpenseName = (t) => {
    if (t.relatedExpenseId?.description) return t.relatedExpenseId.description;
    if (t.relatedExpenseName) return t.relatedExpenseName;
    if (t.expenseName) return t.expenseName;
    return "General Settlement";
  };

  const getSettlementTitle = (t) => {
    const payer = t.payers?.[0]?.user?.name || t.from?.name || "Payer";
    const receiver = t.splits?.[0]?.user?.name || t.to?.name || "Receiver";
    if (t.category === "Settlement" || t.isSettlement) {
      return `${payer} paid ${receiver}`;
    }
    return t.description;
  };

  return (
    <div className="settlements-page">
      {/* Top Bar Header & Action */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="font-bold text-main" style={{ fontSize: "22px" }}>
            Settlements
          </h2>
          <p className="text-muted" style={{ fontSize: "13px" }}>
            Settle up and clear all dues with optimal transactions
          </p>
        </div>

        <button
          className="btn btn-primary"
          onClick={() => handleOpenSettleModal()}
        >
          <ArrowLeftRight size={16} />
          <span>Settle Up</span>
        </button>
      </div>

      {/* Tabs (Overview | All Transactions | Settlement History) */}
      <div className="tab-group">
        <button
          className={`tab-btn ${activeTab === "overview" ? "active" : ""}`}
          onClick={() => setActiveTab("overview")}
        >
          Overview
        </button>
        <button
          className={`tab-btn ${activeTab === "transactions" ? "active" : ""}`}
          onClick={() => setActiveTab("transactions")}
        >
          All Transactions ({allTransactions.length})
        </button>
        <button
          className={`tab-btn ${activeTab === "history" ? "active" : ""}`}
          onClick={() => setActiveTab("history")}
        >
          Settlement History ({settlementHistory.length})
        </button>
      </div>

      {/* ========================================================
          TAB 1: OVERVIEW
         ======================================================== */}
      {activeTab === "overview" && (
        <div className="flex flex-col gap-6">
          <div className="dashboard-grid">
            {/* Left Column: Who Owes Whom? */}
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Who owes whom?</h3>
                  <p className="card-subtitle">
                    Simplified settlement suggestions to clear all dues.
                  </p>
                </div>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={handleOptimizeAgain}
                >
                  <RotateCw size={13} />
                  <span>Optimize Again</span>
                </button>
              </div>

              {settlements.length === 0 ? (
                <div className="text-center py-10 text-muted">
                  <CheckCircle2
                    size={40}
                    color="var(--success)"
                    style={{ margin: "0 auto 8px" }}
                  />
                  <h4>All dues cleared!</h4>
                  <p style={{ fontSize: "13px" }}>
                    You and your groups have no pending settlements.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {settlements.map((s, idx) => {
                    const fromName = s.from?.name || "Member";
                    const toName = s.to?.name || "Member";
                    const isFromMe = (s.from?._id || s.from)?.toString() === currentUserId;
                    const isToMe = (s.to?._id || s.to)?.toString() === currentUserId;

                    return (
                      <div key={idx} className="settlement-card">
                        <div className="settlement-party">
                          <InitialAvatar name={fromName} size="sm" />
                          <span className="font-semibold" style={{ fontSize: "13px" }}>
                            {fromName} {isFromMe && "(You)"}
                          </span>
                        </div>

                        <div className="settlement-arrow">
                          <span>pays</span>
                          <div className="settlement-arrow-line" />
                        </div>

                        <div className="settlement-party">
                          <InitialAvatar name={toName} size="sm" />
                          <span className="font-semibold" style={{ fontSize: "13px" }}>
                            {toName} {isToMe && "(You)"}
                          </span>
                        </div>

                        <div className="flex flex-col items-end">
                          <div className="settlement-amount font-bold text-main" style={{ fontSize: "15px" }}>
                            {formatCurrency(s.amount)}
                          </div>
                          {s.forText && (
                            <div className="text-muted" style={{ fontSize: "11px", marginTop: "2px" }}>
                              For: <span className="font-semibold text-main">{s.forText}</span>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {s.contributingExpenses && s.contributingExpenses.length > 1 && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ fontSize: "12px", padding: "4px 8px" }}
                              onClick={() => setSelectedDetailSettlement(s)}
                            >
                              View Details
                            </button>
                          )}

                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => handleOpenSettleModal(s)}
                          >
                            Settle
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Column: Member Balances */}
            <div className="flex flex-col gap-6">
              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Member Balances</h3>
                    <p className="card-subtitle">Current net balances across members</p>
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  {balances.map((m) => {
                    const isMe = m.userId === currentUserId;
                    const isOwed = m.balance > 0.01;
                    const owes = m.balance < -0.01;

                    return (
                      <div
                        key={m.userId}
                        className="flex justify-between items-center p-3 rounded-lg"
                        style={{ backgroundColor: "var(--bg-subtle)" }}
                      >
                        <div className="flex items-center gap-2">
                          <InitialAvatar name={m.userName} size="xs" />
                          <div>
                            <span className="font-semibold text-main" style={{ fontSize: "13px" }}>
                              {m.userName} {isMe && "(You)"}
                            </span>
                            <div className="text-muted" style={{ fontSize: "11px" }}>
                              {isOwed ? "gets back" : owes ? "owes group" : "settled up"}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`font-bold ${
                            isOwed
                              ? "text-success"
                              : owes
                              ? "text-danger"
                              : "text-muted"
                          }`}
                          style={{ fontSize: "14px" }}
                        >
                          {isOwed
                            ? `+${formatCurrency(m.balance)}`
                            : owes
                            ? `-${formatCurrency(Math.abs(m.balance))}`
                            : `${currencySymbol}0.00`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 2: ALL TRANSACTIONS
         ======================================================== */}
      {activeTab === "transactions" && (
        <div className="card">
          <h3 className="card-title mb-4">All Group Transactions</h3>
          <div className="flex flex-col gap-3">
            {allTransactions.length === 0 ? (
              <div className="text-center py-10 text-muted">
                <Receipt size={36} style={{ margin: "0 auto 8px" }} />
                <p>No transactions recorded yet.</p>
              </div>
            ) : (
              allTransactions.map((t) => {
                const isSettlement = t.category === "Settlement" || t.isSettlement === true;
                const title = getSettlementTitle(t);
                const groupName = t.group?.name || "Group";

                return (
                  <div
                    key={t._id || t.id}
                    className="flex justify-between items-center p-4 rounded-xl"
                    style={{ backgroundColor: "var(--bg-muted)" }}
                  >
                    <div className="flex items-center gap-3">
                      {isSettlement ? (
                        <div
                          className="settlement-check-icon"
                          style={{ width: "38px", height: "38px" }}
                        >
                          <Check size={18} />
                        </div>
                      ) : (
                        <div
                          style={{
                            width: "38px",
                            height: "38px",
                            borderRadius: "var(--radius-md)",
                            backgroundColor: "var(--primary-light)",
                            color: "var(--primary)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Receipt size={18} />
                        </div>
                      )}

                      <div>
                        <div className="font-semibold text-main" style={{ fontSize: "14px" }}>
                          {title}
                        </div>
                        <div className="text-muted" style={{ fontSize: "12px", marginTop: "2px" }}>
                          Group: {groupName} &bull; {isSettlement ? getSettlementExpenseName(t) : (t.category || "General")}
                        </div>
                      </div>
                    </div>

                    <span className="font-bold text-main" style={{ fontSize: "15px" }}>
                      {formatCurrency(t.amount)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 3: SETTLEMENT HISTORY
         ======================================================== */}
      {activeTab === "history" && (
        <div className="flex flex-col gap-3">
          {settlementHistory.length === 0 ? (
            <div className="card text-center py-12">
              <CheckCircle2
                size={40}
                color="var(--success)"
                style={{ margin: "0 auto 8px" }}
              />
              <h4>No Settlement History</h4>
              <p className="text-muted" style={{ fontSize: "13px", marginTop: "4px" }}>
                When members settle up, completed payments will appear here.
              </p>
              <button
                className="btn btn-primary btn-sm mt-4"
                onClick={() => handleOpenSettleModal()}
              >
                Record First Settlement
              </button>
            </div>
          ) : (
            settlementHistory.map((s) => {
              const payerName =
                s.payers?.[0]?.user?.name || s.settlements?.[0]?.from?.name || s.from?.name || "Payer";
              const receiverName =
                s.splits?.[0]?.user?.name || s.settlements?.[0]?.to?.name || s.to?.name || "Receiver";
              const title = `${payerName} paid ${receiverName}`;
              const dateFormatted = new Date(s.createdAt || Date.now()).toLocaleString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                hour12: true,
              });

              return (
                <div key={s._id} className="settlement-history-card">
                  {/* Left Icon & Clean Title */}
                  <div className="flex items-center gap-3">
                    <div className="settlement-check-icon">
                      <Check size={20} />
                    </div>
                    <div className="settlement-history-title">{title}</div>
                  </div>

                  {/* Right Section: Amount, Date, Completed Badge, 3-dots */}
                  <div className="settlement-history-right">
                    <span className="settlement-history-amount">
                      {formatCurrency(s.amount)}
                    </span>

                    <div className="settlement-history-date">
                      <Calendar size={15} />
                      <span>{dateFormatted}</span>
                    </div>

                    <span className="badge badge-success">Completed</span>

                    {/* 3-dots Menu Button */}
                    <div
                      style={{ position: "relative" }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        className="btn-icon-only text-muted"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuId(activeMenuId === s._id ? null : s._id);
                        }}
                        aria-label="Settlement actions"
                        title="Options"
                      >
                        <MoreVertical size={18} />
                      </button>

                      {/* Dropdown Options */}
                      {activeMenuId === s._id && (
                        <div
                          className="card"
                          style={{
                            position: "absolute",
                            right: 0,
                            top: "36px",
                            width: "190px",
                            padding: "6px",
                            zIndex: 40,
                            boxShadow: "var(--shadow-lg)",
                          }}
                        >
                          <button
                            className="nav-item w-full text-left"
                            style={{ padding: "8px 10px", fontSize: "13px" }}
                            onClick={(e) => handleViewDetails(s, e)}
                          >
                            <Eye size={15} />
                            <span>View Details</span>
                          </button>

                          <button
                            className="nav-item w-full text-left"
                            style={{ padding: "8px 10px", fontSize: "13px" }}
                            onClick={(e) => handleEditSettlement(s, e)}
                          >
                            <Edit2 size={15} />
                            <span>Edit Settlement</span>
                          </button>

                          <button
                            className="nav-item w-full text-left text-danger"
                            style={{ padding: "8px 10px", fontSize: "13px" }}
                            onClick={(e) => handleDeleteSettlement(s, e)}
                          >
                            <Trash2 size={15} />
                            <span>Delete Settlement</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Settle Up Modal */}
      {settleModalOpen && (
        <SettleUpModal
          isOpen={settleModalOpen}
          onClose={() => {
            setSettleModalOpen(false);
            setSelectedSettlement(null);
          }}
          groupId={selectedSettlement?.groupId || groups[0]?._id}
          groupMembers={
            groups.find((g) => g._id === (selectedSettlement?.groupId || groups[0]?._id))
              ?.members || balances
          }
          defaultPayerId={selectedSettlement?.from?._id || selectedSettlement?.from}
          defaultReceiverId={selectedSettlement?.to?._id || selectedSettlement?.to}
          defaultAmount={selectedSettlement?.amount}
          defaultExpenseId={selectedSettlement?.relatedExpenseId}
          onSettled={() => {
            fetchSettlementData();
          }}
        />
      )}

      {/* View Settlement Modal */}
      {viewModalOpen && (
        <ViewSettlementModal
          isOpen={viewModalOpen}
          onClose={() => {
            setViewModalOpen(false);
            setViewingSettlement(null);
          }}
          settlement={viewingSettlement}
          onEdit={(s) => {
            setEditingSettlement(s);
            setEditModalOpen(true);
          }}
          onDelete={(s) => handleDeleteSettlement(s)}
        />
      )}

      {/* Edit Settlement Modal */}
      {editModalOpen && (
        <EditSettlementModal
          isOpen={editModalOpen}
          onClose={() => {
            setEditModalOpen(false);
            setEditingSettlement(null);
          }}
          settlement={editingSettlement}
          groupMembers={
            groups.find(
              (g) =>
                g._id ===
                (editingSettlement?.group?._id ||
                  editingSettlement?.group ||
                  groups[0]?._id)
            )?.members || balances
          }
          onUpdated={() => {
            fetchSettlementData();
          }}
        />
      )}

      {/* Contributing Expenses Details Modal */}
      {selectedDetailSettlement && (
        <Modal
          isOpen={!!selectedDetailSettlement}
          onClose={() => setSelectedDetailSettlement(null)}
          title="Debt Breakdown & Contributing Expenses"
          footer={
            <div className="flex justify-between items-center w-full">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedDetailSettlement(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  const s = selectedDetailSettlement;
                  setSelectedDetailSettlement(null);
                  handleOpenSettleModal(s);
                }}
              >
                Settle This Debt ({formatCurrency(selectedDetailSettlement.amount)})
              </button>
            </div>
          }
        >
          <div className="flex flex-col gap-4">
            <div
              className="p-3 rounded-lg flex justify-between items-center"
              style={{ backgroundColor: "var(--bg-subtle)" }}
            >
              <div>
                <span className="font-semibold text-main">
                  {selectedDetailSettlement.fromName || "Member"} pays {selectedDetailSettlement.toName || "Member"}
                </span>
                <div className="text-muted" style={{ fontSize: "12px" }}>
                  Aggregated across {selectedDetailSettlement.contributingExpenses?.length || 0} expenses
                </div>
              </div>
              <span className="font-extrabold text-primary" style={{ fontSize: "16px" }}>
                {formatCurrency(selectedDetailSettlement.amount)}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-semibold text-main" style={{ fontSize: "13px" }}>
                Contributing Expenses:
              </span>
              {(selectedDetailSettlement.contributingExpenses || []).map((cExp, cIdx) => (
                <div
                  key={cIdx}
                  className="flex justify-between items-center p-2 rounded-lg"
                  style={{ backgroundColor: "var(--bg-card)", border: "1px solid var(--border-color)" }}
                >
                  <div className="flex flex-col">
                    <span className="font-semibold text-main" style={{ fontSize: "13px" }}>
                      {cExp.description}
                    </span>
                    {cExp.date && (
                      <span className="text-muted" style={{ fontSize: "11px" }}>
                        {new Date(cExp.date).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    )}
                  </div>
                  <span className="font-bold text-main" style={{ fontSize: "13px" }}>
                    Share: {formatCurrency(cExp.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default Settlements;
