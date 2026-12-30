export type GeneratedMedia = { data: Uint8Array; mimeType: string };

export abstract class ImageGenerator {
  abstract generate(prompt: string, signal: AbortSignal): Promise<GeneratedMedia>;
}

export const VIDEO_SECONDS = { min: 3, max: 15, default: 6 };

export abstract class VideoGenerator {
  abstract generate(prompt: string, seconds: number, signal: AbortSignal): Promise<GeneratedMedia>;
}
