import type { Readable } from "node:stream";

export abstract class MediaFiles {
  abstract save(userId: string, mediaId: string, data: Uint8Array): Promise<void>;
  /** Returns `null` when the file is missing. */
  abstract open(
    userId: string,
    mediaId: string,
  ): Promise<{ stream: Readable; size: number } | null>;
}
