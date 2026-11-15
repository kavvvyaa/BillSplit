const express = require("express");

const {
    createGroup, getUserGroups, getGroupById, updateGroup, addMemberToGroup,
    removeMember, leaveGroup, addMultipleMembers,
    joinGroupByInviteCode, deleteGroup
} = require("../controllers/groupController");

const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Get groups of logged-in user
router.get("/", authMiddleware, getUserGroups);
// Create a group
router.post("/", authMiddleware, createGroup);
// Join group by invite code
router.post("/join", authMiddleware, joinGroupByInviteCode);
// Get group by ID
router.get("/:groupId", authMiddleware, getGroupById);
// Update group by ID
router.put("/:groupId", authMiddleware, updateGroup);
// Add member to group
router.post("/:groupId/members", authMiddleware, addMemberToGroup);
// Remove member from group
router.delete("/:groupId/member/:userId", authMiddleware, removeMember);
// Leave from group
router.delete("/:groupId/leave", authMiddleware, leaveGroup);
// Add multiple members to group
router.post("/:groupId/members/multiple", authMiddleware, addMultipleMembers);
// Delete group
router.delete("/:groupId", authMiddleware, deleteGroup);

module.exports = router;