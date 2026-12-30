import { Inject, Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { fileContentKey } from "../domain/content-key";
import { FileInspector } from "../domain/file-inspector";
import { SourceRejectedError, type SourceRejection } from "../domain/source";
import { SourceFiles } from "../domain/source-files";
import { SourceMetrics } from "../domain/source-metrics";
import { type AddedSource, SourceRegistrar } from "./source-registrar";

export type AddFileSourceInput = { userId: string; name: string; temporaryPath: string };

export type AddSourceResult =
  | ({ status: "added" } & AddedSource)
  | { status: "rejected"; reason: SourceRejection };

/** Adds an uploaded file to the person's sources, or finds the one with the same content. */
@Injectable()
export class AddFileSourceUseCase {
  private readonly logger = new Logger(AddFileSourceUseCase.name);

  constructor(
    @Inject(FileInspector) private readonly inspector: FileInspector,
    @Inject(SourceRegistrar) private readonly registrar: SourceRegistrar,
    @Inject(SourceFiles) private readonly files: SourceFiles,
    @Inject(SourceMetrics) private readonly metrics: SourceMetrics,
  ) {}

  async execute({ userId, name, temporaryPath }: AddFileSourceInput): Promise<AddSourceResult> {
    try {
      const file = await this.inspector.inspect(temporaryPath, name);
      const added = await this.registrar.register(
        {
          id: randomUUID(),
          userId,
          kind: file.kind,
          name,
          contentKey: fileContentKey(file.sha256),
        },
        temporaryPath,
        file.extension,
      );

      return { status: "added", ...added };
    } catch (error) {
      if (!(error instanceof SourceRejectedError)) throw error;

      this.logger.warn({ event: "sources.rejected", kind: "file", userId, reason: error.reason });
      this.metrics.record({ event: "rejected", kind: "file", reason: error.reason });
      return { status: "rejected", reason: error.reason };
    } finally {
      await this.files.discard(temporaryPath);
    }
  }
}
