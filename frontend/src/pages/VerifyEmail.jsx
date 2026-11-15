import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useNotification } from "../context/NotificationContext";
import { verifyOtp, resendOtp } from "../api/auth";
import { Mail, ShieldCheck, RotateCcw, ArrowRight, CheckCircle } from "lucide-react";

const OTP_LENGTH = 6;
const OTP_EXPIRY_SECONDS = 5 * 60;   // 5 minutes
const RESEND_COOLDOWN_SECONDS = 60;  // 60 seconds

const VerifyEmail = ({ email, name, onBack }) => {
  const navigate = useNavigate();
  const { showSuccess, showError } = useNotification();

  // Six individual OTP digit slots
  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(""));
  const inputRefs = useRef([]);

  // Countdown timers
  const [expirySeconds, setExpirySeconds] = useState(OTP_EXPIRY_SECONDS);
  const [cooldownSeconds, setCooldownSeconds] = useState(RESEND_COOLDOWN_SECONDS);

  const [verifyLoading, setVerifyLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [verified, setVerified] = useState(false);

  // ── Countdown timers ────────────────────────────────────────────────────────
  useEffect(() => {
    if (verified) return;
    const id = setInterval(() => {
      setExpirySeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [verified]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const id = setInterval(() => {
      setCooldownSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [cooldownSeconds]);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  // ── OTP input handlers ───────────────────────────────────────────────────────
  const handleDigitChange = (index, value) => {
    // Allow pasting a full 6-digit code into any cell
    if (value.length > 1) {
      const pasted = value.replace(/\D/g, "").slice(0, OTP_LENGTH);
      if (pasted.length > 0) {
        const newDigits = [...digits];
        for (let i = 0; i < pasted.length; i++) {
          if (index + i < OTP_LENGTH) newDigits[index + i] = pasted[i];
        }
        setDigits(newDigits);
        const nextFocus = Math.min(index + pasted.length, OTP_LENGTH - 1);
        inputRefs.current[nextFocus]?.focus();
      }
      return;
    }

    const digit = value.replace(/\D/g, "");
    const newDigits = [...digits];
    newDigits[index] = digit;
    setDigits(newDigits);

    if (digit && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      if (digits[index]) {
        const newDigits = [...digits];
        newDigits[index] = "";
        setDigits(newDigits);
      } else if (index > 0) {
        inputRefs.current[index - 1]?.focus();
        const newDigits = [...digits];
        newDigits[index - 1] = "";
        setDigits(newDigits);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  // ── Verify ───────────────────────────────────────────────────────────────────
  const handleVerify = async (e) => {
    e.preventDefault();
    const otp = digits.join("");
    if (otp.length < OTP_LENGTH) {
      showError("Please enter all 6 digits of the verification code");
      return;
    }
    if (expirySeconds <= 0) {
      showError("OTP has expired. Please request a new one.");
      return;
    }

    try {
      setVerifyLoading(true);
      await verifyOtp({ email, otp });
      setVerified(true);
      showSuccess("Email verified! Redirecting to login…");
      setTimeout(() => navigate("/login"), 2200);
    } catch (err) {
      const msg = err.response?.data?.message || "Verification failed. Please try again.";
      showError(msg);
      // Clear inputs on wrong OTP so user can re-type easily
      setDigits(Array(OTP_LENGTH).fill(""));
      inputRefs.current[0]?.focus();
    } finally {
      setVerifyLoading(false);
    }
  };

  // ── Resend ───────────────────────────────────────────────────────────────────
  const handleResend = async () => {
    if (cooldownSeconds > 0 || resendLoading) return;
    try {
      setResendLoading(true);
      await resendOtp({ email });
      showSuccess("New OTP sent! Check your inbox.");
      setExpirySeconds(OTP_EXPIRY_SECONDS);
      setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
      setDigits(Array(OTP_LENGTH).fill(""));
      inputRefs.current[0]?.focus();
    } catch (err) {
      const msg = err.response?.data?.message || "Could not resend OTP. Please try again.";
      showError(msg);
    } finally {
      setResendLoading(false);
    }
  };

  // ── Success state ────────────────────────────────────────────────────────────
  if (verified) {
    return (
      <div className="auth-page-wrapper">
        <div className="auth-card" style={{ alignItems: "center", textAlign: "center", gap: "16px" }}>
          <div
            style={{
              width: 72, height: 72, borderRadius: "50%",
              backgroundColor: "var(--success-light)", color: "var(--success)",
              display: "flex", alignItems: "center", justifyContent: "center",
              marginBottom: 8
            }}
          >
            <CheckCircle size={36} />
          </div>
          <h2 className="font-extrabold text-main" style={{ fontSize: "22px", margin: 0 }}>
            Email Verified!
          </h2>
          <p className="text-muted" style={{ fontSize: "14px", marginTop: 4 }}>
            Your account has been created. Redirecting to login…
          </p>
        </div>
      </div>
    );
  }

  // ── Main verify screen ───────────────────────────────────────────────────────
  const otpExpired = expirySeconds <= 0;
  const canResend = cooldownSeconds <= 0 && !resendLoading;

  return (
    <div className="auth-page-wrapper">
      <div className="auth-card">
        {/* Brand header */}
        <div className="auth-brand-badge">
          <div className="brand-logo">₹</div>
          <span className="brand-title" style={{ fontSize: "22px" }}>BillSplit</span>
        </div>

        {/* Icon */}
        <div
          style={{
            width: 56, height: 56, borderRadius: "var(--radius-lg)",
            backgroundColor: "var(--primary-light)", color: "var(--primary)",
            display: "flex", alignItems: "center", justifyContent: "center",
            marginBottom: 16
          }}
        >
          <ShieldCheck size={28} />
        </div>

        <h2 className="font-extrabold text-main" style={{ fontSize: "22px", marginBottom: "6px" }}>
          Verify Your Email
        </h2>
        <p className="text-muted" style={{ fontSize: "13px", marginBottom: "6px" }}>
          We've sent a 6-digit verification code to
        </p>
        <div
          style={{
            display: "inline-flex", alignItems: "center", gap: 7,
            backgroundColor: "var(--bg-muted)", border: "1px solid var(--border-color)",
            borderRadius: "var(--radius-md)", padding: "6px 14px",
            fontSize: "13px", fontWeight: 600, color: "var(--text-main)",
            marginBottom: "24px"
          }}
        >
          <Mail size={14} style={{ color: "var(--text-muted)" }} />
          {email}
        </div>

        <form onSubmit={handleVerify}>
          {/* OTP digit inputs */}
          <div
            style={{
              display: "flex", gap: "10px", justifyContent: "center",
              marginBottom: "20px"
            }}
          >
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => (inputRefs.current[index] = el)}
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={digit}
                autoFocus={index === 0}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onFocus={(e) => e.target.select()}
                disabled={otpExpired || verifyLoading}
                style={{
                  width: 48, height: 56,
                  textAlign: "center",
                  fontSize: "22px",
                  fontWeight: 700,
                  fontFamily: "'Courier New', monospace",
                  backgroundColor: digit ? "var(--primary-light)" : "var(--bg-input)",
                  border: `2px solid ${digit ? "var(--primary)" : "var(--border-color)"}`,
                  borderRadius: "var(--radius-md)",
                  color: "var(--text-main)",
                  outline: "none",
                  caretColor: "transparent",
                  transition: "all 0.15s ease",
                  cursor: otpExpired ? "not-allowed" : "text",
                  opacity: otpExpired ? 0.5 : 1
                }}
              />
            ))}
          </div>

          {/* Expiry countdown */}
          <div
            style={{
              textAlign: "center", marginBottom: "20px",
              fontSize: "13px",
              color: expirySeconds <= 60 && expirySeconds > 0
                ? "var(--warning)"
                : otpExpired
                ? "var(--danger)"
                : "var(--text-muted)"
            }}
          >
            {otpExpired ? (
              <span style={{ fontWeight: 600 }}>⏰ Code expired — please resend</span>
            ) : (
              <span>Code expires in <strong>{formatTime(expirySeconds)}</strong></span>
            )}
          </div>

          {/* Verify button */}
          <button
            type="submit"
            className="btn btn-primary btn-lg w-full"
            disabled={verifyLoading || otpExpired || digits.join("").length < OTP_LENGTH}
            style={{ marginBottom: "16px" }}
          >
            {verifyLoading ? "Verifying…" : "Verify Email"}
            {!verifyLoading && <ArrowRight size={16} />}
          </button>
        </form>

        {/* Resend + back */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px" }}>
          <button
            type="button"
            onClick={handleResend}
            disabled={!canResend}
            style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              fontSize: "13px", fontWeight: 600,
              color: canResend ? "var(--primary)" : "var(--text-muted)",
              cursor: canResend ? "pointer" : "not-allowed",
              background: "none", border: "none", padding: 0
            }}
          >
            <RotateCcw size={14} />
            {resendLoading
              ? "Sending…"
              : cooldownSeconds > 0
              ? `Resend OTP in ${cooldownSeconds}s`
              : "Resend OTP"}
          </button>

          <button
            type="button"
            onClick={onBack}
            style={{
              fontSize: "13px", color: "var(--text-muted)",
              background: "none", border: "none", padding: 0,
              cursor: "pointer"
            }}
          >
            ← Back to registration
          </button>
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;

