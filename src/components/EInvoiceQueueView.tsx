import React, { useMemo, useState } from 'react';
import {
  FileCheck2,
  Send,
  RefreshCw,
  ShieldCheck,
  KeyRound,
  Usb,
  AlertTriangle,
  CheckCircle2,
  Code2,
  Download,
  Loader2,
} from 'lucide-react';
import {
  BusinessActivityMode,
  Currency,
  Dialect,
  Order,
  ReceiptSettings,
} from '../types';
import {
  buildEInvoiceQueueItem,
  dispatchEInvoiceItemToServer,
  EInvoiceAuthority,
  EInvoiceQueueConfig,
  EInvoiceQueueItem,
  generateBrowserEcdsaKeypair,
  readEInvoiceConfig,
  readEInvoiceQueue,
  signWithLocalEtaUsbBridge,
  writeEInvoiceConfig,
  writeEInvoiceQueue,
} from '../utils/eInvoiceQueueEngine';
import { resolveSalonGenderFromStorage } from '../services/resetService';
import { formatCurrency } from '../utils/formatters';
import {
  EmptyStateView,
  Md3DataTableShell,
  Md3KpiGrid,
  MetricCell,
  ModalShell,
  StatusIndicator,
} from './ui/SaasPrimitives';

interface EInvoiceQueueViewProps {
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
  orders: Order[];
  receiptSettings?: ReceiptSettings;
  currency: Currency;
  dialect: Dialect;
}

