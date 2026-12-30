import { Injectable } from "@nestjs/common";
import ipaddr from "ipaddr.js";
import { randomUUID } from "node:crypto";
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import { mkdir, writeFile } from "node:fs/promises";
import { isIP } from "node:net";
import { join } from "node:path";
import { Agent, request } from "undici";
import { storageDir } from "../../shared/files/storage-dir";
import { PageDownloader } from "../domain/page-downloader";
import { SourceRejectedError } from "../domain/source";

const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MILLIS = 15_000;
const MAX_REDIRECTS = 5;
const HTML_TYPES = ["text/html", "application/xhtml+xml"];
/** Formats the person can add as a file instead. */
const FILE_TYPES = /^(application\/pdf|text\/(plain|markdown)|image\/|audio\/|video\/)/;

type Resolve = (
  hostname: string,
  options: { all: true },
  callback: (error: NodeJS.ErrnoException | null, addresses: LookupAddress[]) => void,
) => void;

class BlockedAddressError extends Error {}

/** Only global unicast: refuses loopback, private, link-local (cloud metadata), CGNAT and others. */
export function isPublicAddress(address: string): boolean {
  if (!ipaddr.isValid(address)) return false;
  // `process` unwraps IPv4-mapped IPv6 (::ffff:127.0.0.1).
  return ipaddr.process(address).range() === "unicast";
}

/**
 * The address is checked when the socket is about to connect, and that same address is used, so
 * a host cannot answer the check with a public IP and the connection with a private one.
 */
export function createGuardedAgent(resolve: Resolve = dnsLookup): Agent {
  return new Agent({
    connect: {
      timeout: TIMEOUT_MILLIS,
      lookup: (hostname, options, callback) => {
        resolve(hostname, { all: true }, (error, addresses) => {
          if (error) return callback(error, "", 0);

          const [first] = addresses;
          if (!first || !addresses.every(({ address }) => isPublicAddress(address))) {
            return callback(new BlockedAddressError(), "", 0);
          }

          if ((options as { all?: boolean }).all) {
            return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, addresses);
          }
          return callback(null, first.address, first.family);
        });
      },
    },
  });
}

/** A literal IP in the URL never goes through the lookup above. */
function assertNotPrivateLiteral(url: URL): void {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) && !isPublicAddress(host)) {
    throw new SourceRejectedError("blocked_address");
  }
}

function rejectionFor(error: unknown): SourceRejectedError {
  if (error instanceof SourceRejectedError) return error;

  for (let cause = error; cause instanceof Error; cause = cause.cause) {
    if (cause instanceof BlockedAddressError) return new SourceRejectedError("blocked_address");
  }
  return new SourceRejectedError("unreachable");
}

@Injectable()
export class PublicPageDownloader extends PageDownloader {
  /** Replaced in tests, which cannot reach the internet. */
  protected createAgent(): Agent {
    return createGuardedAgent();
  }

  async download(address: string): Promise<string> {
    const agent = this.createAgent();

    try {
      const html = await this.fetchHtml(new URL(address), agent);
      const folder = join(storageDir(), "uploads");
      const path = join(folder, `${randomUUID()}.html`);
      await mkdir(folder, { recursive: true });
      await writeFile(path, html);

      return path;
    } catch (error) {
      throw rejectionFor(error);
    } finally {
      await agent.destroy();
    }
  }

  private async fetchHtml(start: URL, agent: Agent): Promise<string> {
    // One deadline for the whole chain, redirects and body included.
    const signal = AbortSignal.timeout(TIMEOUT_MILLIS);
    let url = start;

    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
      assertNotPrivateLiteral(url);
      const response = await request(url, {
        dispatcher: agent,
        signal,
        headers: { accept: HTML_TYPES.join(", "), "user-agent": "chat-agents/1.0" },
      });
      const location = response.headers.location;

      if (response.statusCode >= 300 && response.statusCode < 400 && typeof location === "string") {
        await response.body.dump();
        url = new URL(location, url);
        if (!["http:", "https:"].includes(url.protocol)) {
          throw new SourceRejectedError("unreachable");
        }
        continue;
      }
      if (response.statusCode !== 200) {
        throw new SourceRejectedError("unreachable");
      }

      const [type = "", ...parameters] = String(response.headers["content-type"] ?? "").split(";");
      const mediaType = type.trim().toLowerCase();

      if (!HTML_TYPES.includes(mediaType)) {
        throw new SourceRejectedError(FILE_TYPES.test(mediaType) ? "url_is_file" : "not_html");
      }

      return decode(await readLimited(response.body), parameters);
    }

    throw new SourceRejectedError("unreachable");
  }
}

async function readLimited(body: AsyncIterable<Buffer>): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;

  for await (const chunk of body) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new SourceRejectedError("too_large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** The page is stored as UTF-8, whatever its original charset. */
function decode(html: Buffer, parameters: string[]): string {
  const declared =
    /charset=["']?([\w-]+)/i.exec(parameters.join(";"))?.[1] ??
    /<meta[^>]+charset=["']?([\w-]+)/i.exec(html.subarray(0, 2048).toString("latin1"))?.[1];

  try {
    return new TextDecoder(declared ?? "utf-8").decode(html);
  } catch {
    return html.toString("utf8");
  }
}
