import { ChunkStore, type FoundChunk } from "../../src/modules/sources/domain/chunk-store";
import type { SourceChunk } from "../../src/modules/sources/domain/source";

const wordsOf = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);

/** Ranks chunks by the words shared with the query, in place of Weaviate and the embeddings. */
export class MemoryChunkStore extends ChunkStore {
  readonly chunks: (FoundChunk & { userId: string })[] = [];
  /** Calls to `add`, each of which would generate embeddings. */
  additions = 0;
  /** Fails the next `add` after storing the first chunk. */
  failNextAdd: Error | undefined;

  async add(userId: string, sourceId: string, chunks: SourceChunk[]): Promise<void> {
    this.additions += 1;
    const stored = chunks.map((chunk) => ({ ...chunk, userId, sourceId }));

    if (this.failNextAdd) {
      const error = this.failNextAdd;
      this.failNextAdd = undefined;
      this.chunks.push(...stored.slice(0, 1));
      throw error;
    }
    this.chunks.push(...stored);
  }

  async search(
    userId: string,
    sourceIds: string[],
    query: string,
    limit: number,
  ): Promise<FoundChunk[]> {
    const words = wordsOf(query);
    const score = (text: string) => [...wordsOf(text)].filter((word) => words.has(word)).length;

    return this.chunks
      .filter((chunk) => chunk.userId === userId && sourceIds.includes(chunk.sourceId))
      .toSorted((a, b) => score(b.text) - score(a.text))
      .slice(0, limit)
      .map(({ userId: _userId, ...chunk }) => chunk);
  }

  async deleteSource(userId: string, sourceId: string): Promise<void> {
    for (let index = this.chunks.length - 1; index >= 0; index -= 1) {
      const chunk = this.chunks[index];
      if (chunk?.userId === userId && chunk.sourceId === sourceId) this.chunks.splice(index, 1);
    }
  }

  of(sourceId: string): FoundChunk[] {
    return this.chunks.filter((chunk) => chunk.sourceId === sourceId);
  }
}
