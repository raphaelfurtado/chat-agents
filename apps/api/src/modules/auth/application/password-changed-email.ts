import { escapeHtml } from "../../shared/email/escape-html";
import type { EmailMessage } from "../../shared/email/email.types";

/** Tells the person their password was reset; never includes the password or the token. */
export function buildPasswordChangedEmail(params: {
  to: string;
  firstName: string;
  signInUrl: string;
  forgotPasswordUrl: string;
}): EmailMessage {
  const name = escapeHtml(params.firstName);
  const signInUrl = escapeHtml(params.signInUrl);
  const forgotPasswordUrl = escapeHtml(params.forgotPasswordUrl);

  return {
    to: params.to,
    category: "password-changed",
    subject: "Your chat-agents password was changed",
    text: [
      `Hi ${params.firstName},`,
      "",
      "The password of your chat-agents account was just changed, and every device that was signed in has been signed out. Sign in again with your new password:",
      params.signInUrl,
      "",
      "If you did not change your password, reset it right away:",
      params.forgotPasswordUrl,
    ].join("\n"),
    html: [
      `<p>Hi ${name},</p>`,
      "<p>The password of your chat-agents account was just changed, and every device that was signed in has been signed out.</p>",
      `<p><a href="${signInUrl}">Sign in with your new password</a></p>`,
      `<p>If you did not change your password, <a href="${forgotPasswordUrl}">reset it right away</a>.</p>`,
    ].join("\n"),
  };
}
