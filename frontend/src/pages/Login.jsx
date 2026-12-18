import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useNotification } from "../context/NotificationContext";
import { Mail, Lock, Eye, EyeOff, ArrowRight } from "lucide-react";

const Login = () => {
  const { login } = useAuth();
  const { showSuccess, showError } = useNotification();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      showError("Please enter both email and password");
      return;
    }

    try {
      setLoading(true);
      await login(email.trim(), password);
      showSuccess("Welcome back!");
      navigate("/dashboard");
    } catch (err) {
      if (err.response) {
        showError(err.response.data?.message || "Invalid email or password");
      } else {
        showError("Unable to connect to server. Please check your internet connection and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page-wrapper">
      <div className="auth-card">
        {/* Brand Header */}
        <div className="auth-brand-badge">
          <div className="brand-logo">₹</div>
          <span className="brand-title" style={{ fontSize: "22px" }}>
            BillSplit
          </span>
        </div>

        <h2 className="font-extrabold text-main" style={{ fontSize: "22px", marginBottom: "6px" }}>
          Welcome back
        </h2>
        <p className="text-muted" style={{ fontSize: "13px", marginBottom: "24px" }}>
          Sign in to manage your group expenses and clear dues
        </p>

        {/*
          autoComplete="off" on the form suppresses browser-level autofill suggestions.
          Per-field autocomplete values below are set to prevent Chrome Password Manager
          from auto-populating saved credentials on page load.
        */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" autoComplete="off" noValidate>
          <div className="form-group mb-0">
            <label className="form-label">Email Address</label>
            <div className="input-wrapper">
              <Mail className="input-icon-left" size={18} />
              <input
                type="email"
                className="input-field has-icon-left"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
                autoComplete="off"
              />
            </div>
          </div>

          <div className="form-group mb-1">
            <label className="form-label">Password</label>
            <div className="input-wrapper">
              <Lock className="input-icon-left" size={18} />
              <input
                type={showPassword ? "text" : "password"}
                className="input-field has-icon-left has-icon-right"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
              />
              <button
                type="button"
                className="input-icon-right"
                onClick={() => setShowPassword(!showPassword)}
                title={showPassword ? "Hide password" : "Show password"}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-lg w-full mt-2"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}
            <ArrowRight size={16} />
          </button>
        </form>

        <div className="text-center mt-6" style={{ fontSize: "13px" }}>
          <span className="text-muted">Don't have an account? </span>
          <Link to="/register" className="text-primary font-bold">
            Create account
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Login;
