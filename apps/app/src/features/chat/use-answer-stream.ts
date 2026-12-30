import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { type Answer, type Conversation, conversationQuery, type MediaKind } from "./chat-api";

const RECONNECT_MILLIS = 2_000;

function updateAnswer(client: QueryClient, id: string, change: (answer: Answer) => Answer) {
  client.setQueryData<Conversation>(conversationQuery(id).queryKey, (conversation) => {
    const last = conversation?.messages.at(-1);
    if (!conversation || last?.role !== "expert") return conversation;

    return { ...conversation, messages: [...conversation.messages.slice(0, -1), change(last)] };
  });
}

/**
 * Follows the answer in progress and keeps the cached conversation up to date. Leaving the page
 * only stops following: the answer goes on in the API.
 */
export function useAnswerStream(conversationId: string, answerId: string | null) {
  const client = useQueryClient();

  useEffect(() => {
    if (!answerId) return undefined;

    const update = (change: (answer: Answer) => Answer) =>
      updateAnswer(client, conversationId, change);
    let source: EventSource;
    let reconnection: ReturnType<typeof setTimeout> | undefined;
    let following = true;

    function open() {
      source = new EventSource(`/api/v1/chats/${conversationId}/stream`);
      const on = <T>(type: string, listener: (data: T) => void) =>
        source.addEventListener(type, (event) =>
          listener(JSON.parse((event as MessageEvent<string>).data) as T),
        );

      on<{ answer: Answer; pendingMedia: MediaKind | null }>(
        "snapshot",
        ({ answer, pendingMedia }) => update(() => ({ ...answer, pendingMedia })),
      );
      on<{ text: string }>("delta", ({ text }) =>
        update((answer) => ({ ...answer, text: answer.text + text })),
      );
      on<{ kind: MediaKind }>("media", ({ kind }) =>
        update((answer) => ({ ...answer, pendingMedia: kind })),
      );
      on<{ answer: Answer }>("done", ({ answer }) => {
        source.close();
        update(() => answer);
      });
      // The browser reconnects by itself, except when the server answered with an error.
      source.addEventListener("error", () => {
        if (source.readyState === EventSource.CLOSED) {
          reconnection = setTimeout(() => void reopen(), RECONNECT_MILLIS);
        }
      });
    }

    async function reopen() {
      // If the answer ended meanwhile, this query brings it and the effect is cleaned up.
      await client.invalidateQueries({ queryKey: conversationQuery(conversationId).queryKey });
      if (following) open();
    }

    open();

    return () => {
      following = false;
      source.close();
      clearTimeout(reconnection);
    };
  }, [client, conversationId, answerId]);
}
