import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  Download,
  CheckCircle2,
  WifiOff,
  Wifi,
  X,
  FileArchive,
  FileCode,
  Image as ImageIcon,
  ShieldCheck,
  Copy,
  Check,
  Monitor,
  ShoppingBag,
  BarChart3,
  Utensils,
  Layers,
} from 'lucide-react';
import {
  ALL_12_SECTORS_CATALOG,
  downloadDynamicApkPackageZip,
  downloadStandaloneAppBundle,
  downloadWindowsDesktopAppInstaller,
} from '../utils/standaloneKeygenBuilder';
import {
  getActivatedDeviceActivity,
  getActivityArabicTitle,
} from '../utils/licenseManager';
import { BusinessActivityMode } from '../types';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [showApkModal, setShowApkModal] = useState(false);
  const [downloadedZip, setDownloadedZip] = useState(false);
  const [downloadedHtml, setDownloadedHtml] = useState(false);
  const [downloadingType, setDownloadingType] = useState<
    'zip' | 'html' | 'pos' | 'admin' | 'kds' | 'icon' | null
  >(null);

  const handleDownloadFile = async (
    url: string,
    filename: string,
    type: 'zip' | 'html' | 'pos' | 'admin' | 'kds' | 'icon',
    explicitSector?: string
  ) => {
    try {
      setDownloadingType(type);
      if (type === 'zip') {
        await downloadDynamicApkPackageZip(explicitSector);
        setDownloadedZip(true);
        return;
      }
      if (type === 'html') {
        await downloadStandaloneAppBundle('full', explicitSector);
        setDownloadedHtml(true);
        return;
      }
      if (type === 'pos') {
        await downloadStandaloneAppBundle('pos', explicitSector);
        setDownloadedHtml(true);
        return;
      }
      if (type === 'admin') {
        await downloadStandaloneAppBundle('admin', explicitSector);
        setDownloadedHtml(true);
        return;
      }
      if (type === 'kds') {
        await downloadStandaloneAppBundle('kds', explicitSector);
        setDownloadedHtml(true);
        return;
      }
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    } catch {
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloadingType(null);
    }
  };

  if (compact) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowApkModal(true)}
          className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-3 py-1.5 rounded-lg transition whitespace-nowrap shrink-0 cursor-pointer"
          title="تحميل وتثبيت التطبيق المخصص لنشاطك وترخيصك"
        >
          <Smartphone className="h-3.5 w-3.5" />
          <span>تثبيت وتحميل التطبيق</span>
        </button>
        {showApkModal && (
          <ApkGeneratorModal
            onClose={() => setShowApkModal(false)}
            onDownload={handleDownloadFile}
            downloadedZip={downloadedZip}
            downloadedHtml={downloadedHtml}
            downloadingType={downloadingType}
          />
        )}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowApkModal(true)}
        className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-2 transition whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>تحميل وتثبيت حزمة التطبيق المفعلة لنشاطك (أوفلاين 100%)</span>
      </button>

      {showApkModal && (
        <ApkGeneratorModal
          onClose={() => setShowApkModal(false)}
          onDownload={handleDownloadFile}
          downloadedZip={downloadedZip}
          downloadedHtml={downloadedHtml}
          downloadingType={downloadingType}
        />
      )}
    </>
  );
};

