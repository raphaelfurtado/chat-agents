import { AIMessageChunk, type BaseMessage } from "@langchain/core/messages";
import { and, eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createExpertApp, type ExpertApp } from "../../../test/support/expert-app";
import { toolCallChunk } from "../../../test/support/fake-chat-model";
import { EXPERTS } from "../experts/domain/experts";
import { ProviderNotConfiguredError, ProviderRefusalError } from "../shared/ai/ai-errors";
import { messages } from "./infrastructure/chat.schema";

type Person = Awaited<ReturnType<ExpertApp["signIn"]>>;
type Body = {
  id: string;
  sourceIds: string[];
  messages: {
    role: string;
    text: string;
    status?: string;
    expertId?: string;
    failure?: string | null;
    citations?: { number: number; sourceId: string; removed: boolean }[];
    media?: { id: string; kind: string; altText: string }[];
  }[];
};

const textOf = (prompt: BaseMessage[]) => prompt.map((message) => message.text);

describe("chat", () => {
  let api: ExpertApp;
  let ada: Person;
  let grace: Person;

  beforeAll(async () => {
    api = await createExpertApp();
    ada = await api.signIn("ada@example.com");
    grace = await api.signIn("grace@example.com");
  });

  afterAll(() => api.close());

  beforeEach(() => {
    api.model.prompts.length = 0;
    api.model.replyWith("Focus", " on cash.");
    api.generateImage.mockClear();
    api.generateVideo.mockClear();
  });

  /** Sends a question and waits for the answer. */
  async function ask(
    person: Person,
    text: string,
    options: { id?: string; expertId?: string; sourceIds?: string[] } = {},
  ): Promise<Body> {
    const { id, expertId = "cfo", sourceIds = [] } = options;
    const response = await person.post(id ? `/chats/${id}/messages` : "/chats", {
      expertId,
      text,
      sourceIds,
    });
    expect(response.status).toBe(201);
    await (await person.follow(response.body.id)).all();

    return (await person.get(`/chats/${response.body.id}`)).body;
  }

  it("lists the nine experts in order, without their instructions", async () => {
    const response = await ada.get("/experts");

    expect(response.status).toBe(200);
    expect(response.body.map(({ name }: { name: string }) => name)).toEqual([
      "CEO",
      "CTO",
      "CMO",
      "CFO",
      "COO",
      "CPO",
      "Sales Director",
      "Customer Success Director",
      "Customer Hero Director",
    ]);
    for (const expert of response.body) {
      expect(expert.suggestions).toHaveLength(4);
      expect(Object.keys(expert).toSorted()).toEqual([
        "color",
        "description",
        "id",
        "name",
        "suggestions",
      ]);
    }
  });

  it("requires a session on every endpoint", async () => {
    const id = crypto.randomUUID();
    const paths: [("get" | "post" | "delete")?, string?][] = [
      ["get", "/experts"],
      ["post", "/chats"],
      ["get", `/chats/${id}`],
      ["post", `/chats/${id}/messages`],
      ["get", `/chats/${id}/stream`],
      ["post", `/chats/${id}/stop`],
      ["post", `/chats/${id}/retry`],
      ["get", `/media/${id}`],
      ["get", "/sources"],
      ["post", "/sources/files"],
      ["post", "/sources/urls"],
      ["post", `/sources/${id}/retry`],
      ["delete", `/sources/${id}`],
    ];

    for (const [method = "get", path] of paths) {
      const response = await request(api.server)[method](`/api/v1${path}`);
      expect([path, response.status]).toEqual([path, 401]);
    }
  });

  it("hides the conversations of other people", async () => {
    const { id } = await ask(ada, "How is our cash?");

    for (const response of [
      await grace.get(`/chats/${id}`),
      await grace.get(`/chats/${id}/stream`),
      await grace.post(`/chats/${id}/messages`, { expertId: "ceo", text: "Hi" }),
      await grace.post(`/chats/${id}/messages`, {
        expertId: "ceo",
        text: "Hi",
        sourceIds: [crypto.randomUUID()],
      }),
      await grace.post(`/chats/${id}/stop`),
      await grace.post(`/chats/${id}/retry`),
      await ada.get(`/chats/${crypto.randomUUID()}`),
      await ada.get("/chats/not-an-id"),
    ]) {
      expect(response.status).toBe(404);
    }
  });

  it("refuses empty and oversized messages, unknown experts and too many sources", async () => {
    const valid = { expertId: "ceo", text: "Hi" };

    for (const body of [
      { ...valid, text: "  " },
      { ...valid, text: "a".repeat(10_001) },
      { ...valid, expertId: "cleaner" },
      { ...valid, sourceIds: Array.from({ length: 6 }, () => crypto.randomUUID()) },
    ]) {
      expect((await ada.post("/chats", body)).status).toBe(400);
    }
    expect((await ada.post("/chats", { ...valid, text: "a".repeat(10_000) })).status).toBe(201);
  });

  it("streams the answer in parts, before it is finished", async () => {
    const resume = api.model.pauseAfter("First part", ", second part");
    const { body } = await ada.post("/chats", { expertId: "cfo", text: "How is our cash?" });
    const stream = await ada.follow(body.id);

    const first = await stream.next();
    const text =
      first?.type === "snapshot" && (first.data.answer as { text: string }).text
        ? (first.data.answer as { text: string }).text
        : (await stream.next())?.data.text;
    expect(text).toBe("First part");
    expect((await ada.get(`/chats/${body.id}`)).body.messages[1].status).toBe("streaming");

    resume();
    const rest = await stream.all();
    expect(rest.map(({ type }) => type)).toEqual(["delta", "done"]);
    expect(rest[1]?.data.answer).toMatchObject({
      status: "completed",
      text: "First part, second part",
      expertId: "cfo",
    });
  });

  it("keeps answering when the page is closed, and resumes for who opens it again", async () => {
    const resume = api.model.pauseAfter("First part", ", second part");
    const { body } = await ada.post("/chats", { expertId: "cfo", text: "How is our cash?" });
    const closed = await ada.follow(body.id);
    await closed.next();
    closed.close();

    const reopened = await ada.follow(body.id);
    await vi.waitFor(() => expect(api.model.prompts).toHaveLength(1));
    const snapshot = await reopened.next();
    expect(snapshot?.type).toBe("snapshot");
    resume();
    const done = (await reopened.all()).at(-1);

    expect(done?.data.answer).toMatchObject({ text: "First part, second part" });
    expect(api.model.prompts).toHaveLength(1);
    // Following a finished answer ends right away.
    expect((await (await ada.follow(body.id)).all()).map(({ type }) => type)).toEqual(["done"]);
  });

  it("sends the history to the model, also to another expert", async () => {
    const { id } = await ask(ada, "How is our cash?");
    api.model.replyWith("Ship less.");
    const conversation = await ask(ada, "And engineering?", { id, expertId: "cto" });
    const [first, second] = api.model.prompts.map(textOf);

    expect(first?.[0]).toContain("You are the company's CFO");
    expect(second?.[0]).toContain("You are the company's CTO");
    expect(second?.[0]).not.toContain("You are the company's CFO");
    expect(second?.slice(1, 3)).toEqual([
      "How is our cash?",
      "(Answer given by the CFO)\nFocus on cash.",
    ]);
    expect(second?.[3]).toContain("<question>\nAnd engineering?\n</question>");
    expect(conversation.messages.map(({ expertId, text }) => [expertId, text])).toEqual([
      [undefined, "How is our cash?"],
      ["cfo", "Focus on cash."],
      [undefined, "And engineering?"],
      ["cto", "Ship less."],
    ]);
  });

  it("leaves the oldest messages out of a conversation that is too long", async () => {
    let id: string | undefined;
    for (let turn = 0; turn < 7; turn += 1) {
      api.model.replyWith(`answer ${turn} ${"b".repeat(50_000)}`);
      ({ id } = await ask(ada, `question ${turn}`, id ? { id } : {}));
    }
    const prompt = textOf(api.model.prompts.at(-1) ?? []);

    expect(Buffer.byteLength(prompt.join("")) / 3).toBeLessThan(100_000);
    expect(prompt.join("\n")).not.toContain("question 0");
    expect(prompt.join("\n")).toContain("question 5");
    expect(prompt.at(-1)).toContain("question 6");
    // It still opens with the person, right after the instructions.
    expect(prompt[1]).toMatch(/^question/);
  });

  it("stops an answer, keeps its text and accepts another question", async () => {
    api.model.pauseAfter("Partial", " never sent");
    const { body } = await ada.post("/chats", { expertId: "cfo", text: "How is our cash?" });
    await vi.waitFor(async () => {
      const snapshot = await (await ada.follow(body.id)).next();
      expect(snapshot?.data.answer).toMatchObject({ text: "Partial" });
    });

    const busy = await ada.post(`/chats/${body.id}/messages`, { expertId: "cfo", text: "Hey" });
    expect(busy.status).toBe(409);
    expect(busy.body.code).toBe("busy");

    const stopped = await ada.post(`/chats/${body.id}/stop`);
    expect(stopped.status).toBe(200);
    expect(stopped.body.messages[1]).toMatchObject({ status: "interrupted", text: "Partial" });

    api.model.replyWith("Sure.");
    const conversation = await ask(ada, "Go on", { id: body.id });
    expect(conversation.messages).toHaveLength(4);
    expect(conversation.messages[3]?.text).toBe("Sure.");
  });

  it("accepts only one of two simultaneous questions", async () => {
    const { id } = await ask(ada, "How is our cash?");
    const resume = api.model.pauseAfter("One", " answer");
    const send = () => ada.post(`/chats/${id}/messages`, { expertId: "cfo", text: "Again?" });
    const statuses = (await Promise.all([send(), send()])).map(({ status }) => status);
    resume();
    await (await ada.follow(id)).all();

    expect(statuses.toSorted()).toEqual([201, 409]);
    expect((await ada.get(`/chats/${id}`)).body.messages).toHaveLength(4);
  });

  it("keeps the question when the provider fails and tries again without repeating it", async () => {
    api.model.failWith(new Error("overloaded"));
    const failed = await ask(ada, "How is our cash?");
    expect(failed.messages[1]).toMatchObject({ status: "failed", failure: "provider_failed" });

    api.model.replyWith("Healthy.");
    const retried = await ada.post(`/chats/${failed.id}/retry`);
    expect(retried.status).toBe(200);
    await (await ada.follow(failed.id)).all();
    const { messages: stored } = (await ada.get(`/chats/${failed.id}`)).body as Body;

    expect(stored).toHaveLength(2);
    expect(stored[0]?.text).toBe("How is our cash?");
    expect(stored[1]).toMatchObject({ status: "completed", text: "Healthy.", failure: null });
    expect((await ada.post(`/chats/${failed.id}/retry`)).status).toBe(409);
  });

  it.each([
    ["Claude", { stop_reason: "refusal" }],
    ["OpenAI", { finish_reason: "content_filter" }],
  ])("tells when %s declines the request, without its partial text", async (_name, metadata) => {
    api.model.replyWith(
      "I was about to",
      new AIMessageChunk({ content: "", response_metadata: metadata }),
    );
    const { messages: stored } = await ask(ada, "Something forbidden");

    expect(stored[1]).toMatchObject({ status: "refused", failure: "refused", text: "" });
  });

  it("generates one image, shown only to its owner", async () => {
    api.model.replyWith(
      "Here is a logo.",
      toolCallChunk("generate_image", { prompt: "A round table", altText: "Uma mesa redonda" }),
    );
    const { messages: stored } = await ask(ada, "Create an image of our logo", { expertId: "cmo" });
    const [image] = stored[1]?.media ?? [];

    expect(api.generateImage).toHaveBeenCalledOnce();
    expect(api.generateImage.mock.calls[0]?.[0]).toBe("A round table");
    expect(stored[1]?.media).toEqual([
      { id: expect.any(String), kind: "image", mimeType: "image/png", altText: "Uma mesa redonda" },
    ]);

    const download = await ada.get(`/media/${image?.id}`);
    expect(download.status).toBe(200);
    expect(download.headers["content-type"]).toBe("image/png");
    expect(download.body.toString()).toBe("fake png");
    expect((await grace.get(`/media/${image?.id}`)).status).toBe(404);
  });

  it("generates a video within the length the model supports", async () => {
    api.model.replyWith(
      toolCallChunk("generate_video", { prompt: "A launch", altText: "A rocket", seconds: 60 }),
    );
    const { messages: stored } = await ask(ada, "Create a video for our launch");

    expect(api.generateVideo.mock.calls[0]?.slice(0, 2)).toEqual(["A launch", 15]);
    expect(stored[1]).toMatchObject({ status: "completed", media: [{ kind: "video" }] });
  });

  it.each([
    [new Error("boom"), "media_failed"],
    [new ProviderRefusalError("OpenAI"), "media_refused"],
    [new ProviderNotConfiguredError("OpenAI"), "media_not_configured"],
  ])("keeps the text when the image fails with %s", async (error, failure) => {
    api.generateImage.mockRejectedValueOnce(error);
    api.model.replyWith(
      "Here is a logo.",
      toolCallChunk("generate_image", { prompt: "A round table", altText: "A round table" }),
    );
    const conversation = await ask(ada, "Create an image of our logo");

    expect(conversation.messages[1]).toMatchObject({
      status: "completed",
      failure,
      text: "Here is a logo.",
      media: [],
    });
    api.model.replyWith("Sure.");
    expect((await ask(ada, "Go on", { id: conversation.id })).messages).toHaveLength(4);
  });

  it("does not generate media when the model does not ask for it", async () => {
    await ask(ada, "What makes a good logo?");

    expect(api.generateImage).not.toHaveBeenCalled();
    expect(api.generateVideo).not.toHaveBeenCalled();
  });

  it("keeps conversations across a restart, with the unfinished answer interrupted", async () => {
    const finished = await ask(ada, "How is our cash?");
    const unfinished = await ask(ada, "And our margin?");
    await api.database.db
      .update(messages)
      .set({ status: "streaming" })
      .where(and(eq(messages.conversationId, unfinished.id), eq(messages.role, "expert")));

    const restarted = await createExpertApp({ database: api.database, storage: api.storage });
    try {
      const get = async (id: string) =>
        (await request(restarted.server).get(`/api/v1/chats/${id}`).set("Cookie", ada.cookie)).body;

      expect(await get(finished.id)).toEqual(finished);
      expect((await get(unfinished.id)).messages[1].status).toBe("interrupted");
    } finally {
      await restarted.stop();
    }
  });

  it("never exposes the instructions of the experts", async () => {
    const { id } = await ask(ada, "Who are you?");
    const exposed = JSON.stringify([
      (await ada.get("/experts")).body,
      (await ada.get(`/chats/${id}`)).body,
    ]);

    for (const { instructions } of EXPERTS) {
      expect(exposed).not.toContain(instructions.slice(0, 40));
    }
  });
});

describe("chat without provider keys", () => {
  it(
    "starts the API and explains that the provider is not configured",
    { timeout: 30_000 },
    async () => {
      const api = await createExpertApp({ realModels: true });

      try {
        const ada = await api.signIn("ada@example.com");
        expect((await ada.get("/auth/session")).status).toBe(200);

        const { body } = await ada.post("/chats", { expertId: "ceo", text: "Hi" });
        const events = await (await ada.follow(body.id)).all();
        expect(events.at(-1)?.data.answer).toMatchObject({
          status: "failed",
          failure: "provider_not_configured",
        });
      } finally {
        await api.close();
      }
    },
  );
});
