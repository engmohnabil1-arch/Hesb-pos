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
import { ScrollArea } from './scroll-area';
import { cn } from '@/src/lib/utils';

export type AppShellTab =
  | 'pos'
  | 'products'
  | 'inventory'
  | 'kds'
  | 'reports'
  | 'settings';

export interface AppShellNavItem {
  id: AppShellTab;
  label: string;
}

export const APP_SHELL_NAV_ITEMS: AppShellNavItem[] = [
  { id: 'pos', label: 'الكاشير' },
  { id: 'products', label: 'المنتجات' },
  { id: 'inventory', label: 'المخزون' },
  { id: 'kds', label: 'المطبخ' },
  { id: 'reports', label: 'التقارير' },
  { id: 'settings', label: 'الإعدادات' },
];

const NAV_ICONS: Record<AppShellTab, React.ReactNode> = {
  pos: <LayoutGrid className="h-5 w-5" />,
  products: <Boxes className="h-5 w-5" />,
  inventory: <Boxes className="h-5 w-5" />,
  kds: <ChefHat className="h-5 w-5" />,
  reports: <BarChart3 className="h-5 w-5" />,
  settings: <Settings className="h-5 w-5" />,
};

export interface AppShellProps {
  storeName?: string;
  userName?: string;
  activeTab: AppShellTab;
  onNavigate: (tab: AppShellTab) => void;
  isDark?: boolean;
  onToggleDark?: () => void;
  isOnline?: boolean;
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
  children,
  className,
}) => (
  <div className={cn('flex min-h-screen bg-background text-foreground', className)}>
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-e bg-card md:flex">
      <div className="flex h-16 items-center gap-2 border-b px-4">
        <LayoutDashboard className="h-6 w-6 text-primary" />
        <div className="min-w-0">
          <p className="truncate font-extrabold">{storeName}</p>
          {userName ? (
            <p className="truncate text-xs text-muted-foreground">{userName}</p>
          ) : null}
        </div>
      </div>
      <ScrollArea className="flex-1">
        <nav className="space-y-1 p-3" aria-label="التنقل الرئيسي">
          {APP_SHELL_NAV_ITEMS.map((item) => (
            <Button
              key={item.id}
              type="button"
              variant={activeTab === item.id ? 'default' : 'ghost'}
              className="h-12 w-full justify-start gap-3 px-3 text-base"
              aria-current={activeTab === item.id ? 'page' : undefined}
              onClick={() => onNavigate(item.id)}
            >
              {NAV_ICONS[item.id]}
              <span>{item.label}</span>
            </Button>
          ))}
        </nav>
      </ScrollArea>
      <div className="flex items-center gap-2 border-t p-3 text-xs text-muted-foreground">
        {isOnline ? <Wifi className="h-4 w-4 text-primary" /> : <WifiOff className="h-4 w-4 text-destructive" />}
        <span>{isOnline ? 'متصل' : 'غير متصل'}</span>
        {onToggleDark ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="ms-auto h-11 w-11"
            onClick={onToggleDark}
            aria-label={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
        ) : null}
      </div>
    </aside>

    <div className="flex min-w-0 flex-1 flex-col">
      <header className="sticky top-0 z-10 flex h-16 items-center gap-2 border-b bg-card px-4 md:hidden">
        <LayoutDashboard className="h-6 w-6 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold">{storeName}</p>
          {userName ? <p className="truncate text-xs text-muted-foreground">{userName}</p> : null}
        </div>
        {isOnline ? <Wifi className="h-5 w-5 text-primary" /> : <WifiOff className="h-5 w-5 text-destructive" />}
        {onToggleDark ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-12 w-12"
            onClick={onToggleDark}
            aria-label={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
        ) : null}
      </header>

      <main className="min-w-0 flex-1 pb-20 md:pb-0">{children}</main>

      <nav
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="التنقل السفلي"
      >
        {APP_SHELL_NAV_ITEMS.map((item) => (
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
            <span className="truncate">{item.label}</span>
          </Button>
        ))}
      </nav>
    </div>
  </div>
);
