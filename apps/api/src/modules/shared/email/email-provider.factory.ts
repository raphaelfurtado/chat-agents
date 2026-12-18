import type { EmailProvider, EmailSender } from "./email.types";
import { MailtrapEmailProvider } from "./providers/mailtrap.provider";
import { ResendEmailProvider } from "./providers/resend.provider";

const DEFAULT_SENDER_NAME = "chat-agents";

/** Production delivers through Resend; every other environment uses the Mailtrap sandbox. */
export function createEmailProvider(env: NodeJS.ProcessEnv): EmailProvider {
  if (env.NODE_ENV === "production") {
    if (!env.RESEND_API_KEY) {
      throw new Error("RESEND_API_KEY must be set to send emails in production.");
    }

    return new ResendEmailProvider(env.RESEND_API_KEY);
  }

  const sandboxId = Number(env.MAILTRAP_SANDBOX_ID);

  if (!env.MAILTRAP_API_TOKEN || !Number.isInteger(sandboxId) || sandboxId <= 0) {
    throw new Error(
      "MAILTRAP_API_TOKEN and MAILTRAP_SANDBOX_ID must be set to send emails outside production.",
    );
  }

  return new MailtrapEmailProvider(env.MAILTRAP_API_TOKEN, sandboxId);
}

export function resolveEmailSender(env: NodeJS.ProcessEnv): EmailSender {
  if (!env.EMAIL_FROM) {
    throw new Error("EMAIL_FROM must be set to send emails.");
  }

  return { email: env.EMAIL_FROM, name: env.EMAIL_FROM_NAME || DEFAULT_SENDER_NAME };
}
