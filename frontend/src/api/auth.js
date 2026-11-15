import apiClient from "./client";

export const register = async (userData) => {
  const response = await apiClient.post("/auth/register", userData);
  return response.data;
};

export const verifyOtp = async (payload) => {
  const response = await apiClient.post("/auth/verify-otp", payload);
  return response.data;
};

export const resendOtp = async (payload) => {
  const response = await apiClient.post("/auth/resend-otp", payload);
  return response.data;
};

export const login = async (credentials) => {
  const response = await apiClient.post("/auth/login", credentials);
  return response.data;
};

export const getMe = async () => {
  const response = await apiClient.get("/auth/me");
  return response.data;
};

export const updateProfile = async (profileData) => {
  const response = await apiClient.put("/auth/profile", profileData);
  return response.data;
};

export const searchUsers = async (query = "") => {
  const response = await apiClient.get(`/auth/users?query=${encodeURIComponent(query)}`);
  return response.data;
};
