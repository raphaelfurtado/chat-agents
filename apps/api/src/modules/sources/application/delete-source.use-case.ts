import { Inject, Injectable, Logger } from "@nestjs/common";
import { ChunkStore } from "../domain/chunk-store";
import { SourceFiles } from "../domain/source-files";
import { SourceRepository } from "../domain/source.repository";
import { SourceProcessor } from "./source-processor";

/** Deletes the chunks, the file and the record of a source. Old conversations are kept. */
@Injectable()
export class DeleteSourceUseCase {
  private readonly logger = new Logger(DeleteSourceUseCase.name);

  constructor(
    @Inject(SourceRepository) private readonly sources: SourceRepository,
    @Inject(ChunkStore) private readonly chunks: ChunkStore,
    @Inject(SourceFiles) private readonly files: SourceFiles,
    @Inject(SourceProcessor) private readonly processor: SourceProcessor,
  ) {}

  /** Returns `false` for an unknown source. */
  async execute(userId: string, sourceId: string): Promise<boolean> {
    const [source] = await this.sources.findMany(userId, [sourceId]);
    if (!source) return false;

    await this.processor.cancel(sourceId);
    // The record goes last: if a step fails, the source is still listed and can be deleted again.
    await this.chunks.deleteSource(userId, sourceId);
    await this.files.delete(userId, sourceId);
    await this.sources.delete(userId, sourceId);
    this.logger.log({ event: "sources.deleted", sourceId, userId });

    return true;
  }
}
