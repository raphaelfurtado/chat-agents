import { Inject, Injectable } from "@nestjs/common";
import type { Readable } from "node:stream";
import { ConversationRepository } from "../domain/conversation.repository";
import { MediaFiles } from "../domain/media-files";

export type MediaContent = { stream: Readable; size: number; mimeType: string };

/** Opens an image or video, only for the person it was generated for. */
@Injectable()
export class GetMediaUseCase {
  constructor(
    @Inject(ConversationRepository) private readonly conversations: ConversationRepository,
    @Inject(MediaFiles) private readonly files: MediaFiles,
  ) {}

  async execute(userId: string, mediaId: string): Promise<MediaContent | null> {
    const media = await this.conversations.findMedia(userId, mediaId);
    const file = media && (await this.files.open(userId, media.id));

    return file ? { ...file, mimeType: media.mimeType } : null;
  }
}
