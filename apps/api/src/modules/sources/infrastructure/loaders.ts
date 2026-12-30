import { BaseDocumentLoader } from "@langchain/core/document_loaders/base";
import { Document } from "@langchain/core/documents";
import * as cheerio from "cheerio";
import { readFile } from "node:fs/promises";
import { extractText, getDocumentProxy } from "unpdf";
import type { ImageReader, MediaTranscriber } from "../domain/media-readers";

/**
 * Document Loaders for formats that LangChain.js only covers in `@langchain/community`, which is
 * no longer maintained. Each one follows the `BaseDocumentLoader` contract, so `DirectoryLoader`
 * can pick them by extension.
 */

/** One document per page. */
export class PdfFileLoader extends BaseDocumentLoader {
  constructor(private readonly path: string) {
    super();
  }

  async load(): Promise<Document[]> {
    const pdf = await getDocumentProxy(new Uint8Array(await readFile(this.path)));
    const { text } = await extractText(pdf, { mergePages: false });

    return text.map(
      (pageContent, index) => new Document({ pageContent, metadata: { page: index + 1 } }),
    );
  }
}

const BLOCKS = "p,div,section,article,li,tr,h1,h2,h3,h4,h5,h6,pre,blockquote,dt,dd,figcaption";

/** The readable text of a page, with its title and without menus, scripts and styles. */
export class HtmlFileLoader extends BaseDocumentLoader {
  constructor(private readonly path: string) {
    super();
  }

  async load(): Promise<Document[]> {
    const $ = cheerio.load(await readFile(this.path, "utf8"));
    const title = $("title").first().text().trim();
    $("script,style,noscript,template,svg,iframe,nav,footer,form,button").remove();
    $("br").replaceWith("\n");
    $("td,th").append(" ");
    $(BLOCKS).append("\n");

    const main = $("main,article").first();
    const text = (main.text().trim() ? main : $("body"))
      .text()
      .replace(/[^\S\n]+/g, " ")
      .replace(/ ?\n\s*/g, "\n")
      .trim();

    return [new Document({ pageContent: text && title ? `${title}\n\n${text}` : text })];
  }
}

export class ImageFileLoader extends BaseDocumentLoader {
  constructor(
    private readonly path: string,
    private readonly reader: ImageReader,
    private readonly signal: AbortSignal,
  ) {
    super();
  }

  async load(): Promise<Document[]> {
    return [new Document({ pageContent: await this.reader.describe(this.path, this.signal) })];
  }
}

/** One document per transcribed part, with the instant it starts. */
export class MediaFileLoader extends BaseDocumentLoader {
  constructor(
    private readonly path: string,
    private readonly kind: "audio" | "video",
    private readonly transcriber: MediaTranscriber,
    private readonly signal: AbortSignal,
  ) {
    super();
  }

  async load(): Promise<Document[]> {
    const parts = await this.transcriber.transcribe(this.path, this.kind, this.signal);

    return parts.map(
      ({ text, startSeconds }) => new Document({ pageContent: text, metadata: { startSeconds } }),
    );
  }
}
