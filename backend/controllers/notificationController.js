const Notification = require("../models/Notification");

// GET /api/notifications
const getUserNotifications = async (req, res) => {
    try {
        const notifications = await Notification.find({ recipient: req.userId })
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();

        res.status(200).json({
            notifications,
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to fetch notifications",
            error: error.message,
        });
    }
};

// GET /api/notifications/unread-count
const getUnreadCount = async (req, res) => {
    try {
        const unreadCount = await Notification.countDocuments({
            recipient: req.userId,
            isRead: false,
        });

        res.status(200).json({
            unreadCount,
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to fetch unread count",
            error: error.message,
        });
    }
};

// PUT /api/notifications/:id/read
const markAsRead = async (req, res) => {
    try {
        const { id } = req.params;

        const notification = await Notification.findOneAndUpdate(
            { _id: id, recipient: req.userId },
            { $set: { isRead: true } },
            { new: true }
        );

        if (!notification) {
            return res.status(404).json({
                message: "Notification not found",
            });
        }

        const unreadCount = await Notification.countDocuments({
            recipient: req.userId,
            isRead: false,
        });

        res.status(200).json({
            message: "Notification marked as read",
            notification,
            unreadCount,
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to update notification",
            error: error.message,
        });
    }
};

// PUT /api/notifications/read-all
const markAllAsRead = async (req, res) => {
    try {
        await Notification.updateMany(
            { recipient: req.userId, isRead: false },
            { $set: { isRead: true } }
        );

        res.status(200).json({
            message: "All notifications marked as read",
            unreadCount: 0,
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to mark all as read",
            error: error.message,
        });
    }
};

// DELETE /api/notifications/:id
const deleteNotification = async (req, res) => {
    try {
        const { id } = req.params;

        const deleted = await Notification.findOneAndDelete({
            _id: id,
            recipient: req.userId,
        });

        if (!deleted) {
            return res.status(404).json({
                message: "Notification not found",
            });
        }

        const unreadCount = await Notification.countDocuments({
            recipient: req.userId,
            isRead: false,
        });

        res.status(200).json({
            message: "Notification deleted",
            deletedId: id,
            unreadCount,
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to delete notification",
            error: error.message,
        });
    }
};

// DELETE /api/notifications
const clearAllNotifications = async (req, res) => {
    try {
        await Notification.deleteMany({ recipient: req.userId });

        res.status(200).json({
            message: "All notifications cleared",
            unreadCount: 0,
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to clear notifications",
            error: error.message,
        });
    }
};

module.exports = {
    getUserNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAllNotifications,
};
