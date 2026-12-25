import { Resend } from "resend";

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export async function sendVerificationEmail(email: string, name: string, token: string) {
  const { RESEND_API_KEY, EMAIL_FROM, FRONTEND_ORIGIN } = process.env;
  if (!RESEND_API_KEY || !EMAIL_FROM || !FRONTEND_ORIGIN) return false;
  try {
    const link = new URL("/verify-email", FRONTEND_ORIGIN);
    link.hash = "token=" + token;
    // TEMPORARY: Remove before deployment. This URL contains the verification token.
    if (process.env.NODE_ENV === "development" && link.hostname === "localhost") {
      console.log("[BeautyPlan] Verification URL:", link.href);
    }
    const { data, error } = await new Resend(RESEND_API_KEY).emails.send({
      from: EMAIL_FROM,
      to: email,
      subject: "Verify your BeautyPlan email",
      text: `Hi ${name},\n\nWelcome to BeautyPlan! Verify my email: ${link.href}\n\nThis link expires in 24 hours. If you didn't request this, ignore this email.`,
      html: `<div style="background:#f6ebdd;padding:32px;color:#512535;font-family:Arial,sans-serif">
        <div style="max-width:480px;margin:auto;background:#fffcf7;padding:28px">
          <h1 style="font-family:Georgia,serif;color:#792841">BeautyPlan</h1>
          <p>Hi ${escapeHtml(name)},</p>
          <p>Welcome to BeautyPlan! Confirm your email address to sign in.</p>
          <a href="${escapeHtml(link.href)}" style="display:inline-block;background:#792841;color:white;padding:14px 24px;border-radius:8px;text-decoration:none">Verify my email</a>
          <p>This link expires in 24 hours.</p>
          <small>If you didn't request this, ignore this email.</small>
        </div></div>`,
    });
    return Boolean(data?.id && !error);
  } catch {
    return false;
  }
}
