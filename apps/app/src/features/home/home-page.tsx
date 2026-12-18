import { useOutletContext } from "react-router";
import type { SessionUser } from "@/features/auth/session/session";

export function HomePage() {
  const user = useOutletContext<SessionUser>();

  return (
    <>
      <title>Home | chat-agents</title>
      <h1 className="text-3xl font-semibold tracking-tight text-balance break-words">
        Welcome, {user.firstName}
      </h1>
      <p className="mt-2 max-w-prose text-[15px] text-muted-foreground text-pretty">
        Your account is confirmed and you're signed in.
      </p>
    </>
  );
}
