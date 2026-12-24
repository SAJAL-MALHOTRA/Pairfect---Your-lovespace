export const GRATITUDE_PAPER_TINTS = ["blush", "cream", "honey", "sage", "sky"] as const;

export type GratitudePaperTint = (typeof GRATITUDE_PAPER_TINTS)[number];

export function isGratitudePaperTint(value: unknown): value is GratitudePaperTint {
  return typeof value === "string" && GRATITUDE_PAPER_TINTS.some(tint => tint === value);
}

export const paperTints = {
  blush: { name: "Rose", color: "#fbe0e8", edge: "#cd8da3" },
  sky: { name: "Sky", color: "#def0fc", edge: "#88afc9" },
  cream: { name: "Ivory", color: "#fff8e9", edge: "#c8af8e" },
  sage: { name: "Sage", color: "#e7f0e2", edge: "#91af87" },
  honey: { name: "Honey", color: "#faedc9", edge: "#c1a56b" },
} as const;

export type PaperTint = GratitudePaperTint;
export const tintNames = GRATITUDE_PAPER_TINTS;

export type GratitudeNote = {
  id: string;
  user_id: string;
  created_at: string;
  content: string | null;
  unavailable?: boolean;
  paper_tint?: PaperTint | "rose" | "ivory" | null;
};

export function noteTint(note: GratitudeNote): PaperTint {
  if (note.paper_tint === "rose") return "blush";
  if (note.paper_tint === "ivory") return "cream";
  if (isGratitudePaperTint(note.paper_tint)) return note.paper_tint;
  const index = Array.from(note.id).reduce((sum, character) => sum + character.charCodeAt(0), 0);
  return tintNames[index % tintNames.length];
}
