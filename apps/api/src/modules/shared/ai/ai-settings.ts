export type AiProvider = "Anthropic" | "OpenAI" | "Gemini";

/** Vectors of different models cannot be compared, so this one is not configurable. */
export const EMBEDDING_MODEL = "text-embedding-3-small";

type ProviderSettings = {
  apiKey: string | undefined;
  /** Only set to reach a fake provider, as the load test does. */
  baseUrl: string | undefined;
};

export type AiSettings = {
  chatModel: string;
  visionModel: string;
  imageModel: string;
  videoModel: string;
  transcriptionModel: string;
  anthropic: ProviderSettings;
  openai: ProviderSettings;
  gemini: ProviderSettings;
};

/** Read on every use, so the API starts without keys and tests can change them. */
export function readAiSettings(env: NodeJS.ProcessEnv = process.env): AiSettings {
  const value = (name: string) => env[name]?.trim() || undefined;

  return {
    chatModel: value("CHAT_MODEL") ?? "claude-haiku-5-5",
    visionModel: value("VISION_MODEL") ?? "claude-haiku-5-5",
    imageModel: value("IMAGE_MODEL") ?? "gpt-image-2",
    videoModel: value("VIDEO_MODEL") ?? "gemini-omni-1.2-flash",
    transcriptionModel: value("TRANSCRIPTION_MODEL") ?? "gemini-3.8-flash",
    anthropic: {
      apiKey: value("ANTHROPIC_API_KEY"),
      baseUrl: value("AI_ANTHROPIC_BASE_URL"),
    },
    openai: { apiKey: value("OPENAI_API_KEY"), baseUrl: value("AI_OPENAI_BASE_URL") },
    gemini: { apiKey: value("GEMINI_API_KEY"), baseUrl: value("AI_GEMINI_BASE_URL") },
  };
}
