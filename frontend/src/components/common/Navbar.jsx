import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  Bell,
  Sun,
  Moon,
  Plus,
  Menu,
  CheckCheck,
  CheckCircle2,
  Receipt,
  ArrowUpRight,
  ArrowDownLeft,
  Edit2,
  Users,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useNotification } from "../../context/NotificationContext";
import InitialAvatar from "./InitialAvatar";

const Navbar = ({ onToggleSidebar }) => {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { notifications, unreadCount, markAsRead, markAllAsRead, loading } = useNotification();
  const location = useLocation();
  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState(false);

  const handleToggleNotifications = () => {
    setShowNotifications(!showNotifications);
  };

  const formatTimeAgo = (isoString) => {
    if (!isoString) return "";
    const diffMs = Date.now() - new Date(isoString).getTime();
    if (diffMs < 0) return "Just now";
    const minutes = Math.floor(diffMs / (1000 * 60));
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(isoString).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });
  };

  const getNotifIcon = (type) => {
    switch (type) {
      case "SETTLEMENT_RECORDED":
        return <CheckCircle2 size={16} color="var(--success)" />;
      case "NEW_EXPENSE":
        return <Receipt size={16} color="var(--primary)" />;
      case "PAYMENT_DUE":
        return <ArrowUpRight size={16} color="var(--warning)" />;
      case "PAYMENT_RECEIVED":
        return <ArrowDownLeft size={16} color="var(--success)" />;
      case "EXPENSE_UPDATED":
        return <Edit2 size={16} color="var(--primary)" />;
      default:
        return <Bell size={16} color="var(--primary)" />;
    }
  };

  // Derive title & subtitle based on current route
  const getPageInfo = () => {
    const path = location.pathname;
    if (path === "/" || path === "/dashboard") {
      return {
        title: `Good day, ${user?.name?.split(" ")[0] || "there"}! 👋`,
        subtitle: "Here's what's happening with your groups and expenses",
      };
    }
    if (path === "/groups") {
      return {
        title: "Groups",
        subtitle: "All your groups in one place",
      };
    }
    if (path.startsWith("/groups/")) {
      return {
        title: "Group Details",
        subtitle: "Manage expenses, members and settlement dues",
      };
    }
    if (path === "/expenses") {
      return {
        title: "Expenses",
        subtitle: "All your group expenses in one place",
      };
    }
    if (path === "/expenses/new") {
      return {
        title: "Add New Expense",
        subtitle: "Add expense details and split it with your group",
      };
    }
    if (path === "/settlements") {
      return {
        title: "Settlements",
        subtitle: "Settle up and clear your dues effortlessly",
      };
    }
    if (path === "/analytics") {
      return {
        title: "Analytics",
        subtitle: "Insights and breakdown of your group expenses",
      };
    }
    if (path === "/profile") {
      return {
        title: "Profile",
        subtitle: "Manage your personal information and preferences",
      };
    }
    if (path === "/settings") {
      return {
        title: "Settings",
        subtitle: "Manage your preferences and account settings",
      };
    }
    return {
      title: "BillSplit",
      subtitle: "Smart Group Expense Sharing",
    };
  };

  const pageInfo = getPageInfo();

  return (
    <header className="top-navbar">
      <div className="flex items-center gap-3">
        <button
          className="menu-toggle-btn"
          onClick={onToggleSidebar}
          aria-label="Toggle Navigation"
        >
          <Menu size={22} />
        </button>

        <div className="page-heading">
          <h1 className="page-title">{pageInfo.title}</h1>
          <p className="page-subtitle">{pageInfo.subtitle}</p>
        </div>
      </div>

      <div className="nav-actions">
        {/* Quick Add Expense Action Button */}
        {location.pathname !== "/expenses/new" && (
          <Link to="/expenses/new" className="btn btn-primary btn-sm">
            <Plus size={16} />
            <span>Add Expense</span>
          </Link>
        )}

        {/* Theme Switcher */}
        <button
          className="nav-btn-icon"
          onClick={toggleTheme}
          title={`Switch to ${theme === "light" ? "Dark" : "Light"} mode`}
          aria-label="Toggle theme"
        >
          {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
        </button>

        {/* User-Specific Notifications Bell */}
        <div style={{ position: "relative" }}>
          <button
            className="nav-btn-icon"
            onClick={handleToggleNotifications}
            title="Notifications"
            aria-label="Notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && <span className="badge-dot">{unreadCount}</span>}
          </button>

          {showNotifications && (
            <div
              className="card"
              style={{
                position: "absolute",
                right: 0,
                top: "48px",
                width: "320px",
                padding: "16px",
                zIndex: 50,
                boxShadow: "var(--shadow-xl)",
              }}
            >
              <div className="flex justify-between items-center mb-3">
                <span className="font-semibold" style={{ fontSize: 13 }}>
                  Notifications
                </span>
                {unreadCount > 0 ? (
                  <button
                    onClick={markAllAsRead}
                    className="text-primary hover:underline font-medium"
                    style={{ fontSize: 11, background: "none", border: "none", cursor: "pointer", padding: 0 }}
                  >
                    Mark all as read
                  </button>
                ) : (
                  <span className="text-muted flex items-center gap-1" style={{ fontSize: 11 }}>
                    <CheckCheck size={13} color="var(--success)" /> All read
                  </span>
                )}
              </div>

              <div
                className="flex flex-col gap-2"
                style={{ maxHeight: "320px", overflowY: "auto" }}
              >
                {loading ? (
                  <div className="text-center text-muted py-6" style={{ fontSize: 12 }}>
                    Loading notifications...
                  </div>
                ) : notifications.length === 0 ? (
                  <div
                    className="text-center text-muted py-6 flex flex-col items-center gap-1"
                    style={{ fontSize: 12 }}
                  >
                    <Bell size={26} style={{ opacity: 0.35, marginBottom: 4 }} />
                    <span className="font-semibold text-main" style={{ fontSize: 13 }}>
                      No notifications yet
                    </span>
                    <span>You're all caught up!</span>
                  </div>
                ) : (
                  notifications.map((notif) => {
                    const notifId = notif._id || notif.id;
                    const contextText = notif.groupName
                      ? notif.expenseDescription
                        ? `${notif.groupName} • ${notif.expenseDescription}`
                        : notif.groupName
                      : "";

                    return (
                      <div
                        key={notifId}
                        onClick={() => !notif.isRead && markAsRead(notifId)}
                        style={{
                          fontSize: 12,
                          padding: "10px 12px",
                          backgroundColor: notif.isRead
                            ? "var(--bg-muted)"
                            : "var(--primary-light)",
                          borderRadius: "8px",
                          border: notif.isRead
                            ? "1px solid var(--border-subtle)"
                            : "1px solid var(--primary-border)",
                          cursor: notif.isRead ? "default" : "pointer",
                          transition: "background-color 0.15s ease",
                        }}
                      >
                        <div className="flex items-start gap-2">
                          <div style={{ marginTop: 2, flexShrink: 0 }}>
                            {getNotifIcon(notif.type)}
                          </div>
                          <div className="flex flex-col flex-1" style={{ minWidth: 0 }}>
                            <div className="flex justify-between items-center mb-1">
                              <span
                                className="font-semibold text-main truncate"
                                style={{ fontSize: 12 }}
                              >
                                {notif.title}
                              </span>
                              <span
                                className="text-muted flex-shrink-0"
                                style={{ fontSize: 10, marginLeft: 6 }}
                              >
                                {formatTimeAgo(notif.createdAt || notif.timestamp)}
                              </span>
                            </div>
                            <div
                              className="text-main"
                              style={{ fontSize: 11, lineHeight: "1.4" }}
                            >
                              {notif.message}
                            </div>
                            {contextText && (
                              <div
                                className="text-muted"
                                style={{ fontSize: 10, marginTop: 4, fontWeight: 500 }}
                              >
                                {contextText}
                              </div>
                            )}
                          </div>
                          {!notif.isRead && (
                            <span
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: "50%",
                                backgroundColor: "var(--primary)",
                                marginTop: 6,
                                flexShrink: 0,
                              }}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Initial Avatar shortcut to Profile */}
        <Link to="/profile" title="View Profile" style={{ display: "flex" }}>
          <InitialAvatar name={user?.name || "User"} size="sm" />
        </Link>
      </div>
    </header>
  );
};

export default Navbar;
