const Group = require("../models/Group");

const groupMemberMiddleware = async (req, res, next) => {
    try {
        const groupId =
            req.params.groupId ||
            req.body.groupId;

        if (!groupId) {
            return res.status(400).json({
                message: "Group ID is required"
            });
        }

        const group = await Group.findById(groupId);

        if (!group) {
            return res.status(404).json({
                message: "Group not found"
            });
        }

        const isMember = group.members.some(
            (memberId) =>
                memberId.toString() === req.userId.toString()
        );

        if (!isMember) {
            return res.status(403).json({
                message: "You are not a member of this group"
            });
        }

        req.group = group;

        next();

    } catch (error) {
        return res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

module.exports = groupMemberMiddleware;