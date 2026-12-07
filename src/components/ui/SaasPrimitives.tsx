import React from 'react';
import { Moon, Search, Sun, X } from 'lucide-react';

export type UiColorMode = 'light' | 'dark';

export interface ThemeModeToggleProps {
  colorMode: UiColorMode;
  onToggle: () => void;
  isEn?: boolean;
  compact?: boolean;
  className?: string;
}

export const ThemeModeToggle: React.FC<ThemeModeToggleProps> = ({
  colorMode,
  onToggle,
  isEn = false,
  compact = false,
  className = '',
}) => {
  const isDark = colorMode === 'dark';
  const label = isDark
    ? isEn
      ? 'Light Mode'
      : 'الوضع النهاري'
    : isEn
    ? 'Dark Mode'
    : 'الوضع الليلي';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
        compact ? 'h-9 w-9 p-0' : 'h-9 px-3 text-xs font-bold'
      } ${className}`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-amber-400 shrink-0" />
      ) : (
        <Moon className="h-4 w-4 text-[var(--md-sys-color-primary)] shrink-0" />
      )}
      {!compact && <span>{isDark ? (isEn ? 'Light' : 'نهاري') : isEn ? 'Dark' : 'ليلي'}</span>}
    </button>
  );
};

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  meta?: string;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  icon,
  meta,
  actions,
  className = '',
}) => (
  <div
    className={`rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-4 py-3.5 sm:px-5 sm:py-4 flex flex-wrap items-start xl:items-center justify-between gap-3.5 ${className}`}
  >
    <div className="flex items-start gap-3.5 min-w-[240px] flex-1">
      {icon && (
        <div className="h-10 w-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0 mt-0.5">
          {icon}
        </div>
      )}
      <div className="min-w-0 flex-1">
        {meta && (
          <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-0.5 truncate">
            {meta}
          </div>
        )}
        <h2 className="text-base sm:text-lg font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight leading-snug">
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
    </div>
    {actions && (
      <div className="flex flex-wrap items-center gap-2 max-w-full">
        {actions}
      </div>
    )}
  </div>
);

export interface MetricCellProps {
  label: string;
  value: React.ReactNode;
  footnote?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'obsidian';
  onClick?: () => void;
}

export const MetricCell: React.FC<MetricCellProps> = ({
  label,
  value,
  footnote,
  icon,
  tone = 'default',
  onClick,
}) => {
  const isAccentContainer = tone === 'obsidian';
  const valueToneClass = isAccentContainer
    ? 'text-[var(--md-sys-color-on-primary-container)]'
    : tone === 'success'
    ? 'text-emerald-700 dark:text-emerald-300'
    : tone === 'warning'
    ? 'text-amber-700 dark:text-amber-300'
    : tone === 'danger'
    ? 'text-rose-700 dark:text-rose-300'
    : 'text-[var(--md-sys-color-on-surface)]';

  const content = (
    <div
      className={`p-4 flex flex-col justify-between gap-2.5 h-full ${
        isAccentContainer
          ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
          : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)]'
      } ${
        onClick
          ? 'hover:bg-[var(--md-sys-color-surface-container-low)] transition-colors cursor-pointer text-right w-full'
          : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-xs font-bold ${
            isAccentContainer
              ? 'text-[var(--md-sys-color-on-primary-container)] opacity-85'
              : 'text-[var(--md-sys-color-on-surface-variant)]'
          }`}
        >
          {label}
        </span>
        {icon && (
          <span
            className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
              isAccentContainer
                ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-primary)]'
            }`}
          >
            {icon}
          </span>
        )}
      </div>
      <div
        className={`text-lg sm:text-xl font-extrabold font-mono tabular-nums tracking-tight ${valueToneClass}`}
      >
        {value}
      </div>
      {footnote && (
        <div
          className={`text-[11px] font-medium pt-2 border-t ${
            isAccentContainer
              ? 'border-[var(--md-sys-color-on-primary-container)]/15 text-[var(--md-sys-color-on-primary-container)] opacity-80'
              : 'border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)]'
          }`}
        >
          {footnote}
        </div>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="text-right w-full focus-visible:outline-none"
      >
        {content}
      </button>
    );
  }
  return content;
};

export interface Md3KpiGridProps {
  columnsClass?: string;
  children: React.ReactNode;
  className?: string;
}

export const Md3KpiGrid: React.FC<Md3KpiGridProps> = ({
  columnsClass = 'grid-cols-2 lg:grid-cols-4',
  children,
  className = '',
}) => (
  <div
    className={`md3-kpi-grid grid ${columnsClass} divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--md-sys-color-outline-variant)] ${className}`}
  >
    {children}
  </div>
);

