import "reflect-metadata";
import { buildExpertGraph } from "../modules/chat/infrastructure/expert-graph";
import { GeminiVideoGenerator } from "../modules/chat/infrastructure/gemini-video-generator";
import { createPassageSearch } from "../modules/chat/infrastructure/langgraph-expert-agent";
import { OpenAiImageGenerator } from "../modules/chat/infrastructure/openai-image-generator";
import { ChatModels } from "../modules/shared/ai/chat-model";
import { DatabaseService } from "../modules/shared/database/database.service";
import { DrizzleSourceRepository } from "../modules/sources/infrastructure/drizzle-source.repository";
import { WeaviateChunkStore } from "../modules/sources/infrastructure/weaviate-chunk-store";

const models = new ChatModels();

/**
 * The same graph the API runs, published by `langgraph.json` for the LangSmith Studio. Without a
 * `userId` in the input, it searches no source.
 */
export const graph = buildExpertGraph({
  createModel: () => models.forChat(),
  search: createPassageSearch(
    new DrizzleSourceRepository(new DatabaseService()),
    new WeaviateChunkStore(),
  ),
  images: new OpenAiImageGenerator(),
  videos: new GeminiVideoGenerator(),
});
