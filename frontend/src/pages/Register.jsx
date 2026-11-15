import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useNotification } from "../context/NotificationContext";
import { User, Mail, Lock, Eye, EyeOff, ArrowRight } from "lucide-react";
import VerifyEmail from "./VerifyEmail";

const Register = () => {
  const { register } = useAuth();
  const { showSuccess, showError } = useNotification();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // When otpSent is true, we render the VerifyEmail screen instead
  const [otpSent, setOtpSent] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [pendingName, setPendingName] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !email || !password) {
      showError("Please fill out all fields");
      return;
    }
    if (password.length < 6) {
      showError("Password must be at least 6 characters long");
      return;
    }

    try {
      setLoading(true);
      // register() now calls POST /api/auth/register which sends OTP and returns 200
      await register(name.trim(), email.trim(), password);
      setPendingEmail(email.trim().toLowerCase());
      setPendingName(name.trim());
      showSuccess("Verification code sent! Check your inbox.");
      setOtpSent(true);
    } catch (err) {
      if (err.response) {
        showError(err.response.data?.message || "Registration failed");
      } else {
        showError("Unable to connect to server. Please check your internet connection and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  // If OTP was sent, show the verification screen
  if (otpSent) {
    return (
      <VerifyEmail
        email={pendingEmail}
        name={pendingName}
        onBack={() => setOtpSent(false)}
      />
    );
  }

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
          Create an account
        </h2>
        <p className="text-muted" style={{ fontSize: "13px", marginBottom: "24px" }}>
          Start splitting expenses with friends easily
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="form-group mb-0">
            <label className="form-label">Full Name</label>
            <div className="input-wrapper">
              <User className="input-icon-left" size={18} />
              <input
                type="text"
                className="input-field has-icon-left"
                placeholder="e.g. Kavya Chawande"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
            </div>
          </div>

          <div className="form-group mb-0">
            <label className="form-label">Email Address</label>
            <div className="input-wrapper">
              <Mail className="input-icon-left" size={18} />
              <input
                type="email"
                className="input-field has-icon-left"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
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
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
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
            {loading ? "Sending verification code…" : "Continue"}
            <ArrowRight size={16} />
          </button>
        </form>

        <div className="text-center mt-6" style={{ fontSize: "13px" }}>
          <span className="text-muted">Already have an account? </span>
          <Link to="/login" className="text-primary font-bold">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Register;