const ApkGeneratorModal: React.FC<{
  onClose: () => void;
  onDownload: (
    url: string,
    filename: string,
    type: 'zip' | 'html' | 'pos' | 'admin' | 'kds' | 'icon',
    explicitSector?: string
  ) => void;
  downloadedZip: boolean;
  downloadedHtml: boolean;
  downloadingType: 'zip' | 'html' | 'pos' | 'admin' | 'kds' | 'icon' | null;
}> = ({ onClose, onDownload, downloadedZip, downloadedHtml, downloadingType }) => {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [isInstallerDownloading, setIsInstallerDownloading] = useState(false);
  const converterUrl = 'https://www.webintoapp.com';

  const initialSector = ((): BusinessActivityMode => {
    try {
      const licensed = getActivatedDeviceActivity();
      if (licensed) return licensed;
      const savedMode = localStorage.getItem('hisba_business_activity_mode') as BusinessActivityMode | null;
      if (savedMode) return savedMode;
      const savedSetup = localStorage.getItem('royal_system_setup');
      if (savedSetup) {
        const parsed = JSON.parse(savedSetup);
        if (parsed?.businessType) return parsed.businessType;
      }
    } catch (_e) {}
    return 'restaurant_cafe';
  })();

  const [selectedSector, setSelectedSector] = useState<string>(initialSector);
  const currentActivityTitle = getActivityArabicTitle(selectedSector as BusinessActivityMode);
  const selectedSectorMeta =
    ALL_12_SECTORS_CATALOG.find((s) => s.id === selectedSector) ||
    ALL_12_SECTORS_CATALOG[0];

  const isDeviceLicensedNow = Boolean(getActivatedDeviceActivity());

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(converterUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2500);
  };

  const [selectedRole, setSelectedRole] = useState<'pos_only' | 'admin_only' | 'kds_only' | 'all'>('pos_only');
  const [customStoreNameInput, setCustomStoreNameInput] = useState<string>(() => {
    try {
      return localStorage.getItem('hisba_custom_store_name_v1') || '';
    } catch (_e) {
      return '';
    }
  });

  return (
    <div
      className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-3 overflow-y-auto"
      dir="rtl"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تجهيز وتسليم البرنامج المقفول للعميل"
        className="w-full max-w-xl rounded-xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xl space-y-4 text-right my-auto max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-3.5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700 shrink-0">
              <Monitor className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                تجهيز وتسليم البرنامج المقفول للعميل (.EXE)
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                حدد النشاط والدور واسم المحل لتحميل مُسطّب ويندوز مقفول نهائياً بدون متصفح
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200 cursor-pointer transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step 1: Sector Picker (1 Sector Only Lock) */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="pwa-sector-select"
              className="text-xs font-bold text-slate-900"
            >
              <span className="font-mono tabular-nums text-emerald-700 ml-1">01.</span>
              <span>تحديد النشاط التجاري للعميل (قفل دائم على قطاع واحد فقط):</span>
            </label>
            <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap shrink-0">
              نشاط معتمد
            </span>
          </div>
          <select
            id="pwa-sector-select"
            value={selectedSector}
            onChange={(e) => setSelectedSector(e.target.value)}
            className="w-full rounded-lg bg-white border border-slate-200 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:border-slate-400 cursor-pointer"
          >
            {ALL_12_SECTORS_CATALOG.map((sec, idx) => (
              <option key={sec.id} value={sec.id}>
                {idx + 1}. {sec.labelAr}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-600 font-medium leading-relaxed">
            البرنامج سيتثبت مقفولاً بنسبة 100% على نشاط{' '}
            <span className="font-bold text-slate-900">«{currentActivityTitle}»</span>{' '}
            فقط، ولن تظهر للعميل الـ 11 نشاطاً الأخرى إطلاقاً.
          </p>
        </div>

        {/* Step 2: Station Role Selector (Cashier vs Admin vs KDS) */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
          <div className="block text-xs font-bold text-slate-900">
            <span className="font-mono tabular-nums text-emerald-700 ml-1">02.</span>
            <span>تحديد وظيفة ودور هذا الجهاز في المحل:</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setSelectedRole('pos_only')}
              className={`p-3 rounded-lg border text-right transition cursor-pointer ${
                selectedRole === 'pos_only'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-800'
              }`}
            >
              <div className="text-xs font-bold flex items-center gap-1.5">
                <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                <span>كاشير فقط</span>
              </div>
              <div className={`text-[11px] mt-0.5 ${selectedRole === 'pos_only' ? 'text-slate-300' : 'text-slate-500'}`}>
                محطة بيع بدون إدارة
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedRole('admin_only')}
              className={`p-3 rounded-lg border text-right transition cursor-pointer ${
                selectedRole === 'admin_only'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-800'
              }`}
            >
              <div className="text-xs font-bold flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 shrink-0" />
                <span>إدارة ومالك فقط</span>
              </div>
              <div className={`text-[11px] mt-0.5 ${selectedRole === 'admin_only' ? 'text-slate-300' : 'text-slate-500'}`}>
                تقارير وأرباح ومخزن
              </div>
            </button>

            {selectedSectorMeta.hasKds ? (
              <button
                type="button"
                onClick={() => setSelectedRole('kds_only')}
                className={`p-3 rounded-lg border text-right transition cursor-pointer ${
                  selectedRole === 'kds_only'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-800'
                }`}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Utensils className="h-3.5 w-3.5 shrink-0" />
                  <span>شاشة مطبخ KDS</span>
                </div>
                <div className={`text-[11px] mt-0.5 ${selectedRole === 'kds_only' ? 'text-slate-300' : 'text-slate-500'}`}>
                  شاشة تحضير الطلبات
                </div>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setSelectedRole('all')}
              className={`p-3 rounded-lg border text-right transition cursor-pointer ${
                !selectedSectorMeta.hasKds ? 'col-span-2 sm:col-span-1' : ''
              } ${
                selectedRole === 'all'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-800'
              }`}
            >
              <div className="text-xs font-bold flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span>المنظومة كاملة</span>
              </div>
              <div className={`text-[11px] mt-0.5 ${selectedRole === 'all' ? 'text-slate-300' : 'text-slate-500'}`}>
                كاشير + إدارة معاً
              </div>
            </button>
          </div>
        </div>

        {/* Step 3: Custom Store Name */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
          <label
            htmlFor="pwa-custom-store-name"
            className="text-xs font-bold text-slate-900 flex items-center justify-between"
          >
            <span>
              <span className="font-mono tabular-nums text-emerald-700 ml-1">03.</span>
              اسم المنشأة / المحل (يظهر على الأيقونة والفواتير):
            </span>
            <span className="text-[11px] text-slate-500 font-medium">اختياري</span>
          </label>
          <input
            id="pwa-custom-store-name"
            type="text"
            value={customStoreNameInput}
            onChange={(e) => setCustomStoreNameInput(e.target.value)}
            placeholder="مثال: مطعم الأصيل، كافيه بارستا، سوبرماركت الخير..."
            className="w-full rounded-lg bg-white border border-slate-200 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-900 focus:outline-none focus:border-slate-400"
          />
        </div>

        {/* Primary 1-Click Locked Windows Desktop EXE Installer Action Button */}
        <div className="pt-1">
          <button
            type="button"
            disabled={isInstallerDownloading}
            onClick={async () => {
              try {
                setIsInstallerDownloading(true);
                await downloadWindowsDesktopAppInstaller(
                  selectedSector,
                  undefined,
                  false,
                  'men_barber',
                  selectedRole,
                  customStoreNameInput
                );
              } finally {
                setIsInstallerDownloading(false);
              }
            }}
            className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-between transition cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-3 text-right">
              <div className="h-9 w-9 rounded-lg bg-white/15 text-white flex items-center justify-center shrink-0">
                <Monitor className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold">
                  {isInstallerDownloading
                    ? 'جاري تجميع وحرق تخصيص العميل في المُسطّب...'
                    : 'تحميل مُسطّب ويندوز المقفول (.EXE)'}
                </div>
                <div className="text-[11px] text-emerald-100 font-medium">
                  {selectedRole === 'pos_only'
                    ? `مقفول: كاشير فقط · قطاع «${currentActivityTitle}»`
                    : selectedRole === 'admin_only'
                    ? `مقفول: إدارة ومالك فقط · قطاع «${currentActivityTitle}»`
                    : selectedRole === 'kds_only'
                    ? `مقفول: شاشة مطبخ KDS فقط · قطاع «${currentActivityTitle}»`
                    : `المنظومة الشاملة · قطاع «${currentActivityTitle}»`}
                </div>
              </div>
            </div>
            <Download className="h-5 w-5 text-white shrink-0" />
          </button>
        </div>

        {/* Step 4: Standalone Files */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900">
              ملفات قطاع «{currentActivityTitle}» المستقلة:
            </span>
            <span className="text-[11px] font-semibold text-emerald-700">
              جاهز للتشغيل
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {/* 1. Direct Cashier POS File */}
            <button
              type="button"
              onClick={() =>
                onDownload('', `Hesba-Cashier-POS-${selectedSectorMeta.code}.html`, 'pos', selectedSector)
              }
              disabled={downloadingType === 'pos'}
              className="w-full py-2.5 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center justify-between transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-right">
                <FileCode className="h-4 w-4 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-xs font-bold">
                    {downloadingType === 'pos'
                      ? 'جاري تجهيز ملف الكاشير...'
                      : `01. ملف شاشة الكاشير المستقلة — ${currentActivityTitle}`}
                  </div>
                  <div className="text-[11px] text-slate-300 font-normal">
                    خاص بجهاز الكاشير فقط ومثبت نهائياً على {currentActivityTitle}
                  </div>
                </div>
              </div>
              <Download className="h-4 w-4 text-emerald-400 shrink-0" />
            </button>

            {/* 2. Direct Owner Admin HTML */}
            <button
              type="button"
              onClick={() =>
                onDownload('', `Hesba-Owner-Admin-${selectedSectorMeta.code}.html`, 'admin', selectedSector)
              }
              disabled={downloadingType === 'admin'}
              className="w-full py-2.5 px-3.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-900 font-semibold text-xs flex items-center justify-between transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-right">
                <ShieldCheck className="h-4 w-4 text-slate-700 shrink-0" />
                <div>
                  <div className="text-xs font-bold">
                    {downloadingType === 'admin'
                      ? 'جاري تجهيز ملف الإدارة...'
                      : `02. ملف شاشة الإدارة والمالك — ${currentActivityTitle}`}
                  </div>
                  <div className="text-[11px] text-slate-500 font-normal">
                    خاص بالمدير والمالك لمتابعة الحسابات والتقارير والمخزون عن بُعد
                  </div>
                </div>
              </div>
              <Download className="h-4 w-4 text-slate-600 shrink-0" />
            </button>

            {/* 3. Kitchen KDS HTML */}
            {selectedSectorMeta.hasKds && (
              <button
                type="button"
                onClick={() =>
                  onDownload('', `Hesba-Kitchen-KDS-${selectedSectorMeta.code}.html`, 'kds', selectedSector)
                }
                disabled={downloadingType === 'kds'}
                className="w-full py-2.5 px-3.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-900 font-semibold text-xs flex items-center justify-between transition cursor-pointer"
              >
                <div className="flex items-center gap-2.5 text-right">
                  <FileCode className="h-4 w-4 text-amber-600 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">
                      {downloadingType === 'kds'
                        ? 'جاري تجهيز ملف المطبخ...'
                        : `03. ملف ${selectedSectorMeta.kdsLabelAr || 'شاشة المطبخ KDS'} — ${currentActivityTitle}`}
                    </div>
                    <div className="text-[11px] text-slate-500 font-normal">
                      خاص بشاشة المطبخ أو البار لاستقبال الطلبات لحظياً من الكاشير
                    </div>
                  </div>
                </div>
                <Download className="h-4 w-4 text-slate-600 shrink-0" />
              </button>
            )}

            {/* 4. Main ZIP Package containing all files for this sector */}
            <button
              type="button"
              onClick={() =>
                onDownload('', `Hesba-POS-APK-Package-${selectedSectorMeta.code}.zip`, 'zip', selectedSector)
              }
              disabled={downloadingType === 'zip'}
              className="w-full py-2.5 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-between transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-right">
                <FileArchive className="h-4 w-4 shrink-0" />
                <div>
                  <div className="text-xs font-bold">
                    {downloadingType === 'zip'
                      ? 'جاري تجهيز وتنزيل الحزمة...'
                      : `حقيبة القطاع الكاملة مضغوطة (.ZIP) — ${currentActivityTitle}`}
                  </div>
                  <div className="text-[11px] text-emerald-100 font-normal">
                    تضم ملفات الكاشير + الإدارة {selectedSectorMeta.hasKds ? '+ المطبخ ' : ''}+ المنظومة الكاملة معاً
                  </div>
                </div>
              </div>
              {downloadedZip ? (
                <CheckCircle2 className="h-4 w-4 text-white shrink-0" />
              ) : (
                <Download className="h-4 w-4 text-white shrink-0" />
              )}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  onDownload('', `Hesba-Full-System-${selectedSectorMeta.code}.html`, 'html', selectedSector)
                }
                className="py-2.5 px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold text-xs flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileCode className="h-4 w-4 text-slate-700 shrink-0" />
                <span>المنظومة الشاملة (.html)</span>
                {downloadedHtml && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
              </button>

              <button
                type="button"
                onClick={() =>
                  onDownload('/pwa-512x512.png', 'Hesba-POS-Icon-512.png', 'icon')
                }
                className="py-2.5 px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold text-xs flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ImageIcon className="h-4 w-4 text-slate-700 shrink-0" />
                <span>تحميل أيقونة حِسبة</span>
              </button>
            </div>
          </div>
        </div>

        {/* Step 2: Copy Link & Convert */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
          <div className="text-xs font-bold text-slate-900">
            <span className="font-mono tabular-nums text-emerald-700 ml-1">04.</span>
            <span>تحويل الحزمة إلى ملف APK للأندرويد</span>
          </div>

          <ol className="text-xs text-slate-700 space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>
              افتح موقع <span className="font-mono font-bold text-slate-900">www.webintoapp.com</span> في متصفحك.
            </li>
            <li>
              اختار <span className="text-slate-900 font-semibold">HTML / ZIP</span> وارفع ملف{' '}
              <span className="font-mono text-emerald-700 font-bold">Hesba-POS-APK-Package.zip</span>.
            </li>
            <li>
              اضغط <span className="text-emerald-700 font-semibold">Make App</span> لتحميل ملف الـ <span className="font-mono font-bold text-slate-900">.apk</span> على موبايلك.
            </li>
          </ol>

          <div className="flex items-center gap-2 pt-1">
            <div
              dir="ltr"
              className="flex-1 rounded-lg bg-white border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 select-all text-center"
            >
              {converterUrl}
            </div>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-3.5 py-2 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedUrl ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copiedUrl ? 'تم النسخ' : 'نسخ الرابط'}</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
        >
          إغلاق النافذة
        </button>
      </div>
    </div>
  );
};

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
