import { CircleAlert } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type FormFieldProps = ComponentProps<"input"> & {
  name: string;
  label: string;
  hint?: string;
  error?: string;
  /** Control placed inside the right edge of the input. */
  trailing?: ReactNode;
};

export function fieldId(name: string) {
  return `field-${name}`;
}

export function FormField({
  name,
  label,
  hint,
  error,
  trailing,
  className,
  ...inputProps
}: FormFieldProps) {
  const id = fieldId(name);
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative mt-1.5">
        <Input
          id={id}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId ?? hintId}
          className={cn(trailing && "pr-20")}
          {...inputProps}
        />
        {trailing}
      </div>
      {error ? (
        <p id={errorId} className="mt-1.5 flex gap-1.5 text-[0.9375rem] leading-6 text-destructive">
          <CircleAlert aria-hidden="true" className="mt-1 size-4 shrink-0" />
          <span className="min-w-0">{error}</span>
        </p>
      ) : hint ? (
        <p id={hintId} className="mt-1.5 text-[0.9375rem] leading-6 text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
