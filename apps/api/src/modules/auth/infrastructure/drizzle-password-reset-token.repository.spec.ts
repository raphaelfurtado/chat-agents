import "reflect-metadata";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "../../../../test/support/test-database";
import type { DatabaseService } from "../../shared/database/database.service";
import { users } from "./auth.schema";
import { DrizzlePasswordResetTokenRepository } from "./drizzle-password-reset-token.repository";
import { passwordResetTokens } from "./password-reset-token.schema";

const HOUR_MS = 60 * 60 * 1000;

describe("DrizzlePasswordResetTokenRepository", () => {
  let database: TestDatabase;
  let repository: DrizzlePasswordResetTokenRepository;

  const createUser = async () => {
    const [user] = await database.db
      .insert(users)
      .values({
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@example.com",
        passwordHash: "x",
      })
      .returning();

    if (!user) {
      throw new Error("User was not created.");
    }

    return user;
  };

  beforeAll(async () => {
    database = await createTestDatabase();
    repository = new DrizzlePasswordResetTokenRepository({
      db: database.db,
    } as unknown as DatabaseService);
  });

  afterEach(async () => {
    await database.db.delete(users);
  });

  afterAll(async () => {
    await database.close();
  });

  it("returns null and stores nothing for an unknown email", async () => {
    const recipient = await repository.issueForEmail("nobody@example.com", {
      tokenHash: "hash",
      expiresAt: new Date(Date.now() + HOUR_MS),
    });

    expect(recipient).toBeNull();
    expect(await database.db.select().from(passwordResetTokens)).toHaveLength(0);
  });

  it("finds a valid token by its hash", async () => {
    const user = await createUser();
    const expiresAt = new Date(Date.now() + HOUR_MS);
    const recipient = await repository.issueForEmail("ada@example.com", {
      tokenHash: "hash-1",
      expiresAt,
    });

    expect(recipient).toEqual({ userId: user.id, email: "ada@example.com", firstName: "Ada" });
    expect(await repository.findValidByHash("hash-1")).toEqual({
      id: expect.any(String),
      userId: user.id,
      expiresAt,
    });
    expect(await repository.findValidByHash("unknown")).toBeNull();
  });

  it("ignores expired tokens", async () => {
    await createUser();
    const issuedAt = new Date();
    await repository.issueForEmail("ada@example.com", {
      tokenHash: "hash-1",
      expiresAt: new Date(issuedAt.getTime() + HOUR_MS),
    });

    expect(
      await repository.findValidByHash("hash-1", new Date(issuedAt.getTime() + HOUR_MS)),
    ).toBeNull();
  });

  it("marks a token as used only once", async () => {
    await createUser();
    await repository.issueForEmail("ada@example.com", {
      tokenHash: "hash-1",
      expiresAt: new Date(Date.now() + HOUR_MS),
    });
    const token = await repository.findValidByHash("hash-1");

    expect(await repository.markAsUsed(token?.id ?? "")).toBe(true);
    expect(await repository.markAsUsed(token?.id ?? "")).toBe(false);
    expect(await repository.findValidByHash("hash-1")).toBeNull();
  });
});
