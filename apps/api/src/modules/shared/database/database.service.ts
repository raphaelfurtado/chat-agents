import { Injectable, type OnApplicationShutdown } from "@nestjs/common";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import type { Database } from "./database.types";

@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  private client: postgres.Sql | undefined;
  private database: Database | undefined;

  /**
   * Lazily opens the connection on first use, so modules that never touch the
   * database (and tests that replace it) do not require `DATABASE_URL`.
   */
  get db(): Database {
    if (!this.database) {
      const url = process.env.DATABASE_URL;

      if (!url) {
        throw new Error("DATABASE_URL must be set to access the database.");
      }

      this.client = postgres(url);
      this.database = drizzle(this.client);
    }

    return this.database;
  }

  async onApplicationShutdown(): Promise<void> {
    await this.client?.end({ timeout: 5 });
  }
}
