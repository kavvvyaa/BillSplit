/**
 * smtp-diagnose.js
 * Run from the backend/ directory: node scripts/smtp-diagnose.js
 * Prints SAFE diagnostics (never prints passwords) then runs transporter.verify().
 */

"use strict";

const path = require("path");

// ── Step 1: Load .env from the correct location ─────────────────────────────
const envPath = path.resolve(__dirname, "../.env");
const result = require("dotenv").config({ path: envPath });

console.log("\n========================================");
console.log(" BillSplit SMTP Diagnostic");
console.log("========================================\n");

// ── Step 2: Dotenv load status ───────────────────────────────────────────────
if (result.error) {
    console.error("❌ dotenv FAILED to load .env file:", result.error.message);
    console.error("   Expected path:", envPath);
    process.exit(1);
} else {
    console.log("✅ dotenv loaded .env from:", envPath);
}

// ── Step 3: Safe environment variable diagnostics ────────────────────────────
const emailUser = process.env.EMAIL_USER;
const emailPass = process.env.EMAIL_PASS;

console.log("\n--- Environment Variable Diagnostics ---");
console.log("EMAIL_USER present  :", emailUser !== undefined && emailUser !== "");
console.log("EMAIL_PASS present  :", emailPass !== undefined && emailPass !== "");
console.log("EMAIL_USER value    :", emailUser || "(not set)");

if (emailPass) {
    const trimmed = emailPass.trim();
    const hasLeadingSpace  = emailPass[0] === " " || emailPass[0] === "\t";
    const hasTrailingSpace = emailPass[emailPass.length - 1] === " " || emailPass[emailPass.length - 1] === "\t";
    const hasInternalSpace = /[ \t]/.test(trimmed);
    const hasNewline       = /[\r\n]/.test(emailPass);

    console.log("EMAIL_PASS raw length    :", emailPass.length);
    console.log("EMAIL_PASS trimmed length:", trimmed.length);
    console.log("EMAIL_PASS has leading whitespace :", hasLeadingSpace);
    console.log("EMAIL_PASS has trailing whitespace:", hasTrailingSpace);
    console.log("EMAIL_PASS has internal whitespace:", hasInternalSpace);
    console.log("EMAIL_PASS has newline chars      :", hasNewline);
    console.log("EMAIL_PASS char codes (all)       :", [...emailPass].map(c => c.charCodeAt(0)).join(" "));
} else {
    console.log("EMAIL_PASS: (not set)");
}

// ── Step 4: Abort early if credentials are missing ───────────────────────────
if (!emailUser || !emailPass) {
    console.error("\n❌ Cannot test SMTP — credentials missing. Set EMAIL_USER and EMAIL_PASS in .env");
    process.exit(1);
}

const nodemailer = require("nodemailer");

// ── Step 5: Test A — service:"gmail" (CURRENT config) ───────────────────────
async function testCurrentConfig() {
    console.log("\n--- Test A: Current config (service: 'gmail') ---");
    const t = nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: emailUser.trim(),
            pass: emailPass.trim()
        }
    });
    try {
        await t.verify();
        console.log("✅ Test A PASSED — SMTP auth OK with service:'gmail'");
        return true;
    } catch (err) {
        console.error("❌ Test A FAILED:", err.message);
        console.error("   Code:", err.code, "| Response:", err.response || "(none)");
        return false;
    }
}

// ── Step 6: Test B — explicit host/port/secure config (the fix) ─────────────
async function testExplicitConfig() {
    console.log("\n--- Test B: Explicit config (host: smtp.gmail.com, port: 465, secure: true) ---");
    const t = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: {
            user: emailUser.trim(),
            pass: emailPass.trim()
        }
    });
    try {
        await t.verify();
        console.log("✅ Test B PASSED — SMTP auth OK with explicit host/port");
        return true;
    } catch (err) {
        console.error("❌ Test B FAILED:", err.message);
        console.error("   Code:", err.code, "| Response:", err.response || "(none)");
        return false;
    }
}

// ── Step 7: Test C — port 587 + STARTTLS (alternative) ──────────────────────
async function testStartTlsConfig() {
    console.log("\n--- Test C: Alternative (host: smtp.gmail.com, port: 587, secure: false + requireTLS) ---");
    const t = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 587,
        secure: false,
        requireTLS: true,
        auth: {
            user: emailUser.trim(),
            pass: emailPass.trim()
        }
    });
    try {
        await t.verify();
        console.log("✅ Test C PASSED — SMTP auth OK with STARTTLS on port 587");
        return true;
    } catch (err) {
        console.error("❌ Test C FAILED:", err.message);
        console.error("   Code:", err.code, "| Response:", err.response || "(none)");
        return false;
    }
}

// ── Run all tests ─────────────────────────────────────────────────────────────
(async () => {
    console.log("\n--- Running SMTP verify() tests ---");
    const a = await testCurrentConfig();
    const b = await testExplicitConfig();
    const c = await testStartTlsConfig();

    console.log("\n========================================");
    console.log(" Summary");
    console.log("========================================");
    console.log("Test A (service:'gmail')               :", a ? "✅ PASS" : "❌ FAIL");
    console.log("Test B (host/465/secure:true)          :", b ? "✅ PASS" : "❌ FAIL");
    console.log("Test C (host/587/requireTLS)           :", c ? "✅ PASS" : "❌ FAIL");

    if (!a && !b && !c) {
        console.log("\n⚠️  All three configs failed.");
        console.log("   This means Gmail is rejecting the credentials themselves.");
        console.log("   Possible causes:");
        console.log("   1. The App Password was generated for a different Google account.");
        console.log("   2. 2-Step Verification is enabled on a different account than EMAIL_USER.");
        console.log("   3. The App Password was not generated under the correct Google account.");
        console.log("   4. The App Password has been revoked or hasn't propagated yet (wait ~1 min).");
        console.log("   5. EMAIL_USER is a Google Workspace (GSuite) address — Workspace admins");
        console.log("      must enable SMTP relay or less-secure app access in Admin Console.");
        console.log("   Action: Go to https://myaccount.google.com/apppasswords while signed in");
        console.log("   as", emailUser.trim(), "and confirm an App Password exists there.");
    } else {
        const winner = a ? "A (service:'gmail')" : b ? "B (host/465/secure:true)" : "C (host/587/requireTLS)";
        console.log(`\n✅ Config ${winner} works. See fix instructions above.`);
    }
})();

