import apiClient from "./client";

export const getUserGroups = async () => {
  const response = await apiClient.get("/groups");
  return response.data;
};

export const getGroupById = async (groupId) => {
  const response = await apiClient.get(`/groups/${groupId}`);
  return response.data;
};

export const createGroup = async (groupData) => {
  const response = await apiClient.post("/groups", groupData);
  return response.data;
};

export const updateGroup = async (groupId, groupData) => {
  const response = await apiClient.put(`/groups/${groupId}`, groupData);
  return response.data;
};

export const joinGroupByInviteCode = async (inviteCode) => {
  const response = await apiClient.post("/groups/join", { inviteCode });
  return response.data;
};

export const addMemberToGroup = async (groupId, userId) => {
  const response = await apiClient.post(`/groups/${groupId}/members`, { userId });
  return response.data;
};

export const addMultipleMembers = async (groupId, userIds) => {
  const response = await apiClient.post(`/groups/${groupId}/members/multiple`, { userIds });
  return response.data;
};

export const removeMember = async (groupId, userId) => {
  const response = await apiClient.delete(`/groups/${groupId}/member/${userId}`);
  return response.data;
};

export const leaveGroup = async (groupId) => {
  const response = await apiClient.delete(`/groups/${groupId}/leave`);
  return response.data;
};

export const deleteGroup = async (groupId) => {
  const response = await apiClient.delete(`/groups/${groupId}`);
  return response.data;
};
