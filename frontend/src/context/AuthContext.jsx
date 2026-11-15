import React, { createContext, useContext, useState, useEffect } from "react";
import { getMe, login as apiLogin, register as apiRegister } from "../api/auth";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem("billsplit_user");
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem("billsplit_token"));
  const [loading, setLoading] = useState(true);
  const [isServerOffline, setIsServerOffline] = useState(false);
  const [isVerified, setIsVerified] = useState(false);

  const verifyAndSyncUser = async () => {
    const storedToken = localStorage.getItem("billsplit_token");
    if (!storedToken) {
      setUser(null);
      setToken(null);
      setIsVerified(false);
      setIsServerOffline(false);
      return false;
    }

    try {
      const data = await getMe();
      if (data && data.user) {
        setUser(data.user);
        setIsVerified(true);
        setIsServerOffline(false);
        localStorage.setItem("billsplit_user", JSON.stringify(data.user));
        return true;
      }
    } catch (err) {
      if (err.response && err.response.status === 401) {
        logout();
        return false;
      }
      // Server unreachable or network error
      setIsServerOffline(true);
    }
    return false;
  };

  useEffect(() => {
    let intervalId;
    const initAuth = async () => {
      const storedToken = localStorage.getItem("billsplit_token");
      if (!storedToken) {
        setUser(null);
        setToken(null);
        setLoading(false);
        return;
      }

      const success = await verifyAndSyncUser();
      setLoading(false);

      if (!success && localStorage.getItem("billsplit_token")) {
        intervalId = setInterval(async () => {
          const synced = await verifyAndSyncUser();
          if (synced) clearInterval(intervalId);
        }, 5000);
      }
    };

    initAuth();

    const handleOnline = () => verifyAndSyncUser();
    window.addEventListener("online", handleOnline);

    return () => {
      if (intervalId) clearInterval(intervalId);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  const login = async (email, password) => {
    const data = await apiLogin({ email, password });
    if (data.token && data.user) {
      setToken(data.token);
      setUser(data.user);
      setIsVerified(true);
      setIsServerOffline(false);
      localStorage.setItem("billsplit_token", data.token);
      localStorage.setItem("billsplit_user", JSON.stringify(data.user));
    }
    return data;
  };

  const register = async (name, email, password) => {
    const data = await apiRegister({ name, email, password });
    return data;
  };

  const updateUser = (updatedFields) => {
    setUser((prev) => {
      const updated = { ...prev, ...updatedFields };
      localStorage.setItem("billsplit_user", JSON.stringify(updated));
      return updated;
    });
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    setIsVerified(false);
    setIsServerOffline(false);
    localStorage.removeItem("billsplit_token");
    localStorage.removeItem("billsplit_user");
  };

  const retryConnection = async () => {
    setLoading(true);
    await verifyAndSyncUser();
    setLoading(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && (isVerified || !!user),
        isVerified,
        isServerOffline,
        loading,
        login,
        register,
        updateUser,
        logout,
        retryConnection,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
