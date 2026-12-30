import { Module } from "@nestjs/common";
import { MulterModule } from "@nestjs/platform-express";
import { join } from "node:path";
import { AuthModule } from "../auth/auth.module";
import { storageDir } from "../shared/files/storage-dir";
import { SharedModule } from "../shared/shared.module";
import { AddFileSourceUseCase } from "./application/add-file-source.use-case";
import { AddUrlSourceUseCase } from "./application/add-url-source.use-case";
import { DeleteSourceUseCase } from "./application/delete-source.use-case";
import { ListSourcesUseCase } from "./application/list-sources.use-case";
import { RetrySourceUseCase } from "./application/retry-source.use-case";
import { SourceProcessor } from "./application/source-processor";
import { SourceRegistrar } from "./application/source-registrar";
import { ChunkStore } from "./domain/chunk-store";
import { FileInspector } from "./domain/file-inspector";
import { ImageReader, MediaTranscriber } from "./domain/media-readers";
import { PageDownloader } from "./domain/page-downloader";
import { SourceFiles } from "./domain/source-files";
import { SourceMetrics } from "./domain/source-metrics";
import { SourceReader } from "./domain/source-reader";
import { SourceRepository } from "./domain/source.repository";
import { ChatModelImageReader } from "./infrastructure/chat-model-image-reader";
import { ContentFileInspector } from "./infrastructure/content-file-inspector";
import { DiskSourceFiles } from "./infrastructure/disk-source-files";
import { DrizzleSourceRepository } from "./infrastructure/drizzle-source.repository";
import { GeminiMediaTranscriber } from "./infrastructure/gemini-media-transcriber";
import { LangChainSourceReader } from "./infrastructure/langchain-source-reader";
import { OtelSourceMetrics } from "./infrastructure/otel-source-metrics";
import { PublicPageDownloader } from "./infrastructure/public-page-downloader";
import { WeaviateChunkStore } from "./infrastructure/weaviate-chunk-store";
import { AddFileSourceHandler } from "./interface/add-file-source.handler";
import { AddUrlSourceHandler } from "./interface/add-url-source.handler";
import { DeleteSourceHandler } from "./interface/delete-source.handler";
import { ListSourcesHandler } from "./interface/list-sources.handler";
import { RetrySourceHandler } from "./interface/retry-source.handler";

/** The largest accepted file (audio and video); the inspector applies the limit of each type. */
const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

@Module({
  imports: [
    SharedModule,
    AuthModule,
    // On disk, so large files never sit in the memory of the API.
    MulterModule.registerAsync({
      useFactory: () => ({
        dest: join(storageDir(), "uploads"),
        limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 0 },
      }),
    }),
  ],
  controllers: [
    ListSourcesHandler,
    AddFileSourceHandler,
    AddUrlSourceHandler,
    RetrySourceHandler,
    DeleteSourceHandler,
  ],
  providers: [
    ListSourcesUseCase,
    AddFileSourceUseCase,
    AddUrlSourceUseCase,
    RetrySourceUseCase,
    DeleteSourceUseCase,
    SourceProcessor,
    SourceRegistrar,
    { provide: SourceRepository, useClass: DrizzleSourceRepository },
    { provide: ChunkStore, useClass: WeaviateChunkStore },
    { provide: SourceReader, useClass: LangChainSourceReader },
    { provide: SourceFiles, useClass: DiskSourceFiles },
    { provide: SourceMetrics, useClass: OtelSourceMetrics },
    { provide: FileInspector, useClass: ContentFileInspector },
    { provide: PageDownloader, useClass: PublicPageDownloader },
    { provide: ImageReader, useClass: ChatModelImageReader },
    { provide: MediaTranscriber, useClass: GeminiMediaTranscriber },
  ],
  // The chat searches the sources of the person.
  exports: [SourceRepository, ChunkStore],
})
export class SourcesModule {}
