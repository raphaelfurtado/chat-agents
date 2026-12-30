import { z } from "zod";
import { EXPERT_IDS } from "../../experts/domain/expert";
import { MAX_ATTACHED_SOURCES, MAX_MESSAGE_CHARACTERS } from "../domain/conversation";

export const questionRequestSchema = z.object({
  expertId: z.enum(EXPERT_IDS, { error: "Choose an expert" }),
  text: z
    .string({ error: "Message is required" })
    .trim()
    .min(1, { error: "Message is required" })
    .max(MAX_MESSAGE_CHARACTERS, {
      error: `Message must be at most ${MAX_MESSAGE_CHARACTERS} characters`,
    }),
  sourceIds: z
    .array(z.uuid({ error: "Unknown source" }))
    .max(MAX_ATTACHED_SOURCES, { error: `Attach at most ${MAX_ATTACHED_SOURCES} sources` })
    .transform((ids) => [...new Set(ids)])
    .default([]),
});

export type QuestionRequest = z.output<typeof questionRequestSchema>;
