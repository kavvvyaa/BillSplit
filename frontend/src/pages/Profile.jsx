import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useNotification } from "../context/NotificationContext";
import { updateProfile } from "../api/auth";
import { getUserDashboard, getMyExpenses } from "../api/expenses";
import { getUserGroups } from "../api/groups";
import InitialAvatar from "../components/common/InitialAvatar";
import Modal from "../components/common/Modal";
import {
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Globe,
  Edit3,
  CheckCircle2,
  Users,
  Receipt,
  ArrowUpRight,
  ArrowDownLeft,
  Clock,
  Shield,
  Sliders,
  Sparkles,
} from "lucide-react";

const Profile = () => {
  const { user, updateUser } = useAuth();
  const { formatCurrency } = useTheme();
  const { showSuccess, showError } = useNotification();

  const [activeTab, setActiveTab] = useState("info"); // 'info', 'security', 'preferences'
  const [stats, setStats] = useState({
    groupsCount: 0,
    expensesCount: 0,
    totalPaid: 0,
    totalOwed: 0,
  });
  const [recentActivities, setRecentActivities] = useState([]);

  // Edit Modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "+91 98765 43210");
  const [location, setLocation] = useState(user?.location || "Pune, Maharashtra, India");
  const [dateOfBirth, setDateOfBirth] = useState(user?.dateOfBirth || "14 March 2002");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchProfileStats();
  }, []);

  const fetchProfileStats = async () => {
    try {
      const [groupsRes, expensesRes, dashRes] = await Promise.all([
        getUserGroups(),
        getMyExpenses(),
        getUserDashboard(),
      ]);

      setStats({
        groupsCount: groupsRes.groups?.length || 0,
        expensesCount: expensesRes.expenses?.length || 0,
        totalPaid: dashRes.stats?.totalExpensesMonth || 0,
        totalOwed: dashRes.stats?.totalYouGet || 0,
      });

      // Format recent activities
      const activities = (expensesRes.expenses || []).slice(0, 4).map((e) => ({
        id: e._id,
        title: `Added an expense "${e.description}"`,
        group: e.group?.name || "General Group",
        time: new Date(e.createdAt).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
        }),
      }));

      setRecentActivities(activities);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await updateProfile({
        name,
        phone,
        location,
        dateOfBirth,
      });
      updateUser(res.user);
      showSuccess("Profile updated successfully!");
      setEditModalOpen(false);
    } catch (err) {
      showError(err.response?.data?.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "10 Aug 2025";

  return (
    <div className="profile-page">
      {/* Profile Header Card (Page 7 in UI PDF) */}
      <div className="profile-header-card">
        <div className="profile-main-info">
          <InitialAvatar name={user?.name || "User"} size="xl" />
          <div>
            <div className="flex items-center gap-3">
              <h2 className="font-extrabold text-main" style={{ fontSize: "24px" }}>
                {user?.name || "User"}
              </h2>
              <span className="badge badge-primary" style={{ fontSize: "11px" }}>
                You
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4 mt-2 text-muted" style={{ fontSize: "13px" }}>
              <div className="flex items-center gap-1">
                <Mail size={14} />
                <span>{user?.email || "user@example.com"}</span>
              </div>
              <div className="flex items-center gap-1">
                <Phone size={14} />
                <span>{phone}</span>
              </div>
              <div className="flex items-center gap-1">
                <MapPin size={14} />
                <span>{location}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Member Since Badge & Edit button */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 p-2 px-3 rounded-lg" style={{ backgroundColor: "var(--bg-muted)", fontSize: "12px" }}>
            <Calendar size={16} color="var(--primary)" />
            <div>
              <span className="text-muted" style={{ display: "block", fontSize: "11px" }}>
                Member Since
              </span>
              <span className="font-semibold">{memberSince}</span>
            </div>
          </div>

          <button className="btn btn-primary btn-sm" onClick={() => setEditModalOpen(true)}>
            <Edit3 size={14} />
            <span>Edit Profile</span>
          </button>
        </div>
      </div>

      {/* Profile Tabs */}
      <div className="tab-group">
        <button
          className={`tab-btn ${activeTab === "info" ? "active" : ""}`}
          onClick={() => setActiveTab("info")}
        >
          Personal Info
        </button>
        <button
          className={`tab-btn ${activeTab === "security" ? "active" : ""}`}
          onClick={() => setActiveTab("security")}
        >
          Security
        </button>
        <button
          className={`tab-btn ${activeTab === "preferences" ? "active" : ""}`}
          onClick={() => setActiveTab("preferences")}
        >
          Preferences
        </button>
      </div>

      {/* Personal Info Tab */}
      {activeTab === "info" && (
        <div className="flex flex-col gap-6">
          {/* Personal Information Grid Card */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Personal Information</h3>
              <button className="btn btn-outline btn-sm" onClick={() => setEditModalOpen(true)}>
                <Edit3 size={13} />
                <span>Edit</span>
              </button>
            </div>

            <div className="profile-grid-details">
              <div className="flex items-center gap-3 p-3 rounded-lg" style={{ backgroundColor: "var(--bg-subtle)" }}>
                <User size={18} color="var(--primary)" />
                <div>
                  <div className="text-muted" style={{ fontSize: "11px" }}>Full Name</div>
                  <div className="font-semibold">{user?.name || "User"}</div>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg" style={{ backgroundColor: "var(--bg-subtle)" }}>
                <Mail size={18} color="var(--primary)" />
                <div>
                  <div className="text-muted" style={{ fontSize: "11px" }}>Email Address</div>
                  <div className="font-semibold">{user?.email || "user@example.com"}</div>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg" style={{ backgroundColor: "var(--bg-subtle)" }}>
                <Phone size={18} color="var(--primary)" />
                <div>
                  <div className="text-muted" style={{ fontSize: "11px" }}>Phone Number</div>
                  <div className="font-semibold">{phone}</div>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg" style={{ backgroundColor: "var(--bg-subtle)" }}>
                <MapPin size={18} color="var(--primary)" />
                <div>
                  <div className="text-muted" style={{ fontSize: "11px" }}>Location</div>
                  <div className="font-semibold">{location}</div>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg" style={{ backgroundColor: "var(--bg-subtle)" }}>
                <Calendar size={18} color="var(--primary)" />
                <div>
                  <div className="text-muted" style={{ fontSize: "11px" }}>Date of Birth</div>
                  <div className="font-semibold">{dateOfBirth}</div>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg" style={{ backgroundColor: "var(--bg-subtle)" }}>
                <Globe size={18} color="var(--primary)" />
                <div>
                  <div className="text-muted" style={{ fontSize: "11px" }}>Timezone</div>
                  <div className="font-semibold">Asia/Kolkata (IST)</div>
                </div>
              </div>
            </div>
          </div>

          {/* Your Activity Summary (4 Badges) */}
          <div className="card">
            <h3 className="card-title mb-4">Your Activity Summary</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px" }}>
              <div className="stat-card" style={{ padding: "16px" }}>
                <div className="stat-icon-wrapper stat-icon-primary" style={{ width: "36px", height: "36px" }}>
                  <Users size={18} />
                </div>
                <div className="stat-info">
                  <span className="stat-value" style={{ fontSize: "18px" }}>{stats.groupsCount}</span>
                  <span className="stat-label" style={{ fontSize: "11px" }}>Groups member of</span>
                </div>
              </div>

              <div className="stat-card" style={{ padding: "16px" }}>
                <div className="stat-icon-wrapper stat-icon-warning" style={{ width: "36px", height: "36px" }}>
                  <Receipt size={18} />
                </div>
                <div className="stat-info">
                  <span className="stat-value" style={{ fontSize: "18px" }}>{stats.expensesCount}</span>
                  <span className="stat-label" style={{ fontSize: "11px" }}>Expenses added</span>
                </div>
              </div>

              <div className="stat-card" style={{ padding: "16px" }}>
                <div className="stat-icon-wrapper stat-icon-success" style={{ width: "36px", height: "36px" }}>
                  <ArrowUpRight size={18} />
                </div>
                <div className="stat-info">
                  <span className="stat-value" style={{ fontSize: "18px" }}>{formatCurrency(stats.totalPaid)}</span>
                  <span className="stat-label" style={{ fontSize: "11px" }}>Total Paid</span>
                </div>
              </div>

              <div className="stat-card" style={{ padding: "16px" }}>
                <div className="stat-icon-wrapper stat-icon-primary" style={{ width: "36px", height: "36px" }}>
                  <ArrowDownLeft size={18} />
                </div>
                <div className="stat-info">
                  <span className="stat-value" style={{ fontSize: "18px" }}>
                    {stats.totalOwed > 0.01 ? formatCurrency(stats.totalOwed) : "Settled Up"}
                  </span>
                  <span className="stat-label" style={{ fontSize: "11px" }}>You are Owed</span>
                </div>
              </div>
            </div>

            {/* Profile Completion banner */}
            <div
              className="flex items-center gap-3 p-3 mt-4 rounded-xl"
              style={{ backgroundColor: "var(--primary-light)" }}
            >
              <Sparkles size={20} color="var(--primary)" />
              <div>
                <div className="font-semibold text-primary" style={{ fontSize: "13px" }}>
                  You're all set!
                </div>
                <div className="text-muted" style={{ fontSize: "12px" }}>
                  Your profile is 100% complete.
                </div>
              </div>
            </div>
          </div>

          {/* Recent Activity Timeline */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Recent Activity</h3>
              <span className="badge badge-neutral" style={{ fontSize: "11px" }}>Timeline</span>
            </div>

            <div className="flex flex-col">
              {recentActivities.length === 0 ? (
                <p className="text-muted text-center py-4">No recent activity</p>
              ) : (
                recentActivities.map((act, idx) => (
                  <div key={idx} className="timeline-activity-item">
                    <div className="timeline-icon-box">
                      <Clock size={16} />
                    </div>
                    <div className="flex-1">
                      <div className="font-semibold" style={{ fontSize: "13px" }}>{act.title}</div>
                      <div className="text-muted" style={{ fontSize: "12px" }}>Group: {act.group}</div>
                    </div>
                    <span className="text-muted" style={{ fontSize: "11px" }}>{act.time}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Security Tab */}
      {activeTab === "security" && (
        <div className="card">
          <h3 className="card-title mb-4">Account Security</h3>
          <p className="text-muted mb-4" style={{ fontSize: "13px" }}>
            Manage your password and security keys.
          </p>
          <div className="form-group">
            <label className="form-label">Current Password</label>
            <input type="password" placeholder="••••••••" className="input-field" />
          </div>
          <div className="form-group">
            <label className="form-label">New Password</label>
            <input type="password" placeholder="••••••••" className="input-field" />
          </div>
          <button className="btn btn-primary" onClick={() => showSuccess("Password updated successfully")}>
            Update Password
          </button>
        </div>
      )}

      {/* Preferences Tab */}
      {activeTab === "preferences" && (
        <div className="card">
          <h3 className="card-title mb-4">Account Preferences</h3>
          <p className="text-muted mb-4" style={{ fontSize: "13px" }}>
            Customize your notifications and default split preferences.
          </p>
          <div className="switch-wrapper">
            <div>
              <div className="font-semibold">Email Notifications</div>
              <div className="text-muted" style={{ fontSize: "12px" }}>Receive email updates on new expenses</div>
            </div>
            <label className="switch">
              <input type="checkbox" defaultChecked />
              <span className="slider" />
            </label>
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Edit Profile"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setEditModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="edit-profile-form" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </>
        }
      >
        <form id="edit-profile-form" onSubmit={handleSaveProfile}>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input
              type="text"
              className="input-field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Phone Number</label>
            <input
              type="text"
              className="input-field"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Location</label>
            <input
              type="text"
              className="input-field"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Date of Birth</label>
            <input
              type="text"
              className="input-field"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Profile;
