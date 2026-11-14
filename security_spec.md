# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Default Deny Catch-All**: Every path not explicitly matched in `firestore.rules` is unconditionally denied (`allow read, write: if false;`).
2. **Verified Authentication & Ownership (`workspaces/{workspaceId}`)**:
   - A `WorkspaceSync` document can only be created, read, or updated by a signed-in user with a verified email (`request.auth.token.email_verified == true`) whose `request.auth.uid == workspaceId` and `incoming().ownerId == request.auth.uid` (or trusted admin).
   - All string fields (`ownerId`, `ownerEmail`, `brandName`, `branchId`) enforce strict type and `.size()` limits matching `firebase-blueprint.json`.
   - `createdAt` and `updatedAt` must equal `request.time` on creation; `createdAt` and `ownerId` are immutable on update, and `updatedAt` must equal `request.time`.
   - List queries on `/workspaces` are strictly bound to `resource.data.ownerId == request.auth.uid`.
3. **Admin Collection (`admins/{adminId}`)**:
   - Strictly read-only for the owner/admin; client-side self-promotion is blocked unless the user is the bootstrapped owner (`engmohnabil1@gmail.com` / `mohamedgapir19850921@gmail.com` with `email_verified == true`).
4. **Non-PII Signed License Delivery (`device_activations/{deviceSerial}`)**:
   - Contains ZERO PII (only `deviceSerial`, Ed25519-signed `signedToken`, `activityCode`, `revoked`, `updatedBy`, timestamps).
   - Only exact single-document `get` lookup by a valid `HSB-XXXX-XXXX` serial is permitted; `list` queries are blocked for non-owners (`isBootstrappedOwner() && existing().updatedBy == request.auth.uid`), and all writes (`create`, `update`, `delete`) require verified `isAdmin()` authority + strict schema + `request.time`.
5. **Admin-Only PII License Ledger (`issued_licenses/{licenseId}`)**:
   - Contains customer PII (`customerName`, `customerPhone`); strictly inaccessible (`get`, `list`, `create`, `update`, `delete`) to anyone except verified `isAdmin()` / `isBootstrappedOwner()` matching `ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Payloads
1. **Unauthenticated Read/Write on Workspaces**: `auth = null` attempting `get` or `set` on `/workspaces/user_123` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: `auth = { uid: 'user_123', token: { email: 'engmohnabil1@gmail.com', email_verified: false } }` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: `auth.uid = 'user_123'` creating `/workspaces/user_123` with `ownerId: 'user_999'` -> `PERMISSION_DENIED`.
4. **Cross-Tenant Workspace Read (PII / Business Data Leak)**: `auth.uid = 'attacker_1'` reading `/workspaces/victim_1` -> `PERMISSION_DENIED`.
5. **Blanket List Query Scraping**: `auth.uid = 'attacker_1'` listing `/workspaces` or `/device_activations` or `/issued_licenses` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection on Create**: Payload containing an undeclared field `isSuperAdmin: true` -> `PERMISSION_DENIED` via `hasOnly()`.
7. **Shadow Field Injection on Update**: Update modifying an undeclared field `hacked: true` -> `PERMISSION_DENIED` via `affectedKeys().hasOnly()`.
8. **Immutable Field Mutation (`ownerId` / `createdAt` / `deviceSerial`)**: Update changing immutable fields -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating or updating a document with forged `updatedAt` != `request.time` -> `PERMISSION_DENIED`.
10. **ID Poisoning Attack**: Path ID containing invalid characters or exceeding bounds -> `PERMISSION_DENIED` via `isValidId()` / `isValidDeviceSerialId()`.
11. **Customer Forged Activation Write**: Customer user attempting to `create` or `update` `/device_activations/HSB-1234-ABCD` -> `PERMISSION_DENIED`.
12. **PII Ledger Access by Non-Admin**: Signed-in non-admin user attempting `get` or `list` on `/issued_licenses/{licenseId}` or `create` on `/admins/{uid}` -> `PERMISSION_DENIED`.
