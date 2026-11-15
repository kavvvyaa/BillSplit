import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getUserGroups, deleteGroup, leaveGroup } from "../api/groups";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useNotification } from "../context/NotificationContext";
import CreateGroupModal from "../components/group/CreateGroupModal";
import JoinGroupModal from "../components/group/JoinGroupModal";
import EditGroupModal from "../components/group/EditGroupModal";
import { copyToClipboard } from "../utils/clipboard";
import {
  Users,
  Plus,
  KeyRound,
  Search,
  ArrowRight,
  MoreVertical,
  Trash2,
  LogOut,
  Copy,
  Check,
  Plane,
  Briefcase,
  Cake,
  Mountain,
  Home,
  Tag,
  Edit3,
} from "lucide-react";

export const getGroupEmoji = (category = "", name = "") => {
  const text = `${category} ${name}`.toLowerCase();
  if (text.includes("trip") || text.includes("vacation") || text.includes("goa") || text.includes("beach")) return "🌴";
  if (text.includes("mountain") || text.includes("manali") || text.includes("trek") || text.includes("hike")) return "🏔️";
  if (text.includes("office") || text.includes("work") || text.includes("corp")) return "💼";
  if (text.includes("party") || text.includes("birthday") || text.includes("bash") || text.includes("celebration")) return "🎂";
  if (text.includes("flat") || text.includes("room") || text.includes("home") || text.includes("house")) return "🏠";
  return "👥";
};

