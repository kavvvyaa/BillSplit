import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { useAuth } from "./AuthContext";
import {
  getNotifications,
  getUnreadCount,
  markNotificationAsRead as apiMarkAsRead,
  markAllNotificationsAsRead as apiMarkAllAsRead,
  deleteNotification as apiDeleteNotification,
} from "../api/notifications";

const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const [toasts, setToasts] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const currentUserId = (user?._id || user?.id)?.toString();

  // Fetch real notifications from database
  const refreshNotifications = useCallback(async () => {
    if (!currentUserId || !isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    try {
      setLoading(true);
      const [notifData, countData] = await Promise.all([
        getNotifications(),
        getUnreadCount(),
      ]);

      const items = notifData.notifications || [];
      setNotifications(items);
      setUnreadCount(countData.unreadCount !== undefined ? countData.unreadCount : items.filter((n) => !n.isRead).length);
    } catch (err) {
      console.error("Error fetching notifications from server:", err);
    } finally {
      setLoading(false);
    }
  }, [currentUserId, isAuthenticated]);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  // Mark single notification as read in MongoDB
  const markAsRead = useCallback(
    async (id) => {
      if (!id) return;
      try {
        // Optimistic UI update
        setNotifications((prev) =>
          prev.map((n) => (n._id === id || n.id === id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));

        const res = await apiMarkAsRead(id);
        if (res && res.unreadCount !== undefined) {
          setUnreadCount(res.unreadCount);
        }
      } catch (err) {
        console.error("Error marking notification as read:", err);
        refreshNotifications();
      }
    },
    [refreshNotifications]
  );

  // Mark all notifications as read in MongoDB
  const markAllAsRead = useCallback(async () => {
    try {
      // Optimistic UI update
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);

      await apiMarkAllAsRead();
    } catch (err) {
      console.error("Error marking all notifications as read:", err);
      refreshNotifications();
    }
  }, [refreshNotifications]);

  // Delete a notification in MongoDB
  const removeNotification = useCallback(
    async (id) => {
      if (!id) return;
      try {
        setNotifications((prev) => prev.filter((n) => n._id !== id && n.id !== id));
        const res = await apiDeleteNotification(id);
        if (res && res.unreadCount !== undefined) {
          setUnreadCount(res.unreadCount);
        }
      } catch (err) {
        console.error("Error deleting notification:", err);
        refreshNotifications();
      }
    },
    [refreshNotifications]
  );

  // Remove notifications related to an expense
  const removeNotificationsByExpenseId = useCallback(
    (expenseId) => {
      if (!expenseId) return;
      setNotifications((prev) =>
        prev.filter((n) => {
          const expId = (n.expense?._id || n.expense || n.settlement?._id || n.settlement)?.toString();
          return expId !== expenseId.toString();
        })
      );
      refreshNotifications();
    },
    [refreshNotifications]
  );

  // Remove notifications related to a group
  const removeNotificationsByGroupId = useCallback(
    (groupId) => {
      if (!groupId) return;
      setNotifications((prev) =>
        prev.filter((n) => {
          const gId = (n.group?._id || n.group)?.toString();
          return gId !== groupId.toString();
        })
      );
      refreshNotifications();
    },
    [refreshNotifications]
  );

  // Toast alert system
  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const addToast = useCallback(
    (message, type = "info", duration = 4000) => {
      const id = Math.random().toString(36).substring(2, 9);
      setToasts((prev) => [...prev, { id, message, type }]);

      if (duration) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }
    },
    [removeToast]
  );

  const showSuccess = useCallback((msg) => addToast(msg, "success"), [addToast]);
  const showError = useCallback((msg) => addToast(msg, "error"), [addToast]);
  const showInfo = useCallback((msg) => addToast(msg, "info"), [addToast]);

  return (
    <NotificationContext.Provider
      value={{
        addToast,
        showSuccess,
        showError,
        showInfo,
        notifications,
        unreadCount,
        loading,
        markAsRead,
        markAllAsRead,
        removeNotification,
        refreshNotifications,
        removeNotificationsByExpenseId,
        removeNotificationsByGroupId,
      }}
    >
      {children}
      <div className="toast-container">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.type}`}>
            {toast.type === "success" && (
              <CheckCircle2 size={18} color="var(--success)" />
            )}
            {toast.type === "error" && (
              <AlertCircle size={18} color="var(--danger)" />
            )}
            {toast.type === "info" && (
              <Info size={18} color="var(--primary)" />
            )}
            <span style={{ flex: 1 }}>{toast.message}</span>
            <button
              onClick={() => removeToast(toast.id)}
              style={{ color: "var(--text-subtle)", padding: 2 }}
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
};

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error("useNotification must be used within a NotificationProvider");
  }
  return context;
};
