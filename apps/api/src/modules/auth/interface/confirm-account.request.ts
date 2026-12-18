import { z } from "zod";

export const confirmAccountRequestSchema = z.object({
  token: z
    .string({ error: "Token is required" })
    .trim()
    .min(1, { error: "Token is required" })
    .max(512, { error: "Token is invalid" }),
});

export type ConfirmAccountRequest = z.output<typeof confirmAccountRequestSchema>;
