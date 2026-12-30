import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { SharedModule } from "../shared/shared.module";
import { SourcesModule } from "../sources/sources.module";
import { AnswerGenerator } from "./application/answer-generator";
import { ConversationReader } from "./application/conversation-reader";
import { FollowAnswerUseCase } from "./application/follow-answer.use-case";
import { GetConversationUseCase } from "./application/get-conversation.use-case";
import { GetMediaUseCase } from "./application/get-media.use-case";
import { QuestionChecker } from "./application/question-checker";
import { RetryAnswerUseCase } from "./application/retry-answer.use-case";
import { SendMessageUseCase } from "./application/send-message.use-case";
import { StartConversationUseCase } from "./application/start-conversation.use-case";
import { StopAnswerUseCase } from "./application/stop-answer.use-case";
import { ChatMetrics } from "./domain/chat-metrics";
import { ConversationRepository } from "./domain/conversation.repository";
import { ExpertAgent } from "./domain/expert-agent";
import { MediaFiles } from "./domain/media-files";
import { ImageGenerator, VideoGenerator } from "./domain/media-generators";
import { DiskMediaFiles } from "./infrastructure/disk-media-files";
import { DrizzleConversationRepository } from "./infrastructure/drizzle-conversation.repository";
import { GeminiVideoGenerator } from "./infrastructure/gemini-video-generator";
import { LangGraphExpertAgent } from "./infrastructure/langgraph-expert-agent";
import { OpenAiImageGenerator } from "./infrastructure/openai-image-generator";
import { OtelChatMetrics } from "./infrastructure/otel-chat-metrics";
import { FollowAnswerHandler } from "./interface/follow-answer.handler";
import { GetConversationHandler } from "./interface/get-conversation.handler";
import { GetMediaHandler } from "./interface/get-media.handler";
import { RetryAnswerHandler } from "./interface/retry-answer.handler";
import { SendMessageHandler } from "./interface/send-message.handler";
import { StartConversationHandler } from "./interface/start-conversation.handler";
import { StopAnswerHandler } from "./interface/stop-answer.handler";

@Module({
  imports: [SharedModule, AuthModule, SourcesModule],
  controllers: [
    StartConversationHandler,
    SendMessageHandler,
    RetryAnswerHandler,
    StopAnswerHandler,
    FollowAnswerHandler,
    GetConversationHandler,
    GetMediaHandler,
  ],
  providers: [
    StartConversationUseCase,
    SendMessageUseCase,
    RetryAnswerUseCase,
    StopAnswerUseCase,
    FollowAnswerUseCase,
    GetConversationUseCase,
    GetMediaUseCase,
    AnswerGenerator,
    ConversationReader,
    QuestionChecker,
    { provide: ConversationRepository, useClass: DrizzleConversationRepository },
    { provide: ExpertAgent, useClass: LangGraphExpertAgent },
    { provide: ImageGenerator, useClass: OpenAiImageGenerator },
    { provide: VideoGenerator, useClass: GeminiVideoGenerator },
    { provide: MediaFiles, useClass: DiskMediaFiles },
    { provide: ChatMetrics, useClass: OtelChatMetrics },
  ],
})
export class ChatModule {}
