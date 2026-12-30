import type { BaseDocumentLoader } from "@langchain/core/document_loaders/base";
import type { Document } from "@langchain/core/documents";
import { DirectoryLoader, UnknownHandling } from "@langchain/classic/document_loaders/fs/directory";
import { TextLoader } from "@langchain/classic/document_loaders/fs/text";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { Inject, Injectable } from "@nestjs/common";
import { ImageReader, MediaTranscriber } from "../domain/media-readers";
import { type SourceChunk, SourceExtractionError, type SourceKind } from "../domain/source";
import { SourceReader } from "../domain/source-reader";
import { HtmlFileLoader, ImageFileLoader, MediaFileLoader, PdfFileLoader } from "./loaders";

const CHUNK_CHARACTERS = 1_200;
const CHUNK_OVERLAP = 150;

/** Kinds read here, without a provider: any failure is about the file itself. */
const LOCAL_KINDS: SourceKind[] = ["pdf", "text", "markdown", "url"];

/** Loads a source with the LangChain Document Loader of its extension and splits the text. */
@Injectable()
export class LangChainSourceReader extends SourceReader {
  constructor(
    @Inject(ImageReader) private readonly images: ImageReader,
    @Inject(MediaTranscriber) private readonly transcriber: MediaTranscriber,
  ) {
    super();
  }

  async read(folder: string, kind: SourceKind, signal: AbortSignal): Promise<SourceChunk[]> {
    const documents = await this.load(folder, kind, signal);
    const splitter =
      kind === "markdown"
        ? RecursiveCharacterTextSplitter.fromLanguage("markdown", {
            chunkSize: CHUNK_CHARACTERS,
            chunkOverlap: CHUNK_OVERLAP,
          })
        : new RecursiveCharacterTextSplitter({
            chunkSize: CHUNK_CHARACTERS,
            chunkOverlap: CHUNK_OVERLAP,
          });
    const chunks = (await splitter.splitDocuments(documents))
      .map(({ pageContent, metadata }) => ({
        // PostgreSQL and the providers reject NUL characters, which some PDFs have.
        text: pageContent.replaceAll("\u0000", "").trim(),
        page: typeof metadata.page === "number" ? metadata.page : null,
        startSeconds: typeof metadata.startSeconds === "number" ? metadata.startSeconds : null,
      }))
      .filter(({ text }) => /[\p{L}\p{N}]/u.test(text));

    if (chunks.length === 0) {
      throw new SourceExtractionError("no_text");
    }

    return chunks;
  }

  private async load(folder: string, kind: SourceKind, signal: AbortSignal): Promise<Document[]> {
    const text = (path: string) => new TextLoader(path);
    const image = (path: string) => new ImageFileLoader(path, this.images, signal);
    const loaders: Record<string, (path: string) => BaseDocumentLoader> = {
      ".pdf": (path) => new PdfFileLoader(path),
      ".txt": text,
      ".md": text,
      ".markdown": text,
      ".html": (path) => new HtmlFileLoader(path),
      ".jpg": image,
      ".jpeg": image,
      ".png": image,
      ".mp3": (path) => new MediaFileLoader(path, "audio", this.transcriber, signal),
      ".mp4": (path) => new MediaFileLoader(path, "video", this.transcriber, signal),
    };

    try {
      return await new DirectoryLoader(folder, loaders, false, UnknownHandling.Error).load();
    } catch (error) {
      if (LOCAL_KINDS.includes(kind)) throw new SourceExtractionError("unreadable");
      throw error;
    }
  }
}
