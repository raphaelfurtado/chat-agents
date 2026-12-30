import "reflect-metadata";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { INestApplication } from "@nestjs/common";
import { Test, type TestingModuleBuilder } from "@nestjs/testing";
import request from "supertest";
import { vi } from "vitest";
import { AppModule } from "../../src/app.module";
import { configureApp } from "../../src/app.setup";
import { issueSessionToken } from "../../src/modules/auth/domain/session-token";
import { users } from "../../src/modules/auth/infrastructure/auth.schema";
import { sessions } from "../../src/modules/auth/infrastructure/session.schema";
import {
  type GeneratedMedia,
  ImageGenerator,
  VideoGenerator,
} from "../../src/modules/chat/domain/media-generators";
import { ChatModels } from "../../src/modules/shared/ai/chat-model";
import { DatabaseService } from "../../src/modules/shared/database/database.service";
import { ChunkStore } from "../../src/modules/sources/domain/chunk-store";
import {
  ImageReader,
  MediaTranscriber,
  type TranscriptPart,
} from "../../src/modules/sources/domain/media-readers";
import { FakeChatModel } from "./fake-chat-model";
import { MemoryChunkStore } from "./memory-chunk-store";
import { createTestDatabase, type TestDatabase } from "./test-database";

const PROVIDER_KEYS = ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY"];

export type ExpertApp = Awaited<ReturnType<typeof createExpertApp>>;

type Options = {
  /** Reuses the data of another app, as when the API restarts. */
  database?: TestDatabase;
  storage?: string;
  override?: (builder: TestingModuleBuilder) => TestingModuleBuilder;
  /** Keeps the real `ChatModels`, to test how it reacts to the environment. */
  realModels?: boolean;
  configure?: (app: INestApplication) => void;
};

/** The whole API with fake AI providers, vectors in memory and files in a temporary folder. */
export async function createExpertApp(options: Options = {}) {
  const storage = options.storage ?? mkdtempSync(join(tmpdir(), "chat-agents-"));
  vi.stubEnv("STORAGE_DIR", storage);
  for (const key of PROVIDER_KEYS) vi.stubEnv(key, "");

  const database = options.database ?? (await createTestDatabase());
  const model = new FakeChatModel();
  const chunks = new MemoryChunkStore();
  const describeImage = vi.fn<() => Promise<string>>(async () => "A whiteboard with the text Q3");
  const transcribe = vi.fn<() => Promise<TranscriptPart[]>>(async () => [
    { text: "Welcome to the meeting", startSeconds: 0 },
    { text: "The launch is in October", startSeconds: 65 },
  ]);
  const generateImage = vi.fn<(prompt: string) => Promise<GeneratedMedia>>(async () => ({
    data: Buffer.from("fake png"),
    mimeType: "image/png",
  }));
  const generateVideo = vi.fn<(prompt: string, seconds: number) => Promise<GeneratedMedia>>(
    async () => ({ data: Buffer.from("fake mp4"), mimeType: "video/mp4" }),
  );

  let builder = Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(DatabaseService)
    .useValue({ db: database.db })
    .overrideProvider(ChunkStore)
    .useValue(chunks)
    .overrideProvider(ImageReader)
    .useValue({ describe: describeImage })
    .overrideProvider(MediaTranscriber)
    .useValue({ transcribe })
    .overrideProvider(ImageGenerator)
    .useValue({ generate: generateImage })
    .overrideProvider(VideoGenerator)
    .useValue({ generate: generateVideo });
  if (!options.realModels) {
    builder = builder
      .overrideProvider(ChatModels)
      .useValue({ forChat: () => model, forVision: () => model });
  }
  builder = options.override?.(builder) ?? builder;

  const app = configureApp((await builder.compile()).createNestApplication());
  options.configure?.(app);
  // A real port: the streams stay open while other requests are made.
  await app.listen(0, "127.0.0.1");
  const server = app.getHttpServer() as Server;
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${typeof address === "object" ? address?.port : ""}/api/v1`;

  /** Creates a confirmed person who is signed in. */
  async function signIn(email: string) {
    const [user] = await database.db
      .insert(users)
      .values({
        firstName: "Ada",
        lastName: "Lovelace",
        email,
        passwordHash: "unused",
        confirmedAt: new Date(),
      })
      .returning({ id: users.id });
    if (!user) throw new Error("The person was not created.");

    const { token, tokenHash, expiresAt } = issueSessionToken(new Date());
    await database.db.insert(sessions).values({ userId: user.id, tokenHash, expiresAt });
    const cookie = `session=${token}`;

    return {
      userId: user.id,
      cookie,
      get: (path: string) => request(server).get(`/api/v1${path}`).set("Cookie", cookie),
      post: (path: string, body?: object) =>
        request(server).post(`/api/v1${path}`).set("Cookie", cookie).send(body),
      delete: (path: string) => request(server).delete(`/api/v1${path}`).set("Cookie", cookie),
      upload: (name: string, content: Buffer | string) =>
        request(server)
          .post("/api/v1/sources/files")
          .set("Cookie", cookie)
          .attach("file", Buffer.from(content), name),
      /** Opens the event stream of a conversation. */
      follow: (conversationId: string) => followStream(baseUrl, conversationId, cookie),
    };
  }

  return {
    app,
    server,
    database,
    storage,
    model,
    chunks,
    describeImage,
    transcribe,
    generateImage,
    generateVideo,
    signIn,
    /** Closes the API but keeps its data, as in a restart. */
    stop: () => app.close(),
    async close() {
      await app.close();
      await database.close();
      if (existsSync(storage)) rmSync(storage, { recursive: true, force: true });
      vi.unstubAllEnvs();
    },
  };
}

export type StreamEvent = { type: string; data: Record<string, unknown> };

/** Reads server-sent events one by one. */
export async function followStream(baseUrl: string, conversationId: string, cookie: string) {
  const controller = new AbortController();
  const response = await fetch(`${baseUrl}/chats/${conversationId}/stream`, {
    headers: { cookie },
    signal: controller.signal,
  });
  const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";

  async function next(): Promise<StreamEvent | null> {
    for (;;) {
      const end = buffer.indexOf("\n\n");

      if (end >= 0) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        const field = (name: string) =>
          block
            .split("\n")
            .find((line) => line.startsWith(`${name}:`))
            ?.slice(name.length + 1)
            .trim();
        const data = field("data");
        if (data) return { type: field("event") ?? "message", data: JSON.parse(data) };
        continue;
      }

      const chunk = await reader?.read();
      if (!chunk || chunk.done) return null;
      buffer += chunk.value;
    }
  }

  return {
    status: response.status,
    next,
    /** Every event until the stream ends. */
    async all(): Promise<StreamEvent[]> {
      const events: StreamEvent[] = [];
      for (let event = await next(); event; event = await next()) events.push(event);
      return events;
    },
    close: () => controller.abort(),
  };
}

export async function waitFor<T>(
  read: () => Promise<T | undefined | false>,
  timeoutMillis = 10_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMillis;

  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error("Timed out waiting for the condition.");
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}
