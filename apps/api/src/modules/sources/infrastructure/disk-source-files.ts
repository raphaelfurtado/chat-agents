import { Injectable } from "@nestjs/common";
import { copyFile, mkdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { storageDir } from "../../shared/files/storage-dir";
import { SourceFiles } from "../domain/source-files";

/** Stores sources at `<storage>/<userId>/sources/<sourceId>/source.<ext>`. */
@Injectable()
export class DiskSourceFiles extends SourceFiles {
  async keep(
    userId: string,
    sourceId: string,
    temporaryPath: string,
    extension: string,
  ): Promise<void> {
    const folder = this.folderOf(userId, sourceId);
    const target = join(folder, `source${extension}`);

    // A retry can bring the same content under another extension.
    await rm(folder, { recursive: true, force: true });
    await mkdir(folder, { recursive: true });

    try {
      await rename(temporaryPath, target);
    } catch (error) {
      // The temporary folder can be on another disk.
      if ((error as NodeJS.ErrnoException).code !== "EXDEV") throw error;
      await copyFile(temporaryPath, target);
    }
  }

  folderOf(userId: string, sourceId: string): string {
    return join(storageDir(), userId, "sources", sourceId);
  }

  delete(userId: string, sourceId: string): Promise<void> {
    return rm(this.folderOf(userId, sourceId), { recursive: true, force: true });
  }

  discard(temporaryPath: string): Promise<void> {
    return rm(temporaryPath, { force: true });
  }
}
