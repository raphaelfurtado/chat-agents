import type { ReactNode } from "react";
import { Brand } from "./brand";
import { RoundTable, type TableScene } from "./round-table";
import { SkipLink } from "./skip-link";

type SplitPageProps = {
  scene: TableScene;
  /** Short line under the table, on large screens only. */
  caption?: string;
  children: ReactNode;
};

/**
 * Full-page layout for everything outside the workspace: content on the left, the table on the
 * right. On smaller screens the table becomes a band at the top, behind the brand.
 */
export function SplitPage({ scene, caption, children }: SplitPageProps) {
  return (
    <div className="relative min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <SkipLink />
      <div className="relative z-10 flex min-h-dvh flex-col px-5 pb-10 sm:px-10 lg:px-18 lg:py-10">
        <header className="flex h-44 items-start pt-5 sm:h-52 sm:pt-8 lg:h-auto lg:pt-0">
          <Brand />
        </header>
        <main
          id="main"
          tabIndex={-1}
          className="w-full max-w-md pt-9 focus:outline-none sm:mx-auto lg:mx-0 lg:my-auto lg:py-8"
        >
          {children}
        </main>
      </div>
      <aside className="absolute inset-x-0 top-0 h-44 overflow-hidden bg-secondary sm:h-52 lg:static lg:h-auto lg:overflow-visible">
        <div className="lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:items-center lg:justify-center lg:gap-4 lg:p-10">
          <RoundTable
            scene={scene}
            className="absolute -right-11 bottom-0 size-75 sm:right-0 sm:size-90 lg:static lg:size-auto lg:max-h-[70dvh] lg:w-full lg:max-w-160"
          />
          {caption ? (
            <p className="hidden max-w-[26em] text-center font-display text-caption text-balance lg:block">
              {caption}
            </p>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
