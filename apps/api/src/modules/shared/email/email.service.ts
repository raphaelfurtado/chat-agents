import { Injectable, Logger } from "@nestjs/common";
import { createEmailProvider, resolveEmailSender } from "./email-provider.factory";
import type { EmailMessage, EmailProvider, EmailSender } from "./email.types";

/**
 * Single entry point for outgoing emails. Callers never know which provider delivers:
 * Resend in production, Mailtrap sandbox elsewhere (chosen on first use).
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private delivery: { provider: EmailProvider; sender: EmailSender } | undefined;

  async send(message: EmailMessage): Promise<void> {
    const { provider, sender } = this.resolveDelivery();

    try {
      await provider.send(message, sender);
      this.logger.log({ event: "email.sent", provider: provider.name, category: message.category });
    } catch (error) {
      this.logger.error({
        event: "email.failed",
        provider: provider.name,
        category: message.category,
        reason: error instanceof Error ? error.message : "unknown",
      });
      throw error;
    }
  }

  private resolveDelivery(): { provider: EmailProvider; sender: EmailSender } {
    this.delivery ??= {
      sender: resolveEmailSender(process.env),
      provider: createEmailProvider(process.env),
    };

    return this.delivery;
  }
}
