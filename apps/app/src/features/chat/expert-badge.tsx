import type { Expert } from "./chat-api";

/** A nameplate on the table. The color never stands alone: the name is always inside it. */
export function ExpertBadge({ expert }: { expert: Pick<Expert, "name" | "color"> }) {
  return (
    <span
      className="inline-block rounded-md px-3 py-1 font-display text-[0.9375rem] font-semibold text-foreground"
      style={{ backgroundColor: `var(--${expert.color})` }}
    >
      {expert.name}
    </span>
  );
}
