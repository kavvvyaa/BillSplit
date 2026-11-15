import React, { useState, useEffect } from "react";
import { searchUsers } from "../../api/auth";
import { addMultipleMembers } from "../../api/groups";
import { useNotification } from "../../context/NotificationContext";
import Modal from "../common/Modal";
import InitialAvatar from "../common/InitialAvatar";
import { Search, UserPlus, Check, Users } from "lucide-react";

const AddMemberModal = ({
  isOpen,
  onClose,
  groupId,
  existingMembers = [],
  onMemberAdded,
}) => {
  const { showSuccess, showError } = useNotification();
  const [searchQuery, setSearchQuery] = useState("");
  const [users, setUsers] = useState([]);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedUserIds([]);
      fetchUsers(searchQuery);
    }
  }, [isOpen, searchQuery]);

  const fetchUsers = async (query) => {
    try {
      setLoading(true);
      const data = await searchUsers(query);
      setUsers(data.users || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const isAlreadyMember = (userId) => {
    return existingMembers.some((m) => {
      const id = typeof m === "string" ? m : m._id || m.id;
      return id?.toString() === userId.toString();
    });
  };

  const toggleSelectUser = (userId) => {
    if (isAlreadyMember(userId)) return;
    setSelectedUserIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
  };

  const handleAddSelected = async () => {
    if (selectedUserIds.length === 0) {
      onClose();
      return;
    }

    try {
      setSubmitting(true);
      const res = await addMultipleMembers(groupId, selectedUserIds);
      showSuccess(
        res.message || `${selectedUserIds.length} member(s) added successfully!`
      );
      if (onMemberAdded) {
        onMemberAdded();
      }
      onClose();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to add members");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Members to Group"
      footer={
        <div className="flex justify-between items-center w-full">
          <span className="text-muted" style={{ fontSize: "13px" }}>
            {selectedUserIds.length} member{selectedUserIds.length === 1 ? "" : "s"} selected
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleAddSelected}
              disabled={submitting || selectedUserIds.length === 0}
            >
              <UserPlus size={16} />
              <span>
                {submitting
                  ? "Adding..."
                  : `Add Selected (${selectedUserIds.length})`}
              </span>
            </button>
          </div>
        </div>
      }
    >
      <div className="form-group mb-3">
        <div className="input-wrapper">
          <Search className="input-icon-left" size={18} />
          <input
            type="text"
            className="input-field has-icon-left"
            placeholder="Search registered users by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
          />
        </div>
      </div>

      <div
        style={{
          maxHeight: "300px",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          paddingRight: "2px",
        }}
      >
        {loading && (
          <p className="text-center text-muted" style={{ padding: "16px" }}>
            Searching users...
          </p>
        )}

        {!loading && users.length === 0 && (
          <p className="text-center text-muted" style={{ padding: "16px" }}>
            No registered users found
          </p>
        )}

        {!loading &&
          users.map((u) => {
            const member = isAlreadyMember(u._id);
            const isSelected = selectedUserIds.includes(u._id);

            return (
              <div
                key={u._id}
                onClick={() => toggleSelectUser(u._id)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 14px",
                  borderRadius: "var(--radius-md)",
                  backgroundColor: isSelected
                    ? "var(--primary-light)"
                    : member
                    ? "var(--bg-subtle)"
                    : "var(--bg-muted)",
                  border: isSelected
                    ? "1px solid var(--primary-border)"
                    : "1px solid transparent",
                  cursor: member ? "default" : "pointer",
                  transition: "all 0.15s ease",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                  }}
                >
                  <InitialAvatar name={u.name} size="sm" />
                  <div>
                    <div
                      className="font-semibold text-main"
                      style={{ fontSize: "13px" }}
                    >
                      {u.name}
                    </div>
                    <div
                      className="text-muted"
                      style={{ fontSize: "11px" }}
                    >
                      {u.email}
                    </div>
                  </div>
                </div>

                {member ? (
                  <span
                    className="badge badge-neutral"
                    style={{ fontSize: "11px" }}
                  >
                    <Check size={12} /> Already in Group
                  </span>
                ) : (
                  <div
                    style={{
                      width: "22px",
                      height: "22px",
                      borderRadius: "6px",
                      border: isSelected
                        ? "2px solid var(--primary)"
                        : "2px solid var(--border-color)",
                      backgroundColor: isSelected
                        ? "var(--primary)"
                        : "var(--bg-input)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "white",
                      transition: "all 0.15s ease",
                    }}
                  >
                    {isSelected && <Check size={14} strokeWidth={3} />}
                  </div>
                )}
              </div>
            );
          })}
      </div>
    </Modal>
  );
};

export default AddMemberModal;
