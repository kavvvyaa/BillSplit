const Group = require("../models/Group");
const User = require("../models/User");
const Expense = require("../models/Expense");
const Notification = require("../models/Notification");
const crypto = require("crypto");

// ========================================
// CREATE GROUP
// ========================================
const createGroup = async (req, res) => {
    try {
        const { name, category, description, coverIcon, coverColor } = req.body;

        if (!name) {
            return res.status(400).json({
                message: "Group name is required"
            });
        }

        const inviteCode = crypto.randomBytes(3)
            .toString("hex")
            .toUpperCase();

        const group = await Group.create({
            name,
            category: category || "Trip",
            description: description || "",
            coverIcon: coverIcon || "🌴",
            coverColor: coverColor || "linear-gradient(135deg, #93C5FD, #60A5FA)",
            createdBy: req.userId,
            members: [req.userId],
            inviteCode
        });

        const populatedGroup = await Group.findById(group._id).populate("members", "name email");

        res.status(201).json({
            message: "Group created successfully",
            group: populatedGroup
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

// GET USER GROUPS
// ========================================
const getUserGroups = async (req, res) => {
    try {
        // Find groups where the logged-in user is a member
        const groups = await Group.find({
            members: req.userId
        }).populate("members", "name email");

        // Ensure every group has an inviteCode
        for (const g of groups) {
            if (!g.inviteCode) {
                g.inviteCode = crypto.randomBytes(3).toString("hex").toUpperCase();
                await g.save();
            }
        }

        // Send groups to client
        res.status(200).json({
            groups
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

// ========================================
// ADD MEMBER TO GROUP
// ========================================
const addMemberToGroup = async (req, res) => {
    try {
        // Get group ID from URL
        const { groupId } = req.params;

        // Get user ID from request body
        const { userId } = req.body;

        // Check whether user ID was provided
        if (!userId) {
            return res.status(400).json({
                message: "User ID is required"
            });
        }

        // Find the group
        const group = await Group.findById(groupId);

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        // Only the group creator can add members
        if (group.createdBy.toString() !== req.userId.toString()) {
            return res.status(403).json({
                message: "Only the group creator can add members to this group"
            });
        }

        // Check whether the new user exists
        const User = require("../models/User");

        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        // Check whether user is already a member
        const alreadyMember = group.members.some(
            (memberId) => memberId.toString() === userId.toString()
        );

        if (alreadyMember) {
            return res.status(400).json({
                message: "User is already a member of this group"
            });
        }

        // Add user to group
        group.members.push(userId);

        // Save updated group
        await group.save();

        res.status(200).json({
            message: "Member added successfully",
            group
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

const removeMember = async (req, res) => {
    try {
        const { groupId, userId } = req.params;

        const group = await Group.findById(groupId);

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        // Check if logged-in user is the group creator
        if (group.createdBy.toString() !== req.userId.toString()) {
            return res.status(403).json({
                message: "Only the group creator can remove members"
            });
        }

        // Don't allow creator to remove themselves
        if (group.createdBy.toString() === userId.toString()) {
            return res.status(400).json({
                message: "Group creator cannot be removed"
            });
        }

        const isMember = group.members.some(
            (memberId) =>
                memberId.toString() === userId.toString()
        );

        if (!isMember) {
            return res.status(400).json({
                message: "User is not a member of this group"
            });
        }

        group.members = group.members.filter(
            (memberId) =>
                memberId.toString() !== userId.toString()
        );

        await group.save();

        res.status(200).json({
            message: "Member removed successfully"
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

const leaveGroup = async (req, res) => {
    try {
        const { groupId } = req.params;

        const group = await Group.findById(groupId);

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        // Group creator cannot leave the group
        if (group.createdBy.toString() === req.userId.toString()) {
            return res.status(400).json({
                message: "Group creator cannot leave the group"
            });
        }

        const isMember = group.members.some(
            (memberId) =>
                memberId.toString() === req.userId.toString()
        );

        if (!isMember) {
            return res.status(400).json({
                message: "You are not a member of this group"
            });
        }

        group.members = group.members.filter(
            (memberId) =>
                memberId.toString() !== req.userId.toString()
        );

        await group.save();

        res.status(200).json({
            message: "You left the group successfully"
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

const addMultipleMembers = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { userIds } = req.body;

        if (!Array.isArray(userIds) || userIds.length === 0) {
            return res.status(400).json({
                message: "userIds must be a non-empty array"
            });
        }

        const group = await Group.findById(groupId);

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        // Only the group creator can add members
        if (group.createdBy.toString() !== req.userId.toString()) {
            return res.status(403).json({
                message: "Only the group creator can add members to this group"
            });
        }

        const addedMembers = [];
        const alreadyMembers = [];

        for (const rawId of userIds) {
            const userId = (rawId?._id || rawId)?.toString();
            const user = await User.findById(userId);

            if (!user) {
                continue;
            }

            const isAlreadyMember = group.members.some(
                (memberId) => memberId.toString() === userId
            );

            if (isAlreadyMember) {
                alreadyMembers.push(userId);
                continue;
            }

            group.members.push(userId);
            addedMembers.push(user);
        }

        await group.save();

        const populatedGroup = await Group.findById(group._id).populate("members", "name email");

        res.status(200).json({
            message: `${addedMembers.length} member(s) added successfully`,
            group: populatedGroup,
            addedCount: addedMembers.length,
            alreadyCount: alreadyMembers.length
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

const joinGroupByInviteCode = async (req, res) => {
    try {
        const { inviteCode } = req.body;

        if (!inviteCode) {
            return res.status(400).json({
                message: "Invite code is required"
            });
        }

        const group = await Group.findOne({
            inviteCode: inviteCode.toUpperCase()
        });

        if (!group) {
            return res.status(404).json({
                message: "Invalid invite code"
            });
        }

        const isAlreadyMember = group.members.some(
            (memberId) =>
                memberId.toString() === req.userId.toString()
        );

        if (isAlreadyMember) {
            return res.status(400).json({
                message: "You are already a member of this group"
            });
        }

        group.members.push(req.userId);

        await group.save();

        res.status(200).json({
            message: "Joined group successfully",
            groupId: group._id,
            groupName: group.name
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

const deleteGroup = async (req, res) => {
    try {
        const { groupId } = req.params;

        const group = await Group.findById(groupId);

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        const isCreator = group.createdBy && group.createdBy.toString() === req.userId.toString();
        const isMember = group.members.some((m) => (m._id || m).toString() === req.userId.toString());

        if (!isCreator && !isMember) {
            return res.status(403).json({
                message: "Only the group creator or members can delete the group"
            });
        }

        // Cascade delete: Delete all expenses and settlements belonging to this group
        const expenseDeleteResult = await Expense.deleteMany({
            group: groupId
        });

        // Cascade delete: Delete all notifications associated with this group
        await Notification.deleteMany({
            group: groupId
        });

        // Delete the group document itself
        const deletedGroup = await Group.findByIdAndDelete(groupId);

        if (!deletedGroup) {
            return res.status(500).json({
                message: "Failed to delete group from database"
            });
        }

        res.status(200).json({
            message: "Group and all its associated expenses, settlements, and notifications deleted successfully",
            deletedGroupId: groupId,
            deletedExpensesCount: expenseDeleteResult.deletedCount
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

const getGroupById = async (req, res) => {
    try {
        const { groupId } = req.params;

        const group = await Group.findById(groupId)
            .populate("members", "name email")
            .populate("createdBy", "name email");

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        if (!group.inviteCode) {
            group.inviteCode = crypto.randomBytes(3).toString("hex").toUpperCase();
            await group.save();
        }

        const isMember = group.members.some(
            (member) => member._id.toString() === req.userId.toString()
        );

        if (!isMember) {
            return res.status(403).json({
                message: "You are not a member of this group"
            });
        }

        res.status(200).json({
            group
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

const updateGroup = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { name, category, description, coverIcon, coverColor } = req.body;

        const group = await Group.findById(groupId);

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        const isMember = group.members.some(
            (m) => m.toString() === req.userId.toString()
        );

        if (!isMember) {
            return res.status(403).json({
                message: "You are not a member of this group"
            });
        }

        if (name) group.name = name.trim();
        if (category) group.category = category;
        if (description !== undefined) group.description = description.trim();
        if (coverIcon) group.coverIcon = coverIcon;
        if (coverColor) group.coverColor = coverColor;

        await group.save();

        const updatedGroup = await Group.findById(groupId)
            .populate("members", "name email")
            .populate("createdBy", "name email");

        res.status(200).json({
            message: "Group updated successfully",
            group: updatedGroup
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

module.exports = {
    createGroup, getUserGroups, getGroupById, updateGroup, addMemberToGroup,
    removeMember, leaveGroup, addMultipleMembers,
    joinGroupByInviteCode, deleteGroup
};