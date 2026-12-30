import { useQuery } from "@tanstack/react-query";
import { ArrowUp, ChevronDown, Plus, Square, X } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { type Source, sourcesQuery } from "@/features/sources/sources-api";
import { type ChangeIds, SourcesPanel } from "@/features/sources/sources-panel";
import { cn } from "@/lib/utils";
import { type Expert, MAX_MESSAGE_CHARACTERS } from "./chat-api";

type ComposerProps = {
  experts: Expert[];
  expertId: string;
  onChangeExpert: (id: string) => void;
  attachedIds: string[];
  onChangeAttached: (change: ChangeIds) => void;
  /** Resolves to `true` when the message was accepted, and the field can be cleared. */
  onSend: (text: string) => Promise<boolean>;
  sending: boolean;
  /** Present while the expert answers: the send button becomes a stop button. */
  onStop?: (() => void) | undefined;
  stopping?: boolean;
  error: string | null;
  /** Extra action at the end of the first row. */
  action?: ReactNode;
};

/** The bar at the bottom of the chat, and the floating button that opens the sources. */
export function Composer({
  experts,
  expertId,
  onChangeExpert,
  attachedIds,
  onChangeAttached,
  onSend,
  sending,
  onStop,
  stopping = false,
  error,
  action,
}: ComposerProps) {
  const [text, setText] = useState("");
  const textId = useId();
  const expertSelectId = useId();
  const hintId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { data: sources } = useQuery(sourcesQuery);

  const attached = attachedIds.flatMap((id) => sources?.find((source) => source.id === id) ?? []);
  const notReady = attached.find(({ status }) => status !== "ready");
  const characters = text.trim().length;
  const tooLong = characters > MAX_MESSAGE_CHARACTERS;
  const expert = experts.find(({ id }) => id === expertId);
  const canSend = characters > 0 && !tooLong && !notReady && !sending && !onStop;

  async function send() {
    if (canSend && (await onSend(text.trim()))) setText("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter also confirms a word in Asian keyboards, and that must not send the message.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void send();
  }

  return (
    <div
      data-composer
      className="sticky bottom-0 z-10 -mx-5 border-t border-border bg-card px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:mx-0 sm:w-[min(100%+2.5rem,47.5rem)] sm:self-center sm:rounded-t-xl sm:border-x"
    >
      <Button
        size="icon"
        aria-label="Add sources"
        title="Add sources"
        className="absolute right-5 bottom-full mb-4 size-12 rounded-xl shadow-md"
        onClick={() => dialogRef.current?.showModal()}
      >
        <Plus aria-hidden="true" className="size-6!" />
      </Button>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        {error ? <Alert variant="error">{error}</Alert> : null}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="relative min-w-0 flex-1 sm:flex-none">
            <label htmlFor={expertSelectId} className="sr-only">
              Expert
            </label>
            <select
              id={expertSelectId}
              value={expertId}
              onChange={(event) => onChangeExpert(event.target.value)}
              style={{ backgroundColor: expert ? `var(--${expert.color})` : undefined }}
              className="h-10 w-full truncate pointer-coarse:h-11 appearance-none rounded-lg border border-foreground/40 bg-card pr-10 pl-4 font-display font-semibold text-foreground transition-colors hover:border-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              {experts.map(({ id, name }) => (
                <option key={id} value={id} className="bg-card font-sans">
                  {name}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-4 my-auto size-4"
            />
          </div>
          <p className="order-last min-w-0 basis-full text-[0.9375rem] text-muted-foreground empty:hidden sm:order-none sm:flex-1 sm:basis-0">
            {scopeOf(attached, sources)}
          </p>
          {action}
        </div>
        {attached.length > 0 ? (
          <ul aria-label="Sources used in this chat" className="flex flex-wrap gap-2">
            {attached.map((source) => (
              <AttachedSource
                key={source.id}
                source={source}
                onDetach={() => onChangeAttached((ids) => ids.filter((id) => id !== source.id))}
              />
            ))}
          </ul>
        ) : null}
        <div className="flex items-end gap-2 rounded-xl border border-input bg-card p-2 transition-colors hover:border-foreground has-[textarea:focus-visible]:border-ring has-[textarea:focus-visible]:ring-2 has-[textarea:focus-visible]:ring-ring has-[textarea[aria-invalid]]:border-destructive">
          <label htmlFor={textId} className="sr-only">
            Message
          </label>
          <textarea
            id={textId}
            name="message"
            rows={2}
            autoComplete="off"
            value={text}
            placeholder="Ask a question…"
            aria-invalid={tooLong || undefined}
            aria-describedby={hintId}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={handleKeyDown}
            className="field-sizing-content max-h-48 min-h-16 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-base leading-6 placeholder:text-muted-foreground focus-visible:outline-none"
          />
          {onStop ? (
            <Button
              variant="secondary"
              size="icon"
              aria-label="Stop answer"
              title="Stop answer"
              disabled={stopping}
              onClick={onStop}
              type="button"
            >
              {stopping ? <Spinner /> : <Square aria-hidden="true" className="fill-current" />}
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon"
              aria-label="Send message"
              title="Send message"
              disabled={!canSend}
            >
              {sending ? <Spinner /> : <ArrowUp aria-hidden="true" className="size-5!" />}
            </Button>
          )}
        </div>
        <output
          id={hintId}
          className={cn(
            "block text-[0.9375rem] empty:hidden",
            tooLong ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {hintFor(tooLong, characters, notReady)}
        </output>
      </form>
      <SourcesPanel
        dialogRef={dialogRef}
        attachedIds={attached.map(({ id }) => id)}
        onChangeAttached={onChangeAttached}
      />
    </div>
  );
}

function scopeOf(attached: Source[], sources: Source[] | undefined): string {
  if (!sources) return "";
  if (attached.length > 0) {
    return attached.length === 1
      ? "Using only this source"
      : `Using only these ${attached.length} sources`;
  }
  const ready = sources.filter(({ status }) => status === "ready").length;
  if (ready === 0) return "No sources yet";
  return ready === 1 ? "Using your only source" : `Using all your ${ready} sources`;
}

function hintFor(tooLong: boolean, characters: number, notReady: Source | undefined): string {
  if (tooLong) {
    const extra = (characters - MAX_MESSAGE_CHARACTERS).toLocaleString("en-US");
    return `Your message is ${extra} characters over the limit of 10,000.`;
  }
  if (notReady?.status === "processing") {
    return `You can send when ${notReady.name} is ready.`;
  }
  return notReady ? `${notReady.name} failed. Remove it or try it again to send.` : "";
}

function AttachedSource({ source, onDetach }: { source: Source; onDetach: () => void }) {
  return (
    <li className="flex max-w-full items-center gap-2 rounded-lg bg-secondary pl-4 text-[0.9375rem]">
      {source.status === "processing" ? <Spinner /> : null}
      <span className="min-w-0 truncate">{source.name}</span>
      <button
        type="button"
        aria-label={`Stop using ${source.name}`}
        onClick={onDetach}
        className="grid size-9 shrink-0 pointer-coarse:size-11 place-items-center rounded-lg transition-colors hover:bg-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </li>
  );
}
