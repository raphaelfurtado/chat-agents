import { useQuery } from "@tanstack/react-query";
import { Navigate, Outlet, useLocation } from "react-router";
import { isSessionRedirectExempt, sessionQuery } from "./session/session";

/**
 * Public auth pages. A signed-in person is sent to /app, except on the token pages listed in
 * SESSION_REDIRECT_EXEMPT_PATHS. The check never blocks rendering: signed-out visitors (the
 * common case) see the page right away. Each page brings its own SplitPage, because the scene on
 * the table changes with the step.
 */
export function AuthLayout() {
  const { pathname } = useLocation();
  const exempt = isSessionRedirectExempt(pathname);
  const session = useQuery({ ...sessionQuery, enabled: !exempt });

  if (!exempt && session.isSuccess) {
    return <Navigate to="/app" replace />;
  }

  return <Outlet />;
}
