/**
 * smtp-send-test.js
 * Sends a real test email to the EMAIL_USER address itself.
 * Run from backend/: node scripts/smtp-send-test.js
 */
"use strict";

const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const nodemailer = require("nodemailer");

const emailUser = (process.env.EMAIL_USER || "").trim();
const emailPass = (process.env.EMAIL_PASS || "").trim();

if (!emailUser || !emailPass) {
    console.error("❌ EMAIL_USER or EMAIL_PASS not set in .env");
    process.exit(1);
}

(async () => {
    console.log(`\nSending test email to: ${emailUser}`);

    const transporter = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user: emailUser, pass: emailPass }
    });

    try {
        const info = await transporter.sendMail({
            from: `"BillSplit Test" <${emailUser}>`,
            to: emailUser,
            subject: "✅ BillSplit SMTP Test — email is working",
            text: `This is a test email sent from BillSplit's smtp-send-test.js script.\n\nIf you received this, your Gmail SMTP + App Password setup is fully working.\n\nSent at: ${new Date().toISOString()}`
        });

        console.log("✅ Email sent successfully!");
        console.log("   Message ID:", info.messageId);
        console.log("   Response  :", info.response);
    } catch (err) {
        console.error("❌ Send failed:", err.message);
        console.error("   Code:", err.code, "| Response:", err.response);
        process.exit(1);
    }
})();

