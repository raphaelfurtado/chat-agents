import { z } from "zod";
import {
  newPasswordSchema,
  PASSWORDS_DO_NOT_MATCH,
  passwordConfirmationSchema,
} from "./new-password.schema";

const requiredName = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, { error: `${label} is required` })
    .max(100, { error: `${label} must be at most 100 characters` });

export const signUpRequestSchema = z
  .object({
    firstName: requiredName("First name"),
    lastName: requiredName("Last name"),
    email: z
      .string({ error: "Email is required" })
      .trim()
      .toLowerCase()
      .pipe(z.email({ error: "Enter a valid email address" }).max(254)),
    password: newPasswordSchema,
    passwordConfirmation: passwordConfirmationSchema,
  })
  .refine((data) => data.password === data.passwordConfirmation, PASSWORDS_DO_NOT_MATCH);

export type SignUpRequest = z.output<typeof signUpRequestSchema>;
