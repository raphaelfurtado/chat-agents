import { Injectable } from "@nestjs/common";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

@Injectable()
export class SupabaseService {
  private client: SupabaseClient | undefined;

  getClient(): SupabaseClient {
    if (!this.client) {
      const url = process.env.SUPABASE_URL;
      const anonKey = process.env.SUPABASE_ANON_KEY;

      if (!url || !anonKey) {
        throw new Error(
          "SUPABASE_URL e SUPABASE_ANON_KEY precisam estar definidas para usar o cliente Supabase.",
        );
      }

      this.client = createClient(url, anonKey);
    }

    return this.client;
  }
}
