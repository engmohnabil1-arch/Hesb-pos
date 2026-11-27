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
    className={`rounded-2xl border border-[#E5E7EB] bg-white px-4 py-4 sm:px-6 sm:py-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-wrap items-start xl:items-center justify-between gap-4 ${className}`}
  >
    <div className="flex items-start gap-3.5 min-w-[240px] flex-1">
      {icon && (
        <div className="h-10 w-10 rounded-xl bg-[#F1F5F9] border border-[#E5E7EB] text-[#0F172A] flex items-center justify-center shrink-0 mt-0.5">
          {icon}
        </div>
      )}
      <div className="min-w-0 flex-1">
        {meta && (
          <div className="text-[11px] font-semibold text-[#64748B] mb-0.5 truncate">
            {meta}
          </div>
        )}
        <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] tracking-tight leading-snug">
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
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
      className={`p-4 sm:p-5 flex flex-col justify-between gap-2.5 h-full ${
        isObsidian ? 'bg-[#0F172A] text-white' : 'bg-white'
      } ${onClick ? 'hover:bg-[#F8FAFC] transition-colors cursor-pointer text-right w-full' : ''}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-xs font-semibold ${
            isObsidian ? 'text-slate-300' : 'text-[#64748B]'
          }`}
        >
          {label}
        </span>
        {icon && (
          <span
            className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
              isObsidian
                ? 'bg-[#162032] border border-white/10 text-emerald-400'
                : 'bg-[#F8FAFC] border border-[#E5E7EB] text-[#475569]'
            }`}
          >
            {icon}
          </span>
        )}
      </div>
      <div
        className={`text-xl sm:text-2xl font-extrabold font-mono tabular-nums tracking-tight ${valueToneClass}`}
      >
        {value}
      </div>
      {footnote && (
        <div
          className={`text-[11px] font-medium pt-2 border-t ${
            isObsidian
              ? 'border-white/10 text-slate-400'
              : 'border-[#F1F5F9] text-[#64748B]'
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
  const dotColor =
    tone === 'success'
      ? 'bg-emerald-600'
      : tone === 'warning'
      ? 'bg-amber-500'
      : tone === 'danger'
      ? 'bg-rose-600'
      : tone === 'info'
      ? 'bg-sky-600'
      : 'bg-slate-400';

  const textColor =
    tone === 'success'
      ? 'text-emerald-700'
      : tone === 'warning'
      ? 'text-amber-700'
      : tone === 'danger'
      ? 'text-rose-700'
      : tone === 'info'
      ? 'text-sky-700'
      : 'text-[#475569]';

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap ${textColor}`}>
      {icon ? icon : <span className={`h-2 w-2 rounded-full shrink-0 ${dotColor}`} />}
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
    className={`rounded-2xl border border-[#E5E7EB] bg-white p-3 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${className}`}
  >
    {rightSlot && (
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap md:flex-wrap">
        {rightSlot}
      </div>
    )}
    <div className="flex items-center gap-2 w-full md:w-auto">
      <div className="relative flex-1 md:w-72">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B] pointer-events-none" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full h-10 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] pr-9 pl-8 text-xs font-semibold text-[#0F172A] placeholder-[#94A3B8] focus:bg-white focus:outline-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="مسح البحث"
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0F172A] cursor-pointer"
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
  <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center space-y-2.5">
    <div className="mx-auto h-11 w-11 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-[#64748B] flex items-center justify-center">
      {icon}
    </div>
    <h3 className="text-sm font-extrabold text-[#0F172A]">{title}</h3>
    {description && (
      <p className="text-xs text-[#64748B] max-w-md mx-auto leading-relaxed">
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[3px] p-4 overflow-y-auto"
      dir="rtl"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${maxWidthClass} rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl overflow-hidden my-auto flex flex-col max-h-[90vh]`}
      >
        <div className="px-5 py-4 border-b border-[#E5E7EB] bg-[#F8FAFC] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div className="h-9 w-9 rounded-xl bg-[#0F172A] text-emerald-400 flex items-center justify-center shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A] truncate">
                {title}
              </h3>
              {subtitle && (
                <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="h-8 w-8 rounded-lg bg-white border border-[#E5E7EB] hover:bg-[#F1F5F9] text-[#475569] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t border-[#E5E7EB] bg-[#F8FAFC] flex items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
