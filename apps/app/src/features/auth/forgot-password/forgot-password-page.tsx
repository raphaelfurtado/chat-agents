import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { PageHeading, PageIntro } from "@/components/page-heading";
import { SplitPage } from "@/components/split-page";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextLink } from "@/components/ui/text-link";
import { fieldErrorsFrom, postJson } from "@/lib/api-client";
import { FormField } from "../form-field";
import { type ForgotPasswordValues, validateForgotPassword } from "./forgot-password-schema";

function BackToSignIn() {
  return (
    <p className="mt-7">
      <TextLink to="/auth/sign-in">Back to sign in</TextLink>
    </p>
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
    <SplitPage
      scene="open"
      caption="Bring a decision to the table. Your experts answer with your company's own data."
    >
      <title>Forgot your password? | chat-agents</title>
      <PageHeading>Forgot your password?</PageHeading>
      <PageIntro>
        Enter the email you use for chat-agents and we'll send you a link to choose a new password.
      </PageIntro>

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
          <Alert variant="error">
            We couldn't send the reset link right now. Check your connection and try again.
          </Alert>
        ) : null}

        <Button type="submit" size="lg" className="mt-2 w-full" pending={requestReset.isPending}>
          {requestReset.isPending ? "Sending reset link…" : "Send reset link"}
        </Button>
      </form>

      <BackToSignIn />
    </SplitPage>
  );
}

function CheckYourEmail() {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <SplitPage scene="mail" caption="Open the link on any device to continue.">
      <title>Check your email | chat-agents</title>
      <PageHeading ref={headingRef} tabIndex={-1}>
        Check your email
      </PageHeading>
      <output className="mt-4 block text-pretty">
        If an account exists for this email, you will receive a reset link.
      </output>
      <p className="mt-3 text-muted-foreground text-pretty">
        The link expires in 1 hour. If it doesn't arrive in a few minutes, check your spam folder or
        request a new one.
      </p>
      <BackToSignIn />
    </SplitPage>
  );
}
