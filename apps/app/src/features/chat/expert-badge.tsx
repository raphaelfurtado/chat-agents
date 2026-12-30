import type { Expert } from "./chat-api";

/** The color never stands alone: the name is always inside it. */
export function ExpertBadge({ expert }: { expert: Pick<Expert, "name" | "color"> }) {
  return (
    <span
      className="inline-block rounded-full px-3 py-1 text-sm font-bold text-foreground"
      style={{ backgroundColor: `var(--${expert.color})` }}
    >
      {expert.name}
    </span>
  );
}
