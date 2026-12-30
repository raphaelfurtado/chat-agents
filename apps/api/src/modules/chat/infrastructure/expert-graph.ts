import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { AIMessageChunk } from "@langchain/core/messages";
import { tool } from "@langchain/core/tools";
import {
  Annotation,
  END,
  type LangGraphRunnableConfig,
  START,
  StateGraph,
} from "@langchain/langgraph";
import { z } from "zod";
import type { ExpertId } from "../../experts/domain/expert";
import { findExpert } from "../../experts/domain/experts";
import { ProviderNotConfiguredError, ProviderRefusalError } from "../../shared/ai/ai-errors";
import { assertNotRefused } from "../../shared/ai/chat-model";
import type { Citation } from "../domain/conversation";
import type { ExpertEvent, Turn } from "../domain/expert-agent";
import {
  type ImageGenerator,
  VIDEO_SECONDS,
  type VideoGenerator,
} from "../domain/media-generators";
import { buildMessages, type Passage } from "./expert-prompt";

export type PassageSearch = (request: {
  userId: string;
  sourceIds: string[];
  query: string;
}) => Promise<Passage[]>;

export type ExpertGraphDependencies = {
  createModel: () => BaseChatModel;
  search: PassageSearch;
  images: Pick<ImageGenerator, "generate">;
  videos: Pick<VideoGenerator, "generate">;
};

const mediaRequestSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("image"), prompt: z.string().min(1), altText: z.string().min(1) }),
  z.object({
    kind: z.literal("video"),
    prompt: z.string().min(1),
    altText: z.string().min(1),
    seconds: z
      .number()
      .catch(VIDEO_SECONDS.default)
      .transform((value) =>
        Math.min(VIDEO_SECONDS.max, Math.max(VIDEO_SECONDS.min, Math.round(value))),
      ),
  }),
]);

type MediaRequest = z.output<typeof mediaRequestSchema>;

const ALT_TEXT = "One sentence, in the person's language, describing the result for blind people.";

/** The model only fills in the arguments: the graph generates the media after the text. */
const MEDIA_TOOLS = [
  tool(async () => "", {
    name: "generate_image",
    description: "Creates one image. Use it only when the person explicitly asks for an image.",
    schema: z.object({
      prompt: z.string().describe("Detailed description of the image, in English."),
      altText: z.string().describe(ALT_TEXT),
    }),
  }),
  tool(async () => "", {
    name: "generate_video",
    description:
      "Creates one short video. Use it only when the person explicitly asks for a video.",
    schema: z.object({
      prompt: z.string().describe("Detailed description of the scene and its motion, in English."),
      altText: z.string().describe(ALT_TEXT),
      seconds: z
        .number()
        .describe(`Length, from ${VIDEO_SECONDS.min} to ${VIDEO_SECONDS.max} seconds.`),
    }),
  }),
];

export const ExpertState = Annotation.Root({
  expertId: Annotation<ExpertId>({ reducer: (_, next) => next, default: () => "ceo" }),
  question: Annotation<string>(),
  history: Annotation<Turn[]>({ reducer: (_, next) => next, default: () => [] }),
  /** Without a person, as in the Studio, the search finds nothing. */
  userId: Annotation<string>({ reducer: (_, next) => next, default: () => "" }),
  sourceIds: Annotation<string[]>({ reducer: (_, next) => next, default: () => [] }),
  passages: Annotation<Passage[]>({ reducer: (_, next) => next, default: () => [] }),
  answer: Annotation<string>({ reducer: (_, next) => next, default: () => "" }),
  mediaRequest: Annotation<MediaRequest | "invalid" | null>({
    reducer: (_, next) => next,
    default: () => null,
  }),
});

type State = typeof ExpertState.State;

/** Follow-up questions ("and last year?") only make sense for a search with the previous one. */
function searchQuery({ question, history }: State): string {
  const previous = history.findLast(({ role }) => role === "person");
  return previous ? `${previous.text.slice(-1_000)}\n${question}` : question;
}

