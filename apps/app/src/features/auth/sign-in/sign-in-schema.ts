import { z } from "zod";

// Mirrors the API rules in apps/api/src/modules/auth/interface/sign-in.request.ts.
export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, { error: "Email is required" }),
  password: z.string().min(1, { error: "Password is required" }),
});

export type SignInField = keyof z.input<typeof signInSchema>;
export type SignInValues = z.output<typeof signInSchema>;

/** DOM order of the fields, used to focus the first one with an error. */
export const SIGN_IN_FIELDS: SignInField[] = ["email", "password"];

export type SignInValidation =
  | { success: true; values: SignInValues }
  | { success: false; errors: Partial<Record<SignInField, string>> };

export function validateSignIn(values: Record<SignInField, string>): SignInValidation {
  const result = signInSchema.safeParse(values);

  if (result.success) {
    return { success: true, values: result.data };
  }

  const fieldErrors = z.flattenError(result.error).fieldErrors;

  return {
    success: false,
    errors: Object.fromEntries(
      SIGN_IN_FIELDS.flatMap((field) => {
        const message = fieldErrors[field]?.[0];
        return message ? [[field, message]] : [];
      }),
    ),
  };
}
