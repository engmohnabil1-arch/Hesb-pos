// Global alert bars (storage quota, cloud-sync failure, print toast),
// extracted verbatim from App.tsx (Phase 7, step 38). App still owns all
// state; callbacks are injected under original-effect names so the JSX
// bodies are unchanged.
// Loaded on demand (React.lazy) from App so the main chunk stays lean.
import React from 'react';
import { Printer, X } from 'lucide-react';
import type { Order, ReceiptSettings } from '../types';
import { printHtmlDocumentViaIframe } from '../utils/directPrinter';

export interface PrintToastState {
  order: Order;
  message: string;
  directPrinted: boolean;
  pendingKitchenHtml?: string;
}

export interface GlobalAlertsProps {
  storageWriteError: string | null;
  onDismissStorage: () => void;
  lastCloudSyncError: string | null;
  onRetrySync: () => void;
  onDismissSync: () => void;
  lastPrintToast: PrintToastState | null;
  receiptSettings: ReceiptSettings;
  onDismissPrint: () => void;
  onPreviewOrder: (order: Order) => void;
}

export function GlobalAlerts(props: GlobalAlertsProps) {
  const { storageWriteError, lastCloudSyncError, lastPrintToast, receiptSettings } = props;
  const onDismissStorage = props.onDismissStorage;
  const onDismissSync = props.onDismissSync;
  const onRetrySync = () => props.onRetrySync();
  const onDismissPrint = props.onDismissPrint;
  const onPreviewOrder = props.onPreviewOrder;

  return (
    <>
      {storageWriteError && (
        <div
          dir="rtl"
          role="alert"
          className="fixed top-4 left-4 z-[86] max-w-md rounded-2xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/95 text-amber-900 dark:text-amber-100 px-4 py-3 shadow-xl flex items-start gap-3"
        >
          <div className="min-w-0 flex-1 text-xs font-bold" title={storageWriteError}>
            {storageWriteError}
          </div>
          <button
            type="button"
            onClick={() => onDismissStorage()}
            aria-label="إغلاق تنبيه التخزين"
            className="px-2 py-1 rounded-full text-amber-700 dark:text-amber-200 hover:bg-amber-200/50 text-[11px] font-bold shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
      {lastCloudSyncError && !lastPrintToast && (
        <div
          dir="rtl"
          role="alert"
          className="fixed bottom-20 lg:bottom-4 left-4 z-[84] max-w-md rounded-2xl border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/95 text-rose-900 dark:text-rose-100 px-4 py-3 shadow-xl flex items-center gap-3"
        >
          <div className="min-w-0 flex-1 text-xs font-bold truncate" title={lastCloudSyncError}>
            تعذر تحديث المزامنة السحابية: {lastCloudSyncError}
          </div>
          <button
            type="button"
            onClick={() => onRetrySync()}
            className="px-3 py-1 rounded-full bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold shrink-0 cursor-pointer whitespace-nowrap"
          >
            إعادة المحاولة
          </button>
          <button
            type="button"
            onClick={() => onDismissSync()}
            aria-label="إغلاق تنبيه المزامنة"
            className="px-2 py-1 rounded-full text-rose-700 dark:text-rose-200 hover:bg-rose-200/50 text-[11px] font-bold shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
      {lastPrintToast && (
        <div
          dir="rtl"
          className="fixed bottom-20 lg:bottom-4 left-4 z-[85] max-w-lg rounded-2xl border border-emerald-400/50 bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] px-4 py-3 shadow-2xl flex flex-wrap items-center gap-2.5"
        >
          <div className="h-9 w-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <Printer className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
              {lastPrintToast.message}
            </div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              {lastPrintToast.directPrinted
                ? 'طباعة مباشرة وقص ورقي تلقائي بين فاتورة العميل والمطبخ'
                : lastPrintToast.pendingKitchenHtml
                ? 'تم فصل فاتورة العميل عن بون المطبخ — أتمم الطباعة أو اطبع المطبخ بضغطة'
                : 'يمكنك توصيل طابعة الشبكة أو USB من إعدادات الطابعة للطباعة الفورية'}
            </div>
          </div>
          {lastPrintToast.pendingKitchenHtml && (
            <button
              type="button"
              onClick={() => {
                const kHtml = lastPrintToast.pendingKitchenHtml;
                if (kHtml) {
                  printHtmlDocumentViaIframe(kHtml, {
                    paperWidth: receiptSettings.paperWidth || '80mm',
                  });
                }
              }}
              className="px-3 py-1.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold shrink-0 transition cursor-pointer whitespace-nowrap"
            >
              طباعة بون المطبخ
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const target = lastPrintToast.order;
              onDismissPrint();
              onPreviewOrder(target);
            }}
            className="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shrink-0 transition cursor-pointer whitespace-nowrap"
          >
            معاينة / واتساب
          </button>
          <button
            type="button"
            onClick={() => onDismissPrint()}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
}

import { useState } from 'react';
import { encryptPinForStorage, isUsingFactoryDefaultPin, setRolePinHash } from '../utils/securityEngine';

export interface FactoryPinGateProps {
  isVisible: boolean;
  adminPin: string;
  managerPin: string;
  cashierPin: string;
  onSubmitPinSetup: (form: { p1: string; p2: string }) => void;
  /** SECURITY (audit M-14): the gate hardens every role that still runs a shipped code, not just the owner. */
  onSubmitManagerPin?: (digest: string) => void;
  onSubmitCashierPin?: (digest: string) => void;
  onHardened: () => void;
}

// Factory-PIN hardening gate (owner/manager/cashier still on shipped codes).
// Verbatim text/validation from App.tsx (Phase 7, step 38); the PIN writes
// stay injected so App remains the owner of role hashes.
export function FactoryPinGate(props: FactoryPinGateProps) {
  const [forcePinSetupInput, setForcePinSetupInput] = useState<string>('');
  const [forcePinSetupConfirm, setForcePinSetupConfirm] = useState<string>('');
  const [forceManagerPinInput, setForceManagerPinInput] = useState<string>('');
  const [forceCashierPinInput, setForceCashierPinInput] = useState<string>('');
  const [forcePinSetupError, setForcePinSetupError] = useState<string>('');
  const { adminPin, managerPin, cashierPin } = props;

  if (!props.isVisible) return null;

  const needsAdmin = isUsingFactoryDefaultPin(adminPin, 'admin');
  const needsManager = isUsingFactoryDefaultPin(managerPin, 'manager');
  const needsCashier = isUsingFactoryDefaultPin(cashierPin, 'cashier');
  const isValidNewPin = (value: string) =>
    /^\d{4,8}$/.test(value) && value !== '1234' && value !== '0000' && value !== '2222';

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-3xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] shadow-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
              تأمين رموز الدخول الافتراضية (مالك / مدير / كاشير)
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">
              النسخة المفعّلة لا تزال تستخدم رمزاً افتراضياً من المصنع (
              {isUsingFactoryDefaultPin(adminPin, 'admin') ? 'الأونر ' : ''}
              {isUsingFactoryDefaultPin(managerPin, 'manager') ? 'المدير ' : ''}
              {isUsingFactoryDefaultPin(cashierPin, 'cashier') ? 'الكاشير' : ''}
              ). يرجى تعيين رمز PIN خاص من 4 إلى 8 أرقام لحماية التقارير المالية والمرتجعات.
            </p>
          </div>
        </div>
        {forcePinSetupError && (
          <div className="p-3 rounded-2xl bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] text-xs font-bold">
            {forcePinSetupError}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const p1 = forcePinSetupInput.trim();
            const p2 = forcePinSetupConfirm.trim();
            if (needsAdmin) {
              if (!isValidNewPin(p1)) {
                setForcePinSetupError('يجب أن يتكون رمز المالك من 4 إلى 8 أرقام، وغير مطابق للرموز الافتراضية.');
                return;
              }
              if (p1 !== p2) {
                setForcePinSetupError('رمزا المالك غير متطابقين.');
                return;
              }
            }
            const nextManagerPin = forceManagerPinInput.trim();
            if (needsManager && !isValidNewPin(nextManagerPin)) {
              setForcePinSetupError('يجب أن يتكون رمز المدير من 4 إلى 8 أرقام، وغير مطابق للرموز الافتراضية.');
              return;
            }
            const nextCashierPin = forceCashierPinInput.trim();
            if (needsCashier && !isValidNewPin(nextCashierPin)) {
              setForcePinSetupError('يجب أن يتكون رمز الكاشير من 4 إلى 8 أرقام، وغير مطابق للرموز الافتراضية.');
              return;
            }
            // OWNER DECISION (factory PINs, audit M-14): the gate is not dismissible and it now
            // personalises EVERY role that is still on a shipped code, so a store can no longer
            // stay on "cashier = 0000" forever just because the owner closed a banner.
            if (needsAdmin) {
              const encryptedAdminPin = encryptPinForStorage(p1);
              props.onSubmitPinSetup({ p1, p2 });
              setRolePinHash('admin', encryptedAdminPin);
            }
            if (needsManager) {
              props.onSubmitManagerPin?.(encryptPinForStorage(nextManagerPin));
              setRolePinHash('manager', encryptPinForStorage(nextManagerPin));
            }
            if (needsCashier) {
              props.onSubmitCashierPin?.(encryptPinForStorage(nextCashierPin));
              setRolePinHash('cashier', encryptPinForStorage(nextCashierPin));
            }
            setForcePinSetupInput('');
            setForcePinSetupConfirm('');
            setForceManagerPinInput('');
            setForceCashierPinInput('');
            props.onHardened();
            setForcePinSetupError('');
          }}
          className="space-y-3 text-xs"
        >
          {needsAdmin && (
            <>
              <div>
                <label className="block font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                  رمز الأونر الجديد (4-8 أرقام):
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={forcePinSetupInput}
                  onChange={(e) => setForcePinSetupInput(e.target.value)}
                  placeholder="أدخل رمزاً سرياً جديداً"
                  className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 font-mono text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  required
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                  تأكيد الرمز الجديد:
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={forcePinSetupConfirm}
                  onChange={(e) => setForcePinSetupConfirm(e.target.value)}
                  placeholder="أعد إدخال الرمز الجديد"
                  className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 font-mono text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  required
                />
              </div>
            </>
          )}
          {needsManager && (
            <div>
              <label className="block font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                رمز المدير الجديد (4-8 أرقام):
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={forceManagerPinInput}
                onChange={(e) => setForceManagerPinInput(e.target.value)}
                placeholder="أدخل رمزاً سرياً للمدير"
                className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 font-mono text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                required
              />
            </div>
          )}
          {needsCashier && (
            <div>
              <label className="block font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                رمز الكاشير الجديد (4-8 أرقام):
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={forceCashierPinInput}
                onChange={(e) => setForceCashierPinInput(e.target.value)}
                placeholder="أدخل رمزاً سرياً للكاشير"
                className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 font-mono text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                required
              />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="submit"
              className="w-full h-11 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold cursor-pointer transition"
            >
              حفظ وتأمين الرموز
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
