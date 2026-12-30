import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Navigate, Outlet } from "react-router";
import { Brand } from "@/components/brand";
import { PageHeading } from "@/components/page-heading";
import { SkipLink } from "@/components/skip-link";
import { SplitPage } from "@/components/split-page";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { isUnauthorized, sessionQuery } from "@/features/auth/session/session";
import { SignOutButton } from "@/features/auth/session/sign-out-button";

/** Private area shell: every /app/* page renders only with a valid session. */
export function AppLayout() {
  const session = useQuery(sessionQuery);

  if (session.isPending) {
    return (
      <Shell>
        <title>Loading | chat-agents</title>
        <output className="flex items-center gap-3 text-muted-foreground">
          <Spinner />
          Loading your workspace…
        </output>
      </Shell>
    );
  }

  if (session.isError) {
    if (isUnauthorized(session.error)) {
      return <Navigate to="/auth/sign-in" replace />;
    }

    return (
      <SplitPage scene="empty">
        <title>Workspace unavailable | chat-agents</title>
        <PageHeading>Your workspace didn't load</PageHeading>
        <Alert variant="error" className="mt-5">
          We couldn't check your session. Check your connection and try again.
        </Alert>
        <Button size="lg" className="mt-7" onClick={() => void session.refetch()}>
          Try again
        </Button>
      </SplitPage>
    );
  }

  return (
    <Shell
      account={
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-4 gap-y-2">
          <span className="min-w-0 flex-1 truncate text-right text-[0.9375rem] text-muted-foreground">
            {session.data.email}
          </span>
          <SignOutButton />
        </div>
      }
    >
      <Outlet context={session.data} />
    </Shell>
  );
}

/** While the session loads, the same shell renders without the account, so nothing jumps. */
function Shell({ account, children }: { account?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center gap-4 px-5 py-2.5 sm:px-10">
          {/* On phones the symbol stands alone, leaving room for the email. */}
          <Brand nameClassName="max-sm:sr-only" />
          {account}
        </div>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-9 focus:outline-none sm:px-10 sm:py-14"
      >
        {children}
      </main>
    </div>
  );
}
