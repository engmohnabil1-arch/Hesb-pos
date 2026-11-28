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
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0F172A]/95 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-sm rounded-lg border border-white/15 bg-[#0F172A] p-6 shadow-2xl space-y-5 my-auto text-white">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            title={closeLabel}
            className="absolute top-3.5 left-3.5 h-8 w-8 rounded-[4px] bg-white/5 hover:bg-white/15 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {/* Header */}
        <div className="flex flex-col items-center text-center space-y-2 pb-1">
          <div className="h-12 w-12 rounded-lg bg-[#162032] border border-emerald-500/35 flex items-center justify-center text-emerald-400">
            <Lock className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-white">قفل جلسة الكاشير</h3>
            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
              الشاشة مقفولة — أدخل رمز الدخول (PIN) لفتح شاشة الكاشير
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px] font-medium text-slate-300">
            <span className="inline-flex items-center gap-1">
              <UserRound className="h-3.5 w-3.5 text-slate-400" />
              <span>{cashierName}</span>
            </span>
            {branchName && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="inline-flex items-center gap-1">
                  <Store className="h-3.5 w-3.5 text-slate-400" />
                  <span>{branchName}</span>
                </span>
              </>
            )}
          </div>
        </div>

        {/* PIN Dots Indicator */}
        <div className="text-center py-1">
          <div
            className={`inline-flex items-center justify-center gap-4 px-6 py-3 rounded-xl bg-[#162032] border border-white/10 ${
              isPinShaking ? 'animate-shake border-rose-500 bg-rose-950/30' : ''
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
                      ? 'bg-emerald-400 scale-110 shadow-[0_0_10px_rgba(52,211,153,0.45)]'
                      : 'bg-[#0F172A] border border-white/20'
                  }`}
                />
              );
            })}
          </div>
          <div className="min-h-[18px] mt-2">
            {errorMsg ? (
              <p className="text-xs text-rose-400 font-semibold flex items-center justify-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>{errorMsg}</span>
              </p>
            ) : (
              <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                نفس رمز الدخول للوردية (4 أرقام)
              </p>
            )}
          </div>
        </div>

        {/* Tactile Obsidian Keypad (3x4) */}
        <div className="max-w-[320px] mx-auto grid grid-cols-3 gap-2.5" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handlePinDigitPress(digit)}
              className="hesba-obsidian-key h-13 rounded-xl text-xl font-mono tabular-nums font-bold flex items-center justify-center transition cursor-pointer select-none"
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            onClick={handlePinClear}
            className="h-13 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 active:scale-95 border border-rose-500/30 text-rose-300 font-semibold text-xs transition flex items-center justify-center whitespace-nowrap shrink-0 cursor-pointer select-none"
          >
            مسح C
          </button>

          <button
            type="button"
            onClick={() => handlePinDigitPress('0')}
            className="hesba-obsidian-key h-13 rounded-xl text-xl font-mono tabular-nums font-bold flex items-center justify-center transition cursor-pointer select-none"
          >
            0
          </button>

          <button
            type="button"
            aria-label="حذف رقم"
            onClick={handlePinBackspace}
            className="hesba-obsidian-key h-13 rounded-xl text-slate-300 hover:text-white transition flex items-center justify-center cursor-pointer select-none"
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
            className="w-full py-3 rounded-[4px] bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 disabled:cursor-not-allowed text-[#0B0F14] font-bold text-sm flex items-center justify-center gap-2 transition whitespace-nowrap shrink-0 cursor-pointer"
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
                  className="py-2.5 px-3 rounded-[4px] bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  <span>{closeLabel}</span>
                </button>
              )}
              {onSwitchAccount && (
                <button
                  type="button"
                  onClick={onSwitchAccount}
                  className="py-2.5 px-3 rounded-[4px] bg-white/5 hover:bg-rose-500/15 border border-white/15 hover:border-rose-500/35 text-slate-300 hover:text-rose-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer"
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
