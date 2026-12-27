const BOOTH_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const BOOTH_CODE_LENGTH = 4;

export function generateBoothCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(BOOTH_CODE_LENGTH));
  return Array.from(bytes, (byte) => BOOTH_ALPHABET[byte % BOOTH_ALPHABET.length]).join("");
}

export function normalizeBoothCode(value: string | null) {
  if (!value) return null;
  const code = value.toUpperCase().replace(/[\s-]/g, "");
  const validLen = code.length === BOOTH_CODE_LENGTH || code.length === 16;
  return validLen && [...code].every((character) => BOOTH_ALPHABET.includes(character))
    ? code
    : null;
}
