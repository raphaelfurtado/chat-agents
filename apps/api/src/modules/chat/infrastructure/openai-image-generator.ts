import { Injectable } from "@nestjs/common";
import { APIError } from "openai";
import { ProviderRefusalError } from "../../shared/ai/ai-errors";
import { readAiSettings } from "../../shared/ai/ai-settings";
import { createOpenAiClient } from "../../shared/ai/openai-client";
import { type GeneratedMedia, ImageGenerator } from "../domain/media-generators";

const REFUSAL_CODES = ["moderation_blocked", "content_policy_violation"];

@Injectable()
export class OpenAiImageGenerator extends ImageGenerator {
  async generate(prompt: string, signal: AbortSignal): Promise<GeneratedMedia> {
    const client = createOpenAiClient();

    try {
      const { data } = await client.images.generate(
        { model: readAiSettings().imageModel, prompt, n: 1, output_format: "png" },
        { signal },
      );
      const image = data?.[0]?.b64_json;
      if (!image) throw new Error("OpenAI did not return an image.");

      return { data: Buffer.from(image, "base64"), mimeType: "image/png" };
    } catch (error) {
      if (error instanceof APIError && REFUSAL_CODES.includes(error.code ?? "")) {
        throw new ProviderRefusalError("OpenAI");
      }
      throw error;
    }
  }
}
