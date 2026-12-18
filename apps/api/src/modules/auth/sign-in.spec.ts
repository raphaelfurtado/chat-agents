import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import bcrypt from "bcrypt";
import { eq, isNull } from "drizzle-orm";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDatabase, type TestDatabase } from "../../../test/support/test-database";
import { AppModule } from "../../app.module";
import { configureApp } from "../../app.setup";
import { DatabaseService } from "../shared/database/database.service";
import { EmailService } from "../shared/email/email.service";
import type { EmailMessage } from "../shared/email/email.types";
import { hashToken } from "./domain/confirmation-token";
import { accountConfirmationTokens, users } from "./infrastructure/auth.schema";
import { sessions } from "./infrastructure/session.schema";

const PASSWORD = "analytical-engine";
const INVALID_CREDENTIALS = { statusCode: 401, message: "Invalid email or password" };
const UNCONFIRMED_MESSAGE =
  "Confirm your email address before signing in. Check your inbox for the confirmation link.";
const USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0";

/** Returns the `session=<token>` pair from a response's Set-Cookie header. */
function sessionCookieFrom(setCookie: string[] | string | undefined): string {
  const header = [setCookie ?? []].flat().find((value) => value.startsWith("session="));

  if (!header) {
    throw new Error("No session cookie was set.");
  }

  return header.split(";")[0] ?? "";
}

