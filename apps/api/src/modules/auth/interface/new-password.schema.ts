import { z } from "zod";
import { PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH } from "../domain/password-policy";

/** Rules for a password being chosen (sign-up and password reset). */
export const newPasswordSchema = z
  .string({ error: "Password is required" })
  .min(PASSWORD_MIN_LENGTH, {
    error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
  })
  .refine((value) => Buffer.byteLength(value, "utf8") <= PASSWORD_MAX_BYTES, {
    error: `Password must be at most ${PASSWORD_MAX_BYTES} characters`,
  });

export const passwordConfirmationSchema = z.string({ error: "Confirm your password" });

export const PASSWORDS_DO_NOT_MATCH = {
  path: ["passwordConfirmation"],
  error: "Passwords do not match",
};
