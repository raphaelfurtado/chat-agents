import { escapeHtml } from "../../shared/email/escape-html";
import type { EmailMessage } from "../../shared/email/email.types";

const MAX_USER_AGENT_LENGTH = 256;

/** `2026-12-18 14:48 UTC`: unambiguous for every recipient, whatever their time zone. */
export function formatSignInTime(date: Date): string {
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

export function describeDevice(userAgent: string | undefined): string {
  const trimmed = userAgent?.trim();

  if (!trimmed) {
    return "Unknown device";
  }

  return trimmed.length > MAX_USER_AGENT_LENGTH
    ? `${trimmed.slice(0, MAX_USER_AGENT_LENGTH)}…`
    : trimmed;
}

export function buildNewSessionEmail(params: {
  to: string;
  firstName: string;
  signedInAt: Date;
  userAgent: string | undefined;
}): EmailMessage {
  const time = formatSignInTime(params.signedInAt);
  const device = describeDevice(params.userAgent);
  const name = escapeHtml(params.firstName);
  const notYou =
    "If this wasn't you, reset your password right away: signing in again ends every other session.";

  return {
    to: params.to,
    category: "new-session",
    subject: "New sign-in to your chat-agents account",
    text: [
      `Hi ${params.firstName},`,
      "",
      "Someone just signed in to your chat-agents account. Any earlier session was signed out.",
      "",
      `When: ${time}`,
      `Device: ${device}`,
      "",
      `If this was you, there's nothing else to do. ${notYou}`,
    ].join("\n"),
    html: [
      `<p>Hi ${name},</p>`,
      "<p>Someone just signed in to your chat-agents account. Any earlier session was signed out.</p>",
      `<p><strong>When:</strong> ${escapeHtml(time)}<br><strong>Device:</strong> ${escapeHtml(device)}</p>`,
      `<p>If this was you, there's nothing else to do. ${notYou}</p>`,
    ].join("\n"),
  };
}
