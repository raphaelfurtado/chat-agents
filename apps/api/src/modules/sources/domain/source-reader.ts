import type { SourceChunk, SourceKind } from "./source";

/** Turns the stored content of a source into chunks of text. */
export abstract class SourceReader {
  /** @param folder holds only the file of the source. */
  abstract read(folder: string, kind: SourceKind, signal: AbortSignal): Promise<SourceChunk[]>;
}
