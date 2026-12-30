import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { getJson, postJson } from "@/lib/api-client";

export const MAX_MESSAGE_CHARACTERS = 10_000;

const expertsSchema = z
  .array(
    z.object({
      id: z.string(),
      name: z.string(),
      description: z.string(),
      color: z.string(),
      suggestions: z.array(z.string()),
    }),
  )
  .min(1);

export type Expert = z.output<typeof expertsSchema>[number];

export type MediaKind = "image" | "video";

export type Citation = {
  number: number;
  sourceId: string;
  sourceName: string;
  page: number | null;
  startSeconds: number | null;
  removed: boolean;
};

export type Question = { id: string; role: "person"; text: string };

export type Answer = {
  id: string;
  role: "expert";
  expertId: string;
  status: "streaming" | "completed" | "interrupted" | "failed" | "refused";
  text: string;
  failure:
    | "provider_not_configured"
    | "provider_failed"
    | "refused"
    | "media_not_configured"
    | "media_failed"
    | "media_refused"
    | null;
  citations: Citation[];
  media: { id: string; kind: MediaKind; mimeType: string; altText: string }[];
  /** Only while streaming: the image or video being generated. */
  pendingMedia?: MediaKind | null;
};

export type Conversation = {
  id: string;
  messages: (Question | Answer)[];
  sourceIds: string[];
};

export type NewQuestion = { expertId: string; text: string; sourceIds: string[] };

export const expertsQuery = queryOptions({
  queryKey: ["experts"],
  queryFn: async () => expertsSchema.parse(await getJson<unknown>("/api/v1/experts")),
  staleTime: Number.POSITIVE_INFINITY,
});

export const conversationQuery = (id: string) =>
  queryOptions({
    queryKey: ["conversations", id],
    queryFn: () => getJson<Conversation>(`/api/v1/chats/${encodeURIComponent(id)}`),
    // During an answer only the stream updates it: a refetch would erase text already received.
    staleTime: ({ state }) => (answerInProgress(state.data) ? Number.POSITIVE_INFINITY : 0),
  });

export const startConversation = (question: NewQuestion) =>
  postJson<Conversation>("/api/v1/chats", question);

export const sendMessage = (id: string, question: NewQuestion) =>
  postJson<Conversation>(`/api/v1/chats/${id}/messages`, question);

export const stopAnswer = (id: string) => postJson<Conversation>(`/api/v1/chats/${id}/stop`, {});

export const retryAnswer = (id: string) => postJson<Conversation>(`/api/v1/chats/${id}/retry`, {});

/** The answer at the end of the conversation, if it is still being written. */
export function answerInProgress(conversation: Conversation | undefined): Answer | null {
  const last = conversation?.messages.at(-1);
  return last?.role === "expert" && last.status === "streaming" ? last : null;
}
