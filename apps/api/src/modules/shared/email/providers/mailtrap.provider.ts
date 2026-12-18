import { MailtrapClient } from "mailtrap";
import type { EmailMessage, EmailProvider, EmailSender } from "../email.types";

/** Delivers to a Mailtrap Email Testing sandbox: messages never reach real inboxes. */
export class MailtrapEmailProvider implements EmailProvider {
  readonly name = "mailtrap";
  private readonly client: MailtrapClient;

  constructor(token: string, sandboxId: number) {
    this.client = new MailtrapClient({ token, sandbox: true, sandboxId });
  }

  async send(message: EmailMessage, from: EmailSender): Promise<void> {
    await this.client.send({
      from,
      to: [{ email: message.to }],
      subject: message.subject,
      html: message.html,
      text: message.text,
      category: message.category,
    });
  }
}
