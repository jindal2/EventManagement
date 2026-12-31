import nodemailer from "nodemailer";

const makeTransporter = () =>
  nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 6000,
  });

/**
 * Sends email via Brevo HTTPS API when BREVO_API_KEY is set
 * (works on Render free tier where outbound SMTP is blocked).
 * Falls back to Gmail SMTP locally when BREVO_API_KEY is absent.
 */
const sendEmail = async ({ to, subject, html }) => {
  const brevoKey = (process.env.BREVO_API_KEY || "").trim();
  const senderEmail = (process.env.BREVO_SENDER_EMAIL || process.env.EMAIL_USER || "").trim();

  if (brevoKey) {
    if (!senderEmail) {
      throw new Error("Missing BREVO_SENDER_EMAIL or EMAIL_USER for Brevo sender.");
    }
    const resp = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": brevoKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: "EventHub", email: senderEmail },
        to: [{ email: to }],
        subject,
        htmlContent: html,
      }),
    });

    if (!resp.ok) {
      const errBody = await resp.text().catch(() => "");
      throw new Error(`Brevo API error (${resp.status}): ${errBody}`);
    }
    return;
  }

  const transporter = makeTransporter();
  await transporter.sendMail({
    from: `"EventHub" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
  });
};

/* ── OTP Signup Verification ── */
export const sendOTPEmail = async (to, otp) => {
  await sendEmail({
    to,
    subject: "Your EventHub Signup OTP",
    html: `
      <!DOCTYPE html>
      <html>
      <body style="margin:0;padding:0;background:#0f1117;font-family:'Segoe UI',Arial,sans-serif;">
        <div style="max-width:480px;margin:40px auto;background:#1e2535;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,0.08);">
          <div style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:28px 32px;">
            <h1 style="margin:0;color:#fff;font-size:22px;font-weight:800;">🎪 EventHub</h1>
            <p style="margin:6px 0 0;color:rgba(255,255,255,0.8);font-size:14px;">Email Verification</p>
          </div>
          <div style="padding:32px;">
            <p style="color:#94a3b8;font-size:15px;margin:0 0 24px;line-height:1.6;">
              Hey there! Use the OTP below to verify your email and complete your signup.
            </p>
            <div style="background:#0f1117;border:1px solid rgba(99,102,241,0.3);border-radius:12px;padding:24px;text-align:center;margin-bottom:24px;">
              <p style="margin:0 0 8px;font-size:12px;color:#64748b;letter-spacing:0.1em;text-transform:uppercase;font-weight:600;">Your OTP</p>
              <h2 style="margin:0;font-size:42px;font-weight:900;color:#a5b4fc;letter-spacing:0.15em;">${otp}</h2>
            </div>
            <p style="color:#64748b;font-size:13px;margin:0;line-height:1.6;">
              ⏱️ This OTP expires in <strong style="color:#f1f5f9;">15 minutes</strong>.<br/>
              If you didn't request this, ignore this email.
            </p>
          </div>
          <div style="padding:16px 32px;border-top:1px solid rgba(255,255,255,0.06);">
            <p style="margin:0;font-size:12px;color:#334155;text-align:center;">© 2026 EventHub · Built for campus communities</p>
          </div>
        </div>
      </body>
      </html>
    `,
  });
};

/* ── Forgot Password Reset Link ── */
export const sendPasswordResetEmail = async (to, resetUrl) => {
  await sendEmail({
    to,
    subject: "Reset your EventHub password",
    html: `
      <!DOCTYPE html>
      <html>
      <body style="margin:0;padding:0;background:#0f1117;font-family:'Segoe UI',Arial,sans-serif;">
        <div style="max-width:480px;margin:40px auto;background:#1e2535;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,0.08);">
          <div style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:28px 32px;">
            <h1 style="margin:0;color:#fff;font-size:22px;font-weight:800;">🎪 EventHub</h1>
            <p style="margin:6px 0 0;color:rgba(255,255,255,0.8);font-size:14px;">Password Reset Request</p>
          </div>
          <div style="padding:32px;">
            <p style="color:#94a3b8;font-size:15px;margin:0 0 24px;line-height:1.6;">
              We received a request to reset your password. Click the button below to set a new one.
            </p>
            <div style="text-align:center;margin-bottom:28px;">
              <a href="${resetUrl}" style="display:inline-block;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:15px;font-weight:700;">
                Reset My Password
              </a>
            </div>
            <p style="color:#64748b;font-size:13px;margin:0 0 8px;line-height:1.6;">
              ⏱️ This link expires in <strong style="color:#f1f5f9;">30 minutes</strong>.
            </p>
            <p style="color:#64748b;font-size:13px;margin:0;line-height:1.6;">
              If you didn't request a password reset, you can safely ignore this email.
            </p>
          </div>
          <div style="padding:16px 32px;border-top:1px solid rgba(255,255,255,0.06);">
            <p style="margin:0;font-size:12px;color:#334155;text-align:center;">© 2026 EventHub · Built for campus communities</p>
          </div>
        </div>
      </body>
      </html>
    `,
  });
};

/* ── Event Reminder (4 hours before start) ── */
export const sendEventReminderEmail = async (to, studentName, event) => {
  const goodiesRow = event.goodies
    ? `<p style="margin:6px 0 0;color:#fcd34d;font-size:14px;">🎁 <strong>Goodies:</strong> ${event.goodies}${
        Number(event.goodies_price) > 0 ? ` (₹${Number(event.goodies_price)})` : " (Free)"
      }</p>`
    : "";

  await sendEmail({
    to,
    subject: `⏰ Reminder: ${event.title} starts in 4 hours!`,
    html: `
      <!DOCTYPE html>
      <html>
      <body style="margin:0;padding:0;background:#0f1117;font-family:'Segoe UI',Arial,sans-serif;">
        <div style="max-width:480px;margin:40px auto;background:#1e2535;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,0.08);">
          <div style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:28px 32px;">
            <h1 style="margin:0;color:#fff;font-size:22px;font-weight:800;">⏰ Event Reminder</h1>
            <p style="margin:6px 0 0;color:rgba(255,255,255,0.85);font-size:14px;">Your event starts in about 4 hours!</p>
          </div>
          <div style="padding:32px;">
            <p style="color:#e2e8f0;font-size:15px;margin:0 0 18px;line-height:1.6;">
              Hi <strong>${studentName || "there"}</strong>, don't forget — you're registered for:
            </p>
            <div style="background:#0f1117;border:1px solid rgba(99,102,241,0.35);border-radius:12px;padding:20px;margin-bottom:24px;">
              <h2 style="margin:0 0 10px;font-size:20px;font-weight:800;color:#a5b4fc;">${event.title}</h2>
              <p style="margin:4px 0;color:#cbd5e1;font-size:14px;">📅 <strong>Date:</strong> ${event.event_date || "Today"}</p>
              <p style="margin:4px 0;color:#cbd5e1;font-size:14px;">⏰ <strong>Time:</strong> ${event.event_time || "TBA"}</p>
              <p style="margin:4px 0;color:#cbd5e1;font-size:14px;">📍 <strong>Venue:</strong> ${event.venue || "TBA"}</p>
              ${event.organizer_name ? `<p style="margin:4px 0;color:#cbd5e1;font-size:14px;">👤 <strong>Organizer:</strong> ${event.organizer_name}</p>` : ""}
              ${goodiesRow}
            </div>
            <p style="color:#94a3b8;font-size:13px;margin:0;line-height:1.6;">
              See you there! You can download your ticket anytime from the <strong>My Events</strong> tab in EventHub.
            </p>
          </div>
          <div style="padding:16px 32px;border-top:1px solid rgba(255,255,255,0.06);">
            <p style="margin:0;font-size:12px;color:#334155;text-align:center;">© 2026 EventHub · Sent to your registered email ID</p>
          </div>
        </div>
      </body>
      </html>
    `,
  });
};
