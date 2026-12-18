import { useQuery } from "@tanstack/react-query";
import { Navigate, Outlet } from "react-router";
import { Button } from "@/components/ui/button";
import { isUnauthorized, sessionQuery } from "@/features/auth/session/session";
import { SignOutButton } from "@/features/auth/session/sign-out-button";

/** Private area shell: every /app/* page renders only with a valid session. */
export function AppLayout() {
  const session = useQuery(sessionQuery);

  if (session.isPending) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <output className="text-[15px] text-muted-foreground">Loading your workspace…</output>
      </main>
    );
  }

  if (session.isError) {
    if (isUnauthorized(session.error)) {
      return <Navigate to="/auth/sign-in" replace />;
    }

    return (
      <main className="flex min-h-screen flex-col items-start justify-center gap-4 px-6 sm:px-10 lg:px-16">
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-soft-blush px-3 py-2 text-sm text-destructive"
        >
          We couldn't check your session. Check your connection and try again.
        </p>
        <Button onClick={() => void session.refetch()}>Try again</Button>
      </main>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-linear-to-r from-mint-cream to-alice-blue">
        <div className="mx-auto flex min-h-14 max-w-5xl items-center justify-between gap-4 px-6 py-2 sm:px-10">
          <span translate="no" className="text-lg font-semibold tracking-tight">
            chat-agents
          </span>
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1">
            <span className="min-w-0 max-w-[45vw] truncate text-sm text-muted-foreground sm:max-w-xs">
              {session.data.email}
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-5xl px-6 py-10 sm:px-10 sm:py-14">
        <Outlet context={session.data} />
      </main>
    </div>
  );
}
