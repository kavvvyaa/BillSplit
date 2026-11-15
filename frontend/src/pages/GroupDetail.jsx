import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { getGroupById, removeMember } from "../api/groups";
import {
  getGroupSummary,
  getGroupExpenses,
  getGroupAnalytics,
  getGroupReport,
  deleteExpense,
} from "../api/expenses";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useNotification } from "../context/NotificationContext";
import InitialAvatar from "../components/common/InitialAvatar";
import ExpenseTable from "../components/expense/ExpenseTable";
import DonutChart from "../components/charts/DonutChart";
import SettleUpModal from "../components/group/SettleUpModal";
import AddMemberModal from "../components/group/AddMemberModal";
import EditGroupModal from "../components/group/EditGroupModal";
import EditExpenseModal from "../components/expense/EditExpenseModal";
import { copyToClipboard } from "../utils/clipboard";
import { getGroupEmoji } from "./Groups";
import {
  ArrowLeft,
  UserPlus,
  Copy,
  Check,
  Plus,
  Users,
  CreditCard,
  Trash2,
  Receipt,
  FileText,
  PieChart,
  Edit3,
  Download,
} from "lucide-react";

const GroupDetail = () => {
  const { id: groupId } = useParams();
  const { user } = useAuth();
  const { formatCurrency } = useTheme();
  const { showSuccess, showError } = useNotification();
  const navigate = useNavigate();

  const [group, setGroup] = useState(null);
  const [summaryData, setSummaryData] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [reportData, setReportData] = useState(null);
  const [activeTab, setActiveTab] = useState("summary");
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);

  // Modals
  const [settleModalOpen, setSettleModalOpen] = useState(false);
  const [addMemberModalOpen, setAddMemberModalOpen] = useState(false);
  const [editGroupModalOpen, setEditGroupModalOpen] = useState(false);
  const [editExpenseModalOpen, setEditExpenseModalOpen] = useState(false);
  const [selectedExpenseToEdit, setSelectedExpenseToEdit] = useState(null);
  const [selectedSettlement, setSelectedSettlement] = useState(null);

  const handleEditExpense = (expense) => {
    setSelectedExpenseToEdit(expense);
    setEditExpenseModalOpen(true);
  };

  useEffect(() => {
    fetchGroupDetails();
  }, [groupId]);

  const fetchGroupDetails = async () => {
    try {
      setLoading(true);
      const [groupRes, sumRes, expRes] = await Promise.all([
        getGroupById(groupId),
        getGroupSummary(groupId),
        getGroupExpenses(groupId),
      ]);

      setGroup(groupRes.group);
      setSummaryData(sumRes);
      const regularExpenses = (expRes.expenses || []).filter(
        (e) => e.category !== "Settlement" && !e.isSettlement
      );
      setExpenses(regularExpenses);
    } catch (err) {
      console.error(err);
      showError("Failed to load group details");
    } finally {
      setLoading(false);
    }
  };

  const loadAnalytics = async () => {
    try {
      const data = await getGroupAnalytics(groupId);
      setAnalyticsData(data);
    } catch (err) {
      console.error(err);
    }
  };

  const loadReport = async () => {
    try {
      const data = await getGroupReport(groupId);
      setReportData(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === "analytics" && !analyticsData) loadAnalytics();
    if (tab === "report" && !reportData) loadReport();
  };

  const handleCopyInviteCode = async () => {
    const code = group?.inviteCode || group?._id?.slice(-6).toUpperCase();
    if (!code) return;
    const ok = await copyToClipboard(code);
    if (ok) {
      setCopiedCode(true);
      showSuccess(`Invite code ${code} copied!`);
      setTimeout(() => setCopiedCode(false), 2500);
    } else {
      showError("Could not copy to clipboard");
    }
  };

  const handleDeleteExpense = async (expenseId) => {
    if (!window.confirm("Are you sure you want to delete this expense?")) return;
    try {
      await deleteExpense(expenseId);
      showSuccess("Expense deleted");
      fetchGroupDetails();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to delete expense");
    }
  };

  const handleRemoveMember = async (memberId, memberName) => {
    if (!window.confirm(`Remove ${memberName} from this group?`)) return;
    try {
      await removeMember(groupId, memberId);
      showSuccess(`${memberName} removed from group`);
      fetchGroupDetails();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to remove member");
    }
  };

  const handleSettleSuggestion = (settlement) => {
    setSelectedSettlement(settlement);
    setSettleModalOpen(true);
  };

  // Compute user's net balance in this group
  const getUserNetBalance = () => {
    if (!summaryData?.balances || !user) return 0;
    const currentUserId = (user._id || user.id).toString();
    const balanceEntry = summaryData.balances.find(
      (b) => b.userId?.toString() === currentUserId
    );
    return balanceEntry ? balanceEntry.balance : 0;
  };

  const isCreator =
    (group?.createdBy?._id || group?.createdBy)?.toString() ===
    (user?._id || user?.id)?.toString();

  const userNetBalance = getUserNetBalance();
  const inviteCodeToShow = group?.inviteCode || group?._id?.slice(-6).toUpperCase() || "CODE";

  if (loading) {
    return <div className="text-center py-16 text-muted">Loading group details...</div>;
  }

  if (!group) {
    return (
      <div className="card text-center py-12">
        <h3>Group not found</h3>
        <button className="btn btn-primary mt-4" onClick={() => navigate("/groups")}>
          Back to Groups
        </button>
      </div>
    );
  }

  return (
    <div className="group-detail-page">
      {/* Header Banner */}
      <div className="group-detail-header">
        <div className="flex items-center gap-4">
          <button
            className="btn-icon-only text-muted"
            onClick={() => navigate("/groups")}
            aria-label="Back to groups"
          >
            <ArrowLeft size={20} />
          </button>

          <div className="group-icon-badge">
            {getGroupEmoji(group.category, group.name)}
          </div>

          <div>
            <div className="flex items-center gap-3">
              <h2 className="font-bold text-main" style={{ fontSize: "22px" }}>
                {group.name}
              </h2>
              <span className="badge badge-neutral">
                <Users size={12} /> {group.members?.length || 1} members
              </span>
            </div>
            {group.description && (
              <p className="text-muted" style={{ fontSize: "13px", marginTop: "2px" }}>
                {group.description}
              </p>
            )}
          </div>
        </div>

        {/* Right Header Actions */}
        <div className="flex items-center gap-3">
          {/* Edit Group button */}
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => setEditGroupModalOpen(true)}
            title="Edit Group Details"
          >
            <Edit3 size={15} />
            <span>Edit Group</span>
          </button>

          {/* Invite Code Pill */}
          <button className="invite-code-pill" onClick={handleCopyInviteCode} title="Click to copy invite code">
            <span>Invite: {inviteCodeToShow}</span>
            {copiedCode ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
          </button>

          {/* Invite Members button (creator only) */}
          {((group.createdBy?._id || group.createdBy)?.toString() === (user?._id || user?.id)?.toString()) ? (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setAddMemberModalOpen(true)}
            >
              <UserPlus size={15} />
              <span>Invite Members</span>
            </button>
          ) : (
            <button
              className="btn btn-secondary btn-sm opacity-60 cursor-not-allowed"
              disabled
              title="Only the group creator can add members"
            >
              <UserPlus size={15} />
              <span>Creator Only</span>
            </button>
          )}

          <Link
            to="/expenses/new"
            state={{ defaultGroupId: group._id }}
            className="btn btn-primary btn-sm"
          >
            <Plus size={15} />
            <span>Add Expense</span>
          </Link>
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="tab-group">
        <button
          className={`tab-btn ${activeTab === "summary" ? "active" : ""}`}
          onClick={() => handleTabChange("summary")}
        >
          Summary
        </button>
        <button
          className={`tab-btn ${activeTab === "expenses" ? "active" : ""}`}
          onClick={() => handleTabChange("expenses")}
        >
          Expenses ({expenses.length})
        </button>
        <button
          className={`tab-btn ${activeTab === "members" ? "active" : ""}`}
          onClick={() => handleTabChange("members")}
        >
          Members ({group.members?.length || 1})
        </button>
        <button
          className={`tab-btn ${activeTab === "settlements" ? "active" : ""}`}
          onClick={() => handleTabChange("settlements")}
        >
          Settlements ({summaryData?.settlements?.length || 0})
        </button>
        <button
          className={`tab-btn ${activeTab === "analytics" ? "active" : ""}`}
          onClick={() => handleTabChange("analytics")}
        >
          Analytics
        </button>
        <button
          className={`tab-btn ${activeTab === "report" ? "active" : ""}`}
          onClick={() => handleTabChange("report")}
        >
          Report
        </button>
      </div>

      {/* ========================================================
          TAB 1: SUMMARY (Exact layout as Page 9 in UI PDF)
         ======================================================== */}
      {activeTab === "summary" && (
        <div>
          {/* Group Overview Stats 3 Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "18px", marginBottom: "24px" }}>
            <div className="stat-card">
              <div className="stat-info">
                <span className="stat-label">Total Expenses</span>
                <span className="stat-value">{formatCurrency(summaryData?.totalExpenses || 0)}</span>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-info">
                <span className="stat-label">Total Paid</span>
                <span className="stat-value">{formatCurrency(summaryData?.totalExpenses || 0)}</span>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-info">
                <span className="stat-label">Your Net Balance</span>
                <span
                  className={`stat-value ${
                    userNetBalance > 0
                      ? "text-success"
                      : userNetBalance < 0
                      ? "text-danger"
                      : "text-muted"
                  }`}
                >
                  {userNetBalance > 0 ? "+" : ""}
                  {formatCurrency(userNetBalance)}
                </span>
                <span
                  className={`stat-badge ${
                    userNetBalance > 0
                      ? "badge-success"
                      : userNetBalance < 0
                      ? "badge-danger"
                      : "badge-neutral"
                  }`}
                >
                  {userNetBalance > 0
                    ? "You are owed"
                    : userNetBalance < 0
                    ? "You owe"
                    : "All settled up"}
                </span>
              </div>
            </div>
          </div>

          {/* 2-Column Split: Recent Expenses on left, Balances & Settlement Suggestions on right */}
          <div className="dashboard-grid">
            {/* Left Column: Recent Expenses */}
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Recent Expenses</h3>
                  <p className="card-subtitle">Expenses in {group.name}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    className="btn btn-outline btn-sm"
                    onClick={() => handleTabChange("expenses")}
                  >
                    View all &rarr;
                  </button>
                  <Link
                    to="/expenses/new"
                    state={{ defaultGroupId: group._id }}
                    className="btn btn-primary btn-sm"
                  >
                    <Plus size={14} />
                    <span>Add Expense</span>
                  </Link>
                </div>
              </div>

              <ExpenseTable
                expenses={expenses.slice(0, 5)}
                currentUserId={user?._id || user?.id}
                onDeleteExpense={handleDeleteExpense}
                onEditExpense={handleEditExpense}
              />
            </div>

            {/* Right Column: Balances & Settlement Suggestions */}
            <div className="flex flex-col gap-6">
              {/* Balances Card */}
              <div className="card">
                <div className="card-header">
                  <h3 className="card-title">Balances</h3>
                  <span className="badge badge-neutral" style={{ fontSize: "11px" }}>
                    Group Balances
                  </span>
                </div>

                <div className="flex flex-col">
                  {summaryData?.balances?.map((b) => {
                    const member = group.members?.find(
                      (m) => (m._id || m.id || m).toString() === b.userId?.toString()
                    );
                    const memberName = member?.name || "Member";
                    const isCurrent = (user?._id || user?.id)?.toString() === b.userId?.toString();

                    return (
                      <div key={b.userId} className="balance-item">
                        <div className="balance-user-info">
                          <InitialAvatar name={memberName} size="sm" />
                          <div>
                            <div className="balance-name">
                              {memberName} {isCurrent && "(You)"}
                            </div>
                            <div className="balance-subtext">
                              {b.balance > 0
                                ? "You are owed"
                                : b.balance < 0
                                ? "You owe"
                                : "All settled up"}
                            </div>
                          </div>
                        </div>

                        <span
                          className={
                            b.balance > 0
                              ? "balance-amount-get"
                              : b.balance < 0
                              ? "balance-amount-owe"
                              : "balance-amount-settled"
                          }
                        >
                          {b.balance > 0 ? "+" : ""}
                          {formatCurrency(b.balance)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Settlement Suggestions Card */}
              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Settlement Suggestions</h3>
                    <p className="card-subtitle">Simplest transactions to clear all dues</p>
                  </div>
                </div>

                {(!summaryData?.settlements || summaryData.settlements.length === 0) ? (
                  <div className="text-center py-4 text-muted" style={{ fontSize: "13px" }}>
                    ✨ All balances are settled up!
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {summaryData.settlements.map((s, idx) => {
                      const fromName = s.from?.name || "Member";
                      const toName = s.to?.name || "Member";

                      return (
                        <div
                          key={idx}
                          className="flex justify-between items-center p-3 rounded-lg"
                          style={{ backgroundColor: "var(--bg-muted)" }}
                        >
                          <div className="flex items-center gap-2" style={{ fontSize: "13px" }}>
                            <span className="font-semibold">{fromName}</span>
                            <span className="text-muted" style={{ fontSize: "11px" }}>pays</span>
                            <span className="font-semibold">{toName}</span>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="font-bold text-primary" style={{ fontSize: "14px" }}>
                              {formatCurrency(s.amount)}
                            </span>
                            <button
                              className="btn btn-primary btn-sm"
                              style={{ padding: "4px 8px", fontSize: "11px" }}
                              onClick={() =>
                                handleSettleSuggestion({
                                  fromId: s.from?._id || s.from,
                                  toId: s.to?._id || s.to,
                                  amount: s.amount,
                                })
                              }
                            >
                              Settle
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    <button
                      className="btn btn-primary w-full mt-2"
                      onClick={() => setSettleModalOpen(true)}
                    >
                      <CreditCard size={16} />
                      <span>Settle Up Now</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 2: EXPENSES LIST
         ======================================================== */}
      {activeTab === "expenses" && (
        <div>
          <div className="flex justify-between items-center mb-4">
            <h3 className="card-title">All Group Expenses ({expenses.length})</h3>
            <Link
              to="/expenses/new"
              state={{ defaultGroupId: group._id }}
              className="btn btn-primary btn-sm"
            >
              <Plus size={15} />
              <span>Add Expense</span>
            </Link>
          </div>

          <ExpenseTable
            expenses={expenses}
            currentUserId={user?._id || user?.id}
            onDeleteExpense={handleDeleteExpense}
            onEditExpense={handleEditExpense}
          />
        </div>
      )}

      {/* ========================================================
          TAB 3: MEMBERS LIST
         ======================================================== */}
      {activeTab === "members" && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Group Members ({group.members?.length || 1})</h3>
              <p className="card-subtitle">Manage who can split expenses in this group</p>
            </div>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => setAddMemberModalOpen(true)}
            >
              <UserPlus size={15} />
              <span>Add Member</span>
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {group.members?.map((member) => {
              const memberId = member._id || member.id || member;
              const isGroupCreator =
                memberId.toString() ===
                (group.createdBy?._id || group.createdBy)?.toString();
              const isMe = memberId.toString() === (user?._id || user?.id)?.toString();

              return (
                <div
                  key={memberId}
                  className="flex justify-between items-center p-4 rounded-xl"
                  style={{ backgroundColor: "var(--bg-muted)" }}
                >
                  <div className="flex items-center gap-3">
                    <InitialAvatar name={member.name} size="md" />
                    <div>
                      <div className="font-semibold" style={{ fontSize: "14px" }}>
                        {member.name} {isMe && "(You)"}
                      </div>
                      <div className="text-muted" style={{ fontSize: "12px" }}>
                        {member.email}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {isGroupCreator && (
                      <span className="badge badge-primary" style={{ fontSize: "11px" }}>
                        Group Creator
                      </span>
                    )}

                    {isCreator && !isGroupCreator && (
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleRemoveMember(memberId, member.name)}
                      >
                        <Trash2 size={13} />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 4: SETTLEMENTS
         ======================================================== */}
      {activeTab === "settlements" && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Simplified Group Settlements</h3>
              <p className="card-subtitle">
                The minimum number of transactions needed to settle all balances.
              </p>
            </div>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => setSettleModalOpen(true)}
            >
              <CreditCard size={15} />
              <span>Record a Payment</span>
            </button>
          </div>

          {(!summaryData?.settlements || summaryData.settlements.length === 0) ? (
            <div className="text-center py-12 text-muted">
              <Check size={40} color="var(--success)" style={{ margin: "0 auto 8px" }} />
              <h4>No settlements pending!</h4>
              <p style={{ fontSize: "13px" }}>All members are fully settled up in this group.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {summaryData.settlements.map((s, idx) => (
                <div key={idx} className="settlement-card">
                  <div className="settlement-party">
                    <InitialAvatar name={s.from?.name || "Member"} size="md" />
                    <div>
                      <div className="font-semibold">{s.from?.name || "Member"}</div>
                      <div className="text-muted" style={{ fontSize: "11px" }}>Payer</div>
                    </div>
                  </div>

                  <div className="settlement-arrow">
                    <span>pays</span>
                    <div className="settlement-arrow-line" />
                  </div>

                  <div className="settlement-party">
                    <InitialAvatar name={s.to?.name || "Member"} size="md" />
                    <div>
                      <div className="font-semibold">{s.to?.name || "Member"}</div>
                      <div className="text-muted" style={{ fontSize: "11px" }}>Receiver</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="font-bold text-primary" style={{ fontSize: "18px" }}>
                      {formatCurrency(s.amount)}
                    </span>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        handleSettleSuggestion({
                          fromId: s.from?._id || s.from,
                          toId: s.to?._id || s.to,
                          amount: s.amount,
                        })
                      }
                    >
                      Settle
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          TAB 5: ANALYTICS
         ======================================================== */}
      {activeTab === "analytics" && (
        <div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "18px", marginBottom: "24px" }}>
            <div className="stat-card">
              <div className="stat-info">
                <span className="stat-label">Total Spent</span>
                <span className="stat-value">{formatCurrency(analyticsData?.totalExpenses || summaryData?.totalExpenses || 0)}</span>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-info">
                <span className="stat-label">Total Transactions</span>
                <span className="stat-value">{analyticsData?.expenseCount || expenses.length}</span>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-info">
                <span className="stat-label">Average per Expense</span>
                <span className="stat-value">{formatCurrency(analyticsData?.averageExpense || 0)}</span>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="card-title mb-4">Spending by Description</h3>
            {analyticsData?.spendingByDescription && analyticsData.spendingByDescription.length > 0 ? (
              <DonutChart
                data={analyticsData.spendingByDescription.map((item) => ({
                  category: item.description,
                  amount: item.amount,
                }))}
                size={220}
              />
            ) : (
              <p className="text-muted text-center py-6">No spending analytics available yet.</p>
            )}
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 6: REPORT
         ======================================================== */}
      {activeTab === "report" && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Expense Summary Report</h3>
              <p className="card-subtitle">Comprehensive breakdown of all expenses</p>
            </div>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => window.print()}
            >
              <Download size={15} />
              <span>Print / Download</span>
            </button>
          </div>

          <div className="mb-4">
            <p style={{ fontSize: "14px" }}>
              <strong>Group:</strong> {group.name} &bull; <strong>Total:</strong> {formatCurrency(reportData?.totalExpenses || summaryData?.totalExpenses || 0)} &bull; <strong>Count:</strong> {reportData?.expenseCount || expenses.length}
            </p>
          </div>

          <ExpenseTable
            expenses={reportData?.expenses || expenses}
            currentUserId={user?._id || user?.id}
          />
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
          groupId={groupId}
          groupMembers={group.members || []}
          defaultPayerId={selectedSettlement?.fromId || user?._id || user?.id}
          defaultReceiverId={selectedSettlement?.toId}
          defaultAmount={selectedSettlement?.amount}
          onSettled={() => {
            fetchGroupDetails();
          }}
        />
      )}

      {/* Add Member Modal */}
      {addMemberModalOpen && (
        <AddMemberModal
          isOpen={addMemberModalOpen}
          onClose={() => setAddMemberModalOpen(false)}
          groupId={groupId}
          existingMembers={group.members || []}
          onMemberAdded={() => {
            fetchGroupDetails();
          }}
        />
      )}

      {/* Edit Group Modal */}
      {editGroupModalOpen && (
        <EditGroupModal
          isOpen={editGroupModalOpen}
          onClose={() => setEditGroupModalOpen(false)}
          group={group}
          onGroupUpdated={(updatedGroup) => {
            setGroup(updatedGroup);
            fetchGroupDetails();
          }}
        />
      )}

      {/* Edit Expense Modal */}
      {editExpenseModalOpen && selectedExpenseToEdit && (
        <EditExpenseModal
          isOpen={editExpenseModalOpen}
          onClose={() => {
            setEditExpenseModalOpen(false);
            setSelectedExpenseToEdit(null);
          }}
          expense={selectedExpenseToEdit}
          groupMembers={group.members || []}
          onExpenseUpdated={() => {
            fetchGroupDetails();
          }}
        />
      )}
    </div>
  );
};

export default GroupDetail;
