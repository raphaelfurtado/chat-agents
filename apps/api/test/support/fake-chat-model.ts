import type { CallbackManagerForLLMRun } from "@langchain/core/callbacks/manager";
import { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { AIMessageChunk, type BaseMessage } from "@langchain/core/messages";
import { ChatGenerationChunk, type ChatResult } from "@langchain/core/outputs";

type Script = (
  messages: BaseMessage[],
  signal: AbortSignal | undefined,
) => AsyncIterable<string | AIMessageChunk>;

/** A chat model that follows a script and records the prompts it received. */
export class FakeChatModel extends BaseChatModel {
  readonly prompts: BaseMessage[][] = [];
  script: Script = async function* () {
    yield "Hello";
    yield " there";
  };

  constructor() {
    super({});
  }

  _llmType(): string {
    return "fake";
  }

  /** Answers with these chunks from now on. */
  replyWith(...chunks: (string | AIMessageChunk)[]): void {
    this.script = async function* () {
      yield* chunks;
    };
  }

  failWith(error: Error): void {
    // oxlint-disable-next-line require-yield
    this.script = async function* () {
      throw error;
    };
  }

  /** Sends the first text and then waits, until the returned function is called or it is aborted. */
  pauseAfter(first: string, rest: string): () => void {
    let resume = () => {};
    const resumed = new Promise<void>((resolve) => {
      resume = resolve;
    });
    this.script = async function* (_messages, signal) {
      yield first;
      await Promise.race([
        resumed,
        new Promise((_, reject) => {
          signal?.addEventListener("abort", () => reject(new Error("Aborted")));
        }),
      ]);
      yield rest;
    };
    return resume;
  }

  override bindTools(): this {
    return this;
  }

  async _generate(
    messages: BaseMessage[],
    options: this["ParsedCallOptions"],
  ): Promise<ChatResult> {
    let message = new AIMessageChunk("");
    for await (const chunk of this._streamResponseChunks(messages, options)) {
      message = message.concat(chunk.message as AIMessageChunk);
    }
    return { generations: [{ text: message.text, message }] };
  }

  override async *_streamResponseChunks(
    messages: BaseMessage[],
    options: this["ParsedCallOptions"],
    _runManager?: CallbackManagerForLLMRun,
  ): AsyncGenerator<ChatGenerationChunk> {
    this.prompts.push(messages);

    for await (const chunk of this.script(messages, options.signal)) {
      const message = typeof chunk === "string" ? new AIMessageChunk(chunk) : chunk;
      yield new ChatGenerationChunk({ message, text: message.text });
    }
  }
}

export function toolCallChunk(name: string, args: Record<string, unknown>): AIMessageChunk {
  return new AIMessageChunk({
    content: "",
    tool_call_chunks: [
      { type: "tool_call_chunk", name, args: JSON.stringify(args), id: "call_1", index: 0 },
    ],
  });
}
