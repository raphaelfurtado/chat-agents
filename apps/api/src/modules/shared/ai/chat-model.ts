import { ChatAnthropic } from "@langchain/anthropic";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { AIMessageChunk } from "@langchain/core/messages";
import { ChatOpenAI } from "@langchain/openai";
import { Injectable } from "@nestjs/common";
import { ProviderNotConfiguredError, ProviderRefusalError } from "./ai-errors";
import { type AiProvider, type AiSettings, readAiSettings } from "./ai-settings";

const MAX_OUTPUT_TOKENS = 16_000;

function providerOf(model: string): "Anthropic" | "OpenAI" {
  return model.startsWith("claude-") ? "Anthropic" : "OpenAI";
}

/**
 * Creates the LangChain chat model for a Claude or an OpenAI model id. Sampling and thinking
 * options are left to the model's defaults, since recent Claude models reject other values.
 */
export function createChatModel(
  model: string,
  settings: AiSettings = readAiSettings(),
): BaseChatModel {
  const provider = providerOf(model);
  const { apiKey, baseUrl } = provider === "Anthropic" ? settings.anthropic : settings.openai;

  if (!apiKey) {
    throw new ProviderNotConfiguredError(provider);
  }

  return provider === "Anthropic"
    ? new ChatAnthropic({
        model,
        apiKey,
        maxTokens: MAX_OUTPUT_TOKENS,
        maxRetries: 2,
        ...(baseUrl ? { anthropicApiUrl: baseUrl } : {}),
      })
    : new ChatOpenAI({
        model,
        apiKey,
        maxTokens: MAX_OUTPUT_TOKENS,
        maxRetries: 2,
        ...(baseUrl ? { configuration: { baseURL: baseUrl } } : {}),
      });
}

/** Throws when the provider declined to answer, which arrives as a successful response. */
export function assertNotRefused(message: AIMessageChunk, provider?: AiProvider): void {
  const metadata: Record<string, unknown> = {
    ...message.additional_kwargs,
    ...message.response_metadata,
  };

  if (
    metadata.stop_reason === "refusal" ||
    metadata.finish_reason === "content_filter" ||
    metadata.finish_reason === "refusal" ||
    message.additional_kwargs.refusal
  ) {
    throw new ProviderRefusalError(provider ?? providerOf(readAiSettings().chatModel));
  }
}

/** Gives the current chat models; replaced in tests by one that returns a fake model. */
@Injectable()
export class ChatModels {
  forChat(): BaseChatModel {
    return createChatModel(readAiSettings().chatModel);
  }

  forVision(): BaseChatModel {
    return createChatModel(readAiSettings().visionModel);
  }
}
