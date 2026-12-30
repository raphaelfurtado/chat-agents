import { Download } from "lucide-react";
import { memo } from "react";
import { CopyButton } from "@/components/copy-button";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { formatInstant } from "@/lib/format";
import type { Answer, Citation, Expert } from "./chat-api";
import { ExpertBadge } from "./expert-badge";
import { Markdown } from "./markdown";

const FAILURES: Record<NonNullable<Answer["failure"]>, string> = {
  provider_not_configured:
    "The AI provider isn't configured. Add its key to the environment and try again.",
  provider_failed: "The answer didn't arrive. Your question is saved, so you can try again.",
  refused: "The AI provider declined to answer this. Try asking in a different way.",
  media_not_configured:
    "The provider that creates images and videos isn't configured. Add its key to the environment and try again.",
  media_failed: "The image or video couldn't be created. Try again.",
  media_refused:
    "The provider declined to create this image or video. Try describing something different.",
};

type AnswerViewProps = {
  answer: Answer;
  expert: Pick<Expert, "name" | "color">;
  /** Present only on the last answer, the one that can be generated again. */
  onRetry?: (() => void) | undefined;
  retrying?: boolean;
};

/** One answer: who gave it, the text, its media and the sources it mentions. */
export const AnswerView = memo(function AnswerView({
  answer,
  expert,
  onRetry,
  retrying = false,
}: AnswerViewProps) {
  const { status, text, failure, citations, media, pendingMedia } = answer;
  const streaming = status === "streaming";

  return (
    <article aria-label={`Answer from ${expert.name}`} aria-busy={streaming}>
      <ExpertBadge expert={expert} />
      <div className="mt-3 space-y-4">
        {text ? <Markdown>{text}</Markdown> : null}
        {streaming ? <Progress pendingMedia={pendingMedia} started={text !== ""} /> : null}
        {media.map((item) => (
          <MediaView key={item.id} media={item} />
        ))}
        {citations.length > 0 && !streaming ? <Citations citations={citations} /> : null}
        {status === "interrupted" ? (
          <p className="text-muted-foreground">This answer was stopped before the end.</p>
        ) : null}
        {failure ? <Alert variant="error">{FAILURES[failure]}</Alert> : null}
        {text && !streaming ? (
          <div className="-ml-2">
            <CopyButton subject="answer" getText={() => text} />
          </div>
        ) : null}
        {onRetry && (failure || status === "interrupted") ? (
          <Button variant="outline" size="sm" pending={retrying} onClick={onRetry}>
            Try again
          </Button>
        ) : null}
      </div>
    </article>
  );
});

function Progress({
  pendingMedia,
  started,
}: {
  pendingMedia: Answer["pendingMedia"];
  started: boolean;
}) {
  if (started && !pendingMedia) return null;

  return (
    <p className="flex items-center gap-3 text-muted-foreground">
      <Spinner />
      {pendingMedia
        ? `Creating the ${pendingMedia}. This can take a few minutes…`
        : "Reading your question…"}
    </p>
  );
}

function MediaView({ media }: { media: Answer["media"][number] }) {
  const address = `/api/v1/media/${media.id}`;
  const extension = media.mimeType.split("/")[1] ?? media.kind;

  return (
    <figure>
      {media.kind === "image" ? (
        <img
          src={address}
          alt={media.altText}
          className="max-h-[32rem] max-w-full rounded-lg border border-border bg-muted"
        />
      ) : (
        // Generated clips have no caption track; the description is right below.
        // oxlint-disable-next-line jsx-a11y/media-has-caption
        <video
          src={address}
          controls
          preload="metadata"
          aria-label={media.altText}
          className="aspect-video w-full rounded-lg border border-border bg-muted"
        />
      )}
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <span className="min-w-0 flex-1 text-[0.9375rem] text-muted-foreground">
          {media.altText}
        </span>
        <a
          href={address}
          download={`${media.kind}-${media.id.slice(0, 8)}.${extension}`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <Download aria-hidden="true" />
          Download {media.kind}
        </a>
      </figcaption>
    </figure>
  );
}

function locationOf({ page, startSeconds }: Citation): string {
  if (page !== null) return `, page ${page}`;
  return startSeconds === null ? "" : `, at ${formatInstant(startSeconds)}`;
}

function Citations({ citations }: { citations: Citation[] }) {
  return (
    <section aria-label="Sources of this answer" className="border-l-2 border-input pl-4">
      <p className="text-[0.9375rem] font-semibold">Sources</p>
      <ul className="mt-1 space-y-1 text-[0.9375rem]">
        {citations.map((citation) => (
          <li key={citation.number} className="flex gap-2">
            <span className="tabular-nums">[{citation.number}]</span>
            <span className="min-w-0 break-words">
              {citation.sourceName}
              {locationOf(citation)}
              {citation.removed ? (
                <span className="text-muted-foreground"> (source removed)</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
