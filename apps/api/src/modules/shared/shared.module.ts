import { Module } from "@nestjs/common";
import { DatabaseService } from "./database/database.service";
import { EmailService } from "./email/email.service";
import { SupabaseService } from "./supabase/supabase.service";

@Module({
  providers: [SupabaseService, DatabaseService, EmailService],
  exports: [SupabaseService, DatabaseService, EmailService],
})
export class SharedModule {}
