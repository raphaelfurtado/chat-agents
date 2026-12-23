import { z } from "zod";

export const requestPasswordResetRequestSchema = z.object({
  email: z
    .string({ error: "Email is required" })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Enter a valid email address" }).max(254)),
});

export type RequestPasswordResetRequest = z.output<typeof requestPasswordResetRequestSchema>;
