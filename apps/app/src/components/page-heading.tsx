import type { ComponentProps } from "react";

/** The h1 of a page. Pass tabIndex={-1} when a step change moves focus to it. */
export function PageHeading({ children, ...props }: Omit<ComponentProps<"h1">, "className">) {
  return (
    <h1
      className="font-display text-title text-balance break-words focus:outline-none lg:text-title-lg"
      {...props}
    >
      {children}
    </h1>
  );
}

/** Supporting text right below the heading. */
export function PageIntro({ children }: { children: ComponentProps<"p">["children"] }) {
  return <p className="mt-3 text-muted-foreground text-pretty">{children}</p>;
}
