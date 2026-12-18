import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError, fieldErrorsFrom, postJson } from "@/lib/api-client";
import { SESSION_QUERY_KEY } from "../session/session";
import { FormField } from "../sign-up/form-field";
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
    <>
      <title>Choose a new password | chat-agents</title>
      <h1 className="text-3xl font-semibold tracking-tight text-balance">Choose a new password</h1>
      <p className="mt-2 text-[15px] text-muted-foreground text-pretty">
        After the change, every device signed in to your account is signed out.
      </p>

      <form ref={formRef} noValidate onSubmit={handleSubmit} className="mt-8 grid gap-5">
        <FormField
          name="password"
          label="New password"
          type="password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
          error={errors.password}
        />
        <FormField
          name="passwordConfirmation"
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          error={errors.passwordConfirmation}
        />

        {unexpectedError ? (
          <p
            role="alert"
            className="rounded-md border border-destructive/30 bg-soft-blush px-3 py-2 text-sm text-destructive"
          >
            {UNEXPECTED_ERROR_MESSAGE}
          </p>
        ) : null}

        <Button type="submit" size="lg" className="mt-1 w-full" disabled={resetPassword.isPending}>
          {resetPassword.isPending ? "Changing password…" : "Change password"}
        </Button>
      </form>
    </>
  );
}

function InvalidLink() {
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
        {INVALID_LINK_MESSAGE}
      </p>
      <p className="mt-3 text-[15px] text-muted-foreground text-pretty">
        Reset links work once and expire after 1 hour. Request a new one to choose your password.
      </p>
      <Link
        to="/auth/forgot-password"
        className={buttonVariants({ size: "lg", className: "mt-6" })}
      >
        Request a new link
      </Link>
    </>
  );
}
