import { z } from "zod";
import {
  newPasswordSchema,
  PASSWORDS_DO_NOT_MATCH,
  passwordConfirmationSchema,
} from "./new-password.schema";

export const resetPasswordRequestSchema = z
  .object({
    token: z
      .string({ error: "Reset token is required" })
      .trim()
      .min(1, { error: "Reset token is required" })
      .max(512, { error: "Reset token is invalid" }),
    password: newPasswordSchema,
    passwordConfirmation: passwordConfirmationSchema,
  })
  .refine((data) => data.password === data.passwordConfirmation, PASSWORDS_DO_NOT_MATCH);

export type ResetPasswordRequest = z.output<typeof resetPasswordRequestSchema>;
