const nodemailer = require("nodemailer");

/**
 * Creates and returns a Nodemailer transporter using Gmail SMTP credentials
 * stored in environment variables.
 *
 * Uses explicit host/port/secure instead of service:"gmail" for reliability —
 * the service shorthand depends on Nodemailer's internal well-known list whereas
 * explicit settings are always resolved correctly.
 *
 * Credentials are trimmed to guard against accidental whitespace in .env.
 */
const createTransporter = () => {
    return nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,          // TLS from the start (SSL on port 465)
        auth: {
            user: (process.env.EMAIL_USER || "").trim(),
            pass: (process.env.EMAIL_PASS || "").trim()
        }
    });
};

/**
 * Sends an OTP verification email to the specified address.
 *
 * @param {string} toEmail    - Recipient email address
 * @param {string} name       - Recipient's display name
 * @param {string} otp        - Plain-text 6-digit OTP to include in the email
 * @returns {Promise<void>}
 */
const sendOtpEmail = async (toEmail, name, otp) => {
    const transporter = createTransporter();

    const mailOptions = {
        from: `"BillSplit" <${process.env.EMAIL_USER}>`,
        to: toEmail,
        subject: "Verify Your Email — BillSplit",
        html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        </head>
        <body style="margin:0;padding:0;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
          <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F8FAFC;padding:40px 20px;">
            <tr>
              <td align="center">
                <table width="480" cellpadding="0" cellspacing="0" style="background-color:#FFFFFF;border-radius:16px;border:1px solid #E2E8F0;box-shadow:0 4px 24px rgba(0,0,0,0.06);overflow:hidden;">
                  
                  <!-- Header -->
                  <tr>
                    <td style="background:linear-gradient(135deg,#5B46F6,#7C3AED);padding:32px;text-align:center;">
                      <div style="font-size:32px;margin-bottom:8px;">₹</div>
                      <div style="color:#FFFFFF;font-size:22px;font-weight:800;letter-spacing:-0.5px;">BillSplit</div>
                      <div style="color:rgba(255,255,255,0.75);font-size:13px;margin-top:4px;">Email Verification</div>
                    </td>
                  </tr>

                  <!-- Body -->
                  <tr>
                    <td style="padding:36px 40px;">
                      <p style="font-size:16px;font-weight:600;color:#0F172A;margin:0 0 8px;">Hi ${name},</p>
                      <p style="font-size:14px;color:#64748B;margin:0 0 28px;line-height:1.6;">
                        Thanks for signing up for BillSplit! To complete your registration, please use the verification code below. This code expires in <strong style="color:#0F172A;">5 minutes</strong>.
                      </p>

                      <!-- OTP Box -->
                      <div style="background:#F1F5F9;border:2px dashed #CBD5E1;border-radius:12px;padding:24px;text-align:center;margin-bottom:28px;">
                        <div style="font-size:11px;font-weight:600;color:#94A3B8;text-transform:uppercase;letter-spacing:1px;margin-bottom:12px;">Verification Code</div>
                        <div style="font-size:40px;font-weight:800;color:#5B46F6;letter-spacing:12px;font-family:'Courier New',monospace;">${otp}</div>
                      </div>

                      <p style="font-size:13px;color:#94A3B8;line-height:1.6;margin:0;">
                        If you did not request this, you can safely ignore this email. Someone may have typed your email address by mistake.
                      </p>
                    </td>
                  </tr>

                  <!-- Footer -->
                  <tr>
                    <td style="padding:20px 40px;border-top:1px solid #F1F5F9;text-align:center;">
                      <p style="font-size:12px;color:#CBD5E1;margin:0;">© ${new Date().getFullYear()} BillSplit. All rights reserved.</p>
                    </td>
                  </tr>

                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
        `
    };

    await transporter.sendMail(mailOptions);
};

/**
 * Verifies SMTP connectivity at server startup.
 * Logs a clear message so misconfiguration is caught immediately on boot.
 * Non-blocking — does not crash the server if SMTP is down.
 */
const verifySmtp = () => {
    const transporter = createTransporter();
    transporter.verify((err) => {
        if (err) {
            console.error("⚠️  SMTP verification FAILED:", err.message);
            console.error("   Check EMAIL_USER and EMAIL_PASS in .env");
            console.error("   EMAIL_USER:", (process.env.EMAIL_USER || "(not set)").trim());
            console.error("   EMAIL_PASS length:", (process.env.EMAIL_PASS || "").trim().length);
        } else {
            console.log("✅ SMTP ready — Gmail credentials verified");
        }
    });
};

module.exports = { sendOtpEmail, verifySmtp };

