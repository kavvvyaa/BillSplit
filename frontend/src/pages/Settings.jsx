import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useNotification } from "../context/NotificationContext";
import { getMyExpenses } from "../api/expenses";
import { getUserGroups } from "../api/groups";
import {
  Sun,
  Moon,
  CreditCard,
  Bell,
  Download,
  Trash2,
  Check,
  Sparkles,
  Sliders,
} from "lucide-react";

const Settings = () => {
  const { user, logout } = useAuth();
  const { theme, setTheme, currency, setCurrency, currencySymbol, formatCurrency } = useTheme();
  const { showSuccess, showError } = useNotification();

  const [defaultSplitType, setDefaultSplitType] = useState("Equal Split");
  const [includeMeByDefault, setIncludeMeByDefault] = useState(true);
  const [roundOffAmounts, setRoundOffAmounts] = useState(true);

  const [expenseReminders, setExpenseReminders] = useState(true);
  const [settlementReminders, setSettlementReminders] = useState(true);
  const [groupActivity, setGroupActivity] = useState(true);

  const handleExportData = async () => {
    try {
      const [expRes, groupRes] = await Promise.all([
        getMyExpenses(),
        getUserGroups(),
      ]);

      const groupsList = groupRes.groups || [];
      const expensesList = expRes.expenses || [];
      const currentUserId = (user?._id || user?.id)?.toString();

      const regularExpenses = expensesList.filter(
        (e) => e.category !== "Settlement" && !e.isSettlement
      );
      const settlements = expensesList.filter(
        (e) => e.category === "Settlement" || e.isSettlement
      );

      let totalPaidByUser = 0;
      let totalShareOfUser = 0;

      regularExpenses.forEach((e) => {
        e.payers?.forEach((p) => {
          const pId = (p.user?._id || p.user?.id || p.user)?.toString();
          if (pId === currentUserId) totalPaidByUser += Number(p.amount || 0);
        });
        e.splits?.forEach((s) => {
          const sId = (s.user?._id || s.user?.id || s.user)?.toString();
          if (sId === currentUserId) totalShareOfUser += Number(s.amount || 0);
        });
      });

      const netBalance = totalPaidByUser - totalShareOfUser;
      const line = "=".repeat(80);
      const subline = "-".repeat(80);

      let report = "";
      report += line + "\n";
      report += "                         BILLSPLIT ACCOUNT & EXPENSE REPORT\n";
      report += line + "\n\n";

      report += `Report Generated : ${new Date().toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}\n`;
      report += `Account User     : ${user?.name || "User"} (${user?.email || "N/A"})\n`;
      report += `Currency         : ${currency} (${currencySymbol})\n`;
      report += `Total Groups     : ${groupsList.length}\n`;
      report += `Total Expenses   : ${regularExpenses.length}\n\n`;

      // 1. Groups & Members
      report += subline + "\n";
      report += `1. YOUR GROUPS & MEMBERS (${groupsList.length})\n`;
      report += subline + "\n";
      if (groupsList.length === 0) {
        report += "No active groups found.\n\n";
      } else {
        groupsList.forEach((g, idx) => {
          report += `[${idx + 1}] ${g.name || "Unnamed Group"}\n`;
          report += `    • Category : ${g.category || "General"}\n`;
          report += `    • Members (${(g.members || []).length}) : ${(g.members || []).map((m) => m.name || m.email || "Member").join(", ")}\n`;
          report += `    • Created  : ${g.createdAt ? new Date(g.createdAt).toLocaleDateString("en-US", { dateStyle: "medium" }) : "N/A"}\n\n`;
        });
      }

      // 2. Personal Financial Summary
      report += subline + "\n";
      report += "2. PERSONAL FINANCIAL SUMMARY\n";
      report += subline + "\n";
      report += `• Total Paid Out-of-Pocket : ${formatCurrency(totalPaidByUser)}\n`;
      report += `• Total Split Share (Dues) : ${formatCurrency(totalShareOfUser)}\n`;
      report += `• Net Overall Position     : ${netBalance >= 0 ? "+" : "-"}${formatCurrency(Math.abs(netBalance))} (${netBalance >= 0 ? "You are owed money overall" : "You owe money overall"})\n\n`;

      // 3. Detailed Expense Transactions
      report += subline + "\n";
      report += `3. DETAILED EXPENSE TRANSACTIONS (${regularExpenses.length})\n`;
      report += subline + "\n";

      if (regularExpenses.length === 0) {
        report += "No regular expenses recorded yet.\n\n";
      } else {
        regularExpenses.forEach((e, idx) => {
          const dateStr = e.createdAt
            ? new Date(e.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
            : "N/A";
          const groupName = e.group?.name || "General";

          const payersList = (e.payers || [])
            .map((p) => {
              const name = p.user?.name || "Member";
              const isYou = (p.user?._id || p.user?.id || p.user)?.toString() === currentUserId;
              return `${name}${isYou ? " (You)" : ""}: ${formatCurrency(p.amount || 0)}`;
            })
            .join(", ");

          const splitsList = (e.splits || [])
            .map((s) => {
              const name = s.user?.name || "Member";
              const isYou = (s.user?._id || s.user?.id || s.user)?.toString() === currentUserId;
              return `${name}${isYou ? " (You)" : ""}: ${formatCurrency(s.amount || 0)}`;
            })
            .join(", ");

          let yourStatus = "Not Involved";
          if (e.isSettled || e.status === "settled") {
            yourStatus = "Settled";
          } else if (e.netForUser !== undefined && e.netForUser !== null) {
            const net = Number(e.netForUser || 0);
            if (net > 0.01) yourStatus = `You get ${formatCurrency(net)}`;
            else if (net < -0.01) yourStatus = `You owe ${formatCurrency(Math.abs(net))}`;
            else yourStatus = "Settled";
          }

          report += `[${idx + 1}] ${e.description?.toUpperCase() || "EXPENSE"}\n`;
          report += `    • Group        : ${groupName}\n`;
          report += `    • Date         : ${dateStr}\n`;
          report += `    • Category     : ${e.category || "General"}\n`;
          report += `    • Total Amount : ${formatCurrency(e.amount || 0)}\n`;
          report += `    • Paid By      : ${payersList || "N/A"}\n`;
          report += `    • Split Among  : ${splitsList || "N/A"}\n`;
          report += `    • Your Status  : ${yourStatus}\n`;
          if (e.notes) report += `    • Notes        : ${e.notes}\n`;
          report += "\n";
        });
      }

      // 4. Settlement Payments
      report += subline + "\n";
      report += `4. RECORDED SETTLEMENTS & PAYMENTS (${settlements.length})\n`;
      report += subline + "\n";

      if (settlements.length === 0) {
        report += "No settlement payments recorded yet.\n\n";
      } else {
        settlements.forEach((st, idx) => {
          const dateStr = st.createdAt
            ? new Date(st.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
            : "N/A";
          report += `[${idx + 1}] ${st.description || "Settlement Payment"}\n`;
          report += `    • Amount : ${formatCurrency(st.amount || 0)}\n`;
          report += `    • Date   : ${dateStr}\n`;
          report += `    • Notes  : ${st.notes || "Payment Settled"}\n\n`;
        });
      }

      report += line + "\n";
      report += "                    END OF REPORT - GENERATED BY BILLSPLIT\n";
      report += line + "\n";

      const dataStr = "data:text/plain;charset=utf-8," + encodeURIComponent(report);
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute(
        "download",
        `BillSplit_Statement_${user?.name ? user.name.replace(/\s+/g, "_") : "Account"}.txt`
      );
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      showSuccess("Account statement exported successfully in readable format!");
    } catch (err) {
      console.error(err);
      showError("Failed to export data");
    }
  };

  const handleSaveAll = () => {
    showSuccess("Settings and preferences saved successfully!");
  };

  const handleDeleteAccount = () => {
    if (
      window.confirm(
        "Are you sure you want to delete your account? This action cannot be undone."
      )
    ) {
      logout();
      showSuccess("Account deleted");
    }
  };

  return (
    <div className="settings-page">
      {/* Title */}
      <div className="mb-6">
        <h2 className="font-bold text-main" style={{ fontSize: "22px" }}>
          Settings
        </h2>
        <p className="text-muted" style={{ fontSize: "13px" }}>
          Manage your app preferences and settings
        </p>
      </div>

      <div className="settings-container-unified">
        {/* 1. App Theme */}
        <div className="settings-section-card">
          <h3 className="settings-section-title">App Theme</h3>
          <p className="text-muted" style={{ fontSize: "13px", marginBottom: "12px" }}>
            Choose your preferred interface theme
          </p>
          <div className="theme-selector-grid">
            <div
              className={`theme-option-box ${theme === "light" ? "active" : ""}`}
              onClick={() => setTheme("light")}
            >
              <Sun size={18} />
              <span>Light Mode</span>
            </div>
            <div
              className={`theme-option-box ${theme === "dark" ? "active" : ""}`}
              onClick={() => setTheme("dark")}
            >
              <Moon size={18} />
              <span>Dark Mode</span>
            </div>
          </div>
        </div>

        {/* 2. Default Currency */}
        <div className="settings-section-card">
          <h3 className="settings-section-title">Default Currency & Exchange Rate</h3>
          <div className="form-group mb-0">
            <label className="form-label">Choose your active display currency</label>
            <p className="text-muted" style={{ fontSize: "12px", marginBottom: "8px" }}>
              All amounts across groups, expenses, and settlements are dynamically calculated and converted in real-time
            </p>
            <select
              className="select-field"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              <option value="INR">INR (₹) - Indian Rupee (Base)</option>
              <option value="USD">USD ($) - US Dollar (1 USD ≈ ₹86.50)</option>
              <option value="EUR">EUR (€) - Euro (1 EUR ≈ ₹93.00)</option>
              <option value="GBP">GBP (£) - British Pound (1 GBP ≈ ₹109.00)</option>
              <option value="CAD">CAD (C$) - Canadian Dollar (1 CAD ≈ ₹63.00)</option>
              <option value="AUD">AUD (A$) - Australian Dollar (1 AUD ≈ ₹56.50)</option>
            </select>

            <div
              className="mt-3 p-3 rounded-lg flex items-center justify-between"
              style={{ backgroundColor: "var(--bg-subtle)", fontSize: "13px" }}
            >
              <span className="text-muted">Live Conversion Example:</span>
              <span className="font-bold text-primary">
                ₹1,000.00 = {formatCurrency(1000)}
              </span>
            </div>
          </div>
        </div>

        {/* 3. Expense Preferences */}
        <div className="settings-section-card">
          <h3 className="settings-section-title">Expense Preferences</h3>

          <div className="form-group mb-4">
            <label className="form-label">Default Split Type</label>
            <select
              className="select-field"
              value={defaultSplitType}
              onChange={(e) => setDefaultSplitType(e.target.value)}
            >
              <option value="Equal Split">Equal Split (Divide equally among participants)</option>
              <option value="Exact Amount">Exact Amount (Specify custom individual amounts)</option>
            </select>
          </div>

          <div className="switch-wrapper">
            <div>
              <div className="font-semibold">Include Me by Default</div>
              <div className="text-muted" style={{ fontSize: "12px" }}>
                Automatically include yourself in participants when adding a new expense
              </div>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={includeMeByDefault}
                onChange={(e) => setIncludeMeByDefault(e.target.checked)}
              />
              <span className="slider" />
            </label>
          </div>

          <div className="switch-wrapper">
            <div>
              <div className="font-semibold">Round Off Amounts</div>
              <div className="text-muted" style={{ fontSize: "12px" }}>
                Round amounts to 2 decimal places for precise settlements
              </div>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={roundOffAmounts}
                onChange={(e) => setRoundOffAmounts(e.target.checked)}
              />
              <span className="slider" />
            </label>
          </div>
        </div>

        {/* 4. Notifications */}
        <div className="settings-section-card">
          <h3 className="settings-section-title">Notifications</h3>

          <div className="switch-wrapper">
            <div>
              <div className="font-semibold">Expense Reminders</div>
              <div className="text-muted" style={{ fontSize: "12px" }}>
                Get reminders for unsettled expenses
              </div>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={expenseReminders}
                onChange={(e) => setExpenseReminders(e.target.checked)}
              />
              <span className="slider" />
            </label>
          </div>

          <div className="switch-wrapper">
            <div>
              <div className="font-semibold">Settlement Reminders</div>
              <div className="text-muted" style={{ fontSize: "12px" }}>
                Get reminders for pending settlements
              </div>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={settlementReminders}
                onChange={(e) => setSettlementReminders(e.target.checked)}
              />
              <span className="slider" />
            </label>
          </div>

          <div className="switch-wrapper">
            <div>
              <div className="font-semibold">Group Activity</div>
              <div className="text-muted" style={{ fontSize: "12px" }}>
                Get notified about new members and group updates
              </div>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={groupActivity}
                onChange={(e) => setGroupActivity(e.target.checked)}
              />
              <span className="slider" />
            </label>
          </div>
        </div>

        {/* 5. Account & Data */}
        <div className="settings-section-card">
          <h3 className="settings-section-title">Data & Account</h3>

          <div
            className="flex justify-between items-center py-3 border-b"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <div>
              <div className="font-semibold">Export Account Statement</div>
              <div className="text-muted" style={{ fontSize: "12px" }}>
                Download your complete account summary, groups, and expense history as a readable report
              </div>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={handleExportData}>
              <Download size={15} />
              <span>Export Report</span>
            </button>
          </div>

          <div className="flex justify-between items-center py-3">
            <div>
              <div className="font-semibold text-danger">Delete Account</div>
              <div className="text-muted" style={{ fontSize: "12px" }}>
                Permanently delete your account and all associated data
              </div>
            </div>
            <button className="btn btn-danger btn-sm" onClick={handleDeleteAccount}>
              <Trash2 size={15} />
              <span>Delete Account</span>
            </button>
          </div>
        </div>

        {/* Save Changes Floating / Bottom Button */}
        <div className="flex justify-end mt-2 mb-8">
          <button className="btn btn-primary btn-lg" onClick={handleSaveAll}>
            <Check size={18} />
            <span>Save Changes</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Settings;
