import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { getUserDashboard, getMyExpenses, deleteExpense } from "../api/expenses";
import { getUserGroups } from "../api/groups";
import { useNotification } from "../context/NotificationContext";
import InitialAvatar from "../components/common/InitialAvatar";
import DonutChart from "../components/charts/DonutChart";
import TrendLineChart from "../components/charts/TrendLineChart";
import ExpenseTable from "../components/expense/ExpenseTable";
import SettleUpModal from "../components/group/SettleUpModal";
import CreateGroupModal from "../components/group/CreateGroupModal";
import {
  ArrowUpRight,
  ArrowDownLeft,
  Users,
  Receipt,
  Plus,
  ArrowRight,
  TrendingUp,
  CreditCard,
  CheckCircle2,
} from "lucide-react";

const Dashboard = () => {
  const { user } = useAuth();
  const { formatCurrency } = useTheme();
  const { showSuccess, showError } = useNotification();
  const navigate = useNavigate();

  const [dashboardData, setDashboardData] = useState(null);
  const [recentExpenses, setRecentExpenses] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);

  // Settle modal state
  const [settleModalOpen, setSettleModalOpen] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState(null);
  const [createGroupModalOpen, setCreateGroupModalOpen] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [dashRes, expRes, groupRes] = await Promise.all([
        getUserDashboard(),
        getMyExpenses(),
        getUserGroups(),
      ]);

      setDashboardData(dashRes);
      setRecentExpenses(expRes.expenses?.slice(0, 5) || []);
      setGroups(groupRes.groups || []);
    } catch (err) {
      console.error("Dashboard data load error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteExpense = async (expenseId) => {
    if (!window.confirm("Are you sure you want to delete this expense?")) return;
    try {
      await deleteExpense(expenseId);
      showSuccess("Expense deleted");
      await fetchDashboardData();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to delete expense");
    }
  };

  const handleQuickSettle = (friend) => {
    setSelectedFriend(friend);
    setSettleModalOpen(true);
  };

  const stats = dashboardData?.stats || {
    totalYouOwe: 0,
    totalYouGet: 0,
    totalGroups: groups.length,
    totalExpensesMonth: 0,
  };

  return (
    <div className="dashboard-page">
      {/* 4 Stat Cards */}
      <div className="stats-grid-4">
        {/* You Owe */}
        <div className="stat-card">
          <div className="stat-icon-wrapper stat-icon-danger">
            <ArrowUpRight size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">You owe</span>
            <span className="stat-value text-danger">{formatCurrency(stats.totalYouOwe)}</span>
            <span className="stat-badge badge-danger">
              {stats.totalYouOwe > 0 ? "Pending dues" : "All cleared"}
            </span>
          </div>
        </div>

        {/* You Get */}
        <div className="stat-card">
          <div className="stat-icon-wrapper stat-icon-success">
            <ArrowDownLeft size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">You get</span>
            <span className="stat-value text-success">{formatCurrency(stats.totalYouGet)}</span>
            <span className="stat-badge badge-success">
              {stats.totalYouGet > 0 ? "To receive" : "Settled up"}
            </span>
          </div>
        </div>

        {/* Total Groups */}
        <div className="stat-card">
          <div className="stat-icon-wrapper stat-icon-primary">
            <Users size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Total Groups</span>
            <span className="stat-value">{stats.totalGroups || groups.length}</span>
            <span className="stat-badge badge-primary">Active groups</span>
          </div>
        </div>

        {/* Total Expenses */}
        <div className="stat-card">
          <div className="stat-icon-wrapper stat-icon-warning">
            <Receipt size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Total Expenses</span>
            <span className="stat-value">{formatCurrency(stats.totalExpensesMonth)}</span>
            <span className="stat-badge badge-warning">This month</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Left side Recent Expenses & Actions, Right side Balances & Spending Overview */}
      <div className="dashboard-grid">
        {/* Left Column */}
        <div className="flex flex-col gap-6">
          {/* Recent Expenses Card */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Recent Expenses</h3>
                <p className="card-subtitle">Activity across all your active groups</p>
              </div>
              <div className="flex items-center gap-2">
                <Link to="/expenses" className="btn btn-outline btn-sm">
                  <span>View all</span>
                  <ArrowRight size={14} />
                </Link>
                <Link to="/expenses/new" className="btn btn-primary btn-sm">
                  <Plus size={14} />
                  <span>Add Expense</span>
                </Link>
              </div>
            </div>

            <ExpenseTable
              expenses={recentExpenses}
              currentUserId={user?._id || user?.id}
              onDeleteExpense={handleDeleteExpense}
            />
          </div>

          {/* Quick Group Cards Preview */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Your Groups</h3>
                <p className="card-subtitle">Groups you are actively participating in</p>
              </div>
              <Link to="/groups" className="btn btn-outline btn-sm">
                <span>View all ({groups.length})</span>
                <ArrowRight size={14} />
              </Link>
            </div>

            {groups.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-muted" style={{ fontSize: 13, marginBottom: 12 }}>
                  You haven't joined or created any groups yet.
                </p>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => setCreateGroupModalOpen(true)}
                >
                  <Plus size={14} /> Create Your First Group
                </button>
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 14 }}>
                {groups.slice(0, 3).map((group) => (
                  <div
                    key={group._id}
                    className="card card-hoverable"
                    style={{ padding: "16px", cursor: "pointer" }}
                    onClick={() => navigate(`/groups/${group._id}`)}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className="font-semibold" style={{ fontSize: 14 }}>
                        {group.name}
                      </span>
                      <span className="badge badge-neutral" style={{ fontSize: 11 }}>
                        {group.members?.length || 1} members
                      </span>
                    </div>
                    <div className="flex justify-between items-center mt-3 pt-2" style={{ borderTop: "1px solid var(--border-subtle)" }}>
                      <span className="text-muted" style={{ fontSize: 11 }}>
                        Invite: {group.inviteCode || group._id?.slice(-6).toUpperCase()}
                      </span>
                      <span className="text-primary font-semibold" style={{ fontSize: 12 }}>View &rarr;</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="flex flex-col gap-6">
          {/* Your Balances Card */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Your Balances</h3>
                <p className="card-subtitle">Direct balances with group members</p>
              </div>
              <Link to="/settlements" className="btn btn-outline btn-sm">
                View all &rarr;
              </Link>
            </div>

            <div className="flex flex-col">
              {(() => {
                const currentId = (user?._id || user?.id)?.toString();
                const allFriends = (dashboardData?.friendBalances || []).filter(
                  (f) => f.userId !== currentId && f.name !== user?.name
                );
                const activeFriends = allFriends.filter((f) => f.type !== "settled" && Math.abs(f.amount) > 0.01);

                if (allFriends.length === 0 || activeFriends.length === 0) {
                  return (
                    <div className="text-center py-6 text-muted" style={{ fontSize: 13 }}>
                      <CheckCircle2 size={32} color="var(--success)" style={{ margin: "0 auto 8px" }} />
                      <div className="font-semibold text-main" style={{ fontSize: 14 }}>All settled up!</div>
                      <div>No pending dues with any group members.</div>
                    </div>
                  );
                }

                return activeFriends.map((friend) => (
                  <div key={friend.userId} className="balance-item">
                    <div className="balance-user-info">
                      <InitialAvatar name={friend.name} size="sm" />
                      <div>
                        <div className="balance-name">{friend.name}</div>
                        <div className="balance-subtext">
                          {friend.type === "get"
                            ? `${friend.name} owes you`
                            : friend.type === "owe"
                            ? `You owe ${friend.name}`
                            : "Settled Up"}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={
                          friend.type === "get"
                            ? "balance-amount-get"
                            : friend.type === "owe"
                            ? "balance-amount-owe"
                            : "balance-amount-settled"
                        }
                      >
                        {friend.type === "get" ? "+" : friend.type === "owe" ? "-" : ""}
                        {friend.type === "settled" ? "Settled Up" : formatCurrency(Math.abs(friend.amount))}
                      </span>

                      {friend.type === "owe" && (
                        <button
                          className="btn btn-primary btn-sm"
                          style={{ padding: "4px 8px", fontSize: "11px" }}
                          onClick={() => handleQuickSettle(friend)}
                        >
                          Settle
                        </button>
                      )}
                    </div>
                  </div>
                ));
              })()}
            </div>

            <div className="mt-4 pt-3" style={{ borderTop: "1px solid var(--border-subtle)" }}>
              <Link
                to="/settlements"
                className="btn btn-secondary w-full"
                style={{ fontSize: "13px" }}
              >
                <CreditCard size={15} />
                <span>Settle Up Balances</span>
              </Link>
            </div>
          </div>

          {/* Spending Overview Donut Card */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Spending Overview</h3>
                <p className="card-subtitle">Expenses by category</p>
              </div>
              <span className="badge badge-neutral" style={{ fontSize: 11 }}>This Month</span>
            </div>

            <DonutChart
              data={dashboardData?.categorySpending || []}
              size={180}
              strokeWidth={26}
              centerLabel="Total"
            />

            {/* Category breakdown legend */}
            {dashboardData?.categorySpending && dashboardData.categorySpending.length > 0 && (
              <div className="category-legend-list">
                {dashboardData.categorySpending.map((cat, idx) => (
                  <div key={idx} className="category-legend-item">
                    <div className="legend-dot-label">
                      <span
                        className="legend-dot"
                        style={{
                          backgroundColor:
                            idx === 0
                              ? "#5B46F6"
                              : idx === 1
                              ? "#10B981"
                              : idx === 2
                              ? "#F59E0B"
                              : idx === 3
                              ? "#EC4899"
                              : "#64748B",
                        }}
                      />
                      <span>{cat.category}</span>
                    </div>
                    <span className="font-semibold">{formatCurrency(cat.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Settle Modal */}
      {settleModalOpen && (
        <SettleUpModal
          isOpen={settleModalOpen}
          onClose={() => setSettleModalOpen(false)}
          groupId={groups[0]?._id}
          groupMembers={groups[0]?.members || []}
          defaultPayerId={user?._id || user?.id}
          defaultReceiverId={selectedFriend?.userId}
          defaultAmount={selectedFriend ? Math.abs(selectedFriend.amount) : ""}
          onSettled={() => {
            fetchDashboardData();
          }}
        />
      )}

      {/* Create Group Modal */}
      {createGroupModalOpen && (
        <CreateGroupModal
          isOpen={createGroupModalOpen}
          onClose={() => setCreateGroupModalOpen(false)}
          onGroupCreated={(newGroup) => {
            setGroups((prev) => [newGroup, ...prev]);
          }}
        />
      )}
    </div>
  );
};

export default Dashboard;
