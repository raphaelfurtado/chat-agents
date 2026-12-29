import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

/**
 * The environment the API runs with. The `.env` file wins: Bun also loads `.env.local` into
 * `process.env`, and the API never reads that file. Without `DATABASE_URL` in the file, the
 * environment variable is used, as in production and CI.
 */
export function loadApiEnv(envFile: string, base: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const file = existsSync(envFile) ? parseEnv(readFileSync(envFile, "utf8")) : {};
  const databaseUrl = file.DATABASE_URL || base.DATABASE_URL;

  return { ...base, ...file, ...(databaseUrl ? { DATABASE_URL: databaseUrl } : {}) };
}

/** Never quotes the value in the error: it has the password. */
export function databaseUrlFrom(env: NodeJS.ProcessEnv): URL {
  if (!env.DATABASE_URL) {
    throw new Error("DATABASE_URL não definida. Copie-a do .env.example para o .env.");
  }

  const url = URL.parse(env.DATABASE_URL);

  if (!url?.hostname || !/^postgres(ql)?:$/.test(url.protocol)) {
    throw new Error("DATABASE_URL inválida. Use postgresql://usuario:senha@host:porta/banco.");
  }

  return url;
}
