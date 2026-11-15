import React, { useState } from "react";
import { createGroup } from "../../api/groups";
import { useNotification } from "../../context/NotificationContext";
import Modal from "../common/Modal";
import { Sparkles, ShieldCheck, ArrowRight } from "lucide-react";

const POPULAR_SUGGESTIONS = [
  { name: "Goa Trip", icon: "🌴", category: "Trip", color: "linear-gradient(135deg, #93C5FD, #60A5FA)" },
  { name: "Flat 302", icon: "🏠", category: "Home / Flat", color: "linear-gradient(135deg, #A7F3D0, #34D399)" },
  { name: "Weekend Party", icon: "🎉", category: "Party", color: "linear-gradient(135deg, #FBCFE8, #F472B6)" },
  { name: "Office Lunch", icon: "🍕", category: "Office", color: "linear-gradient(135deg, #FEF08A, #FACC15)" },
  { name: "Manali Trek", icon: "🏔️", category: "Trip", color: "linear-gradient(135deg, #E9D5FF, #C084FC)" },
  { name: "Movie Night", icon: "🎬", category: "Party", color: "linear-gradient(135deg, #93C5FD, #818CF8)" },
];

const COVER_ICONS = ["🌴", "🏠", "🏔️", "🎂", "🍕", "🍿", "🚗", "🧳", "🛍️", "🎬", "⚽", "🎸"];

const THEME_COLORS = [
  { id: "mint", gradient: "linear-gradient(135deg, #A7F3D0, #34D399)" },
  { id: "blue", gradient: "linear-gradient(135deg, #93C5FD, #60A5FA)" },
  { id: "indigo", gradient: "linear-gradient(135deg, #C7D2FE, #818CF8)" },
  { id: "yellow", gradient: "linear-gradient(135deg, #FEF08A, #FACC15)" },
  { id: "pink", gradient: "linear-gradient(135deg, #FBCFE8, #F472B6)" },
];

