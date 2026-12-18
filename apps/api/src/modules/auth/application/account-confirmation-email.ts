import type { EmailMessage } from "../../shared/email/email.types";

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string): string {
  return value.replaceAll(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char);
}

export function buildAccountConfirmationEmail(params: {
  to: string;
  firstName: string;
  confirmationUrl: string;
}): EmailMessage {
  const name = escapeHtml(params.firstName);
  const url = escapeHtml(params.confirmationUrl);

  return {
    to: params.to,
    category: "account-confirmation",
    subject: "Confirm your chat-agents account",
    text: [
      `Hi ${params.firstName},`,
      "",
      "Thanks for signing up for chat-agents. Confirm your account by opening the link below:",
      params.confirmationUrl,
      "",
      "This link expires in 24 hours. If you did not create this account, you can ignore this email.",
    ].join("\n"),
    html: [
      `<p>Hi ${name},</p>`,
      "<p>Thanks for signing up for chat-agents. Confirm your account by clicking the button below:</p>",
      `<p><a href="${url}">Confirm my account</a></p>`,
      `<p>Or copy this link into your browser:<br>${url}</p>`,
      "<p>This link expires in 24 hours. If you did not create this account, you can ignore this email.</p>",
    ].join("\n"),
  };
}
