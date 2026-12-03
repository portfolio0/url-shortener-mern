import { AppError } from "../utils/errorhandler.js";

const PURPOSE_META = {
  signup: {
    subject: "Verify your email - URL Shortener",
    heading: "Verify your account",
    intro: "Use the one-time password below to complete your signup:",
  },
  login: {
    subject: "Your login OTP - URL Shortener",
    heading: "Sign in with OTP",
    intro: "Use the one-time password below to sign in to your account:",
  },
  reset_password: {
    subject: "Reset your password - URL Shortener",
    heading: "Password Reset Request",
    intro:
      "Use the one-time password below to confirm your email and reset your password:",
  },
};

const buildOtpEmail = (otp, purpose) => {
  const meta = PURPOSE_META[purpose] || PURPOSE_META.login;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px; color: #111827;">
      <h2 style="margin-top: 0; color: #1d4ed8;">${meta.heading}</h2>
      <p style="font-size: 14px; line-height: 1.5; color: #374151;">${meta.intro}</p>
      <div style="margin: 24px 0; padding: 16px; background-color: #f3f4f6; border-radius: 8px; text-align: center;">
        <span style="font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #111827;">${otp}</span>
      </div>
      <p style="font-size: 13px; color: #6b7280;">This code expires in <strong>10 minutes</strong>. Never share it with anyone.</p>
      <p style="font-size: 12px; color: #9ca3af; margin-bottom: 0;">If you did not request this, you can safely ignore this email.</p>
    </div>
  `;
  const text = `${meta.heading}\n\n${meta.intro}\n\nOTP: ${otp}\n\nThis code expires in 10 minutes. If you did not request this, please ignore this email.`;
  return { subject: meta.subject, html, text };
};

const sendWithBrevo = async ({ to, subject, html, text }) => {
  const senderEmail = process.env.EMAIL_FROM;
  const senderName = process.env.EMAIL_FROM_NAME || "URL Shortener";
  if (!senderEmail) {
    throw new AppError("EMAIL_FROM is not configured", 503);
  }

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": process.env.BREVO_API_KEY,
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    console.error("Brevo email error:", response.status, errText);
    throw new AppError("Failed to send OTP email. Please try again.", 502);
  }
};

const sendWithResend = async ({ to, subject, html, text }) => {
  const senderEmail = process.env.EMAIL_FROM;
  const senderName = process.env.EMAIL_FROM_NAME || "URL Shortener";
  if (!senderEmail) {
    throw new AppError("EMAIL_FROM is not configured", 503);
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: `${senderName} <${senderEmail}>`,
      to: [to],
      subject,
      html,
      text,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    console.error("Resend email error:", response.status, errText);
    throw new AppError("Failed to send OTP email. Please try again.", 502);
  }
};

export const sendOtpEmail = async (to, otp, purpose) => {
  const { subject, html, text } = buildOtpEmail(otp, purpose);
  const provider = (process.env.EMAIL_PROVIDER || "").toLowerCase();

  const useResend =
    (provider === "resend" && process.env.RESEND_API_KEY) ||
    (!provider && !process.env.BREVO_API_KEY && process.env.RESEND_API_KEY);
  const useBrevo =
    (provider === "brevo" && process.env.BREVO_API_KEY) ||
    (!provider && process.env.BREVO_API_KEY);

  if (useBrevo) {
    await sendWithBrevo({ to, subject, html, text });
    return;
  }

  if (useResend) {
    await sendWithResend({ to, subject, html, text });
    return;
  }

  if (process.env.NODE_ENV !== "production") {
    console.log(
      `\n[DEV EMAIL FALLBACK] Purpose: ${purpose} | To: ${to} | OTP: ${otp}\n`,
    );
    return;
  }

  throw new AppError(
    "Email service is not configured. Set BREVO_API_KEY or RESEND_API_KEY.",
    503,
  );
};
