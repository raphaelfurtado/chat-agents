import { describe, expect, it, vi } from "vitest";
import { FakeChatModel } from "../../../../test/support/fake-chat-model";
import { buildExpertGraph } from "../../chat/infrastructure/expert-graph";
import { createTracer } from "./tracing";

describe("LangSmith tracing", () => {
  it.each([
    [{}],
    [{ LANGSMITH_API_KEY: "key" }],
    [{ LANGSMITH_TRACING: "false", LANGSMITH_API_KEY: "key" }],
    [{ LANGSMITH_TRACING: "true" }],
  ])("is off with %o", (env: NodeJS.ProcessEnv) => {
    expect(createTracer(env)).toBeUndefined();
    // Nor can the LangChain libraries turn it on by themselves.
    expect(env.LANGSMITH_TRACING).toBe("false");
  });

  async function answerWith(fetchImplementation: typeof fetch, options = { flush: true }) {
    const env: NodeJS.ProcessEnv = {
      LANGSMITH_TRACING: "true",
      LANGSMITH_API_KEY: "key",
      LANGSMITH_ENDPOINT: "http://langsmith.test",
    };
    const tracer = createTracer(env, fetchImplementation);
    if (!tracer) throw new Error("Tracing should be on.");

    const graph = buildExpertGraph({
      createModel: () => new FakeChatModel(),
      search: async () => [],
      images: { generate: vi.fn<() => Promise<never>>() },
      videos: { generate: vi.fn<() => Promise<never>>() },
    });
    const events: unknown[] = [];
    for await (const event of await graph.stream(
      { question: "Hi", expertId: "cto" },
      {
        streamMode: "custom",
        callbacks: [tracer],
        metadata: { expert: "cto", conversation_id: "conversation-1" },
      },
    )) {
      events.push(event);
    }
    if (options.flush) {
      const client = tracer.client as { awaitPendingTraceBatches?: () => Promise<void> };
      await client.awaitPendingTraceBatches?.();
    }

    return events;
  }

  it("sends the run with its expert and conversation", async () => {
    const bodies: string[] = [];
    const fetchImplementation = vi.fn<typeof fetch>(async (_url, init) => {
      bodies.push(init?.body ? await new Response(init.body).text() : "");
      return Response.json({});
    });
    const events = await answerWith(fetchImplementation as unknown as typeof fetch);

    expect(events).toContainEqual({ type: "text", text: "Hello" });
    expect(fetchImplementation).toHaveBeenCalled();
    expect(bodies.join("\n")).toMatch(/conversation-1/);
    expect(bodies.join("\n")).toMatch(/"expert":"cto"/);
  }, 20_000);

  it("answers the same when LangSmith is down", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    // Not flushed: the client keeps retrying in the background, and the answer does not wait.
    const events = await answerWith(
      (async () => {
        throw new TypeError("fetch failed");
      }) as typeof fetch,
      { flush: false },
    );

    expect(events).toContainEqual({ type: "text", text: " there" });
    vi.restoreAllMocks();
  });
});
