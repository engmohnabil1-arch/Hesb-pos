import React, { useEffect, useState } from 'react';
import { Smartphone, RefreshCw, Trash2 } from 'lucide-react';
import { StatusIndicator } from './ui/SaasPrimitives';
import {
  getSavedLanServerOrigin,
  saveLanServerOrigin,
  clearLanServerOrigin,
  validateLanServerOrigin,
  testLanServerConnection,
  LAN_SERVER_CHANGED_EVENT,
} from '../utils/lanClient';
import { isAndroidApp } from '../utils/platformBridge';

// SECURITY (audit ANDROID-PHASE3): settings card for the shop-PC LAN connection used by the
// Android tablet app. Saving is validated in lanClient (private/LAN hosts only); this card
// collects the address and reports the live connection test.
export function LanServerSettingsCard() {
  const [draft, setDraft] = useState<string>(() => getSavedLanServerOrigin() || '');
  const [saved, setSaved] = useState<string | null>(() => getSavedLanServerOrigin());
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const androidShell = isAndroidApp();

  useEffect(() => {
    const onChanged = () => setSaved(getSavedLanServerOrigin());
    window.addEventListener(LAN_SERVER_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(LAN_SERVER_CHANGED_EVENT, onChanged);
  }, []);

  const handleSave = () => {
    const v = validateLanServerOrigin(draft);
    if (!v.origin) {
      setMessage({ ok: false, text: v.errorAr || 'العنوان غير صالح.' });
      return;
    }
    saveLanServerOrigin(v.origin);
    setSaved(v.origin);
    setDraft(v.origin);
    setMessage({ ok: true, text: 'تم حفظ عنوان خادم المحل — ستتجه طلبات هذا التابلت إليه الآن.' });
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await testLanServerConnection(draft.trim() ? draft : undefined);
      setMessage({ ok: res.ok, text: res.messageAr });
      if (res.ok && res.origin && res.origin !== saved) {
        saveLanServerOrigin(res.origin);
        setSaved(res.origin);
        setDraft(res.origin);
      }
    } finally {
      setTesting(false);
    }
  };

  const handleClear = () => {
    clearLanServerOrigin();
    setSaved(null);
    setDraft('');
    setMessage({ ok: true, text: 'تم مسح عنوان خادم المحل — عاد التابلت لوضعه المحلي داخل الجهاز.' });
  };

  return (
    <div className="lg:col-span-7 md3-card p-5 space-y-4">
      <div className="pb-3.5 border-b border-[var(--md-sys-color-outline-variant)]">
        <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
          <span>ربط التابلت بكمبيوتر المحل (وضع العميل LAN)</span>
          <StatusIndicator tone={saved ? 'success' : 'warning'} label={saved ? 'متصل بخادم المحل' : 'غير مربوط'} />
        </h3>
        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
          في نسخة الأندرويد يعمل التابلت كشاشة فقط: اكتب عنوان كمبيوتر المحل على شبكة الواي فاي
          (مثل 192.168.1.5) وستتجه كل طلبات البرنامج والطباعة عبر الخادم إليه. على الويب ونسخة الكمبيوتر
          لا حاجة لهذا الإعداد.
        </p>
        {!androidShell && (
          <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-relaxed">
            أنت الآن في نسخة المتصفح/الكمبيوتر — هذه البطاقة تظهر للمعاينة فقط ولا تغيّر طريقة عمل هذه النسخة.
          </p>
        )}
      </div>
      <div className="space-y-2">
        <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]" htmlFor="lan-server-origin">
          عنوان خادم المحل (IP الكمبيوتر على الشبكة الداخلية)
        </label>
        <input
          id="lan-server-origin"
          type="text"
          dir="ltr"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="192.168.1.5"
          className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
        />
        {saved && (
          <p className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums break-all" dir="ltr">
            المحفوظ حالياً: {saved}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleTest}
            disabled={testing}
            className="h-10 px-5 rounded-full border border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-primary)] font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-wait transition-all"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${testing ? 'animate-spin' : ''}`} />
            {testing ? 'جارٍ اختبار الاتصال…' : 'اختبار الاتصال'}
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="h-10 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold text-xs cursor-pointer transition-colors"
          >
            حفظ العنوان
          </button>
          {saved && (
            <button
              type="button"
              onClick={handleClear}
              className="h-10 px-4 rounded-full border border-[var(--md-sys-color-outline-variant)] font-bold text-xs cursor-pointer transition-all flex items-center gap-1.5"
            >
              <Trash2 className="h-3.5 w-3.5" />
              مسح
            </button>
          )}
        </div>
        {message && (
          <div
            className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2 font-bold ${
              message.ok
                ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary-container)]'
                : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900'
            }`}
          >
            <span>{message.text}</span>
          </div>
        )}
      </div>
    </div>
  );
}
