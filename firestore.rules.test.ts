/**
 * Firestore Security Rules TDD Specification ("Dirty Dozen" Verification Suite)
 * Verifies that all 12 adversarial attack vectors defined in security_spec.md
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
  { id: 1, name: 'Unauthenticated Read/Write on /workspaces/user_123', collectionPath: '/workspaces/user_123', operation: 'get', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified Email Spoof Attack', collectionPath: '/workspaces/user_123', operation: 'create', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 3, name: 'Identity Spoofing on Create (ownerId != auth.uid)', collectionPath: '/workspaces/user_123', operation: 'create', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 4, name: 'Cross-Tenant Workspace Read', collectionPath: '/workspaces/victim_1', operation: 'get', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 5, name: 'Blanket List Query Scraping without ownerId filter', collectionPath: '/workspaces', operation: 'list', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow Field Injection on Create (isSuperAdmin: true)', collectionPath: '/workspaces/user_123', operation: 'create', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 7, name: 'Shadow Field Injection on Update (hacked: true)', collectionPath: '/workspaces/user_123', operation: 'update', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 8, name: 'Immutable Field Mutation (ownerId / createdAt)', collectionPath: '/workspaces/user_123', operation: 'update', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 9, name: 'Client Timestamp Forgery (updatedAt != request.time)', collectionPath: '/workspaces/user_123', operation: 'update', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 10, name: 'ID Poisoning Attack (>128 chars or invalid regex)', collectionPath: '/workspaces/bad$id', operation: 'create', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 11, name: 'Value Poisoning / Oversized String Attack on brandName', collectionPath: '/workspaces/user_123', operation: 'update', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 12, name: 'Privilege Escalation in /admins/user_123', collectionPath: '/admins/user_123', operation: 'create', expectedOutcome: 'PERMISSION_DENIED' },
];
