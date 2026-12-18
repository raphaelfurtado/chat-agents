import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Button, buttonVariants } from "@/components/ui/button";
import { fieldErrorsFrom, postJson } from "@/lib/api-client";
import { FormField } from "./form-field";
import {
  PASSWORD_MIN_LENGTH,
  SIGN_UP_FIELDS,
  type SignUpField,
  type SignUpValues,
  validateSignUp,
} from "./sign-up-schema";

type FieldErrors = Partial<Record<SignUpField, string>>;

function readValues(form: HTMLFormElement): SignUpValues {
  const data = new FormData(form);

  return Object.fromEntries(
    SIGN_UP_FIELDS.map((field) => [field, String(data.get(field) ?? "")]),
  ) as SignUpValues;
}

function focusFirstError(form: HTMLFormElement | null, errors: FieldErrors) {
  const field = SIGN_UP_FIELDS.find((name) => errors[name]);
  const element = field ? form?.elements.namedItem(field) : null;

  if (element instanceof HTMLInputElement) {
    element.focus();
  }
}

export function SignUpPage() {
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const signUp = useMutation({
    mutationFn: (values: SignUpValues) => postJson("/api/v1/auth/sign-up", values),
    onSuccess: (_response, values) => setSubmittedEmail(values.email.trim().toLowerCase()),
    onError: (error) => {
      const apiErrors = fieldErrorsFrom(error);

      if (apiErrors) {
        setErrors(apiErrors);
        focusFirstError(formRef.current, apiErrors);
      }
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = readValues(event.currentTarget);
    const validationErrors = validateSignUp(values);

    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      focusFirstError(event.currentTarget, validationErrors);
      return;
    }

    signUp.mutate(values);
  }

  if (submittedEmail) {
    return <CheckYourEmail email={submittedEmail} />;
  }

  const unexpectedError = signUp.isError && !fieldErrorsFrom(signUp.error);

  return (
    <>
      <title>Create your account | chat-agents</title>
      <h1 className="text-3xl font-semibold tracking-tight text-balance">Create your account</h1>
      <p className="mt-2 text-[15px] text-muted-foreground text-pretty">
        We'll email you a link to confirm your address before you sign in.
      </p>

      <form ref={formRef} noValidate onSubmit={handleSubmit} className="mt-8 grid gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            name="firstName"
            label="First name"
            autoComplete="given-name"
            error={errors.firstName}
          />
          <FormField
            name="lastName"
            label="Last name"
            autoComplete="family-name"
            error={errors.lastName}
          />
        </div>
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
        <FormField
          name="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
          error={errors.password}
        />
        <FormField
          name="passwordConfirmation"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          error={errors.passwordConfirmation}
        />

        {unexpectedError ? (
          <p
            role="alert"
            className="rounded-md border border-destructive/30 bg-soft-blush px-3 py-2 text-sm text-destructive"
          >
            We couldn't create your account right now. Check your connection and try again.
          </p>
        ) : null}

        <Button type="submit" size="lg" className="mt-1 w-full" disabled={signUp.isPending}>
          {signUp.isPending ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          to="/auth/sign-in"
          className={buttonVariants({ variant: "link", className: "h-auto px-0" })}
        >
          Sign in
        </Link>
      </p>
    </>
  );
}

function CheckYourEmail({ email }: { email: string }) {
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
      <output className="mt-3 block text-[15px] text-pretty break-words">
        If {email} can be used for a new account, we sent a confirmation link to it.
      </output>
      <p className="mt-3 text-[15px] text-muted-foreground text-pretty">
        Open the link within 24 hours to confirm your account. If it doesn't arrive in a few
        minutes, check your spam folder.
      </p>
    </>
  );
}
