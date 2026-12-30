import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileUp, Trash2, X } from "lucide-react";
import { type FormEvent, type RefObject, useId, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { explainError } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import {
  ACCEPTED_FILES,
  type AddedSource,
  addFile,
  addUrl,
  deleteSource,
  MAX_ATTACHED_SOURCES,
  MAX_FILE_BYTES,
  retrySource,
  type Source,
  sourcesQuery,
} from "./sources-api";

/** Receives the current ids: several uploads can finish before the next render. */
export type ChangeIds = (ids: string[]) => string[];

type SourcesPanelProps = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  attachedIds: string[];
  onChangeAttached: (change: ChangeIds) => void;
};

/** Adds, attaches, retries and deletes sources. Open it with `dialogRef.current.showModal()`. */
export function SourcesPanel({ dialogRef, attachedIds, onChangeAttached }: SourcesPanelProps) {
  const titleId = useId();
  const sources = useQuery(sourcesQuery);

  const attach = (id: string) =>
    onChangeAttached((ids) =>
      ids.includes(id) || ids.length >= MAX_ATTACHED_SOURCES ? ids : [...ids, id],
    );
  const detach = (id: string) => onChangeAttached((ids) => ids.filter((other) => other !== id));

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="ml-auto h-dvh max-h-none w-full max-w-md overscroll-contain bg-card p-0 text-foreground shadow-xl backdrop:bg-foreground/35"
    >
      <div className="flex min-h-full flex-col gap-7 px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-7">
        <div className="flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-section">
            Sources
          </h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close sources"
            onClick={() => dialogRef.current?.close()}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
        <AddSource onAdded={({ source }) => attach(source.id)} />
        <section aria-label="Your sources">
          <p className="text-[0.9375rem] text-muted-foreground text-pretty">
            Select up to {MAX_ATTACHED_SOURCES} to use only them in this chat. With none selected,
            the expert searches all of them.
          </p>
          {sources.isPending ? (
            <p className="mt-4 flex items-center gap-2.5 text-muted-foreground">
              <Spinner />
              Loading your sources…
            </p>
          ) : null}
          {sources.isError && !sources.data ? (
            <div className="mt-4 space-y-3">
              <Alert variant="error">Your sources didn't load. Check your connection.</Alert>
              <Button variant="outline" size="sm" onClick={() => void sources.refetch()}>
                Reload sources
              </Button>
            </div>
          ) : null}
          {sources.data?.length === 0 ? (
            <p className="mt-4">Nothing here yet. Add a file or a web page above.</p>
          ) : null}
          <ul className="mt-3 divide-y divide-border">
            {sources.data?.map((source) => (
              <SourceItem
                key={source.id}
                source={source}
                attached={attachedIds.includes(source.id)}
                full={attachedIds.length >= MAX_ATTACHED_SOURCES}
                onAttach={() => attach(source.id)}
                onDetach={() => detach(source.id)}
              />
            ))}
          </ul>
        </section>
      </div>
    </dialog>
  );
}

type Outcome = { key: string; variant: "error" | "success"; text: string };

