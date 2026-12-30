import { Module } from "@nestjs/common";
import { DatabaseService } from "./database/database.service";
import { ChatModels } from "./ai/chat-model";
import { EmailService } from "./email/email.service";

@Module({
  providers: [ChatModels, DatabaseService, EmailService],
  exports: [ChatModels, DatabaseService, EmailService],
})
export class SharedModule {}
