import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ENCRYPTED_PREFIX = "enc:v1:";
const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

let cachedKey: Buffer | null = null;

function getEncryptionKey(): Buffer {
  if (cachedKey) {
    return cachedKey;
  }

  const raw = process.env.DOB_ENCRYPTION_KEY?.trim();
  if (!raw) {
    throw new Error(
      "DOB_ENCRYPTION_KEY environment variable is required to encrypt or decrypt DOB values."
    );
  }

  const key = /^[0-9a-fA-F]{64}$/.test(raw)
    ? Buffer.from(raw, "hex")
    : Buffer.from(raw, "base64");

  if (key.length !== 32) {
    throw new Error(
      "DOB_ENCRYPTION_KEY must decode to exactly 32 bytes (64 hex chars or base64-encoded 32 bytes)."
    );
  }

  cachedKey = key;
  return key;
}

export function isEncryptedDob(value: string): boolean {
  return value.startsWith(ENCRYPTED_PREFIX);
}

export function encryptDob(plaintext: string): string {
  if (!plaintext || isEncryptedDob(plaintext)) {
    return plaintext;
  }

  const key = getEncryptionKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${ENCRYPTED_PREFIX}${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptDob(stored: string): string;
export function decryptDob(stored: string | null): string | null;
export function decryptDob(stored: string | null | undefined): string | null | undefined;
export function decryptDob(stored: string | null | undefined): string | null | undefined {
  if (!stored || !isEncryptedDob(stored)) {
    return stored;
  }

  const payload = stored.slice(ENCRYPTED_PREFIX.length);
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted DOB payload format.");
  }

  const [ivB64, tagB64, ciphertextB64] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const ciphertext = Buffer.from(ciphertextB64, "base64");

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}
