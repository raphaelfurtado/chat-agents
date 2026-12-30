import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { PageHeading } from "@/components/page-heading";
import { SplitPage } from "@/components/split-page";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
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
    <SplitPage scene="joining" caption="Your seat is almost ready.">
      <title>Confirming your account | chat-agents</title>
      <PageHeading>Confirm your account</PageHeading>
      <output className="mt-4 flex items-center gap-3 text-muted-foreground">
        <Spinner />
        Confirming your account…
      </output>
    </SplitPage>
  );
}

function ConfirmationFailed({ message }: { message: string }) {
  return (
    <SplitPage scene="empty" caption="A new link brings you back to the table.">
      <title>This link can't be used | chat-agents</title>
      <PageHeading>This link can't be used</PageHeading>
      <Alert variant="error" className="mt-5">
        {message}
      </Alert>
      <p className="mt-4 text-muted-foreground text-pretty">
        Confirmation links work once and expire after 24 hours. Sign up again to get a new one.
      </p>
      <Link to="/auth/sign-up" className={buttonVariants({ size: "lg", className: "mt-7" })}>
        Sign up again
      </Link>
    </SplitPage>
  );
}