export const EInvoiceQueueView: React.FC<EInvoiceQueueViewProps> = ({
  businessType = 'restaurant_cafe',
  salonGenderMode,
  orders,
  receiptSettings,
  currency,
  dialect,
}) => {
  const resolvedReceiptSettings: ReceiptSettings = receiptSettings || {
    cafeName: 'متجر حِسبة',
    cafeSubName: 'HESBA STORE',
    taxNumber: '',
    commercialRecord: '',
    footerNote: '',
    logoWidth: 120,
    showLogo: true,
    monochromeFilter: false,
  };
  const resolvedGender = salonGenderMode || resolveSalonGenderFromStorage();
  const [config, setConfig] = useState<EInvoiceQueueConfig>(() =>
    readEInvoiceConfig(businessType, resolvedGender, resolvedReceiptSettings)
  );
  const [queue, setQueue] = useState<EInvoiceQueueItem[]>(() =>
    readEInvoiceQueue(businessType, resolvedGender)
  );
  const [selectedItem, setSelectedItem] = useState<EInvoiceQueueItem | null>(null);
  const [isDispatchingId, setIsDispatchingId] = useState<string | null>(null);
  const [isBatchDispatching, setIsBatchDispatching] = useState(false);
  const [isTestingUsb, setIsTestingUsb] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{
    tone: 'success' | 'warning' | 'danger';
    text: string;
  } | null>(null);

  const persistQueue = (next: EInvoiceQueueItem[]) => {
    setQueue(next);
    writeEInvoiceQueue(businessType, next, resolvedGender);
  };

  const persistConfig = (next: EInvoiceQueueConfig) => {
    setConfig(next);
    writeEInvoiceConfig(businessType, next, resolvedGender);
  };

  const handleAuthoritySwitch = (auth: EInvoiceAuthority) => {
    persistConfig({ ...config, authority: auth });
  };

  const handleGenerateEcdsaKeys = async () => {
    try {
      const kp = await generateBrowserEcdsaKeypair();
      persistConfig({
        ...config,
        zatcaPublicKeyBase64: kp.publicKeyBase64,
        zatcaPrivateKeyPem: kp.privateKeyPkcs8Base64,
      });
      setFeedbackMsg({
        tone: 'success',
        text: 'تم توليد زوج مفاتيح ECDSA P-256 بنجاح وحفظهما للتوقيع المحلي السريع وفحوصات ZATCA Phase 2.',
      });
    } catch (err) {
      setFeedbackMsg({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'تعذر توليد المفاتيح.',
      });
    }
  };

  const handleTestUsbSigner = async () => {
    setIsTestingUsb(true);
    const res = await signWithLocalEtaUsbBridge({
      signerUrl: config.etaLocalSignerUrl,
      documentJson: JSON.stringify({ ping: true, ts: new Date().toISOString() }),
      uuid: '00000000-0000-4000-8000-000000000000',
    });
    setIsTestingUsb(false);
    if (res.ok) {
      setFeedbackMsg({
        tone: 'success',
        text: `وكيل توقيع الـ USB Token متصل ويعمل بنجاح (${res.certificateSubject || 'شهادة صالحة'}).`,
      });
    } else {
      setFeedbackMsg({
        tone: 'warning',
        text: res.errorMessage || 'تعذر الاتصال بوكيل التوقيع المحلي.',
      });
    }
  };

  const unqueuedOrdersCount = useMemo(() => {
    const queuedIds = new Set(queue.map((q) => q.orderId));
    return orders.filter(
      (o) => (o.status === 'completed' || o.status === 'refunded') && !queuedIds.has(o.id)
    ).length;
  }, [orders, queue]);

  const handleEnqueueMissingOrders = async () => {
    const queuedIds = new Set(queue.map((q) => q.orderId));
    const missing = orders
      .filter((o) => (o.status === 'completed' || o.status === 'refunded') && !queuedIds.has(o.id))
      .slice(0, 50);
    if (missing.length === 0) return;

    let workingQueue = [...queue];
    for (const ord of missing) {
      const entry = await buildEInvoiceQueueItem({
        order: ord,
        settings: resolvedReceiptSettings,
        existingQueue: workingQueue,
        authorityOverride: config.authority,
        config,
      });
      workingQueue = [entry, ...workingQueue];
    }
    persistQueue(workingQueue);
    setFeedbackMsg({
      tone: 'success',
      text: `تم تجهيز وإضافة ${missing.length} فاتورة/إشعار إلى طابور الفوترة الإلكترونية بتشفير PIH و ICV متسلسل.`,
    });
  };

  const handleDispatchSingle = async (item: EInvoiceQueueItem) => {
    setIsDispatchingId(item.id);
    const updated = await dispatchEInvoiceItemToServer({ item, config });
    const nextQueue = queue.map((q) => (q.id === item.id ? updated : q));
    persistQueue(nextQueue);
    setIsDispatchingId(null);
    setFeedbackMsg({
      tone: updated.status === 'valid' || updated.status === 'submitted' ? 'success' : 'warning',
      text: `${updated.orderNumber}: ${updated.statusMessageAr}`,
    });
  };

  const handleDispatchBatch = async () => {
    const pending = queue.filter(
      (q) => q.status === 'queued' || q.status === 'signed' || q.status === 'retry_scheduled'
    );
    if (pending.length === 0) return;
    setIsBatchDispatching(true);
    let current = [...queue];
    for (const item of pending.slice(0, 25)) {
      const updated = await dispatchEInvoiceItemToServer({ item, config });
      current = current.map((q) => (q.id === item.id ? updated : q));
    }
    persistQueue(current);
    setIsBatchDispatching(false);
    setFeedbackMsg({
      tone: 'success',
      text: `انتهى مسح الدفعة (${Math.min(25, pending.length)} فاتورة). راجع حالة الإرسال بالجدول أدناه.`,
    });
  };

  const counts = useMemo(() => {
    return {
      total: queue.length,
      validOrSubmitted: queue.filter((q) => q.status === 'valid' || q.status === 'submitted').length,
      signedOrQueued: queue.filter((q) => q.status === 'queued' || q.status === 'signed').length,
      retryOrRejected: queue.filter((q) => q.status === 'retry_scheduled' || q.status === 'rejected').length,
    };
  }, [queue]);

  const statusTone = (st: EInvoiceQueueItem['status']) => {
    if (st === 'valid' || st === 'submitted') return 'success';
    if (st === 'rejected') return 'danger';
    if (st === 'retry_scheduled') return 'warning';
    return 'info';
  };

  const statusLabel = (st: EInvoiceQueueItem['status']) => {
    switch (st) {
      case 'valid':
        return 'معتمدة (Cleared/Valid)';
      case 'submitted':
        return 'مُرسلة للهيئة';
      case 'signed':
        return 'موقّعة رقمياً';
      case 'retry_scheduled':
        return 'مجدولة لإعادة المحاولة';
      case 'rejected':
        return 'مرفوضة — تحتاج تصحيح';
      default:
        return 'في الطابور';
    }
  };

  return (
    <div className="space-y-4">
      {/* Authority Switcher & Batch Controls */}
      <div className="md3-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="md3-segmented">
            <button
              type="button"
              onClick={() => handleAuthoritySwitch('zatca_sa')}
              className={`cursor-pointer ${config.authority === 'zatca_sa' ? 'is-active' : ''}`}
            >
              ZATCA Phase 2 (السعودية)
            </button>
            <button
              type="button"
              onClick={() => handleAuthoritySwitch('eta_egypt')}
              className={`cursor-pointer ${config.authority === 'eta_egypt' ? 'is-active' : ''}`}
            >
              ETA E-Receipt v1.2 (مصر)
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] cursor-pointer">
            <input
              type="checkbox"
              checked={config.autoSignOnInvoice}
              onChange={(e) => persistConfig({ ...config, autoSignOnInvoice: e.target.checked })}
              className="rounded"
            />
            <span>إدراج تلقائي في الطابور عند كل فاتورة</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unqueuedOrdersCount > 0 && (
            <button
              type="button"
              onClick={handleEnqueueMissingOrders}
              className="h-9 px-4 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>تجهيز {unqueuedOrdersCount} فاتورة غير مدرجة</span>
            </button>
          )}
          <button
            type="button"
            disabled={isBatchDispatching || counts.signedOrQueued + counts.retryOrRejected === 0}
            onClick={handleDispatchBatch}
            className="h-9 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {isBatchDispatching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>إرسال / إعادة محاولة الدفعة</span>
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <Md3KpiGrid columnsClass="grid-cols-2 md:grid-cols-4">
        <MetricCell
          label="إجمالي الطابور"
          value={counts.total}
          icon={<FileCheck2 className="h-4 w-4 text-[var(--md-sys-color-primary)]" />}
          footnote="سلسلة PIH + ICV مترابطة"
        />
        <MetricCell
          label="معتمدة / مرسلة بنجاح"
          value={counts.validOrSubmitted}
          tone="success"
          footnote="حصلت على مرجع بوابة الضرائب"
        />
        <MetricCell
          label="في انتظار الإرسال"
          value={counts.signedOrQueued}
          tone="obsidian"
          footnote="موقّعة ومؤمنة بالتجزئة"
        />
        <MetricCell
          label="تحتاج إعادة محاولة"
          value={counts.retryOrRejected}
          tone={counts.retryOrRejected > 0 ? 'warning' : 'default'}
          footnote="أوفلاين أو نقص توكن/شهادة"
        />
      </Md3KpiGrid>

      {feedbackMsg && (
        <div
          className={`rounded-2xl p-3.5 border text-xs font-bold flex items-center gap-2 ${
            feedbackMsg.tone === 'success'
              ? 'bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/35 border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'
              : feedbackMsg.tone === 'warning'
              ? 'bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/35 border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)]'
              : 'bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/35 border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]'
          }`}
        >
          {feedbackMsg.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedbackMsg.text}</span>
        </div>
      )}

      {/* Authority Technical Configuration Card */}
      <div className="md3-card p-5 space-y-4">
        {config.authority === 'zatca_sa' ? (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--md-sys-color-outline-variant)]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
                <span className="font-extrabold text-sm">
                  إعدادات الربط مع هيئة الزكاة والضريبة والجمارك (ZATCA Phase 2 — فاتورة)
                </span>
              </div>
              <button
                type="button"
                onClick={handleGenerateEcdsaKeys}
                className="h-8 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-[11px] flex items-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>{config.zatcaPrivateKeyPem ? 'تحديث مفاتيح ECDSA P-256' : 'توليد مفاتيح ECDSA P-256 محلياً'}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold mb-1">بيئة الربط:</label>
                <select
                  value={config.zatcaEnvironment}
                  onChange={(e) =>
                    persistConfig({
                      ...config,
                      zatcaEnvironment: e.target.value as EInvoiceQueueConfig['zatcaEnvironment'],
                    })
                  }
                  className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-bold"
                >
                  <option value="sandbox">Sandbox (التطوير والاختبار)</option>
                  <option value="simulation">Simulation (بيئة المحاكاة)</option>
                  <option value="production">Production (الربط الحي الفعلي)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">شهادة CSID (Compliance / Production BinarySecurityToken):</label>
                <input
                  type="text"
                  dir="ltr"
                  value={config.zatcaProductionCsid || config.zatcaComplianceCsid || ''}
                  onChange={(e) =>
                    persistConfig({
                      ...config,
                      zatcaProductionCsid: e.target.value,
                      zatcaCsidPresent: e.target.value.trim().length > 10,
                    })
                  }
                  placeholder="أدخل Base64 CSID الصادر من بوابة فاتورة"
                  className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono text-[11px]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">CSID Secret:</label>
                <input
                  type="password"
                  dir="ltr"
                  value={config.zatcaSecret || ''}
                  onChange={(e) => persistConfig({ ...config, zatcaSecret: e.target.value })}
                  placeholder="Secret من بوابة Fatoora"
                  className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono text-[11px]"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--md-sys-color-outline-variant)]">
              <div className="flex items-center gap-2">
                <Usb className="h-4 w-4 text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)]" />
                <span className="font-extrabold text-sm">
                  إعدادات منظومة الإيصال الإلكتروني المصري (ETA E-Receipt v1.2) ووكيل الـ USB Token
                </span>
              </div>
              <button
                type="button"
                disabled={isTestingUsb}
                onClick={handleTestUsbSigner}
                className="h-8 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-[11px] flex items-center gap-1.5 cursor-pointer"
              >
                {isTestingUsb ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Usb className="h-3.5 w-3.5" />}
                <span>اختبار اتصال USB Token Bridge</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">بيئة مصلحة الضرائب المصرية:</label>
                <select
                  value={config.etaEnvironment}
                  onChange={(e) =>
                    persistConfig({
                      ...config,
                      etaEnvironment: e.target.value as EInvoiceQueueConfig['etaEnvironment'],
                    })
                  }
                  className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-bold"
                >
                  <option value="preprod">Pre-Production (بيئة الاختبار المسبقة)</option>
                  <option value="production">Production (الربط الحي الفعلي)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">عنوان وكيل التوقيع المحلي (Local USB Token Signer URL):</label>
                <input
                  type="text"
                  dir="ltr"
                  value={config.etaLocalSignerUrl}
                  onChange={(e) => persistConfig({ ...config, etaLocalSignerUrl: e.target.value })}
                  className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono text-[11px]"
                />
              </div>
            </div>
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
              ملاحظة تشغيلية: بيانات اعتماد البوابة (`ETA_CLIENT_ID` و `ETA_CLIENT_SECRET`) تُقرأ بأمان من متغيرات الخادم (Settings &gt; Secrets)، بينما التوقيع التشفيري CAdES-BES يتم محلياً عبر توكن الختم الإلكتروني (ePass2003 / WatchData).
            </p>
          </div>
        )}
      </div>

      {/* Queue Table */}
      {queue.length === 0 ? (
        <EmptyStateView
          icon={<FileCheck2 className="h-5 w-5" />}
          title="طابور الفوترة الإلكترونية فارغ حالياً"
          description="أصدر فاتورة من الكاشير أو اضغط على «تجهيز الفواتير غير المدرجة» لبناء سلسلة ICV و PIH وتجهيز XML/JSON."
        />
      ) : (
        <Md3DataTableShell
          title="سجل طابور الإرسال الضريبي الحي (E-Invoice Dispatch Log)"
          meta={`${queue.length} مستند إلكتروني`}
        >
          <table className="md3-table is-compact">
            <thead>
              <tr>
                <th>ICV</th>
                <th>الفاتورة</th>
                <th>الهيئة</th>
                <th>الإجمالي</th>
                <th>الحالة والرسالة</th>
                <th>المحاولات</th>
                <th>إجراء</th>
              </tr>
            </thead>
            <tbody>
              {queue.map((item) => (
                <tr key={item.id}>
                  <td className="font-mono font-bold">#{item.icv}</td>
                  <td>
                    <div className="font-mono font-extrabold text-[var(--md-sys-color-on-surface)]">
                      {item.orderNumber}
                    </div>
                    <div className="font-mono text-[10px] text-[var(--md-sys-color-on-surface-variant)] truncate max-w-[140px]">
                      {item.uuid}
                    </div>
                  </td>
                  <td className="text-xs font-bold">
                    {item.authority === 'zatca_sa' ? 'ZATCA SA' : 'ETA EG'}
                  </td>
                  <td className="font-mono tabular-nums font-bold">
                    {formatCurrency(item.totalAmount, currency, dialect)}
                  </td>
                  <td className="max-w-xs">
                    <StatusIndicator tone={statusTone(item.status)} label={statusLabel(item.status)} />
                    <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                      {item.statusMessageAr}
                    </div>
                  </td>
                  <td className="font-mono tabular-nums text-center">{item.attempts}</td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedItem(item)}
                        className="h-7 px-2.5 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Code2 className="h-3 w-3" />
                        <span>معاينة</span>
                      </button>
                      {item.status !== 'valid' && (
                        <button
                          type="button"
                          disabled={isDispatchingId === item.id}
                          onClick={() => handleDispatchSingle(item)}
                          className="h-7 px-2.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          {isDispatchingId === item.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3 w-3" />
                          )}
                          <span>إرسال</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Md3DataTableShell>
      )}

      {/* XML/JSON & Hash Chain Inspector Modal */}
      <ModalShell
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={selectedItem ? `معاينة مستند الفوترة: ${selectedItem.orderNumber}` : ''}
        subtitle={selectedItem ? `UUID: ${selectedItem.uuid}` : ''}
        icon={<Code2 className="h-5 w-5" />}
        maxWidthClass="max-w-3xl"
      >
        {selectedItem && (
          <div className="space-y-3 text-xs">
            <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3 space-y-1 font-mono text-[11px]" dir="ltr">
              <div><strong>ICV:</strong> {selectedItem.icv}</div>
              <div className="break-all"><strong>PIH (Prev Hash):</strong> {selectedItem.previousInvoiceHash || 'N/A'}</div>
              <div className="break-all"><strong>Invoice Hash (Base64):</strong> {selectedItem.invoiceHashBase64}</div>
              {selectedItem.zatcaPhase2QrBase64 && (
                <div className="break-all"><strong>ZATCA TLV QR (Tags 1–9):</strong> {selectedItem.zatcaPhase2QrBase64}</div>
              )}
              {selectedItem.authorityReferenceId && (
                <div><strong>Authority Ref:</strong> {selectedItem.authorityReferenceId}</div>
              )}
            </div>
            <pre
              dir="ltr"
              className="max-h-80 overflow-auto rounded-2xl bg-slate-950 text-[var(--md-sys-color-on-primary-container)] p-3.5 text-[11px] font-mono leading-relaxed"
            >
              {selectedItem.payloadPreview}
            </pre>
          </div>
        )}
      </ModalShell>
    </div>
  );
};
