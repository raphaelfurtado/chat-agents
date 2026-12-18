import { escapeHtml } from "../../shared/email/escape-html";
import type { EmailMessage } from "../../shared/email/email.types";

export function buildPasswordResetEmail(params: {
  to: string;
  firstName: string;
  resetUrl: string;
}): EmailMessage {
  const name = escapeHtml(params.firstName);
  const url = escapeHtml(params.resetUrl);

  return {
    to: params.to,
    category: "password-reset",
    subject: "Reset your chat-agents password",
    text: [
      `Hi ${params.firstName},`,
      "",
      "We received a request to reset the password of your chat-agents account. Choose a new password by opening the link below:",
      params.resetUrl,
      "",
      "This link expires in 1 hour and can be used only once. If you did not ask to reset your password, you can ignore this email; your password will not change.",
    ].join("\n"),
    html: [
      `<p>Hi ${name},</p>`,
      "<p>We received a request to reset the password of your chat-agents account. Choose a new password by clicking the button below:</p>",
      `<p><a href="${url}">Reset my password</a></p>`,
      `<p>Or copy this link into your browser:<br>${url}</p>`,
      "<p>This link expires in 1 hour and can be used only once. If you did not ask to reset your password, you can ignore this email; your password will not change.</p>",
    ].join("\n"),
  };
}
