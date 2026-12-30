import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

const EMBEDDING_SIZE = 1536;
const PIXEL =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const TOOL_PROMPT = { prompt: "A round table seen from above", altText: "A round table" };

export interface AiSink {
  /** `METHOD /path` of every request received. */
  requests: string[];
  /** Files uploaded to the fake Gemini that were not deleted. */
  keptFiles: Set<string>;
  /** Forces the next image or video request to be refused for safety. */
  refuseMedia: boolean;
  /** Environment that points the API at this server, with fake keys. */
  env: Record<string, string>;
  close(): Promise<void>;
}

type Options = {
  port?: number;
  host?: string;
  /** Address the API uses to reach this server, when it runs in a container. */
  publicUrl?: string;
  /** Pause between the parts of an answer. */
  delayMillis?: number;
};

type Json = Record<string, unknown>;

/**
 * Stands in for Anthropic, OpenAI and Gemini in load tests and in tests of the provider adapters.
 * It speaks just enough of each protocol for the official clients to work: it cites the first
 * passage it receives, asks for media when the question starts with "Create an image" or "Create
 * a video", and embeds text by its words, so similar texts are close.
 */
export async function startAiSink(options: Options = {}): Promise<AiSink> {
  const { host = "127.0.0.1", delayMillis = 0 } = options;
  const requests: string[] = [];
  const keptFiles = new Set<string>();
  let files = 0;

  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://sink");
    requests.push(`${request.method} ${url.pathname}`);
    route(request, response, url).catch((error: unknown) => {
      if (!response.headersSent) json(response, 500, { error: { message: String(error) } });
      else response.end();
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(options.port ?? 0, host, resolve);
  });
  const address = server.address();
  const port = typeof address === "object" ? address?.port : options.port;
  const baseUrl = options.publicUrl ?? `http://127.0.0.1:${port}`;

  const sink: AiSink = {
    requests,
    keptFiles,
    refuseMedia: false,
    env: {
      ANTHROPIC_API_KEY: "fake-key",
      OPENAI_API_KEY: "fake-key",
      GEMINI_API_KEY: "fake-key",
      AI_ANTHROPIC_BASE_URL: `${baseUrl}/anthropic`,
      AI_OPENAI_BASE_URL: `${baseUrl}/openai`,
      AI_GEMINI_BASE_URL: `${baseUrl}/gemini`,
      LANGSMITH_TRACING: "false",
    },
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };

  const pause = () =>
    delayMillis > 0 ? new Promise((resolve) => setTimeout(resolve, delayMillis)) : undefined;

  async function route(request: IncomingMessage, response: ServerResponse, url: URL) {
    const raw = await readBody(request);
    const path = url.pathname;

    if (path === "/anthropic/v1/messages") return anthropic(response, JSON.parse(raw) as Json);
    if (path === "/openai/chat/completions") return openAiChat(response, JSON.parse(raw) as Json);
    if (path === "/openai/embeddings") return embeddings(response, JSON.parse(raw) as Json);
    if (path === "/openai/images/generations") return image(response);
    if (path.startsWith("/gemini/")) return gemini(request, response, url, raw);
    return json(response, 404, { error: { message: `No fake for ${path}` } });
  }

  async function anthropic(response: ServerResponse, body: Json) {
    const { parts, tool } = answerTo(body.messages as Json[]);
    const usage = { input_tokens: 10, output_tokens: 10 };
    const message = { id: "msg_1", type: "message", role: "assistant", model: body.model, usage };

    if (!body.stream) {
      return json(response, 200, {
        ...message,
        content: [{ type: "text", text: parts.join("") }],
        stop_reason: "end_turn",
        stop_sequence: null,
      });
    }

    response.writeHead(200, { "content-type": "text/event-stream" });
    const send = (type: string, data: Json) =>
      response.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);

    send("message_start", { message: { ...message, content: [], stop_reason: null } });
    send("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
    for (const text of parts) {
      send("content_block_delta", { index: 0, delta: { type: "text_delta", text } });
      await pause();
    }
    send("content_block_stop", { index: 0 });
    if (tool) {
      send("content_block_start", {
        index: 1,
        content_block: { type: "tool_use", id: "toolu_1", name: tool.name, input: {} },
      });
      send("content_block_delta", {
        index: 1,
        delta: { type: "input_json_delta", partial_json: JSON.stringify(tool.args) },
      });
      send("content_block_stop", { index: 1 });
    }
    send("message_delta", {
      delta: { stop_reason: tool ? "tool_use" : "end_turn", stop_sequence: null },
      usage,
    });
    send("message_stop", {});
    return response.end();
  }

  async function openAiChat(response: ServerResponse, body: Json) {
    const { parts } = answerTo(body.messages as Json[]);
    const base = { id: "chatcmpl_1", created: 0, model: body.model };

    if (!body.stream) {
      return json(response, 200, {
        ...base,
        object: "chat.completion",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: parts.join("") },
            finish_reason: "stop",
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
      });
    }

    response.writeHead(200, { "content-type": "text/event-stream" });
    const send = (delta: Json, finishReason: string | null = null) =>
      response.write(
        `data: ${JSON.stringify({ ...base, object: "chat.completion.chunk", choices: [{ index: 0, delta, finish_reason: finishReason }] })}\n\n`,
      );
    for (const content of parts) {
      send({ role: "assistant", content });
      await pause();
    }
    send({}, "stop");
    return response.end("data: [DONE]\n\n");
  }

  function embeddings(response: ServerResponse, body: Json) {
    const inputs = [body.input].flat() as string[];

    return json(response, 200, {
      object: "list",
      model: body.model,
      data: inputs.map((text, index) => {
        const vector = embed(text);
        return {
          object: "embedding",
          index,
          embedding:
            body.encoding_format === "base64"
              ? Buffer.from(vector.buffer).toString("base64")
              : [...vector],
        };
      }),
      usage: { prompt_tokens: 1, total_tokens: 1 },
    });
  }

  function image(response: ServerResponse) {
    return sink.refuseMedia
      ? json(response, 400, { error: { code: "moderation_blocked", message: "Blocked" } })
      : json(response, 200, { created: 0, data: [{ b64_json: PIXEL }] });
  }

  function gemini(request: IncomingMessage, response: ServerResponse, url: URL, raw: string) {
    const path = url.pathname.replace("/gemini", "");

    if (path.startsWith("/upload/")) {
      if (request.headers["x-goog-upload-command"] === "start") {
        files += 1;
        const location = `${baseUrl}/gemini/upload/v1beta/files?file=${files}`;
        return response.writeHead(200, { "x-goog-upload-url": location }).end("{}");
      }
      const name = `files/${url.searchParams.get("file")}`;
      keptFiles.add(name);
      response.setHeader("x-goog-upload-status", "final");
      return json(response, 200, { file: geminiFile(name, "PROCESSING") });
    }

    const name = /(files\/\w+)$/.exec(path)?.[1];
    if (name && request.method === "GET") return json(response, 200, geminiFile(name, "ACTIVE"));
    if (name && request.method === "DELETE") {
      keptFiles.delete(name);
      return json(response, 200, {});
    }
    if (path.endsWith("/interactions")) {
      const { response_format: format } = JSON.parse(raw) as Json;
      const content = format
        ? { type: "video", mime_type: "video/mp4", data: Buffer.from("mp4").toString("base64") }
        : { type: "text", text: "[00:00] Welcome.\n[01:05] The launch is in October." };

      return json(response, 200, {
        id: "interaction_1",
        object: "interaction",
        status: "completed",
        steps: format && sink.refuseMedia ? [] : [{ type: "model_output", content: [content] }],
      });
    }
    return json(response, 404, { error: { message: `No fake for ${path}` } });
  }

  function geminiFile(name: string, state: string): Json {
    return { name, state, uri: `${baseUrl}/gemini/v1beta/${name}`, mimeType: "video/mp4" };
  }

  return sink;
}

