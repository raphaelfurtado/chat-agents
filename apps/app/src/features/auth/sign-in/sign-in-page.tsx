import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError, fieldErrorsFrom, postJson } from "@/lib/api-client";
import { SESSION_QUERY_KEY, type SessionUser } from "../session/session";
import { FormField } from "../sign-up/form-field";
import {
  SIGN_IN_FIELDS,
  type SignInField,
  type SignInValues,
  validateSignIn,
} from "./sign-in-schema";

type FieldErrors = Partial<Record<SignInField, string>>;

const UNEXPECTED_ERROR_MESSAGE =
  "We couldn't sign you in right now. Check your connection and try again.";

function focusFirstError(form: HTMLFormElement | null, errors: FieldErrors) {
  const field = SIGN_IN_FIELDS.find((name) => errors[name]);
  const element = field ? form?.elements.namedItem(field) : null;

  if (element instanceof HTMLInputElement) {
    element.focus();
  }
}

/** 401 (wrong credentials) and 403 (unconfirmed account) carry a message meant for the person. */
function signInErrorMessage(error: unknown): string {
  if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
    const message = (error.body as { message?: unknown } | null)?.message;

    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }

  return UNEXPECTED_ERROR_MESSAGE;
}

/** Set by the reset password page after a successful change. */
function hasPasswordResetState(state: unknown): boolean {
  return (state as { passwordReset?: unknown } | null)?.passwordReset === true;
}

export function SignInPage() {
  const formRef = useRef<HTMLFormElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const passwordReset = hasPasswordResetState(useLocation().state);

  const signIn = useMutation({
    mutationFn: (values: SignInValues) => postJson<SessionUser>("/api/v1/auth/sign-in", values),
    onSuccess: (user) => {
      queryClient.setQueryData(SESSION_QUERY_KEY, user);
      void navigate("/app", { replace: true });
    },
    onError: (error) => {
      const apiErrors = fieldErrorsFrom(error);

      if (apiErrors) {
        setErrors(apiErrors);
        focusFirstError(formRef.current, apiErrors);
        return;
      }

      if (error instanceof ApiError && error.status === 401 && passwordRef.current) {
        passwordRef.current.value = "";
        passwordRef.current.focus();
      }
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const validation = validateSignIn({
      email: String(data.get("email") ?? ""),
      password: String(data.get("password") ?? ""),
    });

    if (!validation.success) {
      setErrors(validation.errors);
      focusFirstError(event.currentTarget, validation.errors);
      return;
    }

    setErrors({});
    signIn.mutate(validation.values);
  }

  const formError =
    signIn.isError && !fieldErrorsFrom(signIn.error) ? signInErrorMessage(signIn.error) : null;

  return (
    <>
      <title>Sign in | chat-agents</title>
      <h1 className="text-3xl font-semibold tracking-tight text-balance">Sign in to chat-agents</h1>
      <p className="mt-2 text-[15px] text-muted-foreground text-pretty">
        Use the email and password of your confirmed account.
      </p>

      {passwordReset ? (
        <output className="mt-6 block rounded-md border border-ring/30 bg-mint-cream px-3 py-2 text-sm text-pretty">
          Your password has been changed. Sign in with your new password.
        </output>
      ) : null}

      <form ref={formRef} noValidate onSubmit={handleSubmit} className="mt-8 grid gap-5">
        <FormField
          name="email"
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          placeholder="you@company.com…"
          error={errors.email}
        />
        <div>
          <FormField
            ref={passwordRef}
            name="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            error={errors.password}
          />
          <Link
            to="/auth/forgot-password"
            className={buttonVariants({ variant: "link", className: "mt-1 h-auto px-0" })}
          >
            Forgot password?
          </Link>
        </div>

        {formError ? (
          <p
            role="alert"
            className="rounded-md border border-destructive/30 bg-soft-blush px-3 py-2 text-sm text-destructive"
          >
            {formError}
          </p>
        ) : null}

        <Button type="submit" size="lg" className="mt-1 w-full" disabled={signIn.isPending}>
          {signIn.isPending ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted-foreground">
        New to chat-agents?{" "}
        <Link
          to="/auth/sign-up"
          className={buttonVariants({ variant: "link", className: "h-auto px-0" })}
        >
          Create an account
        </Link>
      </p>
    </>
  );
}
