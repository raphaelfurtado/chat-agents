/** Same as `CHUNK_COLLECTION` in the `sources` module, which this script cannot import. */
const COLLECTION = "SourceChunk";

/**
 * Deletes the vectors of these people, by the REST API of Weaviate. Used to clean up after load
 * tests. Returns how many of them had vectors.
 */
export async function deleteVectorsOf(weaviateUrl: string, userIds: string[]): Promise<number> {
  const endpoint = new URL(`/v1/schema/${COLLECTION}/tenants`, weaviateUrl);
  const response = await fetch(endpoint);
  // The collection only exists after the first source.
  if (response.status === 404 || response.status === 422) return 0;
  if (!response.ok) throw new Error(`Weaviate respondeu ${response.status}.`);

  const tenants = new Set(((await response.json()) as { name: string }[]).map(({ name }) => name));
  const names = userIds.filter((id) => tenants.has(id));

  if (names.length > 0) {
    const deletion = await fetch(endpoint, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(names),
    });
    if (!deletion.ok) throw new Error(`Weaviate respondeu ${deletion.status}.`);
  }
  return names.length;
}
