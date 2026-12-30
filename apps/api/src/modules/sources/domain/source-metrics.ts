import type { SourceFailure, SourceKind, SourceRejection } from "./source";

/** Closed lists only, to keep a small and fixed cardinality. Never names, URLs or ids. */
export type SourceEventRecord =
  | { event: "added" | "reused" | "ready"; kind: SourceKind }
  | { event: "failed"; kind: SourceKind; reason: SourceFailure }
  | { event: "rejected"; kind: "file" | "url"; reason: SourceRejection };

export abstract class SourceMetrics {
  abstract record(record: SourceEventRecord): void;
}
