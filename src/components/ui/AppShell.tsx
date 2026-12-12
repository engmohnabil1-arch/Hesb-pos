/**
 * SECURITY (audit T4): هيكل عام معزول — props فقط، بلا منطق أعمال ولا routing.
 * الدخول ليس وجهة تنقّل؛ يُعرض خارج هذا الهيكل قبل تسجيل الدخول.
 */
import React from 'react';
import {
  LayoutDashboard,
  LayoutGrid,
  Boxes,
  ChefHat,
  BarChart3,
  Settings,
  Moon,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Button } from './button';
import { cn } from '@/src/lib/utils';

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

export interface AppShellNavItem {
  id: AppShellTab;
  label: string;
  shortLabel?: string;
  group?: 'overview' | 'operations' | 'finance' | 'system';
  badge?: number;
}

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

const NAV_ICONS: Record<AppShellTab, React.ReactNode> = {
  dashboard: <LayoutDashboard className="h-4 w-4 shrink-0" />,
  pos: <LayoutGrid className="h-4 w-4 shrink-0" />,
  tables: <LayoutGrid className="h-4 w-4 shrink-0" />,
  delivery: <LayoutGrid className="h-4 w-4 shrink-0" />,
  aggregators: <LayoutGrid className="h-4 w-4 shrink-0" />,
  kds: <ChefHat className="h-4 w-4 shrink-0" />,
  inventory: <Boxes className="h-4 w-4 shrink-0" />,
  wholesale: <Boxes className="h-4 w-4 shrink-0" />,
  suppliers: <Boxes className="h-4 w-4 shrink-0" />,
  expenses: <Boxes className="h-4 w-4 shrink-0" />,
  staff: <Boxes className="h-4 w-4 shrink-0" />,
  reports: <BarChart3 className="h-4 w-4 shrink-0" />,
  permissions: <Settings className="h-4 w-4 shrink-0" />,
  code: <Settings className="h-4 w-4 shrink-0" />,
  about: <LayoutDashboard className="h-4 w-4 shrink-0" />,
};

export interface AppShellProps {
  storeName?: string;
  userName?: string;
  activeTab: AppShellTab;
  onNavigate: (tab: AppShellTab) => void;
  isDark?: boolean;
  onToggleDark?: () => void;
  isOnline?: boolean;
  /** Visible nav items (already permission-filtered by the caller). Defaults to all 15. */
  items?: AppShellNavItem[];
  /** Optional footer action (e.g. shift closing) — caller keeps its own license gate. */
  footerActionLabel?: string;
  onFooterAction?: () => void;
  /** SECURITY (audit UI-finalize3): وضع الشاشة الممتلئة (POS) — ارتفاع 100dvh ومنطقة محتوى بلا سكرول خارجي. */
  fillHeight?: boolean;
  /** التنقّل (السايدبار/السفلي) اختياري — يُخفى في الوضع المخصص pos/kds. */
  showNavigation?: boolean;
  children: React.ReactNode;
  className?: string;
}

