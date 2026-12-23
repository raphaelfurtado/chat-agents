import { z } from "zod";

// Mirrors the API rules in apps/api/src/modules/auth/interface/request-password-reset.request.ts.
export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, { error: "Email is required" })
    .pipe(z.email({ error: "Enter a valid email address" }).max(254)),
});

export type ForgotPasswordValues = z.output<typeof forgotPasswordSchema>;

export type ForgotPasswordValidation =
  | { success: true; values: ForgotPasswordValues }
  | { success: false; error: string };

export function validateForgotPassword(email: string): ForgotPasswordValidation {
  const result = forgotPasswordSchema.safeParse({ email });

  if (result.success) {
    return { success: true, values: result.data };
  }

  return {
    success: false,
    error: z.flattenError(result.error).fieldErrors.email?.[0] ?? "Enter a valid email address",
  };
}
