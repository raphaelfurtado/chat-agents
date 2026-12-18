import { Resend } from "resend";
import type { EmailMessage, EmailProvider, EmailSender } from "../email.types";

export class ResendEmailProvider implements EmailProvider {
  readonly name = "resend";
  private readonly client: Resend;

  constructor(apiKey: string) {
    this.client = new Resend(apiKey);
  }

  async send(message: EmailMessage, from: EmailSender): Promise<void> {
    const { error } = await this.client.emails.send({
      from: `${from.name} <${from.email}>`,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
      tags: [{ name: "category", value: message.category }],
    });

    if (error) {
      throw new Error(`Resend failed to send email: ${error.message}`);
    }
  }
}
