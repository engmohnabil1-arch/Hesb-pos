import React, { useState, useEffect } from 'react';
import { WifiOff, Wifi } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [showOnlineToast, setShowOnlineToast] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      setShowOnlineToast(true);
      setTimeout(() => setShowOnlineToast(false), 3000);
    };
    const handleOffline = () => {
      setIsOffline(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline && !showOnlineToast) return null;

  return (
    <div
      className={`fixed bottom-4 left-4 z-[9990] flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold shadow-xl border transition-all ${
        isOffline
          ? 'bg-amber-50 dark:bg-amber-950/90 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-800/60'
          : 'bg-[var(--md-sys-color-surface-container-low)] text-emerald-700 dark:text-emerald-300 border-[var(--md-sys-color-outline-variant)]'
      }`}
      dir="rtl"
    >
      {isOffline ? (
        <>
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>وضع الأوفلاين نشط — البرنامج يعمل بالكامل بدون إنترنت</span>
        </>
      ) : (
        <>
          <Wifi className="h-4 w-4 shrink-0" />
          <span>تم استعادة الاتصال بالإنترنت</span>
        </>
      )}
    </div>
  );
};