const CreateGroupModal = ({ isOpen, onClose, onGroupCreated }) => {
  const { showSuccess, showError } = useNotification();

  // Form State
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Trip");
  const [coverIcon, setCoverIcon] = useState("🏔️");
  const [coverColor, setCoverColor] = useState("linear-gradient(135deg, #93C5FD, #60A5FA)");

  const [loading, setLoading] = useState(false);

  const handleSelectSuggestion = (item) => {
    setName(item.name);
    setCoverIcon(item.icon);
    setCoverColor(item.color);
    setCategory(item.category);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      showError("Please enter a group name");
      return;
    }

    try {
      setLoading(true);
      const data = await createGroup({
        name: name.trim(),
        category,
        description: description.trim(),
        coverIcon,
        coverColor,
      });
      showSuccess(`Group "${data.group.name}" created successfully!`);
      // Reset form
      setName("");
      setDescription("");
      setCategory("Trip");
      setCoverIcon("🏔️");
      setCoverColor("linear-gradient(135deg, #93C5FD, #60A5FA)");
      if (onGroupCreated) onGroupCreated(data.group);
      onClose();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to create group");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="1040px"
      title="Create a New Group"
    >
      <div className="create-group-modal-content">
        {/* Header Subtitle */}
        <p className="text-muted mb-4" style={{ fontSize: "13px", marginTop: "-6px" }}>
          Organize shared expenses for trips, flatmates, events, and friends
        </p>

        {/* Create Group 2-Column Grid Layout */}
        <div className="create-group-grid">
          {/* Left Column: Form */}
          <div className="card create-group-card-left" style={{ padding: "22px" }}>
            <form onSubmit={handleCreateSubmit}>
              <div className="flex items-center gap-2 font-bold text-main mb-4" style={{ fontSize: "16px" }}>
                <Sparkles size={18} className="text-primary" />
                <span>Group Details</span>
              </div>

              {/* Group Name */}
              <div className="form-group mb-3">
                <label className="form-label flex justify-between items-center">
                  <span>
                    Group Name <span className="text-danger">*</span>
                  </span>
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="Use something memorable for your members"
                  maxLength={40}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoFocus
                />
                <div className="flex justify-between items-center text-muted mt-1" style={{ fontSize: "11px" }}>
                  <span>Use something memorable for your members</span>
                  <span>{name.length}/40</span>
                </div>
              </div>

              {/* Description (Optional) */}
              <div className="form-group mb-4">
                <label className="form-label">
                  Description <span className="form-label-optional">(Optional)</span>
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="What's this group for? e.g. Summer trip expenses"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              {/* Popular Suggestions */}
              <div className="form-group mb-4">
                <label
                  className="form-label"
                  style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "6px" }}
                >
                  Popular Suggestions
                </label>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_SUGGESTIONS.map((item) => (
                    <button
                      type="button"
                      key={item.name}
                      className={`suggestion-pill ${name === item.name ? "active" : ""}`}
                      onClick={() => handleSelectSuggestion(item)}
                    >
                      <span>{item.name}</span>
                      <span>{item.icon}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Choose Cover Icon */}
              <div className="form-group mb-4">
                <label
                  className="form-label"
                  style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "6px" }}
                >
                  Choose Cover Icon
                </label>
                <div className="cover-icons-grid">
                  {COVER_ICONS.map((icon) => (
                    <button
                      type="button"
                      key={icon}
                      className={`cover-icon-btn ${coverIcon === icon ? "active" : ""}`}
                      onClick={() => setCoverIcon(icon)}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>

              {/* Cover Theme Color */}
              <div className="form-group mb-5">
                <label
                  className="form-label"
                  style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "6px" }}
                >
                  Cover Theme Color
                </label>
                <div className="theme-colors-row flex items-center gap-3">
                  {THEME_COLORS.map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      className={`color-swatch-btn ${coverColor === c.gradient ? "active" : ""}`}
                      style={{ background: c.gradient }}
                      onClick={() => setCoverColor(c.gradient)}
                      aria-label={`Select ${c.id} theme color`}
                    />
                  ))}
                </div>
              </div>

              {/* Buttons Footer */}
              <div className="flex items-center gap-3 pt-3" style={{ borderTop: "1px solid var(--border-subtle)" }}>
                <button
                  type="button"
                  className="btn btn-secondary flex-1"
                  onClick={onClose}
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary flex-1"
                  disabled={loading || !name.trim()}
                >
                  {loading ? "Creating..." : "Create Group"}
                </button>
              </div>
            </form>
          </div>

          {/* Right Column: Live Preview & Sharing Info */}
          <div className="flex flex-col gap-4">
            {/* Live Preview Card */}
            <div className="card create-group-card-right" style={{ padding: "20px" }}>
              <div className="flex items-center justify-between mb-3">
                <span className="font-bold text-main" style={{ fontSize: "14px" }}>
                  Live Preview
                </span>
                <span className="text-muted" style={{ fontSize: "11px" }}>
                  How it will look on dashboard
                </span>
              </div>

              {/* Preview Card Widget */}
              <div
                className="preview-group-widget"
                style={{
                  borderRadius: "var(--radius-lg)",
                  overflow: "hidden",
                  border: "1px solid var(--border-color)",
                  backgroundColor: "var(--bg-card)",
                  boxShadow: "var(--shadow-sm)",
                }}
              >
                {/* Top Cover Banner */}
                <div
                  style={{
                    height: "110px",
                    background: coverColor,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    position: "relative",
                    transition: "background 0.3s ease",
                  }}
                >
                  <div
                    style={{
                      width: "52px",
                      height: "44px",
                      backgroundColor: "rgba(255, 255, 255, 0.85)",
                      backdropFilter: "blur(4px)",
                      borderRadius: "var(--radius-md)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "26px",
                      boxShadow: "0 2px 8px rgba(0, 0, 0, 0.1)",
                    }}
                  >
                    {coverIcon}
                  </div>
                </div>

                {/* Body Details */}
                <div style={{ padding: "18px" }}>
                  <h4
                    className="font-bold text-main truncate"
                    style={{ fontSize: "17px", marginBottom: "4px" }}
                  >
                    {name.trim() || "goa trip"}
                  </h4>
                  <p className="text-muted" style={{ fontSize: "12px", marginBottom: "16px" }}>
                    1 member • Created by You
                  </p>

                  <div
                    className="flex justify-between items-center py-3"
                    style={{
                      borderTop: "1px solid var(--border-subtle)",
                      borderBottom: "1px solid var(--border-subtle)",
                      fontSize: "12px",
                    }}
                  >
                    <div>
                      <div
                        className="text-muted"
                        style={{ fontSize: "10px", textTransform: "uppercase", fontWeight: 600 }}
                      >
                        Total Expenses
                      </div>
                      <div className="font-bold text-main" style={{ fontSize: "14px" }}>
                        ₹0.00
                      </div>
                    </div>
                    <div className="text-right">
                      <div
                        className="text-muted"
                        style={{ fontSize: "10px", textTransform: "uppercase", fontWeight: 600 }}
                      >
                        Your Balance
                      </div>
                      <div className="font-semibold text-muted" style={{ fontSize: "13px" }}>
                        All settled up
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex items-center justify-end gap-1 text-primary font-semibold mt-3"
                    style={{ fontSize: "13px" }}
                  >
                    <span>View Details</span>
                    <ArrowRight size={14} />
                  </div>
                </div>
              </div>
            </div>

            {/* Instant Group Sharing Box */}
            <div
              className="card"
              style={{
                padding: "18px",
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border-color)",
              }}
            >
              <div
                className="flex items-center gap-2 font-semibold text-main mb-2"
                style={{ fontSize: "13px" }}
              >
                <ShieldCheck size={16} className="text-primary" />
                <span>Instant Group Sharing</span>
              </div>
              <p className="text-muted" style={{ fontSize: "12px", lineHeight: "1.4" }}>
                After creating the group, an exclusive 6-character Invite Code will be automatically generated so you can easily invite friends and housemates!
              </p>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default CreateGroupModal;
