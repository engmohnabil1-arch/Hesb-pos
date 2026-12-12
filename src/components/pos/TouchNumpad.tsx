import React from 'react';
import { Delete, Check, RotateCcw } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface TouchNumpadPreset {
  label: string;
  value: string;
}

export interface TouchNumpadProps {
  value: string;
  onChange: (nextValue: string) => void;
  onConfirm?: () => void;
  confirmLabel?: string;
  title?: string;
  unitLabel?: string;
  allowDecimal?: boolean;
  presets?: TouchNumpadPreset[];
  className?: string;
}

export const TouchNumpad: React.FC<TouchNumpadProps> = ({
  value,
  onChange,
  onConfirm,
  confirmLabel = 'تطبيق وإضافة',
  title,
  unitLabel,
  allowDecimal = true,
  presets = [],
  className,
}) => {
  const appendChar = (char: string) => {
    if (char === '.' && (!allowDecimal || value.includes('.'))) return;
    if (value === '0' && char !== '.') {
      onChange(char);
      return;
    }
    if (char === '.' && !value) {
      onChange('0.');
      return;
    }
    onChange(`${value}${char}`);
  };

  const handleBackspace = () => {
    if (!value) return;
    onChange(value.slice(0, -1));
  };

  const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', allowDecimal ? '.' : '00', '0', 'backspace'];

  return (
    <div
      className={cn(
        'rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-3 space-y-2.5 select-none touch-manipulation',
        className
      )}
    >
      {title && (
        <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
          <span>{title}</span>
          {unitLabel && (
            <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
              {unitLabel}
            </span>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3 py-2">
        <span className="font-mono tabular-nums text-xl font-black text-[var(--md-sys-color-primary)] tracking-wide">
          {value || '0'}
        </span>
        <button
          type="button"
          onClick={() => onChange('')}
          className="h-9 px-2.5 rounded-lg border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-error)] cursor-pointer flex items-center gap-1"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>مسح</span>
        </button>
      </div>

      {presets.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {presets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => onChange(preset.value)}
              className="min-h-10 px-3 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-primary-container)]/50 text-[var(--md-sys-color-on-primary-container)] text-xs font-extrabold hover:bg-[var(--md-sys-color-primary-container)] active:scale-95 transition-transform cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-3 gap-1.5" dir="ltr">
        {keys.map((k) => {
          if (k === 'backspace') {
            return (
              <button
                key={k}
                type="button"
                onClick={handleBackspace}
                aria-label="تراجع"
                className="min-h-12 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
              >
                <Delete className="h-5 w-5" />
              </button>
            );
          }
          return (
            <button
              key={k}
              type="button"
              onClick={() => appendChar(k)}
              className="min-h-12 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] font-mono tabular-nums text-lg font-extrabold active:scale-95 transition-transform cursor-pointer"
            >
              {k}
            </button>
          );
        })}
      </div>

      {onConfirm && (
        <button
          type="button"
          onClick={onConfirm}
          className="w-full min-h-12 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-sm font-extrabold flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.98] transition-transform cursor-pointer shadow-sm"
        >
          <Check className="h-4 w-4" />
          <span>{confirmLabel}</span>
        </button>
      )}
    </div>
  );
};
