# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Default Deny Catch-All**: Every path not explicitly matched in `firestore.rules` is unconditionally denied (`allow read, write: if false;`).
2. **Verified Authentication & Ownership (`workspaces/{workspaceId}`)**:
   - A `WorkspaceSync` document can only be created, read, or updated by a signed-in user with a verified email (`request.auth.token.email_verified == true`) whose `request.auth.uid == workspaceId` and `incoming().ownerId == request.auth.uid` (or bootstrapped system admin `engmohnabil1@gmail.com` / `mohamedgapir19850921@gmail.com`).
   - All string fields (`ownerId`, `ownerEmail`, `brandName`, `branchId`) enforce strict type and `.size()` limits matching `firebase-blueprint.json`.
   - `createdAt` and `updatedAt` must equal `request.time` on creation; `createdAt` and `ownerId` are immutable on update, and `updatedAt` must equal `request.time`.
   - List queries on `/workspaces` are strictly bound to `resource.data.ownerId == request.auth.uid`.
3. **Admin Collection (`admins/{adminId}`)**:
   - Strictly read-only for the owner/admin; client-side self-promotion is blocked unless the user is the bootstrapped owner (`request.auth.token.email == 'engmohnabil1@gmail.com'` or `'mohamedgapir19850921@gmail.com'` with `email_verified == true`).

## 2. The "Dirty Dozen" Payloads
1. **Unauthenticated Read/Write**: `auth = null` attempting `get` or `set` on `/workspaces/user_123` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: `auth = { uid: 'user_123', token: { email: 'engmohnabil1@gmail.com', email_verified: false } }` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: `auth.uid = 'user_123'` creating `/workspaces/user_123` with `ownerId: 'user_999'` -> `PERMISSION_DENIED`.
4. **Cross-Tenant Workspace Read (PII / Business Data Leak)**: `auth.uid = 'attacker_1'` reading `/workspaces/victim_1` -> `PERMISSION_DENIED`.
5. **Blanket List Query Scraping**: `auth.uid = 'attacker_1'` listing `/workspaces` without `where('ownerId', '==', 'attacker_1')` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection on Create**: Payload containing an undeclared field `isSuperAdmin: true` -> `PERMISSION_DENIED` via `hasOnly()`.
7. **Shadow Field Injection on Update**: Update modifying an undeclared field `hacked: true` -> `PERMISSION_DENIED` via `affectedKeys().hasOnly()`.
8. **Immutable Field Mutation (`ownerId` / `createdAt`)**: Update changing `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating or updating a workspace with a forged past/future `updatedAt` != `request.time` -> `PERMISSION_DENIED`.
10. **ID Poisoning Attack**: Path ID containing invalid characters or exceeding 128 chars -> `PERMISSION_DENIED` via `isValidId()`.
11. **Value Poisoning / Oversized String Attack**: Updating `brandName` with a 10,000-character string or non-string -> `PERMISSION_DENIED` via `isValidWorkspaceSync()`.
12. **Privilege Escalation in `/admins`**: Standard user attempting to create `/admins/user_123` -> `PERMISSION_DENIED`.