export const AppShell: React.FC<AppShellProps> = ({
  storeName = 'Hesb POS',
  userName,
  activeTab,
  onNavigate,
  isDark = false,
  onToggleDark,
  isOnline = true,
  items = APP_SHELL_NAV_ITEMS,
  footerActionLabel,
  onFooterAction,
  fillHeight = false,
  showNavigation = true,
  children,
  className,
}) => (
  <div
    className={cn(
      fillHeight
        ? 'flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background text-foreground lg:flex-row'
        : 'flex min-h-0 flex-1 bg-background text-foreground',
      className,
    )}
  >
    {showNavigation ? (
    <aside
      className={cn(
        'hidden w-48 xl:w-52 shrink-0 flex-col border-e bg-card lg:flex',
        fillHeight ? 'h-full min-h-0 overflow-hidden' : 'sticky top-0 h-[calc(100dvh-3.5rem)] max-h-[calc(100dvh-3.5rem)]',
      )}
    >
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
        <LayoutDashboard className="h-4 w-4 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold leading-tight">{storeName}</p>
          {userName ? (
            <p className="truncate text-[11px] leading-tight text-muted-foreground">{userName}</p>
          ) : null}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <nav className="space-y-2 p-2" aria-label="التنقل الرئيسي">
          {(['overview', 'operations', 'finance', 'system'] as const).map((groupKey) => {
            const groupItems = items.filter((i) => (i.group ?? 'system') === groupKey);
            if (groupItems.length === 0) return null;
            const groupLabel =
              groupKey === 'overview'
                ? 'المتابعة والتقارير'
                : groupKey === 'operations'
                  ? 'العمليات المباشرة'
                  : groupKey === 'finance'
                    ? 'المخزون والحسابات'
                    : 'الإدارة والنظام';
            return (
              <div key={groupKey} className="space-y-0.5">
                <p className="px-2.5 pb-0.5 text-[10px] font-bold text-muted-foreground">{groupLabel}</p>
                {groupItems.map((item) => (
            <Button
              key={item.id}
              type="button"
              variant={activeTab === item.id ? 'default' : 'ghost'}
              className="h-8.5 w-full justify-start gap-2.5 rounded-lg px-2.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98]"
              aria-current={activeTab === item.id ? 'page' : undefined}
              onClick={() => onNavigate(item.id)}
            >
              {NAV_ICONS[item.id]}
              <span className="min-w-0 flex-1 truncate text-start">{item.label}</span>
              {item.badge !== undefined && item.badge > 0 ? (
                <span
                  key={item.badge}
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums animate-hesba-pop ${
                    activeTab === item.id
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-primary text-primary-foreground'
                  }`}
                >
                  {item.badge}
                </span>
              ) : null}
            </Button>
                ))}
              </div>
            );
          })}
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-2 border-t px-3 py-1.5 text-[11px] text-muted-foreground">
        {isOnline ? <Wifi className="h-3.5 w-3.5 text-primary" /> : <WifiOff className="h-3.5 w-3.5 text-destructive" />}
        <span>{isOnline ? 'متصل' : 'غير متصل'}</span>
        {onToggleDark ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="ms-auto h-7 w-7"
            onClick={onToggleDark}
            aria-label={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        ) : null}
      </div>
      {onFooterAction ? (
        <div className="shrink-0 border-t p-2">
          <Button
            type="button"
            variant="outline"
            className="h-8 w-full text-xs font-bold"
            onClick={onFooterAction}
          >
            {footerActionLabel ?? 'إجراء'}
          </Button>
        </div>
      ) : null}
    </aside>
    ) : null}

    <div className="flex min-w-0 min-h-0 flex-1 flex-col">
      <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center gap-2 border-b bg-card px-3 md:hidden">
        <LayoutDashboard className="h-4 w-4 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold leading-tight">{storeName}</p>
          {userName ? <p className="truncate text-[11px] leading-tight text-muted-foreground">{userName}</p> : null}
        </div>
        {isOnline ? <Wifi className="h-4 w-4 text-primary" /> : <WifiOff className="h-4 w-4 text-destructive" />}
        {onToggleDark ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={onToggleDark}
            aria-label={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        ) : null}
      </header>

      {showNavigation ? (
        <nav
          className="hidden md:flex lg:hidden shrink-0 items-center gap-1 overflow-x-auto no-scrollbar border-b bg-card px-2.5 py-1"
          aria-label="تنقل التابلت"
        >
          {items.map((item) => (
            <Button
              key={item.id}
              type="button"
              variant={activeTab === item.id ? 'default' : 'ghost'}
              className="h-7.5 shrink-0 gap-1.5 rounded-lg px-2.5 text-[11px] font-bold whitespace-nowrap transition-all duration-150 active:scale-[0.97]"
              aria-current={activeTab === item.id ? 'page' : undefined}
              onClick={() => onNavigate(item.id)}
            >
              {NAV_ICONS[item.id]}
              <span>{item.label}</span>
              {item.badge !== undefined && item.badge > 0 ? (
                <span
                  key={item.badge}
                  className={`rounded-full px-1.5 py-0 text-[10px] font-bold leading-4 tabular-nums animate-hesba-pop ${
                    activeTab === item.id
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-primary text-primary-foreground'
                  }`}
                >
                  {item.badge}
                </span>
              ) : null}
            </Button>
          ))}
          <div className="ms-auto flex shrink-0 items-center gap-1.5 ps-2 text-[11px] text-muted-foreground">
            {isOnline ? <Wifi className="h-3.5 w-3.5 text-primary" /> : <WifiOff className="h-3.5 w-3.5 text-destructive" />}
            <span>{isOnline ? 'متصل' : 'غير متصل'}</span>
          </div>
        </nav>
      ) : null}

      <main className={cn('min-w-0 min-h-0 flex-1 md:pb-0', fillHeight ? 'overflow-hidden' : 'pb-20')}>{children}</main>

      {showNavigation && !fillHeight ? (
      <nav
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="التنقل السفلي"
      >
        {items.map((item) => (
          <Button
            key={item.id}
            type="button"
            variant="ghost"
            className={cn(
              'flex h-14 flex-col gap-0.5 rounded-none px-1 text-[11px]',
              activeTab === item.id && 'bg-primary text-primary-foreground hover:bg-primary',
            )}
            aria-current={activeTab === item.id ? 'page' : undefined}
            onClick={() => onNavigate(item.id)}
          >
            {NAV_ICONS[item.id]}
            <span className="truncate">{item.shortLabel ?? item.label}</span>
            {item.badge !== undefined && item.badge > 0 ? (
              <span className="rounded-full bg-destructive px-1.5 text-[10px] font-bold tabular-nums text-destructive-foreground">
                {item.badge}
              </span>
            ) : null}
          </Button>
        ))}
      </nav>
      ) : null}
    </div>
  </div>
);
