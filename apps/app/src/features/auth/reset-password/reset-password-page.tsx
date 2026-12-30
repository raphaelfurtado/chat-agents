import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { PageHeading, PageIntro } from "@/components/page-heading";
import { SplitPage } from "@/components/split-page";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError, fieldErrorsFrom, postJson } from "@/lib/api-client";
import { SESSION_QUERY_KEY } from "../session/session";
import { PasswordField } from "../password-field";
import { PASSWORD_MIN_LENGTH } from "../sign-up/sign-up-schema";
import {
  RESET_PASSWORD_FIELDS,
  type ResetPasswordField,
  type ResetPasswordValues,
  validateResetPassword,
} from "./reset-password-schema";

type FieldErrors = Partial<Record<ResetPasswordField, string>>;

/** Navigation state read by the sign-in page to confirm the change. */
export type PasswordResetNavigationState = { passwordReset: true };

const INVALID_LINK_MESSAGE = "This password reset link is invalid or has expired.";
const UNEXPECTED_ERROR_MESSAGE =
  "We couldn't change your password right now. Check your connection and try again.";

function focusFirstError(form: HTMLFormElement | null, errors: FieldErrors) {
  const field = RESET_PASSWORD_FIELDS.find((name) => errors[name]);
  const element = field ? form?.elements.namedItem(field) : null;

  if (element instanceof HTMLInputElement) {
    element.focus();
  }
}

/** A 400 without password field errors means the token was rejected. */
function isInvalidLink(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.status !== 400) {
    return false;
  }

  const fieldErrors = fieldErrorsFrom(error);
  return !fieldErrors || "token" in fieldErrors;
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const resetPassword = useMutation({
    mutationFn: (values: ResetPasswordValues) =>
      postJson("/api/v1/auth/reset-password", { token, ...values }),
    onSuccess: () => {
      // Every session was revoked: drop any cached one before showing the sign-in page.
      queryClient.removeQueries({ queryKey: SESSION_QUERY_KEY });
      const state: PasswordResetNavigationState = { passwordReset: true };
      void navigate("/auth/sign-in", { replace: true, state });
    },
    onError: (error) => {
      const apiErrors = isInvalidLink(error) ? null : fieldErrorsFrom(error);

      if (apiErrors) {
        setErrors(apiErrors);
        focusFirstError(formRef.current, apiErrors);
      }
    },
  });

  if (!token || (resetPassword.isError && isInvalidLink(resetPassword.error))) {
    return <InvalidLink />;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const values: ResetPasswordValues = {
      password: String(data.get("password") ?? ""),
      passwordConfirmation: String(data.get("passwordConfirmation") ?? ""),
    };
    const validationErrors = validateResetPassword(values);

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      focusFirstError(event.currentTarget, validationErrors);
      return;
    }

    setErrors({});
    resetPassword.mutate(values);
  }

  const unexpectedError = resetPassword.isError && !fieldErrorsFrom(resetPassword.error);

  return (
    <SplitPage
      scene="open"
      caption="Bring a decision to the table. Your experts answer with your company's own data."
    >
      <title>Choose a new password | chat-agents</title>
      <PageHeading>Choose a new password</PageHeading>
      <PageIntro>After the change, every device signed in to your account is signed out.</PageIntro>

      <form ref={formRef} noValidate onSubmit={handleSubmit} className="mt-8 grid gap-5">
        <PasswordField
          name="password"
          label="New password"
          toggleName="new password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
          error={errors.password}
        />
        <PasswordField
          name="passwordConfirmation"
          label="Confirm new password"
          toggleName="password confirmation"
          autoComplete="new-password"
          error={errors.passwordConfirmation}
        />

        {unexpectedError ? <Alert variant="error">{UNEXPECTED_ERROR_MESSAGE}</Alert> : null}

        <Button type="submit" size="lg" className="mt-2 w-full" pending={resetPassword.isPending}>
          {resetPassword.isPending ? "Changing password…" : "Change password"}
        </Button>
      </form>
    </SplitPage>
  );
}

function InvalidLink() {
  return (
    <SplitPage scene="empty" caption="A new link brings you back to the table.">
      <title>This link can't be used | chat-agents</title>
      <PageHeading>This link can't be used</PageHeading>
      <Alert variant="error" className="mt-5">
        {INVALID_LINK_MESSAGE}
      </Alert>
      <p className="mt-4 text-muted-foreground text-pretty">
        Reset links work once and expire after 1 hour. Request a new one to choose your password.
      </p>
      <Link
        to="/auth/forgot-password"
        className={buttonVariants({ size: "lg", className: "mt-7" })}
      >
        Request a new link
      </Link>
    </SplitPage>
  );
}
