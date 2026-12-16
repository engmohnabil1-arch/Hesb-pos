import React from 'react';
import { Home, ChevronLeft, Store } from 'lucide-react';
import { Button } from './button';
import type { AppShellNavGroup, AppShellNavItem, AppShellTab } from './navigationTree';

export interface PageBreadcrumbBarProps {
  activeItem?: AppShellNavItem;
  activeGroup: AppShellNavGroup;
  homeTab: AppShellTab;
  showPosShortcut: boolean;
  activeBranchName?: string;
  subTabLabel?: string;
  onNavigate: (tab: AppShellTab) => void;
}

export const PageBreadcrumbBar: React.FC<PageBreadcrumbBarProps> = ({
  activeItem,
  activeGroup,
  homeTab,
  showPosShortcut,
  activeBranchName,
  subTabLabel,
  onNavigate,
}) => {
  const isAtHome = activeItem?.id === homeTab;

  return (
    <div
      className="flex min-h-10 shrink-0 items-center justify-between gap-3 border-b border-border bg-card/85 px-4 py-1.5 backdrop-blur-xs sm:px-6"
      aria-label="مسار الصفحة الحالية"
    >
      <div className="flex min-w-0 items-center gap-1.5 text-xs sm:text-[13px]">
        <button
          type="button"
          onClick={() => onNavigate(homeTab)}
          aria-label="العودة للرئيسية"
          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors cursor-pointer ${
            isAtHome
              ? 'bg-primary/12 text-primary'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <Home className="h-3.5 w-3.5" />
        </button>

        <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70 ltr:rotate-180" aria-hidden="true" />

        <span className="hidden shrink-0 font-medium text-muted-foreground sm:inline">
          {activeGroup.label}
        </span>

        <ChevronLeft
          className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground/70 sm:inline ltr:rotate-180"
          aria-hidden="true"
        />

        <h1 className="truncate font-bold text-foreground">
          {activeItem?.label ?? 'لوحة التحكم'}
        </h1>

        {subTabLabel ? (
          <>
            <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70 ltr:rotate-180" aria-hidden="true" />
            <span className="truncate font-semibold text-primary">{subTabLabel}</span>
          </>
        ) : null}

        {activeBranchName ? (
          <span className="hidden items-center gap-1.5 truncate text-xs text-muted-foreground md:inline-flex">
            <span aria-hidden="true">·</span>
            <span className="truncate">{activeBranchName}</span>
          </span>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {showPosShortcut && activeItem?.id !== 'pos' ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onNavigate('pos')}
            className="h-7.5 gap-1.5 rounded-lg border-primary/30 bg-primary/10 px-2.5 text-xs font-bold text-primary hover:bg-primary/15 hover:text-primary whitespace-nowrap shrink-0"
          >
            <Store className="h-3.5 w-3.5 shrink-0" />
            <span>نقطة البيع</span>
          </Button>
        ) : null}
      </div>
    </div>
  );
};