/** The answer depends only on the last message, so tests know what to expect. */
function answerTo(messages: Json[]): {
  parts: string[];
  tool?: { name: string; args: Json };
} {
  const content = messages.at(-1)?.content;
  const text = Array.isArray(content)
    ? (content as Json[]).map((part) => part.text ?? "").join("\n")
    : String(content);
  const question = /<question>\n([\s\S]*)\n<\/question>/.exec(text)?.[1] ?? text;
  const media = /^create an? (image|video)/i.exec(question)?.[1]?.toLowerCase();

  if (media) {
    return {
      parts: [`Creating the ${media}.`],
      tool: { name: `generate_${media}`, args: { ...TOOL_PROMPT, seconds: 6 } },
    };
  }

  const passage = /<passage number="1"[^>]*>\n([\s\S]*?)\n<\/passage>/.exec(text)?.[1];
  return {
    parts: passage
      ? ["According to your source: ", passage.slice(0, 200), " [1]."]
      : ["I don't have ", "that data ", "in your sources."],
  };
}

function embed(text: string): Float32Array {
  const vector = new Float32Array(EMBEDDING_SIZE);
  // Never all zeros, which has no direction to compare.
  vector[0] = 0.01;

  for (const word of text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    let hash = 7;
    for (const character of word) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) >>> 0;
    const position = hash % EMBEDDING_SIZE;
    vector[position] = (vector[position] ?? 0) + 1;
  }
  return vector;
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

function json(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
}
