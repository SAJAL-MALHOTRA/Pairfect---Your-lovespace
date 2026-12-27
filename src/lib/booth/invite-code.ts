const BOOTH_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const BOOTH_CODE_LENGTH = 4;

export function generateBoothCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(BOOTH_CODE_LENGTH));
  return Array.from(bytes, (byte) => BOOTH_ALPHABET[byte % BOOTH_ALPHABET.length]).join("");
}

/**
 * Derives a deterministic, unique 4-character booth code for a linked couple
 * so both partners auto-join the exact same room AND always have a short code to view or share.
 */
export function derivePairBoothCode(pairId: string): string {
  const seed = `pairfect-duo-booth-v1:${pairId}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i * 31), 0x85ebca6b) >>> 0;
  }
  let code = "";
  for (let i = 0; i < BOOTH_CODE_LENGTH; i++) {
    h1 = Math.imul(h1 ^ (h2 >>> 3), 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (h1 >>> 5), 0x85ebca6b) >>> 0;
    code += BOOTH_ALPHABET[((h1 ^ h2) >>> 0) % BOOTH_ALPHABET.length];
  }
  return code;
}

export function normalizeBoothCode(value: string | null) {
  if (!value) return null;
  const code = value.toUpperCase().replace(/[\s-]/g, "");
  const validLen = code.length === BOOTH_CODE_LENGTH || code.length === 16;
  return validLen && [...code].every((character) => BOOTH_ALPHABET.includes(character))
    ? code
    : null;
}
