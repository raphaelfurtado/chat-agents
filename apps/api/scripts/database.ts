import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { applyMigrations } from "./apply-migrations";

async function withClient<T>(url: URL, use: (client: postgres.Sql) => Promise<T>): Promise<T> {
  const client = postgres(url.href, { max: 1, connect_timeout: 10, onnotice: () => {} });

  try {
    return await use(client);
  } finally {
    await client.end({ timeout: 5 });
  }
}

/** Returns the names of the migrations applied now. */
export function migrateDatabase(url: URL, folder: string): Promise<string[]> {
  return withClient(url, (client) => {
    const db = drizzle(client);
    return applyMigrations(db, (migrationsFolder) => migrate(db, { migrationsFolder }), folder);
  });
}

/** Tokens and sessions go with the users (`on delete cascade`). Returns how many were deleted. */
export function deleteAccountsByEmailDomain(url: URL, domain: string): Promise<number> {
  return withClient(url, async (client) => {
    const result = await client`delete from public.users where email like ${`%@${domain}`}`;
    return result.count;
  });
}

/** The root cause: Drizzle wraps the Postgres error in one that only repeats the SQL. */
export function describeDatabaseError(error: unknown): string {
  let cause = error;

  while (cause instanceof Error && cause.cause) {
    cause = cause.cause;
  }
  if (!(cause instanceof Error)) {
    return String(cause);
  }

  const { code } = cause as { code?: string };
  // Connecting to `localhost` tries IPv4 and IPv6 and fails with an empty message.
  return cause.message || code || cause.name;
}
