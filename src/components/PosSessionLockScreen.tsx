import React, { useCallback, useEffect, useState } from 'react';
import { Lock, Delete, AlertCircle, LogIn, UserRound, Store } from 'lucide-react';

/**
 * HESBA POS — POS SESSION LOCK (قفل جلسة الكاشير)
 * ------------------------------------------------
 * Full-screen PIN gate that covers the whole authenticated session while the
 * POS tab is open. It does NOT touch the existing LoginScreen flow: it is
 * armed only by a real login event and its verification rules mirror the
 * LoginScreen credential acceptance exactly, so every PIN that opens a shift
 * also opens this lock (and nothing weaker).
 *
 * There is intentionally no close/dismiss button — the gate can only be
 * cleared by a valid PIN (or by leaving the POS tab, which re-arms it).
 */

interface PosSessionLockScreenProps {
  cashierName: string;
  branchName?: string;
  /** Returns true when the entered PIN is accepted for the current session (verification lives in App, next to the login rules). */
  onVerifyPin: (enteredPin: string) => boolean;
  onUnlock: () => void;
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
      } else if (e.key === 'Escape' || e.key === 'Delete') {
        e.preventDefault();
        handlePinClear();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (pinDigits.length > 0) {
          attemptUnlock(pinDigits);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [handlePinDigitPress, pinDigits, attemptUnlock]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="قفل جلسة الكاشير"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950 p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-sm rounded-xl border border-slate-800 bg-slate-900 p-5 sm:p-6 shadow-xl space-y-5 my-auto">
        {/* Header */}
        <div className="flex flex-col items-center text-center space-y-2 pb-1">
          <div className="h-12 w-12 rounded-xl bg-emerald-950 border border-emerald-800 flex items-center justify-center text-emerald-400">
            <Lock className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">قفل جلسة الكاشير</h3>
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
            className={`inline-flex items-center justify-center gap-3.5 px-6 py-3 rounded-xl bg-slate-950 border border-slate-800 ${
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
                      ? 'bg-emerald-500 scale-110'
                      : 'bg-slate-800 border border-slate-700'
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
                نفس رمز الدخول بتاع الوردية (4 أرقام)
              </p>
            )}
          </div>
        </div>

        {/* Tactile Keypad (3x4) */}
        <div className="max-w-[320px] mx-auto grid grid-cols-3 gap-2.5" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handlePinDigitPress(digit)}
              className="h-13 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-95 border border-slate-700 text-xl font-mono tabular-nums font-bold text-white flex items-center justify-center transition cursor-pointer select-none"
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            onClick={handlePinClear}
            className="h-13 rounded-lg bg-rose-950/70 hover:bg-rose-900/70 active:scale-95 border border-rose-800 text-rose-300 font-semibold text-xs transition flex items-center justify-center whitespace-nowrap shrink-0 cursor-pointer select-none"
          >
            مسح C
          </button>

          <button
            type="button"
            onClick={() => handlePinDigitPress('0')}
            className="h-13 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-95 border border-slate-700 text-xl font-mono tabular-nums font-bold text-white flex items-center justify-center transition cursor-pointer select-none"
          >
            0
          </button>

          <button
            type="button"
            aria-label="حذف رقم"
            onClick={handlePinBackspace}
            className="h-13 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-95 border border-slate-700 text-slate-300 hover:text-white transition flex items-center justify-center cursor-pointer select-none"
            title="حذف رقم"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>

        {/* Unlock Action */}
        <button
          type="button"
          onClick={() => attemptUnlock(pinDigits)}
          disabled={pinDigits.length === 0}
          className="w-full py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center justify-center gap-2 transition whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogIn className="h-4 w-4" />
          <span>فتح شاشة الكاشير (Enter)</span>
        </button>
      </div>
    </div>
  );
};
