import React from 'react';
import { Search, X } from 'lucide-react';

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
    className={`rounded-[4px] border border-[#C6C6C6] border-t-2 border-t-[#0F172A] bg-white px-4 py-3.5 sm:px-5 sm:py-4 flex flex-wrap items-start xl:items-center justify-between gap-3.5 ${className}`}
  >
    <div className="flex items-start gap-3 min-w-[240px] flex-1">
      {icon && (
        <div className="h-9 w-9 rounded-[4px] bg-[#0F172A] text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
          {icon}
        </div>
      )}
      <div className="min-w-0 flex-1">
        {meta && (
          <div className="text-[11px] font-semibold text-[#525252] mb-0.5 truncate">
            {meta}
          </div>
        )}
        <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] tracking-tight leading-snug">
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs text-[#525252] mt-0.5 leading-relaxed">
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
  const isObsidian = tone === 'obsidian';
  const valueToneClass =
    tone === 'obsidian'
      ? 'text-white'
      : tone === 'success'
      ? 'text-emerald-700'
      : tone === 'warning'
      ? 'text-amber-700'
      : tone === 'danger'
      ? 'text-rose-700'
      : 'text-[#0F172A]';

  const content = (
    <div
      className={`p-3.5 sm:p-4 flex flex-col justify-between gap-2 h-full ${
        isObsidian ? 'bg-[#0F172A] text-white' : 'bg-white'
      } ${onClick ? 'hover:bg-[#F4F4F4] transition-colors cursor-pointer text-right w-full' : ''}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-xs font-bold ${
            isObsidian ? 'text-slate-300' : 'text-[#525252]'
          }`}
        >
          {label}
        </span>
        {icon && (
          <span
            className={`h-7 w-7 rounded-[4px] flex items-center justify-center shrink-0 ${
              isObsidian
                ? 'bg-[#162032] border border-white/10 text-emerald-400'
                : 'bg-[#F4F4F4] border border-[#D1D5DB] text-[#0F172A]'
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
          className={`text-[11px] font-medium pt-1.5 border-t ${
            isObsidian
              ? 'border-white/10 text-slate-400'
              : 'border-[#E5E7EB] text-[#525252]'
          }`}
        >
          {footnote}
        </div>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="text-right w-full focus-visible:outline-none">
        {content}
      </button>
    );
  }
  return content;
};

export interface CarbonKpiGridProps {
  columnsClass?: string;
  children: React.ReactNode;
  className?: string;
}

export const CarbonKpiGrid: React.FC<CarbonKpiGridProps> = ({
  columnsClass = 'grid-cols-2 lg:grid-cols-4',
  children,
  className = '',
}) => (
  <div
    className={`carbon-kpi-grid grid ${columnsClass} divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#C6C6C6] ${className}`}
  >
    {children}
  </div>
);

export interface CarbonDataTableShellProps {
  title?: string;
  meta?: string;
  toolbar?: React.ReactNode;
  density?: 'standard' | 'compact';
  onToggleDensity?: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const CarbonDataTableShell: React.FC<CarbonDataTableShellProps> = ({
  title,
  meta,
  toolbar,
  density = 'standard',
  onToggleDensity,
  footer,
  children,
  className = '',
}) => (
  <div className={`rounded-[4px] border border-[#C6C6C6] border-t-2 border-t-[#0F172A] bg-white overflow-hidden ${className}`}>
    {(title || toolbar || onToggleDensity) && (
      <div className="px-3.5 py-2.5 bg-[#EAECEF] border-b border-[#C6C6C6] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {title && (
            <h3 className="text-xs sm:text-sm font-extrabold text-[#0F172A] truncate">
              {title}
            </h3>
          )}
          {meta && (
            <span className="text-[11px] font-semibold text-[#525252] truncate font-mono tabular-nums">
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
              className="h-8 px-2.5 rounded-[4px] border border-[#94A3B8] bg-white hover:bg-[#F4F4F4] text-[11px] font-bold text-[#0F172A] cursor-pointer whitespace-nowrap shrink-0"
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
      <div className="px-3.5 py-2 bg-[#F4F4F4] border-t border-[#C6C6C6] text-xs text-[#334155] flex flex-wrap items-center justify-between gap-2">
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
      ? 'text-emerald-800'
      : tone === 'warning'
      ? 'text-amber-800'
      : tone === 'danger'
      ? 'text-rose-800'
      : tone === 'info'
      ? 'text-sky-800'
      : 'text-[#334155]';

  const boxColor =
    tone === 'success'
      ? 'bg-emerald-50 border-emerald-300'
      : tone === 'warning'
      ? 'bg-amber-50 border-amber-300'
      : tone === 'danger'
      ? 'bg-rose-50 border-rose-300'
      : tone === 'info'
      ? 'bg-sky-50 border-sky-300'
      : 'bg-[#F4F4F4] border-[#C6C6C6]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] border text-[11px] font-bold whitespace-nowrap ${boxColor} ${textColor}`}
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
    className={`rounded-[4px] border border-[#C6C6C6] bg-white p-2.5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 ${className}`}
  >
    {rightSlot && (
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap md:flex-wrap">
        {rightSlot}
      </div>
    )}
    <div className="flex items-center gap-2 w-full md:w-auto">
      <div className="relative flex-1 md:w-72">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#525252] pointer-events-none" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full h-9 rounded-[4px] bg-[#F4F4F4] border border-[#94A3B8] pr-9 pl-8 text-xs font-semibold text-[#0F172A] placeholder-[#64748B] focus:bg-white focus:outline-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="مسح البحث"
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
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
  <div className="rounded-[4px] border border-dashed border-[#94A3B8] bg-white p-8 text-center space-y-2.5">
    <div className="mx-auto h-10 w-10 rounded-[4px] bg-[#F4F4F4] border border-[#C6C6C6] text-[#525252] flex items-center justify-center">
      {icon}
    </div>
    <h3 className="text-sm font-extrabold text-[#0F172A]">{title}</h3>
    {description && (
      <p className="text-xs text-[#525252] max-w-md mx-auto leading-relaxed">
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-4 overflow-y-auto"
      dir="rtl"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${maxWidthClass} rounded-[4px] border border-[#94A3B8] border-t-2 border-t-[#0F172A] bg-white shadow-2xl overflow-hidden my-auto flex flex-col max-h-[90vh]`}
      >
        <div className="px-4 py-3.5 border-b border-[#C6C6C6] bg-[#EAECEF] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div className="h-8 w-8 rounded-[4px] bg-[#0F172A] text-emerald-400 flex items-center justify-center shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A] truncate">
                {title}
              </h3>
              {subtitle && (
                <p className="text-[11px] text-[#525252] truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="h-8 w-8 rounded-[4px] bg-white border border-[#94A3B8] hover:bg-[#F4F4F4] text-[#0F172A] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1">{children}</div>

        {footer && (
          <div className="px-4 py-3 border-t border-[#C6C6C6] bg-[#F4F4F4] flex items-center justify-end gap-2 shrink-0">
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
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-[1px]"
      dir="rtl"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${widthClass} h-full bg-white border-r border-[#94A3B8] shadow-2xl flex flex-col`}
      >
        <div className="px-4 py-3.5 border-b border-[#C6C6C6] bg-[#0F172A] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon && (
              <div className="h-8 w-8 rounded-[4px] bg-white/10 border border-white/15 text-emerald-400 flex items-center justify-center shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold truncate">{title}</h3>
              {subtitle && (
                <p className="text-[11px] text-slate-300 truncate mt-0.5 font-mono tabular-nums">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق اللوحة"
            className="h-8 w-8 rounded-[4px] bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-[#F4F4F4]">{children}</div>
        {footer && (
          <div className="px-4 py-3 border-t border-[#C6C6C6] bg-white flex items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
