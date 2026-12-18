import { z } from "zod";

export const forgotPasswordRequestSchema = z.object({
  email: z
    .string({ error: "Email is required" })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Enter a valid email address" }).max(254)),
});

export type ForgotPasswordRequest = z.output<typeof forgotPasswordRequestSchema>;
