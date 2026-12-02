import React, { useState } from 'react';
import { Printer, X, Settings2, Lock, RotateCcw, Share2, Bluetooth, Check, FileCode, Download } from 'lucide-react';
import {
  Order,
  Currency,
  Dialect,
  ReceiptSettings,
  KitchenWorkflowMode,
  UserRole,
  BusinessActivityMode,
  getCartItemDisplayTitle,
  getCartItemUnitPrice,
} from '../types';
import { generateSvgQrMatrix } from '../utils/formatters';
import {
  generateZatcaTlvBase64,
  generateZatcaUblXml,
  generateEtaReceiptJson,
  formatHijriDate,
} from '../utils/taxAndEInvoicingEngine';
import {
  printOrderDirectEscPos,
  printOrderViaCleanIframe,
  printViaAndroidRawBT,
  printHtmlDocumentViaIframe,
  getSavedPrinterConfig,
  savePrinterConfig,
  downloadWindowsPrinterBridgeInstaller,
  pairWebUsbPrinter,
  pairWebSerialPrinter,
  checkLocalBridgeAlive,
  hasActiveDirectHardware,
  shouldIncludeKitchenSlip,
  resolveOrderIsoTimestamp,
  getOrCreateLocalBridgeToken,
  setLocalBridgeToken,
  isBridgeAuthErrorDetected,
} from '../utils/directPrinter';
import { multiplyMoney, roundQuantity } from '../utils/money';
import { AppLogo } from './AppLogo';
import { StatusIndicator } from './ui/SaasPrimitives';

interface ThermalReceiptModalProps {
  order: Order | null;
  currency: Currency;
  dialect: Dialect;
  onClose: () => void;
  receiptSettings?: ReceiptSettings;
  onOpenReceiptSettings?: () => void;
  kitchenWorkflow?: KitchenWorkflowMode;
  userRole?: UserRole;
  businessType?: BusinessActivityMode;
  onEditPrintedOrder?: (order: Order) => void;
  instantPrintSkipPreview?: boolean;
  onToggleSkipPreview?: (skip: boolean) => void;
}

