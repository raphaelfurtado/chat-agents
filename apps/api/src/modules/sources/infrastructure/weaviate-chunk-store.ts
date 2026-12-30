import { Document } from "@langchain/core/documents";
import type { EmbeddingsInterface } from "@langchain/core/embeddings";
import { OpenAIEmbeddings } from "@langchain/openai";
import { WeaviateStore } from "@langchain/weaviate";
import { Injectable, type OnApplicationShutdown } from "@nestjs/common";
import weaviate, { type WeaviateClient } from "weaviate-client";
import { ProviderNotConfiguredError } from "../../shared/ai/ai-errors";
import { EMBEDDING_MODEL, readAiSettings } from "../../shared/ai/ai-settings";
import { ChunkStore, type FoundChunk } from "../domain/chunk-store";
import type { SourceChunk } from "../domain/source";

/** Also named in `apps/api/scripts/vectors.ts`, which cleans up after load tests. */
export const CHUNK_COLLECTION = "SourceChunk";
const BATCH_SIZE = 100;
const METADATA_KEYS = ["sourceId", "userId", "position", "page", "startSeconds"];

function createEmbeddings(): EmbeddingsInterface {
  const { apiKey, baseUrl } = readAiSettings().openai;

  if (!apiKey) {
    throw new ProviderNotConfiguredError("OpenAI");
  }

  return new OpenAIEmbeddings({
    model: EMBEDDING_MODEL,
    apiKey,
    maxRetries: 2,
    ...(baseUrl ? { configuration: { baseURL: baseUrl } } : {}),
  });
}

/**
 * Keeps the chunks in Weaviate with one tenant per person: a search physically cannot reach the
 * vectors of someone else, whatever its filter.
 */
@Injectable()
export class WeaviateChunkStore extends ChunkStore implements OnApplicationShutdown {
  private connection: Promise<WeaviateClient> | undefined;

  /** Replaced by the tests with the real Weaviate, which do not call OpenAI. */
  protected embeddings(): EmbeddingsInterface {
    return createEmbeddings();
  }

  async add(
    userId: string,
    sourceId: string,
    chunks: SourceChunk[],
    signal: AbortSignal,
  ): Promise<void> {
    const store = this.storeFor(await this.connect(), userId, this.embeddings());

    for (let start = 0; start < chunks.length; start += BATCH_SIZE) {
      signal.throwIfAborted();
      await store.addDocuments(
        chunks.slice(start, start + BATCH_SIZE).map(
          ({ text, page, startSeconds }, index) =>
            new Document({
              pageContent: text,
              metadata: {
                sourceId,
                userId,
                position: start + index,
                // Weaviate has no use for a null: the property is just left out.
                ...(page === null ? {} : { page }),
                ...(startSeconds === null ? {} : { startSeconds }),
              },
            }),
        ),
      );
    }
  }

  async search(
    userId: string,
    sourceIds: string[],
    query: string,
    limit: number,
  ): Promise<FoundChunk[]> {
    if (sourceIds.length === 0) return [];

    const embeddings = this.embeddings();
    const client = await this.connect();
    // The tenant only exists after the first source of the person.
    if (!(await this.tenantExists(client, userId))) return [];

    const documents = await this.storeFor(client, userId, embeddings).similaritySearch(
      query,
      limit,
      client.collections.get(CHUNK_COLLECTION).filter.byProperty("sourceId").containsAny(sourceIds),
    );

    return documents.map(({ pageContent, metadata }) => ({
      text: pageContent,
      sourceId: String(metadata.sourceId),
      page: typeof metadata.page === "number" ? metadata.page : null,
      startSeconds: typeof metadata.startSeconds === "number" ? metadata.startSeconds : null,
    }));
  }

  async deleteSource(userId: string, sourceId: string): Promise<void> {
    const client = await this.connect();
    if (!(await this.tenantExists(client, userId))) return;

    const collection = client.collections.get(CHUNK_COLLECTION).withTenant(userId);
    const filter = collection.filter.byProperty("sourceId").equal(sourceId);

    // Weaviate deletes at most `QUERY_MAXIMUM_RESULTS` objects per call.
    for (;;) {
      const { matches, failed } = await collection.data.deleteMany(filter);
      if (failed > 0) throw new Error("Weaviate did not delete every chunk.");
      if (matches === 0) return;
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await (await this.connection?.catch(() => undefined))?.close();
  }

  private storeFor(client: WeaviateClient, userId: string, embeddings: EmbeddingsInterface) {
    return new WeaviateStore(embeddings, {
      client,
      indexName: CHUNK_COLLECTION,
      tenant: userId,
      metadataKeys: METADATA_KEYS,
    });
  }

  private async tenantExists(client: WeaviateClient, userId: string): Promise<boolean> {
    return (await client.collections.get(CHUNK_COLLECTION).tenants.getByName(userId)) !== null;
  }

  /** Connects on first use, so the API starts without Weaviate. A failure is not remembered. */
  private connect(): Promise<WeaviateClient> {
    this.connection ??= openCollection().catch((error: unknown) => {
      this.connection = undefined;
      throw error;
    });

    return this.connection;
  }
}

async function openCollection(): Promise<WeaviateClient> {
  const http = new URL(process.env.WEAVIATE_URL || "http://127.0.0.1:8080");
  const grpc = new URL(process.env.WEAVIATE_GRPC_URL || "http://127.0.0.1:50051");
  const client = await weaviate.connectToCustom({
    httpHost: http.hostname,
    httpPort: Number(http.port || 80),
    httpSecure: http.protocol === "https:",
    grpcHost: grpc.hostname,
    grpcPort: Number(grpc.port || 50051),
    grpcSecure: grpc.protocol === "https:",
  });

  if (!(await client.collections.exists(CHUNK_COLLECTION))) {
    const { configure } = weaviate;

    try {
      await client.collections.create({
        name: CHUNK_COLLECTION,
        multiTenancy: configure.multiTenancy({ enabled: true, autoTenantCreation: true }),
        vectorizers: configure.vectors.selfProvided(),
        properties: [
          { name: "text", dataType: configure.dataType.TEXT },
          // "field" matches ids as a whole; the default would split them into words.
          { name: "sourceId", dataType: configure.dataType.TEXT, tokenization: "field" },
          { name: "userId", dataType: configure.dataType.TEXT, tokenization: "field" },
          { name: "position", dataType: configure.dataType.INT },
          { name: "page", dataType: configure.dataType.INT },
          { name: "startSeconds", dataType: configure.dataType.INT },
        ],
      });
    } catch (error) {
      // Another request may have just created it.
      if (!(await client.collections.exists(CHUNK_COLLECTION))) throw error;
    }
  }

  return client;
}
