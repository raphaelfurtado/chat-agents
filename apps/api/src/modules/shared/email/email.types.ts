export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Short identifier used for logs and provider analytics, e.g. `account-confirmation`. */
  category: string;
};

export type EmailSender = {
  email: string;
  name: string;
};

/** Contract implemented by each delivery provider adapter. */
export interface EmailProvider {
  readonly name: string;
  send(message: EmailMessage, from: EmailSender): Promise<void>;
}