/** The passages mentioned in the text. A number the search did not return is not a citation. */
export function findCitations(text: string, passages: Passage[]): Citation[] {
  const numbers = [...text.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)].flatMap((match) =>
    (match[1] ?? "").split(",").map(Number),
  );

  return [...new Set(numbers)]
    .toSorted((a, b) => a - b)
    .flatMap((number) => {
      const passage = passages[number - 1];
      if (!passage) return [];

      const { sourceId, sourceName, page, startSeconds } = passage;
      return [{ number, sourceId, sourceName, page, startSeconds }];
    });
}

function readMediaRequest(message: AIMessageChunk): State["mediaRequest"] {
  // At most one image or video per answer, whatever the model asks for.
  const call = message.tool_calls?.[0];
  if (!call) return message.invalid_tool_calls?.length ? "invalid" : null;

  const kind = call.name === "generate_video" ? "video" : "image";
  const request = mediaRequestSchema.safeParse({ ...call.args, kind });
  return request.success ? request.data : "invalid";
}

function mediaFailureOf(error: unknown): "media_not_configured" | "media_refused" | "media_failed" {
  if (error instanceof ProviderNotConfiguredError) return "media_not_configured";
  if (error instanceof ProviderRefusalError) return "media_refused";
  return "media_failed";
}

/**
 * The single graph behind the nine experts: searches the sources, answers and, when asked,
 * generates an image or a video. It reports progress as `ExpertEvent`s on the `custom` stream.
 * It has no checkpointer: conversations are stored by the API.
 */
export function buildExpertGraph(dependencies: ExpertGraphDependencies) {
  const emit = (config: LangGraphRunnableConfig, event: ExpertEvent) => config.writer?.(event);

  async function retrieve(state: State): Promise<Partial<State>> {
    if (!state.userId) return { passages: [] };

    return {
      passages: await dependencies.search({
        userId: state.userId,
        sourceIds: state.sourceIds,
        query: searchQuery(state),
      }),
    };
  }

  async function respond(state: State, config: LangGraphRunnableConfig): Promise<Partial<State>> {
    const model = dependencies.createModel();
    if (!model.bindTools) throw new Error("The chat model must support tools.");

    const { expertId, history, question, passages } = state;
    const stream = await model
      .bindTools(MEDIA_TOOLS)
      .stream(buildMessages(findExpert(expertId), history, question, passages), config);
    let message: AIMessageChunk | undefined;

    for await (const chunk of stream) {
      message = message ? message.concat(chunk) : chunk;
      if (chunk.text) emit(config, { type: "text", text: chunk.text });
    }
    if (!message) throw new Error("The model returned nothing.");
    assertNotRefused(message);

    const answer = message.text;
    const mediaRequest = readMediaRequest(message);
    if (!answer.trim() && !mediaRequest) throw new Error("The model returned an empty answer.");

    emit(config, { type: "citations", citations: findCitations(answer, passages) });
    return { answer, mediaRequest };
  }

  async function generateMedia(
    { mediaRequest }: State,
    config: LangGraphRunnableConfig,
  ): Promise<Partial<State>> {
    if (!mediaRequest || mediaRequest === "invalid") {
      emit(config, { type: "media_failed", failure: "media_failed" });
      return {};
    }

    const { kind, prompt, altText } = mediaRequest;
    const signal = config.signal ?? new AbortController().signal;
    emit(config, { type: "media_started", kind });

    try {
      const { data, mimeType } =
        kind === "image"
          ? await dependencies.images.generate(prompt, signal)
          : await dependencies.videos.generate(prompt, mediaRequest.seconds, signal);
      // The content goes only through the stream, so it never becomes part of a trace.
      emit(config, { type: "media", kind, mimeType, altText, data });
    } catch (error) {
      if (signal.aborted) throw error;
      emit(config, { type: "media_failed", failure: mediaFailureOf(error) });
    }

    return {};
  }

  return new StateGraph(ExpertState)
    .addNode("retrieve", retrieve)
    .addNode("respond", respond)
    .addNode("generateMedia", generateMedia)
    .addEdge(START, "retrieve")
    .addEdge("retrieve", "respond")
    .addConditionalEdges("respond", ({ mediaRequest }) => (mediaRequest ? "generateMedia" : END), [
      "generateMedia",
      END,
    ])
    .addEdge("generateMedia", END)
    .compile({ name: "expert" });
}
