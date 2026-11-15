import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useNotification } from "../context/NotificationContext";
import { User, Mail, Lock, Eye, EyeOff, ArrowRight, Check, X } from "lucide-react";
import VerifyEmail from "./VerifyEmail";

// ── Password rules ────────────────────────────────────────────────────────────
const PASSWORD_RULES = [
  { id: "length",    label: "At least 8 characters",        test: (p) => p.length >= 8 },
  { id: "lower",     label: "One lowercase letter (a–z)",   test: (p) => /[a-z]/.test(p) },
  { id: "upper",     label: "One uppercase letter (A–Z)",   test: (p) => /[A-Z]/.test(p) },
  { id: "digit",     label: "One number (0–9)",             test: (p) => /[0-9]/.test(p) },
  { id: "special",   label: "One special character (!@#…)", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const validatePassword = (password) =>
  PASSWORD_RULES.every((rule) => rule.test(password));

// ── Password strength checker ─────────────────────────────────────────────────
const Register = () => {
  const { register } = useAuth();
  const { showSuccess, showError } = useNotification();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);

  // When otpSent is true, we render the VerifyEmail screen instead
  const [otpSent, setOtpSent] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [pendingName, setPendingName] = useState("");

  const isPasswordValid = validatePassword(password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !email || !password) {
      showError("Please fill out all fields");
      return;
    }

    // Show checklist if password doesn't meet requirements
    if (!isPasswordValid) {
      setPasswordTouched(true);
      showError("Password does not meet all requirements");
      return;
    }

    try {
      setLoading(true);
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

  // How many rules are currently passing
  const passingCount = PASSWORD_RULES.filter((r) => r.test(password)).length;
  const showChecklist = passwordTouched && password.length > 0;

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

        {/*
          autoComplete="off" on the form signals to the browser that this is
          a NEW-ACCOUNT form, not a sign-in form, suppressing credential autofill.
          Individual fields carry explicit autocomplete values as a belt-and-braces
          measure for browsers (Chrome, Firefox, Safari) that ignore form-level off.
        */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" autoComplete="off">
          {/* Full Name */}
          <div className="form-group mb-0">
            <label className="form-label">Full Name</label>
            <div className="input-wrapper">
              <User className="input-icon-left" size={18} />
              <input
                type="text"
                className="input-field has-icon-left"
                placeholder="Enter your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
                autoComplete="name"
              />
            </div>
          </div>

          {/* Email Address */}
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
                autoComplete="email"
              />
            </div>
          </div>

          {/* Password */}
          <div className="form-group mb-0">
            <label className="form-label">Password</label>
            <div className="input-wrapper">
              <Lock className="input-icon-left" size={18} />
              <input
                type={showPassword ? "text" : "password"}
                className="input-field has-icon-left has-icon-right"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (!passwordTouched) setPasswordTouched(true);
                }}
                onBlur={() => setPasswordTouched(true)}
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

            {/* Password strength bar — only shown once user starts typing */}
            {password.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <div
                  style={{
                    display: "flex",
                    gap: 4,
                    marginBottom: 6,
                  }}
                >
                  {PASSWORD_RULES.map((_, i) => (
                    <div
                      key={i}
                      style={{
                        flex: 1,
                        height: 3,
                        borderRadius: 2,
                        backgroundColor:
                          i < passingCount
                            ? passingCount <= 2
                              ? "var(--danger)"
                              : passingCount <= 3
                              ? "var(--warning)"
                              : "var(--success)"
                            : "var(--border-color)",
                        transition: "background-color 0.2s ease",
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Requirement checklist — shown after first interaction */}
            {showChecklist && (
              <ul
                style={{
                  listStyle: "none",
                  margin: "6px 0 0",
                  padding: 0,
                  display: "flex",
                  flexDirection: "column",
                  gap: 4,
                }}
              >
                {PASSWORD_RULES.map((rule) => {
                  const passing = rule.test(password);
                  return (
                    <li
                      key={rule.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 7,
                        fontSize: "12px",
                        fontWeight: 500,
                        color: passing ? "var(--success)" : "var(--danger)",
                        transition: "color 0.2s ease",
                      }}
                    >
                      {passing ? (
                        <Check size={13} strokeWidth={2.5} />
                      ) : (
                        <X size={13} strokeWidth={2.5} />
                      )}
                      {rule.label}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-lg w-full mt-2"
            disabled={loading || (passwordTouched && !isPasswordValid)}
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
