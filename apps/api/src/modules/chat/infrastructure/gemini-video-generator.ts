import { Injectable } from "@nestjs/common";
import { ProviderRefusalError } from "../../shared/ai/ai-errors";
import { readAiSettings } from "../../shared/ai/ai-settings";
import { createGeminiClient } from "../../shared/ai/gemini-client";
import { type GeneratedMedia, VideoGenerator } from "../domain/media-generators";

@Injectable()
export class GeminiVideoGenerator extends VideoGenerator {
  async generate(prompt: string, seconds: number, signal: AbortSignal): Promise<GeneratedMedia> {
    const gemini = createGeminiClient();
    const interaction = await gemini.interactions.create(
      {
        model: readAiSettings().videoModel,
        store: false,
        input: prompt,
        response_format: { type: "video", aspect_ratio: "16:9", duration: `${seconds}s` },
      },
      { signal },
    );
    const video = interaction.output_video;

    if (!video?.data) {
      // Blocked content comes as a response without the video, not as an HTTP error.
      throw interaction.status === "completed" || interaction.status === "incomplete"
        ? new ProviderRefusalError("Gemini")
        : new Error("Gemini did not return a video.");
    }

    return { data: Buffer.from(video.data, "base64"), mimeType: video.mime_type ?? "video/mp4" };
  }
}
