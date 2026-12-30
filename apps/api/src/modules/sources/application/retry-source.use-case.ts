import { Inject, Injectable, Logger } from "@nestjs/common";
import { type SourceView, toSourceView } from "../domain/source";
import { SourceRepository } from "../domain/source.repository";
import { SourceProcessor } from "./source-processor";

/** Processes a failed source again, from the file already stored. */
@Injectable()
export class RetrySourceUseCase {
  private readonly logger = new Logger(RetrySourceUseCase.name);

  constructor(
    @Inject(SourceRepository) private readonly sources: SourceRepository,
    @Inject(SourceProcessor) private readonly processor: SourceProcessor,
  ) {}

  /** Returns `null` for an unknown source. One that did not fail is returned as it is. */
  async execute(userId: string, sourceId: string): Promise<SourceView | null> {
    const restarted = await this.sources.restart(userId, sourceId);

    if (restarted) {
      this.logger.log({ event: "sources.retried", sourceId, userId });
      this.processor.enqueue(restarted);
      return toSourceView(restarted);
    }

    const [source] = await this.sources.findMany(userId, [sourceId]);
    return source ? toSourceView(source) : null;
  }
}
