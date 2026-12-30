import { CircleAlert, CircleCheck } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type AlertProps = {
  variant: "error" | "success";
  className?: string;
  children: ReactNode;
};

/** Page or form level message. Errors interrupt (role="alert"); successes wait (role="status"). */
export function Alert({ variant, className, children }: AlertProps) {
  const isError = variant === "error";
  const Icon = isError ? CircleAlert : CircleCheck;

  return (
    <div
      role={isError ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-left text-[0.9375rem] leading-6 text-pretty",
        isError ? "bg-destructive-surface text-destructive" : "bg-success-surface text-foreground",
        className,
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <span className="min-w-0 break-words">{children}</span>
    </div>
  );
}
