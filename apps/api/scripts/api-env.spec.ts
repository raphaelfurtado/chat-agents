import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { databaseUrlFrom, loadApiEnv } from "./api-env";

describe("API environment for scripts", () => {
  let folder: string;
  let envFile: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "api-env-"));
    envFile = join(folder, ".env");
  });

  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  it("prefers the .env file, as the API does, over what Bun loaded from .env.local", () => {
    writeFileSync(envFile, "DATABASE_URL=postgresql://localhost/from-file\n");

    expect(
      loadApiEnv(envFile, { DATABASE_URL: "postgresql://localhost/other", PORT: "1" }),
    ).toEqual({ DATABASE_URL: "postgresql://localhost/from-file", PORT: "1" });
  });

  it.each([
    ["there is no .env", undefined],
    [".env leaves it out", "PORT=1\n"],
    [".env leaves it empty", "DATABASE_URL=\n"],
  ])("uses the environment variable when %s", (_case, content) => {
    if (content !== undefined) writeFileSync(envFile, content);

    expect(loadApiEnv(envFile, { DATABASE_URL: "postgresql://db/env" }).DATABASE_URL).toBe(
      "postgresql://db/env",
    );
  });

  it("explains a missing or malformed URL without repeating it", () => {
    expect(() => databaseUrlFrom({})).toThrow(/DATABASE_URL não definida/);

    let message = "";
    try {
      databaseUrlFrom({ DATABASE_URL: "postgres:s3cret@@bad url" });
    } catch (error) {
      message = String(error);
    }
    expect(message).toMatch(/DATABASE_URL inválida/);
    expect(message).not.toContain("s3cret");
  });
});
