import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EmailService } from "./email.service";
import type { EmailMessage } from "./email.types";

const sdk = vi.hoisted(() => ({
  resendSend: vi.fn<(payload: unknown) => Promise<unknown>>(),
  resendConstructor: vi.fn<(apiKey: string) => void>(),
  mailtrapSend: vi.fn<(mail: unknown) => Promise<unknown>>(),
  mailtrapConstructor: vi.fn<(config: unknown) => void>(),
}));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: sdk.resendSend };
    constructor(apiKey: string) {
      sdk.resendConstructor(apiKey);
    }
  },
}));

vi.mock("mailtrap", () => ({
  MailtrapClient: class {
    send = sdk.mailtrapSend;
    constructor(config: unknown) {
      sdk.mailtrapConstructor(config);
    }
  },
}));

const message: EmailMessage = {
  to: "ada@example.com",
  subject: "Confirm your account",
  html: "<p>Hello</p>",
  text: "Hello",
  category: "account-confirmation",
};

describe("EmailService", () => {
  beforeEach(() => {
    vi.stubEnv("EMAIL_FROM", "no-reply@chat-agents.test");
    vi.stubEnv("EMAIL_FROM_NAME", "chat-agents");
    vi.stubEnv("MAILTRAP_API_TOKEN", "mailtrap-token");
    vi.stubEnv("MAILTRAP_SANDBOX_ID", "12345");
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    sdk.resendSend.mockResolvedValue({ data: { id: "email-id" }, error: null, headers: null });
    sdk.mailtrapSend.mockResolvedValue({ success: true, message_ids: ["message-id"] });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("sends through the Mailtrap sandbox outside production", async () => {
    vi.stubEnv("NODE_ENV", "development");

    await new EmailService().send(message);

    expect(sdk.mailtrapConstructor).toHaveBeenCalledWith({
      token: "mailtrap-token",
      sandbox: true,
      sandboxId: 12345,
    });
    expect(sdk.mailtrapSend).toHaveBeenCalledWith({
      from: { email: "no-reply@chat-agents.test", name: "chat-agents" },
      to: [{ email: "ada@example.com" }],
      subject: "Confirm your account",
      html: "<p>Hello</p>",
      text: "Hello",
      category: "account-confirmation",
    });
    expect(sdk.resendSend).not.toHaveBeenCalled();
  });

  it("defaults to Mailtrap when NODE_ENV is not set", async () => {
    vi.stubEnv("NODE_ENV", undefined);

    await new EmailService().send(message);

    expect(sdk.mailtrapSend).toHaveBeenCalledOnce();
    expect(sdk.resendSend).not.toHaveBeenCalled();
  });

  it("sends through Resend in production", async () => {
    vi.stubEnv("NODE_ENV", "production");

    await new EmailService().send(message);

    expect(sdk.resendConstructor).toHaveBeenCalledWith("re_test_key");
    expect(sdk.resendSend).toHaveBeenCalledWith({
      from: "chat-agents <no-reply@chat-agents.test>",
      to: ["ada@example.com"],
      subject: "Confirm your account",
      html: "<p>Hello</p>",
      text: "Hello",
      tags: [{ name: "category", value: "account-confirmation" }],
    });
    expect(sdk.mailtrapSend).not.toHaveBeenCalled();
  });

  it("fails clearly when the production provider has no credentials", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", undefined);

    await expect(new EmailService().send(message)).rejects.toThrow(
      "RESEND_API_KEY must be set to send emails in production.",
    );
  });

  it("fails clearly when the non-production provider has no credentials", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("MAILTRAP_SANDBOX_ID", undefined);

    await expect(new EmailService().send(message)).rejects.toThrow(
      "MAILTRAP_API_TOKEN and MAILTRAP_SANDBOX_ID must be set to send emails outside production.",
    );
  });

  it("fails clearly when the sender is not configured", async () => {
    vi.stubEnv("EMAIL_FROM", undefined);

    await expect(new EmailService().send(message)).rejects.toThrow(
      "EMAIL_FROM must be set to send emails.",
    );
  });

  it("propagates provider failures to the caller", async () => {
    vi.stubEnv("NODE_ENV", "production");
    sdk.resendSend.mockResolvedValue({
      data: null,
      error: { message: "Invalid API key", name: "validation_error" },
      headers: null,
    });

    await expect(new EmailService().send(message)).rejects.toThrow(
      "Resend failed to send email: Invalid API key",
    );
  });
});
