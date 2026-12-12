import React, { useEffect, useState } from 'react';
import { AppLogo } from './AppLogo';

interface LaunchSplashScreenProps {
  storeName?: string;
}

/**
 * شاشة استقبال سريعة عند فتح البرنامج لأول مرة في الجلسة:
 * مستوحاة من سلاسة الإقلاع في التطبيقات الحديثة — خفيفة، هادئة، وتُغلق تلقائياً
 * خلال ~1.05 ثانية أو فوراً بالضغط/مفتاح Escape مع احترام تفضيل تقليل الحركة.
 */
export const LaunchSplashScreen: React.FC<LaunchSplashScreenProps> = ({ storeName }) => {
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>(() => {
    if (typeof window === 'undefined') return 'done';
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return 'done';
      }
      if (window.sessionStorage?.getItem('hesba_launch_splash_seen') === '1') {
        return 'done';
      }
    } catch {
      // ignore storage access issues
    }
    return 'visible';
  });

  useEffect(() => {
    if (phase === 'done') return;

    try {
      window.sessionStorage?.setItem('hesba_launch_splash_seen', '1');
    } catch {
      // ignore
    }

    const fadeTimer = window.setTimeout(() => {
      setPhase('fading');
    }, 950);

    const doneTimer = window.setTimeout(() => {
      setPhase('done');
    }, 1220);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
        setPhase('done');
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [phase]);

  if (phase === 'done') return null;

  const cleanStoreName = storeName?.trim();

  return (
    <div
      dir="rtl"
      role="status"
      aria-label="جارٍ فتح نظام حِسبة"
      onClick={() => setPhase('fading')}
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#0B1118] text-[#EDF5FA] select-none cursor-pointer transition-opacity duration-250 ${
        phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 42%, rgba(15, 50, 66, 0.85) 0%, rgba(11, 17, 24, 1) 66%)',
      }}
    >
      <div className="flex flex-col items-center gap-4 px-6 text-center animate-hesba-fade-up">
        <div className="rounded-2xl p-2 bg-[#111822]/90 border border-[#22D3EE]/25 shadow-2xl">
          <AppLogo size="xl" theme="white" />
        </div>

        <div className="space-y-1">
          {cleanStoreName ? (
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
              {cleanStoreName}
            </h1>
          ) : null}
          <p className="text-xs font-semibold text-[#9CB0C2]">
            جارٍ تهيئة نقطة البيع والمحاسبة...
          </p>
        </div>

        <div className="w-44 h-1 rounded-full bg-[#152534] overflow-hidden mt-1">
          <div className="h-full w-full rounded-full bg-[#22D3EE] animate-hesba-splash-bar" />
        </div>
      </div>
    </div>
  );
};
