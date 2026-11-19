/**
 * Firestore Security Rules TDD Specification ("Dirty Dozen" Verification Suite)
 * Verifies that all adversarial attack vectors defined in security_spec.md
 * are strictly rejected with PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedOutcome: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const DIRTY_DOZEN_TEST_CASES: SecurityTestCase[] = [
  { id: 1, name: 'Unauthenticated Read/Write on /workspaces and /stores', collectionPath: '/stores/STR-84920/orders/ord_1', operation: 'get', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified Email Spoof Attack', collectionPath: '/stores/STR-84920', operation: 'create', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 3, name: 'Identity Spoofing on Create (ownerId != auth.uid)', collectionPath: '/stores/STR-84920', operation: 'create', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 4, name: 'Cross-Tenant Store Order Read', collectionPath: '/stores/STR-VICTIM/orders/ord_1', operation: 'get', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 5, name: 'Blanket List Query Scraping on /stores/{id}/orders and /device_activations', collectionPath: '/stores/STR-VICTIM/orders', operation: 'list', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow Field Injection on Create (isSuperAdmin: true)', collectionPath: '/stores/STR-84920/daily_summaries/2026-11-18', operation: 'create', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 7, name: 'Shadow Field Injection on Update (hacked: true)', collectionPath: '/device_activations/HSB-2026-PRO1', operation: 'update', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 8, name: 'Immutable Field Mutation & Append-Only Audit Log Update', collectionPath: '/stores/STR-84920/audit_logs/aud_1', operation: 'update', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 9, name: 'Client Timestamp Forgery (updatedAt != request.time)', collectionPath: '/stores/STR-84920/z_reports/zr_1', operation: 'create', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 10, name: 'ID Poisoning Attack on /stores/{id}/orders and /device_activations', collectionPath: '/stores/STR-84920/orders/BAD$ID', operation: 'create', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 11, name: 'Orphan Subcollection Write or Forged Activation Write', collectionPath: '/stores/ORPHAN_STORE/expenses/exp_1', operation: 'create', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 12, name: 'Non-Admin PII Read on /issued_licenses or Escalation in /admins', collectionPath: '/issued_licenses/LIC-001', operation: 'get', expectedOutcome: 'PERMISSION_DENIED' },
];
