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
      className={`fixed bottom-3 left-3 z-[9990] flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold shadow-lg border transition-all ${
        isOffline
          ? 'bg-amber-50 text-amber-900 border-amber-200'
          : 'bg-emerald-600 text-white border-emerald-700'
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
