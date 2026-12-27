import crypto from "crypto";

const GCM_IV_LENGTH = 12; // 96-bit IV recommended for AES-GCM
const CBC_IV_LENGTH = 16; // 128-bit IV for legacy AES-CBC
const DEV_FALLBACK_KEY = "pairfect-dev-local-encryption-key-do-not-use-in-prod";

/**
 * Derives the active encryption key from environment variables.
 * In production, APP_ENCRYPTION_KEY is mandatory.
 */
function getActiveKey(): Buffer {
  const secret = process.env.APP_ENCRYPTION_KEY;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "[Security Exception] APP_ENCRYPTION_KEY is mandatory in production environment. Configure APP_ENCRYPTION_KEY in your deployment environment variables."
      );
    }
    throw new Error(
      "[Security Exception] APP_ENCRYPTION_KEY is required. Please define APP_ENCRYPTION_KEY in your environment."
    );
  }

  return crypto.createHash("sha256").update(secret, "utf8").digest();
}

/**
 * Returns candidate keys for key rotation and backward-compatible decryption of legacy data.
 */
function getCandidateKeys(): Buffer[] {
  const secrets = [
    process.env.APP_ENCRYPTION_KEY,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    "pairfect-secure-default-encryption-key-32-chars",
    DEV_FALLBACK_KEY,
  ].filter((s): s is string => Boolean(s && s.trim()));

  const unique = [...new Set(secrets)];
  return unique.map(secret =>
    crypto.createHash("sha256").update(secret, "utf8").digest()
  );
}

/**
 * Encrypts a string using authenticated AES-256-GCM.
 * Output format: enc:v2:<iv_hex>:<auth_tag_hex>:<ciphertext_hex>
 */
export function encrypt(text: string, options: { force?: boolean } = {}): string {
  if (!text) return "";
  if (!options.force && text.startsWith("enc:")) return text;

  const iv = crypto.randomBytes(GCM_IV_LENGTH);
  const cipher = crypto.createCipheriv("aes-256-gcm", getActiveKey(), iv);

  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");

  return `enc:v2:${iv.toString("hex")}:${authTag}:${encrypted}`;
}

/**
 * Decrypts ciphertext, supporting authenticated AES-256-GCM (v2) and legacy AES-256-CBC (v1).
 */
export function decrypt(encryptedText: string, options: { strict?: boolean } = {}): string {
  if (!encryptedText) return "";
  if (!encryptedText.startsWith("enc:")) return encryptedText;

  // 1. Authenticated AES-256-GCM (v2 format: enc:v2:<iv>:<tag>:<ciphertext>)
  if (encryptedText.startsWith("enc:v2:")) {
    const parts = encryptedText.split(":");
    if (parts.length === 5) {
      const iv = Buffer.from(parts[2], "hex");
      const authTag = Buffer.from(parts[3], "hex");
      const ciphertext = parts[4];
      const keys = getCandidateKeys();

      for (const key of keys) {
        try {
          const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
          decipher.setAuthTag(authTag);
          let decrypted = decipher.update(ciphertext, "hex", "utf8");
          decrypted += decipher.final("utf8");
          if (decrypted !== undefined) return decrypted;
        } catch {
          // Continue trying next candidate key if key was rotated
        }
      }
    }
  }

  // 2. Legacy AES-256-CBC (v1 format: enc:<iv>:<ciphertext>)
  const parts = encryptedText.split(":");
  if (parts.length === 3) {
    const iv = Buffer.from(parts[1], "hex");
    const ciphertext = parts[2];
    const keys = getCandidateKeys();

    for (const key of keys) {
      try {
        const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
        let decrypted = decipher.update(ciphertext, "hex", "utf8");
        decrypted += decipher.final("utf8");
        if (decrypted) return decrypted;
      } catch {
        // Try next key
      }
    }
  }

  if (options.strict) throw new Error("This keepsake could not be decrypted.");
  console.error("[Encryption] All candidate key decryptions failed for payload.");
  return "A keepsake shared with love ♡";
}


const BINARY_MAGIC = Buffer.from("PFS2", "ascii"); // 4-byte Pairfect Server AES-256-GCM binary header
const BINARY_TAG_LENGTH = 16;
const BINARY_HEADER_LENGTH = BINARY_MAGIC.length + GCM_IV_LENGTH + BINARY_TAG_LENGTH;

export function isServerEncryptedBuffer(data: Buffer): boolean {
  return (
    data.length > BINARY_HEADER_LENGTH &&
    data[0] === BINARY_MAGIC[0] &&
    data[1] === BINARY_MAGIC[1] &&
    data[2] === BINARY_MAGIC[2] &&
    data[3] === BINARY_MAGIC[3]
  );
}

/**
 * Encrypts binary media (audio, photos) at rest using authenticated AES-256-GCM.
 * Layout: [4B "PFS2"][12B IV][16B AuthTag][Ciphertext]
 */
export function encryptBuffer(plain: Buffer): Buffer {
  if (!plain.length) throw new Error("Cannot encrypt empty binary payload.");
  if (isServerEncryptedBuffer(plain)) return plain;

  const iv = crypto.randomBytes(GCM_IV_LENGTH);
  const cipher = crypto.createCipheriv("aes-256-gcm", getActiveKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([BINARY_MAGIC, iv, authTag, encrypted]);
}

/**
 * Decrypts a PFS2 AES-256-GCM binary payload.
 */
export function decryptBuffer(encrypted: Buffer): Buffer {
  if (!isServerEncryptedBuffer(encrypted)) {
    throw new Error("Invalid encrypted binary payload.");
  }

  const iv = encrypted.subarray(BINARY_MAGIC.length, BINARY_MAGIC.length + GCM_IV_LENGTH);
  const authTag = encrypted.subarray(
    BINARY_MAGIC.length + GCM_IV_LENGTH,
    BINARY_HEADER_LENGTH
  );
  const ciphertext = encrypted.subarray(BINARY_HEADER_LENGTH);
  const keys = getCandidateKeys();

  for (const key of keys) {
    try {
      const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAuthTag(authTag);
      return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    } catch {
      // Try next candidate key if rotated
    }
  }

  throw new Error("This media could not be decrypted.");
}
