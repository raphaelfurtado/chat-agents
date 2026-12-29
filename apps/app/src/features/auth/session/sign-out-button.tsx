import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { postJson } from "@/lib/api-client";
import { isUnauthorized, SESSION_QUERY_KEY } from "./session";

/** Ends the session and returns to /auth/sign-in. A 401 means the session already ended. */
export function SignOutButton() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const signOut = useMutation({
    mutationFn: () => postJson<null>("/api/v1/auth/sign-out", {}),
    onSettled: (_data, error) => {
      if (error && !isUnauthorized(error)) {
        return;
      }

      // Drop the cached person first, so /auth/* does not send them back to /app.
      queryClient.removeQueries({ queryKey: SESSION_QUERY_KEY });
      void navigate("/auth/sign-in", { replace: true });
    },
  });

  const failed = signOut.isError && !isUnauthorized(signOut.error);

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        pending={signOut.isPending}
        onClick={() => signOut.mutate()}
      >
        {signOut.isPending ? "Signing out…" : "Sign out"}
      </Button>
      {failed ? (
        <Alert variant="error" className="basis-full">
          We couldn't sign you out. Check your connection and try again.
        </Alert>
      ) : null}
    </>
  );
}
