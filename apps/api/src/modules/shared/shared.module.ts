import { Module } from "@nestjs/common";
import { DatabaseService } from "./database/database.service";
import { EmailService } from "./email/email.service";

@Module({
  providers: [DatabaseService, EmailService],
  exports: [DatabaseService, EmailService],
})
export class SharedModule {}
