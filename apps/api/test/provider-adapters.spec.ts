import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HumanMessage } from "@langchain/core/messages";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { type AiSink, startAiSink } from "../scripts/ai-sink";
import { GeminiVideoGenerator } from "../src/modules/chat/infrastructure/gemini-video-generator";
import { OpenAiImageGenerator } from "../src/modules/chat/infrastructure/openai-image-generator";
import {
  ProviderNotConfiguredError,
  ProviderRefusalError,
} from "../src/modules/shared/ai/ai-errors";
import { ChatModels, createChatModel } from "../src/modules/shared/ai/chat-model";
import { ChatModelImageReader } from "../src/modules/sources/infrastructure/chat-model-image-reader";
import {
  GeminiMediaTranscriber,
  parseTranscript,
} from "../src/modules/sources/infrastructure/gemini-media-transcriber";
import { samplePng } from "./support/sample-files";

const { signal } = new AbortController();

/** Runs the official clients against a local server that imitates each provider. */
describe("provider adapters", () => {
  let sink: AiSink;
  let folder: string;

  beforeAll(async () => {
    sink = await startAiSink();
    folder = mkdtempSync(join(tmpdir(), "adapters-"));
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await sink.close();
    rmSync(folder, { recursive: true, force: true });
  });

  beforeEach(() => {
    sink.requests.length = 0;
    sink.refuseMedia = false;
    for (const [name, value] of Object.entries(sink.env)) vi.stubEnv(name, value);
  });

  it.each([
    [undefined, "/anthropic/v1/messages"],
    ["gpt-4o-mini", "/openai/chat/completions"],
  ])("answers with CHAT_MODEL=%s", async (model, path) => {
    vi.stubEnv("CHAT_MODEL", model ?? "");
    const parts: string[] = [];

    for await (const chunk of await new ChatModels()
      .forChat()
      .stream([new HumanMessage("How much?")])) {
      if (chunk.text) parts.push(chunk.text);
    }

    expect(parts).toEqual(["I don't have ", "that data ", "in your sources."]);
    expect(sink.requests).toEqual([`POST ${path}`]);
  });

  it.each([
    ["claude-haiku-5-5", "Anthropic"],
    ["gpt-4o-mini", "OpenAI"],
  ])("names the provider when %s has no key", (model, provider) => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");

    expect(() => createChatModel(model)).toThrow(`${provider} is not configured.`);
  });

  it.each([undefined, "gpt-4o-mini"])("reads an image with VISION_MODEL=%s", async (model) => {
    vi.stubEnv("VISION_MODEL", model ?? "");
    const path = join(folder, "board.png");
    writeFileSync(path, samplePng);

    expect(await new ChatModelImageReader(new ChatModels()).describe(path, signal)).toContain(
      "I don't have",
    );
  });

  it.each(["audio", "video"] as const)(
    "transcribes %s and deletes it from Gemini",
    async (kind) => {
      const path = join(folder, "media.mp4");
      writeFileSync(path, "media");
      const parts = await new GeminiMediaTranscriber().transcribe(path, kind, signal);

      expect(parts).toEqual([
        { text: "Welcome.", startSeconds: 0 },
        { text: "The launch is in October.", startSeconds: 65 },
      ]);
      expect(sink.requests.some((request) => request.endsWith("/interactions"))).toBe(true);
      expect(sink.keptFiles.size).toBe(0);
    },
  );

  it("deletes the file from Gemini when the transcription is canceled", async () => {
    const path = join(folder, "media.mp4");
    writeFileSync(path, "media");
    const controller = new AbortController();
    const transcription = new GeminiMediaTranscriber().transcribe(path, "video", controller.signal);
    await vi.waitFor(() => expect(sink.keptFiles.size).toBe(1));
    controller.abort();

    await expect(transcription).rejects.toThrow(/abort/i);
    expect(sink.keptFiles.size).toBe(0);
  });

  it("reads transcripts with hours and with text before the first mark", () => {
    expect(parseTranscript("Intro\n[59:59] a\nb\n[1:00:05] c")).toEqual([
      { text: "Intro", startSeconds: null },
      { text: "a\nb", startSeconds: 3599 },
      { text: "c", startSeconds: 3605 },
    ]);
    expect(parseTranscript("  ")).toEqual([]);
  });

  it("generates images and videos", async () => {
    const image = await new OpenAiImageGenerator().generate("A table", signal);
    expect(image.mimeType).toBe("image/png");
    expect(image.data.subarray(1, 4).toString()).toBe("PNG");

    const video = await new GeminiVideoGenerator().generate("A table", 6, signal);
    expect([video.mimeType, video.data.toString()]).toEqual(["video/mp4", "mp4"]);
  });

  it("recognizes a refusal to generate media", async () => {
    sink.refuseMedia = true;

    await expect(new OpenAiImageGenerator().generate("No", signal)).rejects.toThrow(
      ProviderRefusalError,
    );
    await expect(new GeminiVideoGenerator().generate("No", 6, signal)).rejects.toThrow(
      ProviderRefusalError,
    );
  });

  it("needs a key to generate media", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");

    await expect(new OpenAiImageGenerator().generate("A", signal)).rejects.toThrow(
      ProviderNotConfiguredError,
    );
    await expect(new GeminiVideoGenerator().generate("A", 6, signal)).rejects.toThrow(
      ProviderNotConfiguredError,
    );
  });
});
