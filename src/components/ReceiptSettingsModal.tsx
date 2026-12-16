import React, { useState, useRef } from 'react';
import { 
  Receipt, 
  Upload, 
  Trash2, 
  Save, 
  Check, 
  Printer, 
  FileImage,
  RefreshCw,
  Building2,
  QrCode,
  Percent,
  Calendar,
  Lock,
  Globe,
  FileText,
  Smartphone
} from 'lucide-react';
import { ReceiptSettings } from '../types';
import { formatHijriDate } from '../utils/taxAndEInvoicingEngine';
import { sanitizeImageUrl } from '../utils/urlSecurity';
import { ModalShell } from './ui/SaasPrimitives';

interface ReceiptSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ReceiptSettings;
  onSaveSettings: (newSettings: ReceiptSettings) => void;
}

export const ReceiptSettingsModal: React.FC<ReceiptSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
}) => {
  const [activeTab, setActiveTab] = useState<'branding' | 'tax_einvoice' | 'rules'>('branding');
  const [localSettings, setLocalSettings] = useState<ReceiptSettings>(() => ({
    ...settings,
    taxPricingMode: settings.taxPricingMode || 'tax_exclusive',
    taxRatePercent: settings.taxRatePercent !== undefined ? settings.taxRatePercent : 14,
    serviceChargePercent: settings.serviceChargePercent !== undefined ? settings.serviceChargePercent : 12,
    enableServiceCharge: settings.enableServiceCharge || false,
    eInvoiceSystem: settings.eInvoiceSystem || 'eta_egypt',
    lockAfterPrint: settings.lockAfterPrint !== undefined ? settings.lockAfterPrint : true,
    showHijriDate: settings.showHijriDate || false,
    etaBranchCode: settings.etaBranchCode || '0',
    etaPosDeviceSerialNumber: settings.etaPosDeviceSerialNumber || 'POS-EGY-001',
    zatcaSellerName: settings.zatcaSellerName || settings.cafeName,
    zatcaVatNumber: settings.zatcaVatNumber || settings.taxNumber,
    paperWidth: settings.paperWidth || (typeof window !== 'undefined' && (localStorage.getItem('hisba_printer_paper_width') as any)) || '80mm',
    ownerWhatsappPhone:
      settings.ownerWhatsappPhone ||
      (typeof window !== 'undefined' &&
        (localStorage.getItem('hisba_owner_whatsapp_phone') ||
          localStorage.getItem('hisba_owner_whatsapp'))) ||
      '01012345678',
  }));
  const [previewError, setPreviewError] = useState<boolean>(false);
  const [uploadErrorMsg, setUploadErrorMsg] = useState<string>('');
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (isOpen) {
      setLocalSettings({
        ...settings,
        taxPricingMode: settings.taxPricingMode || 'tax_exclusive',
        taxRatePercent: settings.taxRatePercent !== undefined ? settings.taxRatePercent : 14,
        serviceChargePercent: settings.serviceChargePercent !== undefined ? settings.serviceChargePercent : 12,
        enableServiceCharge: settings.enableServiceCharge || false,
        eInvoiceSystem: settings.eInvoiceSystem || 'eta_egypt',
        lockAfterPrint: settings.lockAfterPrint !== undefined ? settings.lockAfterPrint : true,
        showHijriDate: settings.showHijriDate || false,
        etaBranchCode: settings.etaBranchCode || '0',
        etaPosDeviceSerialNumber: settings.etaPosDeviceSerialNumber || 'POS-EGY-001',
        zatcaSellerName: settings.zatcaSellerName || settings.cafeName,
        zatcaVatNumber: settings.zatcaVatNumber || settings.taxNumber,
        paperWidth: settings.paperWidth || (localStorage.getItem('hisba_printer_paper_width') as any) || '80mm',
        ownerWhatsappPhone:
          settings.ownerWhatsappPhone ||
          localStorage.getItem('hisba_owner_whatsapp_phone') ||
          localStorage.getItem('hisba_owner_whatsapp') ||
          '01012345678',
      });
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = new Set([
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
      'image/gif',
    ]);
    if (!allowedTypes.has(file.type.toLowerCase())) {
      setUploadErrorMsg('صيغة غير مسموحة: يُسمح فقط بصور PNG أو JPG أو WebP أو GIF');
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setUploadErrorMsg('حجم الصورة كبير جداً، يفضل اختيار صورة أقل من 3 ميجابايت للطباعة السريعة');
      return;
    }
    setUploadErrorMsg('');

    const reader = new FileReader();
    reader.onload = (event) => {
      const safeLogo = sanitizeImageUrl(event.target?.result);
      if (!safeLogo) {
        setUploadErrorMsg('تعذر اعتماد ملف الصورة — الصيغة أو الرابط غير صالح');
        return;
      }
      setLocalSettings((prev) => ({
        ...prev,
        logoUrl: safeLogo,
        showLogo: true,
      }));
      setPreviewError(false);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setLocalSettings((prev) => ({
      ...prev,
      logoUrl: undefined,
      showLogo: false,
    }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleUsePresetLogo = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 100;
    canvas.height = 100;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 100, 100);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(50, 50, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(30, 42);
      ctx.lineTo(50, 24);
      ctx.lineTo(70, 42);
      ctx.lineTo(65, 72);
      ctx.lineTo(35, 72);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#000000';
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('POS', 50, 59);
      const safePng = sanitizeImageUrl(canvas.toDataURL('image/png'));
      setLocalSettings((prev) => ({
        ...prev,
        logoUrl: safePng || undefined,
        showLogo: Boolean(safePng),
      }));
      setPreviewError(false);
    }
  };

  const handleSave = () => {
    const cleanLogo = sanitizeImageUrl(localSettings.logoUrl);
    const sanitizedSettings: ReceiptSettings = {
      ...localSettings,
      logoUrl: cleanLogo || undefined,
    };
    try {
      if (sanitizedSettings.paperWidth) {
        localStorage.setItem('hisba_printer_paper_width', sanitizedSettings.paperWidth);
      }
      const normalizedOwnerPhone = sanitizedSettings.ownerWhatsappPhone?.trim();
      if (normalizedOwnerPhone) {
        localStorage.setItem('hisba_owner_whatsapp_phone', normalizedOwnerPhone);
        localStorage.setItem('hisba_owner_whatsapp', normalizedOwnerPhone);
      }
    } catch {}
    onSaveSettings(sanitizedSettings);
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
      onClose();
    }, 600);
  };

  const sampleSubtotal = 380;
  const sampleTaxRate = localSettings.taxRatePercent ?? 14;
  const sampleServiceRate = localSettings.enableServiceCharge ? (localSettings.serviceChargePercent ?? 12) : 0;
  const sampleServiceAmount = sampleSubtotal * (sampleServiceRate / 100);
  const sampleTaxAmount = localSettings.taxPricingMode === 'tax_inclusive'
    ? (sampleSubtotal - sampleSubtotal / (1 + sampleTaxRate / 100))
    : ((sampleSubtotal + sampleServiceAmount) * (sampleTaxRate / 100));
  const sampleTotal = localSettings.taxPricingMode === 'tax_inclusive'
    ? (sampleSubtotal + sampleServiceAmount)
    : (sampleSubtotal + sampleServiceAmount + sampleTaxAmount);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="إعدادات الفاتورة والضرائب والفوترة الإلكترونية"
      subtitle={`${
        localSettings.eInvoiceSystem === 'zatca_sa'
          ? 'ZATCA السعودية'
          : localSettings.eInvoiceSystem === 'eta_egypt'
          ? 'ETA مصر'
          : 'معياري'
      } · تخصيص اللوجو، نسب الضرائب، قفل الفاتورة، والتاريخ الهجري`}
      icon={<Receipt className="h-5 w-5" />}
      maxWidthClass="max-w-4xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-full text-xs font-bold text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            إلغاء
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="h-10 flex items-center gap-1.5 px-5 rounded-full text-xs font-bold bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            {saveSuccess ? <Check className="h-4 w-4 shrink-0" /> : <Save className="h-4 w-4 shrink-0" />}
            <span>{saveSuccess ? 'تم حفظ واعتماد الإعدادات بنجاح' : 'حفظ واعتماد إعدادات الفاتورة والضرائب'}</span>
          </button>
        </>
      }
    >
      <div className="space-y-4 text-[var(--md-sys-color-on-surface)]">
        {/* MD3 Segmented Tab Navigation */}
        <div className="md3-segmented flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('branding')}
            className={`flex items-center gap-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'branding' ? 'is-active' : ''
            }`}
          >
            <FileImage className="h-4 w-4 shrink-0" />
            <span>بيانات المنشأة والشعار</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tax_einvoice')}
            className={`flex items-center gap-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'tax_einvoice' ? 'is-active' : ''
            }`}
          >
            <Percent className="h-4 w-4 shrink-0" />
            <span>الضرائب والفاتورة الإلكترونية</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('rules')}
            className={`flex items-center gap-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'rules' ? 'is-active' : ''
            }`}
          >
            <Lock className="h-4 w-4 shrink-0" />
            <span>قفل التعديل والتاريخ الهجري</span>
          </button>
        </div>

        {/* Content Grid: Settings on Right, Live Thermal Preview on Left */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* Controls Column (7 cols) */}
          <div className="md:col-span-7 space-y-4 text-xs">
            {activeTab === 'branding' && (
              <div className="space-y-3.5">
                {/* Logo Upload Box */}
                <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                      <Upload className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                      <span>شعار الفرع / المنشأة</span>
                    </span>
                    {localSettings.logoUrl && (
                      <button
                        type="button"
                        onClick={handleRemoveLogo}
                        className="text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 flex items-center gap-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5 shrink-0" />
                        <span>حذف اللوجو</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="file"
                      ref={fileInputRef}
                      aria-label="رفع شعار المنشأة"
                      onChange={handleFileUpload}
                      accept="image/png, image/jpeg, image/jpg, image/svg+xml, image/webp"
                      className="hidden"
                    />

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 py-2.5 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] border border-[var(--md-sys-color-primary)] font-semibold flex items-center justify-center gap-2 transition-opacity whitespace-nowrap cursor-pointer"
                    >
                      <Upload className="h-4 w-4 shrink-0" />
                      <span>{localSettings.logoUrl ? 'تغيير صورة اللوجو' : 'ارفع شعار المنشأة من جهازك'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleUsePresetLogo}
                      className="py-2.5 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold flex items-center justify-center gap-1.5 transition-colors text-xs whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                      <span>شعار افتراضي</span>
                    </button>
                  </div>

                  {localSettings.logoUrl && (
                    <div className="pt-2 border-t border-[var(--md-sys-color-outline-variant)] grid grid-cols-2 gap-3 items-center">
                      <div className="flex items-center gap-2">
                        <span className="text-[var(--md-sys-color-on-surface-variant)] text-[11px]">الحجم:</span>
                        <input
                          type="range"
                          min="50"
                          max="130"
                          step="5"
                          value={localSettings.logoWidth}
                          onChange={(e) =>
                            setLocalSettings((prev) => ({
                              ...prev,
                              logoWidth: Number(e.target.value),
                            }))
                          }
                          className="w-20 accent-emerald-600"
                        />
                        <span className="font-mono text-[10px] text-[var(--md-sys-color-on-surface-variant)]">{localSettings.logoWidth}px</span>
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <span className="text-[var(--md-sys-color-on-surface-variant)] text-[11px]">فلتر تباين عالي:</span>
                        <input
                          type="checkbox"
                          checked={localSettings.monochromeFilter}
                          onChange={(e) =>
                            setLocalSettings((prev) => ({
                              ...prev,
                              monochromeFilter: e.target.checked,
                            }))
                          }
                          className="accent-emerald-600 rounded"
                        />
                      </div>
                    </div>
                  )}

                  {uploadErrorMsg && (
                    <div className="p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-[11px]">
                      {uploadErrorMsg}
                    </div>
                  )}
                </div>

                {/* Basic Store Fields */}
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] text-[11px] font-semibold mb-1">اسم المنشأة / البراند التجاري:</label>
                    <input
                      type="text"
                      value={localSettings.cafeName}
                      onChange={(e) => setLocalSettings((prev) => ({ ...prev, cafeName: e.target.value }))}
                      className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] text-xs focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>

                  <div>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] text-[11px] font-semibold mb-1">الوصف الفرعي (الإنجليزية أو النشاط):</label>
                    <input
                      type="text"
                      value={localSettings.cafeSubName}
                      onChange={(e) => setLocalSettings((prev) => ({ ...prev, cafeSubName: e.target.value }))}
                      className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] text-xs focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[var(--md-sys-color-on-surface-variant)] text-[11px] font-semibold mb-1">العنوان بالتفصيل:</label>
                      <input
                        type="text"
                        value={localSettings.storeAddress || ''}
                        onChange={(e) => setLocalSettings((prev) => ({ ...prev, storeAddress: e.target.value }))}
                        className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] text-xs focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[var(--md-sys-color-on-surface-variant)] text-[11px] font-semibold mb-1">هواتف الاتصال والدليفري:</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={localSettings.storePhone || ''}
                        onChange={(e) => setLocalSettings((prev) => ({ ...prev, storePhone: e.target.value }))}
                        className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] text-xs font-mono focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[var(--md-sys-color-on-surface-variant)] text-[11px] font-semibold mb-1">الرقم الضريبي:</label>
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        value={localSettings.taxNumber}
                        onChange={(e) =>
                          setLocalSettings((prev) => ({
                            ...prev,
                            taxNumber: e.target.value.replace(/[^0-9]/g, '').slice(0, 20),
                          }))
                        }
                        className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] text-xs font-mono focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                      />
                      {/* Audit C-09: an e-invoice QR must never carry an invented VAT number, so the
                          missing registration is surfaced where it is entered instead of at print time. */}
                      {!String(localSettings.taxNumber || '').trim() && (
                        <p className="mt-1 text-[10px] font-bold text-amber-600 leading-4">
                          بدون رقم ضريبي: رمز الفاتورة الإلكترونية سيكون بدون حقل الرقم الضريبي (غير
                          مسجّل بالضريبة).
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[var(--md-sys-color-on-surface-variant)] text-[11px] font-semibold mb-1">السجل التجاري:</label>
                      <input
                        type="text"
                        value={localSettings.commercialRecord}
                        onChange={(e) => setLocalSettings((prev) => ({ ...prev, commercialRecord: e.target.value }))}
                        className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] text-xs font-mono focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] text-[11px] font-semibold mb-1">عبارة التذييل (Footer Note):</label>
                    <input
                      type="text"
                      value={localSettings.footerNote}
                      onChange={(e) => setLocalSettings((prev) => ({ ...prev, footerNote: e.target.value }))}
                      className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] text-xs focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'tax_einvoice' && (
              <div className="space-y-4">
                {/* E-Invoicing System Selector */}
                <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-2">
                  <label className="block text-[var(--md-sys-color-on-surface)] font-bold text-xs">منظومة الفاتورة الإلكترونية المعتمدة:</label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setLocalSettings((p) => ({ ...p, eInvoiceSystem: 'eta_egypt', taxRatePercent: 14 }))}
                      className={`p-2.5 rounded-2xl border text-center transition-colors flex flex-col items-center gap-1 cursor-pointer ${
                        localSettings.eInvoiceSystem === 'eta_egypt'
                          ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-semibold'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                      }`}
                    >
                      <Building2 className="h-4 w-4 shrink-0" />
                      <span className="text-[11px]">مصر (الإيصال الإلكتروني)</span>
                      <span className={`text-[10px] ${localSettings.eInvoiceSystem === 'eta_egypt' ? 'opacity-85' : 'text-[var(--md-sys-color-on-surface-variant)]'}`}>
                        مصلحة الضرائب المصرية
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setLocalSettings((p) => ({ ...p, eInvoiceSystem: 'zatca_sa', taxRatePercent: 15 }))}
                      className={`p-2.5 rounded-2xl border text-center transition-colors flex flex-col items-center gap-1 cursor-pointer ${
                        localSettings.eInvoiceSystem === 'zatca_sa'
                          ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-semibold'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                      }`}
                    >
                      <QrCode className="h-4 w-4 shrink-0" />
                      <span className="text-[11px]">السعودية (الفاتورة الضريبية)</span>
                      <span className={`text-[10px] ${localSettings.eInvoiceSystem === 'zatca_sa' ? 'opacity-85' : 'text-[var(--md-sys-color-on-surface-variant)]'}`}>
                        هيئة الزكاة والضريبة
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setLocalSettings((p) => ({ ...p, eInvoiceSystem: 'standard' }))}
                      className={`p-2.5 rounded-2xl border text-center transition-colors flex flex-col items-center gap-1 cursor-pointer ${
                        localSettings.eInvoiceSystem === 'standard'
                          ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-semibold'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                      }`}
                    >
                      <Globe className="h-4 w-4 shrink-0" />
                      <span className="text-[11px]">نظام قياسي عام</span>
                      <span className={`text-[10px] ${localSettings.eInvoiceSystem === 'standard' ? 'opacity-85' : 'text-[var(--md-sys-color-on-surface-variant)]'}`}>
                        بون ضريبي داخلي
                      </span>
                    </button>
                  </div>
                </div>

                {/* Tax Pricing Mode & Rates */}
                <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-3">
                  <div className="font-bold text-[var(--md-sys-color-on-surface)] text-xs flex items-center justify-between gap-2">
                    <span>طريقة احتساب الضريبة (Tax Mode)</span>
                    <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                      {localSettings.taxPricingMode === 'tax_inclusive' ? 'السعر شامل الضريبة' : 'السعر غير شامل الضريبة'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className={`p-3 rounded-2xl border flex items-center gap-2 cursor-pointer transition-colors ${
                      localSettings.taxPricingMode === 'tax_inclusive'
                        ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold'
                        : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                    }`}>
                      <input
                        type="radio"
                        name="taxPricingMode"
                        checked={localSettings.taxPricingMode === 'tax_inclusive'}
                        onChange={() => setLocalSettings((p) => ({ ...p, taxPricingMode: 'tax_inclusive' }))}
                        className="accent-emerald-500"
                      />
                      <div>
                        <div className="text-[11px]">السعر شامل الضريبة (Tax Inclusive)</div>
                        <div className={`text-[10px] ${localSettings.taxPricingMode === 'tax_inclusive' ? 'opacity-85' : 'text-[var(--md-sys-color-on-surface-variant)]'}`}>الضريبة مستخرجة من أصل السعر</div>
                      </div>
                    </label>

                    <label className={`p-3 rounded-2xl border flex items-center gap-2 cursor-pointer transition-colors ${
                      localSettings.taxPricingMode === 'tax_exclusive'
                        ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold'
                        : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                    }`}>
                      <input
                        type="radio"
                        name="taxPricingMode"
                        checked={localSettings.taxPricingMode === 'tax_exclusive'}
                        onChange={() => setLocalSettings((p) => ({ ...p, taxPricingMode: 'tax_exclusive' }))}
                        className="accent-emerald-500"
                      />
                      <div>
                        <div className="text-[11px]">السعر غير شامل (Tax Exclusive)</div>
                        <div className={`text-[10px] ${localSettings.taxPricingMode === 'tax_exclusive' ? 'opacity-85' : 'text-[var(--md-sys-color-on-surface-variant)]'}`}>تضاف الضريبة فوق سعر الأصناف</div>
                      </div>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--md-sys-color-outline-variant)]">
                    <div>
                      <label className="block text-[var(--md-sys-color-on-surface-variant)] text-[11px] font-bold mb-1">نسبة ضريبة القيمة المضافة (VAT %):</label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          value={localSettings.taxRatePercent ?? 14}
                          onChange={(e) => setLocalSettings((p) => ({ ...p, taxRatePercent: Number(e.target.value) }))}
                          className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] text-xs font-mono tabular-nums focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                        <span className="absolute left-3 top-2.5 text-[var(--md-sys-color-on-surface-variant)]">%</span>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[var(--md-sys-color-on-surface-variant)] text-[11px] font-bold">ضريبة الخدمة الإضافية:</label>
                        <input
                          type="checkbox"
                          checked={localSettings.enableServiceCharge}
                          onChange={(e) => setLocalSettings((p) => ({ ...p, enableServiceCharge: e.target.checked }))}
                          className="accent-emerald-600 rounded"
                        />
                      </div>
                      <div className="relative">
                        <input
                          type="number"
                          disabled={!localSettings.enableServiceCharge}
                          step="0.5"
                          min="0"
                          max="50"
                          value={localSettings.serviceChargePercent ?? 12}
                          onChange={(e) => setLocalSettings((p) => ({ ...p, serviceChargePercent: Number(e.target.value) }))}
                          className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] text-xs font-mono tabular-nums disabled:bg-[var(--md-sys-color-surface-container)] disabled:text-[var(--md-sys-color-on-surface-variant)]/60 focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                        <span className="absolute left-3 top-2.5 text-[var(--md-sys-color-on-surface-variant)]">%</span>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs">
                    <label className="flex items-center justify-between gap-2 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 cursor-pointer">
                      <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                        خضوع رسوم الخدمة للضريبة (VAT)
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(localSettings.serviceChargeTaxable)}
                        onChange={(e) =>
                          setLocalSettings((p) => ({ ...p, serviceChargeTaxable: e.target.checked }))
                        }
                        className="accent-emerald-600 rounded"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 cursor-pointer">
                      <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                        خضوع رسوم التوصيل للضريبة (VAT)
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(localSettings.deliveryTaxable)}
                        onChange={(e) =>
                          setLocalSettings((p) => ({ ...p, deliveryTaxable: e.target.checked }))
                        }
                        className="accent-emerald-600 rounded"
                      />
                    </label>
                  </div>
                </div>

                {/* Country-Specific Integration Credentials */}
                {localSettings.eInvoiceSystem === 'zatca_sa' && (
                  <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 space-y-2">
                    <div className="font-bold text-emerald-950 dark:text-emerald-200 text-xs flex items-center gap-1.5">
                      <QrCode className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <span>بيانات هيئة الزكاة والضريبة والجمارك (الفاتورة الإلكترونية)</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <label className="block text-emerald-900 dark:text-emerald-300 text-[10px] font-semibold mb-1">اسم المورد المسجل ضريبياً:</label>
                        <input
                          type="text"
                          value={localSettings.zatcaSellerName || localSettings.cafeName}
                          onChange={(e) => setLocalSettings((p) => ({ ...p, zatcaSellerName: e.target.value }))}
                          className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-emerald-300 dark:border-emerald-800/60 px-3 py-1.5 text-xs text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </div>
                      <div>
                        <label className="block text-emerald-900 dark:text-emerald-300 text-[10px] font-semibold mb-1">الرقم الضريبي (15 رقم يبدأ وينتهي بـ 3):</label>
                        <input
                          type="text"
                          dir="ltr"
                          value={localSettings.zatcaVatNumber || localSettings.taxNumber}
                          onChange={(e) => setLocalSettings((p) => ({ ...p, zatcaVatNumber: e.target.value }))}
                          className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-emerald-300 dark:border-emerald-800/60 px-3 py-1.5 text-xs font-mono text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                      يتم توليد رمز الاستجابة السريعة (QR) المعتمد والتوقيع الضريبي تلقائياً وفق اشتراطات هيئة الزكاة والضريبة والجمارك.
                    </p>
                  </div>
                )}

                {localSettings.eInvoiceSystem === 'eta_egypt' && (
                  <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-2">
                    <div className="font-bold text-[var(--md-sys-color-on-surface)] text-xs flex items-center gap-1.5">
                      <Building2 className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                      <span>بيانات منظومة الإيصال الإلكتروني المصري</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <label className="block text-[var(--md-sys-color-on-surface-variant)] text-[11px] font-semibold mb-1">كود الفرع في منظومة الضرائب:</label>
                        <input
                          type="text"
                          value={localSettings.etaBranchCode || '0'}
                          onChange={(e) => setLocalSettings((p) => ({ ...p, etaBranchCode: e.target.value }))}
                          className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-1.5 text-xs font-mono tabular-nums text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[var(--md-sys-color-on-surface-variant)] text-[11px] font-semibold mb-1">الرقم التسلسلي لجهاز نقطة البيع:</label>
                        <input
                          type="text"
                          dir="ltr"
                          value={localSettings.etaPosDeviceSerialNumber || 'POS-EGY-001'}
                          onChange={(e) => setLocalSettings((p) => ({ ...p, etaPosDeviceSerialNumber: e.target.value }))}
                          className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-1.5 text-xs font-mono tabular-nums text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      يتم توليد معرّف فريد لكل فاتورة وملف الإيصال المعتمد لمصلحة الضرائب المصرية تلقائياً.
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'rules' && (
              <div className="space-y-4">
                {/* Receipt Locking Feature */}
                <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Lock className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                      <label htmlFor="receipt-lock-after-print" className="font-bold text-[var(--md-sys-color-on-surface)] text-xs cursor-pointer">
                        قفل الفاتورة نهائياً بعد الطباعة
                      </label>
                    </div>
                    <input
                      id="receipt-lock-after-print"
                      type="checkbox"
                      checked={localSettings.lockAfterPrint}
                      onChange={(e) => setLocalSettings((p) => ({ ...p, lockAfterPrint: e.target.checked }))}
                      className="accent-emerald-600 rounded h-4 w-4"
                    />
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    يمنع تعديل أي صنف أو سعر أو حذف الفاتورة بعد طباعتها للزبون. في حال حدوث خطأ، يلزم إصدار إشعار دائن رسمي (Credit Note) يحمل رقماً ضريبياً مستقلاً مرتبطاً برقم الفاتورة الأصلية.
                  </p>
                </div>

                {/* Hijri Calendar Display */}
                <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <label htmlFor="receipt-show-hijri" className="font-bold text-[var(--md-sys-color-on-surface)] text-xs cursor-pointer">
                        عرض التاريخ الهجري بجانب الميلادي
                      </label>
                    </div>
                    <input
                      id="receipt-show-hijri"
                      type="checkbox"
                      checked={localSettings.showHijriDate}
                      onChange={(e) => setLocalSettings((p) => ({ ...p, showHijriDate: e.target.checked }))}
                      className="accent-emerald-600 rounded h-4 w-4"
                    />
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    يعرض تقويم أم القرى الهجري على رأس الفاتورة الحرارية وفي واجهة النظام (مثال: {formatHijriDate(new Date(), 'ar')}).
                  </p>
                </div>

                {/* Thermal Paper Width Standard: 80mm vs 58mm */}
                <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Printer className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                      <span className="font-bold text-[var(--md-sys-color-on-surface)] text-xs">مقاس بكرة الورق الحراري (Thermal Paper Roll)</span>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface-variant)] whitespace-nowrap">
                      {localSettings.paperWidth === '58mm' ? '58 مم · مدمج' : '80 مم · قياسي'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setLocalSettings((p) => ({ ...p, paperWidth: '80mm' }))}
                      className={`p-3 rounded-2xl border text-right transition-colors flex flex-col gap-1 cursor-pointer ${
                        localSettings.paperWidth !== '58mm'
                          ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-semibold'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5 shrink-0" />
                        <span>80 مم (القياسي العريض)</span>
                      </div>
                      <div className={`text-[11px] font-normal ${localSettings.paperWidth !== '58mm' ? 'opacity-85' : 'text-[var(--md-sys-color-on-surface-variant)]'}`}>
                        المعيار المعتمد للمطاعم، الكافيهات، والهايبر ماركت (عرض 48 حرف).
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLocalSettings((p) => ({ ...p, paperWidth: '58mm' }))}
                      className={`p-3 rounded-2xl border text-right transition-colors flex flex-col gap-1 cursor-pointer ${
                        localSettings.paperWidth === '58mm'
                          ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-semibold'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <Receipt className="h-3.5 w-3.5 shrink-0" />
                        <span>58 مم (المدمج الصغير)</span>
                      </div>
                      <div className={`text-[11px] font-normal ${localSettings.paperWidth === '58mm' ? 'opacity-85' : 'text-[var(--md-sys-color-on-surface-variant)]'}`}>
                        للأكشاك، طابعات البلوتوث المحمولة، وماكينات فوري المدمجة (32 حرف).
                      </div>
                    </button>
                  </div>
                </div>

                {/* Owner WhatsApp Notification for Shift Z-Reports */}
                <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Smartphone className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <label htmlFor="owner-whatsapp-phone" className="font-bold text-[var(--md-sys-color-on-surface)] text-xs">
                      رقم واتساب المالك لاستلام تقفيل الورديات اليومي
                    </label>
                  </div>
                  <input
                    id="owner-whatsapp-phone"
                    type="tel"
                    dir="ltr"
                    value={localSettings.ownerWhatsappPhone || ''}
                    onChange={(e) => setLocalSettings((p) => ({ ...p, ownerWhatsappPhone: e.target.value }))}
                    placeholder="01012345678"
                    className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] text-xs font-mono tabular-nums font-semibold focus:outline-none focus:border-[var(--md-sys-color-primary)] text-left"
                  />
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                    يتم إرسال ملخص تقرير Z التلقائي (إجمالي المبيعات، عجز/زيادة الدرج، والمصروفات) فور إغلاق الوردية لهذا الرقم مباشرة بنقرة واحدة.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Live Thermal Receipt Preview Column (5 cols) */}
          <div className="md:col-span-5 bg-[var(--md-sys-color-surface-container)] p-4 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--md-sys-color-outline-variant)] gap-2">
              <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                <Printer className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface)] shrink-0" />
                <span>معاينة الإيصال ({localSettings.paperWidth === '58mm' ? '58 مم' : '80 مم'})</span>
              </span>
              <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums whitespace-nowrap">
                {localSettings.paperWidth === '58mm' ? '58mm' : '80mm'} · {localSettings.eInvoiceSystem === 'zatca_sa' ? 'السعودية' : localSettings.eInvoiceSystem === 'eta_egypt' ? 'مصر' : 'قياسي'}
              </span>
            </div>

            {/* Paper Simulation */}
            <div className={`bg-white p-3.5 rounded-lg shadow-sm border border-stone-200 text-stone-900 font-mono space-y-2 mx-auto transition-all ${
              localSettings.paperWidth === '58mm' ? 'max-w-[218px] text-[8.5px]' : 'w-full text-[10px]'
            }`}>
              {/* Logo in preview */}
              {localSettings.showLogo && sanitizeImageUrl(localSettings.logoUrl) && !previewError && (
                <div className="flex justify-center pb-1">
                  <img
                    src={sanitizeImageUrl(localSettings.logoUrl)}
                    alt="Store Logo"
                    referrerPolicy="no-referrer"
                    onError={() => setPreviewError(true)}
                    style={{
                      width: `${localSettings.logoWidth}px`,
                      filter: localSettings.monochromeFilter ? 'grayscale(100%) contrast(200%)' : 'none',
                    }}
                    className="max-h-20 object-contain mx-auto"
                  />
                </div>
              )}
              {localSettings.showLogo && localSettings.logoUrl && previewError && (
                <div className="flex justify-center pb-1">
                  <div className="h-10 w-10 rounded border border-stone-300 bg-stone-50 flex items-center justify-center text-stone-500">
                    <Building2 className="h-5 w-5" />
                  </div>
                </div>
              )}

              {/* Header */}
              <div className="text-center space-y-0.5 border-b border-dashed border-stone-300 pb-2">
                <div className="font-bold text-xs text-stone-900">{localSettings.cafeName || 'اسم المنشأة'}</div>
                <div className="text-[8px] text-stone-600">{localSettings.cafeSubName}</div>
                {localSettings.storeAddress && (
                  <div className="text-[8px]">{localSettings.storeAddress}</div>
                )}
                {localSettings.storePhone && (
                  <div className="text-[8px]" dir="ltr">ت: {localSettings.storePhone}</div>
                )}
                <div className="text-[8px] text-stone-700">رقم ضريبي: {localSettings.taxNumber}</div>
                <div className="text-[8px] text-stone-700">س.ت: {localSettings.commercialRecord}</div>
                {localSettings.showHijriDate && (
                  <div className="text-[8px] font-bold text-emerald-800 pt-0.5">
                    {formatHijriDate(new Date(), 'ar')}
                  </div>
                )}
              </div>

              {/* Meta tags */}
              <div className="flex justify-between text-[8px] text-stone-500 border-b border-dashed border-stone-200 pb-1">
                <span>فاتورة: ORD-10241</span>
                <span>الرقم الضريبي الرقمي: {localSettings.eInvoiceSystem === 'eta_egypt' ? 'إيصال-8f2a...9b' : 'فاتورة-ضريبية'}</span>
              </div>

              {/* Items */}
              <div className="space-y-1 py-1 border-b border-dashed border-stone-300 text-[9px]">
                <div className="flex justify-between">
                  <span>1× فلات وايت حليب شوفان</span>
                  <span className="font-bold">85.00</span>
                </div>
                <div className="flex justify-between">
                  <span>1× بن كولومبي هويلا (250جم)</span>
                  <span className="font-bold">295.00</span>
                </div>
              </div>

              {/* Financial calculations preview */}
              <div className="space-y-0.5 text-[9px] pt-1">
                <div className="flex justify-between text-stone-600">
                  <span>المجموع الأساسي:</span>
                  <span>{sampleSubtotal.toFixed(2)}</span>
                </div>
                {localSettings.enableServiceCharge && (
                  <div className="flex justify-between text-stone-600">
                    <span>خدمة ({localSettings.serviceChargePercent}%):</span>
                    <span>{sampleServiceAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-stone-600">
                  <span>ضريبة القيمة المضافة ({sampleTaxRate}%):</span>
                  <span>{sampleTaxAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold text-xs pt-1 border-t border-stone-900 text-stone-950">
                  <span>الإجمالي الصافي:</span>
                  <span>{sampleTotal.toFixed(2)} {localSettings.eInvoiceSystem === 'zatca_sa' ? 'ر.س' : 'ج.م'}</span>
                </div>
              </div>

              {/* QR Code Placeholder */}
              <div className="text-center pt-2 border-t border-dashed border-stone-300">
                <div className="w-16 h-16 mx-auto bg-stone-900/10 border border-stone-400 rounded flex items-center justify-center text-[8px] text-stone-700">
                  رمز QR الضريبي
                </div>
                <div className="text-[8px] text-stone-500 mt-1">{localSettings.footerNote}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
