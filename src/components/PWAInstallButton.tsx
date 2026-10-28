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
  Sparkles,
  Copy,
  Check,
  Monitor,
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
          className="flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-[11px] px-3 py-1.5 rounded-xl shadow-lg shadow-emerald-950/50 transition-all active:scale-95 cursor-pointer"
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
        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/50 border border-emerald-400/30 transition-all active:scale-98 cursor-pointer"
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
      className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto"
      dir="rtl"
    >
      <div className="w-full max-w-xl rounded-3xl bg-white border border-emerald-500/40 p-5 sm:p-6 shadow-2xl space-y-4 text-right my-auto max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-800 shrink-0 shadow-xs">
              <Monitor className="h-6 w-6 text-emerald-700" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-1.5">
                <span>تجهيز وتسليم البرنامج المقفول للعميل (.EXE)</span>
                <Sparkles className="h-4 w-4 text-amber-500" />
              </h3>
              <p className="text-xs text-emerald-800 font-bold">
                حدد النشاط والدور واسم المحل لتحميل مُسطّب ويندوز مقفول نهائياً بدون متصفح
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200 cursor-pointer transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step 1: Sector Picker (1 Sector Only Lock) */}
        <div className="rounded-2xl bg-emerald-50/70 border-2 border-emerald-400/60 p-4 space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <label className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
              <span className="h-5 w-5 rounded-full bg-emerald-700 text-white flex items-center justify-center text-[11px] font-bold">1</span>
              <span>تحديد النشاط التجاري للعميل (قفل دائم على قطاع واحد فقط):</span>
            </label>
            <span className="text-[10px] font-bold bg-emerald-700 text-white px-2.5 py-0.5 rounded-full">
              نشاط معتمد ✓
            </span>
          </div>
          <select
            value={selectedSector}
            onChange={(e) => setSelectedSector(e.target.value)}
            className="w-full rounded-xl bg-white border-2 border-emerald-500/50 px-3.5 py-2.5 text-xs sm:text-sm font-black text-slate-900 focus:outline-none focus:border-emerald-600 shadow-2xs cursor-pointer"
          >
            {ALL_12_SECTORS_CATALOG.map((sec, idx) => (
              <option key={sec.id} value={sec.id}>
                {idx + 1}. {sec.labelAr}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-emerald-900 font-bold leading-relaxed">
            البرنامج سيتثبت مقفولاً بنسبة 100% على نشاط{' '}
            <span className="font-black underline">«{currentActivityTitle}»</span>{' '}
            فقط، ولن تظهر للعميل الـ 11 نشاطاً الأخرى إطلاقاً.
          </p>
        </div>

        {/* Step 2: Station Role Selector (Cashier vs Admin vs KDS) */}
        <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-2.5 shadow-xs">
          <label className="text-xs font-black text-slate-900 flex items-center gap-1.5">
            <span className="h-5 w-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-[11px] font-bold">2</span>
            <span>تحديد وظيفة ودور هذا الجهاز في المحل:</span>
          </label>
          
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setSelectedRole('pos_only')}
              className={`p-3 rounded-xl border-2 text-right transition-all cursor-pointer ${
                selectedRole === 'pos_only'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-black shadow-xs ring-2 ring-emerald-500/20'
                  : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold'
              }`}
            >
              <div className="text-xs sm:text-sm">🛒 كاشير فقط</div>
              <div className="text-[10px] text-slate-500 mt-0.5">محطة بيع بدون إدارة</div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedRole('admin_only')}
              className={`p-3 rounded-xl border-2 text-right transition-all cursor-pointer ${
                selectedRole === 'admin_only'
                  ? 'border-teal-600 bg-teal-50 text-teal-900 font-black shadow-xs ring-2 ring-teal-500/20'
                  : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold'
              }`}
            >
              <div className="text-xs sm:text-sm">📊 إدارة ومالك فقط</div>
              <div className="text-[10px] text-slate-500 mt-0.5">تقارير وأرباح ومخزن</div>
            </button>

            {selectedSectorMeta.hasKds ? (
              <button
                type="button"
                onClick={() => setSelectedRole('kds_only')}
                className={`p-3 rounded-xl border-2 text-right transition-all cursor-pointer ${
                  selectedRole === 'kds_only'
                    ? 'border-amber-600 bg-amber-50 text-amber-900 font-black shadow-xs ring-2 ring-amber-500/20'
                    : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold'
                }`}
              >
                <div className="text-xs sm:text-sm">👨‍🍳 شاشة مطبخ KDS</div>
                <div className="text-[10px] text-slate-500 mt-0.5">شاشة تحضير الطلبات</div>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setSelectedRole('all')}
              className={`p-3 rounded-xl border-2 text-right transition-all cursor-pointer ${
                !selectedSectorMeta.hasKds ? 'col-span-2 sm:col-span-1' : ''
              } ${
                selectedRole === 'all'
                  ? 'border-slate-800 bg-slate-900 text-white font-black shadow-xs'
                  : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold'
              }`}
            >
              <div className="text-xs sm:text-sm">💻 المنظومة كاملة</div>
              <div className={`text-[10px] ${selectedRole === 'all' ? 'text-slate-300' : 'text-slate-500'} mt-0.5`}>
                كاشير + إدارة معاً
              </div>
            </button>
          </div>
        </div>

        {/* Step 3: Custom Store Name */}
        <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-2 shadow-xs">
          <label className="text-xs font-black text-slate-900 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <span className="h-5 w-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-[11px] font-bold">3</span>
              <span>اسم المنشأة / المحل (يظهر على الأيقونة والفواتير):</span>
            </span>
            <span className="text-[10px] text-slate-500 font-bold">اختياري</span>
          </label>
          <input
            type="text"
            value={customStoreNameInput}
            onChange={(e) => setCustomStoreNameInput(e.target.value)}
            placeholder="مثال: مطعم الأصيل، كافيه بارستا، سوبرماركت الخير..."
            className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-emerald-600 shadow-2xs"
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
            className="w-full py-4 px-4 rounded-2xl bg-gradient-to-l from-emerald-600 via-teal-700 to-slate-900 hover:brightness-110 text-white font-black text-sm flex items-center justify-between shadow-xl transition-all active:scale-98 cursor-pointer border-2 border-emerald-400/50 disabled:opacity-60"
          >
            <div className="flex items-center gap-3 text-right">
              <div className="h-10 w-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Monitor className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-black">
                  {isInstallerDownloading
                    ? 'جاري تجميع وحرق تخصيص العميل في المُسطّب...'
                    : `⚡ تحميل مُسطّب ويندوز المقفول (.EXE)`}
                </div>
                <div className="text-[11px] text-emerald-200 font-bold">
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
            <Download className="h-5 w-5 text-emerald-300 shrink-0" />
          </button>
        </div>

        {/* Step 4: Standalone Files */}
        <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-slate-900">
              ملفات قطاع «{currentActivityTitle}» المستقلة:
            </span>
            <span className="text-[10px] bg-emerald-500/20 text-emerald-800 px-2 py-0.5 rounded-md font-bold">
              جاهز للتشغيل ✓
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
              className="w-full py-2.5 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs flex items-center justify-between shadow-md transition-all active:scale-98 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-right">
                <FileCode className="h-5 w-5 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-xs font-black">
                    {downloadingType === 'pos'
                      ? 'جاري تجهيز ملف الكاشير...'
                      : `1. ملف شاشة الكاشير المستقلة — ${currentActivityTitle}`}
                  </div>
                  <div className="text-[10px] text-slate-300 font-normal">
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
              className="w-full py-2.5 px-3.5 rounded-xl bg-[#0F4C5C] hover:bg-[#0b3946] text-white font-black text-xs flex items-center justify-between shadow-md transition-all active:scale-98 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-right">
                <ShieldCheck className="h-5 w-5 text-teal-200 shrink-0" />
                <div>
                  <div className="text-xs font-black">
                    {downloadingType === 'admin'
                      ? 'جاري تجهيز ملف الإدارة...'
                      : `2. ملف شاشة الإدارة والمالك — ${currentActivityTitle}`}
                  </div>
                  <div className="text-[10px] text-teal-100 font-normal">
                    خاص بالمدير والمالك لمتابعة الحسابات والتقارير والمخزون عن بُعد
                  </div>
                </div>
              </div>
              <Download className="h-4 w-4 text-teal-200 shrink-0" />
            </button>

            {/* 3. Kitchen KDS HTML (For Restaurant, Cafe & Bakery, Patisserie) */}
            {selectedSectorMeta.hasKds && (
              <button
                type="button"
                onClick={() =>
                  onDownload('', `Hesba-Kitchen-KDS-${selectedSectorMeta.code}.html`, 'kds', selectedSector)
                }
                disabled={downloadingType === 'kds'}
                className="w-full py-2.5 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-between shadow-md transition-all active:scale-98 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 text-right">
                  <FileCode className="h-5 w-5 text-slate-950 shrink-0" />
                  <div>
                    <div className="text-xs font-black">
                      {downloadingType === 'kds'
                        ? 'جاري تجهيز ملف المطبخ...'
                        : `3. ملف ${selectedSectorMeta.kdsLabelAr || 'شاشة المطبخ KDS'} — ${currentActivityTitle}`}
                    </div>
                    <div className="text-[10px] text-slate-800 font-bold">
                      خاص بشاشة المطبخ أو البار لاستقبال الطلبات لحظياً من الكاشير
                    </div>
                  </div>
                </div>
                <Download className="h-4 w-4 text-slate-950 shrink-0" />
              </button>
            )}

            {/* 4. Main ZIP Package containing all files for this sector */}
            <button
              type="button"
              onClick={() =>
                onDownload('', `Hesba-POS-APK-Package-${selectedSectorMeta.code}.zip`, 'zip', selectedSector)
              }
              disabled={downloadingType === 'zip'}
              className="w-full py-2.5 px-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs flex items-center justify-between shadow-md transition-all active:scale-98 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-right">
                <FileArchive className="h-5 w-5 shrink-0" />
                <div>
                  <div className="text-xs font-black">
                    {downloadingType === 'zip'
                      ? 'جاري تجهيز وتنزيل الحزمة...'
                      : `حقيبة القطاع الكاملة مضغوطة (.ZIP) — ${currentActivityTitle}`}
                  </div>
                  <div className="text-[10px] text-emerald-100 font-normal">
                    تضم ملفات الكاشير + الإدارة {selectedSectorMeta.hasKds ? '+ المطبخ ' : ''}+ المنظومة الكاملة معاً
                  </div>
                </div>
              </div>
              {downloadedZip ? (
                <CheckCircle2 className="h-5 w-5 text-white shrink-0" />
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
                className="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold text-[11px] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <FileCode className="h-4 w-4 text-slate-900 shrink-0" />
                <span>المنظومة الشاملة (.html)</span>
                {downloadedHtml && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-800" />}
              </button>

              <button
                type="button"
                onClick={() =>
                  onDownload('/pwa-512x512.png', 'Hesba-POS-Icon-512.png', 'icon')
                }
                className="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold text-[11px] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <ImageIcon className="h-4 w-4 text-slate-900 shrink-0" />
                <span>تحميل أيقونة حِسبة</span>
              </button>
            </div>
          </div>
        </div>

        {/* Step 2: Copy Link & Convert */}
        <div className="rounded-xl bg-slate-100 border border-slate-200 p-3.5 space-y-2.5">
          <div className="text-xs font-black text-slate-900">
            الخطوة (2): رفع الحزمة لتحويلها إلى ملف APK
          </div>

          <ol className="text-xs text-slate-800 space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>
              افتح موقع <span className="font-mono font-bold text-slate-900">www.webintoapp.com</span> في متصفحك.
            </li>
            <li>
              اختار <span className="text-slate-900 font-bold">HTML / ZIP</span> وارفع ملف{' '}
              <span className="font-mono text-emerald-800 font-bold">Hesba-POS-APK-Package.zip</span>.
            </li>
            <li>
              اضغط <span className="text-emerald-800 font-bold">Make App</span> لتحميل ملف الـ <span className="font-mono font-bold text-slate-900">.apk</span> على موبايلك.
            </li>
          </ol>

          <div className="flex items-center gap-2 pt-1">
            <div
              dir="ltr"
              className="flex-1 rounded-xl bg-slate-100 border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 select-all text-center"
            >
              {converterUrl}
            </div>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs px-3.5 py-2 transition"
            >
              {copiedUrl ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copiedUrl ? 'تم النسخ!' : 'نسخ الرابط'}</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-100 text-slate-800 font-bold text-xs"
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
      className={`fixed bottom-3 left-3 z-[9990] flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black shadow-2xl border transition-all ${
        isOffline
          ? 'bg-amber-500/95 text-slate-950 border-amber-300'
          : 'bg-emerald-600/95 text-white border-emerald-400'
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
