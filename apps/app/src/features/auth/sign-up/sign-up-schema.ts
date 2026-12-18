import { z } from "zod";

// Mirrors the API rules in apps/api/src/modules/auth/interface/sign-up.request.ts.
export const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_BYTES = 72;

/** Rules for a password being chosen (sign-up and password reset). */
export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, {
    error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
  })
  .refine((value) => new TextEncoder().encode(value).length <= PASSWORD_MAX_BYTES, {
    error: `Password must be at most ${PASSWORD_MAX_BYTES} characters`,
  });

const requiredName = (label: string) =>
  z
    .string()
    .trim()
    .min(1, { error: `${label} is required` })
    .max(100, { error: `${label} must be at most 100 characters` });

export const signUpSchema = z
  .object({
    firstName: requiredName("First name"),
    lastName: requiredName("Last name"),
    email: z
      .string()
      .trim()
      .min(1, { error: "Email is required" })
      .pipe(z.email({ error: "Enter a valid email address" }).max(254)),
    password: newPasswordSchema,
    passwordConfirmation: z.string().min(1, { error: "Confirm your password" }),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    path: ["passwordConfirmation"],
    error: "Passwords do not match",
  });

export type SignUpField = keyof z.input<typeof signUpSchema>;
export type SignUpValues = Record<SignUpField, string>;

/** DOM order of the fields, used to focus the first one with an error. */
export const SIGN_UP_FIELDS: SignUpField[] = [
  "firstName",
  "lastName",
  "email",
  "password",
  "passwordConfirmation",
];

export function validateSignUp(values: SignUpValues): Partial<Record<SignUpField, string>> {
  const result = signUpSchema.safeParse(values);

  if (result.success) {
    return {};
  }

  const fieldErrors = z.flattenError(result.error).fieldErrors;

  return Object.fromEntries(
    SIGN_UP_FIELDS.flatMap((field) => {
      const message = fieldErrors[field]?.[0];
      return message ? [[field, message]] : [];
    }),
  );
}
