import React, { useState, useRef } from 'react';
import { 
  Receipt, 
  Upload, 
  Trash2, 
  Sliders, 
  Eye, 
  Save, 
  X, 
  Check, 
  Sparkles, 
  Coffee, 
  Printer, 
  FileImage,
  RefreshCw,
  Building2,
  QrCode,
  ShieldAlert,
  Percent,
  Calendar,
  Layers,
  FileCheck2,
  Lock
} from 'lucide-react';
import { ReceiptSettings } from '../types';
import { formatHijriDate } from '../utils/taxAndEInvoicingEngine';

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
    ownerWhatsappPhone: settings.ownerWhatsappPhone || (typeof window !== 'undefined' && localStorage.getItem('hisba_owner_whatsapp_phone')) || '01012345678',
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
        ownerWhatsappPhone: settings.ownerWhatsappPhone || localStorage.getItem('hisba_owner_whatsapp_phone') || '01012345678',
      });
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 3 * 1024 * 1024) {
      setUploadErrorMsg('حجم الصورة كبير جداً، يفضل اختيار صورة أقل من 3 ميجابايت للطباعة السريعة');
      return;
    }
    setUploadErrorMsg('');

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setLocalSettings((prev) => ({
        ...prev,
        logoUrl: base64,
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
    const sampleLogoSvg = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><circle cx="50" cy="50" r="46" fill="none" stroke="black" stroke-width="3"/><path d="M30 40 L50 24 L70 40 L65 72 L35 72 Z" fill="none" stroke="black" stroke-width="3"/><text x="50" y="58" font-family="sans-serif" font-weight="900" font-size="12" text-anchor="middle" fill="black">POS</text></svg>`;
    setLocalSettings((prev) => ({
      ...prev,
      logoUrl: sampleLogoSvg,
      showLogo: true,
    }));
    setPreviewError(false);
  };

  const handleSave = () => {
    try {
      if (localSettings.paperWidth) {
        localStorage.setItem('hisba_printer_paper_width', localSettings.paperWidth);
      }
      if (localSettings.ownerWhatsappPhone) {
        localStorage.setItem('hisba_owner_whatsapp_phone', localSettings.ownerWhatsappPhone);
      }
    } catch {}
    onSaveSettings(localSettings);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-5 overflow-y-auto">
      <div className="relative w-full max-w-4xl rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl text-slate-800 space-y-4 animate-in fade-in zoom-in-95 my-auto max-h-[92vh] overflow-y-auto">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 font-bold">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                <span>إعدادات الفاتورة والضرائب والفوترة الإلكترونية</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 font-mono">
                  {localSettings.eInvoiceSystem === 'zatca_sa' ? 'ZATCA السعودية' : localSettings.eInvoiceSystem === 'eta_egypt' ? 'ETA مصر' : 'معياري'}
                </span>
              </h3>
              <p className="text-[11px] text-slate-600">
                تخصيص اللوجو، الفوترة المصرية والسعودية، نسب الضرائب، قفل الفاتورة، والتاريخ الهجري
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('branding')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'branding'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <FileImage className="h-4 w-4" />
            <span>بيانات المنشأة والشعار</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tax_einvoice')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'tax_einvoice'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Percent className="h-4 w-4" />
            <span>الضرائب والفوترة الإلكترونية (ETA / ZATCA)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('rules')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'rules'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Lock className="h-4 w-4" />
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
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 flex items-center gap-1.5">
                      <Upload className="h-4 w-4 text-amber-600" />
                      <span>شعار الفرع / المنشأة</span>
                    </span>
                    {localSettings.logoUrl && (
                      <button
                        type="button"
                        onClick={handleRemoveLogo}
                        className="text-rose-600 hover:text-rose-700 flex items-center gap-1 text-[11px] transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>حذف اللوجو</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileUpload}
                      accept="image/png, image/jpeg, image/jpg, image/svg+xml, image/webp"
                      className="hidden"
                    />

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 py-2 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-700 font-bold flex items-center justify-center gap-2 transition-all"
                    >
                      <Upload className="h-4 w-4" />
                      <span>{localSettings.logoUrl ? 'تغيير صورة اللوجو' : 'ارفع شعار المنشأة من جهازك'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleUsePresetLogo}
                      className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-semibold flex items-center justify-center gap-1.5 transition-all text-[11px]"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                      <span>شعار افتراضي</span>
                    </button>
                  </div>

                  {localSettings.logoUrl && (
                    <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-3 items-center">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-600 text-[11px]">الحجم:</span>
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
                          className="w-20 accent-amber-500"
                        />
                        <span className="font-mono text-[10px] text-slate-500">{localSettings.logoWidth}px</span>
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <span className="text-slate-600 text-[11px]">فلتر تباين عالي:</span>
                        <input
                          type="checkbox"
                          checked={localSettings.monochromeFilter}
                          onChange={(e) =>
                            setLocalSettings((prev) => ({
                              ...prev,
                              monochromeFilter: e.target.checked,
                            }))
                          }
                          className="accent-amber-500 rounded"
                        />
                      </div>
                    </div>
                  )}

                  {uploadErrorMsg && (
                    <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-[11px]">
                      {uploadErrorMsg}
                    </div>
                  )}
                </div>

                {/* Basic Store Fields */}
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-slate-700 text-[11px] font-semibold mb-1">اسم المنشأة / البراند التجاري:</label>
                    <input
                      type="text"
                      value={localSettings.cafeName}
                      onChange={(e) => setLocalSettings((prev) => ({ ...prev, cafeName: e.target.value }))}
                      className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-900 text-xs focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 text-[11px] font-semibold mb-1">الوصف الفرعي (الإنجليزية أو النشاط):</label>
                    <input
                      type="text"
                      value={localSettings.cafeSubName}
                      onChange={(e) => setLocalSettings((prev) => ({ ...prev, cafeSubName: e.target.value }))}
                      className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-900 text-xs focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-slate-700 text-[11px] font-semibold mb-1">العنوان بالتفصيل:</label>
                      <input
                        type="text"
                        value={localSettings.storeAddress || ''}
                        onChange={(e) => setLocalSettings((prev) => ({ ...prev, storeAddress: e.target.value }))}
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-900 text-xs focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 text-[11px] font-semibold mb-1">هواتف الاتصال والدليفري:</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={localSettings.storePhone || ''}
                        onChange={(e) => setLocalSettings((prev) => ({ ...prev, storePhone: e.target.value }))}
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-900 text-xs font-mono focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-slate-700 text-[11px] font-semibold mb-1">الرقم الضريبي:</label>
                      <input
                        type="text"
                        value={localSettings.taxNumber}
                        onChange={(e) => setLocalSettings((prev) => ({ ...prev, taxNumber: e.target.value }))}
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-900 text-xs font-mono focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 text-[11px] font-semibold mb-1">السجل التجاري:</label>
                      <input
                        type="text"
                        value={localSettings.commercialRecord}
                        onChange={(e) => setLocalSettings((prev) => ({ ...prev, commercialRecord: e.target.value }))}
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-900 text-xs font-mono focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-700 text-[11px] font-semibold mb-1">عبارة التذييل (Footer Note):</label>
                    <input
                      type="text"
                      value={localSettings.footerNote}
                      onChange={(e) => setLocalSettings((prev) => ({ ...prev, footerNote: e.target.value }))}
                      className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-900 text-xs focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'tax_einvoice' && (
              <div className="space-y-4">
                {/* E-Invoicing System Selector */}
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="block text-slate-800 font-bold text-xs">منظومة الفاتورة الإلكترونية المعتمدة:</label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setLocalSettings((p) => ({ ...p, eInvoiceSystem: 'eta_egypt', taxRatePercent: 14 }))}
                      className={`p-2.5 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                        localSettings.eInvoiceSystem === 'eta_egypt'
                          ? 'bg-amber-500/10 border-amber-500 text-amber-900 font-bold shadow-sm'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <span className="text-base">🇪🇬</span>
                      <span className="text-[11px]">مصر (ETA E-Receipt)</span>
                      <span className="text-[9px] text-slate-500">مصلحة الضرائب المصرية</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setLocalSettings((p) => ({ ...p, eInvoiceSystem: 'zatca_sa', taxRatePercent: 15 }))}
                      className={`p-2.5 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                        localSettings.eInvoiceSystem === 'zatca_sa'
                          ? 'bg-emerald-500/10 border-emerald-500 text-emerald-900 font-bold shadow-sm'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <span className="text-base">🇸🇦</span>
                      <span className="text-[11px]">السعودية (ZATCA Phase 1 & 2)</span>
                      <span className="text-[9px] text-slate-500">هيئة الزكاة والضريبة والجمارك</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setLocalSettings((p) => ({ ...p, eInvoiceSystem: 'standard' }))}
                      className={`p-2.5 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                        localSettings.eInvoiceSystem === 'standard'
                          ? 'bg-blue-500/10 border-blue-500 text-blue-900 font-bold shadow-sm'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <span className="text-base">🌐</span>
                      <span className="text-[11px]">نظام قياسي عام</span>
                      <span className="text-[9px] text-slate-500">بون ضريبي داخلي</span>
                    </button>
                  </div>
                </div>

                {/* Tax Pricing Mode & Rates */}
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="font-bold text-slate-800 text-xs flex items-center justify-between">
                    <span>طريقة احتساب الضريبة (Tax Mode):</span>
                    <span className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                      {localSettings.taxPricingMode === 'tax_inclusive' ? 'السعر شامل الضريبة' : 'السعر غير شامل الضريبة'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                      localSettings.taxPricingMode === 'tax_inclusive'
                        ? 'bg-amber-500/15 border-amber-500 text-amber-950 font-bold'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}>
                      <input
                        type="radio"
                        name="taxPricingMode"
                        checked={localSettings.taxPricingMode === 'tax_inclusive'}
                        onChange={() => setLocalSettings((p) => ({ ...p, taxPricingMode: 'tax_inclusive' }))}
                        className="accent-amber-500"
                      />
                      <div>
                        <div className="text-[11px]">السعر شامل الضريبة (Tax Inclusive)</div>
                        <div className="text-[9px] text-slate-500">الضريبة مستخرجة من أصل السعر</div>
                      </div>
                    </label>

                    <label className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                      localSettings.taxPricingMode === 'tax_exclusive'
                        ? 'bg-amber-500/15 border-amber-500 text-amber-950 font-bold'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}>
                      <input
                        type="radio"
                        name="taxPricingMode"
                        checked={localSettings.taxPricingMode === 'tax_exclusive'}
                        onChange={() => setLocalSettings((p) => ({ ...p, taxPricingMode: 'tax_exclusive' }))}
                        className="accent-amber-500"
                      />
                      <div>
                        <div className="text-[11px]">السعر غير شامل (Tax Exclusive)</div>
                        <div className="text-[9px] text-slate-500">تضاف الضريبة فوق سعر الأصناف</div>
                      </div>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                    <div>
                      <label className="block text-slate-700 text-[11px] font-semibold mb-1">نسبة ضريبة القيمة المضافة (VAT %):</label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          value={localSettings.taxRatePercent ?? 14}
                          onChange={(e) => setLocalSettings((p) => ({ ...p, taxRatePercent: Number(e.target.value) }))}
                          className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-slate-900 text-xs font-mono focus:outline-none focus:border-amber-400"
                        />
                        <span className="absolute left-3 top-2 text-slate-400">%</span>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-slate-700 text-[11px] font-semibold">ضريبة الخدمة الإضافية:</label>
                        <input
                          type="checkbox"
                          checked={localSettings.enableServiceCharge}
                          onChange={(e) => setLocalSettings((p) => ({ ...p, enableServiceCharge: e.target.checked }))}
                          className="accent-amber-500 rounded"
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
                          className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-slate-900 text-xs font-mono disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none focus:border-amber-400"
                        />
                        <span className="absolute left-3 top-2 text-slate-400">%</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Country-Specific Integration Credentials */}
                {localSettings.eInvoiceSystem === 'zatca_sa' && (
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
                    <div className="font-bold text-emerald-950 text-xs flex items-center gap-1.5">
                      <QrCode className="h-4 w-4 text-emerald-600" />
                      <span>بيانات هيئة الزكاة والضريبة والجمارك (ZATCA TLV Base64 & Hash)</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <label className="block text-emerald-900 text-[10px] font-semibold mb-1">اسم المورد المسجل ضريبياً:</label>
                        <input
                          type="text"
                          value={localSettings.zatcaSellerName || localSettings.cafeName}
                          onChange={(e) => setLocalSettings((p) => ({ ...p, zatcaSellerName: e.target.value }))}
                          className="w-full rounded-xl bg-white border border-emerald-300 px-3 py-1.5 text-xs text-slate-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-emerald-900 text-[10px] font-semibold mb-1">الرقم الضريبي (15 رقم يبدأ وينتهي بـ 3):</label>
                        <input
                          type="text"
                          dir="ltr"
                          value={localSettings.zatcaVatNumber || localSettings.taxNumber}
                          onChange={(e) => setLocalSettings((p) => ({ ...p, zatcaVatNumber: e.target.value }))}
                          className="w-full rounded-xl bg-white border border-emerald-300 px-3 py-1.5 text-xs font-mono text-slate-900 focus:outline-none"
                        />
                      </div>
                    </div>
                    <p className="text-[10px] text-emerald-700">
                      ✓ يتم توليد باركود TLV Base64 مشفر بالحقول الـ 5 المعتمدة + تشفير SHA-256 Invoice Hash بصيغة UBL 2.1.
                    </p>
                  </div>
                )}

                {localSettings.eInvoiceSystem === 'eta_egypt' && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
                    <div className="font-bold text-amber-950 text-xs flex items-center gap-1.5">
                      <Building2 className="h-4 w-4 text-amber-600" />
                      <span>بيانات منظومة الإيصال الإلكتروني المصري (ETA E-Receipt)</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <label className="block text-amber-900 text-[10px] font-semibold mb-1">كود الفرع في منظومة الضرائب (Branch Code):</label>
                        <input
                          type="text"
                          value={localSettings.etaBranchCode || '0'}
                          onChange={(e) => setLocalSettings((p) => ({ ...p, etaBranchCode: e.target.value }))}
                          className="w-full rounded-xl bg-white border border-amber-300 px-3 py-1.5 text-xs font-mono text-slate-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-amber-900 text-[10px] font-semibold mb-1">الرقم التسلسلي لجهاز POS المعتمد:</label>
                        <input
                          type="text"
                          dir="ltr"
                          value={localSettings.etaPosDeviceSerialNumber || 'POS-EGY-001'}
                          onChange={(e) => setLocalSettings((p) => ({ ...p, etaPosDeviceSerialNumber: e.target.value }))}
                          className="w-full rounded-xl bg-white border border-amber-300 px-3 py-1.5 text-xs font-mono text-slate-900 focus:outline-none"
                        />
                      </div>
                    </div>
                    <p className="text-[10px] text-amber-800">
                      ✓ يتم توليد معرّف فريد UUID v4 لكل فاتورة وهيكل JSON المعتمد لمصلحة الضرائب المصرية.
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'rules' && (
              <div className="space-y-4">
                {/* Receipt Locking Feature */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Lock className="h-4 w-4 text-amber-600" />
                      <span className="font-bold text-slate-900 text-xs">قفل الفاتورة نهائياً بعد الطباعة</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={localSettings.lockAfterPrint}
                      onChange={(e) => setLocalSettings((p) => ({ ...p, lockAfterPrint: e.target.checked }))}
                      className="accent-amber-500 rounded h-4 w-4"
                    />
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    يمنع تعديل أي صنف أو سعر أو حذف الفاتورة بعد طباعتها للزبون. في حال حدوث خطأ، يلزم إصدار **إشعار دائن رسمي (Credit Note / Return)** يحمل رقماً ضريبياً مستقلاً مرتبطاً برقم الفاتورة الأصلية.
                  </p>
                </div>

                {/* Hijri Calendar Display */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-emerald-600" />
                      <span className="font-bold text-slate-900 text-xs">عرض التاريخ الهجري بجانب الميلادي</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={localSettings.showHijriDate}
                      onChange={(e) => setLocalSettings((p) => ({ ...p, showHijriDate: e.target.checked }))}
                      className="accent-amber-500 rounded h-4 w-4"
                    />
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    يعرض تقويم أم القرى الهجري على رأس الفاتورة الحرارية وفي واجهة النظام (مثال: {formatHijriDate(new Date(), 'ar')}).
                  </p>
                </div>

                {/* Thermal Paper Width Standard: 80mm vs 58mm */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Printer className="h-4 w-4 text-teal-600" />
                      <span className="font-bold text-slate-900 text-xs">مقاس بكرة الورق الحراري (Thermal Paper Roll)</span>
                    </div>
                    <span className="text-[10px] font-mono font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded">
                      {localSettings.paperWidth === '58mm' ? '58 مم (مدمج)' : '80 مم (قياسي)'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setLocalSettings((p) => ({ ...p, paperWidth: '80mm' }))}
                      className={`p-3 rounded-xl border text-right transition cursor-pointer flex flex-col gap-1 ${
                        localSettings.paperWidth !== '58mm'
                          ? 'bg-teal-50 border-teal-500 text-teal-950 ring-1 ring-teal-400 font-bold'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-xs font-black">📄 80 مم (القياسي العريض)</div>
                      <div className="text-[10px] text-slate-500 font-normal">
                        المعيار المعتمد للمطاعم، الكافيهات، والهايبر ماركت (عرض 48 حرف).
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLocalSettings((p) => ({ ...p, paperWidth: '58mm' }))}
                      className={`p-3 rounded-xl border text-right transition cursor-pointer flex flex-col gap-1 ${
                        localSettings.paperWidth === '58mm'
                          ? 'bg-teal-50 border-teal-500 text-teal-950 ring-1 ring-teal-400 font-bold'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-xs font-black">🧾 58 مم (المدمج الصغير)</div>
                      <div className="text-[10px] text-slate-500 font-normal">
                        للأكشاك، طابعات البلوتوث المحمولة، وماكينات فوري المدمجة (32 حرف).
                      </div>
                    </button>
                  </div>
                </div>

                {/* Owner WhatsApp Notification for Shift Z-Reports */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-base">📲</span>
                      <span className="font-bold text-slate-900 text-xs">رقم واتساب المالك لاستلام تقفيل الورديات (Z-Report)</span>
                    </div>
                  </div>
                  <input
                    type="tel"
                    dir="ltr"
                    value={localSettings.ownerWhatsappPhone || ''}
                    onChange={(e) => setLocalSettings((p) => ({ ...p, ownerWhatsappPhone: e.target.value }))}
                    placeholder="01012345678"
                    className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-slate-900 text-xs font-mono font-bold focus:outline-none focus:border-amber-400 text-left"
                  />
                  <p className="text-[10px] text-slate-600">
                    يتم إرسال ملخص تقرير Z التلقائي (إجمالي المبيعات، عجز/زيادة الدرج، والمصروفات) فور إغلاق الوردية لهذا الرقم مباشرة بنقرة واحدة.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Live Thermal Receipt Preview Column (5 cols) */}
          <div className="md:col-span-5 bg-stone-100 p-4 rounded-2xl border border-stone-300 shadow-inner">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-stone-300">
              <span className="text-[11px] font-bold text-stone-700 flex items-center gap-1.5">
                <Printer className="h-3.5 w-3.5 text-stone-900" />
                <span>معاينة حية للإيصال ({localSettings.paperWidth === '58mm' ? '58 مم مدمج' : '80 مم عريض'})</span>
              </span>
              <span className="text-[9px] px-2 py-0.5 rounded-full bg-stone-200 text-stone-800 font-mono">
                {localSettings.paperWidth === '58mm' ? '58mm Roll' : '80mm Roll'} · {localSettings.eInvoiceSystem === 'zatca_sa' ? 'ZATCA SA' : localSettings.eInvoiceSystem === 'eta_egypt' ? 'ETA EG' : 'Standard'}
              </span>
            </div>

            {/* Paper Simulation */}
            <div className={`bg-white p-3.5 rounded-xl shadow-md border border-stone-200 text-stone-900 font-mono space-y-2 mx-auto transition-all ${
              localSettings.paperWidth === '58mm' ? 'max-w-[218px] text-[8.5px]' : 'w-full text-[10px]'
            }`}>
              {/* Logo in preview */}
              {localSettings.showLogo && localSettings.logoUrl && (
                <div className="flex justify-center pb-1">
                  <img
                    src={localSettings.logoUrl}
                    alt="Store Logo"
                    style={{
                      width: `${localSettings.logoWidth}px`,
                      filter: localSettings.monochromeFilter ? 'grayscale(100%) contrast(200%)' : 'none',
                    }}
                    className="max-h-20 object-contain mx-auto"
                  />
                </div>
              )}

              {/* Header */}
              <div className="text-center space-y-0.5 border-b border-dashed border-stone-300 pb-2">
                <div className="font-black text-xs text-stone-900">{localSettings.cafeName || 'اسم المنشأة'}</div>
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
                <span>UUID: {localSettings.eInvoiceSystem === 'eta_egypt' ? 'eta-8f2a...9b' : 'zatca-ubl'}</span>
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
                <div className="flex justify-between font-black text-xs pt-1 border-t border-stone-900 text-stone-950">
                  <span>الإجمالي الصافي:</span>
                  <span>{sampleTotal.toFixed(2)} {localSettings.eInvoiceSystem === 'zatca_sa' ? 'ر.س' : 'ج.م'}</span>
                </div>
              </div>

              {/* QR Code Placeholder */}
              <div className="text-center pt-2 border-t border-dashed border-stone-300">
                <div className="w-16 h-16 mx-auto bg-stone-900/10 border border-stone-400 rounded flex items-center justify-center text-[8px] text-stone-700">
                  {localSettings.eInvoiceSystem === 'zatca_sa' ? 'QR ZATCA' : 'QR ETA'}
                </div>
                <div className="text-[8px] text-stone-500 mt-1">{localSettings.footerNote}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition-colors"
          >
            إلغاء
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-all active:scale-95 shadow-lg shadow-amber-500/20"
          >
            {saveSuccess ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            <span>{saveSuccess ? 'تم حفظ واعتماد الإعدادات بنجاح ✓' : 'حفظ واعتماد إعدادات الفاتورة والضرائب'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
