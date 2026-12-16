# Firestore Rules Expression Budget & Order Payload Alignment (`AUDIT H-12`)

## Context

In `CI (Typecheck & Tests)` (`Firestore Rules (emulator)`), creating or updating documents under `/stores/{storeId}/orders/{orderId}` failed with:

```
PERMISSION_DENIED: Unable to evaluate the expression as the maximum of 1000 expressions to evaluate has been reached.
```

## Root Causes

1. **Expression expansion > 1,000 in `firestore.rules`:**
   - `hasActiveStoreRole(storeId, allowedRoles)` called `storeStaffDocPath(...)` and `get(...)` multiple times.
   - `isValidStoreOrderEvent(data)` repeated `(!('field' in data) ? 0 : data.field)` across every optional tender/refund field and evaluated `collectedSum` twice.
   - `orders` `allow create` and `allow update` re-evaluated `incoming()`, `existing()`, `isStoreParentOwnerOrAdmin(storeId)`, and `hasActiveStoreRole(...)` repeatedly without short-circuiting or helper parameter binding.
2. **Missing client fields in `isValidStoreOrderEvent`:**
   - `src/utils/firebaseSync.ts` writes `branchId`, `cogs`, `storeCreditOpenedAmount`, and `storeCreditRedeemedAmount` on order documents, which were absent from the `hasOnly` whitelist.
3. **Collection reconciliation (`AUDIT H-04`) edge cases:**
   - Partial refunds (`partialRefundAmount > 0`), full refunds (`status == 'refunded'` where `firebaseSync.ts` zeros collected tender fields), and redeemed store credit (`storeCreditRedeemedAmount`) must reconcile against `total`.

## Decision

- Bind `staffPath`, staff snapshot (`hasActiveStaffDoc`), and optional order tender fields once with `let` and `data.get(key, 0)`.
- Extract `isValidOrderCreatePayload`, `isValidOrderUpdateCore`, and `isManagerOrderDiff` so `incoming()` and `existing()` are bound once per evaluation and role checks short-circuit cleanly.
- Whitelist and validate `branchId`, `cogs`, `storeCreditOpenedAmount`, and `storeCreditRedeemedAmount`, and reconcile `collectedSum + pRefund >= data.total - 0.05` (or `data.status == 'refunded'`).
- Update `orderEvent()` in `tests/firestore-rules.emulator.ts` to include `cashCollected: 114` matching `firebaseSync.ts`.
