import { Injectable } from "@nestjs/common";
import { parseFile } from "music-metadata";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { open, stat } from "node:fs/promises";
import { extname } from "node:path";
import { FileInspector, type InspectedFile } from "../domain/file-inspector";
import { type FileKind, SourceRejectedError } from "../domain/source";

const MEGABYTE = 1024 * 1024;
const HEADER_BYTES = 64 * 1024;

type Format = { kind: FileKind; maxBytes: number; matches: (header: Buffer) => boolean };

const startsWith = (bytes: number[]) => (header: Buffer) =>
  bytes.every((byte, index) => header[index] === byte);

/** Text files have no signature: they must be UTF-8 without control bytes. */
function isText(header: Buffer): boolean {
  if (header.includes(0)) return false;

  try {
    // `stream` tolerates a character cut in half at the end of the sample.
    new TextDecoder("utf-8", { fatal: true }).decode(header, { stream: true });
    return true;
  } catch {
    return false;
  }
}

const isPdf = (header: Buffer) => header.subarray(0, 1024).includes("%PDF-");
const isMp4 = (header: Buffer) => header.subarray(4, 8).toString("latin1") === "ftyp";
const isMp3 = (header: Buffer) =>
  header.subarray(0, 3).toString("latin1") === "ID3" ||
  // MPEG frame sync, layer III.
  (header[0] === 0xff && ((header[1] ?? 0) & 0xe6) === 0xe2);

const jpeg: Format = {
  kind: "image",
  maxBytes: 5 * MEGABYTE,
  matches: startsWith([0xff, 0xd8, 0xff]),
};

const FORMATS: Record<string, Format> = {
  ".pdf": { kind: "pdf", maxBytes: 20 * MEGABYTE, matches: isPdf },
  ".txt": { kind: "text", maxBytes: 20 * MEGABYTE, matches: isText },
  ".md": { kind: "markdown", maxBytes: 20 * MEGABYTE, matches: isText },
  ".markdown": { kind: "markdown", maxBytes: 20 * MEGABYTE, matches: isText },
  ".jpg": jpeg,
  ".jpeg": jpeg,
  ".png": {
    kind: "image",
    maxBytes: 5 * MEGABYTE,
    matches: startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  },
  ".mp3": { kind: "audio", maxBytes: 100 * MEGABYTE, matches: isMp3 },
  ".mp4": { kind: "video", maxBytes: 100 * MEGABYTE, matches: isMp4 },
};

const MAX_SECONDS: Partial<Record<FileKind, number>> = { audio: 30 * 60, video: 10 * 60 };

async function readHeader(path: string): Promise<Buffer> {
  const file = await open(path);

  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(HEADER_BYTES), 0, HEADER_BYTES, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}

async function hashFile(path: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) {
    hash.update(chunk as Buffer);
  }
  return hash.digest("hex");
}

/** Seconds of an audio or video, or a rejection when the file cannot be parsed. */
async function durationOf(path: string): Promise<number> {
  try {
    const { format } = await parseFile(path, { duration: true, skipCovers: true });
    if (format.duration) return format.duration;
  } catch {
    // Handled below, like a file without a duration.
  }
  throw new SourceRejectedError("content_mismatch");
}

@Injectable()
export class ContentFileInspector extends FileInspector {
  async inspect(path: string, name: string): Promise<InspectedFile> {
    const extension = extname(name).toLowerCase();
    const format = FORMATS[extension];
    if (!format) throw new SourceRejectedError("unsupported_type");

    const { size } = await stat(path);
    if (size === 0) throw new SourceRejectedError("empty");
    if (size > format.maxBytes) throw new SourceRejectedError("too_large");
    if (!format.matches(await readHeader(path))) throw new SourceRejectedError("content_mismatch");

    const maxSeconds = MAX_SECONDS[format.kind];
    if (maxSeconds && (await durationOf(path)) > maxSeconds) {
      throw new SourceRejectedError("too_long");
    }

    return { kind: format.kind, extension, sha256: await hashFile(path) };
  }
}
