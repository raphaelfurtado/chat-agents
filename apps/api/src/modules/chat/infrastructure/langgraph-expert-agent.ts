import { Inject, Injectable } from "@nestjs/common";
import { ChatModels } from "../../shared/ai/chat-model";
import { createTracer } from "../../shared/ai/tracing";
import { ChunkStore } from "../../sources/domain/chunk-store";
import { SourceRepository } from "../../sources/domain/source.repository";
import { ExpertAgent, type ExpertEvent, type ExpertRequest } from "../domain/expert-agent";
import { ImageGenerator, VideoGenerator } from "../domain/media-generators";
import { buildExpertGraph, type PassageSearch } from "./expert-graph";

const MAX_PASSAGES = 8;

/** Searches only `ready` sources of the person: the attached ones or, without any, all of them. */
export function createPassageSearch(sources: SourceRepository, chunks: ChunkStore): PassageSearch {
  return async ({ userId, sourceIds, query }) => {
    const ready = (await sources.listReady(userId)).filter(
      ({ id }) => sourceIds.length === 0 || sourceIds.includes(id),
    );
    if (ready.length === 0) return [];

    const names = new Map(ready.map(({ id, name }) => [id, name]));
    const found = await chunks.search(userId, [...names.keys()], query, MAX_PASSAGES);

    return found.flatMap((chunk) => {
      const sourceName = names.get(chunk.sourceId);
      return sourceName ? [{ ...chunk, sourceName }] : [];
    });
  };
}

@Injectable()
export class LangGraphExpertAgent extends ExpertAgent {
  private readonly tracer = createTracer();
  private readonly graph: ReturnType<typeof buildExpertGraph>;

  constructor(
    @Inject(ChatModels) models: ChatModels,
    @Inject(SourceRepository) sources: SourceRepository,
    @Inject(ChunkStore) chunks: ChunkStore,
    @Inject(ImageGenerator) images: ImageGenerator,
    @Inject(VideoGenerator) videos: VideoGenerator,
  ) {
    super();
    this.graph = buildExpertGraph({
      createModel: () => models.forChat(),
      search: createPassageSearch(sources, chunks),
      images,
      videos,
    });
  }

  async *answer(request: ExpertRequest, signal: AbortSignal): AsyncIterable<ExpertEvent> {
    const { conversationId, expertId, ...input } = request;
    const stream = await this.graph.stream(
      { ...input, expertId },
      {
        streamMode: "custom",
        signal,
        runName: `expert:${expertId}`,
        tags: [`expert:${expertId}`],
        // LangSmith groups the runs of a conversation by `thread_id`.
        metadata: { expert: expertId, conversation_id: conversationId, thread_id: conversationId },
        ...(this.tracer ? { callbacks: [this.tracer] } : {}),
      },
    );

    for await (const event of stream) {
      yield event as ExpertEvent;
    }
  }
}
