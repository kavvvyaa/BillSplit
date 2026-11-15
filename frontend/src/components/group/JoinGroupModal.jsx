import React, { useState } from "react";
import { joinGroupByInviteCode } from "../../api/groups";
import { useNotification } from "../../context/NotificationContext";
import Modal from "../common/Modal";
import { KeyRound } from "lucide-react";

const JoinGroupModal = ({ isOpen, onClose, onGroupJoined }) => {
  const { showSuccess, showError } = useNotification();
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!inviteCode.trim()) {
      showError("Please enter a 6-character invite code");
      return;
    }

    try {
      setLoading(true);
      const data = await joinGroupByInviteCode(inviteCode.trim().toUpperCase());
      showSuccess(`Joined "${data.groupName}" successfully!`);
      setInviteCode("");
      if (onGroupJoined) {
        onGroupJoined(data);
      }
      onClose();
    } catch (err) {
      showError(err.response?.data?.message || "Invalid invite code or already a member");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Join Group with Invite Code"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button
            type="submit"
            form="join-group-form"
            className="btn btn-primary"
            disabled={loading}
          >
            {loading ? "Joining..." : "Join Group"}
          </button>
        </>
      }
    >
      <form id="join-group-form" onSubmit={handleSubmit}>
        <p className="text-muted" style={{ marginBottom: "16px", fontSize: "13px" }}>
          Enter the 6-character alphanumeric invite code shared by your friend or group creator.
        </p>

        <div className="form-group">
          <label className="form-label">Invite Code</label>
          <div className="input-wrapper">
            <KeyRound className="input-icon-left" size={18} />
            <input
              type="text"
              className="input-field has-icon-left"
              placeholder="e.g. 7A9B2F"
              maxLength={8}
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              style={{ textTransform: "uppercase", letterSpacing: "2px", fontWeight: 700 }}
              required
              autoFocus
            />
          </div>
        </div>
      </form>
    </Modal>
  );
};

export default JoinGroupModal;
