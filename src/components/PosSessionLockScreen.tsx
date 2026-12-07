import React, { useCallback, useEffect, useState } from 'react';
import { Lock, Delete, AlertCircle, LogIn, UserRound, Store, X, ArrowRight, LogOut } from 'lucide-react';

/**
 * HESBA POS — POS SESSION LOCK (قفل جلسة الكاشير)
 * ------------------------------------------------
 * Full-screen PIN gate for cashier sessions when re-entering the POS screen.
 * Includes a close/return button and switch-account exit so the user is never trapped.
 */

interface PosSessionLockScreenProps {
  cashierName: string;
  branchName?: string;
  /** Returns true when the entered PIN is accepted for the current session (verification lives in App, next to the login rules). */
  onVerifyPin: (enteredPin: string) => boolean;
  onUnlock: () => void;
  onClose?: () => void;
  closeLabel?: string;
  onSwitchAccount?: () => void;
}

// Keypad audio click synthesizer (same tactile tick as LoginScreen)
const playKeypadTick = (): void => {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(350, ctx.currentTime + 0.04);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  } catch (_e) {
    // Ignore audio permission errors
  }
};

export const PosSessionLockScreen: React.FC<PosSessionLockScreenProps> = ({
  cashierName,
  branchName,
  onVerifyPin,
  onUnlock,
  onClose,
  closeLabel = 'إغلاق والعودة للخلف',
  onSwitchAccount,
}) => {
  const [pinDigits, setPinDigits] = useState<string>('');
  const [isPinShaking, setIsPinShaking] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const triggerError = useCallback((msg: string) => {
    setErrorMsg(msg);
    setIsPinShaking(true);
    setTimeout(() => setIsPinShaking(false), 500);
    setTimeout(() => setPinDigits(''), 350);
  }, []);

  const attemptUnlock = useCallback(
    (enteredPin: string) => {
      const clean = String(enteredPin || '').trim();
      if (!clean) return;
      let accepted = false;
      try {
        accepted = onVerifyPin(clean);
      } catch (_e) {
        accepted = false;
      }
      if (accepted) {
        setErrorMsg('');
        setPinDigits('');
        onUnlock();
        return;
      }
      triggerError('الرمز غير صحيح — جرّب مرة تانية');
    },
    [onVerifyPin, onUnlock, triggerError]
  );

  const handlePinDigitPress = useCallback(
    (digit: string) => {
      playKeypadTick();
      setErrorMsg('');
      setPinDigits((prev) => {
        if (prev.length >= 4) return prev;
        const nextPin = prev + digit;
        if (nextPin.length === 4) {
          setTimeout(() => attemptUnlock(nextPin), 120);
        }
        return nextPin;
      });
    },
    [attemptUnlock]
  );

  const handlePinClear = () => {
    playKeypadTick();
    setPinDigits('');
    setErrorMsg('');
  };

  const handlePinBackspace = () => {
    playKeypadTick();
    setPinDigits((prev) => prev.slice(0, -1));
    setErrorMsg('');
  };

  // Keyboard Numpad Listener for Desktop / Laptop POS stations (same as LoginScreen)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handlePinDigitPress(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handlePinBackspace();
      } else if (e.key === 'Delete') {
        e.preventDefault();
        handlePinClear();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (pinDigits.length > 0) {
          handlePinClear();
        } else if (onClose) {
          onClose();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (pinDigits.length > 0) {
          attemptUnlock(pinDigits);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [handlePinDigitPress, pinDigits, attemptUnlock, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="قفل جلسة الكاشير"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-sm rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-6 shadow-2xl space-y-5 my-auto text-[var(--md-sys-color-on-surface)]">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            title={closeLabel}
            className="absolute top-4 left-4 h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] flex items-center justify-center transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {/* Header */}
        <div className="flex flex-col items-center text-center space-y-2 pb-1">
          <div className="h-12 w-12 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center">
            <Lock className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-[var(--md-sys-color-on-surface)]">
              قفل جلسة الكاشير
            </h3>
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-relaxed">
              الشاشة مقفولة — أدخل رمز الدخول (PIN) لفتح شاشة الكاشير
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
            <span className="inline-flex items-center gap-1">
              <UserRound className="h-3.5 w-3.5" />
              <span>{cashierName}</span>
            </span>
            {branchName && (
              <>
                <span aria-hidden="true" className="opacity-40">·</span>
                <span className="inline-flex items-center gap-1">
                  <Store className="h-3.5 w-3.5" />
                  <span>{branchName}</span>
                </span>
              </>
            )}
          </div>
        </div>

        {/* PIN Dots Indicator */}
        <div className="text-center py-1">
          <div
            className={`inline-flex items-center justify-center gap-4 px-6 py-3.5 rounded-2xl border transition-colors ${
              isPinShaking
                ? 'animate-shake border-[var(--md-sys-color-error)] bg-[var(--md-sys-color-error-container)]'
                : 'bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)]'
            }`}
            dir="ltr"
          >
            {[0, 1, 2, 3].map((index) => {
              const isFilled = pinDigits.length > index;
              return (
                <div
                  key={index}
                  className={`h-4 w-4 rounded-full transition-transform duration-150 ${
                    isFilled
                      ? 'bg-[var(--md-sys-color-primary)] scale-110'
                      : 'bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline)]'
                  }`}
                />
              );
            })}
          </div>
          <div className="min-h-[18px] mt-2">
            {errorMsg ? (
              <p className="text-xs text-[var(--md-sys-color-error)] font-semibold flex items-center justify-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>{errorMsg}</span>
              </p>
            ) : (
              <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                نفس رمز الدخول للوردية (4 أرقام)
              </p>
            )}
          </div>
        </div>

        {/* Tactile M3 Numeric Keypad (3x4) */}
        <div className="max-w-[320px] mx-auto grid grid-cols-3 gap-2.5" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handlePinDigitPress(digit)}
              className="h-13 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] active:scale-95 border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xl font-mono tabular-nums font-bold flex items-center justify-center transition cursor-pointer select-none shadow-2xs"
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            onClick={handlePinClear}
            className="h-13 rounded-2xl bg-[var(--md-sys-color-error-container)] hover:bg-[var(--md-sys-color-error)] active:scale-95 border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error-container)] hover:text-white font-semibold text-xs transition flex items-center justify-center whitespace-nowrap shrink-0 cursor-pointer select-none"
          >
            مسح C
          </button>

          <button
            type="button"
            onClick={() => handlePinDigitPress('0')}
            className="h-13 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] active:scale-95 border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xl font-mono tabular-nums font-bold flex items-center justify-center transition cursor-pointer select-none shadow-2xs"
          >
            0
          </button>

          <button
            type="button"
            aria-label="حذف رقم"
            onClick={handlePinBackspace}
            className="h-13 rounded-2xl bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] transition flex items-center justify-center cursor-pointer select-none"
            title="حذف رقم"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>

        {/* Unlock & Exit Actions */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => attemptUnlock(pinDigits)}
            disabled={pinDigits.length === 0}
            className="w-full py-3 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed text-[var(--md-sys-color-on-primary)] font-bold text-sm flex items-center justify-center gap-2 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogIn className="h-4 w-4 shrink-0" />
            <span>فتح شاشة الكاشير (Enter)</span>
          </button>

          {(onClose || onSwitchAccount) && (
            <div className={`grid gap-2 ${onClose && onSwitchAccount ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2.5 px-3 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold text-xs flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  <span>{closeLabel}</span>
                </button>
              )}
              {onSwitchAccount && (
                <button
                  type="button"
                  onClick={onSwitchAccount}
                  className="py-2.5 px-3 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-error-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-error-container)] font-semibold text-xs flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
                  <span>تبديل الحساب</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
