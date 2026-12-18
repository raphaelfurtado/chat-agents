import { useQuery } from "@tanstack/react-query";
import { Navigate, Outlet, useLocation } from "react-router";
import { isSessionRedirectExempt, sessionQuery } from "./session/session";

const EXPERTS = [
  { role: "CEO", name: "CEO expert", focus: "Strategy and the full picture of your business" },
  { role: "CMO", name: "CMO expert", focus: "Marketing plans grounded in your own data" },
  { role: "CTO", name: "CTO expert", focus: "Technology decisions with real context" },
];

function Wordmark() {
  return (
    <span translate="no" className="text-lg font-semibold tracking-tight">
      chat-agents
    </span>
  );
}

/**
 * Public auth pages. A signed-in person is sent to /app, except on the token pages listed in
 * SESSION_REDIRECT_EXEMPT_PATHS. The check never blocks rendering: signed-out visitors (the
 * common case) see the page right away.
 */
export function AuthLayout() {
  const { pathname } = useLocation();
  const exempt = isSessionRedirectExempt(pathname);
  const session = useQuery({ ...sessionQuery, enabled: !exempt });

  if (!exempt && session.isSuccess) {
    return <Navigate to="/app" replace />;
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="hidden bg-linear-to-br from-mint-cream to-alice-blue px-12 py-10 lg:flex lg:flex-col">
        <Wordmark />
        <div className="my-auto max-w-sm">
          <p className="text-2xl font-semibold tracking-tight text-balance">
            Experts that work like part of your team.
          </p>
          <ul className="mt-8 grid gap-5">
            {EXPERTS.map((expert) => (
              <li key={expert.role} className="flex items-start gap-4">
                <span
                  aria-hidden="true"
                  className="grid size-11 shrink-0 place-items-center rounded-full bg-petal-frost text-sm font-semibold"
                >
                  {expert.role}
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{expert.name}</span>
                  <span className="block text-sm text-muted-foreground">{expert.focus}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-muted-foreground text-pretty">
          They answer with context from the tools your company already uses.
        </p>
      </aside>

      <main
        id="main"
        className="flex min-h-screen flex-col px-6 py-8 sm:px-10 lg:min-h-0 lg:justify-center lg:px-16"
      >
        <div className="lg:hidden">
          <Wordmark />
        </div>
        <div className="mt-10 w-full max-w-md lg:mt-0">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
