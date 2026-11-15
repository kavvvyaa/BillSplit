import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Receipt,
  ArrowLeftRight,
  PieChart,
  Settings,
  User,
  LogOut,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import InitialAvatar from "./InitialAvatar";

const Sidebar = ({ isOpen, onClose }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navItems = [
    { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { name: "Groups", path: "/groups", icon: Users },
    { name: "Expenses", path: "/expenses", icon: Receipt },
    { name: "Settlements", path: "/settlements", icon: ArrowLeftRight },
    { name: "Analytics", path: "/analytics", icon: PieChart },
    { name: "Settings", path: "/settings", icon: Settings },
  ];

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className={`sidebar-backdrop ${isOpen ? "open" : ""}`}
        onClick={onClose}
      />

      <aside className={`sidebar ${isOpen ? "open" : ""}`}>
        {/* Brand Logo & Name */}
        <div className="sidebar-header">
          <div className="brand-logo">₹</div>
          <span className="brand-title">BillSplit</span>
        </div>

        {/* Navigation Items */}
        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `nav-item ${isActive ? "active" : ""}`
                }
                onClick={onClose}
              >
                <Icon className="nav-icon" />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar Footer with User Profile (No Go Premium as requested) */}
        <div className="sidebar-footer">
          <NavLink
            to="/profile"
            className="user-profile-summary"
            onClick={onClose}
          >
            <InitialAvatar name={user?.name || "User"} size="sm" />
            <div className="flex-1 truncate" style={{ minWidth: 0 }}>
              <div className="user-meta-name truncate">
                {user?.name || "My Account"}
              </div>
              <div className="user-meta-email truncate">
                {user?.email || "user@example.com"}
              </div>
            </div>
          </NavLink>

          <button className="sidebar-logout-btn" onClick={handleLogout}>
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
