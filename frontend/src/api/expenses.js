import apiClient from "./client";

export const getMyExpenses = async () => {
  const response = await apiClient.get("/expenses/my");
  return response.data;
};

export const getUserDashboard = async () => {
  const response = await apiClient.get("/expenses/user/dashboard");
  return response.data;
};

export const createExpense = async (expenseData) => {
  const response = await apiClient.post("/expenses", expenseData);
  return response.data;
};

export const getExpenseById = async (id) => {
  const response = await apiClient.get(`/expenses/${id}`);
  return response.data;
};

export const updateExpense = async (id, expenseData) => {
  const response = await apiClient.put(`/expenses/${id}`, expenseData);
  return response.data;
};

export const deleteExpense = async (id) => {
  const response = await apiClient.delete(`/expenses/${id}`);
  return response.data;
};

export const getGroupExpenses = async (groupId) => {
  const response = await apiClient.get(`/expenses/group/${groupId}`);
  return response.data;
};

export const getGroupBalances = async (groupId) => {
  const response = await apiClient.get(`/expenses/group/${groupId}/balances`);
  return response.data;
};

export const getGroupSettlements = async (groupId) => {
  const response = await apiClient.get(`/expenses/group/${groupId}/settlements`);
  return response.data;
};

export const getGroupSummary = async (groupId) => {
  const response = await apiClient.get(`/expenses/group/${groupId}/summary`);
  return response.data;
};

export const getGroupAnalytics = async (groupId) => {
  const response = await apiClient.get(`/expenses/group/${groupId}/analytics`);
  return response.data;
};

export const getGroupReport = async (groupId) => {
  const response = await apiClient.get(`/expenses/group/${groupId}/report`);
  return response.data;
};

export const recordSettlement = async (settlementData) => {
  const response = await apiClient.post("/expenses/settle", settlementData);
  return response.data;
};