const Groups = () => {
  const { user } = useAuth();
  const { formatCurrency } = useTheme();
  const { showSuccess, showError } = useNotification();
  const navigate = useNavigate();

  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeMenuGroupId, setActiveMenuGroupId] = useState(null);
  const [copiedCodeId, setCopiedCodeId] = useState(null);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedGroupToEdit, setSelectedGroupToEdit] = useState(null);

  useEffect(() => {
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    try {
      setLoading(true);
      const data = await getUserGroups();
      setGroups(data.groups || []);
    } catch (err) {
      console.error(err);
      showError("Failed to fetch groups");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyInviteCode = async (rawCode, id, e) => {
    e.stopPropagation();
    const code = rawCode || id?.slice(-6).toUpperCase();
    if (!code) return;
    const ok = await copyToClipboard(code);
    if (ok) {
      setCopiedCodeId(id);
      showSuccess(`Invite code ${code} copied to clipboard!`);
      setTimeout(() => setCopiedCodeId(null), 2500);
    } else {
      showError("Could not copy invite code");
    }
    setActiveMenuGroupId(null);
  };

  const handleDeleteGroup = async (groupId, groupName, e) => {
    e.stopPropagation();
    if (!window.confirm(`Are you sure you want to delete "${groupName}"? All its expenses will also be deleted.`)) {
      return;
    }

    try {
      await deleteGroup(groupId);
      showSuccess(`Group "${groupName}" deleted`);
      setGroups((prev) => prev.filter((g) => g._id !== groupId));
    } catch (err) {
      showError(err.response?.data?.message || "Failed to delete group");
    } finally {
      setActiveMenuGroupId(null);
    }
  };

  const handleLeaveGroup = async (groupId, groupName, e) => {
    e.stopPropagation();
    if (!window.confirm(`Are you sure you want to leave "${groupName}"?`)) {
      return;
    }

    try {
      await leaveGroup(groupId);
      showSuccess(`You left "${groupName}"`);
      setGroups((prev) => prev.filter((g) => g._id !== groupId));
    } catch (err) {
      showError(err.response?.data?.message || "Failed to leave group");
    } finally {
      setActiveMenuGroupId(null);
    }
  };

  const filteredGroups = groups.filter((g) =>
    g.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    return new Date(dateStr).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="groups-page">
      {/* Top Search & Actions Bar */}
      <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 mb-6">
        <div className="input-wrapper" style={{ maxWidth: "360px", width: "100%" }}>
          <Search className="input-icon-left" size={18} />
          <input
            type="text"
            className="input-field has-icon-left"
            placeholder="Search groups..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            className="btn btn-secondary"
            onClick={() => setJoinModalOpen(true)}
          >
            <KeyRound size={16} />
            <span>Join with Code</span>
          </button>

          <button
            className="btn btn-primary"
            onClick={() => setCreateModalOpen(true)}
          >
            <Plus size={16} />
            <span>Create Group</span>
          </button>
        </div>
      </div>

      {/* Groups Grid */}
      {loading ? (
        <div className="text-center py-12 text-muted">Loading your groups...</div>
      ) : filteredGroups.length === 0 ? (
        <div className="card text-center py-12">
          <Users size={48} className="text-muted" style={{ margin: "0 auto 12px" }} />
          <h3 className="font-bold text-main" style={{ fontSize: "18px", marginBottom: "6px" }}>
            {searchQuery ? "No matching groups found" : "No groups yet"}
          </h3>
          <p className="text-muted" style={{ fontSize: "14px", marginBottom: "20px" }}>
            {searchQuery
              ? "Try searching for a different group name"
              : "Create a group to start splitting bills with your friends or roommates"}
          </p>
          <button className="btn btn-primary" onClick={() => setCreateModalOpen(true)}>
            <Plus size={16} />
            <span>Create Group</span>
          </button>
        </div>
      ) : (
        <div className="groups-grid">
          {filteredGroups.map((group) => {
            const isCreator =
              (group.createdBy?._id || group.createdBy)?.toString() ===
              (user?._id || user?.id)?.toString();

            return (
              <div
                key={group._id}
                className="group-card"
                onClick={() => navigate(`/groups/${group._id}`)}
                style={{ cursor: "pointer", position: "relative" }}
              >
                {/* Header: Icon + Name + 3-dots Menu */}
                <div className="group-card-header">
                  <div className="group-identity">
                    <div
                      className="group-icon-badge"
                      style={{
                        background: group.coverColor || "var(--primary-light)",
                        color: group.coverColor ? "#1E293B" : "inherit",
                      }}
                    >
                      {group.coverIcon || getGroupEmoji(group.category, group.name)}
                    </div>
                    <div>
                      <h3 className="group-name">{group.name}</h3>
                      <div className="group-members-count">
                        <Users size={13} />
                        <span>{group.members?.length || 1} members</span>
                        <span>•</span>
                        <span>Created {formatDate(group.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  {/* 3-dots dropdown */}
                  <div style={{ position: "relative" }} onClick={(e) => e.stopPropagation()}>
                    <button
                      className="btn-icon-only text-muted"
                      onClick={() =>
                        setActiveMenuGroupId(
                          activeMenuGroupId === group._id ? null : group._id
                        )
                      }
                      aria-label="Group menu"
                    >
                      <MoreVertical size={18} />
                    </button>

                    {activeMenuGroupId === group._id && (
                      <div
                        className="card"
                        style={{
                          position: "absolute",
                          right: 0,
                          top: "36px",
                          width: "180px",
                          padding: "6px",
                          zIndex: 30,
                          boxShadow: "var(--shadow-lg)",
                        }}
                      >
                        <button
                          className="nav-item w-full text-left"
                          style={{ padding: "8px 10px", fontSize: "12px" }}
                          onClick={(e) => handleCopyInviteCode(group.inviteCode, group._id, e)}
                        >
                          {copiedCodeId === group._id ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                          <span>Copy Invite Code</span>
                        </button>

                        <button
                          className="nav-item w-full text-left"
                          style={{ padding: "8px 10px", fontSize: "12px" }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMenuGroupId(null);
                            setSelectedGroupToEdit(group);
                            setEditModalOpen(true);
                          }}
                        >
                          <Edit3 size={14} />
                          <span>Edit Group</span>
                        </button>

                        {isCreator ? (
                          <button
                            className="nav-item w-full text-left text-danger"
                            style={{ padding: "8px 10px", fontSize: "12px" }}
                            onClick={(e) => handleDeleteGroup(group._id, group.name, e)}
                          >
                            <Trash2 size={14} />
                            <span>Delete Group</span>
                          </button>
                        ) : (
                          <button
                            className="nav-item w-full text-left text-danger"
                            style={{ padding: "8px 10px", fontSize: "12px" }}
                            onClick={(e) => handleLeaveGroup(group._id, group.name, e)}
                          >
                            <LogOut size={14} />
                            <span>Leave Group</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Invite Code Pill */}
                <div className="flex items-center justify-between">
                  <span className="text-muted" style={{ fontSize: "12px" }}>
                    Invite code:
                  </span>
                  <button
                    className="invite-code-pill"
                    onClick={(e) => handleCopyInviteCode(group.inviteCode, group._id, e)}
                  >
                    <span>{group.inviteCode || group._id?.slice(-6).toUpperCase()}</span>
                    {copiedCodeId === group._id ? (
                      <Check size={13} color="var(--success)" />
                    ) : (
                      <Copy size={13} />
                    )}
                  </button>
                </div>

                {/* Footer Action */}
                <div className="group-card-footer">
                  <span className="text-muted" style={{ fontSize: "12px" }}>
                    {isCreator ? "Created by you" : "Member"}
                  </span>
                  <span className="text-primary font-semibold flex items-center gap-1" style={{ fontSize: "13px" }}>
                    <span>View Details</span>
                    <ArrowRight size={14} />
                  </span>
                </div>
              </div>
            );
          })}

          {/* Create New Group dashed card */}
          <div
            className="create-group-dashed"
            onClick={() => setCreateModalOpen(true)}
          >
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "var(--radius-full)",
                backgroundColor: "var(--bg-muted)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Plus size={22} />
            </div>
            <div className="text-center">
              <span className="font-bold" style={{ fontSize: "15px", display: "block" }}>
                Create New Group
              </span>
              <span style={{ fontSize: "12px" }}>
                Start splitting expenses with your friends
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Create Group Modal */}
      <CreateGroupModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onGroupCreated={(newGroup) => {
          setGroups((prev) => [newGroup, ...prev]);
        }}
      />

      {/* Join Group Modal */}
      <JoinGroupModal
        isOpen={joinModalOpen}
        onClose={() => setJoinModalOpen(false)}
        onGroupJoined={() => {
          fetchGroups();
        }}
      />

      {/* Edit Group Modal */}
      {editModalOpen && selectedGroupToEdit && (
        <EditGroupModal
          isOpen={editModalOpen}
          onClose={() => {
            setEditModalOpen(false);
            setSelectedGroupToEdit(null);
          }}
          group={selectedGroupToEdit}
          onGroupUpdated={() => {
            fetchGroups();
          }}
        />
      )}
    </div>
  );
};

export default Groups;
