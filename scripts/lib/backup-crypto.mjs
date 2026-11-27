/**
 * At-rest encryption for Firestore backups.
 *
 * Backups carry customer names, phones and revenue, and they sit in a folder that a
 * cloud client (OneDrive) syncs. Every dump file is therefore AES-256-GCM encrypted
 * with a key that never enters the repository: `HESBA_BACKUP_KEY_FILE`, or
 * `~/.hesba/backup.key` (created on first backup with owner-only permissions).
 *
 * File layout: "HSB1" | iv(12) | authTag(16) | ciphertext
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { homedir } from "node:os";

const MAGIC = Buffer.from("HSB1", "utf8");
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;

export function defaultKeyFile() {
  if (process.env.HESBA_BACKUP_KEY_FILE) return process.env.HESBA_BACKUP_KEY_FILE;
  return join(homedir(), ".hesba", "backup.key");
}

/** Loads an existing key. Restore uses this so a missing key never silently creates one. */
export function loadKey(file = defaultKeyFile()) {
  if (!existsSync(file)) {
    throw new Error(
      `No backup key at ${file}. Set HESBA_BACKUP_KEY_FILE to the key that encrypted this backup.`
    );
  }
  const key = Buffer.from(readFileSync(file, "utf8").trim(), "base64");
  if (key.length !== KEY_BYTES) {
    throw new Error(`Backup key at ${file} is not ${KEY_BYTES} base64 bytes.`);
  }
  return key;
}

/** Loads the AES-256 key, creating it on first use so backups are never written in clear. */
export function loadOrCreateKey(file = defaultKeyFile()) {
  if (existsSync(file)) return loadKey(file);
  const key = randomBytes(KEY_BYTES);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${key.toString("base64")}\n`, { mode: 0o600 });
  try {
    chmodSync(file, 0o600);
  } catch {
    // Windows has no POSIX modes; the file still lives in the user's home.
  }
  console.log(`Created a new backup key at ${file} — keep it to restore this backup.`);
  return key;
}

export function encryptText(text, key) {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), body]);
}

export function decryptBuffer(buffer, key) {
  if (!buffer.subarray(0, MAGIC.length).equals(MAGIC)) {
    throw new Error("Not a Hesba encrypted backup (missing HSB1 header).");
  }
  const iv = buffer.subarray(MAGIC.length, MAGIC.length + IV_BYTES);
  const tag = buffer.subarray(MAGIC.length + IV_BYTES, MAGIC.length + IV_BYTES + TAG_BYTES);
  const body = buffer.subarray(MAGIC.length + IV_BYTES + TAG_BYTES);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
}