export const ThermalReceiptModal: React.FC<ThermalReceiptModalProps> = ({
  order,
  currency,
  onClose,
  receiptSettings,
  onOpenReceiptSettings,
  kitchenWorkflow = 'dual_printers',
  userRole = 'cashier',
  businessType = 'restaurant_cafe',
  onEditPrintedOrder,
  instantPrintSkipPreview = true,
  onToggleSkipPreview,
}) => {
  const [sharedFeedback, setSharedFeedback] = useState<string>('');
  const [whatsappPhone, setWhatsappPhone] = useState<string>(
    order?.deliveryDetails?.customerPhone || ''
  );
  const initialCfg = getSavedPrinterConfig();
  const [quickPrinterMode, setQuickPrinterMode] = useState<'network_ip' | 'usb_otg'>(
    initialCfg.mode === 'network_ip' ? 'network_ip' : 'usb_otg'
  );
  const [quickPrinterIp, setQuickPrinterIp] = useState<string>(initialCfg.ip || '192.168.1.200');
  const [quickPrinterPort, setQuickPrinterPort] = useState<string>(String(initialCfg.port || 9100));
  const [showQuickPrinterSetup, setShowQuickPrinterSetup] = useState<boolean>(false);
  const [activePaperWidth, setActivePaperWidth] = useState<'80mm' | '58mm'>(() => {
    return (
      receiptSettings?.paperWidth ||
      (typeof window !== 'undefined' &&
        (localStorage.getItem('hisba_printer_paper_width') as any)) ||
      '80mm'
    );
  });

  const [bridgeStatus, setBridgeStatus] = useState<{ online: boolean; printer?: string }>({
    online: hasActiveDirectHardware(),
  });
  const [separateBrowserSlips, setSeparateBrowserSlips] = useState<boolean>(
    () => initialCfg.separateBrowserSlips
  );
  const [pendingKitchenHtml, setPendingKitchenHtml] = useState<string | null>(null);

  const togglePaperWidth = (w: '80mm' | '58mm') => {
    setActivePaperWidth(w);
    try {
      localStorage.setItem('hisba_printer_paper_width', w);
    } catch {}
  };

  React.useEffect(() => {
    setWhatsappPhone(order?.deliveryDetails?.customerPhone || '');
    setPendingKitchenHtml(null);
    checkLocalBridgeAlive()
      .then((res) => {
        setBridgeStatus({
          online: res.online || hasActiveDirectHardware(),
          printer: res.usbPrinter || undefined,
        });
      })
      .catch(() => {});
  }, [order]);

  const cafeName = receiptSettings?.cafeName || 'حِسبة | HESBA POS';
  const cafeSubName = receiptSettings?.cafeSubName || 'HESBA SMART POS & ERP';
  const storeAddress = receiptSettings?.storeAddress || '';
  const storePhone = receiptSettings?.storePhone || '';
  const taxNumber = receiptSettings?.taxNumber || '300-847-921';
  const commercialRecord = receiptSettings?.commercialRecord || '104928 القاهرة';
  const footerNote = receiptSettings?.footerNote || 'شكراً لزيارتكم ونتشرف بخدمتكم دائماً!';
  const showLogo = receiptSettings?.showLogo ?? true;
  const logoUrl = receiptSettings?.logoUrl;
  const logoWidth = receiptSettings?.logoWidth || 85;
  const monochrome = receiptSettings?.monochromeFilter ?? true;

  const effectiveSettings: ReceiptSettings = {
    ...(receiptSettings || {
      cafeName,
      cafeSubName,
      storeAddress,
      storePhone,
      taxNumber,
      commercialRecord,
      footerNote,
      showLogo,
      logoUrl,
      logoWidth,
      monochromeFilter: monochrome,
    }),
    paperWidth: activePaperWidth,
  };

  const isZatca = effectiveSettings.eInvoiceSystem === 'zatca_sa';
  const isEta = effectiveSettings.eInvoiceSystem === 'eta_egypt';

  const qrContent = React.useMemo(() => {
    if (!order) return '';
    if (isZatca) {
      return generateZatcaTlvBase64({
        sellerName: effectiveSettings.zatcaSellerName || effectiveSettings.cafeName,
        vatNumber: effectiveSettings.zatcaVatNumber || effectiveSettings.taxNumber,
        timestampIso: resolveOrderIsoTimestamp(order),
        totalWithVat: order.total,
        vatAmount: order.taxAmount,
        invoiceHashHex: order.eInvoiceHash,
      });
    }
    if (isEta && order.eInvoiceUuid) {
      return `https://invoicing.eta.gov.eg/receipts/search/${order.eInvoiceUuid}`;
    }
    return order.invoiceQrData || order.orderNumber;
  }, [isZatca, isEta, effectiveSettings, order]);

  if (!order) return null;

  const isFashion = businessType === 'retail_fashion';
  const isSupermarket = businessType === 'supermarket';
  const isProduce = businessType === 'produce_market';
  const isSalon = businessType === 'beauty_salon';
  const isPerfumery = businessType === 'perfumery';
  const isElectrical = businessType === 'electrical_hardware';
  const isBookstore = businessType === 'bookstore_stationary';
  const isGym = businessType === 'gym_fitness' || businessType === 'general_commercial';
  const isRoastery = businessType === 'coffee_mill_only';
  const isPatisserie = businessType === 'patisserie_sweets';

  const isDualPrinterActive = shouldIncludeKitchenSlip(businessType, kitchenWorkflow);
  const printMode = isDualPrinterActive ? 'both_printers' : 'customer_only';

  const qrPaths = generateSvgQrMatrix(qrContent, 120);

  const hijriDate = order.hijriDateString || (effectiveSettings.showHijriDate ? formatHijriDate(new Date(), 'ar') : null);

  const handleExportZatcaXml = () => {
    try {
      const xml = generateZatcaUblXml(order, effectiveSettings);
      const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ZATCA-UBL2.1-${order.orderNumber}.xml`;
      a.click();
      URL.revokeObjectURL(url);
      setSharedFeedback('تم تصدير ملف فاتورة زاتكا بصيغة XML UBL 2.1 بنجاح!');
      setTimeout(() => setSharedFeedback(''), 4000);
    } catch (_e) {
      setSharedFeedback('حدث خطأ أثناء تصدير XML');
    }
  };

  const handleExportEtaJson = () => {
    try {
      const jsonDoc = generateEtaReceiptJson(order, {
        ...effectiveSettings,
        businessType,
      });
      const blob = new Blob([JSON.stringify(jsonDoc, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ETA-Receipt-${order.orderNumber}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setSharedFeedback('تم تصدير هيكل JSON القياسي لمنظومة الإيصال الإلكتروني المصري ETA!');
      setTimeout(() => setSharedFeedback(''), 4000);
    } catch (_e) {
      setSharedFeedback('حدث خطأ أثناء تصدير JSON');
    }
  };

  const saveQuickPrinterSettings = (
    mode = quickPrinterMode,
    ip = quickPrinterIp,
    port = quickPrinterPort
  ) => {
    try {
      localStorage.setItem('hisba_printer_mode', mode);
      localStorage.setItem('hisba_printer_ip', ip.trim());
      localStorage.setItem('hisba_printer_port', port.trim() || '9100');
    } catch {}
  };

  const handlePrint = async (slipScope: 'both' | 'customer' | 'kitchen' = 'both') => {
    try {
      navigator.vibrate?.(20);
    } catch {}

    const runCleanIframePrint = () => {
      const outcome = printOrderViaCleanIframe(
        order,
        effectiveSettings,
        currency,
        activePaperWidth,
        isDualPrinterActive,
        slipScope
      );
      setPendingKitchenHtml(outcome.pendingKitchenHtml || null);
      if (outcome.mode === 'browser_sequential' && outcome.pendingKitchenHtml) {
        setSharedFeedback(
          'تم إرسال فاتورة العميل أولاً، وسيُطبع بون المطبخ منفصلاً بعد انتهاء الطباعة أو اضغط «طباعة بون المطبخ» بالأسفل.'
        );
      } else if (outcome.mode === 'electron') {
        setSharedFeedback(
          slipScope === 'both' && isDualPrinterActive
            ? 'تمت طباعة فاتورة العميل وبون المطبخ منفصلين بنجاح.'
            : 'تمت الطباعة المباشرة بنجاح.'
        );
      }
    };

    // If no direct hardware (WebUSB / WebSerial / Local Bridge) is currently online,
    // call printOrderViaCleanIframe SYNCHRONOUSLY on the exact user click so the browser never blocks window.print()!
    if (!hasActiveDirectHardware()) {
      runCleanIframePrint();
      return;
    }

    const res = await printOrderDirectEscPos(
      order,
      effectiveSettings,
      currency,
      false,
      isDualPrinterActive,
      slipScope
    );
    if (res.handledDirectly) {
      setPendingKitchenHtml(null);
      setSharedFeedback(res.message);
      setTimeout(() => setSharedFeedback(''), 3500);
      return;
    }

    runCleanIframePrint();
  };

  const handleAndroidRawBtPrint = () => {
    try {
      navigator.vibrate?.(20);
    } catch {}
    printViaAndroidRawBT(order, effectiveSettings, currency, isDualPrinterActive, 'both');
  };

  const buildWhatsappReceiptText = () => {
    const itemsLines = order.items
      .map((it, i) => {
        const unitPrice = getCartItemUnitPrice(it);
        const title = getCartItemDisplayTitle(it);
        const modText =
          it.selectedModifiers && it.selectedModifiers.length > 0
            ? ` [${it.selectedModifiers.map((m) => m.optionName).join('، ')}]`
            : '';
        return `${i + 1}. ${title}${modText} (${it.quantity} × ${unitPrice}) = ${multiplyMoney(
          unitPrice,
          it.quantity
        ).toFixed(2)} ج.م`;
      })
      .join('\n');

    return [
      `🧾 *${cafeName}*`,
      storeAddress ? `📍 ${storeAddress}` : '',
      storePhone ? `📞 ${storePhone}` : '',
      `رقم الفاتورة: *${order.orderNumber}*`,
      `التاريخ والوقت: ${order.timestamp}`,
      order.customerName || order.deliveryDetails?.customerName
        ? `العميل: ${order.customerName || order.deliveryDetails?.customerName}`
        : '',
      order.deliveryDetails?.customerAddress
        ? `العنوان: ${order.deliveryDetails.customerAddress}`
        : '',
      `----------------`,
      itemsLines,
      `----------------`,
      order.discountAmount > 0 ? `الخصم: -${order.discountAmount.toFixed(2)} ج.م` : '',
      order.taxAmount > 0 ? `الضريبة: ${order.taxAmount.toFixed(2)} ج.م` : '',
      order.deliveryDetails?.deliveryFee
        ? `خدمة التوصيل: ${order.deliveryDetails.deliveryFee.toFixed(2)} ج.م`
        : '',
      `💰 *الإجمالي المطلوب: ${order.total.toFixed(2)} ج.م*`,
      `طريقة الدفع: ${
        order.paymentMethod === 'cash'
          ? 'كاش (نقدي)'
          : order.paymentMethod === 'card'
          ? 'فيزا / كارت بنكي'
          : order.paymentMethod === 'instapay'
          ? 'إنستا باي (InstaPay)'
          : 'محفظة إلكترونية'
      }`,
      `----------------`,
      footerNote,
    ]
      .filter(Boolean)
      .join('\n');
  };

  const formatEgyptianWhatsappPhone = (raw: string): string => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('01') && digits.length === 11) {
      return `2${digits}`;
    }
    if (digits.startsWith('1') && digits.length === 10) {
      return `20${digits}`;
    }
    return digits;
  };

  const whatsappTextEncoded = encodeURIComponent(buildWhatsappReceiptText());
  const normalizedWaPhone = formatEgyptianWhatsappPhone(whatsappPhone);
  const whatsappDirectUrl = normalizedWaPhone
    ? `https://wa.me/${normalizedWaPhone}?text=${whatsappTextEncoded}`
    : `https://wa.me/?text=${whatsappTextEncoded}`;

  const handleShareOrWhatsappReceipt = async () => {
    try {
      navigator.vibrate?.(15);
    } catch {}
    const receiptText = buildWhatsappReceiptText();

    // 1. Try Native Android Share Sheet first if available
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `فاتورة ${order.orderNumber} - ${cafeName}`,
          text: receiptText,
        });
        return;
      } catch {
        // user cancelled or share failed; fall through to Clipboard
      }
    }

    // 2. Copy to clipboard and show instant confirmation
    try {
      await navigator.clipboard.writeText(receiptText);
      setSharedFeedback('تم نسخ نص الفاتورة بالكامل! يمكنك لصقه في واتساب العميل فوراً.');
      setTimeout(() => setSharedFeedback(''), 3500);
    } catch {}
  };

  const shortOrderNum = order.orderNumber.replace('ROYAL-', '#');
  const printCount = order.printCount || 1;
  const isDuplicateCopy = printCount > 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="معاينة وطباعة الفاتورة الحرارية"
        className={`relative w-full ${
          printMode === 'both_printers' ? 'max-w-2xl' : 'max-w-md'
        } rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 sm:p-5 shadow-2xl space-y-4 my-auto transition-all`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header action bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
          <div className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface)] font-bold flex-wrap">
            <div className="h-8 w-8 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
              <Printer className="h-4 w-4" />
            </div>
            <span>
              {isDualPrinterActive
                ? 'طباعة تلقائية: 2 برنتر (فاتورة العميل + بون المطبخ)'
                : 'طباعة الفاتورة الحرارية للعميل'}
            </span>
            {isDuplicateCopy && (
              <StatusIndicator tone="danger" label={`نسخة مكررة #${printCount}`} />
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Quick Roll Width Switcher (80mm vs 58mm) */}
            <div className="md3-segmented">
              <button
                type="button"
                onClick={() => togglePaperWidth('80mm')}
                className={`px-2.5 py-1 text-[11px] font-bold font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activePaperWidth === '80mm' ? 'is-active' : ''
                }`}
                title="مقاس 80 مم القياسي العريض للمطاعم ومحلات التجزئة"
              >
                80 مم
              </button>
              <button
                type="button"
                onClick={() => togglePaperWidth('58mm')}
                className={`px-2.5 py-1 text-[11px] font-bold font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activePaperWidth === '58mm' ? 'is-active' : ''
                }`}
                title="مقاس 58 مم المدمج للأكشاك وطابعات البلوتوث المحمولة"
              >
                58 مم
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowQuickPrinterSetup((prev) => !prev)}
              className={`h-8 flex items-center gap-1.5 px-3 rounded-full text-[11px] font-bold transition-all border whitespace-nowrap shrink-0 cursor-pointer ${
                showQuickPrinterSetup
                  ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                  : 'bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
              }`}
              title="توصيل طابعة الكاشير على هذا الجهاز (كابل USB أو شبكة IP)"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>توصيل الطابعة (USB / شبكة)</span>
            </button>

            {/* STRICTLY OWNER ONLY: Cashier never sees Logo/Receipt Settings button */}
            {userRole === 'admin' && onOpenReceiptSettings && (
              <button
                type="button"
                onClick={onOpenReceiptSettings}
                className="h-8 flex items-center gap-1.5 px-3 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] text-[11px] font-bold transition-colors border border-[var(--md-sys-color-outline-variant)] whitespace-nowrap shrink-0 cursor-pointer"
                title="تغيير لوجو الكافيه وبيانات الفاتورة (للمالك فقط)"
              >
                <Settings2 className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                <span>تعديل اللوجو (للمالك)</span>
              </button>
            )}

            <button
              type="button"
              aria-label="إغلاق"
              onClick={onClose}
              className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Hardware Silent Print & Separation Controls */}
        <div
          className={`rounded-2xl px-3.5 py-2.5 text-[11px] font-semibold flex flex-wrap items-center justify-between gap-2.5 border ${
            bridgeStatus.online
              ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-950 dark:text-emerald-200'
              : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
          }`}
        >
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusIndicator
                tone={bridgeStatus.online ? 'success' : 'neutral'}
                label={bridgeStatus.online ? 'موصل الطباعة الصامتة متصل' : 'طباعة المتصفح'}
              />
              <span className="text-[var(--md-sys-color-on-surface-variant)]">
                {bridgeStatus.online
                  ? `${bridgeStatus.printer ? `الطابعة (${bridgeStatus.printer}) — ` : ''}قص ورقي تلقائي بين الفاتورة والمطبخ`
                  : 'فصل فاتورة العميل عن المطبخ تلقائياً — وللطباعة الصامتة شغّل موصل الويندوز.'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
              {isDualPrinterActive && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={separateBrowserSlips}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setSeparateBrowserSlips(next);
                      savePrinterConfig({ separateBrowserSlips: next });
                    }}
                    className="rounded border-[var(--md-sys-color-outline-variant)] accent-[var(--md-sys-color-primary)]"
                  />
                  <span>فصل العميل والمطبخ في مهمتي طباعة منفصلتين</span>
                </label>
              )}
              {onToggleSkipPreview && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={instantPrintSkipPreview}
                    onChange={(e) => onToggleSkipPreview(e.target.checked)}
                    className="rounded border-[var(--md-sys-color-outline-variant)] accent-[var(--md-sys-color-primary)]"
                  />
                  <span>الطباعة الفورية مباشرة عند الدفع بدون فتح المعاينة</span>
                </label>
              )}
            </div>
          </div>
          {!bridgeStatus.online && (
            <button
              type="button"
              onClick={() => setShowQuickPrinterSetup(true)}
              className="h-8 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-[11px] font-bold hover:opacity-90 cursor-pointer shrink-0 whitespace-nowrap transition-all"
            >
              تفعيل الطباعة الصامتة
            </button>
          )}
        </div>

        {/* Quick Inline Network IP / USB Cable Printer Bar (Available on Cashier PC to pair hardware printer) */}
        {showQuickPrinterSetup && (
          <div className="md3-card p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5">
                <Printer className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>اختر طريقة توصيل طابعة الكاشير:</span>
              </span>
              <div className="md3-segmented">
                <button
                  type="button"
                  onClick={() => {
                    setQuickPrinterMode('network_ip');
                    saveQuickPrinterSettings('network_ip', quickPrinterIp, quickPrinterPort);
                  }}
                  className={`px-3 py-1 font-bold text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    quickPrinterMode === 'network_ip' ? 'is-active' : ''
                  }`}
                >
                  طابعة شبكة (IP / LAN)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuickPrinterMode('usb_otg');
                    saveQuickPrinterSettings('usb_otg', quickPrinterIp, quickPrinterPort);
                  }}
                  className={`px-3 py-1 font-bold text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    quickPrinterMode === 'usb_otg' ? 'is-active' : ''
                  }`}
                >
                  طابعة كابل (USB مباشر)
                </button>
              </div>
            </div>

            {quickPrinterMode === 'network_ip' ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-2">
                    <label
                      htmlFor="thermal-printer-ip"
                      className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface)] mb-1"
                    >
                      عنوان IP الطابعة (المطبوع في ورقة التست):
                    </label>
                    <input
                      id="thermal-printer-ip"
                      type="text"
                      dir="ltr"
                      value={quickPrinterIp}
                      onChange={(e) => {
                        setQuickPrinterIp(e.target.value);
                        saveQuickPrinterSettings('network_ip', e.target.value, quickPrinterPort);
                      }}
                      placeholder="192.168.1.200"
                      className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] text-xs focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="thermal-printer-port"
                      className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface)] mb-1"
                    >
                      المنفذ (Port):
                    </label>
                    <input
                      id="thermal-printer-port"
                      type="text"
                      dir="ltr"
                      value={quickPrinterPort}
                      onChange={(e) => {
                        setQuickPrinterPort(e.target.value);
                        saveQuickPrinterSettings('network_ip', quickPrinterIp, e.target.value);
                      }}
                      placeholder="9100"
                      className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] text-xs focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    saveQuickPrinterSettings('network_ip', quickPrinterIp, quickPrinterPort);
                    downloadWindowsPrinterBridgeInstaller(
                      quickPrinterIp,
                      parseInt(quickPrinterPort || '9100', 10) || 9100,
                      '80mm',
                      'network_ip'
                    );
                    setSharedFeedback(
                      `تم تحميل موصل طابعة الشبكة (${quickPrinterIp}) — افتح الملف الذي نزل الآن ضغطة واحدة ليطبع فوراً ويفعل الطباعة التلقائية.`
                    );
                  }}
                  className="w-full h-10 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Printer className="h-4 w-4" />
                  <span>
                    تحميل وتشغيل موصل طابعة الشبكة (<span className="font-mono tabular-nums">{quickPrinterIp}:{quickPrinterPort}</span>)
                  </span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={async () => {
                    saveQuickPrinterSettings('usb_otg', quickPrinterIp, quickPrinterPort);
                    try {
                      await pairWebUsbPrinter();
                      setSharedFeedback('تم ربط طابعة كابل USB مباشرة عبر المتصفح.');
                      return;
                    } catch {}
                    try {
                      await pairWebSerialPrinter(9600);
                      setSharedFeedback('تم ربط طابعة كابل USB/Serial مباشرة.');
                      return;
                    } catch {}
                    printOrderViaCleanIframe(
                      order,
                      effectiveSettings,
                      currency,
                      undefined,
                      isDualPrinterActive
                    );
                  }}
                  className="h-10 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all"
                >
                  <span>ربط وطباعة عبر كابل USB (المتصفح)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    saveQuickPrinterSettings('usb_otg', quickPrinterIp, quickPrinterPort);
                    downloadWindowsPrinterBridgeInstaller(
                      quickPrinterIp,
                      9100,
                      '80mm',
                      'usb'
                    );
                    setSharedFeedback(
                      'تم تحميل موصل كابل USB المباشر للويندوز — افتح الملف الذي نزل الآن ليطبع فوراً بدون نافذة.'
                    );
                  }}
                  className="h-10 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <span>تشغيل موصل كابل USB الصامت للويندوز</span>
                </button>
              </div>
            )}

            {/* Local Bridge Security Token Pairing */}
            <div className="pt-2.5 border-t border-[var(--md-sys-color-outline-variant)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 text-[var(--md-sys-color-on-surface)] font-semibold">
                <Lock className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>رمز أمان موصل الطباعة المحلي (Bridge Token):</span>
                {isBridgeAuthErrorDetected() && (
                  <span className="text-rose-700 dark:text-rose-400 font-bold">
                    — يلزم مطابقة الرمز من ملف hesba-bridge.token
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 w-full sm:w-auto">
                <input
                  type="text"
                  dir="ltr"
                  defaultValue={getOrCreateLocalBridgeToken()}
                  onBlur={(e) => {
                    const updated = setLocalBridgeToken(e.target.value);
                    if (updated) {
                      setSharedFeedback('تم تحديث رمز أمان موصل الطباعة المحلي بنجاح.');
                    }
                  }}
                  placeholder="64-hex bridge token"
                  className="flex-1 sm:w-52 h-8 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 font-mono text-[10px] text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const tok = getOrCreateLocalBridgeToken();
                    if (tok && typeof navigator !== 'undefined' && navigator.clipboard) {
                      navigator.clipboard.writeText(tok).catch(() => {});
                      setSharedFeedback('تم نسخ رمز أمان موصل الطباعة.');
                    }
                  }}
                  className="h-8 px-3 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-bold text-[10px] cursor-pointer whitespace-nowrap"
                >
                  نسخ الرمز
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Printable Area Container */}
        <div
          id="thermal-receipt-printable"
          className={`grid grid-cols-1 ${
            printMode === 'both_printers' ? 'md:grid-cols-2' : ''
          } gap-4 items-start justify-items-center max-h-[68vh] overflow-y-auto no-scrollbar py-1`}
        >
          {/* 1. CUSTOMER RECEIPT (برنتر 1: فاتورة العميل بالأسعار) */}
          {(printMode === 'both_printers' || printMode === 'customer_only') && (
            <div className={`${
              activePaperWidth === '58mm' ? 'w-[220px] p-2.5 text-[9.5px]' : 'w-[290px] p-4 text-[11px]'
            } rounded-lg bg-white text-black shadow-inner font-mono leading-tight select-none border-y-4 border-dashed border-stone-300 transition-all`}>
              <div className="bg-white text-black border-2 border-black text-center py-1 px-2 rounded text-[9px] font-bold mb-1.5 flex items-center justify-between">
                <span>برنتر (1): فاتورة العميل</span>
                <span className="font-mono text-[8px] bg-black text-white px-1 rounded">{activePaperWidth}</span>
              </div>

              {/* Credit Note (إشعار دائن رسمي) or Normal Copy Stamp */}
              {order.creditNoteNumber ? (
                <div className="mb-2 py-1.5 px-2 border-2 border-dashed border-red-600 bg-red-50 text-red-900 text-center font-bold text-[10px] rounded space-y-0.5">
                  <div className="text-red-700">إشعار دائن ضريبي معتمد (CREDIT NOTE)</div>
                  <div className="font-mono text-[9px]">رقم الإشعار: {order.creditNoteNumber}</div>
                  {order.originalInvoiceNumber && (
                    <div className="text-[8.5px] text-stone-600">مرتبط بالفاتورة رقم: {order.originalInvoiceNumber}</div>
                  )}
                  {order.refundReason && (
                    <div className="text-[8.5px] text-stone-700 font-bold">السبب: {order.refundReason}</div>
                  )}
                </div>
              ) : isDuplicateCopy ? (
                <div className="mb-2 py-1 px-2 border-2 border-black bg-stone-200 text-black text-center font-bold text-[10px] rounded uppercase">
                  نسخة مكررة (COPY) - طبعة رقم ({printCount})
                </div>
              ) : (
                <div className="mb-2 py-0.5 px-2 border border-stone-400 text-stone-700 text-center font-bold text-[9px] rounded flex items-center justify-between">
                  <span>نسخة أصلية معتمدة (طبعة رقم 1)</span>
                  {effectiveSettings.lockAfterPrint && (
                    <span className="text-[8px] text-amber-900 font-bold">مقفلة ضريبياً</span>
                  )}
                </div>
              )}

              {/* Header & Logo */}
              <div className="text-center space-y-1 pb-3 border-b border-dashed border-stone-400">
                {showLogo && logoUrl ? (
                  <div className="flex justify-center my-1">
                    <img
                      src={logoUrl}
                      alt={cafeName}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      style={{
                        width: `${logoWidth}px`,
                        filter: monochrome ? 'grayscale(100%) contrast(200%)' : 'none',
                      }}
                      className="max-h-24 object-contain mx-auto"
                    />
                  </div>
                ) : (
                  <div className="flex justify-center my-1.5 text-black">
                    <AppLogo size="md" theme="thermal" />
                  </div>
                )}

                <div className="text-base font-bold tracking-wider uppercase">
                  {cafeName}
                </div>
                <div className="text-[10px] font-bold text-stone-700">
                  {cafeSubName}
                </div>
                <div className="text-[9px] text-stone-600">{storeAddress || order.branch}</div>
                {storePhone && (
                  <div className="text-[9px] font-bold" dir="ltr">ت: {storePhone}</div>
                )}
                <div className="text-[9px] font-bold">رقم التسجيل الضريبي: {taxNumber}</div>
                <div className="text-[9px]">سجل تجاري: {commercialRecord}</div>
                {hijriDate && (
                  <div className="text-[9px] font-bold text-emerald-800 pt-0.5 border-t border-dashed border-stone-200 mt-1">
                    تقويم أم القرى: {hijriDate}
                  </div>
                )}
                {isZatca && (
                  <div className="text-[8px] font-bold text-stone-600">
                    هيئة الزكاة والضريبة والجمارك (ZATCA Simplified Tax Invoice)
                  </div>
                )}
                {isEta && (
                  <div className="text-[8px] font-bold text-stone-600">
                    منظومة الإيصال الإلكتروني — مصلحة الضرائب المصرية (ETA)
                  </div>
                )}
              </div>

              {/* Invoice Meta */}
              <div className="py-2 space-y-0.5 border-b border-dashed border-stone-400 text-[10px]">
                <div className="pb-1.5 text-center">
                  <span className="inline-block px-2.5 py-0.5 border border-black font-bold text-[11px] rounded uppercase">
                    {isProduce
                      ? order.orderType === 'delivery'
                        ? '[ طلب توصيل منازل - خضار وفاكهة طازجة ]'
                        : '[ فاتورة ميزان وكاشير - خضار وفاكهة ]'
                      : isSalon
                      ? '[ إيصال خدمات كوافير وبيوتي سنتر ]'
                      : isPerfumery
                      ? order.orderType === 'delivery'
                        ? '[ بوليصة شحن وتوصيل عطور وتركيبات ]'
                        : '[ فاتورة دار عطور وتركيبات فاخرة ]'
                      : isFashion
                      ? order.orderType === 'delivery'
                        ? '[ بوليصة شحن وتوصيل أونلاين ]'
                        : '[ فاتورة بيع مباشر بالفرع ]'
                      : isSupermarket
                      ? order.orderType === 'delivery'
                        ? '[ طلب توصيل منازل - سوبر ماركت ]'
                        : '[ فاتورة كاشير مباشر - سوبر ماركت ]'
                      : isElectrical
                      ? order.orderType === 'delivery'
                        ? '[ بوليصة توريد موقع مقاولات + شهادة ضمان ]'
                        : '[ فاتورة بيع وشهادة ضمان معتمدة ]'
                      : isBookstore
                      ? order.orderType === 'delivery'
                        ? '[ طلب توصيل مكتبة ومطبوعات ]'
                        : '[ فاتورة مكتبة ومركز تصوير وطباعة ]'
                      : isGym
                      ? '[ إيصال اشتراك وخدمات جيم ونادي صحي ]'
                      : isRoastery
                      ? order.orderType === 'delivery'
                        ? '[ طلب توصيل مخبوزات وفرن طازج ]'
                        : '[ فاتورة بيع مخبوزات وبيكري ]'
                      : isPatisserie
                      ? order.orderType === 'delivery'
                        ? '[ بوليصة توصيل حلواني وباتيسري وتورت ]'
                        : '[ فاتورة حلواني وباتيسري ومخبوزات طازجة ]'
                      : order.orderType === 'dine_in'
                      ? `[ صالة - طاولة ${order.tableNumber || '1'} (${order.guestCount || 2} أفراد) ]`
                      : order.orderType === 'delivery'
                      ? '[ أوردر دليفري وتوصيل منازل ]'
                      : '[ طلب سفري / تيك أواي ]'}
                  </span>
                </div>

                <div className="flex justify-between font-bold">
                  <span>رقم البون:</span>
                  <span>{order.orderNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span>تاريخ ووقت الطلب:</span>
                  <span dir="ltr">{order.timestamp}</span>
                </div>
                <div className="flex justify-between">
                  <span>الكاشير المسؤول:</span>
                  <span>{order.cashierName}</span>
                </div>

                {order.orderType === 'delivery' && order.deliveryDetails && (
                  <div className="p-1.5 bg-stone-100 border border-stone-300 rounded space-y-0.5 my-1 text-[9px]">
                    <div className="font-bold flex justify-between">
                      <span>هاتف العميل:</span>
                      <span dir="ltr" className="font-mono">{order.deliveryDetails.customerPhone}</span>
                    </div>
                    <div>
                      <span className="font-bold">العنوان: </span>
                      <span>{order.deliveryDetails.customerAddress}</span>
                    </div>
                    {order.deliveryDetails.driverName && (
                      <div className="flex justify-between text-stone-700">
                        <span>الكابتن / الطيار:</span>
                        <span className="font-bold">{order.deliveryDetails.driverName}</span>
                      </div>
                    )}
                  </div>
                )}

                {order.customerName && order.orderType !== 'delivery' && (
                  <div className="flex justify-between">
                    <span>اسم العميل:</span>
                    <span className="font-bold">{order.customerName}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>طريقة الدفع:</span>
                  <span className="font-bold">
                    {order.paymentMethod === 'card'
                      ? 'فيزا / بطاقة بنكية'
                      : order.paymentMethod === 'cash'
                      ? 'كاش نقدي'
                      : order.paymentMethod === 'mada'
                      ? 'مدى (MADA)'
                      : order.paymentMethod === 'apple_pay'
                      ? 'Apple Pay'
                      : order.paymentMethod === 'stc_pay'
                      ? 'STC Pay'
                      : order.paymentMethod === 'instapay'
                      ? 'انستاباي InstaPay'
                      : order.paymentMethod === 'vodafone_cash' || order.paymentMethod === 'mobile_wallet'
                      ? 'فودافون كاش ومحافظ'
                      : order.paymentMethod === 'fawry'
                      ? 'فوري (Fawry)'
                      : order.paymentMethod === 'aman'
                      ? 'أمان (Aman)'
                      : order.paymentMethod === 'tabby'
                      ? 'تابي (Tabby)'
                      : order.paymentMethod === 'tamara'
                      ? 'تمارا (Tamara)'
                      : order.paymentMethod === 'split'
                      ? 'دفع مختلط (كاش + فيزا)'
                      : order.paymentMethod === 'credit'
                      ? 'آجل / ذمم على الحساب'
                      : order.paymentMethod}
                  </span>
                </div>
              </div>

              {/* Items Table */}
              <div className="py-2 border-b border-dashed border-stone-400 space-y-1.5">
                <div className="flex justify-between font-bold text-[10px] pb-1 border-b border-stone-300">
                  <span>الصنف</span>
                  <span>العدد × السعر</span>
                  <span>الحساب</span>
                </div>

                {order.items.map((item, idx) => {
                  const unitPrice = getCartItemUnitPrice(item);
                  const displayTitle = getCartItemDisplayTitle(item);
                  return (
                    <div key={idx} className="space-y-0.5">
                      <div className="flex justify-between">
                        <span className="font-bold truncate max-w-[130px]">
                          {displayTitle}
                        </span>
                        <span>
                          {item.quantity} × {unitPrice}
                        </span>
                        <span className="font-bold font-mono tabular-nums" dir="ltr">
                          {multiplyMoney(unitPrice, item.quantity).toFixed(2)}
                        </span>
                      </div>
                      {item.selectedModifiers && item.selectedModifiers.length > 0 && (
                        <div className="text-[9px] font-bold text-stone-700 mr-2">
                          + {item.selectedModifiers.map((m) => m.optionName).join(' • ')}
                        </div>
                      )}
                      {(item.selectedSize || item.selectedColor) && (
                        <div className="text-[9px] font-bold text-black mr-2">
                          * {item.selectedSize ? `المقاس: ${item.selectedSize}` : ''}{' '}
                          {item.selectedColor ? `| اللون: ${item.selectedColor}` : ''}
                        </div>
                      )}
                      {item.selectedGrind && (
                        <div className="text-[9px] text-stone-600 mr-2">
                          * {item.selectedGrind}
                        </div>
                      )}
                      {item.notes && (
                        <div className="text-[9px] text-stone-600 mr-2">
                          * ملاحظة: {item.notes}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Financial Totals & Paid/Change Breakdown */}
              <div className="py-2 space-y-1 border-b border-dashed border-stone-400 text-[10px]">
                <div className="flex justify-between">
                  <span>{effectiveSettings.taxPricingMode === 'tax_inclusive' ? 'المجموع (شامل الضريبة):' : 'المجموع الأساسي:'}</span>
                  <span>{order.subtotal.toFixed(2)} {isZatca ? 'ر.س' : 'ج.م'}</span>
                </div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>الخصم المطبق:</span>
                    <span>-{order.discountAmount.toFixed(2)} {isZatca ? 'ر.س' : 'ج.م'}</span>
                  </div>
                )}
                {(order.serviceChargeAmount || 0) > 0 && (
                  <div className="flex justify-between text-stone-700 font-bold">
                    <span>خدمة الصالة ({effectiveSettings.serviceChargePercent || 12}%):</span>
                    <span>+{Number(order.serviceChargeAmount).toFixed(2)} {isZatca ? 'ر.س' : 'ج.م'}</span>
                  </div>
                )}
                {(order.taxExemptAmount || 0) > 0 && (
                  <div className="flex justify-between text-stone-500 font-bold">
                    <span>مبيعات معفاة من الضريبة (0%):</span>
                    <span>{Number(order.taxExemptAmount).toFixed(2)} {isZatca ? 'ر.س' : 'ج.م'}</span>
                  </div>
                )}
                <div className="flex justify-between text-stone-700">
                  <span>{effectiveSettings.taxPricingMode === 'tax_inclusive' ? `ضريبة ق.م مشمولة بالسعر (${effectiveSettings.taxRatePercent || (isZatca ? 15 : 14)}%):` : `ضريبة القيمة المضافة (${effectiveSettings.taxRatePercent || (isZatca ? 15 : 14)}%):`}</span>
                  <span>{order.taxAmount.toFixed(2)} {isZatca ? 'ر.س' : 'ج.م'}</span>
                </div>
                {order.orderType === 'delivery' && order.deliveryDetails && (
                  <div className="flex justify-between font-bold text-stone-800">
                    <span>خدمة توصيل دليفري:</span>
                    <span>+{order.deliveryDetails.deliveryFee.toFixed(2)} {isZatca ? 'ر.س' : 'ج.م'}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-xs pt-1 border-t border-stone-300">
                  <span>الإجمالي الصافي:</span>
                  <span>{order.total.toFixed(2)} {isZatca ? 'ر.س' : 'ج.م'}</span>
                </div>

                {/* Paid & Change Verification on Receipt */}
                {order.paymentMethod === 'split' ? (
                  <div className="pt-1 mt-1 border-t border-dotted border-stone-300 space-y-0.5 text-[9px]">
                    <div className="flex justify-between font-bold">
                      <span>المدفوع كاش:</span>
                      <span>{(order.splitCashAmount || 0).toFixed(2)} ج.م</span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>المدفوع فيزا:</span>
                      <span>{(order.splitCardAmount || 0).toFixed(2)} ج.م</span>
                    </div>
                  </div>
                ) : order.paymentMethod === 'credit' ? (
                  <div className="pt-1 mt-1 border-t border-dotted border-stone-300 space-y-0.5 text-[9px]">
                    <div className="flex justify-between font-bold">
                      <span>المدفوع نقداً الآن:</span>
                      <span>{(order.paidAmount || 0).toFixed(2)} ج.م</span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>المتبقي آجل على العميل:</span>
                      <span>{(order.creditDueAmount || 0).toFixed(2)} ج.م</span>
                    </div>
                  </div>
                ) : (
                  <div className="pt-1 mt-1 border-t border-dotted border-stone-300 space-y-0.5 text-[9px]">
                    <div className="flex justify-between font-bold">
                      <span>المبلغ المدفوع:</span>
                      <span>{(order.paidAmount ?? order.total).toFixed(2)} ج.م</span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>الباقي للعميل:</span>
                      <span>{(order.changeAmount ?? 0).toFixed(2)} ج.م</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Egyptian e-Invoice QR Code */}
              <div className="pt-3 pb-1 flex flex-col items-center justify-center text-center">
                {isFashion && (
                  <div className="w-full p-1.5 mb-2 border border-dashed border-black rounded bg-stone-50 text-[8.5px] font-bold text-black leading-relaxed">
                    • الاستبدال والاسترجاع خلال 14 يوماً بأصل الفاتورة وبحالة التيكيت الأصلي.
                  </div>
                )}
                <div className="p-1 bg-white border border-stone-300 rounded mb-1">
                  <svg width={activePaperWidth === '58mm' ? '72' : '90'} height={activePaperWidth === '58mm' ? '72' : '90'} viewBox="0 0 120 120" className="mx-auto">
                    <path d={qrPaths} fill="#000000" />
                  </svg>
                </div>
                <div className="text-[9px] font-bold text-stone-800">
                  فاتورة إلكترونية ضريبية مبسطة
                </div>
                <div className="text-[8px] text-stone-600 mt-1 font-bold">
                  {footerNote}
                </div>
              </div>
            </div>
          )}

          {/* 2. KITCHEN / BAR PREP TICKET (برنتر 2: بون المطبخ والبار - بدون أسعار) */}
          {isDualPrinterActive && (
            <div className={`${
              activePaperWidth === '58mm' ? 'w-[220px] p-2.5 text-[9.5px]' : 'w-[290px] p-4 text-[11px]'
            } rounded-lg bg-white text-black shadow-inner font-mono leading-tight select-none border-y-4 border-dashed border-stone-400 transition-all`}>
              <div className="bg-white text-black border-2 border-black text-center py-1.5 px-2 rounded text-[10px] font-bold mb-2 tracking-wide flex items-center justify-between">
                <span>برنتر (2): بون تحضير البار والمطبخ</span>
                <span className="font-mono text-[8px] bg-black text-white px-1 rounded">{activePaperWidth}</span>
              </div>

              {isDuplicateCopy && (
                <div className="mb-2 py-1 px-2 border-2 border-black bg-stone-200 text-black text-center font-bold text-[10px] rounded">
                  نسخة مكررة للبار #{printCount}
                </div>
              )}

              {/* Giant Order Number for Barista */}
              <div className="text-center border-2 border-black rounded-lg py-2 px-3 mb-2.5 bg-stone-100">
                <div className="text-[10px] font-bold text-stone-600">رقم أوردر التحضير</div>
                <div className="text-2xl font-bold tracking-wider">{shortOrderNum}</div>
                <div className="mt-1 inline-block px-2 py-0.5 bg-black text-white text-[11px] font-bold rounded">
                  {order.orderType === 'dine_in'
                    ? `صالة - طاولة (${order.tableNumber || 'T1'})`
                    : order.orderType === 'delivery'
                    ? 'أوردر دليفري (تغليف محكم)'
                    : 'طلب سفري (Takeaway)'}
                </div>
              </div>

              {/* Order Meta for Barista */}
              <div className="py-1.5 space-y-0.5 border-b-2 border-dashed border-black text-[10px]">
                <div className="flex justify-between font-bold">
                  <span>وقت ضرب الأوردر:</span>
                  <span dir="ltr">{order.timestamp}</span>
                </div>
                <div className="flex justify-between">
                  <span>الكاشير:</span>
                  <span className="font-bold">{order.cashierName}</span>
                </div>
                {order.customerName && (
                  <div className="flex justify-between">
                    <span>اسم العميل:</span>
                    <span className="font-bold">{order.customerName}</span>
                  </div>
                )}
                {order.orderType === 'delivery' && order.deliveryDetails?.driverName && (
                  <div className="flex justify-between">
                    <span>يُسلّم للكابتن:</span>
                    <span className="font-bold">{order.deliveryDetails.driverName}</span>
                  </div>
                )}
              </div>

              {/* Large Font Prep Items List (NO PRICES) */}
              <div className="py-2.5 border-b-2 border-dashed border-black space-y-2.5">
                <div className="flex justify-between font-bold text-[11px] pb-1 border-b border-black">
                  <span>الكمية × الصنف المطلوب تحضيره</span>
                  <span>النوع</span>
                </div>

                {order.items.map((item, idx) => (
                  <div key={idx} className="pb-2 border-b border-dotted border-stone-300 last:border-none last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-1.5">
                        <span className="inline-flex items-center justify-center px-1.5 py-0.5 bg-black text-white font-bold text-xs rounded">
                          {item.quantity}×
                        </span>
                        <span className="font-bold text-xs leading-snug">
                          {getCartItemDisplayTitle(item)}
                        </span>
                      </div>
                      <span className="text-[9px] font-bold bg-stone-200 px-1.5 py-0.5 rounded shrink-0">
                        {item.product.unit}
                      </span>
                    </div>

                    {item.selectedModifiers && item.selectedModifiers.length > 0 && (
                      <div className="mt-1 mr-6 p-1 bg-stone-100 border-r-2 border-black text-[10px] font-bold">
                        إضافات: {item.selectedModifiers.map((m) => m.optionName).join(' • ')}
                      </div>
                    )}
                    {item.selectedGrind && (
                      <div className="mt-1 mr-6 p-1 bg-stone-100 border-r-2 border-black text-[10px] font-bold">
                        التحضير: {item.selectedGrind}
                      </div>
                    )}
                    {item.notes && (
                      <div className="mt-1 mr-6 p-1 bg-amber-100 border border-black text-[10px] font-bold">
                        ملاحظة: {item.notes}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Total Items Count & Checkboxes for Barista */}
              <div className="pt-2.5 space-y-2 text-[10px]">
                <div className="flex justify-between font-bold text-xs">
                  <span>إجمالي عدد القطع / الأكواب:</span>
                  <span className="px-2 py-0.5 bg-black text-white rounded font-mono tabular-nums">
                    {roundQuantity(order.items.reduce((sum, i) => sum + i.quantity, 0))} قطع
                  </span>
                </div>

                <div className="p-2 border border-black rounded text-center font-bold text-[10px]">
                  [ &nbsp; ] تم التحضير والمراجعة والتسليم بالكامل
                </div>
              </div>
            </div>
          )}
        </div>

        {(sharedFeedback || pendingKitchenHtml) && (
          <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{sharedFeedback || 'بون المطبخ جاهز للطباعة المنفصلة'}</span>
            </div>
            {pendingKitchenHtml && (
              <button
                type="button"
                onClick={() => {
                  printHtmlDocumentViaIframe(pendingKitchenHtml, { paperWidth: activePaperWidth });
                  setPendingKitchenHtml(null);
                }}
                className="h-8 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all"
              >
                طباعة بون المطبخ الآن
              </button>
            )}
          </div>
        )}

        {/* Direct WhatsApp Digital Receipt Bar */}
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/30 p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="flex-1 h-10 flex items-center gap-2 bg-[var(--md-sys-color-surface-container-lowest)] rounded-2xl border border-emerald-300 dark:border-emerald-700 px-3">
            <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-200 whitespace-nowrap shrink-0">
              موبايل العميل (واتساب):
            </span>
            <input
              type="tel"
              dir="ltr"
              aria-label="رقم موبايل العميل لإرسال الفاتورة عبر واتساب"
              value={whatsappPhone}
              onChange={(e) => setWhatsappPhone(e.target.value)}
              placeholder="01012345678"
              className="w-full text-xs font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60 focus:outline-none text-left bg-transparent border-0"
            />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={whatsappDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 sm:flex-initial h-10 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>إرسال واتساب مباشر</span>
            </a>
            <button
              type="button"
              onClick={handleShareOrWhatsappReceipt}
              className="h-10 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="نسخ نص الفاتورة أو مشاركة عبر الهاتف"
            >
              نسخ النص
            </button>
          </div>
        </div>

        {/* Action Buttons (Touch-friendly Android Actions) */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
          {onEditPrintedOrder && (
            <button
              type="button"
              onClick={() => onEditPrintedOrder(order)}
              className="h-10 flex items-center justify-center gap-1.5 px-4 rounded-full bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="فتح الفاتورة للتعديل أو الإلغاء (يتطلب باسورد المدير)"
            >
              <Lock className="h-3.5 w-3.5 text-rose-700 dark:text-rose-400" />
              <RotateCcw className="h-3.5 w-3.5" />
              <span>تعديل / مرتجع</span>
            </button>
          )}

          <div className="flex flex-wrap items-center gap-1.5 flex-1 justify-end">
            {isZatca && (
              <button
                type="button"
                onClick={handleExportZatcaXml}
                className="h-10 flex items-center justify-center gap-1.5 px-3.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="تصدير الفاتورة بصيغة XML UBL 2.1 المعتمدة لهيئة الزكاة والضريبة والجمارك"
              >
                <Download className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>تحميل XML (زاتكا)</span>
              </button>
            )}

            {isEta && (
              <button
                type="button"
                onClick={handleExportEtaJson}
                className="h-10 flex items-center justify-center gap-1.5 px-3.5 rounded-full bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="تصدير وثيقة الإيصال الإلكتروني بصيغة JSON المعتمدة لمصلحة الضرائب المصرية"
              >
                <FileCode className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                <span>تحميل JSON (الضرائب ETA)</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleShareOrWhatsappReceipt}
              className="h-10 flex items-center justify-center gap-1.5 px-3.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="مشاركة الفاتورة عبر أندرويد أو واتساب العميل"
            >
              <Share2 className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>مشاركة / واتساب</span>
            </button>

            <button
              type="button"
              onClick={handleAndroidRawBtPrint}
              className="h-10 flex items-center justify-center gap-1.5 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="طباعة بلوتوث مباشرة على الأندرويد عبر RawBT"
            >
              <Bluetooth className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
              <span>بلوتوث أندرويد</span>
            </button>

            {isDualPrinterActive && (
              <>
                <button
                  type="button"
                  onClick={() => handlePrint('customer')}
                  className="h-10 flex items-center justify-center gap-1 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="طباعة فاتورة العميل فقط لتقطع قبل بون المطبخ"
                >
                  <Printer className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>عميل فقط</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePrint('kitchen')}
                  className="h-10 flex items-center justify-center gap-1 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="طباعة بون تحضير المطبخ منفصل"
                >
                  <Printer className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>مطبخ فقط</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => handlePrint('both')}
              className="flex-1 sm:flex-initial h-10 flex items-center justify-center gap-1.5 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>
                {isDualPrinterActive
                  ? 'طباعة البونين'
                  : 'طباعة البون'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
