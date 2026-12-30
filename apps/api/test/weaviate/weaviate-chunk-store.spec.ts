import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type AiSink, startAiSink } from "../../scripts/ai-sink";
import { deleteVectorsOf } from "../../scripts/vectors";
import type { SourceChunk } from "../../src/modules/sources/domain/source";
import { WeaviateChunkStore } from "../../src/modules/sources/infrastructure/weaviate-chunk-store";

const WEAVIATE_URL = process.env.WEAVIATE_URL || "http://127.0.0.1:8080";
const { signal } = new AbortController();

const chunk = (text: string, position: Partial<SourceChunk> = {}): SourceChunk => ({
  text,
  page: null,
  startSeconds: null,
  ...position,
});

/** Needs the Weaviate of `bun run infra:up`. The embeddings come from a local fake. */
describe("WeaviateChunkStore", () => {
  const store = new WeaviateChunkStore();
  const [ada, grace] = [randomUUID(), randomUUID()];
  const [orion, vega, shared, sharedCopy] = [
    randomUUID(),
    randomUUID(),
    randomUUID(),
    randomUUID(),
  ];
  let sink: AiSink;

  beforeAll(async () => {
    sink = await startAiSink();
    Object.assign(process.env, sink.env, { WEAVIATE_URL });

    await store.add(ada, orion, [chunk("Orion costs ninety dollars", { page: 3 })], signal);
    await store.add(ada, vega, [chunk("Vega costs seventy dollars", { startSeconds: 65 })], signal);
    await store.add(ada, shared, [chunk("The secret plan of both")], signal);
    await store.add(grace, sharedCopy, [chunk("The secret plan of both")], signal);
  });

  afterAll(async () => {
    await deleteVectorsOf(WEAVIATE_URL, [ada, grace]);
    await store.onApplicationShutdown();
    await sink.close();
  });

  it("returns the closest chunks first, with their source and position", async () => {
    const found = await store.search(ada, [orion, vega, shared], "how much is orion", 2);

    expect(found[0]).toEqual({
      sourceId: orion,
      text: "Orion costs ninety dollars",
      page: 3,
      startSeconds: null,
    });
    expect(found).toHaveLength(2);
    expect((await store.search(ada, [vega], "vega", 1))[0]?.startSeconds).toBe(65);
  });

  it("searches only the given sources", async () => {
    const found = await store.search(ada, [vega], "how much is orion", 10);
    expect(found.map(({ sourceId }) => sourceId)).toEqual([vega]);
    expect(await store.search(ada, [], "orion", 10)).toEqual([]);
  });

  it("never returns the chunks of another person, even when their source is given", async () => {
    const sourceIds = [orion, vega, shared, sharedCopy];

    expect(
      (await store.search(grace, sourceIds, "secret plan", 10)).map((c) => c.sourceId),
    ).toEqual([sharedCopy]);
    expect(
      (await store.search(ada, sourceIds, "secret plan", 10)).map((c) => c.sourceId),
    ).not.toContain(sharedCopy);
    expect(await store.search(randomUUID(), sourceIds, "secret plan", 10)).toEqual([]);
  });

  it("stores more chunks than fit in a batch, and deletes only those of the source", async () => {
    const long = randomUUID();
    const chunks = Array.from({ length: 250 }, (_, index) => chunk(`Line ${index} of the log`));
    await store.add(ada, long, chunks, signal);
    expect(await store.search(ada, [long], "line log", 300)).toHaveLength(250);

    await store.deleteSource(ada, long);
    expect(await store.search(ada, [long], "line log", 300)).toEqual([]);
    expect(await store.search(ada, [orion], "orion", 10)).toHaveLength(1);
    // Neither an unknown source nor an unknown person is an error.
    await store.deleteSource(ada, long);
    await store.deleteSource(randomUUID(), long);
  });

  it("deletes everything of a person at once", async () => {
    const person = randomUUID();
    const source = randomUUID();
    await store.add(person, source, [chunk("Temporary")], signal);

    expect(await deleteVectorsOf(WEAVIATE_URL, [person, randomUUID()])).toBe(1);
    expect(await store.search(person, [source], "temporary", 10)).toEqual([]);
  });
});
