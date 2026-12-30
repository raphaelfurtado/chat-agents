export abstract class SourceFiles {
  /** Moves a temporary file to the folder of the source, replacing what was there. */
  abstract keep(
    userId: string,
    sourceId: string,
    temporaryPath: string,
    extension: string,
  ): Promise<void>;

  abstract folderOf(userId: string, sourceId: string): string;

  abstract delete(userId: string, sourceId: string): Promise<void>;

  /** Deletes a temporary file, if it is still there. */
  abstract discard(temporaryPath: string): Promise<void>;
}