function AddSource({ onAdded }: { onAdded: (added: AddedSource) => void }) {
  const fileId = useId();
  const urlId = useId();
  const client = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [uploading, setUploading] = useState(0);

  async function add(name: string, send: () => Promise<AddedSource>) {
    let outcome: Omit<Outcome, "key">;
    try {
      const added = await send();
      await client.invalidateQueries({ queryKey: sourcesQuery.queryKey });
      onAdded(added);
      outcome = {
        variant: "success",
        text: added.reused
          ? `${name} was already here, so it's ready to use.`
          : `${name} was added.`,
      };
    } catch (error) {
      outcome = {
        variant: "error",
        text: `${name}: ${explainError(error, "It couldn't be added. Check your connection and try again.")}`,
      };
    }
    setOutcomes((current) => [...current, { ...outcome, key: crypto.randomUUID() }]);
    return outcome.variant === "success";
  }

  async function addFiles(files: File[]) {
    setOutcomes([]);
    setUploading(files.length);
    // One at a time: each file can have up to 100 MB.
    for (const file of files) {
      await add(file.name, () =>
        file.size > MAX_FILE_BYTES ? Promise.reject(new Error("Too large")) : addFile(file),
      );
      setUploading((current) => current - 1);
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  const page = useMutation({
    mutationFn: (url: string) => add(url, () => addUrl(url)),
    onMutate: () => setOutcomes([]),
  });

  function submitUrl(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const url = String(new FormData(form).get("url") ?? "").trim();
    if (!url || page.isPending) return;
    page.mutate(url, { onSuccess: (added) => added && form.reset() });
  }

  return (
    <section aria-label="Add a source" className="space-y-5">
      <div>
        <Label htmlFor={fileId}>Add files</Label>
        <p className="mt-1 text-[0.9375rem] text-muted-foreground text-pretty">
          PDF, TXT, Markdown, JPG, PNG, MP3 or MP4.
        </p>
        <label
          htmlFor={fileId}
          className="mt-2.5 flex cursor-pointer items-center justify-center gap-2.5 rounded-lg border border-dashed border-input px-4 py-6 font-semibold transition-colors hover:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring"
        >
          {uploading > 0 ? <Spinner /> : <FileUp aria-hidden="true" className="size-5" />}
          <span aria-hidden="true">
            {uploading > 0 ? `Sending, ${uploading} left…` : "Choose files"}
          </span>
          <input
            ref={inputRef}
            id={fileId}
            type="file"
            multiple
            accept={ACCEPTED_FILES}
            disabled={uploading > 0}
            className="sr-only"
            onChange={(event) => void addFiles([...(event.target.files ?? [])])}
          />
        </label>
      </div>
      <form onSubmit={submitUrl} noValidate>
        <Label htmlFor={urlId}>Add a public web page</Label>
        <div className="mt-2 flex gap-2.5">
          <Input
            id={urlId}
            name="url"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://example.com/page…"
            className="min-w-0 flex-1"
          />
          <Button type="submit" variant="secondary" pending={page.isPending}>
            {page.isPending ? "Adding…" : "Add page"}
          </Button>
        </div>
      </form>
      {outcomes.map(({ key, variant, text }) => (
        <Alert key={key} variant={variant}>
          {text}
        </Alert>
      ))}
    </section>
  );
}

const FAILURES: Record<NonNullable<Source["failure"]>, string> = {
  no_text: "No text was found in it. If it's a scanned document, add the pages as images.",
  unreadable: "The file couldn't be read. It may be damaged or protected.",
  refused: "The AI provider declined to read it.",
  provider_not_configured:
    "The AI provider that reads this type isn't configured. Add its key to the environment.",
  provider_failed: "The AI provider didn't respond.",
  interrupted: "Processing was interrupted.",
};

type SourceItemProps = {
  source: Source;
  attached: boolean;
  /** No more sources can be attached. */
  full: boolean;
  onAttach: () => void;
  onDetach: () => void;
};

function SourceItem({ source, attached, full, onAttach, onDetach }: SourceItemProps) {
  const client = useQueryClient();
  const checkboxId = useId();
  const [confirming, setConfirming] = useState(false);
  const refresh = () => client.invalidateQueries({ queryKey: sourcesQuery.queryKey });

  const retry = useMutation({ mutationFn: () => retrySource(source.id), onSettled: refresh });
  const remove = useMutation({
    mutationFn: () => deleteSource(source.id),
    onSuccess: async () => {
      onDetach();
      await refresh();
    },
  });
  const failed = remove.isError || retry.isError;

  return (
    <li className="py-3.5">
      <div className="flex items-start gap-3">
        <input
          id={checkboxId}
          type="checkbox"
          checked={attached}
          disabled={!attached && (full || source.status === "failed")}
          onChange={() => (attached ? onDetach() : onAttach())}
          className="mt-1 size-4.5 shrink-0 accent-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
        />
        <div className="min-w-0 flex-1">
          <label htmlFor={checkboxId} className="block break-words font-semibold">
            {source.name}
          </label>
          <p className="mt-0.5 flex items-center gap-2 text-[0.9375rem] text-muted-foreground">
            {source.status === "processing" ? (
              <>
                <Spinner /> Processing…
              </>
            ) : null}
            {source.status === "ready" ? `Ready, added ${formatDateTime(source.createdAt)}` : null}
            {source.status === "failed" ? "Failed" : null}
          </p>
          {source.failure ? (
            <p className="mt-1 text-[0.9375rem] text-destructive text-pretty">
              {FAILURES[source.failure]}
            </p>
          ) : null}
          {confirming ? (
            <p className="mt-2 text-[0.9375rem] text-pretty">
              Delete this source? The experts will no longer use it.
            </p>
          ) : null}
          {source.status === "failed" && !confirming ? (
            <Button
              variant="outline"
              size="sm"
              className="mt-2.5"
              pending={retry.isPending}
              aria-label={`Try again: ${source.name}`}
              onClick={() => retry.mutate()}
            >
              Try again
            </Button>
          ) : null}
          {confirming ? (
            <div className="mt-2.5 flex flex-wrap gap-2">
              <Button
                variant="destructive"
                size="sm"
                pending={remove.isPending}
                onClick={() => remove.mutate()}
              >
                {remove.isPending ? "Deleting…" : "Delete source"}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            </div>
          ) : null}
          {failed ? (
            <Alert variant="error" className="mt-2">
              That didn't work. Check your connection and try again.
            </Alert>
          ) : null}
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Delete ${source.name}`}
          title="Delete"
          disabled={confirming}
          onClick={() => setConfirming(true)}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}
