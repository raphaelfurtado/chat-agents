import { z } from "zod";

export const addUrlSourceRequestSchema = z.object({
  url: z
    .string({ error: "Address is required" })
    .trim()
    .min(1, { error: "Address is required" })
    .max(2048, { error: "Address must be at most 2048 characters" }),
});

export type AddUrlSourceRequest = z.output<typeof addUrlSourceRequestSchema>;
