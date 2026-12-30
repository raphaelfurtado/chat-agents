import OpenAI from "openai";
import { ProviderNotConfiguredError } from "./ai-errors";
import { readAiSettings } from "./ai-settings";

export function createOpenAiClient(): OpenAI {
  const { apiKey, baseUrl } = readAiSettings().openai;

  if (!apiKey) {
    throw new ProviderNotConfiguredError("OpenAI");
  }

  return new OpenAI({ apiKey, ...(baseUrl ? { baseURL: baseUrl } : {}) });
}
