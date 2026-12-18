import { z } from "zod";

export const signInRequestSchema = z.object({
  email: z
    .string({ error: "Email is required" })
    .trim()
    .toLowerCase()
    .min(1, { error: "Email is required" })
    .max(254, { error: "Email must be at most 254 characters" }),
  password: z
    .string({ error: "Password is required" })
    .min(1, { error: "Password is required" })
    .max(1024, { error: "Password must be at most 1024 characters" }),
});

export type SignInRequest = z.output<typeof signInRequestSchema>;
