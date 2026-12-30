import type { Source, SourceFailure, SourceKind } from "./source";

export type NewSource = {
  id: string;
  userId: string;
  kind: SourceKind;
  name: string;
  /** Identifies the content for its owner: see `content-key.ts`. */
  contentKey: string;
};

export abstract class SourceRepository {
  /**
   * Registers a source as `processing`, unless the person already has that content. Atomic, so
   * simultaneous requests end up with the same source and only one of them gets `created`.
   */
  abstract register(source: NewSource): Promise<{ source: Source; created: boolean }>;

  abstract findByContentKey(userId: string, contentKey: string): Promise<Source | null>;

  /** Newest first. */
  abstract list(userId: string): Promise<Source[]>;

  /** The given sources that belong to the person, in no particular order. */
  abstract findMany(userId: string, ids: string[]): Promise<Source[]>;

  abstract listReady(userId: string): Promise<Source[]>;

  /** Moves a failed source back to `processing`. Returns `null` when it was not failed. */
  abstract restart(userId: string, id: string): Promise<Source | null>;

  /** Only affects a source that is still `processing`. */
  abstract markReady(id: string): Promise<void>;
  abstract markFailed(id: string, failure: SourceFailure): Promise<void>;

  abstract delete(userId: string, id: string): Promise<void>;

  /** Fails what a previous run of the API left in `processing`, and returns those sources. */
  abstract failInterrupted(): Promise<Source[]>;
}
