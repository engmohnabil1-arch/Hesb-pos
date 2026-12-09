// Phase 6 — role visibility ("hide advanced screens from those who don't
// need them"). Single source of truth for which tabs each role sees.
// Pure logic (no React) so it is unit-testable and reusable by Navigation
// (renders visible tabs) and App (guards forced navigation).
import type { ActiveTab, UserRole } from '../types';

export type TabVisibilityContext = {
  showTables: boolean;
  showDelivery: boolean;
  showKds: boolean;
  /** Cashier may edit menu prices (from AppPermissions). */
  cashierCanEditPrices: boolean;
  /** Manager may approve expenses (from AppPermissions). */
  managerCanApproveExpenses: boolean;
  /** Manager may view net profits / dashboard (from AppPermissions). */
  managerCanViewNetProfits: boolean;
  /** Manager may edit the menu (from AppPermissions). */
  managerCanEditMenu: boolean;
};

/**
 * Tabs each role may open. Advanced screens (reports, staff/payroll,
 * suppliers, wholesale receivables, settings) stay hidden from cashiers;
 * the cashier branch keeps the profile/hr partial tabs hidden too.
 * `dedicatedMode` handling stays in Navigation (pos/kds devices).
 */
export function getVisibleTabsForRole(
  role: UserRole,
  ctx: TabVisibilityContext
): ActiveTab[] {
  switch (role) {
    case 'cashier':
      return [
        'pos',
        ...(ctx.showTables ? (['tables'] as ActiveTab[]) : []),
        ...(ctx.showDelivery ? (['delivery'] as ActiveTab[]) : []),
        ...(ctx.showKds ? (['kds'] as ActiveTab[]) : []),
        ...(ctx.cashierCanEditPrices ? (['inventory'] as ActiveTab[]) : []),
      ];
    case 'manager':
      return [
        ...(ctx.managerCanViewNetProfits ? (['dashboard'] as ActiveTab[]) : []),
        'pos',
        ...(ctx.showTables ? (['tables'] as ActiveTab[]) : []),
        ...(ctx.showDelivery ? (['delivery'] as ActiveTab[]) : []),
        ...(ctx.showKds ? (['kds'] as ActiveTab[]) : []),
        ...(ctx.managerCanEditMenu ? (['inventory'] as ActiveTab[]) : []),
        ...(ctx.managerCanApproveExpenses ? (['expenses'] as ActiveTab[]) : []),
        ...(ctx.managerCanViewNetProfits ? (['staff', 'reports'] as ActiveTab[]) : []),
      ];
    case 'accountant':
      return ['reports', 'dashboard', 'inventory', 'suppliers', 'wholesale', 'expenses'];
    case 'admin':
    default:
      return [
        'dashboard',
        'reports',
        'pos',
        ...(ctx.showTables ? (['tables'] as ActiveTab[]) : []),
        ...(ctx.showDelivery ? (['delivery'] as ActiveTab[]) : []),
        ...(ctx.showKds ? (['kds'] as ActiveTab[]) : []),
        'inventory',
        'suppliers',
        'wholesale',
        'expenses',
        'staff',
        'permissions',
        'about',
      ];
  }
}

export function canRoleAccessTab(
  role: UserRole,
  tab: ActiveTab,
  ctx: TabVisibilityContext
): boolean {
  return getVisibleTabsForRole(role, ctx).includes(tab);
}

/** Where a role with no access to `tab` should be sent instead. */
export function fallbackTabForRole(role: UserRole, ctx: TabVisibilityContext): ActiveTab {
  const visible = getVisibleTabsForRole(role, ctx);
  if (visible.includes('pos')) return 'pos';
  return visible[0] ?? 'pos';
}

/** Tabs only meaningful for admin/accountant/manager oversight. */
export const ADVANCED_TABS: readonly ActiveTab[] = [
  'reports',
  'staff',
  'suppliers',
  'wholesale',
  'permissions',
  'dashboard',
] as const;

export function isAdvancedTab(tab: ActiveTab): boolean {
  return (ADVANCED_TABS as readonly string[]).includes(tab);
}
