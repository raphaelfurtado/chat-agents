import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { PageHeading, PageIntro } from "@/components/page-heading";
import { SplitPage } from "@/components/split-page";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextLink } from "@/components/ui/text-link";
import { fieldErrorsFrom, postJson } from "@/lib/api-client";
import { FormField } from "../form-field";
import { PasswordField } from "../password-field";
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
    <SplitPage
      scene="open"
      caption="Bring a decision to the table. Your experts answer with your company's own data."
    >
      <title>Create your account | chat-agents</title>
      <PageHeading>Create your account</PageHeading>
      <PageIntro>We'll email you a link to confirm your address before you sign in.</PageIntro>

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
        <PasswordField
          name="password"
          label="Password"
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
          error={errors.password}
        />
        <PasswordField
          name="passwordConfirmation"
          label="Confirm password"
          toggleName="password confirmation"
          autoComplete="new-password"
          error={errors.passwordConfirmation}
        />

        {unexpectedError ? (
          <Alert variant="error">
            We couldn't create your account right now. Check your connection and try again.
          </Alert>
        ) : null}

        <Button type="submit" size="lg" className="mt-2 w-full" pending={signUp.isPending}>
          {signUp.isPending ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-7 text-muted-foreground">
        Already have an account? <TextLink to="/auth/sign-in">Sign in</TextLink>
      </p>
    </SplitPage>
  );
}

function CheckYourEmail({ email }: { email: string }) {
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
      <output className="mt-4 block text-pretty break-words">
        If {email} can be used for a new account, we sent a confirmation link to it.
      </output>
      <p className="mt-3 text-muted-foreground text-pretty">
        Open the link within 24 hours to confirm your account. If it doesn't arrive in a few
        minutes, check your spam folder.
      </p>
      <p className="mt-7">
        <TextLink to="/auth/sign-in">Back to sign in</TextLink>
      </p>
    </SplitPage>
  );
}
