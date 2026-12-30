import type { SourceChunk } from "./source";

export type FoundChunk = SourceChunk & { sourceId: string };

/** The vector database. Every call is confined to the data of one person. */
export abstract class ChunkStore {
  /** Embeds and stores the chunks of a source. */
  abstract add(
    userId: string,
    sourceId: string,
    chunks: SourceChunk[],
    signal: AbortSignal,
  ): Promise<void>;

  /** The chunks closest to the query, only among the given sources. */
  abstract search(
    userId: string,
    sourceIds: string[],
    query: string,
    limit: number,
  ): Promise<FoundChunk[]>;

  /** Does nothing when the source has no chunks. */
  abstract deleteSource(userId: string, sourceId: string): Promise<void>;
}
