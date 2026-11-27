# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Default Deny Catch-All**: Every path not explicitly matched in `firestore.rules` is unconditionally denied (`allow read, write: if false;`).
2. **Verified Authentication & Ownership (`workspaces/{workspaceId}`)**:
   - A `WorkspaceSync` document can only be created, read, or updated by a signed-in user with a verified email (`request.auth.token.email_verified == true`) whose `request.auth.uid == existing().ownerId` or `workspaceId == request.auth.uid` or trusted admin.
   - All string fields (`ownerId`, `ownerEmail`, `brandName`, `branchId`) enforce strict type and `.size()` limits matching `firebase-blueprint.json`.
   - `createdAt` and `updatedAt` must equal `request.time` on creation; `createdAt` and `ownerId` are immutable on update, and `updatedAt` must equal `request.time`.
   - List queries on `/workspaces` are strictly bound to `resource.data.ownerId == request.auth.uid`.
3. **Real-Time Multi-Device Store Graph (`stores/{storeId}` & Subcollections)**:
   - Parent `/stores/{storeId}` is keyed by sanitized Store Cloud Code (`isValidId(storeId)`) and owned strictly by `ownerId == request.auth.uid` (with `email_verified == true`).
   - Master Gate: Every subcollection under `/stores/{storeId}/` (`daily_summaries/{dateKey}`, `orders/{orderId}`, `z_reports/{reportId}`, `expenses/{expenseId}`, `audit_logs/{logId}`, `devices/{deviceId}`) verifies parent store ownership via `exists(...) && get(/databases/$(database)/documents/stores/$(storeId)).data.ownerId == request.auth.uid` (or `isAdmin()`) on single-document operations (`get`, `create`, `update`, `delete`), AND validates `incoming().ownerId == request.auth.uid` and `incoming().storeId == storeId`.
   - Secure List Queries: Every subcollection `allow list` rule enforces `isSignedIn() && existing().ownerId == request.auth.uid` directly on `resource.data` without `get()` or `exists()` calls inside `list`.
   - Bounded Lists & Strict Schemas: Order items in `orders/{orderId}` (`itemsSummary` list or string) enforce strict `.size()` bounds and first-element type validation. Audit logs (`audit_logs/{logId}`) are append-only (`allow update: if false;`) to preserve forensic integrity.
4. **Admin Collection (`admins/{adminId}`)**:
   - Strictly read-only for the owner/admin; client-side self-promotion is blocked unless the user is the bootstrapped owner (`engmohnabil1@gmail.com` / `mohamedgapir19850921@gmail.com` with `email_verified == true`).
   - Both addresses are hardcoded in `firestore.rules`; the second one is a deliberate co-owner account and is **not** accepted by the vault APIs in `server.ts` (which allow `OWNER_ALLOWED_EMAIL = engmohnabil1@gmail.com` only). Removing or replacing it requires a rules deploy and the owner's sign-off.

## 1b. Device Credential Rules (client-side)
1. **No empty-credential fallback**: `verifyRoleCredential` rejects an empty stored credential outright; the shipped factory codes (1234 / 2222 / 0000) are only accepted while the stored credential is still that same factory code.
2. **Mandatory first-run reset**: an owner session on a device whose PIN is still the factory default is blocked by the first-run gate in `src/App.tsx` (`isUsingFactoryDefaultPin` / `isInitialPinHardened` / `markInitialPinHardened` in `securityEngine.ts`) until a new PIN is saved.
3. **No plaintext PIN literals**: UI components must not ship factory codes as prop defaults; all comparisons go through `verifyPinInput` / `verifyRoleCredential`.
5. **Non-PII Signed License Delivery (`device_activations/{deviceSerial}`)**:
   - Contains ZERO PII (only `deviceSerial`, Ed25519-signed `signedToken`, `activityCode`, `revoked`, `updatedBy`, timestamps).
   - Only exact single-document `get` lookup by a valid `HSB-XXXX-XXXX` serial is permitted; `list` queries are blocked for non-owners (`isBootstrappedOwner() && existing().updatedBy == request.auth.uid`), and all writes (`create`, `update`, `delete`) require verified `isAdmin()` authority + strict schema + `request.time`.
6. **Admin-Only PII License Ledger (`issued_licenses/{licenseId}`)**:
   - Contains customer PII (`customerName`, `customerPhone`); strictly inaccessible (`get`, `list`, `create`, `update`, `delete`) to anyone except verified `isAdmin()` / `isBootstrappedOwner()` matching `ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Payloads
1. **Unauthenticated Read/Write on Workspaces & Stores**: `auth = null` attempting `get` or `set` on `/workspaces/user_123` or `/stores/STR-84920/orders/ord_1` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: `auth = { uid: 'user_123', token: { email: 'engmohnabil1@gmail.com', email_verified: false } }` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: `auth.uid = 'user_123'` creating `/workspaces/user_123` or `/stores/STR-84920` with `ownerId: 'user_999'` -> `PERMISSION_DENIED`.
4. **Cross-Tenant Store/Workspace Read (PII / Business Data Leak)**: `auth.uid = 'attacker_1'` reading `/workspaces/victim_1`, `/stores/STR-VICTIM`, or `/stores/STR-VICTIM/orders/ord_1` -> `PERMISSION_DENIED`.
5. **Blanket List Query Scraping**: `auth.uid = 'attacker_1'` listing `/workspaces`, `/stores`, `/stores/STR-VICTIM/orders`, `/device_activations`, or `/issued_licenses` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection on Create**: Payload containing an undeclared field `isSuperAdmin: true` -> `PERMISSION_DENIED` via `hasOnly()`.
7. **Shadow Field Injection on Update**: Update modifying an undeclared field `hacked: true` -> `PERMISSION_DENIED` via `affectedKeys().hasOnly()`.
8. **Immutable Field Mutation (`ownerId` / `createdAt` / `storeId` / `deviceSerial`) & Audit Tampering**: Update changing immutable fields or modifying an append-only `/stores/{storeId}/audit_logs/{logId}` entry -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating or updating a document with forged `updatedAt` != `request.time` -> `PERMISSION_DENIED`.
10. **ID Poisoning Attack**: Path ID containing invalid characters or exceeding bounds (`/stores/STR-84920/orders/BAD$ID` or `/device_activations/BAD$SERIAL`) -> `PERMISSION_DENIED` via `isValidId()` / `isValidDeviceSerialId()`.
11. **Orphan Subcollection / Forged Activation Write**: Writing `/stores/NON_EXISTENT/orders/ord_1` without parent store ownership, or customer user attempting to `create`/`update` `/device_activations/HSB-1234-ABCD` -> `PERMISSION_DENIED`.
12. **PII Ledger Access by Non-Admin**: Signed-in non-admin user attempting `get` or `list` on `/issued_licenses/{licenseId}` or `create` on `/admins/{uid}` -> `PERMISSION_DENIED`.
