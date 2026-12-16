// Phase 6 guard: Unified Electric Cyan theme (#0082DF light / #22D3EE dark) + advanced-tab hiding.
// - Owner decision (2026-12-13): all 13 sectors share the unified Electric Cyan identity
//   (#0082DF light / #22D3EE dark) and shared branding icons across CSS, JS theme tokens, and PWA meta.
// - Cashiers must not see advanced tabs (reports/staff/suppliers/...);
//   managers see staff+reports only with profit-view permission.
import { readFileSync } from 'node:fs';
import {
  getVisibleTabsForRole,
  canRoleAccessTab,
  fallbackTabForRole,
  isAdvancedTab,
  type TabVisibilityContext,
} from '../src/utils/tabVisibility.ts';
import { LUXURY_13_SECTOR_LIST } from '../src/utils/sectorLuxuryTheme.ts';

const failures: string[] = [];
function check(name: string, cond: boolean, detail = '') {
  if (!cond) failures.push(detail ? `${name} — ${detail}` : name);
}

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const theme = readFileSync(new URL('../src/utils/sectorLuxuryTheme.ts', import.meta.url), 'utf8');
const viteCfg = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8');
const nav = readFileSync(new URL('../src/components/Navigation.tsx', import.meta.url), 'utf8');

for (const hex of ['#0082DF', '#22D3EE', '#E0F2FE', '#0F3242']) {
  check(`css has ${hex}`, css.toUpperCase().includes(hex.toUpperCase()));
  check(`theme has ${hex}`, theme.toUpperCase().includes(hex.toUpperCase()), 'sectorLuxuryTheme must carry unified cyan hex');
}
check('all 13 sectors use #0082DF light primary', LUXURY_13_SECTOR_LIST.every((s) => s.hex === '#0082DF' && s.m3Primary === '#0082DF'));
check('all 13 sectors use #22D3EE dark primary', LUXURY_13_SECTOR_LIST.every((s) => s.onDarkHex === '#22D3EE' && s.m3DarkPrimary === '#22D3EE'));
check('vite.config SECTOR_PWA_META unifies themeColor to #0082DF', !/themeColor:\s*'#(?!0082DF)[0-9A-Fa-f]+'/.test(viteCfg));
check('old ruby gone from css patisserie block', !css.includes('--md-sys-color-primary: #A61B46'));
check('old ruby gone from theme', !theme.includes("hex: '#A61B46'"));
check('light unified cyan block present', css.includes('[data-sector="patisserie_sweets"]') && css.includes('--md-sys-color-primary: #0082DF !important'));
check('dark unified cyan block present', css.includes('--md-sys-color-primary: #22D3EE !important'));

// ── tab visibility ──────────────────────────────────────────────────────────
const full: TabVisibilityContext = {
  showTables: true,
  showDelivery: true,
  showKds: true,
  cashierCanEditPrices: true,
  managerCanApproveExpenses: true,
  managerCanViewNetProfits: true,
  managerCanEditMenu: true,
};
const restricted: TabVisibilityContext = {
  ...full,
  cashierCanEditPrices: false,
  managerCanApproveExpenses: false,
  managerCanViewNetProfits: false,
  managerCanEditMenu: false,
};

const cashier = getVisibleTabsForRole('cashier', full);
for (const t of ['reports', 'staff', 'suppliers', 'wholesale', 'permissions', 'dashboard', 'expenses'] as const) {
  check(`cashier cannot see ${t}`, !cashier.includes(t), cashier.join(','));
}
check('cashier sees pos', cashier.includes('pos'));
check('cashier sees tables when enabled', cashier.includes('tables'));
check('cashier inventory gated by canEditPrices', cashier.includes('inventory'));
const cashierNoPrices = getVisibleTabsForRole('cashier', restricted);
check('cashier without canEditPrices: no inventory', !cashierNoPrices.includes('inventory'));

const managerFull = getVisibleTabsForRole('manager', full);
check('manager full sees reports+staff', managerFull.includes('reports') && managerFull.includes('staff'));
check('manager full sees expenses', managerFull.includes('expenses'));
const managerRestricted = getVisibleTabsForRole('manager', restricted);
check('manager w/o profit view: no reports/staff/dashboard', !managerRestricted.includes('reports') && !managerRestricted.includes('staff') && !managerRestricted.includes('dashboard'));
check('manager w/o expense approval: no expenses', !managerRestricted.includes('expenses'));
check('manager still sees pos', managerRestricted.includes('pos'));

const accountant = getVisibleTabsForRole('accountant', full);
check('accountant sees reports/dashboard', accountant.includes('reports') && accountant.includes('dashboard'));
check('accountant cannot see pos/staff', !accountant.includes('pos') && !accountant.includes('staff'));

const admin = getVisibleTabsForRole('admin', full);
for (const t of ['dashboard', 'reports', 'pos', 'inventory', 'suppliers', 'wholesale', 'expenses', 'staff', 'permissions'] as const) {
  check(`admin sees ${t}`, admin.includes(t));
}

check('canRoleAccessTab cashier/reports=false', canRoleAccessTab('cashier', 'reports', full) === false);
check('canRoleAccessTab admin/reports=true', canRoleAccessTab('admin', 'reports', full) === true);
check('fallback cashier → pos', fallbackTabForRole('cashier', full) === 'pos');
check('fallback manager restricted → pos', fallbackTabForRole('manager', restricted) === 'pos');
check('isAdvancedTab reports', isAdvancedTab('reports') === true);
check('isAdvancedTab pos=false', isAdvancedTab('pos') === false);

// Navigation enforces the helper
check('Navigation uses getVisibleTabsForRole', nav.includes('getVisibleTabsForRole'));
check('Navigation manager staff gated', nav.includes("show: Boolean(permissions?.manager?.canViewNetProfits)"));

if (failures.length) {
  console.error('phase6 theme+visibility: FAIL\n' + failures.join('\n'));
  process.exit(1);
}
console.log('phase6 theme+visibility: 36/36 passed');
