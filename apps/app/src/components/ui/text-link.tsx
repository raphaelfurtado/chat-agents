import { Link, type LinkProps } from "react-router";
import { cn } from "@/lib/utils";

/** Inline navigation link. For the main action of a page, use buttonVariants on a Link. */
export function TextLink({ className, ...props }: LinkProps) {
  return (
    <Link
      className={cn(
        "rounded-sm font-semibold text-primary underline underline-offset-4 transition-colors hover:text-primary-hover hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
      {...props}
    />
  );
}
