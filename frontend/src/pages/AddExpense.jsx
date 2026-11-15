import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { getUserGroups } from "../api/groups";
import { createExpense } from "../api/expenses";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useNotification } from "../context/NotificationContext";
import InitialAvatar from "../components/common/InitialAvatar";
import {
  ArrowLeft,
  Receipt,
  Utensils,
  Plane,
  Building,
  ShoppingBag,
  ShoppingCart,
  Fuel,
  Info,
  Calendar,
  Check,
  Users,
  User,
  Divide,
} from "lucide-react";

const CATEGORIES = [
  { label: "Food & Dining", icon: Utensils },
  { label: "Travel", icon: Plane },
  { label: "Accommodation", icon: Building },
  { label: "Shopping", icon: ShoppingBag },
  { label: "Groceries", icon: ShoppingCart },
  { label: "Fuel", icon: Fuel },
  { label: "Other", icon: Receipt },
];

const AddExpense = () => {
  const { user } = useAuth();
  const { currencySymbol, formatCurrency } = useTheme();
  const { showSuccess, showError } = useNotification();
  const navigate = useNavigate();
  const location = useLocation();

  const [groups, setGroups] = useState([]);
  const [selectedGroupId, setSelectedGroupId] = useState(
    location.state?.defaultGroupId || ""
  );

  // Form Fields
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [category, setCategory] = useState("Food & Dining");
  const [notes, setNotes] = useState("");
  const [splitType, setSplitType] = useState("equal"); // 'equal' | 'exact'

  // Payers State (Single vs Multiple)
  const [payerMode, setPayerMode] = useState("single"); // 'single' | 'multiple'
  const [singlePayerId, setSinglePayerId] = useState("");
  const [multiplePayerAmounts, setMultiplePayerAmounts] = useState({});

  // Participants & exact shares
  const [selectedParticipants, setSelectedParticipants] = useState([]);
  const [exactAmounts, setExactAmounts] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchUserGroups();
  }, []);

  const fetchUserGroups = async () => {
    try {
      const data = await getUserGroups();
      const userGroups = data.groups || [];
      setGroups(userGroups);
      if (userGroups.length > 0 && !selectedGroupId) {
        setSelectedGroupId(userGroups[0]._id);
      }
    } catch (err) {
      console.error(err);
      showError("Failed to fetch groups");
    }
  };

  // Current selected group object & members
  const currentGroup = groups.find((g) => g._id === selectedGroupId);
  const groupMembers = currentGroup?.members || [];

  // When group or user changes, update default payer and participants
  useEffect(() => {
    if (groupMembers.length > 0) {
      const currentUserId = (user?._id || user?.id)?.toString();
      const defaultId =
        groupMembers.find(
          (m) => (m._id || m.id || m).toString() === currentUserId
        )?._id || groupMembers[0]._id;

      if (!singlePayerId) {
        setSinglePayerId(defaultId);
      }

      if (selectedParticipants.length === 0) {
        setSelectedParticipants(
          groupMembers.map((m) => (m._id || m.id || m).toString())
        );
      }
    }
  }, [selectedGroupId, groupMembers, user]);

  const handleToggleParticipant = (memberId) => {
    const id = memberId.toString();
    setSelectedParticipants((prev) => {
      let next;
      if (prev.includes(id)) {
        if (prev.length === 1) {
          showError("At least one member must be selected for the split");
          return prev;
        }
        next = prev.filter((p) => p !== id);
      } else {
        next = [...prev, id];
      }

      // If singlePayerId is excluded from split, update singlePayerId to first active split participant
      if (!next.includes(singlePayerId) && next.length > 0) {
        setSinglePayerId(next[0]);
      }

      // Remove excluded member from multiple payer amounts
      setMultiplePayerAmounts((prevAmounts) => {
        const updated = { ...prevAmounts };
        delete updated[id];
        return updated;
      });

      return next;
    });
  };

  const handleSelectAllParticipants = () => {
    if (selectedParticipants.length === groupMembers.length) {
      const currentUserId = (user?._id || user?.id)?.toString();
      const next = currentUserId ? [currentUserId] : [groupMembers[0]._id];
      setSelectedParticipants(next);
      if (!next.includes(singlePayerId)) {
        setSinglePayerId(next[0]);
      }
    } else {
      setSelectedParticipants(
        groupMembers.map((m) => (m._id || m.id || m).toString())
      );
    }
  };

  // Calculations for split
  const numAmount = parseFloat(amount) || 0;
  const participantCount = selectedParticipants.length || 1;
  const equalSharePerPerson = numAmount > 0 ? numAmount / participantCount : 0;

  // Multiple payers sum calculation
  const totalPaidByMultiple = Object.values(multiplePayerAmounts).reduce(
    (sum, val) => sum + (parseFloat(val) || 0),
    0
  );

  const handleSplitPayersEqually = () => {
    if (!numAmount || numAmount <= 0) {
      showError("Please enter the total expense amount first");
      return;
    }
    const count = groupMembers.length || 1;
    const share = Number((numAmount / count).toFixed(2));
    const newAmounts = {};
    groupMembers.forEach((m) => {
      const id = (m._id || m.id || m).toString();
      newAmounts[id] = share;
    });
    setMultiplePayerAmounts(newAmounts);
  };

  const handleSetCurrentUserPaidAll = () => {
    if (!numAmount || numAmount <= 0) {
      showError("Please enter the total expense amount first");
      return;
    }
    const currentUserId = (user?._id || user?.id)?.toString();
    const newAmounts = {};
    groupMembers.forEach((m) => {
      const id = (m._id || m.id || m).toString();
      newAmounts[id] = id === currentUserId ? numAmount : 0;
    });
    setMultiplePayerAmounts(newAmounts);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!description.trim()) {
      showError("Please enter what you spent on");
      return;
    }
    if (!numAmount || numAmount <= 0) {
      showError("Please enter a valid amount");
      return;
    }
    if (!selectedGroupId) {
      showError("Please select a group");
      return;
    }
    if (selectedParticipants.length === 0) {
      showError("Please select at least one participant");
      return;
    }

    // Build Payers List
    let payers = [];
    if (payerMode === "single") {
      payers = [
        {
          userId: singlePayerId || user._id,
          amount: numAmount,
        },
      ];
    } else {
      payers = Object.entries(multiplePayerAmounts)
        .filter(([_, amt]) => parseFloat(amt) > 0)
        .map(([uId, amt]) => ({
          userId: uId,
          amount: parseFloat(amt),
        }));

      if (payers.length === 0) {
        showError("Please enter amount for at least one payer");
        return;
      }

      if (Math.abs(totalPaidByMultiple - numAmount) > 0.01) {
        showError(
          `Total paid by payers (${formatCurrency(totalPaidByMultiple)}) must equal expense amount (${formatCurrency(numAmount)})`
        );
        return;
      }
    }

    // Build Splits List
    let splits = [];
    if (splitType === "exact") {
      splits = selectedParticipants.map((pId) => ({
        userId: pId,
        amount: parseFloat(exactAmounts[pId] || 0),
      }));

      const totalExact = splits.reduce((sum, s) => sum + s.amount, 0);
      if (Math.abs(totalExact - numAmount) > 0.01) {
        showError(
          `Exact splits total (${formatCurrency(totalExact)}) does not match expense amount (${formatCurrency(numAmount)})`
        );
        return;
      }
    }

    try {
      setLoading(true);

      await createExpense({
        description: description.trim(),
        amount: numAmount,
        category,
        notes: notes.trim(),
        groupId: selectedGroupId,
        payers,
        participants: selectedParticipants,
        splitType,
        splits: splitType === "exact" ? splits : undefined,
      });

      showSuccess("Expense added successfully!");
      navigate(`/groups/${selectedGroupId}`);
    } catch (err) {
      showError(err.response?.data?.message || "Failed to add expense");
    } finally {
      setLoading(false);
    }
  };

  // Compute what logged in user paid and owes for live summary
  const currentUserId = (user?._id || user?.id)?.toString();
  const userPaidAmount =
    payerMode === "single"
      ? singlePayerId === currentUserId
        ? numAmount
        : 0
      : parseFloat(multiplePayerAmounts[currentUserId] || 0);

  const userShareAmount = selectedParticipants.includes(currentUserId)
    ? splitType === "equal"
      ? equalSharePerPerson
      : parseFloat(exactAmounts[currentUserId] || 0)
    : 0;

  const userNetDifference = userPaidAmount - userShareAmount;

  return (
    <div className="add-expense-page">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <button
          className="btn-icon-only text-muted"
          onClick={() => navigate(-1)}
          aria-label="Go back"
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <h2 className="font-bold text-main" style={{ fontSize: "22px" }}>
            Add New Expense
          </h2>
          <p className="text-muted" style={{ fontSize: "13px" }}>
            Add expense details and split it with single or multiple payers
          </p>
        </div>
      </div>

      {/* Main Grid: Form on Left, Summary Card on Right */}
      <div className="add-expense-container">
        {/* Left Form Column */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="card">
            {/* Description */}
            <div className="form-group">
              <label className="form-label">What did you spend on?</label>
              <div className="input-wrapper">
                <Receipt className="input-icon-left" size={18} />
                <input
                  type="text"
                  className="input-field has-icon-left"
                  placeholder="e.g. Dinner at Café Delhi Heights"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  autoFocus
                />
              </div>
            </div>

            {/* Total Amount */}
            <div className="form-group">
              <label className="form-label">Total Amount ({currencySymbol})</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                className="input-field"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                style={{ fontSize: "18px", fontWeight: 700 }}
                required
              />
            </div>

            {/* Group Selector */}
            <div className="form-group">
              <label className="form-label">Group</label>
              <select
                className="select-field"
                value={selectedGroupId}
                onChange={(e) => {
                  setSelectedGroupId(e.target.value);
                  setSelectedParticipants([]);
                  setMultiplePayerAmounts({});
                }}
                required
              >
                {groups.map((g) => (
                  <option key={g._id} value={g._id}>
                    {g.name} ({g.members?.length || 1} members)
                  </option>
                ))}
              </select>
            </div>

            {/* Paid By Mode Selector (Single vs Multiple Payers) */}
            <div className="form-group">
              <div className="flex justify-between items-center mb-2">
                <label className="form-label mb-0">Who Paid?</label>
                <div
                  style={{
                    display: "inline-flex",
                    backgroundColor: "var(--bg-muted)",
                    borderRadius: "var(--radius-md)",
                    padding: "3px",
                  }}
                >
                  <button
                    type="button"
                    className={`btn btn-sm ${payerMode === "single" ? "btn-primary" : "btn-ghost"}`}
                    style={{ padding: "4px 10px", fontSize: "12px" }}
                    onClick={() => setPayerMode("single")}
                  >
                    <User size={13} /> Single Payer
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${payerMode === "multiple" ? "btn-primary" : "btn-ghost"}`}
                    style={{ padding: "4px 10px", fontSize: "12px" }}
                    onClick={() => {
                      setPayerMode("multiple");
                      if (Object.keys(multiplePayerAmounts).length === 0) {
                        handleSetCurrentUserPaidAll();
                      }
                    }}
                  >
                    <Users size={13} /> Multiple Payers
                  </button>
                </div>
              </div>

              {/* Single Payer Dropdown */}
              {payerMode === "single" ? (
                <select
                  className="select-field"
                  value={singlePayerId}
                  onChange={(e) => setSinglePayerId(e.target.value)}
                  required
                >
                  {groupMembers
                    .filter((m) => selectedParticipants.includes((m._id || m.id || m).toString()))
                    .map((m) => {
                      const id = (m._id || m.id || m).toString();
                      const isCurrent = currentUserId === id;
                      return (
                        <option key={id} value={id}>
                          {m.name || "Member"} {isCurrent ? "(You)" : ""}
                        </option>
                      );
                    })}
                </select>
              ) : (
                /* Multiple Payers Custom Checklist */
                <div
                  style={{
                    border: "1px solid var(--border-color)",
                    borderRadius: "var(--radius-lg)",
                    padding: "12px",
                    backgroundColor: "var(--bg-subtle)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-muted" style={{ fontSize: "12px" }}>
                      Enter amount paid by each person in split:
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="text-primary font-semibold"
                        style={{ fontSize: "11px" }}
                        onClick={handleSplitPayersEqually}
                      >
                        Split Equally
                      </button>
                      <span>•</span>
                      <button
                        type="button"
                        className="text-primary font-semibold"
                        style={{ fontSize: "11px" }}
                        onClick={handleSetCurrentUserPaidAll}
                      >
                        I Paid All
                      </button>
                    </div>
                  </div>

                  {groupMembers
                    .filter((m) => selectedParticipants.includes((m._id || m.id || m).toString()))
                    .map((member) => {
                      const memberId = (member._id || member.id || member).toString();
                    const isCurrentUser = currentUserId === memberId;

                    return (
                      <div
                        key={memberId}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "8px 10px",
                          borderRadius: "var(--radius-md)",
                          backgroundColor: "var(--bg-card)",
                          border: "1px solid var(--border-subtle)",
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <InitialAvatar name={member.name || "Member"} size="sm" />
                          <span className="font-semibold" style={{ fontSize: "13px" }}>
                            {member.name || "Member"} {isCurrentUser ? "(You)" : ""}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <span className="text-muted" style={{ fontSize: "12px" }}>
                            {currencySymbol}
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            className="input-field"
                            style={{
                              width: "100px",
                              padding: "4px 8px",
                              fontSize: "13px",
                              fontWeight: 600,
                            }}
                            value={multiplePayerAmounts[memberId] || ""}
                            onChange={(e) =>
                              setMultiplePayerAmounts({
                                ...multiplePayerAmounts,
                                [memberId]: e.target.value,
                              })
                            }
                          />
                        </div>
                      </div>
                    );
                  })}

                  {/* Multiple Payers Status Bar */}
                  <div
                    className="flex justify-between items-center pt-2 mt-1"
                    style={{ borderTop: "1px solid var(--border-subtle)", fontSize: "12px" }}
                  >
                    <span>
                      Total Paid:{" "}
                      <strong>{formatCurrency(totalPaidByMultiple)}</strong> /{" "}
                      {formatCurrency(numAmount)}
                    </span>
                    {Math.abs(totalPaidByMultiple - numAmount) <= 0.01 ? (
                      <span className="badge badge-success" style={{ fontSize: "11px" }}>
                        <Check size={12} /> Balanced
                      </span>
                    ) : (
                      <span className="badge badge-warning" style={{ fontSize: "11px" }}>
                        Remaining: {formatCurrency(numAmount - totalPaidByMultiple)}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Date */}
            <div className="form-group">
              <label className="form-label">Date</label>
              <div className="input-wrapper">
                <Calendar className="input-icon-left" size={18} />
                <input
                  type="date"
                  className="input-field has-icon-left"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Category */}
            <div className="form-group">
              <label className="form-label">
                Category <span className="form-label-optional">(Optional)</span>
              </label>
              <select
                className="select-field"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.label} value={c.label}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Description / Note */}
            <div className="form-group">
              <label className="form-label">
                Note <span className="form-label-optional">(Optional)</span>
              </label>
              <input
                type="text"
                className="input-field"
                placeholder="Add an optional note"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            {/* Split Type Selector */}
            <div className="form-group">
              <label className="form-label">How to split?</label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <button
                  type="button"
                  className={`btn ${splitType === "equal" ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setSplitType("equal")}
                >
                  Equal Split
                </button>
                <button
                  type="button"
                  className={`btn ${splitType === "exact" ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setSplitType("exact")}
                >
                  Exact Amounts
                </button>
              </div>
            </div>

            {/* Submit & Cancel Actions */}
            <div className="flex flex-col gap-2 mt-6">
              <button
                type="submit"
                className="btn btn-primary btn-lg w-full"
                disabled={loading}
              >
                {loading ? "Adding Expense..." : "Add Expense"}
              </button>
              <button
                type="button"
                className="btn btn-secondary w-full"
                onClick={() => navigate(-1)}
              >
                Cancel
              </button>
            </div>
          </div>
        </form>

        {/* Right Expense Summary Card */}
        <div className="expense-summary-card">
          <div
            className="flex items-center gap-2 pb-3"
            style={{ borderBottom: "1px solid var(--border-subtle)" }}
          >
            <Receipt size={18} color="var(--primary)" />
            <h3 className="font-bold" style={{ fontSize: "16px" }}>
              Expense Summary
            </h3>
          </div>

          <div className="flex flex-col gap-3">
            <div>
              <span className="text-muted" style={{ fontSize: "12px" }}>
                Total Expense
              </span>
              <div className="font-extrabold text-main" style={{ fontSize: "24px" }}>
                {formatCurrency(numAmount)}
              </div>
            </div>

            <div className="flex justify-between items-center" style={{ fontSize: "13px" }}>
              <span className="text-muted">You paid</span>
              <span className="font-semibold">{formatCurrency(userPaidAmount)}</span>
            </div>

            <div className="flex justify-between items-center" style={{ fontSize: "13px" }}>
              <span className="text-muted">Your share</span>
              <span className="font-semibold">{formatCurrency(userShareAmount)}</span>
            </div>

            <div
              className="flex justify-between items-center p-2 rounded-lg"
              style={{
                backgroundColor:
                  userNetDifference > 0.01
                    ? "var(--success-light)"
                    : userNetDifference < -0.01
                    ? "var(--danger-light)"
                    : "var(--bg-muted)",
                fontSize: "13px",
              }}
            >
              <span className="font-semibold">
                {userNetDifference > 0.01
                  ? "You will get"
                  : userNetDifference < -0.01
                  ? "You will owe"
                  : "Net Impact"}
              </span>
              <span
                className="font-bold"
                style={{
                  color:
                    userNetDifference > 0.01
                      ? "var(--success)"
                      : userNetDifference < -0.01
                      ? "var(--danger)"
                      : "var(--text-main)",
                }}
              >
                {formatCurrency(Math.abs(userNetDifference))}
              </span>
            </div>
          </div>

          {/* Split Between Checklist */}
          <div className="pt-4" style={{ borderTop: "1px solid var(--border-subtle)" }}>
            <div className="flex justify-between items-center mb-3">
              <span className="font-bold text-main" style={{ fontSize: "14px" }}>
                Split between ({participantCount})
              </span>
              <button
                type="button"
                className="text-primary font-semibold"
                style={{ fontSize: "12px" }}
                onClick={handleSelectAllParticipants}
              >
                {selectedParticipants.length === groupMembers.length
                  ? "Deselect Others"
                  : "Select All"}
              </button>
            </div>

            <div className="flex flex-col gap-1">
              {groupMembers.map((member) => {
                const memberId = (member._id || member.id || member).toString();
                const isSelected = selectedParticipants.includes(memberId);
                const isCurrentUser = currentUserId === memberId;

                return (
                  <div key={memberId} className="split-member-row">
                    <div className="flex items-center gap-3">
                      <InitialAvatar name={member.name || "Member"} size="sm" />
                      <span className="font-semibold" style={{ fontSize: "13px" }}>
                        {member.name || "Member"} {isCurrentUser ? "(You)" : ""}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      {splitType === "equal" ? (
                        <span
                          className="text-muted font-medium"
                          style={{ fontSize: "13px" }}
                        >
                          {isSelected ? formatCurrency(equalSharePerPerson) : "—"}
                        </span>
                      ) : (
                        <input
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          disabled={!isSelected}
                          className="input-field"
                          style={{
                            width: "90px",
                            padding: "4px 8px",
                            fontSize: "12px",
                          }}
                          value={exactAmounts[memberId] || ""}
                          onChange={(e) =>
                            setExactAmounts({
                              ...exactAmounts,
                              [memberId]: e.target.value,
                            })
                          }
                        />
                      )}

                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleParticipant(memberId)}
                        style={{
                          width: "16px",
                          height: "16px",
                          accentColor: "var(--primary)",
                          cursor: "pointer",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddExpense;
