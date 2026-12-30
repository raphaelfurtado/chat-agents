import { GoogleGenAI } from "@google/genai";
import { ProviderNotConfiguredError } from "./ai-errors";
import { readAiSettings } from "./ai-settings";

export function createGeminiClient(): GoogleGenAI {
  const { apiKey, baseUrl } = readAiSettings().gemini;

  if (!apiKey) {
    throw new ProviderNotConfiguredError("Gemini");
  }

  return new GoogleGenAI({ apiKey, ...(baseUrl ? { httpOptions: { baseUrl } } : {}) });
}
