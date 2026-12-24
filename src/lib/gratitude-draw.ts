export interface DrawableNote {
  id: string;
  user_id?: string | null;
  unavailable?: boolean;
}

export interface GratitudeDrawResult<T extends DrawableNote> {
  note: T | null;
  nextDrawnIds: Set<string>;
  nextLastDrawnId: string | null;
  reshuffled: boolean;
}

/**
 * No-repeat shuffle-bag picker for the Gratitude Jar.
 * - Prioritizes unseen partner notes first within each cycle.
 * - Once all partner notes in the current cycle have been seen, draws unseen
 *   remaining notes so a single partner note is never repeated endlessly.
 * - Resets the deck only after every note in the jar has been seen, and never
 *   repeats the immediately previous note when the jar has more than 1 note.
 */
export function pickNextGratitudeNote<T extends DrawableNote>(
  notes: readonly T[],
  userId: string | undefined,
  drawnIds: ReadonlySet<string>,
  lastDrawnId: string | null,
  randomFn: () => number = Math.random
): GratitudeDrawResult<T> {
  if (notes.length === 0) {
    return {
      note: null,
      nextDrawnIds: new Set(),
      nextLastDrawnId: null,
      reshuffled: false,
    };
  }

  const readableNotes = notes.filter((n) => !n.unavailable);
  const candidates = readableNotes.length > 0 ? readableNotes : notes;

  const validIds = new Set(candidates.map((n) => n.id));
  const nextDrawn = new Set<string>();
  drawnIds.forEach((id) => {
    if (validIds.has(id)) nextDrawn.add(id);
  });
  const effectiveLastId =
    lastDrawnId && validIds.has(lastDrawnId) ? lastDrawnId : null;

  const isPartnerNote = (n: T) =>
    Boolean(userId && n.user_id && n.user_id !== userId);

  const unseen = candidates.filter(
    (n) => !nextDrawn.has(n.id) && n.id !== effectiveLastId
  );
  const unseenPartner = unseen.filter(isPartnerNote);

  let pool: readonly T[];
  let reshuffled = false;

  if (unseenPartner.length > 0) {
    pool = unseenPartner;
  } else if (unseen.length > 0) {
    pool = unseen;
  } else {
    reshuffled = true;
    nextDrawn.clear();
    const nonRepeat =
      candidates.length > 1 && effectiveLastId
        ? candidates.filter((n) => n.id !== effectiveLastId)
        : candidates;
    const safeNonRepeat = nonRepeat.length > 0 ? nonRepeat : candidates;
    const nonRepeatPartner = safeNonRepeat.filter(isPartnerNote);
    pool = nonRepeatPartner.length > 0 ? nonRepeatPartner : safeNonRepeat;
  }

  const r = randomFn();
  const safeRand = Number.isFinite(r) ? r : 0;
  const rawIndex = Math.floor(safeRand * pool.length);
  const clampedIndex = Math.max(0, Math.min(pool.length - 1, rawIndex));
  const chosen = pool[clampedIndex];

  nextDrawn.add(chosen.id);

  return {
    note: chosen,
    nextDrawnIds: nextDrawn,
    nextLastDrawnId: chosen.id,
    reshuffled,
  };
}
