# Security Summary

**Reviewed Files**: 26
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Network Target Validation | `server.ts` | 259 | Hardware test routes (`/api/hardware/biometric-test`, `/api/hardware/gate-test`) opened outbound TCP sockets directly to caller-supplied `ip` and `port` values without checking for loopback, link-local metadata, or hostnames. | High | Fixed | Added shared `validateHardwareLanTarget` validation requiring a valid IPv4 address outside loopback (`127.0.0.0/8`), unspecified (`0.0.0.0/8`), link-local (`169.254.0.0/16`), and multicast ranges, plus port `1..65535`. |
| Cross-Origin Access Control | `server.ts` | 1372 | `/api/menu` and authenticated `/api/store-sync` endpoints responded with wildcard `Access-Control-Allow-Origin: *`, allowing any external website to issue cross-origin requests. | Medium | Fixed | Replaced wildcard CORS with `isAllowedAppCorsOrigin` validating same-host origins, localhost, Capacitor app origin, and approved preview origins while rejecting unknown origins with HTTP `403`. |
| Weak Hash Fallback | `src/utils/taxAndEInvoicingEngine.ts` | 92 | `computeSha256Hex` fell back to a non-cryptographic 32-bit additive loop when WebCrypto was unavailable. | Medium | Fixed | Switched the synchronous fallback to real SHA-256 (`@noble/hashes/sha2.js`). |
| Inline Event Handlers | `src/utils/directPrinter.ts` | 1984 | The fallback thermal preview container injected inline `onclick="..."` string attributes inside template markup. | Low | Fixed | Built modal controls programmatically and bound safe DOM `addEventListener('click', ...)` callbacks. |
| Production Entry Import | `server.ts` | 16 | Extensionless import `./scripts/privateCoreBuilder` failed under Node ESM production startup (`node server.ts`). | Medium | Fixed | Updated the import specifier to `./scripts/privateCoreBuilder.ts` so `node server.ts` resolves natively under Node 22. |
| Stale Model Reference | `server.ts` | 1071 | `/api/menu/parse-images` kept a deprecated `'gemini-4-hydrogen'` fallback entry in `MODEL_CANDIDATES`. | Low | Fixed | Restricted `MODEL_CANDIDATES` cleanly to `['gemini-2.5-flash']`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Developer Vault | `server.ts` | `GEMINI_API_KEY` and Ed25519 private signing keys stay strictly server-side (`process.env` or excluded `developer-vault`), while private files and `.env*` routes return HTTP `404`. |
| Authenticated Sync & Vault Routes | `server.ts` | `/api/vault/*` verifies Firebase ID tokens with `email_verified === true` and owner email allowlist; `/api/store-sync` hashes room PINs with `crypto.scryptSync` and compares session tokens via `crypto.timingSafeEqual`. |
| Local Encrypted Storage | `src/utils/securityEngine.ts` | Encrypts client operational records across all contexts (including `global`) with WebCrypto AES-GCM + HMAC integrity verification and rejects tampered payloads without plaintext fallback. |
| Firestore Access Rules | `firestore.rules` | Enforces verified authentication, strict tenant `ownerId == request.auth.uid` checks, schema allowlists, and append-only audit logs (`npx eslint firestore.rules` exited `0`). |
| Local Print Bridge | `electron/main.cjs` | Local loopback print bridge (`127.0.0.1:19100`) enforces per-boot bearer token authentication, localhost/app origin checks, and safe `execFile` execution with `shell: false`. |

### Dependency Audit Summary (`bun audit`)
- Upgraded core packages (`express@4.22.3`, `vite@8.3.8`, `firebase@13.4.0`, `@tailwindcss/vite@4.3.5`, `tailwindcss@4.3.5`, `vite-plugin-pwa@2.0.0`, `@capacitor/*@8.6.3`) and refreshed transitive resolutions (`body-parser@1.20.9`, `qs@6.16.2`, `fast-uri@3.1.9`, `re2js@2.10.0`, `serialize-javascript@7.1.4`).
- Executed `bun audit` after upgrading: reduced advisories from **19** down to **4** upstream-pinned transitive items (`@grpc/grpc-js` inside Firebase and `glob`/`minimatch` inside build/lint tooling), with zero hardcoded repository secrets found.

## PoC Verification

### Unvalidated Loopback / Cloud Metadata Target on Hardware Proxy Routes

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Outbound Network Target |
| Impact | High |
| Affected File | `server.ts:259` |
| Test Scenario | `POST /api/hardware/biometric-test` with `{"ip":"127.0.0.1","port":4370}` and `{"ip":"169.254.169.254","port":80}`; `POST /api/hardware/gate-test` with `{"ip":"metadata.google.internal","port":80}` and `{"ip":"192.168.1.50","port":99999}` |

#### How It Was Fixed
Extracted a shared `validateHardwareLanTarget` guard used across `/api/hardware/print-network`, `/api/hardware/biometric-test`, and `/api/hardware/gate-test` that validates strict IPv4 format, rejects loopback (`127.*`), unspecified (`0.*`), link-local (`169.254.*`), and multicast (`>=224`) ranges, and requires TCP ports in `1..65535`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Payload arrives at `/api/hardware/biometric-test` or `/api/hardware/gate-test` | Input enters handler |
| 2 | Handler invokes `validateHardwareLanTarget(ip, port, defaultPort)` at `server.ts:204-235` | Rejects `127.0.0.1`, `169.254.169.254`, hostname `metadata.google.internal`, and port `99999` |
| 3 | Response returns HTTP `400` without opening `net.Socket` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Outbound hardware TCP probes only accept valid non-loopback, non-link-local IPv4 LAN addresses and valid TCP ports.

---

### Wildcard CORS on Authenticated Store Sync API

#### Summary
| Field | Value |
|---|---|
| Issue Type | Overly Permissive Cross-Origin Access |
| Impact | Medium |
| Affected File | `server.ts:1500` |
| Test Scenario | `GET /api/store-sync/state?storeCode=TEST&sectorKey=restaurant_cafe` with header `Origin: https://evil.example` |

#### How It Was Fixed
Replaced `Access-Control-Allow-Origin: *` on `/api/menu` and `/api/store-sync` with `isAllowedAppCorsOrigin(origin, req)`, which reflects only verified same-host, localhost, Capacitor, or approved Cloud Run preview origins and blocks untrusted third-party browser origins with HTTP `403`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request with `Origin: https://evil.example` reaches `/api/store-sync` middleware | Origin header inspected |
| 2 | `isAllowedAppCorsOrigin` at `server.ts:1346-1370` evaluates allowlist | Returns `false` |
| 3 | Middleware responds HTTP `403` with `Cross-origin store sync denied` and `Vary: Origin` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Untrusted external web origins cannot make cross-origin requests against authenticated store-sync or AI menu endpoints.
