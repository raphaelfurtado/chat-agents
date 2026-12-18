import { z } from "zod";
import { newPasswordSchema } from "../sign-up/sign-up-schema";

// Mirrors the API rules in apps/api/src/modules/auth/interface/reset-password.request.ts.
export const resetPasswordSchema = z
  .object({
    password: newPasswordSchema,
    passwordConfirmation: z.string().min(1, { error: "Confirm your password" }),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    path: ["passwordConfirmation"],
    error: "Passwords do not match",
  });

export type ResetPasswordField = keyof z.input<typeof resetPasswordSchema>;
export type ResetPasswordValues = Record<ResetPasswordField, string>;

/** DOM order of the fields, used to focus the first one with an error. */
export const RESET_PASSWORD_FIELDS: ResetPasswordField[] = ["password", "passwordConfirmation"];

export function validateResetPassword(
  values: ResetPasswordValues,
): Partial<Record<ResetPasswordField, string>> {
  const result = resetPasswordSchema.safeParse(values);

  if (result.success) {
    return {};
  }

  const fieldErrors = z.flattenError(result.error).fieldErrors;

  return Object.fromEntries(
    RESET_PASSWORD_FIELDS.flatMap((field) => {
      const message = fieldErrors[field]?.[0];
      return message ? [[field, message]] : [];
    }),
  );
}
