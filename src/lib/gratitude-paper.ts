export const GRATITUDE_PAPER_TINTS = ["blush", "cream", "honey", "sage", "sky"] as const;

export type GratitudePaperTint = (typeof GRATITUDE_PAPER_TINTS)[number];

export function isGratitudePaperTint(value: unknown): value is GratitudePaperTint {
  return typeof value === "string" && GRATITUDE_PAPER_TINTS.some(tint => tint === value);
}
