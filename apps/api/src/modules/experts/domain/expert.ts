export const EXPERT_IDS = [
  "ceo",
  "cto",
  "cmo",
  "cfo",
  "coo",
  "cpo",
  "sales-director",
  "customer-success-director",
  "customer-hero-director",
] as const;

export type ExpertId = (typeof EXPERT_IDS)[number];

export type Expert = {
  id: ExpertId;
  /** As shown in the interface. */
  name: string;
  /** What the expert is for, in one sentence. */
  description: string;
  /** Color token of the design system (`--<color>`), always shown next to the name. */
  color: string;
  /** Questions a person can send with one click. */
  suggestions: [string, string, string, string];
  /** Role given to the model. Internal: never leaves the API. */
  instructions: string;
};
