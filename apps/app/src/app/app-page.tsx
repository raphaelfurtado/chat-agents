import type { ReactNode } from "react";
import { RoundTable, type TableScene } from "@/components/round-table";

type AppPageProps = {
  scene: TableScene;
  /** Name on the person's seat. */
  name?: string;
  children: ReactNode;
};

/** Workspace page with the table beside the content (below it on smaller screens). */
export function AppPage({ scene, name, children }: AppPageProps) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,27.5rem)] lg:gap-16">
      <div className="min-w-0">{children}</div>
      <RoundTable scene={scene} surface="page" name={name} className="mx-auto w-full max-w-110" />
    </div>
  );
}
