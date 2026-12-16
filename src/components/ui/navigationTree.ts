import type React from 'react';
import {
  LayoutDashboard,
  BarChart3,
  Store,
  Utensils,
  Truck,
  ChefHat,
  Blocks,
  Boxes,
  PackageCheck,
  Users,
  Wallet,
  UserCheck,
  Settings,
  QrCode,
  Info,
} from 'lucide-react';

export type AppShellTab =
  | 'dashboard'
  | 'pos'
  | 'tables'
  | 'delivery'
  | 'aggregators'
  | 'kds'
  | 'inventory'
  | 'wholesale'
  | 'suppliers'
  | 'expenses'
  | 'staff'
  | 'reports'
  | 'permissions'
  | 'code'
  | 'about';

export type AppShellGroupKey = 'overview' | 'operations' | 'finance' | 'system';

export interface AppShellNavItem {
  id: AppShellTab;
  label: string;
  shortLabel?: string;
  group?: AppShellGroupKey;
  badge?: number;
}

export interface AppShellNavGroup {
  key: AppShellGroupKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultExpanded: boolean;
}

export const APP_SHELL_NAV_GROUPS: AppShellNavGroup[] = [
  {
    key: 'overview',
    label: 'المتابعة والتقارير',
    icon: BarChart3,
    defaultExpanded: true,
  },
  {
    key: 'operations',
    label: 'العمليات المباشرة',
    icon: Store,
    defaultExpanded: true,
  },
  {
    key: 'finance',
    label: 'المخزون والحسابات',
    icon: Boxes,
    defaultExpanded: true,
  },
  {
    key: 'system',
    label: 'الإدارة والنظام',
    icon: Settings,
    defaultExpanded: false,
  },
];

export const APP_SHELL_NAV_ITEMS: AppShellNavItem[] = [
  { id: 'dashboard', label: 'نظرة عامة', shortLabel: 'الرئيسية', group: 'overview' },
  { id: 'reports', label: 'التقارير والضرائب', shortLabel: 'التقارير', group: 'overview' },
  { id: 'pos', label: 'نقطة البيع', shortLabel: 'الكاشير', group: 'operations' },
  { id: 'tables', label: 'الطاولات والصالة', shortLabel: 'الطاولات', group: 'operations' },
  { id: 'delivery', label: 'طلبات التوصيل', shortLabel: 'التوصيل', group: 'operations' },
  { id: 'kds', label: 'شاشة المطبخ', shortLabel: 'المطبخ', group: 'operations' },
  { id: 'aggregators', label: 'المنصات والتجميعات', shortLabel: 'المنصات', group: 'operations' },
  { id: 'inventory', label: 'الأصناف والمخزون', shortLabel: 'المخزون', group: 'finance' },
  { id: 'suppliers', label: 'الموردين والمشتريات', shortLabel: 'الموردين', group: 'finance' },
  { id: 'wholesale', label: 'العملاء والآجل', shortLabel: 'العملاء', group: 'finance' },
  { id: 'expenses', label: 'المصروفات والخزينة', shortLabel: 'المصروفات', group: 'finance' },
  { id: 'staff', label: 'شؤون الموظفين', shortLabel: 'الموظفين', group: 'system' },
  { id: 'permissions', label: 'الإعدادات والصلاحيات', shortLabel: 'الإعدادات', group: 'system' },
  { id: 'code', label: 'الأكواد والتصنيفات', shortLabel: 'الأكواد', group: 'system' },
  { id: 'about', label: 'عن النظام', shortLabel: 'عن النظام', group: 'system' },
];

export const NAV_TAB_ICONS: Record<AppShellTab, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  reports: BarChart3,
  pos: Store,
  tables: Utensils,
  delivery: Truck,
  kds: ChefHat,
  aggregators: Blocks,
  inventory: Boxes,
  suppliers: PackageCheck,
  wholesale: Users,
  expenses: Wallet,
  staff: UserCheck,
  permissions: Settings,
  code: QrCode,
  about: Info,
};

export interface NavTreePreferences {
  expandedGroups: Record<AppShellGroupKey, boolean>;
  compactRail: boolean;
}

const NAV_PREFS_STORAGE_KEY = 'hesba_nav_tree_prefs_v1';

export function getDefaultNavPreferences(): NavTreePreferences {
  return {
    expandedGroups: {
      overview: true,
      operations: true,
      finance: true,
      system: false,
    },
    compactRail: false,
  };
}

export function loadNavPreferences(): NavTreePreferences {
  const defaults = getDefaultNavPreferences();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(NAV_PREFS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<NavTreePreferences>;
    return {
      compactRail: Boolean(parsed.compactRail),
      expandedGroups: {
        overview: parsed.expandedGroups?.overview ?? defaults.expandedGroups.overview,
        operations: parsed.expandedGroups?.operations ?? defaults.expandedGroups.operations,
        finance: parsed.expandedGroups?.finance ?? defaults.expandedGroups.finance,
        system: parsed.expandedGroups?.system ?? defaults.expandedGroups.system,
      },
    };
  } catch {
    return defaults;
  }
}

export function saveNavPreferences(prefs: NavTreePreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NAV_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private mode failures safely
  }
}

export function resolveActiveNavContext(items: AppShellNavItem[], activeTab: AppShellTab) {
  const activeItem = items.find((i) => i.id === activeTab) ?? APP_SHELL_NAV_ITEMS.find((i) => i.id === activeTab);
  const groupKey: AppShellGroupKey = activeItem?.group ?? 'system';
  const activeGroup = APP_SHELL_NAV_GROUPS.find((g) => g.key === groupKey) ?? APP_SHELL_NAV_GROUPS[0];
  const homeTab: AppShellTab =
    items.find((i) => i.id === 'dashboard')?.id ??
    items.find((i) => i.id === 'pos')?.id ??
    items[0]?.id ??
    'pos';
  const hasPosTab = items.some((i) => i.id === 'pos');

  return {
    activeItem,
    activeGroup,
    homeTab,
    hasPosTab,
  };
}

const MOBILE_PRIORITY_ORDER: AppShellTab[] = [
  'dashboard',
  'pos',
  'inventory',
  'reports',
  'tables',
  'delivery',
  'kds',
  'expenses',
  'permissions',
];

export function selectMobileQuickTabs(items: AppShellNavItem[], activeTab: AppShellTab, maxSlots = 4): AppShellNavItem[] {
  if (items.length <= maxSlots) return items;
  const selected: AppShellNavItem[] = [];
  const pushIfPresent = (id: AppShellTab) => {
    if (selected.length >= maxSlots || selected.some((x) => x.id === id)) return;
    const found = items.find((x) => x.id === id);
    if (found) selected.push(found);
  };

  for (const priorityId of MOBILE_PRIORITY_ORDER) {
    pushIfPresent(priorityId);
  }
  for (const item of items) {
    if (selected.length >= maxSlots) break;
    pushIfPresent(item.id);
  }

  // Always guarantee the currently active screen is visible or highlighted in the quick bar
  if (!selected.some((x) => x.id === activeTab)) {
    const activeItem = items.find((x) => x.id === activeTab);
    if (activeItem && selected.length > 0) {
      selected[selected.length - 1] = activeItem;
    }
  }

  return selected;
}
