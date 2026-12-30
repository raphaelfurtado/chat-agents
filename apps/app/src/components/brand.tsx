import { cn } from "@/lib/utils";

/** The table seen from above, with its four seats. Same drawing as public/favicon.svg. */
function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="size-8 shrink-0">
      <circle cx="16" cy="16" r="8" fill="#17324a" />
      <rect x="11" y="1" width="10" height="5" rx="2.5" fill="#d98aa8" />
      <rect x="11" y="26" width="10" height="5" rx="2.5" fill="#24577a" />
      <rect x="1" y="11" width="5" height="10" rx="2.5" fill="#6fa3c7" />
      <rect x="26" y="11" width="5" height="10" rx="2.5" fill="#6fa9a6" />
    </svg>
  );
}

export function Brand({ nameClassName }: { nameClassName?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <BrandMark />
      <span translate="no" className={cn("text-lg font-bold tracking-tight", nameClassName)}>
        chat-agents
      </span>
    </span>
  );
}
