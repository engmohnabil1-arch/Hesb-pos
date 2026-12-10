# Security decisions

## LIC-KEY-ROTATION — Owner Ed25519 signing-key renewal

- Renewed the owner Ed25519 signing key at the owner request. Only the derived public key is pinned in `src/utils/licenseManager.ts`, `server/signingKeyResolver.ts`, `scripts/privateCoreBuilder.ts`, and `developer-vault/authority-core.ts`; the private key remains solely in the gitignored local vault file and is never committed or printed.
- SECURITY (audit LIC-KEY-ROTATION): Licenses signed by the retired key fail verification in builds containing the new public key. Reissue customer licenses with the renewed key before shipping such builds.
