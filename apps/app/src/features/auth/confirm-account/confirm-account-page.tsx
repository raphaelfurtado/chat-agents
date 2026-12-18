import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { buttonVariants } from "@/components/ui/button";
import { ApiError, postJson } from "@/lib/api-client";
import { SESSION_QUERY_KEY, type SessionUser } from "../session/session";

const INVALID_LINK_MESSAGE = "This confirmation link is invalid or has expired.";
const UNEXPECTED_ERROR_MESSAGE =
  "We couldn't confirm your account right now. Open the link from your email again in a moment.";

export function ConfirmAccountPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const requested = useRef(false);

  const confirm = useMutation({
    mutationFn: (value: string) =>
      postJson<SessionUser>("/api/v1/auth/confirm-account", { token: value }),
    onSuccess: (user) => {
      queryClient.setQueryData(SESSION_QUERY_KEY, user);
      void navigate("/app", { replace: true });
    },
  });
  const { mutate } = confirm;

  useEffect(() => {
    // Tokens are single use: never send the same link twice (e.g. StrictMode re-running effects).
    if (!token || requested.current) {
      return;
    }

    requested.current = true;
    mutate(token);
  }, [token, mutate]);

  if (!token || confirm.isError) {
    const invalidLink =
      !token || (confirm.error instanceof ApiError && confirm.error.status === 400);

    return (
      <ConfirmationFailed message={invalidLink ? INVALID_LINK_MESSAGE : UNEXPECTED_ERROR_MESSAGE} />
    );
  }

  return (
    <>
      <title>Confirming your account | chat-agents</title>
      <h1 className="text-3xl font-semibold tracking-tight text-balance">Confirm your account</h1>
      <output className="mt-3 flex items-center gap-3 text-[15px] text-muted-foreground">
        <span
          aria-hidden="true"
          className="size-4 shrink-0 animate-spin rounded-full border-2 border-powder-blue border-t-ring motion-reduce:animate-none"
        />
        Confirming your account…
      </output>
    </>
  );
}

function ConfirmationFailed({ message }: { message: string }) {
  return (
    <>
      <title>This link can't be used | chat-agents</title>
      <h1 className="text-3xl font-semibold tracking-tight text-balance">
        This link can't be used
      </h1>
      <p
        role="alert"
        className="mt-4 rounded-md border border-destructive/30 bg-soft-blush px-3 py-2 text-sm text-destructive"
      >
        {message}
      </p>
      <p className="mt-3 text-[15px] text-muted-foreground text-pretty">
        Confirmation links work once and expire after 24 hours. Sign up again to get a new one.
      </p>
      <Link to="/auth/sign-up" className={buttonVariants({ size: "lg", className: "mt-6" })}>
        Sign up again
      </Link>
    </>
  );
}
