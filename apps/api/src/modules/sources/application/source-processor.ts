import { Inject, Injectable, Logger, type OnApplicationBootstrap } from "@nestjs/common";
import {
  describeFailure,
  ProviderNotConfiguredError,
  ProviderRefusalError,
} from "../../shared/ai/ai-errors";
import { ChunkStore } from "../domain/chunk-store";
import { type Source, SourceExtractionError, type SourceFailure } from "../domain/source";
import { SourceFiles } from "../domain/source-files";
import { SourceMetrics } from "../domain/source-metrics";
import { SourceReader } from "../domain/source-reader";
import { SourceRepository } from "../domain/source.repository";

/** Transcriptions and embeddings are slow and memory hungry; the rest waits in line. */
const MAX_CONCURRENT = 2;

type Job = { source: Source; controller: AbortController; done: Promise<void>; run: () => void };

function failureOf(error: unknown): SourceFailure {
  if (error instanceof SourceExtractionError) return error.reason;
  if (error instanceof ProviderNotConfiguredError) return "provider_not_configured";
  if (error instanceof ProviderRefusalError) return "refused";
  return "provider_failed";
}

/**
 * Reads, embeds and stores sources outside the request path. The queue lives in memory: it
 * assumes a single API process, and a restart fails what was in progress so it can be retried.
 */
@Injectable()
export class SourceProcessor implements OnApplicationBootstrap {
  private readonly logger = new Logger(SourceProcessor.name);
  private readonly jobs = new Map<string, Job>();
  private readonly waiting: Job[] = [];
  private running = 0;

  constructor(
    @Inject(SourceRepository) private readonly sources: SourceRepository,
    @Inject(ChunkStore) private readonly chunks: ChunkStore,
    @Inject(SourceReader) private readonly reader: SourceReader,
    @Inject(SourceFiles) private readonly files: SourceFiles,
    @Inject(SourceMetrics) private readonly metrics: SourceMetrics,
  ) {}

  /** The API must start even without a database, so a failure here is only logged. */
  async onApplicationBootstrap(): Promise<void> {
    try {
      const interrupted = await this.sources.failInterrupted();

      if (interrupted.length > 0) {
        this.logger.warn({ event: "sources.interrupted", count: interrupted.length });
      }
      await Promise.allSettled(
        interrupted.map((source) => this.chunks.deleteSource(source.userId, source.id)),
      );
    } catch (error) {
      this.logger.error({ event: "sources.recovery_failed", reason: describeFailure(error) });
    }
  }

  enqueue(source: Source): void {
    const controller = new AbortController();
    let run = () => {};
    const started = new Promise<void>((resolve) => {
      run = resolve;
    });
    const done = started.then(() => this.process(source, controller.signal));
    const job: Job = { source, controller, done, run };

    this.jobs.set(source.id, job);
    this.waiting.push(job);
    this.next();
  }

  /** Stops the processing of a source, if any, and waits for it to clean up. */
  async cancel(sourceId: string): Promise<void> {
    const job = this.jobs.get(sourceId);
    if (!job) return;

    job.controller.abort();
    // A job still in line would wait for a slot just to find out it was canceled.
    const position = this.waiting.indexOf(job);
    if (position >= 0) {
      this.waiting.splice(position, 1);
      this.jobs.delete(sourceId);
      return;
    }
    await job.done;
  }

  private next(): void {
    while (this.running < MAX_CONCURRENT) {
      const job = this.waiting.shift();
      if (!job) return;

      this.running += 1;
      job.run();
      void job.done.finally(() => {
        this.running -= 1;
        if (this.jobs.get(job.source.id) === job) this.jobs.delete(job.source.id);
        this.next();
      });
    }
  }

  /** Never rejects. */
  private async process(source: Source, signal: AbortSignal): Promise<void> {
    const { id, userId, kind } = source;
    const startedAt = Date.now();

    try {
      // What an earlier attempt could have left behind.
      await this.chunks.deleteSource(userId, id);
      const chunks = await this.reader.read(this.files.folderOf(userId, id), kind, signal);
      signal.throwIfAborted();
      await this.chunks.add(userId, id, chunks, signal);
      signal.throwIfAborted();
      await this.sources.markReady(id);

      this.logger.log({
        event: "sources.ready",
        sourceId: id,
        kind,
        chunks: chunks.length,
        durationMs: Date.now() - startedAt,
      });
      this.metrics.record({ event: "ready", kind });
    } catch (error) {
      await this.fail(source, signal.aborted ? "interrupted" : failureOf(error), error);
    }
  }

  private async fail(source: Source, failure: SourceFailure, error: unknown): Promise<void> {
    const { id, userId, kind } = source;

    this.logger.warn({
      event: "sources.failed",
      sourceId: id,
      kind,
      reason: failure,
      cause: describeFailure(error),
    });
    this.metrics.record({ event: "failed", kind, reason: failure });

    try {
      await this.chunks.deleteSource(userId, id);
    } catch (cleanupError) {
      // Searches only look at `ready` sources, and the next attempt deletes these chunks.
      this.logger.error({
        event: "sources.cleanup_failed",
        sourceId: id,
        cause: describeFailure(cleanupError),
      });
    }

    try {
      await this.sources.markFailed(id, failure);
    } catch (updateError) {
      this.logger.error({
        event: "sources.update_failed",
        sourceId: id,
        cause: describeFailure(updateError),
      });
    }
  }
}
