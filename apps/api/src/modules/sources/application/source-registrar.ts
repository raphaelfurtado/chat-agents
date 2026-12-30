import { Inject, Injectable, Logger } from "@nestjs/common";
import { type Source, type SourceView, toSourceView } from "../domain/source";
import { SourceFiles } from "../domain/source-files";
import { SourceMetrics } from "../domain/source-metrics";
import { type NewSource, SourceRepository } from "../domain/source.repository";
import { SourceProcessor } from "./source-processor";

export type AddedSource = {
  source: SourceView;
  /** The person already had this content, so it was not processed again. */
  reused: boolean;
};

/** Registers content that was already checked, processing it only when it is new or had failed. */
@Injectable()
export class SourceRegistrar {
  private readonly logger = new Logger(SourceRegistrar.name);

  constructor(
    @Inject(SourceRepository) private readonly sources: SourceRepository,
    @Inject(SourceFiles) private readonly files: SourceFiles,
    @Inject(SourceProcessor) private readonly processor: SourceProcessor,
    @Inject(SourceMetrics) private readonly metrics: SourceMetrics,
  ) {}

  async register(
    newSource: NewSource,
    temporaryPath: string,
    extension: string,
  ): Promise<AddedSource> {
    const { source, created } = await this.sources.register(newSource);

    if (created) {
      this.logger.log({
        event: "sources.added",
        sourceId: source.id,
        userId: source.userId,
        kind: source.kind,
      });
      this.metrics.record({ event: "added", kind: source.kind });
      await this.process(source, temporaryPath, extension);

      return { source: toSourceView(source), reused: false };
    }

    if (source.status === "failed") {
      const restarted = await this.sources.restart(source.userId, source.id);

      if (restarted) {
        await this.process(restarted, temporaryPath, extension);
        return { source: toSourceView(restarted), reused: false };
      }
    }

    return this.reuse(source);
  }

  reuse(source: Source): AddedSource {
    this.logger.log({ event: "sources.reused", sourceId: source.id, userId: source.userId });
    this.metrics.record({ event: "reused", kind: source.kind });

    return { source: toSourceView(source), reused: true };
  }

  private async process(source: Source, temporaryPath: string, extension: string): Promise<void> {
    try {
      await this.files.keep(source.userId, source.id, temporaryPath, extension);
    } catch (error) {
      await this.sources.markFailed(source.id, "interrupted");
      throw error;
    }
    this.processor.enqueue(source);
  }
}
