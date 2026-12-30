import { Injectable } from "@nestjs/common";
import { mkdir, open, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Readable } from "node:stream";
import { storageDir } from "../../shared/files/storage-dir";
import { MediaFiles } from "../domain/media-files";

/** Stores generated media at `<storage>/<userId>/media/<mediaId>`. */
@Injectable()
export class DiskMediaFiles extends MediaFiles {
  async save(userId: string, mediaId: string, data: Uint8Array): Promise<void> {
    await mkdir(this.folderOf(userId), { recursive: true });
    await writeFile(join(this.folderOf(userId), mediaId), data);
  }

  async open(userId: string, mediaId: string): Promise<{ stream: Readable; size: number } | null> {
    try {
      const file = await open(join(this.folderOf(userId), mediaId));
      const { size } = await file.stat();
      return { stream: file.createReadStream(), size };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  private folderOf(userId: string): string {
    return join(storageDir(), userId, "media");
  }
}
