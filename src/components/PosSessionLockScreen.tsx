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
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#070A14] p-4 overflow-y-auto">
      {/* Subtle radial glow backdrop */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.10),transparent_60%)]"
      />

      <div className="relative w-full max-w-sm rounded-3xl border border-white/10 bg-[#0C1220] p-5 sm:p-6 shadow-2xl space-y-4 my-auto">
        {/* Header */}
        <div className="flex flex-col items-center text-center space-y-2 pb-2">
          <div className="h-14 w-14 rounded-3xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-950/40">
            <Lock className="h-7 w-7" />
          </div>
          <div>
            <h3 className="text-base font-black text-white">قفل جلسة الكاشير</h3>
            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
              الشاشة مقفولة — أدخل رمز الدخول (PIN) لفتح شاشة الكاشير
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/5 border border-white/10 px-2.5 py-1 text-[10px] font-bold text-slate-300">
              <UserRound className="h-3 w-3" />
              {cashierName}
            </span>
            {branchName && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/5 border border-white/10 px-2.5 py-1 text-[10px] font-bold text-slate-300">
                <Store className="h-3 w-3" />
                {branchName}
              </span>
            )}
          </div>
        </div>

        {/* PIN Dots Indicator */}
        <div className="text-center py-1">
          <div
            className={`inline-flex items-center justify-center gap-3.5 px-6 py-3 rounded-2xl bg-[#070A14] border border-white/10 shadow-inner ${
              isPinShaking ? 'animate-shake border-rose-500 bg-rose-950/20' : ''
            }`}
            dir="ltr"
          >
            {[0, 1, 2, 3].map((index) => {
              const isFilled = pinDigits.length > index;
              return (
                <div
                  key={index}
                  className={`h-4.5 w-4.5 rounded-full transition-all duration-200 ${
                    isFilled
                      ? 'bg-emerald-400 scale-125 shadow-[0_0_14px_#34d399]'
                      : 'bg-slate-800 border border-slate-700'
                  }`}
                />
              );
            })}
          </div>
          <div className="min-h-[18px] mt-2">
            {errorMsg ? (
              <p className="text-xs text-rose-400 font-bold flex items-center justify-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>{errorMsg}</span>
              </p>
            ) : (
              <p className="text-[11px] text-slate-500">نفس رمز الدخول بتاع الوردية (4 أرقام)</p>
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
              className="h-13 rounded-2xl bg-gradient-to-b from-[#18233C] to-[#10192C] hover:from-[#223254] hover:to-[#16223B] active:scale-95 border border-white/10 text-xl font-mono font-black text-white shadow-md flex items-center justify-center transition cursor-pointer select-none"
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            onClick={handlePinClear}
            className="h-13 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 active:scale-95 border border-rose-500/30 text-rose-300 font-black text-xs transition flex items-center justify-center cursor-pointer select-none"
          >
            مسح C
          </button>

          <button
            type="button"
            onClick={() => handlePinDigitPress('0')}
            className="h-13 rounded-2xl bg-gradient-to-b from-[#18233C] to-[#10192C] hover:from-[#223254] hover:to-[#16223B] active:scale-95 border border-white/10 text-xl font-mono font-black text-white shadow-md flex items-center justify-center transition cursor-pointer select-none"
          >
            0
          </button>

          <button
            type="button"
            onClick={handlePinBackspace}
            className="h-13 rounded-2xl bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 text-slate-300 hover:text-white transition flex items-center justify-center cursor-pointer select-none"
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
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 transition active:scale-98 cursor-pointer"
        >
          <LogIn className="h-4 w-4" />
          <span>فتح شاشة الكاشير (Enter)</span>
        </button>
      </div>
    </div>
  );
};