export interface Md3DataTableShellProps {
  title?: string;
  meta?: string;
  toolbar?: React.ReactNode;
  density?: 'standard' | 'compact';
  onToggleDensity?: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const Md3DataTableShell: React.FC<Md3DataTableShellProps> = ({
  title,
  meta,
  toolbar,
  density = 'standard',
  onToggleDensity,
  footer,
  children,
  className = '',
}) => (
  <div
    className={`rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] overflow-hidden ${className}`}
  >
    {(title || toolbar || onToggleDensity) && (
      <div className="px-4 py-3 bg-[var(--md-sys-color-surface-container-low)] border-b border-[var(--md-sys-color-outline-variant)] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {title && (
            <p className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)] truncate m-0">
              {title}
            </p>
          )}
          {meta && (
            <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] truncate font-mono tabular-nums">
              {meta}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {toolbar}
          {onToggleDensity && (
            <button
              type="button"
              onClick={onToggleDensity}
              className="h-8 px-3 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[11px] font-bold text-[var(--md-sys-color-on-surface)] cursor-pointer whitespace-nowrap shrink-0"
              title="تبديل كثافة صفوف الجدول"
            >
              {density === 'compact' ? 'عرض مريح' : 'عرض مكثف'}
            </button>
          )}
        </div>
      </div>
    )}
    <div className="overflow-x-auto">{children}</div>
    {footer && (
      <div className="px-4 py-2.5 bg-[var(--md-sys-color-surface-container-low)] border-t border-[var(--md-sys-color-outline-variant)] text-xs text-[var(--md-sys-color-on-surface-variant)] flex flex-wrap items-center justify-between gap-2">
        {footer}
      </div>
    )}
  </div>
);

export interface StatusIndicatorProps {
  label: string;
  tone?: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  icon?: React.ReactNode;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  label,
  tone = 'neutral',
  icon,
}) => {
  const textColor =
    tone === 'success'
      ? 'text-emerald-700 dark:text-emerald-300'
      : tone === 'warning'
      ? 'text-amber-700 dark:text-amber-300'
      : tone === 'danger'
      ? 'text-rose-700 dark:text-rose-300'
      : tone === 'info'
      ? 'text-sky-700 dark:text-sky-300'
      : 'text-[var(--md-sys-color-on-surface-variant)]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] font-bold whitespace-nowrap ${textColor}`}
    >
      {icon ? icon : null}
      <span>{label}</span>
    </span>
  );
};

export interface SearchToolbarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rightSlot?: React.ReactNode;
  leftSlot?: React.ReactNode;
  className?: string;
}

export const SearchToolbar: React.FC<SearchToolbarProps> = ({
  value,
  onChange,
  placeholder = 'ابحث...',
  rightSlot,
  leftSlot,
  className = '',
}) => (
  <div
    className={`rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-3 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 ${className}`}
  >
    {rightSlot && (
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap md:flex-wrap shrink-0 min-w-0" tabIndex={0} role="group" aria-label="فلاتر القائمة">
        {rightSlot}
      </div>
    )}
    <div className="flex items-center gap-2 w-full md:w-auto">
      <div className="relative flex-1 md:w-72">
        <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] pointer-events-none" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full h-10 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] pr-10 pl-9 text-xs font-semibold text-[var(--md-sys-color-on-surface)] placeholder-[var(--md-sys-color-on-surface-variant)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="مسح البحث"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {leftSlot}
    </div>
  </div>
);

export interface EmptyStateViewProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const EmptyStateView: React.FC<EmptyStateViewProps> = ({
  icon,
  title,
  description,
  action,
}) => (
  <div className="rounded-2xl border border-dashed border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-8 text-center space-y-2.5">
    <div className="mx-auto h-11 w-11 rounded-2xl bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center">
      {icon}
    </div>
    <p className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] m-0">{title}</p>
    {description && (
      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] max-w-md mx-auto leading-relaxed">
        {description}
      </p>
    )}
    {action && <div className="pt-2 flex justify-center">{action}</div>}
  </div>
);

export interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  maxWidthClass = 'max-w-lg',
  children,
  footer,
}) => {
  if (!isOpen) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-0 sm:p-4 overflow-y-auto"
      dir="rtl"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${maxWidthClass} rounded-t-3xl sm:rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]`}
      >
        <div className="sm:hidden w-10 h-1.5 bg-[var(--md-sys-color-outline-variant)] rounded-full mx-auto mt-2.5 shrink-0" />
        <div className="px-5 py-4 border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)] truncate m-0">
                {title}
              </p>
              {subtitle && (
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] flex items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export interface SideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  widthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const SideDrawer: React.FC<SideDrawerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  widthClass = 'max-w-lg',
  children,
  footer,
}) => {
  if (!isOpen) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[2px]"
      dir="rtl"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${widthClass} h-full bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-r border-[var(--md-sys-color-outline-variant)] shadow-2xl flex flex-col sm:rounded-r-3xl overflow-hidden`}
      >
        <div className="px-5 py-4 border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-extrabold truncate m-0">{title}</p>
              {subtitle && (
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5 font-mono tabular-nums">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق اللوحة"
            className="h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-[var(--md-sys-color-surface)]">
          {children}
        </div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] flex items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
