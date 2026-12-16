// Owner allowlist (Phase 7 extraction from server.ts).
// Owner accounts must match isBootstrappedOwner() in firestore.rules: an
// account that passes the database rules but is rejected here can sync
// writes yet lose every vault API. The two hardcoded bootstrap accounts
// are always present (firestore.rules whitelists them);
// HESBA_OWNER_EMAILS / HESBA_OWNER_EMAIL ADD further accounts here without
// a rebuild. Adding one is only half the change: the rules must whitelist
// it too, which is why the environment list is additive and never silently
// replaces the bootstrap accounts.

export const BOOTSTRAP_OWNER_EMAILS = [
  'engmohnabil1@gmail.com',
  'mohamedgapir19850921@gmail.com',
] as const;

export const EXTRA_OWNER_EMAILS = (process.env.HESBA_OWNER_EMAILS || process.env.HESBA_OWNER_EMAIL || '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

export const BOOTSTRAP_OWNER_ALLOWED_EMAILS: ReadonlySet<string> = new Set<string>(
  BOOTSTRAP_OWNER_EMAILS,
);

export const OWNER_ALLOWED_EMAILS: ReadonlySet<string> = new Set<string>([
  ...BOOTSTRAP_OWNER_EMAILS,
  ...EXTRA_OWNER_EMAILS,
]);

if (EXTRA_OWNER_EMAILS.length > 0) {
  console.warn(
    '[security] extra owner account(s) from the environment are read-only:',
    'they may inspect owner status/overview endpoints but cannot perform vault, licensing, or outbound write mutations.',
  );
}

// SECURITY (audit F): Sovereign writes (vault signing, licensing, SaaS mutations, outbound send,
// device pairing bootstrap) require one of the bootstrap owner accounts matching firestore.rules.
export function isBootstrapOwnerEmail(email: string | undefined | null): boolean {
  return BOOTSTRAP_OWNER_ALLOWED_EMAILS.has(String(email ?? '').trim().toLowerCase());
}

export function isOwnerEmail(email: string | undefined | null): boolean {
  return OWNER_ALLOWED_EMAILS.has(String(email ?? '').trim().toLowerCase());
}
