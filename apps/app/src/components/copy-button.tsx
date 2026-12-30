import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type CopyButtonProps = {
  /** What the button copies, as in "Copy answer". */
  subject: string;
  /** Read on click, so the text can come from the page. */
  getText: () => string;
};

const FEEDBACK_MILLIS = 2_000;

/** Copies in one click and says, also to screen readers, whether it worked. */
export function CopyButton({ subject, getText }: CopyButtonProps) {
  const [outcome, setOutcome] = useState<"copied" | "failed" | null>(null);

  useEffect(() => {
    if (!outcome) return undefined;
    const timer = setTimeout(() => setOutcome(null), FEEDBACK_MILLIS);
    return () => clearTimeout(timer);
  }, [outcome]);

  async function copy() {
    try {
      // Missing outside HTTPS and localhost, which also counts as a failure.
      await navigator.clipboard.writeText(getText());
      setOutcome("copied");
    } catch {
      setOutcome("failed");
    }
  }

  return (
    <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Copy ${subject}`}
        title={`Copy ${subject}`}
        className="size-9 pointer-coarse:size-11"
        onClick={() => void copy()}
      >
        {outcome === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </Button>
      <output>
        {outcome === "copied" ? "Copied" : null}
        {outcome === "failed" ? "Couldn't copy" : null}
      </output>
    </span>
  );
}
