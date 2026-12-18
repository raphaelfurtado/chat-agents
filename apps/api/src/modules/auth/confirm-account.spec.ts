import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "../../../test/support/test-database";
import { AppModule } from "../../app.module";
import { configureApp } from "../../app.setup";
import { DatabaseService } from "../shared/database/database.service";
import { EmailService } from "../shared/email/email.service";
import { hashToken } from "./domain/confirmation-token";
import { SESSION_TTL_MS } from "./domain/session-token";
import { accountConfirmationTokens, users } from "./infrastructure/auth.schema";
import { sessions } from "./infrastructure/session.schema";

const INVALID_LINK_MESSAGE = "This confirmation link is invalid or has expired.";
const HOUR = 60 * 60 * 1000;

function sessionCookieFrom(setCookie: string[] | string | undefined): string {
  const header = [setCookie ?? []].flat().find((value) => value.startsWith("session="));

  if (!header) {
    throw new Error("No session cookie was set.");
  }

  return header;
}

describe("account confirmation and session", () => {
  let app: INestApplication;
  let database: TestDatabase;

  const confirm = (body: unknown) =>
    request(app.getHttpServer())
      .post("/api/v1/auth/confirm-account")
      .send(body as object);

  const getSession = (cookie?: string) => {
    const call = request(app.getHttpServer()).get("/api/v1/auth/session");
    return cookie ? call.set("Cookie", cookie) : call;
  };

  /** Creates an unconfirmed user with a confirmation token, like the sign-up does. */
  const seedAccount = async (
    token = "valid-token",
    options: { expiresAt?: Date; usedAt?: Date | null } = {},
  ) => {
    const [user] = await database.db
      .insert(users)
      .values({
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@example.com",
        passwordHash: "not-a-real-hash",
      })
      .returning();

    if (!user) {
      throw new Error("Failed to seed user.");
    }

    await database.db.insert(accountConfirmationTokens).values({
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: options.expiresAt ?? new Date(Date.now() + HOUR),
      usedAt: options.usedAt ?? null,
    });

    return { user, token };
  };

  /** Confirms a seeded account and returns the `name=value` pair of the session cookie. */
  const signedIn = async () => {
    const { user, token } = await seedAccount();
    const response = await confirm({ token });
    const cookie = sessionCookieFrom(response.headers["set-cookie"]).split(";")[0] ?? "";

    return { user, cookie };
  };

  beforeAll(async () => {
    database = await createTestDatabase();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DatabaseService)
      .useValue({ db: database.db })
      .overrideProvider(EmailService)
      .useValue({ send: () => Promise.resolve() })
      .compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
  });

  afterEach(async () => {
    await database.db.delete(users);
  });

  afterAll(async () => {
    await app.close();
    await database.close();
  });

  describe("POST /api/v1/auth/confirm-account", () => {
    it("confirms the account, uses the token, creates a session and sets an httpOnly cookie", async () => {
      const { user, token } = await seedAccount();
      const before = Date.now();

      const response = await confirm({ token });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        id: user.id,
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@example.com",
      });

      const [stored] = await database.db.select().from(users).where(eq(users.id, user.id));
      expect(stored?.confirmedAt).toBeInstanceOf(Date);

      const [storedToken] = await database.db.select().from(accountConfirmationTokens);
      expect(storedToken?.usedAt).toBeInstanceOf(Date);

      const storedSessions = await database.db.select().from(sessions);
      expect(storedSessions).toHaveLength(1);
      const [session] = storedSessions;
      expect(session?.userId).toBe(user.id);
      expect(session?.revokedAt).toBeNull();
      const ttl = (session?.expiresAt.getTime() ?? 0) - before;
      expect(ttl).toBeGreaterThanOrEqual(SESSION_TTL_MS);
      expect(ttl).toBeLessThan(SESSION_TTL_MS + 60_000);

      const cookie = sessionCookieFrom(response.headers["set-cookie"]);
      const cookieToken = cookie.split(";")[0]?.slice("session=".length) ?? "";
      expect(cookieToken.length).toBeGreaterThanOrEqual(43);
      expect(session?.tokenHash).toBe(hashToken(cookieToken));
      expect(session?.tokenHash).not.toBe(cookieToken);
      expect(cookie).toMatch(/; HttpOnly/);
      expect(cookie).toMatch(/; SameSite=Lax/);
      expect(cookie).toMatch(/; Path=\//);
      expect(cookie).toMatch(`; Max-Age=${SESSION_TTL_MS / 1000}`);
      expect(cookie).not.toMatch(/; Secure/);
    });

    it("marks the cookie as Secure in production", async () => {
      const previous = process.env.NODE_ENV;
      process.env.NODE_ENV = "production";

      try {
        const { token } = await seedAccount();
        const response = await confirm({ token });

        expect(sessionCookieFrom(response.headers["set-cookie"])).toMatch(/; Secure/);
      } finally {
        process.env.NODE_ENV = previous;
      }
    });

    it.each([
      ["unknown", async () => ({ token: "unknown-token" })],
      ["expired", () => seedAccount("expired-token", { expiresAt: new Date(Date.now() - 1000) })],
      ["already used", () => seedAccount("used-token", { usedAt: new Date() })],
    ])("rejects an %s token with 400 and creates no session", async (_case, arrange) => {
      const { token } = await arrange();

      const response = await confirm({ token });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ statusCode: 400, message: INVALID_LINK_MESSAGE });
      expect(response.headers["set-cookie"]).toBeUndefined();
      expect(await database.db.select().from(sessions)).toHaveLength(0);
    });

    it("keeps the account unconfirmed when the token is expired", async () => {
      const { user, token } = await seedAccount("expired-token", {
        expiresAt: new Date(Date.now() - 1000),
      });

      await confirm({ token });

      const [stored] = await database.db.select().from(users).where(eq(users.id, user.id));
      expect(stored?.confirmedAt).toBeNull();
    });

    it("accepts a token only once", async () => {
      const { token } = await seedAccount();

      const responses = await Promise.all([confirm({ token }), confirm({ token })]);

      expect(responses.map((response) => response.status).toSorted()).toEqual([200, 400]);
      expect(await database.db.select().from(sessions)).toHaveLength(1);
    });

    it("rejects a request without a token with 400", async () => {
      const response = await confirm({});

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Validation failed");
      expect(response.body.errors.token).toEqual([expect.any(String)]);
    });
  });

  describe("GET /api/v1/auth/session", () => {
    it("returns the person behind the session cookie", async () => {
      const { user, cookie } = await signedIn();

      const response = await getSession(cookie);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        id: user.id,
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@example.com",
      });
    });

    it("answers 401 without a cookie", async () => {
      const response = await getSession();

      expect(response.status).toBe(401);
    });

    it("answers 401 for an unknown session token", async () => {
      await signedIn();

      const response = await getSession("session=not-a-session");

      expect(response.status).toBe(401);
    });

    it("answers 401 when the session has expired", async () => {
      const { cookie } = await signedIn();
      await database.db.update(sessions).set({ expiresAt: new Date(Date.now() - 1000) });

      const response = await getSession(cookie);

      expect(response.status).toBe(401);
    });

    it("answers 401 when the session was revoked", async () => {
      const { cookie } = await signedIn();
      await database.db.update(sessions).set({ revokedAt: new Date() });

      const response = await getSession(cookie);

      expect(response.status).toBe(401);
    });
  });
});
