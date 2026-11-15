import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { getMyExpenses, deleteExpense } from "../api/expenses";
import { getUserGroups } from "../api/groups";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useNotification } from "../context/NotificationContext";
import ExpenseTable from "../components/expense/ExpenseTable";
import EditExpenseModal from "../components/expense/EditExpenseModal";
import { Search, Plus, Filter, Receipt } from "lucide-react";

const Expenses = () => {
  const { user } = useAuth();
  const { formatCurrency } = useTheme();
  const { showSuccess, showError } = useNotification();

  const [expenses, setExpenses] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [activeTab, setActiveTab] = useState("all"); // 'all', 'my', 'paid', 'owed'
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroup, setSelectedGroup] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);

  const [editExpenseModalOpen, setEditExpenseModalOpen] = useState(false);
  const [selectedExpenseToEdit, setSelectedExpenseToEdit] = useState(null);

  const handleEditExpense = (expense) => {
    setSelectedExpenseToEdit(expense);
    setEditExpenseModalOpen(true);
  };

  useEffect(() => {
    fetchExpenses();
  }, []);

  const fetchExpenses = async () => {
    try {
      setLoading(true);
      const [expData, groupData] = await Promise.all([
        getMyExpenses(),
        getUserGroups(),
      ]);

      // Exclude settlement entries from Expenses section
      const regularExpenses = (expData.expenses || []).filter(
        (e) => e.category !== "Settlement" && !e.isSettlement
      );

      setExpenses(regularExpenses);
      setGroups(groupData.groups || []);
    } catch (err) {
      console.error(err);
      showError("Failed to fetch expenses");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteExpense = async (expenseId) => {
    if (!window.confirm("Are you sure you want to delete this expense?")) return;
    try {
      await deleteExpense(expenseId);
      showSuccess("Expense deleted");
      await fetchExpenses();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to delete expense");
    }
  };

  const currentUserId = (user?._id || user?.id)?.toString();

  // Filter expenses based on activeTab, searchQuery, selectedGroup, and category
  const filteredExpenses = expenses.filter((expense) => {
    // 1. Search Query
    const matchSearch =
      expense.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      expense.group?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      expense.category?.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchSearch) return false;

    // 2. Group Filter
    if (selectedGroup !== "all" && expense.group?._id !== selectedGroup) {
      return false;
    }

    // 3. Category Filter
    if (selectedCategory !== "all" && expense.category !== selectedCategory) {
      return false;
    }

    // 4. Tab Filter
    if (activeTab === "all") return true;

    const isPayer = expense.payers?.some(
      (p) => (p.user?._id || p.user?.id || p.user)?.toString() === currentUserId
    );
    const isSplit = expense.splits?.some(
      (s) => (s.user?._id || s.user?.id || s.user)?.toString() === currentUserId
    );

    if (activeTab === "my") return isPayer || isSplit;
    if (activeTab === "paid") return isPayer;
    if (activeTab === "owed") {
      if (!isSplit) return false;
      if (expense.isSettled || expense.status === "settled") return false;

      if (expense.netForUser !== undefined) {
        return Number(expense.netForUser || 0) < -0.01;
      }

      const userPayer = expense.payers?.find(
        (p) => (p.user?._id || p.user?.id || p.user)?.toString() === currentUserId
      );
      const userPaid = userPayer ? Number(userPayer.amount || 0) : 0;
      const userSplitItem = expense.splits?.find(
        (s) => (s.user?._id || s.user?.id || s.user)?.toString() === currentUserId
      );
      const userShare = userSplitItem ? Number(userSplitItem.amount || 0) : 0;

      return userShare > userPaid + 0.01;
    }

    return true;
  });

  // Calculate live tab counts
  const myCount = expenses.filter((e) => {
    const isPayer = e.payers?.some(p => (p.user?._id || p.user?.id || p.user)?.toString() === currentUserId);
    const isSplit = e.splits?.some(s => (s.user?._id || s.user?.id || s.user)?.toString() === currentUserId);
    return isPayer || isSplit;
  }).length;

  const paidCount = expenses.filter((e) => {
    return e.payers?.some(p => (p.user?._id || p.user?.id || p.user)?.toString() === currentUserId);
  }).length;

  const owedCount = expenses.filter((e) => {
    const isSplit = e.splits?.some(s => (s.user?._id || s.user?.id || s.user)?.toString() === currentUserId);
    if (!isSplit || e.isSettled || e.status === "settled") return false;
    if (e.netForUser !== undefined) {
      return Number(e.netForUser || 0) < -0.01;
    }
    const userPayer = e.payers?.find(p => (p.user?._id || p.user?.id || p.user)?.toString() === currentUserId);
    const userPaid = userPayer ? Number(userPayer.amount || 0) : 0;
    const userSplitItem = e.splits?.find(s => (s.user?._id || s.user?.id || s.user)?.toString() === currentUserId);
    const userShare = userSplitItem ? Number(userSplitItem.amount || 0) : 0;
    return userShare > userPaid + 0.01;
  }).length;

  const categories = [
    "Food & Dining",
    "Travel",
    "Accommodation",
    "Shopping",
    "Groceries",
    "Fuel",
    "Other",
  ];

  return (
    <div className="expenses-page">
      {/* Top Search, Filter, and Add Expense Action */}
      <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 mb-6">
        <div className="flex items-center gap-3 flex-1">
          <div className="input-wrapper" style={{ maxWidth: "340px", width: "100%" }}>
            <Search className="input-icon-left" size={18} />
            <input
              type="text"
              className="input-field has-icon-left"
              placeholder="Search expenses..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Filter button & dropdown */}
          <div style={{ position: "relative" }}>
            <button
              className={`btn ${showFilterDropdown ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setShowFilterDropdown(!showFilterDropdown)}
            >
              <Filter size={16} />
              <span>Filter</span>
            </button>

            {showFilterDropdown && (
              <div
                className="card"
                style={{
                  position: "absolute",
                  left: 0,
                  top: "48px",
                  width: "280px",
                  padding: "16px",
                  zIndex: 30,
                  boxShadow: "var(--shadow-lg)",
                }}
              >
                <h4 className="font-semibold text-main mb-3" style={{ fontSize: "14px" }}>
                  Filter Expenses
                </h4>

                <div className="form-group mb-3">
                  <label className="form-label" style={{ fontSize: "12px" }}>
                    Group
                  </label>
                  <select
                    className="select-field"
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
                </div>

                <div className="form-group mb-4">
                  <label className="form-label" style={{ fontSize: "12px" }}>
                    Category
                  </label>
                  <select
                    className="select-field"
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                  >
                    <option value="all">All Categories</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  className="btn btn-outline btn-sm w-full"
                  onClick={() => {
                    setSelectedGroup("all");
                    setSelectedCategory("all");
                    setShowFilterDropdown(false);
                  }}
                >
                  Reset Filters
                </button>
              </div>
            )}
          </div>
        </div>

        <Link to="/expenses/new" className="btn btn-primary">
          <Plus size={16} />
          <span>Add Expense</span>
        </Link>
      </div>

      {/* Filter Tabs (All Expenses | My Expenses | Paid by Me | Owed by Me) */}
      <div className="tab-group">
        <button
          className={`tab-btn ${activeTab === "all" ? "active" : ""}`}
          onClick={() => setActiveTab("all")}
        >
          All Expenses ({expenses.length})
        </button>
        <button
          className={`tab-btn ${activeTab === "my" ? "active" : ""}`}
          onClick={() => setActiveTab("my")}
        >
          My Expenses ({myCount})
        </button>
        <button
          className={`tab-btn ${activeTab === "paid" ? "active" : ""}`}
          onClick={() => setActiveTab("paid")}
        >
          Paid by Me ({paidCount})
        </button>
        <button
          className={`tab-btn ${activeTab === "owed" ? "active" : ""}`}
          onClick={() => setActiveTab("owed")}
        >
          Owed by Me ({owedCount})
        </button>
      </div>

      {/* Expenses Table Summary Card for Paid by Me & Owed by Me */}
      {!loading && activeTab === "paid" && filteredExpenses.length > 0 && (
        <div
          className="p-3 mb-4 rounded-xl flex justify-between items-center"
          style={{
            backgroundColor: "var(--primary-light)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <div className="flex items-center gap-2">
            <Receipt size={18} color="var(--primary)" />
            <span className="font-semibold text-main" style={{ fontSize: "14px" }}>
              Total Fronted by You:
            </span>
          </div>
          <span className="font-extrabold text-primary" style={{ fontSize: "16px" }}>
            {formatCurrency(
              filteredExpenses.reduce((sum, e) => {
                const p = e.payers?.find(
                  (pItem) => (pItem.user?._id || pItem.user?.id || pItem.user)?.toString() === currentUserId
                );
                return sum + Number(p?.amount || 0);
              }, 0)
            )}
          </span>
        </div>
      )}

      {!loading && activeTab === "owed" && filteredExpenses.length > 0 && (
        <div
          className="p-3 mb-4 rounded-xl flex justify-between items-center"
          style={{
            backgroundColor: "rgba(239, 68, 68, 0.08)",
            border: "1px solid rgba(239, 68, 68, 0.2)",
          }}
        >
          <div className="flex items-center gap-2">
            <Receipt size={18} color="var(--danger)" />
            <span className="font-semibold text-main" style={{ fontSize: "14px" }}>
              Total Pending to Pay:
            </span>
          </div>
          <span className="font-extrabold text-danger" style={{ fontSize: "16px" }}>
            {formatCurrency(
              filteredExpenses.reduce((sum, e) => {
                const net = Number(e.netForUser || 0);
                if (net < -0.01) return sum + Math.abs(net);
                const s = e.splits?.find(
                  (sItem) => (sItem.user?._id || sItem.user?.id || sItem.user)?.toString() === currentUserId
                );
                const p = e.payers?.find(
                  (pItem) => (pItem.user?._id || pItem.user?.id || pItem.user)?.toString() === currentUserId
                );
                const share = Number(s?.amount || 0);
                const paid = Number(p?.amount || 0);
                return sum + Math.max(0, share - paid);
              }, 0)
            )}
          </span>
        </div>
      )}

      {/* Expenses Table View */}
      {loading ? (
        <div className="text-center py-16 text-muted">Loading expenses...</div>
      ) : (
        <ExpenseTable
          expenses={filteredExpenses}
          currentUserId={currentUserId}
          onDeleteExpense={handleDeleteExpense}
          onEditExpense={handleEditExpense}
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
          groupMembers={
            groups.find((g) => g._id === selectedExpenseToEdit.group?._id || selectedExpenseToEdit.group)?.members || []
          }
          onExpenseUpdated={() => {
            fetchExpenses();
          }}
        />
      )}

      {/* Pagination Footer count info */}
      {!loading && filteredExpenses.length > 0 && (
        <div className="flex justify-between items-center mt-4 px-2">
          <span className="text-muted" style={{ fontSize: "13px" }}>
            Showing 1 to {filteredExpenses.length} of {expenses.length} expenses
          </span>
        </div>
      )}
    </div>
  );
};

export default Expenses;
