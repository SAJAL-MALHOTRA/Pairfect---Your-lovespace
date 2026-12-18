import type { GratitudeNote } from "@/lib/gratitude-paper";

export const MAX_JAR_PARCELS = 24;

// Fill the jar from the bottom, keeping existing parcels in their places as
// newer notes arrive. Once full, the oldest visible slot is reused.
export function parcelSlot(notes: GratitudeNote[], id: string) {
  const index = notes.findIndex(note => note.id === id);
  return index < 0 ? 0 : (notes.length - 1 - index) % MAX_JAR_PARCELS;
}

export function visibleJarPile(notes: GratitudeNote[]) {
  const visible = notes.slice(0, MAX_JAR_PARCELS).reverse();
  const offset = notes.length - visible.length;
  return visible.map((note, index) => ({
    note,
    slot: (offset + index) % MAX_JAR_PARCELS,
  }));
}

export function parcelLayout(slot: number) {
  const column = slot % 6;
  const row = Math.floor(slot / 6);

  return {
    left: [49, 32, 68, 25, 74, 45][column] + (row % 2 ? 2 : 0),
    bottom: 5 + row * 14 + [0, 3, 5, 2, 7, 9][column],
    angle: [-13, 26, -22, 34, -31, 9][column] + (row % 2 ? 7 : 0),
  };
}
