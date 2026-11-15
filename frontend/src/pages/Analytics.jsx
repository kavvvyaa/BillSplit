import React, { useState, useEffect, useMemo } from "react";
import { getMyExpenses, getUserDashboard, getGroupSummary } from "../api/expenses";
import { getUserGroups } from "../api/groups";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import DonutChart from "../components/charts/DonutChart";
import SpendingBarChart from "../components/charts/SpendingBarChart";
import ProgressBar from "../components/charts/ProgressBar";
import InitialAvatar from "../components/common/InitialAvatar";
import {
  TrendingUp,
  Receipt,
  CreditCard,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  Download,
  Sparkles,
  ChevronRight,
  Filter,
} from "lucide-react";

// Date utilities for consistent local timezone (India/client local)
const getLocalDateKey = (d) => {
  const date = new Date(d);
  if (isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatDisplayDate = (d) => {
  const date = new Date(d);
  if (isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
};

const formatFullDate = (d) => {
  const date = new Date(d);
  if (isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const Analytics = () => {
  const { user } = useAuth();
  const { formatCurrency } = useTheme();

  const [expenses, setExpenses] = useState([]);
  const [dashboardData, setDashboardData] = useState(null);
  const [groups, setGroups] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState("all");
  const [period, setPeriod] = useState("last7"); // 'last7', 'today', 'thisMonth', 'last30', 'all', 'custom'
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [selectedGroupSummary, setSelectedGroupSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalyticsData();
  }, []);

  useEffect(() => {
    if (selectedGroup !== "all") {
      fetchGroupSummaryData(selectedGroup);
    } else {
      setSelectedGroupSummary(null);
    }
  }, [selectedGroup]);

  const fetchAnalyticsData = async () => {
    try {
      setLoading(true);
      const [expRes, dashRes, groupRes] = await Promise.all([
        getMyExpenses(),
        getUserDashboard(),
        getUserGroups(),
      ]);

      setExpenses(expRes.expenses || []);
      setDashboardData(dashRes);
      setGroups(groupRes.groups || []);
    } catch (err) {
      console.error("Error loading analytics data:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchGroupSummaryData = async (groupId) => {
    try {
      const summary = await getGroupSummary(groupId);
      setSelectedGroupSummary(summary);
    } catch (err) {
      console.error("Error loading group summary for analytics:", err);
    }
  };

  const currentIdStr = (user?._id || user?.id)?.toString();

  // 1. Filter out all settlements (strictly keep NORMAL expenses)
  const normalExpenses = useMemo(() => {
    return (expenses || []).filter((e) => {
      if (e.category === "Settlement" || e.isSettlement) return false;
      return true;
    });
  }, [expenses]);

  // 2. Generate dynamic continuous date buckets based on selected period
  const dateBuckets = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    let startDate = new Date(today);
    let endDate = new Date(today);

    if (period === "today") {
      startDate = new Date(today);
      endDate = new Date(today);
    } else if (period === "last7") {
      startDate = new Date(today);
      startDate.setDate(today.getDate() - 6);
      endDate = new Date(today);
    } else if (period === "thisMonth") {
      startDate = new Date(today.getFullYear(), today.getMonth(), 1);
      endDate = new Date(today); // Up to today (no future dates)
    } else if (period === "last30") {
      startDate = new Date(today);
      startDate.setDate(today.getDate() - 29);
      endDate = new Date(today);
    } else if (period === "custom") {
      if (customStartDate && customEndDate) {
        startDate = new Date(customStartDate);
        endDate = new Date(customEndDate);
      } else {
        startDate = new Date(today.getFullYear(), today.getMonth(), 1);
        endDate = new Date(today);
      }
    } else if (period === "all") {
      // Find relevant expenses in selected group
      const scopedExpenses = selectedGroup === "all"
        ? normalExpenses
        : normalExpenses.filter(
            (e) => (e.group?._id || e.group?.id || e.group)?.toString() === selectedGroup
          );

      if (scopedExpenses.length === 0) {
        return [];
      }

      const timestamps = scopedExpenses
        .map((e) => new Date(e.createdAt).getTime())
        .filter((t) => !isNaN(t));

      if (timestamps.length === 0) return [];
      const minTimestamp = Math.min(...timestamps);
      const minD = new Date(minTimestamp);
      startDate = new Date(minD.getFullYear(), minD.getMonth(), minD.getDate());
      endDate = new Date(today);
    }

    const buckets = [];
    const curr = new Date(startDate);
    // Safety guard max 400 days
    let count = 0;
    while (curr <= endDate && count < 400) {
      const key = getLocalDateKey(curr);
      buckets.push({
        key,
        label: formatDisplayDate(curr),
        fullDate: formatFullDate(curr),
        dateObj: new Date(curr),
      });
      curr.setDate(curr.getDate() + 1);
      count++;
    }

    return buckets;
  }, [period, customStartDate, customEndDate, normalExpenses, selectedGroup]);

  // 3. Filter normal expenses by selected Group and Global Period
  const filteredExpenses = useMemo(() => {
    return normalExpenses.filter((e) => {
      // Group filter
      if (selectedGroup !== "all") {
        const gId = (e.group?._id || e.group?.id || e.group)?.toString();
        if (gId !== selectedGroup) return false;
      }

      // Period filter
      if (dateBuckets.length > 0 && e.createdAt) {
        const expDate = new Date(e.createdAt);
        const expKey = getLocalDateKey(expDate);
        const firstKey = dateBuckets[0]?.key;
        const lastKey = dateBuckets[dateBuckets.length - 1]?.key;

        if (firstKey && expKey < firstKey) return false;
        if (lastKey && expKey > lastKey) return false;
      }

      return true;
    });
  }, [normalExpenses, selectedGroup, dateBuckets]);

  // 4. STAT: Total Group Expenses (Sum of normal expenses in selected group/period)
  const totalSpent = useMemo(() => {
    return filteredExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  }, [filteredExpenses]);

  // 5. STAT: Paid by You (Sum of amounts currently logged-in user actually paid as a payer for normal expenses)
  const totalPaidByUser = useMemo(() => {
    return filteredExpenses.reduce((sum, e) => {
      const userPayer = e.payers?.find(
        (p) => (p.user?._id || p.user?.id || p.user)?.toString() === currentIdStr
      );
      return sum + (userPayer ? Number(userPayer.amount || 0) : 0);
    }, 0);
  }, [filteredExpenses, currentIdStr]);

  // 6. STAT: Your Transactions (Number of normal expenses involving the user as payer or split participant)
  const userInvolvedExpenses = useMemo(() => {
    return filteredExpenses.filter((e) => {
      const isPayer = e.payers?.some(
        (p) =>
          (p.user?._id || p.user?.id || p.user)?.toString() === currentIdStr &&
          Number(p.amount || 0) > 0
      );
      const isSplit = e.splits?.some(
        (s) =>
          (s.user?._id || s.user?.id || s.user)?.toString() === currentIdStr &&
          Number(s.amount || 0) > 0
      );
      return isPayer || isSplit;
    });
  }, [filteredExpenses, currentIdStr]);

  // 7. STAT: You Owe (Canonical group balance after recorded settlements)
  const totalPendingOwe = useMemo(() => {
    if (selectedGroup === "all") {
      return Number(dashboardData?.stats?.totalYouOwe || 0);
    }
    if (selectedGroupSummary?.userBalance) {
      const bal = Number(selectedGroupSummary.userBalance.balance || 0);
      return bal < -0.009 ? Math.abs(bal) : 0;
    }
    return 0;
  }, [selectedGroup, dashboardData, selectedGroupSummary]);

  // 8. Spending Over Time BAR CHART Data
  const trendBarData = useMemo(() => {
    if (dateBuckets.length === 0) return [];

    const dailySpendingMap = {};
    filteredExpenses.forEach((e) => {
      const key = getLocalDateKey(e.createdAt);
      if (key) {
        dailySpendingMap[key] = (dailySpendingMap[key] || 0) + Number(e.amount || 0);
      }
    });

    return dateBuckets.map((bucket) => ({
      label: bucket.label,
      fullDate: bucket.fullDate,
      value: Number((dailySpendingMap[bucket.key] || 0).toFixed(2)),
    }));
  }, [dateBuckets, filteredExpenses]);

  // 9. Category Breakdown Donut Chart
  const categoryData = useMemo(() => {
    const catMap = {};
    filteredExpenses.forEach((e) => {
      const cat = e.category || "General";
      if (!catMap[cat]) {
        catMap[cat] = { category: cat, amount: 0, count: 0 };
      }
      catMap[cat].amount += Number(e.amount || 0);
      catMap[cat].count += 1;
    });

    return Object.values(catMap)
      .map((c) => ({
        ...c,
        amount: Number(c.amount.toFixed(2)),
        percentage: totalSpent > 0 ? (c.amount / totalSpent) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [filteredExpenses, totalSpent]);

  // 10. Top Payers Section
  const topPayers = useMemo(() => {
    const payerMap = {};
    filteredExpenses.forEach((e) => {
      e.payers?.forEach((p) => {
        const u = p.user;
        if (!u) return;
        const id = (u._id || u.id || u).toString();
        const name = u.name || "Member";
        if (!payerMap[id]) {
          payerMap[id] = { name, amount: 0 };
        }
        payerMap[id].amount += Number(p.amount || 0);
      });
    });

    return Object.values(payerMap)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5)
      .map((p) => ({
        ...p,
        amount: Number(p.amount.toFixed(2)),
        percentage: totalSpent > 0 ? (p.amount / totalSpent) * 100 : 0,
      }));
  }, [filteredExpenses, totalSpent]);

  // 11. Dynamic Smart Insights
  const smartInsightText = useMemo(() => {
    if (filteredExpenses.length === 0) {
      return "No expenses found for this period. Add new group expenses to view spending trends and habit insights.";
    }
    const topCat = categoryData[0];
    const catPart = topCat
      ? `${topCat.category} is your highest spending category at ${formatCurrency(topCat.amount)} (${Math.round(topCat.percentage)}% of total).`
      : "";
    const paidPart = `You contributed ${formatCurrency(totalPaidByUser)} in this period across ${userInvolvedExpenses.length} transaction${userInvolvedExpenses.length === 1 ? "" : "s"}.`;
    const owePart = totalPendingOwe > 0
      ? `You currently have ${formatCurrency(totalPendingOwe)} in outstanding group dues.`
      : "All your group dues are settled up!";

    return `${catPart} ${paidPart} ${owePart}`;
  }, [filteredExpenses, categoryData, totalPaidByUser, userInvolvedExpenses, totalPendingOwe, formatCurrency]);

  const getPeriodLabel = () => {
    switch (period) {
      case "today":
        return "Today";
      case "last7":
        return "Last 7 Days";
      case "thisMonth":
        return "This Month";
      case "last30":
        return "Last 30 Days";
      case "all":
        return "All Time";
      case "custom":
        return "Custom Range";
      default:
        return "Selected Period";
    }
  };

  return (
    <div className="analytics-page">
      {/* Top Header & Global Filter Bar */}
      <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 mb-6">
        <div>
          <h2 className="font-bold text-main" style={{ fontSize: "22px" }}>
            Analytics
          </h2>
          <p className="text-muted" style={{ fontSize: "13px" }}>
            Insights into your group expenses and spending habits
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Global Group Filter */}
          <select
            className="select-field"
            style={{ width: "160px", padding: "8px 12px", fontSize: "13px" }}
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
          >
            <option value="all">All Groups</option>
            {groups.map((g) => (
              <option key={g._id} value={g._id}>
                {g.name}
              </option>
            ))}
          </select>

          {/* Global Period Filter */}
          <select
            className="select-field"
            style={{ width: "150px", padding: "8px 12px", fontSize: "13px" }}
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="last7">Last 7 Days</option>
            <option value="today">Today</option>
            <option value="thisMonth">This Month</option>
            <option value="last30">Last 30 Days</option>
            <option value="all">All Time</option>
            <option value="custom">Custom Range</option>
          </select>

          {/* Custom Date Inputs if 'custom' is selected */}
          {period === "custom" && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                className="input-field"
                style={{ padding: "6px 10px", fontSize: "12px", width: "130px" }}
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
              />
              <span className="text-muted" style={{ fontSize: "12px" }}>to</span>
              <input
                type="date"
                className="input-field"
                style={{ padding: "6px 10px", fontSize: "12px", width: "130px" }}
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
              />
            </div>
          )}

          {/* Export Report Button */}
          <button className="btn btn-secondary btn-sm" onClick={() => window.print()}>
            <Download size={15} />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Stat Cards */}
      <div className="stats-grid-4">
        {/* Total Group Expenses */}
        <div className="stat-card">
          <div className="stat-icon-wrapper stat-icon-primary">
            <Receipt size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Total Group Expenses</span>
            <span className="stat-value">{formatCurrency(totalSpent)}</span>
            <span className="stat-badge badge-primary">
              {filteredExpenses.length} {filteredExpenses.length === 1 ? "expense" : "expenses"} in selected period
            </span>
          </div>
        </div>

        {/* Paid by You */}
        <div className="stat-card">
          <div className="stat-icon-wrapper stat-icon-success">
            <ArrowUpRight size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Paid by You</span>
            <span className="stat-value text-success">{formatCurrency(totalPaidByUser)}</span>
            <span className="stat-badge badge-success">
              Your contributions in selected period
            </span>
          </div>
        </div>

        {/* You Owe (Dues) */}
        <div className="stat-card">
          <div className="stat-icon-wrapper stat-icon-danger">
            <ArrowDownLeft size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">You Owe (Dues)</span>
            <span className="stat-value text-danger">{formatCurrency(totalPendingOwe)}</span>
            <span className={`stat-badge ${totalPendingOwe > 0 ? "badge-danger" : "badge-success"}`}>
              {totalPendingOwe > 0 ? "Pending dues" : "All cleared"}
            </span>
          </div>
        </div>

        {/* Your Transactions */}
        <div className="stat-card">
          <div className="stat-icon-wrapper stat-icon-warning">
            <TrendingUp size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Your Transactions</span>
            <span className="stat-value">{userInvolvedExpenses.length}</span>
            <span className="stat-badge badge-warning">
              {userInvolvedExpenses.length} {userInvolvedExpenses.length === 1 ? "expense" : "expenses"} involving you
            </span>
          </div>
        </div>
      </div>

      {/* Charts Grid: Left Spending Over Time (BAR CHART), Right Expense by Category (DONUT) */}
      <div className="analytics-grid">
        {/* Spending Over Time Bar Chart */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Spending Over Time</h3>
              <p className="card-subtitle">Daily expenditure progression</p>
            </div>
            <span className="badge badge-neutral" style={{ fontSize: "11px" }}>
              {getPeriodLabel()}
            </span>
          </div>

          <div className="chart-container" style={{ minHeight: "240px", display: "flex", alignItems: "center" }}>
            <SpendingBarChart data={trendBarData} height={240} totalSpent={totalSpent} />
          </div>
        </div>

        {/* Expense by Category Donut Chart */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Expense by Category</h3>
              <p className="card-subtitle">Spending distribution across categories</p>
            </div>
          </div>

          <DonutChart data={categoryData} size={180} strokeWidth={26} />

          <div className="category-legend-list">
            {categoryData.length === 0 ? (
              <p className="text-muted text-center py-4" style={{ fontSize: "13px" }}>
                No category data available
              </p>
            ) : (
              categoryData.slice(0, 5).map((cat, idx) => (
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
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{formatCurrency(cat.amount)}</span>
                    <span className="text-muted" style={{ fontSize: "11px" }}>
                      ({Math.round(cat.percentage)}%)
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Second Row: Top Payers & Dynamic Smart Insights */}
      <div className="analytics-grid">
        {/* Top Payers */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Top Payers</h3>
              <p className="card-subtitle">Members who paid the most upfront</p>
            </div>
            <span className="badge badge-neutral" style={{ fontSize: "11px" }}>
              Rankings
            </span>
          </div>

          <div className="flex flex-col gap-4">
            {topPayers.length === 0 ? (
              <p className="text-muted text-center py-6" style={{ fontSize: "13px" }}>
                No payer data available
              </p>
            ) : (
              topPayers.map((payer, idx) => (
                <div key={idx} className="top-payer-row">
                  <div className="top-payer-header">
                    <div className="flex items-center gap-2">
                      <InitialAvatar name={payer.name} size="xs" />
                      <span className="font-semibold">{payer.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{formatCurrency(payer.amount)}</span>
                      <span className="text-muted" style={{ fontSize: "11px" }}>
                        {Math.round(payer.percentage)}%
                      </span>
                    </div>
                  </div>
                  <ProgressBar
                    value={payer.amount}
                    max={totalSpent || 1}
                    height={6}
                    color={idx === 0 ? "var(--primary)" : idx === 1 ? "var(--success)" : "var(--warning)"}
                  />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Dynamic Smart Insights Card */}
        <div className="card" style={{ backgroundColor: "var(--bg-subtle)" }}>
          <div className="flex items-center gap-2 mb-3">
            <Sparkles size={20} color="var(--primary)" />
            <h3 className="card-title" style={{ margin: 0 }}>
              Smart Insights
            </h3>
          </div>

          <p className="text-muted" style={{ fontSize: "13px", lineHeight: "1.5", marginBottom: "16px" }}>
            {smartInsightText}
          </p>

          <div className="p-3 rounded-lg mb-4" style={{ backgroundColor: "var(--primary-light)" }}>
            <div className="font-semibold text-primary" style={{ fontSize: "12px" }}>
              💡 Pro Tip
            </div>
            <div className="text-main" style={{ fontSize: "12px", marginTop: "2px" }}>
              Settling balances early keeps your group friendship smooth and transparent!
            </div>
          </div>

          <button
            className="btn btn-secondary w-full"
            onClick={() => window.print()}
          >
            <span>Print Analytics Summary</span>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Analytics;
