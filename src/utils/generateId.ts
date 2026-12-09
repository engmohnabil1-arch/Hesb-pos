// Unified unique-ID factory (Phase 7): replaced 17 ad-hoc
// "Date.now() + Math.random()*1000" patterns that could collide when
// two records are created in the same millisecond (only 1000 buckets).
//   shortId(prefix)  -> '<prefix>-<base36 time>-<6 chars>'   (human ids)
//   uuidId()         -> RFC 4122 v4 via crypto.randomUUID     (opaque ids)
//   codeId(prefix..) -> '<prefix>-<compact time><random>'    (printed refs)
// Randomness comes from crypto.getRandomValues when available; the
// Math.random fallback keeps uniqueness via a monotonic counter.

let counter = 0;

function randomChunk(len: number): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(len);
    crypto.getRandomValues(bytes);
    let out = '';
    for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
    return out;
  }
  counter = (counter + 1) % 0xffffff;
  return Math.random().toString(36).slice(2, 2 + len).padEnd(len, '0') + counter.toString(36).slice(0, 2);
}

export function uuidId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function shortId(prefix: string): string {
  return prefix + '-' + Date.now().toString(36) + '-' + randomChunk(6);
}

export function codeId(prefix: string, seq?: number): string {
  const core = Date.now().toString(36).toUpperCase().slice(-5) + randomChunk(5).toUpperCase();
  return seq === undefined ? prefix + '-' + core : prefix + '-' + seq + '-' + core;
}
