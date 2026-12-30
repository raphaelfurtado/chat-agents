import { queryOptions } from "@tanstack/react-query";
import { deleteResource, getJson, postFile, postJson } from "@/lib/api-client";

export const MAX_ATTACHED_SOURCES = 5;
export const MAX_FILE_BYTES = 100 * 1024 * 1024;
export const ACCEPTED_FILES = ".pdf,.txt,.md,.markdown,.jpg,.jpeg,.png,.mp3,.mp4";

export type Source = {
  id: string;
  kind: "pdf" | "text" | "markdown" | "image" | "audio" | "video" | "url";
  name: string;
  status: "processing" | "ready" | "failed";
  failure:
    | "no_text"
    | "unreadable"
    | "refused"
    | "provider_not_configured"
    | "provider_failed"
    | "interrupted"
    | null;
  createdAt: string;
};

export type AddedSource = { source: Source; reused: boolean };

const POLL_MILLIS = 1_500;

export const sourcesQuery = queryOptions({
  queryKey: ["sources"],
  queryFn: async () => {
    const sources = await getJson<Source[]>("/api/v1/sources");
    if (!Array.isArray(sources)) throw new Error("Unexpected list of sources.");
    return sources;
  },
  refetchInterval: ({ state }) =>
    state.data?.some(({ status }) => status === "processing") ? POLL_MILLIS : false,
});

export const addFile = (file: File) => postFile<AddedSource>("/api/v1/sources/files", file);
export const addUrl = (url: string) => postJson<AddedSource>("/api/v1/sources/urls", { url });
export const retrySource = (id: string) => postJson<Source>(`/api/v1/sources/${id}/retry`, {});
export const deleteSource = (id: string) => deleteResource(`/api/v1/sources/${id}`);
