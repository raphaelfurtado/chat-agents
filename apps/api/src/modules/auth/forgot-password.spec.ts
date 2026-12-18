import "reflect-metadata";
import { createHash } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDatabase, type TestDatabase } from "../../../test/support/test-database";
import { AppModule } from "../../app.module";
import { configureApp } from "../../app.setup";
import { DatabaseService } from "../shared/database/database.service";
import { EmailService } from "../shared/email/email.service";
import type { EmailMessage } from "../shared/email/email.types";
import { users } from "./infrastructure/auth.schema";
import { passwordResetTokens } from "./infrastructure/password-reset-token.schema";

const NEUTRAL_RESPONSE = {
  message: "If an account exists for this email, you will receive a password reset link shortly.",
};
const ONE_HOUR_MS = 60 * 60 * 1000;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

describe("POST /api/v1/auth/forgot-password", () => {
  let app: INestApplication;
  let database: TestDatabase;
  const email = { send: vi.fn<(message: EmailMessage) => Promise<void>>() };

  const forgotPassword = (body: unknown) =>
    request(app.getHttpServer())
      .post("/api/v1/auth/forgot-password")
      .send(body as object);

  const createUser = async (address = "ada@example.com") => {
    const [user] = await database.db
      .insert(users)
      .values({ firstName: "Ada", lastName: "Lovelace", email: address, passwordHash: "hash" })
      .returning();

    if (!user) {
      throw new Error("User was not created.");
    }

    return user;
  };

  const sentLink = (call = 0): URL => {
    const message = email.send.mock.calls[call]?.[0];
    const link = message?.text.match(/https?:\/\/\S+\/auth\/reset-password\?token=\S+/)?.[0];

    if (!link) {
      throw new Error("No reset link was sent.");
    }

    return new URL(link);
  };

  beforeAll(async () => {
    database = await createTestDatabase();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DatabaseService)
      .useValue({ db: database.db })
      .overrideProvider(EmailService)
      .useValue(email)
      .compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
  });

  beforeEach(() => {
    vi.stubEnv("APP_URL", "http://localhost:5173");
    email.send.mockResolvedValue(undefined);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    email.send.mockReset();
    await database.db.delete(users);
  });

  afterAll(async () => {
    await app.close();
    await database.close();
  });

  it("accepts a registered email, stores a 1h token as a hash and emails the reset link", async () => {
    const user = await createUser();
    const before = Date.now();

    const response = await forgotPassword({ email: "ada@example.com" });

    expect(response.status).toBe(202);
    expect(response.body).toEqual(NEUTRAL_RESPONSE);

    const tokens = await database.db.select().from(passwordResetTokens);
    expect(tokens).toHaveLength(1);
    expect(tokens[0]?.userId).toBe(user.id);
    expect(tokens[0]?.usedAt).toBeNull();
    const ttl = (tokens[0]?.expiresAt.getTime() ?? 0) - before;
    expect(ttl).toBeGreaterThanOrEqual(ONE_HOUR_MS);
    expect(ttl).toBeLessThan(ONE_HOUR_MS + 60_000);

    expect(email.send).toHaveBeenCalledOnce();
    const message = email.send.mock.calls[0]?.[0];
    expect(message?.to).toBe("ada@example.com");
    expect(message?.category).toBe("password-reset");
    expect(message?.text).toContain("1 hour");

    const link = sentLink();
    expect(`${link.origin}${link.pathname}`).toBe("http://localhost:5173/auth/reset-password");
    expect(message?.html).toContain(link.toString().replaceAll("&", "&amp;"));

    const token = link.searchParams.get("token") ?? "";
    expect(token).not.toBe("");
    expect(tokens[0]?.tokenHash).not.toBe(token);
    expect(tokens[0]?.tokenHash).toBe(sha256(token));
  });

  it("normalizes the email before looking up the account", async () => {
    await createUser();

    const response = await forgotPassword({ email: "  ADA@Example.com " });

    expect(response.status).toBe(202);
    expect(email.send).toHaveBeenCalledOnce();
    expect(email.send.mock.calls[0]?.[0].to).toBe("ada@example.com");
  });

  it("also serves accounts that are not confirmed yet", async () => {
    await createUser();

    await forgotPassword({ email: "ada@example.com" });

    expect(email.send).toHaveBeenCalledOnce();
  });

  it("answers an unknown email exactly like a registered one, without emailing or storing tokens", async () => {
    await createUser();
    const known = await forgotPassword({ email: "ada@example.com" });
    email.send.mockClear();

    const unknown = await forgotPassword({ email: "nobody@example.com" });

    expect(unknown.status).toBe(known.status);
    expect(unknown.body).toEqual(known.body);
    expect(unknown.headers["content-type"]).toBe(known.headers["content-type"]);
    expect(email.send).not.toHaveBeenCalled();
    expect(await database.db.select().from(passwordResetTokens)).toHaveLength(1);
  });

  it.each([
    ["email is missing", {}],
    ["email is blank", { email: "   " }],
    ["email is invalid", { email: "not-an-email" }],
    ["email is not a string", { email: 42 }],
  ])("rejects with 400 when %s", async (_case, body) => {
    await createUser();

    const response = await forgotPassword(body);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
    expect(response.body.errors.email).toEqual([expect.any(String)]);
    expect(email.send).not.toHaveBeenCalled();
    expect(await database.db.select().from(passwordResetTokens)).toHaveLength(0);
  });

  it("invalidates the previous unused tokens of the same person on a new request", async () => {
    const user = await createUser();
    const other = await createUser("grace@example.com");

    await forgotPassword({ email: "grace@example.com" });
    await forgotPassword({ email: "ada@example.com" });
    const firstToken = sentLink(1).searchParams.get("token") ?? "";
    await forgotPassword({ email: "ada@example.com" });
    const secondToken = sentLink(2).searchParams.get("token") ?? "";

    expect(secondToken).not.toBe(firstToken);
    const tokens = await database.db.select().from(passwordResetTokens);
    const adaTokens = tokens.filter((token) => token.userId === user.id);
    expect(adaTokens.map((token) => token.tokenHash)).toEqual([sha256(secondToken)]);
    expect(tokens.filter((token) => token.userId === other.id)).toHaveLength(1);
  });

  it("keeps used tokens when a new request is made", async () => {
    const user = await createUser();
    await forgotPassword({ email: "ada@example.com" });
    await database.db.update(passwordResetTokens).set({ usedAt: new Date() });

    await forgotPassword({ email: "ada@example.com" });

    const tokens = await database.db.select().from(passwordResetTokens);
    expect(tokens.filter((token) => token.userId === user.id)).toHaveLength(2);
    expect(tokens.filter((token) => token.usedAt === null)).toHaveLength(1);
  });

  it("still answers 202 when the email provider fails", async () => {
    await createUser();
    email.send.mockRejectedValue(new Error("provider down"));

    const response = await forgotPassword({ email: "ada@example.com" });

    expect(response.status).toBe(202);
    expect(response.body).toEqual(NEUTRAL_RESPONSE);
  });

  it("does not wait for the email to be delivered before answering", async () => {
    await createUser();
    email.send.mockReturnValue(new Promise<void>(() => {}));

    const response = await forgotPassword({ email: "ada@example.com" });

    expect(response.status).toBe(202);
  });
});
