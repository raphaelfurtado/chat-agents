import { Inject, Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { normalizeUrl, urlContentKey } from "../domain/content-key";
import { PageDownloader } from "../domain/page-downloader";
import { SourceRejectedError, type SourceRejection } from "../domain/source";
import { SourceFiles } from "../domain/source-files";
import { SourceMetrics } from "../domain/source-metrics";
import { SourceRepository } from "../domain/source.repository";
import { type AddedSource, SourceRegistrar } from "./source-registrar";

export type AddUrlSourceInput = { userId: string; url: string };

export type AddUrlSourceResult =
  | ({ status: "added" } & AddedSource)
  | { status: "rejected"; reason: SourceRejection };

/** Adds a public page to the person's sources. A known address is reused without a download. */
@Injectable()
export class AddUrlSourceUseCase {
  private readonly logger = new Logger(AddUrlSourceUseCase.name);

  constructor(
    @Inject(SourceRepository) private readonly sources: SourceRepository,
    @Inject(PageDownloader) private readonly pages: PageDownloader,
    @Inject(SourceRegistrar) private readonly registrar: SourceRegistrar,
    @Inject(SourceFiles) private readonly files: SourceFiles,
    @Inject(SourceMetrics) private readonly metrics: SourceMetrics,
  ) {}

  async execute({ userId, url }: AddUrlSourceInput): Promise<AddUrlSourceResult> {
    let temporaryPath: string | undefined;

    try {
      const address = normalizeUrl(url);
      const contentKey = urlContentKey(address);
      const existing = await this.sources.findByContentKey(userId, contentKey);

      if (existing && existing.status !== "failed") {
        return { status: "added", ...this.registrar.reuse(existing) };
      }

      temporaryPath = await this.pages.download(address);
      const added = await this.registrar.register(
        { id: randomUUID(), userId, kind: "url", name: address, contentKey },
        temporaryPath,
        ".html",
      );

      return { status: "added", ...added };
    } catch (error) {
      if (!(error instanceof SourceRejectedError)) throw error;

      this.logger.warn({ event: "sources.rejected", kind: "url", userId, reason: error.reason });
      this.metrics.record({ event: "rejected", kind: "url", reason: error.reason });
      return { status: "rejected", reason: error.reason };
    } finally {
      if (temporaryPath) await this.files.discard(temporaryPath);
    }
  }
}