describe("sign-in, single session and sign-out", () => {
  let app: INestApplication;
  let database: TestDatabase;
  let passwordHash: string;
  const email = { send: vi.fn<(message: EmailMessage) => Promise<void>>() };

  const signIn = (body: unknown, userAgent = USER_AGENT) =>
    request(app.getHttpServer())
      .post("/api/v1/auth/sign-in")
      .set("User-Agent", userAgent)
      .send(body as object);

  const signOut = (cookie?: string) => {
    const call = request(app.getHttpServer()).post("/api/v1/auth/sign-out");
    return cookie ? call.set("Cookie", cookie) : call;
  };

  const getSession = (cookie: string) =>
    request(app.getHttpServer()).get("/api/v1/auth/session").set("Cookie", cookie);

  const seedUser = async (options: { confirmed?: boolean } = {}) => {
    const [user] = await database.db
      .insert(users)
      .values({
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@example.com",
        passwordHash,
        confirmedAt: options.confirmed === false ? null : new Date(),
      })
      .returning();

    if (!user) {
      throw new Error("Failed to seed user.");
    }

    return user;
  };

  const signedIn = async () => {
    const response = await signIn({ email: "ada@example.com", password: PASSWORD });
    expect(response.status).toBe(200);
    return sessionCookieFrom(response.headers["set-cookie"]);
  };

  beforeAll(async () => {
    passwordHash = await bcrypt.hash(PASSWORD, 4);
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
    email.send.mockResolvedValue(undefined);
  });

  afterEach(async () => {
    email.send.mockReset();
    await database.db.delete(users);
  });

  afterAll(async () => {
    await app.close();
    await database.close();
  });

  describe("POST /api/v1/auth/sign-in", () => {
    it("signs a confirmed person in with a cookie that authenticates the session endpoint", async () => {
      const user = await seedUser();

      const response = await signIn({ email: "  Ada@Example.COM ", password: PASSWORD });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        id: user.id,
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@example.com",
      });
      const [setCookie] = [response.headers["set-cookie"] ?? []].flat();
      expect(setCookie).toMatch(/; HttpOnly/);
      expect(setCookie).toMatch(/; SameSite=Lax/);

      const cookie = sessionCookieFrom(response.headers["set-cookie"]);
      const stored = await database.db.select().from(sessions);
      expect(stored).toHaveLength(1);
      expect(stored[0]?.tokenHash).toBe(hashToken(cookie.slice("session=".length)));

      const session = await getSession(cookie);
      expect(session.status).toBe(200);
      expect(session.body.id).toBe(user.id);
    });

    it.each([
      ["an unknown email", { email: "grace@example.com", password: PASSWORD }],
      ["a wrong password", { email: "ada@example.com", password: "wrong-password" }],
    ])("answers 401 with the generic message for %s and creates no session", async (_, body) => {
      await seedUser();

      const response = await signIn(body);

      expect(response.status).toBe(401);
      expect(response.body).toEqual(INVALID_CREDENTIALS);
      expect(response.headers["set-cookie"]).toBeUndefined();
      expect(await database.db.select().from(sessions)).toHaveLength(0);
      expect(email.send).not.toHaveBeenCalled();
    });

    it("answers 403 for an unconfirmed account with valid credentials and creates no session", async () => {
      await seedUser({ confirmed: false });

      const response = await signIn({ email: "ada@example.com", password: PASSWORD });

      expect(response.status).toBe(403);
      expect(response.body).toEqual({ statusCode: 403, message: UNCONFIRMED_MESSAGE });
      expect(response.headers["set-cookie"]).toBeUndefined();
      expect(await database.db.select().from(sessions)).toHaveLength(0);
    });

    it("answers 401 (not 403) for an unconfirmed account with a wrong password", async () => {
      await seedUser({ confirmed: false });

      const response = await signIn({ email: "ada@example.com", password: "wrong-password" });

      expect(response.status).toBe(401);
      expect(response.body).toEqual(INVALID_CREDENTIALS);
    });

    it("requires email and password", async () => {
      const response = await signIn({ email: "  " });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Validation failed");
      expect(response.body.errors).toEqual({
        email: ["Email is required"],
        password: ["Password is required"],
      });
    });

    it("keeps only the latest session valid", async () => {
      await seedUser();

      const first = await signedIn();
      const second = await signedIn();

      expect((await getSession(first)).status).toBe(401);
      expect((await getSession(second)).status).toBe(200);
      const active = await database.db.select().from(sessions).where(isNull(sessions.revokedAt));
      expect(active).toHaveLength(1);
    });

    it("leaves a single active session when sign-ins run concurrently", async () => {
      await seedUser();
      const body = { email: "ada@example.com", password: PASSWORD };

      const responses = await Promise.all([signIn(body), signIn(body), signIn(body)]);

      expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
      const active = await database.db.select().from(sessions).where(isNull(sessions.revokedAt));
      expect(active).toHaveLength(1);
    });

    it("emails the person about the new session with the time and user agent", async () => {
      await seedUser();

      await signedIn();

      expect(email.send).toHaveBeenCalledTimes(1);
      const message = email.send.mock.calls[0]?.[0];
      expect(message?.to).toBe("ada@example.com");
      expect(message?.category).toBe("new-session");
      expect(message?.subject).toBe("New sign-in to your chat-agents account");
      expect(message?.text).toContain(USER_AGENT);
      expect(message?.text).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC/);
      expect(message?.html).toContain(USER_AGENT);
    });

    it("sends one new-session email per sign-in", async () => {
      await seedUser();

      await signedIn();
      await signedIn();

      expect(email.send).toHaveBeenCalledTimes(2);
    });

    it("signs in even when the new-session email fails", async () => {
      await seedUser();
      email.send.mockRejectedValue(new Error("provider down"));

      const cookie = await signedIn();

      expect((await getSession(cookie)).status).toBe(200);
    });
  });

  describe("confirm account", () => {
    it("revokes earlier sessions when the confirmation creates a new one", async () => {
      const user = await seedUser();
      const earlier = await signedIn();
      await database.db.insert(accountConfirmationTokens).values({
        userId: user.id,
        tokenHash: hashToken("confirm-token"),
        expiresAt: new Date(Date.now() + 60_000),
      });

      const confirmed = await request(app.getHttpServer())
        .post("/api/v1/auth/confirm-account")
        .send({ token: "confirm-token" });

      expect(confirmed.status).toBe(200);
      expect((await getSession(earlier)).status).toBe(401);
      const latest = sessionCookieFrom(confirmed.headers["set-cookie"]);
      expect((await getSession(latest)).status).toBe(200);
    });
  });

  describe("POST /api/v1/auth/sign-out", () => {
    it("revokes the session, clears the cookie and answers 204", async () => {
      const user = await seedUser();
      const cookie = await signedIn();

      const response = await signOut(cookie);

      expect(response.status).toBe(204);
      const [cleared] = [response.headers["set-cookie"] ?? []].flat();
      expect(cleared).toMatch(/^session=;/);
      expect(cleared).toMatch(/; Max-Age=0/);
      expect(cleared).toMatch(/; HttpOnly/);
      expect(cleared).toMatch(/; Path=\//);

      const [stored] = await database.db
        .select()
        .from(sessions)
        .where(eq(sessions.userId, user.id));
      expect(stored?.revokedAt).toBeInstanceOf(Date);
      expect((await getSession(cookie)).status).toBe(401);
      expect((await signOut(cookie)).status).toBe(401);
    });

    it("answers 401 without a session", async () => {
      expect((await signOut()).status).toBe(401);
    });
  });
});
