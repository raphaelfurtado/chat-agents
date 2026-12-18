import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Button, buttonVariants } from "@/components/ui/button";
import { fieldErrorsFrom, postJson } from "@/lib/api-client";
import { FormField } from "../sign-up/form-field";
import { type ForgotPasswordValues, validateForgotPassword } from "./forgot-password-schema";

// Spec 003 delivers this page; the link is already in place.
const SIGN_IN_PATH = "/auth/sign-in";

function BackToSignIn() {
  return (
    <Link
      to={SIGN_IN_PATH}
      className={buttonVariants({ variant: "link", className: "mt-6 h-auto px-0" })}
    >
      Back to sign in
    </Link>
  );
}

export function ForgotPasswordPage() {
  const emailRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | undefined>();
  const [sent, setSent] = useState(false);

  const requestReset = useMutation({
    mutationFn: (values: ForgotPasswordValues) => postJson("/api/v1/auth/forgot-password", values),
    onSuccess: () => setSent(true),
    onError: (apiError) => {
      const message = fieldErrorsFrom(apiError)?.email;

      if (message) {
        setError(message);
        emailRef.current?.focus();
      }
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "");
    const validation = validateForgotPassword(email);

    if (!validation.success) {
      setError(validation.error);
      emailRef.current?.focus();
      return;
    }

    setError(undefined);
    requestReset.mutate(validation.values);
  }

  if (sent) {
    return <CheckYourEmail />;
  }

  const unexpectedError = requestReset.isError && !fieldErrorsFrom(requestReset.error);

  return (
    <>
      <title>Forgot your password? | chat-agents</title>
      <h1 className="text-3xl font-semibold tracking-tight text-balance">Forgot your password?</h1>
      <p className="mt-2 text-[15px] text-muted-foreground text-pretty">
        Enter the email you use for chat-agents and we'll send you a link to choose a new password.
      </p>

      <form noValidate onSubmit={handleSubmit} className="mt-8 grid gap-5">
        <FormField
          ref={emailRef}
          name="email"
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          placeholder="you@company.com…"
          error={error}
        />

        {unexpectedError ? (
          <p
            role="alert"
            className="rounded-md border border-destructive/30 bg-soft-blush px-3 py-2 text-sm text-destructive"
          >
            We couldn't send the reset link right now. Check your connection and try again.
          </p>
        ) : null}

        <Button type="submit" size="lg" className="mt-1 w-full" disabled={requestReset.isPending}>
          {requestReset.isPending ? "Sending reset link…" : "Send reset link"}
        </Button>
      </form>

      <BackToSignIn />
    </>
  );
}

function CheckYourEmail() {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <>
      <title>Check your email | chat-agents</title>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-3xl font-semibold tracking-tight text-balance focus:outline-none"
      >
        Check your email
      </h1>
      <output className="mt-3 block text-[15px] text-pretty">
        If an account exists for this email, you will receive a reset link.
      </output>
      <p className="mt-3 text-[15px] text-muted-foreground text-pretty">
        The link expires in 1 hour. If it doesn't arrive in a few minutes, check your spam folder or
        request a new one.
      </p>
      <BackToSignIn />
    </>
  );
}
