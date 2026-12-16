/**
 * SECURITY (audit T4 / nav-tree-2026-12): هيكل عام معزول — props فقط، بلا منطق أعمال ولا routing.
 * الدخول ليس وجهة تنقّل؛ يُعرض خارج هذا الهيكل قبل تسجيل الدخول.
 * قائمة جانبية شجرية قابلة للطي + شريط مسار هرمي متجاوب متوافق مع هوية حِسبة (#0082DF / #22D3EE).
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  ChevronDown,
  PanelRightClose,
  PanelRightOpen,
  Menu,
  Moon,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Button } from './button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './dialog';
import { Separator } from './separator';
import { cn } from '@/src/lib/utils';
import {
  APP_SHELL_NAV_GROUPS,
  APP_SHELL_NAV_ITEMS,
  NAV_TAB_ICONS,
  loadNavPreferences,
  resolveActiveNavContext,
  saveNavPreferences,
  selectMobileQuickTabs,
  type AppShellGroupKey,
  type AppShellNavItem,
  type AppShellTab,
  type NavTreePreferences,
} from './navigationTree';
import { PageBreadcrumbBar } from './PageBreadcrumbBar';

export { APP_SHELL_NAV_ITEMS, type AppShellNavItem, type AppShellTab };

export interface AppShellProps {
  storeName?: string;
  userName?: string;
  activeBranchName?: string;
  subTabLabel?: string;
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
  activeBranchName,
  subTabLabel,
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
}) => {
  const [navPrefs, setNavPrefs] = useState<NavTreePreferences>(() => loadNavPreferences());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { activeItem, activeGroup, homeTab, hasPosTab } = useMemo(
    () => resolveActiveNavContext(items, activeTab),
    [items, activeTab],
  );

  // Auto-expand the group containing the newly active screen so users always see context in the tree
  useEffect(() => {
    setNavPrefs((prev) => {
      if (prev.expandedGroups[activeGroup.key]) return prev;
      const next: NavTreePreferences = {
        ...prev,
        expandedGroups: {
          ...prev.expandedGroups,
          [activeGroup.key]: true,
        },
      };
      saveNavPreferences(next);
      return next;
    });
  }, [activeGroup.key]);

  const toggleGroup = (groupKey: AppShellGroupKey) => {
    setNavPrefs((prev) => {
      const next: NavTreePreferences = {
        ...prev,
        expandedGroups: {
          ...prev.expandedGroups,
          [groupKey]: !prev.expandedGroups[groupKey],
        },
      };
      saveNavPreferences(next);
      return next;
    });
  };

  const toggleCompactRail = () => {
    setNavPrefs((prev) => {
      const next: NavTreePreferences = {
        ...prev,
        compactRail: !prev.compactRail,
      };
      saveNavPreferences(next);
      return next;
    });
  };

  const groupedSections = useMemo(
    () =>
      APP_SHELL_NAV_GROUPS.map((group) => {
        const groupItems = items.filter((item) => (item.group ?? 'system') === group.key);
        const totalBadge = groupItems.reduce((sum, item) => sum + (item.badge && item.badge > 0 ? item.badge : 0), 0);
        return {
          group,
          groupItems,
          totalBadge,
        };
      }).filter((section) => section.groupItems.length > 0),
    [items],
  );

  const mobileQuickTabs = useMemo(
    () => selectMobileQuickTabs(items, activeTab, 4),
    [items, activeTab],
  );

  const handleSelectNav = (tab: AppShellTab) => {
    setMobileMenuOpen(false);
    onNavigate(tab);
  };

  const renderTreeSections = (closeOnSelect = false) => (
    <div className="space-y-2">
      {groupedSections.map(({ group, groupItems, totalBadge }) => {
        const isExpanded = navPrefs.expandedGroups[group.key] ?? group.defaultExpanded;
        const GroupIcon = group.icon;
        const hasActiveChild = groupItems.some((item) => item.id === activeTab);

        return (
          <div key={group.key} className="space-y-1">
            <button
              type="button"
              onClick={() => toggleGroup(group.key)}
              aria-expanded={isExpanded}
              className={cn(
                'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-bold transition-colors cursor-pointer',
                hasActiveChild && !isExpanded
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
              )}
            >
              <GroupIcon
                className={cn(
                  'h-4 w-4 shrink-0',
                  hasActiveChild ? 'text-primary' : 'text-muted-foreground',
                )}
              />
              <span className="min-w-0 flex-1 truncate text-start whitespace-nowrap">{group.label}</span>
              {!isExpanded && totalBadge > 0 ? (
                <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums text-primary-foreground">
                  {totalBadge}
                </span>
              ) : null}
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 shrink-0 transition-transform duration-150',
                  !isExpanded && '-rotate-90 rtl:rotate-90',
                )}
              />
            </button>

            {isExpanded ? (
              <div className="ms-3 space-y-0.5 border-s border-border/80 ps-2">
                {groupItems.map((item) => {
                  const ItemIcon = NAV_TAB_ICONS[item.id] ?? LayoutDashboard;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => (closeOnSelect ? handleSelectNav(item.id) : onNavigate(item.id))}
                      className={cn(
                        'flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-xs transition-all duration-150 cursor-pointer active:scale-[0.98]',
                        isActive
                          ? 'bg-primary/12 font-bold text-primary ring-1 ring-primary/25'
                          : 'font-medium text-foreground/85 hover:bg-muted/70 hover:text-foreground',
                      )}
                    >
                      <ItemIcon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isActive ? 'text-primary' : 'text-muted-foreground',
                        )}
                      />
                      <span className="min-w-0 flex-1 truncate text-start whitespace-nowrap">{item.label}</span>
                      {item.badge !== undefined && item.badge > 0 ? (
                        <span
                          key={item.badge}
                          className={cn(
                            'rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums animate-hesba-pop',
                            isActive
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-primary/15 text-primary',
                          )}
                        >
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );

  return (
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
            'hidden shrink-0 flex-col border-e border-border bg-card transition-[width] duration-200 lg:flex',
            navPrefs.compactRail ? 'w-16' : 'w-60',
            fillHeight
              ? 'h-full min-h-0 overflow-hidden'
              : 'sticky top-0 h-[calc(100dvh-3.5rem)] max-h-[calc(100dvh-3.5rem)]',
          )}
        >
          {/* Sidebar Identity + Collapse-to-Rail Trigger */}
          <div
            className={cn(
              'flex h-12 shrink-0 items-center border-b border-border px-2.5',
              navPrefs.compactRail ? 'justify-center' : 'justify-between gap-2',
            )}
          >
            {!navPrefs.compactRail ? (
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
                  <LayoutDashboard className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold leading-tight text-foreground">{storeName}</p>
                  {userName ? (
                    <p className="truncate text-[11px] leading-tight text-muted-foreground">{userName}</p>
                  ) : null}
                </div>
              </div>
            ) : null}

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleCompactRail}
              title={navPrefs.compactRail ? 'توسيع القائمة الجانبية' : 'طي القائمة إلى أيقونات'}
              aria-label={navPrefs.compactRail ? 'توسيع القائمة الجانبية' : 'طي القائمة إلى أيقونات'}
              className="h-8 w-8 shrink-0 text-muted-foreground hover:text-primary"
            >
              {navPrefs.compactRail ? (
                <PanelRightOpen className="h-4 w-4 ltr:rotate-180" />
              ) : (
                <PanelRightClose className="h-4 w-4 ltr:rotate-180" />
              )}
            </Button>
          </div>

          {/* Collapsible Tree or Compact Rail */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {navPrefs.compactRail ? (
              <nav className="flex flex-col items-center gap-1.5 p-2" aria-label="التنقل المختصر">
                {groupedSections.map(({ group, groupItems }, sectionIdx) => (
                  <React.Fragment key={group.key}>
                    {sectionIdx > 0 ? <Separator className="my-1 w-8" /> : null}
                    {groupItems.map((item) => {
                      const ItemIcon = NAV_TAB_ICONS[item.id] ?? LayoutDashboard;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          title={item.label}
                          aria-label={item.label}
                          aria-current={isActive ? 'page' : undefined}
                          onClick={() => onNavigate(item.id)}
                          className={cn(
                            'relative flex h-10 w-10 items-center justify-center rounded-lg transition-colors cursor-pointer',
                            isActive
                              ? 'bg-primary/14 text-primary ring-1 ring-primary/30'
                              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                          )}
                        >
                          <ItemIcon className="h-4.5 w-4.5" />
                          {item.badge !== undefined && item.badge > 0 ? (
                            <span className="absolute -top-0.5 -end-0.5 min-w-4 rounded-full bg-primary px-1 text-center text-[9px] font-bold leading-4 tabular-nums text-primary-foreground">
                              {item.badge}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </React.Fragment>
                ))}
              </nav>
            ) : (
              <nav className="p-2.5" aria-label="التنقل الرئيسي">
                {renderTreeSections(false)}
              </nav>
            )}
          </div>

          {/* Connection & Theme Footer */}
          <div
            className={cn(
              'flex shrink-0 items-center border-t border-border px-2.5 py-2 text-[11px] text-muted-foreground',
              navPrefs.compactRail ? 'flex-col gap-1.5' : 'gap-2',
            )}
          >
            <div className="flex items-center gap-1.5" title={isOnline ? 'متصل' : 'غير متصل'}>
              {isOnline ? (
                <Wifi className="h-3.5 w-3.5 shrink-0 text-primary" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-destructive" />
              )}
              {!navPrefs.compactRail ? <span>{isOnline ? 'متصل' : 'غير متصل'}</span> : null}
            </div>
            {onToggleDark ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={cn('h-7 w-7 shrink-0', !navPrefs.compactRail && 'ms-auto')}
                onClick={onToggleDark}
                aria-label={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
                title={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
            ) : null}
          </div>

          {onFooterAction && !navPrefs.compactRail ? (
            <div className="shrink-0 border-t border-border p-2.5">
              <Button
                type="button"
                variant="outline"
                className="h-8.5 w-full text-xs font-bold whitespace-nowrap"
                onClick={onFooterAction}
              >
                {footerActionLabel ?? 'إجراء'}
              </Button>
            </div>
          ) : null}
        </aside>
      ) : null}

      <div className="flex min-w-0 min-h-0 flex-1 flex-col">
        {/* Compact Mobile Top Header */}
        <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center gap-2 border-b border-border bg-card px-3 md:hidden">
          {showNavigation ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9 shrink-0"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="فتح قائمة الأقسام"
            >
              <Menu className="h-5 w-5 text-primary" />
            </Button>
          ) : (
            <LayoutDashboard className="h-4 w-4 shrink-0 text-primary" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-extrabold leading-tight">{storeName}</p>
            {userName ? <p className="truncate text-[11px] leading-tight text-muted-foreground">{userName}</p> : null}
          </div>
          {isOnline ? <Wifi className="h-4 w-4 shrink-0 text-primary" /> : <WifiOff className="h-4 w-4 shrink-0 text-destructive" />}
          {onToggleDark ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={onToggleDark}
              aria-label={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          ) : null}
        </header>

        {/* Tablet Horizontal Bar + Tree Drawer Button */}
        {showNavigation ? (
          <nav
            className="hidden shrink-0 items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-border bg-card px-3 py-1.5 md:flex lg:hidden"
            aria-label="تنقل التابلت"
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 shrink-0 gap-1.5 rounded-lg border-primary/25 bg-primary/8 px-2.5 text-xs font-bold text-primary whitespace-nowrap"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="h-3.5 w-3.5" />
              <span>الأقسام</span>
            </Button>

            {items.map((item) => {
              const ItemIcon = NAV_TAB_ICONS[item.id] ?? LayoutDashboard;
              const isActive = activeTab === item.id;
              return (
                <Button
                  key={item.id}
                  type="button"
                  variant="ghost"
                  className={cn(
                    'h-8 shrink-0 gap-1.5 rounded-lg px-2.5 text-[11px] font-bold whitespace-nowrap transition-all duration-150 active:scale-[0.97]',
                    isActive
                      ? 'bg-primary/14 text-primary ring-1 ring-primary/25 hover:bg-primary/18'
                      : 'text-foreground/80 hover:bg-muted',
                  )}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onNavigate(item.id)}
                >
                  <ItemIcon className={cn('h-3.5 w-3.5 shrink-0', isActive ? 'text-primary' : 'text-muted-foreground')} />
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 ? (
                    <span
                      key={item.badge}
                      className="rounded-full bg-primary px-1.5 py-0 text-[10px] font-bold leading-4 tabular-nums text-primary-foreground animate-hesba-pop"
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </Button>
              );
            })}
          </nav>
        ) : null}

        {/* Hierarchical Breadcrumb Header (hidden in full-screen POS mode to preserve height) */}
        {showNavigation && !fillHeight ? (
          <PageBreadcrumbBar
            activeItem={activeItem}
            activeGroup={activeGroup}
            homeTab={homeTab}
            showPosShortcut={hasPosTab}
            activeBranchName={activeBranchName}
            subTabLabel={subTabLabel}
            onNavigate={onNavigate}
          />
        ) : null}

        <main className={cn('min-w-0 min-h-0 flex-1 md:pb-0', fillHeight ? 'overflow-hidden' : 'pb-18')}>
          {children}
        </main>

        {/* Mobile Bottom Bar: max 4 quick operational destinations + 1 Full-Tree Menu button */}
        {showNavigation && !fillHeight ? (
          <nav
            className="fixed inset-x-0 bottom-0 z-20 grid grid-flow-col auto-cols-fr border-t border-border bg-card/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)] md:hidden"
            aria-label="التنقل السفلي"
          >
            {mobileQuickTabs.map((item) => {
              const ItemIcon = NAV_TAB_ICONS[item.id] ?? LayoutDashboard;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onNavigate(item.id)}
                  className={cn(
                    'relative flex h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold transition-colors cursor-pointer',
                    isActive ? 'bg-primary/12 text-primary font-bold' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <ItemIcon className={cn('h-4 w-4 shrink-0', isActive && 'text-primary')} />
                  <span className="max-w-full truncate">{item.shortLabel ?? item.label}</span>
                  {item.badge !== undefined && item.badge > 0 ? (
                    <span className="absolute top-1.5 end-2 rounded-full bg-primary px-1.5 text-[9px] font-bold leading-3.5 tabular-nums text-primary-foreground">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="كل الأقسام"
              className={cn(
                'flex h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold transition-colors cursor-pointer',
                mobileMenuOpen ? 'bg-primary/12 text-primary font-bold' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Menu className="h-4 w-4 shrink-0" />
              <span className="truncate">القائمة</span>
            </button>
          </nav>
        ) : null}

        {/* Full Collapsible Navigation Tree Modal for Mobile & Tablet */}
        {showNavigation ? (
          <Dialog open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <DialogContent className="max-h-[85dvh] max-w-sm overflow-y-auto p-4 sm:p-5">
              <DialogHeader className="text-start">
                <DialogTitle className="text-base font-extrabold">{storeName}</DialogTitle>
                <DialogDescription className="text-xs">
                  {activeBranchName ? `${activeBranchName} · ` : ''}
                  {userName || 'قائمة الأقسام والشاشات'}
                </DialogDescription>
              </DialogHeader>

              <div className="mt-2">{renderTreeSections(true)}</div>

              {onFooterAction ? (
                <div className="mt-3 border-t border-border pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 w-full text-xs font-bold"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onFooterAction();
                    }}
                  >
                    {footerActionLabel ?? 'إجراء'}
                  </Button>
                </div>
              ) : null}
            </DialogContent>
          </Dialog>
        ) : null}
      </div>
    </div>
  );
};
