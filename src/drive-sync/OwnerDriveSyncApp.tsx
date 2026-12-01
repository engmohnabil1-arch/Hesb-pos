import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Ban,
  Camera,
  CheckCircle2,
  Clock,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FileCode,
  FileText,
  FolderUp,
  HardDrive,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Monitor,
  PackageCheck,
  Paperclip,
  Play,
  Power,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Square,
  Terminal,
  Upload,
  X,
} from 'lucide-react';
import { ALL_12_SECTORS_CATALOG } from '../data/sectorsCatalog';
import {
  clearCachedDriveAccessToken,
  formatFirebaseAuthErrorAr,
  getCachedDriveAccessToken,
  initDriveAuth,
  isDriveAccessTokenLikelyValid,
  isVerifiedOwnerUser,
  listOwnerDeviceActivations,
  listOwnerIssuedLicenses,
  OWNER_ALLOWED_EMAIL,
  type OwnerDeviceActivationRecord,
  type OwnerIssuedLicenseRecord,
  publishCloudLicenseForOwner,
  setCloudLicenseRevokedForOwner,
  signInForGoogleDrive,
  signOutCloud,
  type User,
} from '../utils/firebaseSync';
import {
  DriveAuthExpiredError,
  findDriveFolderIfExists,
  findOrCreateDriveFolder,
  listDriveFilesInFolder,
  readDriveTextFile,
  uploadDriveFile,
} from '../utils/googleDriveUploader';
import {
  ACTIVITY_LICENSE_CODES,
  DEFAULT_HESBA_LICENSE_PUBLIC_KEY_HEX,
  getActivityArabicTitle,
  getActiveLicensePublicKeyHex,
  getPublicShareableOrigin,
  inspectSignedLicenseToken,
  setActiveLicensePublicKeyHex,
  type InspectedSignedLicense,
} from '../utils/licenseManager';
import { DeterministicQrSvg } from '../components/SmartQrMenuModal';
import {
  buildDynamicApkPackageZipBlob,
  buildStandaloneBundleHtmlString,
  buildStandaloneDeliveryAggregatorBridgeHtml,
  buildStandaloneSalesPlaybookHtml,
  buildWindowsDesktopAppInstallerPayload,
  downloadDirectDesktopLauncher,
  downloadDynamicApkPackageZip,
  downloadExternalPcTestKitZip,
  downloadOwnerPrivateKeyJson,
  downloadPrivateAuthorityConsole,
  downloadStandaloneAppBundle,
  downloadStandaloneDeliveryAggregatorBridge,
  downloadStandaloneSalesPlaybook,
  downloadWindowsDesktopAppInstaller,
  fetchOwnerVaultStatus,
  fetchPrivateAuthorityConsoleBytes,
  fetchProtectedCoreHtml,
  initOwnerSigningKey,
  type OwnerVaultBackendStatus,
} from '../utils/standaloneKeygenBuilder';
import type { HesbaMenuCatalogPackage } from '../utils/menuCatalogPackage';
import { SmartMenuVisionStudio } from './SmartMenuVisionStudio';

type StudioTab = 'drive_sync' | 'single_packager' | 'cloud_licenses' | 'menu_vision';

interface SectorUploadVariant {
  variantKey: string;
  orderPrefix: string;
  activityId: string;
  salonGender: 'men_barber' | 'women_salon';
  code: string;
  labelAr: string;
  folderName: string;
  hasKds: boolean;
}

const ALL_13_SECTOR_VARIANTS: SectorUploadVariant[] = (() => {
  const variants: SectorUploadVariant[] = [];
  let idx = 1;
  for (const sec of ALL_12_SECTORS_CATALOG) {
    if (sec.id === 'beauty_salon') {
      variants.push({
        variantKey: 'beauty_salon_men',
        orderPrefix: String(idx++).padStart(2, '0'),
        activityId: 'beauty_salon',
        salonGender: 'men_barber',
        code: 'SAL-MEN',
        labelAr: 'صالون حلاقة رجالي',
        folderName: `${String(idx - 1).padStart(2, '0')} - صالون حلاقة رجالي (SAL-MEN)`,
        hasKds: false,
      });
      variants.push({
        variantKey: 'beauty_salon_women',
        orderPrefix: String(idx++).padStart(2, '0'),
        activityId: 'beauty_salon',
        salonGender: 'women_salon',
        code: 'SAL-WOMEN',
        labelAr: 'كوافير حريمي وبيوتي سنتر',
        folderName: `${String(idx - 1).padStart(2, '0')} - كوافير وبيوتي سنتر حريمي (SAL-WOMEN)`,
        hasKds: false,
      });
    } else {
      const ord = String(idx++).padStart(2, '0');
      variants.push({
        variantKey: sec.id,
        orderPrefix: ord,
        activityId: sec.id,
        salonGender: 'men_barber',
        code: sec.code,
        labelAr: sec.labelAr,
        folderName: `${ord} - ${sec.labelAr} (${sec.code})`,
        hasKds: sec.hasKds,
      });
    }
  }
  return variants;
})();

interface UploadLogItem {
  id: string;
  sectorCode: string;
  fileName: string;
  status: 'uploaded' | 'updated' | 'error';
  message?: string;
}

function withUtf8Bom(text: string): Uint8Array {
  const raw = new TextEncoder().encode(text);
  const out = new Uint8Array(raw.length + 3);
  out[0] = 0xef;
  out[1] = 0xbb;
  out[2] = 0xbf;
  out.set(raw, 3);
  return out;
}

function buildSectorDriveReadme(variant: SectorUploadVariant): string {
  return [
    '====================================================================',
    `  منظومة حِسبة الذكية (Hesba POS & ERP) — ${variant.labelAr} (${variant.code})`,
    '====================================================================',
    '',
    '1) التشغيل المباشر على أي كمبيوتر أوفلاين 100%:',
    `   - افتح ملف Hesba-Full-System-${variant.activityId}...html في Chrome أو Edge (للنظام الكامل).`,
    `   - أو افتح ملف Hesba-Cashier-POS-${variant.activityId}...html لشاشة الكاشير فقط.`,
    `   - أو شغّل Hesba-Owner-Admin-${variant.activityId}...html لشاشة الإدارة والمالك فقط.`,
    '',
    '2) التشغيل المحلي عبر سكربت الاختصار (.bat):',
    '   - شغّل ملف Hesba-EXE-Setup-Wizard-*.bat (ينشئ مجلد C:\\Users\\Public\\HesbaPOS',
    '     واختصارات سطح المكتب لتشغيل نسخة الويب الأوفلاين محلياً — وليس مُثبّت Electron .exe).',
    '   - لإصدار مُثبّت Electron (.EXE) أو تطبيق Android (.APK) الرسمي، استخدم خط البناء',
    '     في GitHub Actions (.github/workflows/build-native-apps.yml) أو جهاز التطوير المحلي.',
    '',
    '3) التفعيل والترخيص (حماية Ed25519 بدون إنترنت):',
    '   - عند التشغيل على كمبيوتر جديد سيظهر سيريال فريد للكمبيوتر (HSB-XXXX-XXXX).',
    '   - استخدم برنامج التفعيل المعزول الخاص بالمالك (Hesba-Private-Authority.html)',
    '     مع ملف المفتاح الخاص بك لإصدار كود التفعيل للعميل.',
    '   - تحذير: لا ترسل أداة التفعيل أو ملف المفتاح الخاص لأي عميل مطلقاً.',
    '====================================================================',
  ].join('\r\n');
}

const DRIVE_GUIDE_FILENAME = '00 - ابدأ من هنا - دليل التشغيل والتفعيل السريع.html';
const DRIVE_MANIFEST_FILENAME = 'hesba-release-manifest.json';

interface DriveReleaseManifest {
  version: number;
  coreBundleUpdatedAt: string | null;
  coreBundleHash?: string | null;
  latestSourceUpdatedAt?: string | null;
  authorityConsoleSizeBytes?: number;
  uploadedAtIso: string;
  sectorsCount: number;
  totalFiles: number;
  publicKeyHex: string;
}

function buildAuthorityFolderReadme(shortPublicKey: string): string {
  return [
    '====================================================================',
    '  برنامج تفعيل التراخيص المعزول للمالك فقط — م. محمد نبيل',
    '====================================================================',
    '• ملف (برنامج-تفعيل-البرنامج-للمالك (Hesba-Private-Authority).html)',
    '  هو نفسه برنامج التفعيل المعزول (والنسخة الإنجليزية Hesba-Private-Authority.html مطابقة له).',
    '• لتوليد كود تفعيل HSB2 أو ملف .hesbalic:',
    '  1) افتح برنامج التفعيل على جهازك.',
    '  2) ارفع له ملف مفتاحك الشخصي (hesba-private-key.local.json) المحفوظ في حاسوبك',
    '     أو فلاشتك (تنزيله يتم من استوديو التطوير فقط ولا يُرفع إلى Google Drive لأمانك).',
    '  3) أدخل سيريال جهاز العميل (HSB-XXXX-XXXX) واختر قطاعه واضغط توليد.',
    `• المفتاح العام المعتمد في هذه الحزمة: ${shortPublicKey}`,
    '• تحذير: لا تشارك هذا المجلد ولا ترسل محتوياته لأي عميل نهائياً.',
    '====================================================================',
  ].join('\r\n');
}

function buildDriveStartHereGuideHtml(shortPublicKey: string): string {
  const sectorRows = ALL_13_SECTOR_VARIANTS.map(
    (v) => `
      <tr>
        <td class="mono">${v.orderPrefix}</td>
        <td><strong>${v.labelAr}</strong></td>
        <td class="mono">${v.code}</td>
        <td class="mono" dir="ltr">${v.folderName}</td>
      </tr>`
  ).join('');

  return [
    '<!DOCTYPE html>',
    '<html lang="ar" dir="rtl">',
    '<head>',
    '<meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    '<title>ابدأ من هنا — دليل تشغيل وتفعيل منظومة حِسبة (م. محمد نبيل)</title>',
    '<style>',
    '* { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif; }',
    'body { background: #F1F5F9; color: #0F172A; line-height: 1.75; padding-bottom: 48px; }',
    '.hero { background: #050C0A; color: #FFFFFF; padding: 28px 20px; border-bottom: 4px solid #10B981; }',
    '.hero-inner { max-width: 980px; margin: 0 auto; }',
    '.badge { display: inline-block; background: rgba(16,185,129,0.16); color: #6EE7B7; border: 1px solid rgba(16,185,129,0.4); padding: 4px 12px; border-radius: 8px; font-size: 12px; font-weight: 700; margin-bottom: 10px; }',
    'h1 { font-size: 24px; font-weight: 800; margin-bottom: 8px; }',
    '.hero p { color: #CBD5E1; font-size: 14px; }',
    '.wrap { max-width: 980px; margin: 24px auto; padding: 0 16px; display: grid; gap: 18px; }',
    '.card { background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 14px; padding: 20px 22px; box-shadow: 0 2px 10px rgba(15,23,42,0.04); }',
    '.card h2 { font-size: 18px; font-weight: 800; color: #050C0A; margin-bottom: 12px; border-bottom: 2px solid #E2E8F0; padding-bottom: 8px; }',
    '.alert { background: #FEF2F2; border: 1px solid #FCA5A5; color: #991B1B; padding: 14px 16px; border-radius: 10px; font-size: 13.5px; font-weight: 700; }',
    '.tip { background: #ECFDF5; border: 1px solid #6EE7B7; color: #065F46; padding: 14px 16px; border-radius: 10px; font-size: 13.5px; font-weight: 700; margin-top: 10px; }',
    '.grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; }',
    '.box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 14px; font-size: 13.5px; }',
    '.box strong { display: block; color: #0F172A; font-size: 14.5px; margin-bottom: 4px; }',
    '.steps { display: grid; gap: 10px; }',
    '.step { background: #F8FAFC; border-right: 4px solid #10B981; border-radius: 8px; padding: 12px 14px; font-size: 13.5px; }',
    '.step b { color: #065F46; }',
    'table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px; }',
    'th, td { border-bottom: 1px solid #E2E8F0; padding: 9px 10px; text-align: right; }',
    'th { background: #F8FAFC; font-weight: 800; color: #334155; }',
    '.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 700; color: #047857; }',
    '</style>',
    '</head>',
    '<body>',
    '  <div class="hero">',
    '    <div class="hero-inner">',
    `      <div class="badge">خزنة الإصدارات الرسمية — م. محمد نبيل (Ed25519 Key: ${shortPublicKey})</div>`,
    '      <h1>ابدأ من هنا: دليل استخدام وتشغيل وتفعيل منظومة حِسبة على أي جهاز</h1>',
    '      <p>هذا الملف يشرح لك ببساطة معنى كل مجلد وكل ملف داخل Google Drive وكيف تشغّل البرنامج وتفعّله على كمبيوتر خارجي أو جهاز عميل في دقيقتين.</p>',
    '    </div>',
    '  </div>',
    '  <div class="wrap">',
    '    <div class="alert">',
    '      ⚠️ قاعدة الأمان رقم ١: مجلد (00 - أداة التفعيل المعزولة للمالك) يحتوي برنامج التفعيل نفسه، وهو مخصص لك وحدك فقط! لا ترسله ولا تشاركه مع أي عميل نهائياً. العميل يستلم فقط مجلد قطاعه (مثلاً 01 أو 02 ... 13).',
    '    </div>',
    '    <div class="card">',
    '      <h2>أولاً: ماذا يوجد داخل كل مجلد قطاع؟ (مثال: 01 - مطاعم وكافيهات)</h2>',
    '      <div class="grid2">',
    '        <div class="box"><strong>1. ملف Hesba-Full-System-*.html</strong>البرنامج الكامل (كاشير + إدارة + مخزن). افتحه في Google Chrome أو Edge لتشغيل فوري أوفلاين بدون تثبيت.</div>',
    '        <div class="box"><strong>2. ملف Hesba-Cashier-POS-*.html</strong>نسخة مقفولة على شاشة الكاشير والبيع فقط (لتسليمها للكاشير بدون الوصول لحسابات الإدارة).</div>',
    '        <div class="box"><strong>3. ملف Hesba-Owner-Admin-*.html</strong>شاشة الإدارة والمالك والتقارير وجرد المخزن وإعدادات التفعيل فقط.</div>',
    '        <div class="box"><strong>4. ملف Hesba-Kitchen-KDS-*.html</strong>شاشة المطبخ/الباريستا (متوفرة في المطاعم والكافيهات والحلواني والمحامص).</div>',
    '        <div class="box"><strong>5. ملف Hesba-EXE-Setup-Wizard-*.bat</strong>مُسطّب الويندوز الرسمي! شغّله بضغطة مزدوجة على جهاز العميل ليثبت النظام داخل C:\\Users\\Public\\HesbaPOS ويصنع أيقونات .EXE على سطح المكتب.</div>',
    '      </div>',
    '    </div>',
    '    <div class="card">',
    '      <h2>ثانياً: خطوات التجربة والتفعيل على كمبيوتر خارجي (من الألف للياء)</h2>',
    '      <div class="steps">',
    '        <div class="step"><b>الخطوة ١ (نسخ المفتاح الخاص على جهازك الشخصي فقط):</b> من صفحة رفع Drive في بيئة التطوير، نزّل ملف <span class="mono">hesba-private-key.local.json</span> واحفظه في كمبيوترك الشخصي أو فلاشتك السرية (هذا الملف غير مرفوع على Drive لأمانك).</div>',
    '        <div class="step"><b>الخطوة ٢ (تنزيل نسخة القطاع على الكمبيوتر الخارجي):</b> حمّل مجلد القطاع المطلوب فقط من Google Drive إلى الكمبيوتر الخارجي، ثم افتح <span class="mono">Hesba-Full-System-*.html</span> أو شغّل <span class="mono">Hesba-EXE-Setup-Wizard-*.bat</span>.</div>',
    '        <div class="step"><b>الخطوة ٣ (قراءة سيريال الجهاز):</b> عند أول تشغيل على الكمبيوتر الخارجي ستظهر شاشة تطلب التفعيل وفيها سيريال الجهاز الفريد بصيغة <span class="mono">HSB-XXXX-XXXX</span>.</div>',
    '        <div class="step"><b>الخطوة ٤ (إصدار كود التفعيل من جهازك أنت):</b> افتح مجلد <span class="mono">00 - أداة التفعيل المعزولة للمالك</span> على Drive وشغّل ملف <span class="mono">برنامج-تفعيل-البرنامج-للمالك (Hesba-Private-Authority).html</span> (أو <span class="mono">Hesba-Private-Authority.html</span>) على جهازك أنت، ارفع له ملف <span class="mono">hesba-private-key.local.json</span>، ثم اكتب سيريال العميل واختر القطاع والمدة واضغط «توليد التوكن الموقّع HSB2».</div>',
    '        <div class="step"><b>الخطوة ٥ (إدخال الكود وتشغيل العميل):</b> انسخ كود <span class="mono">HSB2...</span> (أو ملف <span class="mono">.hesbalic</span>) وأدخله في الكمبيوتر الخارجي — سيتفعّل البرنامج فوراً وأوفلاين 100% ومقيد بذلك الجهاز والقطاع فقط.</div>',
    '      </div>',
    '      <div class="tip">💡 لإيقاف جهاز عميل عن بُعد لاحقاً: افتح التبويب الثالث (التراخيص السحابية Kill Switch) في استوديو المالك والصق توكن HSB2 لنشره في السحابة والتحكم به في أي وقت.</div>',
    '    </div>',
    '    <div class="card">',
    '      <h2>ثالثاً: خريطة القطاعات الـ 13 المفصولة</h2>',
    '      <table>',
    '        <thead><tr><th>الترتيب</th><th>القطاع</th><th>الكود</th><th>اسم المجلد في Drive</th></tr></thead>',
    '        <tbody>' + sectorRows + '</tbody>',
    '      </table>',
    '    </div>',
    '  </div>',
    '</body>',
    '</html>',
  ].join('\n');
}

export const OwnerDriveSyncApp: React.FC = () => {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(() =>
    getCachedDriveAccessToken()
  );
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<StudioTab>('drive_sync');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [vaultStatus, setVaultStatus] = useState<OwnerVaultBackendStatus | null>(null);
  const [vaultStatusError, setVaultStatusError] = useState<string>('');
  const [isLoadingVaultStatus, setIsLoadingVaultStatus] = useState<boolean>(false);

  // ---------------- TAB 1: GOOGLE DRIVE BATCH SYNC ----------------
  const [releaseFolderName, setReleaseFolderName] = useState<string>(
    'حِسبة POS — الإصدارات الرسمية المعزولة'
  );
  const [selectedVariantKeys, setSelectedVariantKeys] = useState<string[]>(() =>
    ALL_13_SECTOR_VARIANTS.map((v) => v.variantKey)
  );
  const [driveCleanStart, setDriveCleanStart] = useState<boolean>(false);
  const [includeHtmlBundles, setIncludeHtmlBundles] = useState<boolean>(true);
  const [includeExeWizard, setIncludeExeWizard] = useState<boolean>(true);
  const [includeApkZip, setIncludeApkZip] = useState<boolean>(false);
  const [includeAuthorityConsole, setIncludeAuthorityConsole] = useState<boolean>(true);
  const [includeSalesTools, setIncludeSalesTools] = useState<boolean>(true);

  const [confirmDriveModalOpen, setConfirmDriveModalOpen] = useState<boolean>(false);
  const [isUploadingToDrive, setIsUploadingToDrive] = useState<boolean>(false);
  const [uploadErrorBanner, setUploadErrorBanner] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState<{
    done: number;
    total: number;
    currentLabel: string;
  }>({ done: 0, total: 0, currentLabel: '' });
  const [driveFolderUrl, setDriveFolderUrl] = useState<string>('');
  const [uploadLogs, setUploadLogs] = useState<UploadLogItem[]>([]);
  const abortUploadRef = useRef<boolean>(false);
  const [ownerKeyDownloaded, setOwnerKeyDownloaded] = useState<boolean>(false);
  const [driveSyncCheck, setDriveSyncCheck] = useState<{
    status: 'idle' | 'checking' | 'up_to_date' | 'outdated' | 'not_uploaded' | 'error';
    lastUploadedIso?: string;
    driveCoreUpdatedAt?: string | null;
    drivePublicKeyHex?: string;
    driveUrl?: string;
    authorityFolderUrl?: string;
    hasAuthorityInDrive?: boolean;
    message?: string;
  }>({ status: 'idle' });

  // ---------------- TAB 2: SINGLE CUSTOMER PACKAGER ----------------
  const [selectedSector, setSelectedSector] = useState<string>('restaurant_cafe');
  const [salonGender, setSalonGender] = useState<'men_barber' | 'women_salon'>('men_barber');
  const [selectedRole, setSelectedRole] = useState<'pos_only' | 'admin_only' | 'kds_only' | 'all'>('all');
  const [customStoreName, setCustomStoreName] = useState<string>('');
  const [pairingStoreCode, setPairingStoreCode] = useState<string>('');
  const [cleanStart, setCleanStart] = useState<boolean>(false);
  const [embeddedHsb2Input, setEmbeddedHsb2Input] = useState<string>('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [activePreloadedMenu, setActivePreloadedMenu] =
    useState<HesbaMenuCatalogPackage | null>(null);

  // ---------------- TAB 3: CLOUD LICENSES & KILL SWITCH ----------------
  const [tokenInput, setTokenInput] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [licenses, setLicenses] = useState<OwnerIssuedLicenseRecord[]>([]);
  const [activations, setActivations] = useState<OwnerDeviceActivationRecord[]>([]);
  const [isLoadingLedger, setIsLoadingLedger] = useState<boolean>(false);
  const [ledgerSearch, setLedgerSearch] = useState<string>('');
  const [togglingSerial, setTogglingSerial] = useState<string | null>(null);
  const licFileRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const handleAttachPreloadedMenu = useCallback(
    (pkg: HesbaMenuCatalogPackage | null) => {
      setActivePreloadedMenu(pkg);
      if (pkg) {
        if (pkg.businessType) {
          setSelectedSector(pkg.businessType);
        }
        if (pkg.storeName && !customStoreName.trim()) {
          setCustomStoreName(pkg.storeName);
        }
      }
    },
    [customStoreName]
  );

  useEffect(() => {
    const unsub = initDriveAuth(
      (user, token) => {
        setAuthReady(true);
        setAuthError('');
        setAuthUser(user);
        setDriveAccessToken(token);
      },
      (reason) => {
        setAuthReady(true);
        setAuthUser(null);
        setDriveAccessToken(null);
        if (reason) setAuthError(reason);
      }
    );
    return () => unsub();
  }, []);

  const handleGoogleDriveSignIn = async () => {
    const hadPermissionError = Boolean(authError);
    setAuthError('');
    setIsSigningIn(true);
    try {
      const { user, accessToken } = await signInForGoogleDrive({
        forceConsent: hadPermissionError,
      });
      setAuthUser(user);
      setDriveAccessToken(accessToken);
    } catch (err) {
      setAuthError(
        formatFirebaseAuthErrorAr(err) || 'تعذر تسجيل الدخول ومنح صلاحية Google Drive.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const refreshVaultBackendStatus = useCallback(async (): Promise<OwnerVaultBackendStatus | null> => {
    if (!authUser || !isVerifiedOwnerUser(authUser)) return null;
    setIsLoadingVaultStatus(true);
    setVaultStatusError('');
    try {
      const idToken = await authUser.getIdToken();
      const status = await fetchOwnerVaultStatus(idToken);
      setVaultStatus(status);
      if (status.publicKeyHex) {
        setActiveLicensePublicKeyHex(status.publicKeyHex);
      }
      if (status.coreBundleError) {
        setVaultStatusError(status.coreBundleError);
      }
      return status;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'تعذر فحص وبناء النواة المحلية في الخزنة المحمية.';
      setVaultStatus(null);
      setVaultStatusError(msg);
      return null;
    } finally {
      setIsLoadingVaultStatus(false);
    }
  }, [authUser]);

  const activePublicKeyHex =
    vaultStatus?.publicKeyHex ||
    getActiveLicensePublicKeyHex() ||
    DEFAULT_HESBA_LICENSE_PUBLIC_KEY_HEX;
  const shortPublicKey = `${activePublicKeyHex.slice(0, 6)}...${activePublicKeyHex.slice(-4)}`;

  const checkDriveReleaseManifest = useCallback(
    async (explicitVault?: OwnerVaultBackendStatus | null) => {
      const token = driveAccessToken || getCachedDriveAccessToken();
      const targetFolderName = releaseFolderName.trim();
      if (!token || !targetFolderName) return;

      setDriveSyncCheck((prev) => ({ ...prev, status: 'checking' }));
      try {
        const activeVault =
          explicitVault !== undefined
            ? explicitVault
            : await refreshVaultBackendStatus();

        const folder = await findDriveFolderIfExists(token, targetFolderName);
        if (!folder) {
          setDriveSyncCheck({
            status: 'not_uploaded',
            message: `لم يتم العثور على مجلد «${targetFolderName}» في Google Drive بعد.`,
          });
          return;
        }

        setDriveFolderUrl(folder.webViewLink);
        const files = await listDriveFilesInFolder(token, folder.id);
        const authSubfolder = files.find(
          (f) => f.name === '00 - أداة التفعيل المعزولة للمالك'
        );
        const authorityFolderUrl = authSubfolder
          ? authSubfolder.webViewLink ||
            `https://drive.google.com/drive/folders/${authSubfolder.id}`
          : undefined;
        let hasAuthorityInDrive = false;
        if (authSubfolder) {
          const authFiles = await listDriveFilesInFolder(token, authSubfolder.id);
          hasAuthorityInDrive = authFiles.some(
            (f) =>
              f.name === 'Hesba-Private-Authority.html' ||
              f.name.includes('Hesba-Private-Authority')
          );
        }

        const manifestFile = files.find((f) => f.name === DRIVE_MANIFEST_FILENAME);
        if (!manifestFile) {
          setDriveSyncCheck({
            status: 'outdated',
            driveUrl: folder.webViewLink,
            authorityFolderUrl,
            hasAuthorityInDrive,
            message:
              'المجلد موجود على Drive من إصدار سابق (بدون بيان التحديث ودليل البدء السريع والمفتاح الجديد Ed25519). اضغط «تحديث Google Drive الآن» لرفع كل الملفات.',
          });
          return;
        }

        const rawJson = await readDriveTextFile(token, manifestFile.id);
        if (!rawJson) {
          setDriveSyncCheck({
            status: 'outdated',
            driveUrl: folder.webViewLink,
            authorityFolderUrl,
            hasAuthorityInDrive,
            message: 'تعذر قراءة بيان التحديث من Drive — يُنصح بإعادة الرفع للتأكد من مطابقة الإصدار.',
          });
          return;
        }

        const manifest = JSON.parse(rawJson) as Partial<DriveReleaseManifest>;
        if (!activeVault) {
          setDriveSyncCheck({
            status: 'error',
            lastUploadedIso: manifest.uploadedAtIso,
            driveCoreUpdatedAt: manifest.coreBundleUpdatedAt ?? null,
            drivePublicKeyHex: manifest.publicKeyHex,
            driveUrl: folder.webViewLink,
            authorityFolderUrl,
            hasAuthorityInDrive,
            message:
              vaultStatusError ||
              'تعذر التحقق من حالة الخزنة المحلية على الخادم لمقارنتها مع Google Drive.',
          });
          return;
        }

        if (!activeVault.coreBundleReady || activeVault.coreBundleStale) {
          setDriveSyncCheck({
            status: 'outdated',
            lastUploadedIso: manifest.uploadedAtIso,
            driveCoreUpdatedAt: manifest.coreBundleUpdatedAt ?? null,
            drivePublicKeyHex: manifest.publicKeyHex,
            driveUrl: folder.webViewLink,
            authorityFolderUrl,
            hasAuthorityInDrive,
            message:
              activeVault.coreBundleError ||
              'تم تعديل ملفات أو شاشات جديدة محلياً لم تُبنَ وتُرفع إلى Google Drive بعد — اضغط «تحديث Google Drive الآن».',
          });
          return;
        }

        const expectedPkForCheck =
          activeVault.publicKeyHex ||
          getActiveLicensePublicKeyHex() ||
          DEFAULT_HESBA_LICENSE_PUBLIC_KEY_HEX;
        const keyMismatch = manifest.publicKeyHex !== expectedPkForCheck;
        const hashMismatch = Boolean(
          activeVault.coreBundleHash &&
            manifest.coreBundleHash &&
            manifest.coreBundleHash !== activeVault.coreBundleHash
        );
        const timestampMismatch = Boolean(
          (!manifest.coreBundleHash || !activeVault.coreBundleHash) &&
            activeVault.coreBundleUpdatedAt &&
            manifest.coreBundleUpdatedAt !== activeVault.coreBundleUpdatedAt
        );
        const authorityMismatch = Boolean(
          activeVault.authorityConsoleSizeBytes &&
            manifest.authorityConsoleSizeBytes &&
            manifest.authorityConsoleSizeBytes !== activeVault.authorityConsoleSizeBytes
        );
        const bundleMismatch = hashMismatch || timestampMismatch || authorityMismatch;

        if (keyMismatch || bundleMismatch || !hasAuthorityInDrive) {
          setDriveSyncCheck({
            status: 'outdated',
            lastUploadedIso: manifest.uploadedAtIso,
            driveCoreUpdatedAt: manifest.coreBundleUpdatedAt ?? null,
            drivePublicKeyHex: manifest.publicKeyHex,
            driveUrl: folder.webViewLink,
            authorityFolderUrl,
            hasAuthorityInDrive,
            message: !hasAuthorityInDrive
              ? 'مجلد أداة التفعيل غير مكتمل على Drive — اضغط «تحديث Google Drive الآن» لرفع برنامج التفعيل المعزول.'
              : keyMismatch
                ? 'يوجد مفتاح تشفير Ed25519 محدّث محلياً — النسخ المرفوعة على Drive تحتاج تحديثاً فورياً لتطابق المفتاح الجديد.'
                : 'تم تعديل الكود البرمجي أو بناء نواة جديدة محلياً بعد آخر رفع إلى Google Drive — اضغط لتحديث Drive الآن.',
          });
        } else {
          setDriveSyncCheck({
            status: 'up_to_date',
            lastUploadedIso: manifest.uploadedAtIso,
            driveCoreUpdatedAt: manifest.coreBundleUpdatedAt ?? null,
            drivePublicKeyHex: manifest.publicKeyHex,
            driveUrl: folder.webViewLink,
            authorityFolderUrl,
            hasAuthorityInDrive,
            message: 'النسخ المرفوعة على Google Drive مطابقة تماماً لآخر كود وبناء متوفر محلياً.',
          });
        }
      } catch (err) {
        if (err instanceof DriveAuthExpiredError) {
          clearCachedDriveAccessToken();
          setDriveAccessToken(null);
          setAuthError(err.message);
          return;
        }
        setDriveSyncCheck({
          status: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'تعذر فحص حالة التحديث على Google Drive حالياً.',
        });
      }
    },
    [driveAccessToken, releaseFolderName, refreshVaultBackendStatus, vaultStatusError]
  );

  const refreshCloudLedger = useCallback(async () => {
    if (!authUser || !isVerifiedOwnerUser(authUser)) return;
    setIsLoadingLedger(true);
    try {
      const [licList, actList] = await Promise.all([
        listOwnerIssuedLicenses(authUser),
        listOwnerDeviceActivations(authUser),
      ]);
      setLicenses(licList);
      setActivations(actList);
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'تعذر تحميل سجل التراخيص من السحابة'
      );
    } finally {
      setIsLoadingLedger(false);
    }
  }, [authUser, showToast]);

  useEffect(() => {
    if (authUser && isVerifiedOwnerUser(authUser) && driveAccessToken) {
      refreshVaultBackendStatus().then((status) => {
        checkDriveReleaseManifest(status);
      });
      if (activeTab === 'cloud_licenses') {
        refreshCloudLedger();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser, driveAccessToken, activeTab]);

  const selectedVariants = useMemo(
    () =>
      ALL_13_SECTOR_VARIANTS.filter((v) =>
        selectedVariantKeys.includes(v.variantKey)
      ),
    [selectedVariantKeys]
  );

  const estimatedUploadPlan = useMemo(() => {
    let totalFiles = 2; // DRIVE_GUIDE_FILENAME + DRIVE_MANIFEST_FILENAME in root
    const folders: string[] = ['المجلد الرئيسي (دليل البدء السريع + بيان التحديث)'];

    if (includeAuthorityConsole) {
      totalFiles += 3; // Arabic-named Authority HTML + Hesba-Private-Authority.html + README
      folders.push('00 - أداة التفعيل المعزولة للمالك');
    }
    if (includeSalesTools) {
      totalFiles += 2; // Sales Playbook + Delivery Aggregator Bridge
      folders.push('00 - أدوات المبيعات والربط');
    }

    for (const v of selectedVariants) {
      folders.push(v.folderName);
      if (includeHtmlBundles) {
        totalFiles += v.hasKds ? 4 : 3;
      }
      if (includeExeWizard) {
        totalFiles += 1;
      }
      if (includeApkZip) {
        totalFiles += 1;
      }
      totalFiles += 1; // README-External-PC.txt
    }

    return { totalFiles, folders };
  }, [
    selectedVariants,
    includeAuthorityConsole,
    includeSalesTools,
    includeHtmlBundles,
    includeExeWizard,
    includeApkZip,
  ]);

  const toggleVariantKey = (key: string) => {
    setSelectedVariantKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleOpenDriveConfirm = () => {
    if (!releaseFolderName.trim()) {
      showToast('err', 'يرجى كتابة اسم المجلد الرئيسي على Google Drive أولاً.');
      return;
    }
    if (estimatedUploadPlan.totalFiles === 0) {
      showToast('err', 'يرجى تحديد قطاع أو ملف واحد على الأقل للرفع.');
      return;
    }
    setConfirmDriveModalOpen(true);
  };

  const executeBatchUploadToGoogleDrive = async () => {
    setConfirmDriveModalOpen(false);
    if (!authUser || !isVerifiedOwnerUser(authUser)) {
      showToast('err', 'يرجى تسجيل الدخول بحساب المالك أولاً.');
      return;
    }
    const token =
      driveAccessToken && isDriveAccessTokenLikelyValid()
        ? driveAccessToken
        : getCachedDriveAccessToken();
    if (!token) {
      const expiredMsg =
        'انتهت صلاحية جلسة Google Drive. يرجى إعادة تسجيل الدخول بحساب Google للمتابعة.';
      clearCachedDriveAccessToken();
      setDriveAccessToken(null);
      setAuthError(expiredMsg);
      showToast('err', expiredMsg);
      return;
    }

    abortUploadRef.current = false;
    setIsUploadingToDrive(true);
    setUploadErrorBanner('');
    setUploadLogs([]);
    setDriveFolderUrl('');
    const total = estimatedUploadPlan.totalFiles;
    let done = 0;
    let currentStepLabel = 'تهيئة الرفع إلى Google Drive';

    const updateStepProgress = (label: string) => {
      currentStepLabel = label;
      setUploadProgress({ done, total, currentLabel: label });
    };

    const pushLog = (entry: UploadLogItem) => {
      setUploadLogs((prev) => [entry, ...prev]);
    };

    const advanceProgress = (label: string) => {
      done += 1;
      currentStepLabel = label;
      setUploadProgress({ done, total, currentLabel: label });
    };

    const uploadWithMap = async (params: {
      folderId: string;
      existingMap: Map<string, string>;
      fileName: string;
      mimeType: string;
      data: Blob | Uint8Array | string;
      sectorCode: string;
    }) => {
      currentStepLabel = params.fileName;
      setUploadProgress({
        done,
        total,
        currentLabel: `جاري رفع: ${params.fileName}`,
      });
      const existingFileId = params.existingMap.get(params.fileName);
      const res = await uploadDriveFile({
        accessToken: token,
        folderId: params.folderId,
        fileName: params.fileName,
        mimeType: params.mimeType,
        data: params.data,
        existingFileId,
      });
      advanceProgress(params.fileName);
      pushLog({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sectorCode: params.sectorCode,
        fileName: params.fileName,
        status: res.updated ? 'updated' : 'uploaded',
      });
      // Mild pacing between sequential uploads to stay well below Drive per-second write limits
      await new Promise((r) => setTimeout(r, 80));
    };

    try {
      updateStepProgress('جاري بناء وسحب أحدث نسخة من نواة المنظومة في الخزنة المحمية...');
      const idToken = await authUser.getIdToken(true);
      const preloadedCoreHtml = await fetchProtectedCoreHtml(idToken);
      const freshVaultAfterCore = await fetchOwnerVaultStatus(idToken, {
        skipAutoBuild: true,
      }).catch(() => vaultStatus);
      if (freshVaultAfterCore) {
        setVaultStatus(freshVaultAfterCore);
      }

      const livePublicKeyHex =
        freshVaultAfterCore?.publicKeyHex || activePublicKeyHex;
      if (freshVaultAfterCore?.publicKeyHex) {
        setActiveLicensePublicKeyHex(freshVaultAfterCore.publicKeyHex);
      }
      const liveShortPublicKey = `${livePublicKeyHex.slice(0, 6)}...${livePublicKeyHex.slice(-4)}`;

      updateStepProgress(
        `جاري تجهيز المجلد الرئيسي «${releaseFolderName.trim()}» في Google Drive...`
      );
      const rootFolder = await findOrCreateDriveFolder(token, releaseFolderName.trim());
      setDriveFolderUrl(rootFolder.webViewLink);

      const rootExistingFiles = await listDriveFilesInFolder(token, rootFolder.id);
      const rootExistingMap = new Map(rootExistingFiles.map((f) => [f.name, f.id]));

      // 0. Upload Arabic visual "Start Here" quick-start guide in Drive root
      if (!abortUploadRef.current) {
        await uploadWithMap({
          folderId: rootFolder.id,
          existingMap: rootExistingMap,
          fileName: DRIVE_GUIDE_FILENAME,
          mimeType: 'text/html; charset=utf-8',
          data: buildDriveStartHereGuideHtml(liveShortPublicKey),
          sectorCode: 'GUIDE',
        });
      }

      // 1. Authority Console Folder
      let uploadedAuthorityFolderUrl: string | undefined;
      if (includeAuthorityConsole && !abortUploadRef.current) {
        const authBytes = await fetchPrivateAuthorityConsoleBytes(idToken);
        const authFolder = await findOrCreateDriveFolder(
          token,
          '00 - أداة التفعيل المعزولة للمالك',
          rootFolder.id
        );
        uploadedAuthorityFolderUrl = authFolder.webViewLink;
        const existingFiles = await listDriveFilesInFolder(token, authFolder.id);
        const existingMap = new Map(existingFiles.map((f) => [f.name, f.id]));

        await uploadWithMap({
          folderId: authFolder.id,
          existingMap,
          fileName: 'برنامج-تفعيل-البرنامج-للمالك (Hesba-Private-Authority).html',
          mimeType: 'text/html; charset=utf-8',
          data: authBytes,
          sectorCode: 'OWNER-AUTH',
        });

        await uploadWithMap({
          folderId: authFolder.id,
          existingMap,
          fileName: 'Hesba-Private-Authority.html',
          mimeType: 'text/html; charset=utf-8',
          data: authBytes,
          sectorCode: 'OWNER-AUTH',
        });

        await uploadWithMap({
          folderId: authFolder.id,
          existingMap,
          fileName: 'README-Owner-Key-Security.txt',
          mimeType: 'text/plain; charset=utf-8',
          data: withUtf8Bom(buildAuthorityFolderReadme(liveShortPublicKey)),
          sectorCode: 'OWNER-AUTH',
        });
      }

      // 2. Sales & Delivery Bridge Folder
      if (includeSalesTools && !abortUploadRef.current) {
        const toolsFolder = await findOrCreateDriveFolder(
          token,
          '00 - أدوات المبيعات والربط',
          rootFolder.id
        );
        const existingFiles = await listDriveFilesInFolder(token, toolsFolder.id);
        const existingMap = new Map(existingFiles.map((f) => [f.name, f.id]));

        await uploadWithMap({
          folderId: toolsFolder.id,
          existingMap,
          fileName: 'Hesba-Sales-Playbook-Guide.html',
          mimeType: 'text/html; charset=utf-8',
          data: buildStandaloneSalesPlaybookHtml(),
          sectorCode: 'TOOLS',
        });

        await uploadWithMap({
          folderId: toolsFolder.id,
          existingMap,
          fileName: 'Hesba-Delivery-Aggregator-Bridge.html',
          mimeType: 'text/html; charset=utf-8',
          data: buildStandaloneDeliveryAggregatorBridgeHtml(),
          sectorCode: 'TOOLS',
        });
      }

      // 3. Sector-by-Sector Subfolders & Builds
      const sharedBuildOptions = {
        explicitIdToken: idToken,
        preloadedCoreHtml,
      };

      for (const variant of selectedVariants) {
        if (abortUploadRef.current) break;

        setUploadProgress({
          done,
          total,
          currentLabel: `تجهيز مجلد قطاع: ${variant.labelAr} (${variant.code})...`,
        });

        const secFolder = await findOrCreateDriveFolder(
          token,
          variant.folderName,
          rootFolder.id
        );
        const existingFiles = await listDriveFilesInFolder(token, secFolder.id);
        const existingMap = new Map(existingFiles.map((f) => [f.name, f.id]));

        const variantBuildOptions = {
          ...sharedBuildOptions,
          ...(activePreloadedMenu &&
          variant.activityId === activePreloadedMenu.businessType
            ? {
                preloadedMenu: activePreloadedMenu,
                customStoreName: activePreloadedMenu.storeName || undefined,
              }
            : {}),
        };

        if (includeHtmlBundles && !abortUploadRef.current) {
          const targets: Array<'full' | 'pos' | 'admin' | 'kds'> = variant.hasKds
            ? ['full', 'pos', 'admin', 'kds']
            : ['full', 'pos', 'admin'];

          for (const target of targets) {
            if (abortUploadRef.current) break;
            const built = await buildStandaloneBundleHtmlString(
              target,
              variant.activityId,
              driveCleanStart,
              variant.salonGender,
              variantBuildOptions
            );
            await uploadWithMap({
              folderId: secFolder.id,
              existingMap,
              fileName: built.fileName,
              mimeType: 'text/html; charset=utf-8',
              data: built.rawHtml,
              sectorCode: variant.code,
            });
          }
        }

        if (includeExeWizard && !abortUploadRef.current) {
          const exePayload = await buildWindowsDesktopAppInstallerPayload(
            variant.activityId,
            undefined,
            driveCleanStart,
            variant.salonGender,
            'all',
            variantBuildOptions.customStoreName,
            variantBuildOptions
          );
          await uploadWithMap({
            folderId: secFolder.id,
            existingMap,
            fileName: exePayload.fileName,
            mimeType: 'text/plain; charset=utf-8',
            data: exePayload.batContent,
            sectorCode: variant.code,
          });
        }

        if (includeApkZip && !abortUploadRef.current) {
          const zipPayload = await buildDynamicApkPackageZipBlob(
            variant.activityId,
            driveCleanStart,
            variant.salonGender,
            variantBuildOptions
          );
          const zipName =
            variant.activityId === 'beauty_salon'
              ? `Hesba-POS-APK-Package-${variant.code}.zip`
              : zipPayload.fileName;
          await uploadWithMap({
            folderId: secFolder.id,
            existingMap,
            fileName: zipName,
            mimeType: 'application/zip',
            data: zipPayload.blob,
            sectorCode: variant.code,
          });
        }

        if (!abortUploadRef.current) {
          await uploadWithMap({
            folderId: secFolder.id,
            existingMap,
            fileName: 'README-External-PC.txt',
            mimeType: 'text/plain; charset=utf-8',
            data: withUtf8Bom(buildSectorDriveReadme(variant)),
            sectorCode: variant.code,
          });
        }
      }

      if (!abortUploadRef.current) {
        const latestVaultStatus = await fetchOwnerVaultStatus(idToken, {
          skipAutoBuild: true,
        }).catch(() => freshVaultAfterCore || vaultStatus);
        if (latestVaultStatus) {
          setVaultStatus(latestVaultStatus);
        }
        const finalPublicKeyHex =
          latestVaultStatus?.publicKeyHex || livePublicKeyHex;
        const uploadedAtIso = new Date().toISOString();
        const manifestPayload: DriveReleaseManifest = {
          version: 3,
          coreBundleUpdatedAt: latestVaultStatus?.coreBundleUpdatedAt || null,
          coreBundleHash: latestVaultStatus?.coreBundleHash || null,
          latestSourceUpdatedAt: latestVaultStatus?.latestSourceUpdatedAt || null,
          authorityConsoleSizeBytes: latestVaultStatus?.authorityConsoleSizeBytes || undefined,
          uploadedAtIso,
          sectorsCount: selectedVariants.length,
          totalFiles: done + 1,
          publicKeyHex: finalPublicKeyHex,
        };
        await uploadWithMap({
          folderId: rootFolder.id,
          existingMap: rootExistingMap,
          fileName: DRIVE_MANIFEST_FILENAME,
          mimeType: 'application/json; charset=utf-8',
          data: JSON.stringify(manifestPayload, null, 2),
          sectorCode: 'MANIFEST',
        });
        setDriveSyncCheck({
          status: 'up_to_date',
          lastUploadedIso: uploadedAtIso,
          driveCoreUpdatedAt: manifestPayload.coreBundleUpdatedAt,
          drivePublicKeyHex: finalPublicKeyHex,
          driveUrl: rootFolder.webViewLink,
          authorityFolderUrl: uploadedAuthorityFolderUrl,
          hasAuthorityInDrive: includeAuthorityConsole,
          message: 'تم رفع أحدث إصدار وتحديث بيان المزامنة على Google Drive بنجاح.',
        });
      }

      if (abortUploadRef.current) {
        showToast('err', `تم إيقاف الرفع يدوياً بعد رفع ${done} من أصل ${total} ملف.`);
      } else {
        showToast(
          'ok',
          `تم رفع وتحديث جميع الملفات (${done} ملف) بنجاح داخل مجلد «${releaseFolderName.trim()}» على Google Drive!`
        );
      }
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearCachedDriveAccessToken();
        setDriveAccessToken(null);
        setAuthError(err.message);
        showToast('err', err.message);
      } else {
        const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء الرفع إلى Google Drive';
        setUploadErrorBanner(`${currentStepLabel}: ${msg}`);
        pushLog({
          id: `${Date.now()}-err`,
          sectorCode: 'ERR',
          fileName: currentStepLabel || 'Upload',
          status: 'error',
          message: msg,
        });
        showToast('err', msg);
      }
    } finally {
      setIsUploadingToDrive(false);
    }
  };

  // ---------------- SINGLE PACKAGER HELPERS ----------------
  const selectedSectorMeta = useMemo(
    () =>
      ALL_12_SECTORS_CATALOG.find((s) => s.id === selectedSector) ||
      ALL_12_SECTORS_CATALOG[0],
    [selectedSector]
  );

  useEffect(() => {
    if (!selectedSectorMeta.hasKds && selectedRole === 'kds_only') {
      setSelectedRole('pos_only');
    }
  }, [selectedSectorMeta, selectedRole]);

  const inspectedEmbeddedToken: InspectedSignedLicense | null = useMemo(() => {
    if (!embeddedHsb2Input.trim()) return null;
    return inspectSignedLicenseToken(embeddedHsb2Input);
  }, [embeddedHsb2Input]);

  const officialClientPwaUrl = useMemo(() => {
    const origin = getPublicShareableOrigin();
    const params = new URLSearchParams();
    params.set('activity', selectedSector);
    params.set('lock', '1');
    if (selectedRole === 'pos_only') params.set('app', 'pos');
    else if (selectedRole === 'admin_only') params.set('app', 'admin');
    else if (selectedRole === 'kds_only') params.set('app', 'kds');
    if (cleanStart) params.set('clean', '1');
    if (customStoreName.trim()) params.set('storeName', customStoreName.trim());
    if (pairingStoreCode.trim()) params.set('store', pairingStoreCode.trim());
    return `${origin}/app?${params.toString()}`;
  }, [selectedSector, selectedRole, cleanStart, customStoreName, pairingStoreCode]);

  const handleCopyText = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast('ok', `تم نسخ ${label} بنجاح.`);
      } catch {
        showToast('err', 'تعذر النسخ التلقائي — يرجى النسخ يدوياً.');
      }
    },
    [showToast]
  );

  const handleDownloadElectronClientConfig = useCallback(() => {
    const roleMode =
      selectedRole === 'pos_only'
        ? 'pos'
        : selectedRole === 'admin_only'
          ? 'admin'
          : selectedRole === 'kds_only'
            ? 'kds'
            : 'full';
    const payload = {
      app: 'Hesba POS',
      mode: roleMode,
      activity: selectedSector,
      lock: true,
      clean: cleanStart,
      storeName: customStoreName.trim() || undefined,
      store: pairingStoreCode.trim() || undefined,
      salonGender: selectedSector === 'beauty_salon' ? salonGender : undefined,
      generatedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hesba-client-config.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);
    showToast(
      'ok',
      'تم تنزيل hesba-client-config.json — ضعه بجوار Hesba-POS-Portable-2026.exe لتشغيل النسخة المخصصة.'
    );
  }, [selectedRole, selectedSector, cleanStart, customStoreName, pairingStoreCode, salonGender, showToast]);

  const runPackagerAction = async (
    key: string,
    successMsg: string,
    fn: (idToken: string) => Promise<void> | void
  ) => {
    if (!authUser || !isVerifiedOwnerUser(authUser)) {
      showToast('err', 'يرجى تأكيد تسجيل الدخول بحساب المالك أولاً.');
      return;
    }
    setBusyAction(key);
    try {
      const idToken = await authUser.getIdToken(true);
      await fn(idToken);
      showToast('ok', successMsg);
      refreshVaultBackendStatus();
    } catch (err) {
      showToast(
        'err',
        err instanceof Error
          ? err.message
          : 'تعذر تجهيز الحزمة من الخزنة المحمية على الخادم.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  // ---------------- SERVER VAULT DIRECT LICENSE GENERATOR & SIGNING KEY INIT ----------------
  const [vaultGenSerial, setVaultGenSerial] = useState<string>('');
  const [vaultGenSector, setVaultGenSector] = useState<string>('RST');
  const [vaultGenDuration, setVaultGenDuration] = useState<
    'lifetime' | '1_year' | '1_month' | '7_days'
  >('lifetime');
  const [vaultGenCustomer, setVaultGenCustomer] = useState<string>('');
  const [vaultGenPhone, setVaultGenPhone] = useState<string>('');
  const [vaultGenToken, setVaultGenToken] = useState<string>('');
  const [vaultGenHesbalicJson, setVaultGenHesbalicJson] = useState<string>('');
  const [vaultGenBusy, setVaultGenBusy] = useState<boolean>(false);
  const [vaultGenCopied, setVaultGenCopied] = useState<boolean>(false);

  const [isInitializingSigningKey, setIsInitializingSigningKey] = useState<boolean>(false);
  const [showImportPrivKeyBox, setShowImportPrivKeyBox] = useState<boolean>(false);
  const [importPrivKeyInput, setImportPrivKeyInput] = useState<string>('');
  const [signingKeyOverwrite, setSigningKeyOverwrite] = useState<boolean>(false);
  const importPrivKeyFileRef = useRef<HTMLInputElement | null>(null);

  const handleInitSigningKey = async (
    mode: 'generate' | 'import',
    explicitInput?: string
  ) => {
    if (!authUser || !isVerifiedOwnerUser(authUser)) {
      showToast('err', 'يرجى تسجيل الدخول بحساب المالك أولاً.');
      return;
    }
    const keyText = (explicitInput ?? importPrivKeyInput).trim();
    if (mode === 'import' && !keyText) {
      showToast('err', 'يرجى لصق المفتاح الخاص (64 حرفاً Hex) أو اختيار ملف hesba-private-key.local.json.');
      return;
    }
    setIsInitializingSigningKey(true);
    try {
      const idToken = await authUser.getIdToken(true);
      const res = await initOwnerSigningKey(
        {
          mode,
          privateKeyHex: mode === 'import' ? keyText : undefined,
          overwrite: signingKeyOverwrite || !vaultStatus?.signingKeyConfigured,
        },
        idToken
      );
      setActiveLicensePublicKeyHex(res.publicKeyHex);
      setImportPrivKeyInput('');
      setShowImportPrivKeyBox(false);
      setSigningKeyOverwrite(false);
      await refreshVaultBackendStatus();
      showToast(
        'ok',
        'تم تهيئة وحفظ مفتاح التوقيع Ed25519 على السيرفر بنجاح! يمكنك الآن إصدار الأكواد وتنزيل ملف المفتاح الخاص فوراً.'
      );
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'تعذر تهيئة مفتاح التوقيع على الخادم.'
      );
    } finally {
      setIsInitializingSigningKey(false);
    }
  };

  const handleImportPrivKeyFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result.trim() : '';
      if (!raw) {
        showToast('err', 'الملف فارغ ولا يحتوي على مفتاح خاص.');
        return;
      }
      if (raw.startsWith('{')) {
        try {
          const parsed = JSON.parse(raw) as {
            privateKeyHex?: string;
            publicKeyHex?: string;
            sectorsCount?: number;
          };
          if (!parsed.privateKeyHex) {
            if (parsed.publicKeyHex || parsed.sectorsCount !== undefined) {
              showToast(
                'err',
                'ملف hesba-release-manifest.json لا يحتوي على المفتاح السري — اختر ملف hesba-private-key.local.json أو اضغط توليد مفتاح جديد.'
              );
            } else {
              showToast('err', 'ملف JSON لا يحتوي على privateKeyHex.');
            }
            return;
          }
        } catch {
          showToast('err', 'ملف JSON غير صالح.');
          return;
        }
      }
      setImportPrivKeyInput(raw);
      void handleInitSigningKey('import', raw);
    };
    reader.readAsText(f, 'UTF-8');
  };

  const handleIssueLicenseFromVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !isVerifiedOwnerUser(authUser)) {
      showToast('err', 'يرجى تسجيل الدخول بحساب المالك أولاً.');
      return;
    }
    const cleanSerial = vaultGenSerial.trim().toUpperCase();
    if (!cleanSerial || cleanSerial.length < 4) {
      showToast('err', 'يرجى إدخال سيريال جهاز العميل (مثال: HSB-XXXX-XXXX).');
      return;
    }
    setVaultGenBusy(true);
    setVaultGenHesbalicJson('');
    try {
      const idToken = await authUser.getIdToken(true);
      const durationDaysMap: Record<string, number> = {
        lifetime: 0,
        '1_year': 365,
        '1_month': 30,
        '7_days': 7,
      };
      const daysVal = durationDaysMap[vaultGenDuration] ?? 0;
      const shouldAutoInit = !vaultStatus?.signingKeyConfigured;
      const resp = await fetch('/api/vault/issue-license', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          deviceSerial: cleanSerial,
          activityCode: vaultGenSector,
          days: daysVal,
          durationDays: daysVal,
          customerName: vaultGenCustomer.trim() || 'عميل حِسبة',
          customerPhone: vaultGenPhone.trim() || undefined,
          autoInitKey: shouldAutoInit,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        hesbalicJson?: string;
        publicKeyHex?: string;
        autoInitializedKey?: boolean;
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.token) {
        if (resp.status === 401 || resp.status === 403) {
          throw new Error(
            data.error ||
              'انتهت صلاحية جلسة المالك — أعد تسجيل الدخول بحساب المالك ثم حاول مجدداً.'
          );
        }
        throw new Error(data.error || `تعذر إصدار الترخيص (HTTP ${resp.status})`);
      }
      if (data.publicKeyHex) {
        setActiveLicensePublicKeyHex(data.publicKeyHex);
      }
      if (data.autoInitializedKey) {
        void refreshVaultBackendStatus();
      }
      setVaultGenToken(data.token);
      setVaultGenHesbalicJson(data.hesbalicJson || '');
      setTokenInput(data.token);
      if (vaultGenCustomer.trim()) setCustomerName(vaultGenCustomer.trim());
      if (vaultGenPhone.trim()) setCustomerPhone(vaultGenPhone.trim());
      showToast(
        'ok',
        data.autoInitializedKey
          ? `تم توليد مفتاح التوقيع Ed25519 على الخادم وإصدار ترخيص (${cleanSerial}) بنجاح!`
          : `تم توقيع وإصدار ترخيص (${cleanSerial}) بنجاح من خزنة السيرفر!`
      );
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'فشل إصدار كود التفعيل من الخزنة.'
      );
    } finally {
      setVaultGenBusy(false);
    }
  };

  const handleCopyVaultToken = async () => {
    if (!vaultGenToken) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(vaultGenToken);
      } else {
        throw new Error('fallback');
      }
    } catch {
      const ta = document.createElement('textarea');
      ta.value = vaultGenToken;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {}
      document.body.removeChild(ta);
    }
    setVaultGenCopied(true);
    setTimeout(() => setVaultGenCopied(false), 2200);
    showToast('ok', 'تم نسخ كود التفعيل (HSB2) بنجاح.');
  };

  const handleDownloadVaultHesbalic = () => {
    if (!vaultGenToken) return;
    const cleanSerial = (vaultGenSerial.trim() || 'CLIENT').replace(/[^A-Za-z0-9_-]/g, '');
    const fileContent =
      vaultGenHesbalicJson ||
      JSON.stringify(
        {
          format: 'HESBA_SIGNED_LICENSE_V2',
          token: vaultGenToken,
          deviceSerial: vaultGenSerial.trim().toUpperCase(),
          activityCode: vaultGenSector,
          customerName: vaultGenCustomer.trim() || 'عميل حِسبة',
          phone: vaultGenPhone.trim() || '',
          issuedAt: new Date().toISOString().slice(0, 10),
        },
        null,
        2
      );
    const blob = new Blob([fileContent], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hesba-license-${cleanSerial}.hesbalic`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);
    showToast('ok', `تم تنزيل ملف التفعيل: hesba-license-${cleanSerial}.hesbalic`);
  };

  // ---------------- CLOUD LICENSING HELPERS ----------------
  const inspectedToken: InspectedSignedLicense = useMemo(() => {
    if (!tokenInput.trim()) return { valid: false };
    return inspectSignedLicenseToken(tokenInput);
  }, [tokenInput]);

  useEffect(() => {
    if (inspectedToken.valid && inspectedToken.customerName && !customerName.trim()) {
      setCustomerName(inspectedToken.customerName);
    }
  }, [inspectedToken, customerName]);

  const handleUploadHesbalic = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setTokenInput(content);
      try {
        const parsed = JSON.parse(content) as { customerName?: string; phone?: string };
        if (parsed.customerName) setCustomerName(parsed.customerName);
        if (parsed.phone) setCustomerPhone(parsed.phone);
      } catch {}
    };
    reader.readAsText(f, 'UTF-8');
  };

  const handlePublishToCloud = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !isVerifiedOwnerUser(authUser)) return;
    if (
      !inspectedToken.valid ||
      !inspectedToken.deviceSerial ||
      !inspectedToken.activityCode ||
      !inspectedToken.token
    ) {
      showToast('err', inspectedToken.errorMessage || 'يرجى إدخال توكن HSB2 صحيح وموقّع أولاً.');
      return;
    }
    setIsPublishing(true);
    try {
      const res = await publishCloudLicenseForOwner({
        user: authUser,
        deviceSerial: inspectedToken.deviceSerial,
        activityCode: inspectedToken.activityCode,
        signedToken: inspectedToken.token,
        customerName: customerName.trim() || inspectedToken.customerName || 'عميل حِسبة',
        customerPhone: customerPhone.trim() || 'غير مسجل',
        expiresAt: inspectedToken.expiresAtCode || 'LIFETIME',
        licenseId: inspectedToken.licenseId,
      });
      showToast(
        'ok',
        `تم نشر التفعيل السحابي للجهاز (${res.deviceSerial}) بنجاح.`
      );
      setTokenInput('');
      setCustomerName('');
      setCustomerPhone('');
      await refreshCloudLedger();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'فشل نشر التفعيل في Firestore');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleToggleRevoke = async (lic: OwnerIssuedLicenseRecord) => {
    if (!authUser || !isVerifiedOwnerUser(authUser)) return;
    setTogglingSerial(lic.deviceSerial);
    try {
      await setCloudLicenseRevokedForOwner({
        user: authUser,
        deviceSerial: lic.deviceSerial,
        licenseId: lic.licenseId,
        revoked: !lic.revoked,
      });
      showToast(
        'ok',
        !lic.revoked
          ? `تم إيقاف الترخيص فوراً عن الجهاز ${lic.deviceSerial}`
          : `تمت إعادة تفعيل الترخيص للجهاز ${lic.deviceSerial}`
      );
      await refreshCloudLedger();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر تعديل حالة الترخيص');
    } finally {
      setTogglingSerial(null);
    }
  };

  const filteredLicenses = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    if (!q) return licenses;
    return licenses.filter(
      (l) =>
        l.deviceSerial.toLowerCase().includes(q) ||
        l.customerName.toLowerCase().includes(q) ||
        l.customerPhone.toLowerCase().includes(q) ||
        l.activityCode.toLowerCase().includes(q)
    );
  }, [licenses, ledgerSearch]);

  const activationStatusMap = useMemo(() => {
    const m = new Map<string, OwnerDeviceActivationRecord>();
    for (const a of activations) m.set(a.deviceSerial, a);
    return m;
  }, [activations]);

  // ---------------- AUTH GATE (GOOGLE SIGN-IN WITH DRIVE SCOPE) ----------------
  if (!authReady) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#050C0A] text-white flex items-center justify-center p-6"
      >
        <div className="flex items-center gap-3 text-sm font-bold text-emerald-300">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>جاري تجهيز استوديو توزيع المالك (بيئة التطوير)...</span>
        </div>
      </div>
    );
  }

  if (!authUser || !isVerifiedOwnerUser(authUser) || !driveAccessToken) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#050C0A] text-white flex items-center justify-center p-4 sm:p-6"
      >
        <div className="w-full max-w-lg rounded-2xl bg-[#0B1714] border border-emerald-500/25 p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Lock className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold text-white">
                  استوديو الرفع إلى Google Drive وإصدارات المالك
                </h1>
              </div>
              <p className="text-xs text-emerald-200/75 mt-0.5">
                متاح في بيئة التطوير فقط لإدارة التراخيص والتوزيع للمالك
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-black/35 border border-white/10 p-4 text-xs leading-6 text-slate-300 space-y-2">
            <div className="flex items-center gap-2 text-emerald-300 font-bold">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>خزنة التطوير والتوزيع للمالك + صلاحية Google Drive في الذاكرة فقط</span>
            </div>
            <p>
              سجّل الدخول بحسابك الرسمي لربط Google Drive وتجهيز نسخ القطاعات الـ ١٢ + أدوات التفعيل المعزولة مباشرة إلى حسابك الشخصي:
            </p>
            <div
              dir="ltr"
              className="font-mono text-[11px] font-bold text-emerald-300 bg-black/40 border border-emerald-500/20 rounded-lg px-3 py-2 text-center select-all"
            >
              {OWNER_ALLOWED_EMAIL}
            </div>
          </div>

          {authError && (
            <div className="rounded-xl bg-rose-950/70 border border-rose-500/40 p-3.5 text-xs font-bold text-rose-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{authError}</span>
            </div>
          )}

          <div className="space-y-3">
            {/* Official Sign in with Google button style */}
            <button
              type="button"
              disabled={isSigningIn}
              onClick={handleGoogleDriveSignIn}
              className="gsi-material-button w-full h-12 rounded-xl bg-white hover:bg-slate-100 text-[#1F1F1F] font-bold text-sm border border-[#747775]/40 shadow-md flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60 px-4"
            >
              <div className="gsi-material-button-state" />
              <div className="gsi-material-button-content-wrapper flex items-center justify-center gap-3">
                <div className="gsi-material-button-icon w-5 h-5 shrink-0">
                  {isSigningIn ? (
                    <Loader2 className="h-5 w-5 animate-spin text-emerald-700" />
                  ) : (
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block', width: '20px', height: '20px' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  )}
                </div>
                <span className="gsi-material-button-contents font-extrabold">
                  {isSigningIn
                    ? 'جاري المصادقة وربط Google Drive...'
                    : 'Sign in with Google — دخول المالك وربط Google Drive'}
                </span>
              </div>
            </button>

            <a
              href="/"
              className="w-full h-10 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <Play className="h-3.5 w-3.5" />
              <span>فتح برنامج الكاشير والإدارة (POS &amp; ERP)</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- AUTHENTICATED OWNER DRIVE SYNC STUDIO ----------------
  return (
    <div dir="rtl" className="min-h-screen bg-[#F4F7F6] text-slate-900 flex flex-col">
      <header className="bg-[#050C0A] text-white border-b border-emerald-500/25 sticky top-0 z-40">
        <div className="mx-auto max-w-[1260px] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-400 flex items-center justify-center shrink-0">
              <FolderUp className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm sm:text-base font-extrabold text-white flex flex-wrap items-center gap-2">
                <span>استوديو Google Drive وتوزيع المالك — حِسبة</span>
                <span className="font-mono text-[10px] font-bold text-amber-300 border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 rounded">
                  DEV STUDIO ONLY
                </span>
              </div>
              <div className="text-[11px] text-emerald-200/80 font-mono" dir="ltr">
                {authUser.email} · Drive Connected
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/"
              className="h-9 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#050C0A] text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>فتح البرنامج (POS &amp; ERP)</span>
            </a>
            <button
              type="button"
              onClick={() => signOutCloud()}
              className="h-9 px-3.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-bold text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>

        <div className="mx-auto max-w-[1260px] px-4 sm:px-6 flex flex-wrap gap-1.5 pb-2.5">
          {[
            { id: 'drive_sync' as StudioTab, label: '١. رفع المنظومة كاملة إلى Google Drive', icon: FolderUp },
            { id: 'single_packager' as StudioTab, label: '٢. بناء وتنزيل نسخة مخصصة لعميل واحد', icon: Layers },
            { id: 'cloud_licenses' as StudioTab, label: '٣. نشر وإدارة التراخيص السحابية (Kill Switch)', icon: CloudUpload },
            { id: 'menu_vision' as StudioTab, label: '٤. مصوّر المنيو الذكي (AI Vision)', icon: Camera },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  active
                    ? 'bg-emerald-500 text-[#050C0A]'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <tab.icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-[1260px] w-full px-4 sm:px-6 py-6 sm:py-8 flex-1 space-y-6">
        {toast && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 border text-xs sm:text-sm font-bold flex items-center gap-2 ${
              toast.type === 'ok'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-rose-50 border-rose-300 text-rose-950'
            }`}
          >
            {toast.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {/* ================= TAB 1: GOOGLE DRIVE BATCH SYNC ================= */}
        {activeTab === 'drive_sync' && (
          <div className="space-y-6">
            {/* Release Sync Check & Owner Private Key Backup Bar */}
            <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-4">
              {/* A. Automatic Release Update Detection Banner */}
              <div
                className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-3 ${
                  driveSyncCheck.status === 'up_to_date'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : driveSyncCheck.status === 'error'
                      ? 'bg-rose-50 border-rose-300 text-rose-950'
                      : driveSyncCheck.status === 'outdated' || driveSyncCheck.status === 'not_uploaded'
                        ? 'bg-amber-50 border-amber-300 text-amber-950'
                        : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    {driveSyncCheck.status === 'checking' ? (
                      <Loader2 className="h-5 w-5 animate-spin text-emerald-700 shrink-0 mt-0.5" />
                    ) : driveSyncCheck.status === 'up_to_date' ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : driveSyncCheck.status === 'error' ? (
                      <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                    ) : (
                      <Clock className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="text-sm font-extrabold">
                        {driveSyncCheck.status === 'checking'
                          ? 'جاري فحص وبناء التحديثات ومقارنتها مع Google Drive...'
                          : driveSyncCheck.status === 'up_to_date'
                            ? 'حالة المزامنة: Google Drive محدّث بآخر إصدار ✓'
                            : driveSyncCheck.status === 'error'
                              ? 'تعذر فحص حالة المزامنة على Google Drive'
                              : driveSyncCheck.status === 'outdated'
                                ? 'تنبيه تحديث: يوجد بناء أو ملفات أحدث لم تُرفع إلى Google Drive بعد'
                                : driveSyncCheck.status === 'not_uploaded'
                                  ? 'لم يتم رفع حزمة الإصدارات إلى Google Drive بعد'
                                  : 'حالة المزامنة مع Google Drive'}
                      </div>
                      <p className="text-xs mt-1 opacity-90 leading-5">
                        {driveSyncCheck.message ||
                          'يفحص هذا المؤشر تلقائياً تطابق آخر بناء في الخزنة المحلية مع بيان الإصدار (hesba-release-manifest.json) على Drive.'}
                      </p>
                      {driveSyncCheck.lastUploadedIso && (
                        <div className="text-[11px] font-mono mt-1.5 opacity-80" dir="ltr">
                          Last Drive Sync: {new Date(driveSyncCheck.lastUploadedIso).toLocaleString('en-GB')}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={driveSyncCheck.status === 'checking' || isUploadingToDrive}
                    onClick={() => checkDriveReleaseManifest()}
                    className="h-9 px-3.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${
                        driveSyncCheck.status === 'checking' ? 'animate-spin' : ''
                      }`}
                    />
                    <span>فحص حالة التحديث الآن</span>
                  </button>

                  {(driveSyncCheck.status === 'outdated' ||
                    driveSyncCheck.status === 'not_uploaded' ||
                    driveSyncCheck.status === 'error') &&
                    !isUploadingToDrive && (
                      <button
                        type="button"
                        onClick={handleOpenDriveConfirm}
                        className="h-9 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FolderUp className="h-3.5 w-3.5" />
                        <span>تحديث Google Drive الآن بضغطة واحدة</span>
                      </button>
                    )}

                  {driveSyncCheck.driveUrl && (
                    <a
                      href={driveSyncCheck.driveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 px-3.5 rounded-xl bg-[#050C0A] hover:bg-slate-900 text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>فتح المجلد في Drive</span>
                    </a>
                  )}
                </div>
              </div>

              {/* B. Owner Activation Tool & Private Key Card */}
              <div className="rounded-2xl bg-[#050C0A] text-white border border-emerald-500/30 p-4 sm:p-5 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
                      <KeyRound className="h-4 w-4 shrink-0" />
                      <span>أدوات التفعيل الخاصة بالمالك فقط (ملفان يكملان بعضهما)</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                          vaultStatus?.signingKeyConfigured
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                        }`}
                      >
                        {vaultStatus?.signingKeyConfigured ? 'المفتاح مفعّل ✓' : 'غير مهيأ'}
                      </span>
                      <span className="font-mono text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded">
                        PK: {shortPublicKey}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11.5px] text-slate-300 leading-5">
                    ١) <strong className="text-white">برنامج التفعيل</strong> يوجد على Drive داخل مجلد <code className="font-mono text-emerald-300">00 - أداة التفعيل المعزولة للمالك</code> باسم <code className="font-mono">Hesba-Private-Authority.html</code> ويمكنك تنزيله هنا فوراً. ٢) <strong className="text-amber-300">ملف المفتاح الخاص</strong> (<code className="font-mono text-amber-300">hesba-private-key.local.json</code>) لا يُرفع لـ Drive أبداً — هيّئه على السيرفر بضغطة زر ثم نزّله لجهازك لرفعه داخل برنامج التفعيل عند الحاجة.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {vaultStatus && !vaultStatus.signingKeyConfigured && (
                    <button
                      type="button"
                      disabled={isInitializingSigningKey}
                      onClick={() => handleInitSigningKey('generate')}
                      className="h-10 px-3.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {isInitializingSigningKey ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <KeyRound className="h-4 w-4" />
                      )}
                      <span>تهيئة وتوليد مفتاح التوقيع الآن</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      runPackagerAction(
                        'owner_private_key',
                        'تم تنزيل ملف المفتاح الخاص (hesba-private-key.local.json) — احفظه على جهازك الشخصي فقط',
                        async (idToken) => {
                          await downloadOwnerPrivateKeyJson(idToken);
                          setOwnerKeyDownloaded(true);
                        }
                      )
                    }
                    className="h-10 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#050C0A] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {busyAction === 'owner_private_key' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    <span>
                      {ownerKeyDownloaded
                        ? 'إعادة تحميل المفتاح الخاص (.json)'
                        : '١. تحميل المفتاح الخاص (.json)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      runPackagerAction(
                        'authority_tab1',
                        'تم تنزيل برنامج التفعيل المعزول (Hesba-Private-Authority.html)',
                        (idToken) => downloadPrivateAuthorityConsole(idToken)
                      )
                    }
                    className="h-10 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#050C0A] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {busyAction === 'authority_tab1' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <KeyRound className="h-4 w-4" />
                    )}
                    <span>٢. تحميل برنامج التفعيل (.html)</span>
                  </button>

                  {driveSyncCheck.authorityFolderUrl && (
                    <a
                      href={driveSyncCheck.authorityFolderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>فتح مجلد التفعيل في Drive</span>
                    </a>
                  )}
                </div>
              </div>
            </div>

            {activePreloadedMenu && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950">
                <div className="flex items-center gap-2 font-bold">
                  <Paperclip className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>
                    يوجد منيو مخصص مرفق («{activePreloadedMenu.storeName || 'عميل'}» · {activePreloadedMenu.products.length} صنفاً) — عند الرفع إلى Google Drive سيتم دمجه تلقائياً داخل قطاع ({activePreloadedMenu.businessType}).
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePreloadedMenu(null)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100 font-bold cursor-pointer"
                >
                  فصل المنيو المدمج
                </button>
              </div>
            )}

            {/* Official 3-Platform Native Distribution Architecture Banner */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <PackageCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>قنوات البناء والتوزيع (توضيح معماري صريح)</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('single_packager')}
                  className="px-3 py-1.5 rounded-lg bg-[#050C0A] hover:bg-slate-800 text-emerald-300 text-[11px] font-bold cursor-pointer"
                >
                  فتح استوديو التسليم والإعداد (التبويب ٢)
                </button>
              </div>
              <div className="grid md:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
                  <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Monitor className="h-3.5 w-3.5 text-emerald-700" />
                    <span>١. مُثبّت ويندوز الرسمي (Electron .EXE)</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-5">
                    يُبنى من مجلد <code className="font-mono">electron/</code> عبر GitHub Actions (Windows runner) أو على جهاز Windows (<code className="font-mono">npm run electron:build</code>) لإخراج ملف <code className="font-mono">.exe</code> فعلي.
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
                  <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Smartphone className="h-3.5 w-3.5 text-emerald-700" />
                    <span>٢. تطبيق أندرويد الرسمي (Capacitor .APK)</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-5">
                    مشروع <code className="font-mono">android/</code> (<code className="font-mono">com.hesba.pos</code>) يُجمّع إلى ملف <code className="font-mono">.apk</code> فعلي عبر GitHub Actions (Java 21 + Android SDK) أو Android Studio.
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 space-y-1">
                  <div className="font-extrabold text-emerald-950 flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-emerald-700" />
                    <span>٣. رابط المتابعة السحابية للمالك (/app)</span>
                  </div>
                  <p className="text-[11px] text-emerald-900 leading-5">
                    نقطة <code className="font-mono">/app</code> معزولة للمالك وتعرض تقارير المبيعات والمراقبة اللحظية على الهاتف والآيباد.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid lg:grid-cols-[1.2fr_0.8fr] gap-6 items-start">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
              <div className="border-b border-slate-200 pb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    رفع حزم القطاعات الـ ١٢ + أداة التفعيل إلى Google Drive
                  </h2>
                  <p className="text-xs text-slate-600 mt-1 leading-5">
                    يُنشئ مجلداً منظماً داخل حسابك في Google Drive ويرفع جميع نسخ التشغيل الأوفلاين والملفات المجهزة. إعادة التشغيل تُحدّث الملفات دون تكرار.
                  </p>
                </div>
                <div className="text-[11px] font-bold">
                  {isLoadingVaultStatus ? (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 inline-flex items-center gap-1.5">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      فحص الخزنة...
                    </span>
                  ) : vaultStatus?.coreBundleReady ? (
                    <span
                      className={`px-2.5 py-1 rounded-lg border inline-flex items-center gap-1.5 font-mono tabular-nums ${
                        vaultStatus.coreBundleStale
                          ? 'bg-amber-50 border-amber-200 text-amber-800'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      }`}
                      title={
                        vaultStatus.coreBundleUpdatedAt
                          ? `آخر بناء للنواة: ${new Date(vaultStatus.coreBundleUpdatedAt).toLocaleString('ar-EG')}`
                          : undefined
                      }
                    >
                      <ShieldCheck
                        className={`h-3.5 w-3.5 ${
                          vaultStatus.coreBundleStale ? 'text-amber-600' : 'text-emerald-600'
                        }`}
                      />
                      <span>
                        {vaultStatus.coreBundleStale ? 'Core Stale' : 'Core Fresh'} ({Math.round(vaultStatus.coreBundleSizeBytes / 1024)} KB
                        {vaultStatus.coreBundleHash ? ` · ${vaultStatus.coreBundleHash.slice(0, 8)}` : ''})
                      </span>
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 inline-flex items-center gap-1.5">
                      <HardDrive className="h-3.5 w-3.5" />
                      سيتم بناء النواة تلقائياً عند البدء
                    </span>
                  )}
                </div>
              </div>

              {/* Root Folder Name */}
              <div className="space-y-2">
                <label
                  htmlFor="drive-root-folder"
                  className="block text-xs font-bold text-slate-800"
                >
                  ١. اسم المجلد الرئيسي على Google Drive:
                </label>
                <input
                  id="drive-root-folder"
                  type="text"
                  disabled={isUploadingToDrive}
                  value={releaseFolderName}
                  onChange={(e) => setReleaseFolderName(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none disabled:opacity-60"
                />
              </div>

              {/* 13 Sector Variants Multi-Select */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    ٢. القطاعات المطلوب رفعها ({selectedVariantKeys.length} / {ALL_13_SECTOR_VARIANTS.length}):
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isUploadingToDrive}
                      onClick={() =>
                        setSelectedVariantKeys(ALL_13_SECTOR_VARIANTS.map((v) => v.variantKey))
                      }
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-800 cursor-pointer disabled:opacity-50"
                    >
                      تحديد الكل (١٣ نسخة)
                    </button>
                    <button
                      type="button"
                      disabled={isUploadingToDrive}
                      onClick={() => setSelectedVariantKeys([])}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-800 cursor-pointer disabled:opacity-50"
                    >
                      إلغاء التحديد
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ALL_13_SECTOR_VARIANTS.map((v) => {
                    const checked = selectedVariantKeys.includes(v.variantKey);
                    return (
                      <button
                        key={v.variantKey}
                        type="button"
                        disabled={isUploadingToDrive}
                        onClick={() => toggleVariantKey(v.variantKey)}
                        className={`p-2.5 rounded-xl border text-right transition-colors cursor-pointer disabled:opacity-60 ${
                          checked
                            ? 'bg-[#050C0A] text-white border-[#050C0A]'
                            : 'bg-slate-50 hover:bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`text-[10.5px] font-mono font-bold tabular-nums ${
                              checked ? 'text-emerald-400' : 'text-slate-500'
                            }`}
                          >
                            {v.orderPrefix} · {v.code}
                          </span>
                          <span
                            className={`h-3.5 w-3.5 rounded flex items-center justify-center text-[10px] font-black ${
                              checked
                                ? 'bg-emerald-500 text-[#050C0A]'
                                : 'border border-slate-300 bg-white'
                            }`}
                          >
                            {checked ? '✓' : ''}
                          </span>
                        </div>
                        <div className="text-[11.5px] font-bold mt-0.5 truncate">
                          {v.labelAr}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Included Package Artifacts */}
              <div className="space-y-2 pt-1">
                <div className="text-xs font-bold text-slate-800">
                  ٣. نوع الملفات والأدوات المرفوعة داخل Drive:
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                  <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer font-bold text-slate-800">
                    <input
                      type="checkbox"
                      disabled={isUploadingToDrive}
                      checked={includeHtmlBundles}
                      onChange={(e) => setIncludeHtmlBundles(e.target.checked)}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    <span>ملفات التشغيل الأوفلاين (Full + POS + Admin + KDS)</span>
                  </label>
                  <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer font-bold text-slate-800">
                    <input
                      type="checkbox"
                      disabled={isUploadingToDrive}
                      checked={includeExeWizard}
                      onChange={(e) => setIncludeExeWizard(e.target.checked)}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    <span>سكربت إعداد واختصارات محلي للويندوز (.BAT — مؤقت)</span>
                  </label>
                  <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer font-bold text-slate-800">
                    <input
                      type="checkbox"
                      disabled={isUploadingToDrive}
                      checked={includeAuthorityConsole}
                      onChange={(e) => setIncludeAuthorityConsole(e.target.checked)}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    <span>أداة التفعيل المعزولة للمالك (Hesba-Private-Authority.html)</span>
                  </label>
                  <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer font-bold text-slate-800">
                    <input
                      type="checkbox"
                      disabled={isUploadingToDrive}
                      checked={includeSalesTools}
                      onChange={(e) => setIncludeSalesTools(e.target.checked)}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    <span>دليل المبيعات + جسر منصات التوصيل</span>
                  </label>
                  <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer font-bold text-slate-800">
                    <input
                      type="checkbox"
                      disabled={isUploadingToDrive}
                      checked={includeApkZip}
                      onChange={(e) => setIncludeApkZip(e.target.checked)}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    <span>أرشيف ويب أوفلاين مجمّع (.ZIP — ملفات HTML وليست .APK)</span>
                  </label>
                  <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer font-bold text-slate-800">
                    <input
                      type="checkbox"
                      disabled={isUploadingToDrive}
                      checked={driveCleanStart}
                      onChange={(e) => setDriveCleanStart(e.target.checked)}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    <span>بدء فارغ بدون الأصناف الافتراضية (Clean-Start — اتركه غير محدد لتظهر أصناف القطاع الجاهزة للعميل)</span>
                  </label>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-wrap items-center gap-3">
                {!isUploadingToDrive ? (
                  <button
                    type="button"
                    onClick={handleOpenDriveConfirm}
                    className="flex-1 min-w-[260px] h-12 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer shadow-sm"
                  >
                    <FolderUp className="h-4 w-4 shrink-0" />
                    <span>
                      بدء رفع ({estimatedUploadPlan.totalFiles} ملف) إلى Google Drive
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      abortUploadRef.current = true;
                    }}
                    className="flex-1 min-w-[260px] h-12 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Square className="h-4 w-4 fill-current shrink-0" />
                    <span>إيقاف الرفع</span>
                  </button>
                )}

                {driveFolderUrl && (
                  <a
                    href={driveFolderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-12 px-5 rounded-xl bg-[#050C0A] hover:bg-slate-900 text-emerald-300 border border-emerald-500/40 text-xs font-extrabold inline-flex items-center gap-2"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>فتح المجلد في Google Drive</span>
                  </a>
                )}
              </div>
            </div>

            {/* Live Progress & Upload Log */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <div className="border-b border-slate-200 pb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    سجل حالة الرفع المباشر لـ Google Drive
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    يُحفظ المفتاح الخاص <code className="font-mono">hesba-private-key.local.json</code> على جهازك فقط ولا يُرفع مطلقاً.
                  </p>
                </div>
                <span className="font-mono text-xs font-extrabold text-emerald-700 tabular-nums">
                  {uploadProgress.done} / {uploadProgress.total || estimatedUploadPlan.totalFiles}
                </span>
              </div>

              {(isUploadingToDrive || uploadProgress.done > 0) && (
                <div className="space-y-2">
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                    <div
                      className="h-full bg-emerald-600 transition-all duration-300"
                      style={{
                        width: `${
                          uploadProgress.total > 0
                            ? Math.min(100, Math.round((uploadProgress.done / uploadProgress.total) * 100))
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <div className="text-[11.5px] font-bold text-slate-700 flex items-center gap-2">
                    {isUploadingToDrive && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600 shrink-0" />
                    )}
                    <span className="truncate">{uploadProgress.currentLabel}</span>
                  </div>
                </div>
              )}

              {uploadErrorBanner && (
                <div className="rounded-xl bg-rose-50 border border-rose-300 px-3.5 py-2.5 text-xs font-bold text-rose-900 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="leading-5">{uploadErrorBanner}</span>
                </div>
              )}

              <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-0.5">
                {uploadLogs.length === 0 ? (
                  <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 space-y-2">
                    <p className="font-bold text-slate-700">جاهز للرفع المباشر إلى Google Drive</p>
                    <p className="leading-5">
                      سيتم إنشاء هيكل مجلدات منظم لكل قطاع (<span className="font-mono">01 - RST</span> .. <span className="font-mono">13 - SAL-WOMEN</span>) لتجربة البرنامج وتنزيله من Drive بأمان ١٠٠٪ على أي جهاز خارجي.
                    </p>
                  </div>
                ) : (
                  uploadLogs.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-xl px-3 py-2 border text-[11px] space-y-1 ${
                        item.status === 'error'
                          ? 'bg-rose-50 border-rose-200 text-rose-900'
                          : 'bg-slate-50 border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-bold text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700 shrink-0">
                            {item.sectorCode}
                          </span>
                          <span className="font-mono truncate" dir="ltr">
                            {item.fileName}
                          </span>
                        </div>
                        <span
                          className={`font-bold shrink-0 ${
                            item.status === 'error' ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {item.status === 'uploaded'
                            ? 'جديد ✓'
                            : item.status === 'updated'
                              ? 'تحديث ✓'
                              : 'خطأ'}
                        </span>
                      </div>
                      {item.message && (
                        <div className="text-[10.5px] font-semibold text-rose-800 leading-4 break-words">
                          {item.message}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
          </div>
        )}

        {/* ================= TAB 2: SINGLE CUSTOMER CUSTOM PACKAGER ================= */}
        {activeTab === 'single_packager' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
            <div className="border-b border-slate-200 pb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  تجهيز وتصدير نسخة مخصصة لعميل واحد باسم محله
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  هذه الأدوات تعمل فقط من داخل استوديو المطور في بيئة التطوير ومحمية بتوكن المالك الرسمي.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('menu_vision')}
                className="h-9 px-3.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5 text-emerald-700" />
                <span>{activePreloadedMenu ? 'تعديل المنيو المدمج' : 'تصوير وربط منيو عميل (AI)'}</span>
              </button>
            </div>

            {activePreloadedMenu && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950">
                <div className="flex items-center gap-2 font-bold">
                  <Paperclip className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>
                    سيتم دمج منيو «{activePreloadedMenu.storeName || 'العميل'}» ({activePreloadedMenu.categories.length} أقسام · {activePreloadedMenu.products.length} صنفاً) تلقائياً داخل كل حزمة HTML / .EXE / ZIP تصدّرها الآن.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePreloadedMenu(null)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100 font-bold cursor-pointer"
                >
                  فصل المنيو المدمج
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ALL_12_SECTORS_CATALOG.map((sec) => {
                const sel = selectedSector === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setSelectedSector(sec.id)}
                    className={`p-3 rounded-xl border text-right transition-colors cursor-pointer ${
                      sel
                        ? 'bg-[#050C0A] text-white border-[#050C0A]'
                        : 'bg-slate-50 hover:bg-white text-slate-800 border-slate-200'
                    }`}
                  >
                    <div
                      className={`text-[10.5px] font-mono font-bold tabular-nums ${
                        sel ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      {sec.code}
                    </div>
                    <div className="text-xs font-bold mt-0.5 truncate">{sec.labelAr}</div>
                  </button>
                );
              })}
            </div>

            {selectedSector === 'beauty_salon' && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">فصل نسخة الصالون:</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSalonGender('men_barber')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      salonGender === 'men_barber'
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    صالون حلاقة رجالي
                  </button>
                  <button
                    type="button"
                    onClick={() => setSalonGender('women_salon')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      salonGender === 'women_salon'
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    كوافير وبيوتي سنتر حريمي
                  </button>
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="single-role" className="block text-xs font-bold text-slate-800">
                  دور الشاشة الافتراضي:
                </label>
                <select
                  id="single-role"
                  value={selectedRole}
                  onChange={(e) =>
                    setSelectedRole(
                      e.target.value as 'pos_only' | 'admin_only' | 'kds_only' | 'all'
                    )
                  }
                  className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900"
                >
                  <option value="all">المنظومة الكاملة (كاشير + إدارة)</option>
                  <option value="pos_only">شاشة الكاشير فقط (POS Locked)</option>
                  <option value="admin_only">شاشة الإدارة والمالك فقط (Admin)</option>
                  {selectedSectorMeta.hasKds && (
                    <option value="kds_only">
                      {selectedSectorMeta.kdsLabelAr || 'شاشة المطبخ (KDS)'}
                    </option>
                  )}
                </select>
              </div>
              <div className="space-y-2">
                <label htmlFor="single-store-name" className="block text-xs font-bold text-slate-800">
                  اسم المنشأة على البون والأيقونة (اختياري):
                </label>
                <input
                  id="single-store-name"
                  type="text"
                  value={customStoreName}
                  onChange={(e) => setCustomStoreName(e.target.value)}
                  placeholder="مثال: مطعم البركة — فرع المهندسين"
                  className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="flex items-center gap-2.5 text-xs font-bold text-slate-800 cursor-pointer bg-slate-50 border border-slate-200 rounded-xl p-3">
                <input
                  type="checkbox"
                  checked={cleanStart}
                  onChange={(e) => setCleanStart(e.target.checked)}
                  className="h-4 w-4 accent-emerald-600"
                />
                <span>بدء فارغ بدون الأصناف الافتراضية (اتركه غير محدد لعرض أصناف القطاع الجاهزة)</span>
              </label>

              <input
                type="text"
                dir="ltr"
                spellCheck={false}
                value={pairingStoreCode}
                onChange={(e) => setPairingStoreCode(e.target.value)}
                placeholder="اختياري: كود ربط المتجر السحابي (Store Code) للمزامنة اللحظية"
                className="h-11 rounded-xl border border-slate-300 bg-white px-3 font-mono text-[11px] text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <input
              type="text"
              dir="ltr"
              spellCheck={false}
              value={embeddedHsb2Input}
              onChange={(e) => setEmbeddedHsb2Input(e.target.value)}
              placeholder="اختياري: الصق توكن HSB2 لتضمينه في النسخة الأوفلاين"
              className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 font-mono text-[11px] text-slate-900 focus:border-emerald-600 focus:outline-none"
            />

            {inspectedEmbeddedToken && (
              <div
                className={`text-[11px] font-bold px-3 py-2 rounded-lg border ${
                  inspectedEmbeddedToken.valid &&
                  inspectedEmbeddedToken.activityMode === selectedSector
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {!inspectedEmbeddedToken.valid
                  ? inspectedEmbeddedToken.errorMessage || 'توكن HSB2 غير صحيح'
                  : inspectedEmbeddedToken.activityMode !== selectedSector
                    ? `هذا التوكن لقطاع (${inspectedEmbeddedToken.activityCode}) ولا يطابق القطاع المختار`
                    : `سيتم تضمين تفعيل جهاز (${inspectedEmbeddedToken.deviceSerial}) — ${inspectedEmbeddedToken.durationLabelAr}`}
              </div>
            )}

            {/* HONEST BUILD ENVIRONMENT NOTICE */}
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-amber-950">
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
                <span>توضيح بيئة البناء: لماذا لا يتم تنزيل ملف .EXE أو .APK مُجمّع من المتصفح مباشرة؟</span>
              </div>
              <p className="text-[11.5px] text-amber-900 leading-6">
                هذا الاستوديو يعمل على خادم سحابي بنظام Linux (Node.js فقط) ولا يحتوي على Windows/NSIS أو Java JDK و Android SDK. تم تجهيز مشروع <code className="font-mono font-bold">electron/</code> و<code className="font-mono font-bold">android/</code> (<code className="font-mono font-bold">com.hesba.pos</code>) وملف البناء التلقائي <code className="font-mono font-bold">.github/workflows/build-native-apps.yml</code>. لإخراج ملفات <code className="font-mono font-bold">.exe</code> و<code className="font-mono font-bold">.apk</code> الفعلية القابلة للتثبيت، ادفع الكود إلى GitHub وشغّل Workflow البناء السحابي لتنزيل الحزم النهائية، أو شغّل أوامر البناء على جهازك.
              </p>
            </div>

            {/* OFFICIAL 3-CHANNEL CLIENT DELIVERY CARDS */}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    إعداد وبناء قنوات التشغيل الرسمية ({selectedSectorMeta.labelAr})
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    بناء نسخ .EXE للكمبيوتر و .APK للأندرويد + رابط المتابعة السحابية الفورية للمالك (/app)
                  </p>
                </div>
                <span className="font-mono text-[10px] font-bold px-2.5 py-1 rounded bg-[#050C0A] text-emerald-300">
                  NATIVE BUILD &amp; CLOUD SYNC
                </span>
              </div>

              <div className="grid lg:grid-cols-3 gap-4">
                {/* Channel 1: Owner & Branch Cloud Monitor (/app) */}
                <div className="rounded-xl bg-white border border-slate-200 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <Smartphone className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>١. رابط المتابعة السحابية الفورية للمالك والإدارة (/app)</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-5">
                      نقطة تشغيل سحابية سريعة لمتابعة تقارير الكاشير والفروع لحظياً من الموبايل أو الآيباد (مكمّلة للـ .APK وليس بديلاً عنه).
                    </p>
                  </div>
                  <div className="flex items-center justify-center p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <DeterministicQrSvg value={officialClientPwaUrl} size={132} />
                  </div>
                  <div className="space-y-2">
                    <div
                      dir="ltr"
                      className="text-[10px] font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 truncate select-all"
                    >
                      {officialClientPwaUrl}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyText(officialClientPwaUrl, 'رابط المتابعة السحابية /app')}
                        className="flex-1 h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>نسخ الرابط</span>
                      </button>
                      <a
                        href={officialClientPwaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-9 px-3 rounded-lg bg-[#050C0A] hover:bg-slate-900 text-emerald-300 text-[11px] font-bold inline-flex items-center justify-center gap-1"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>فتح</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* Channel 2: Windows Desktop Electron .EXE */}
                <div className="rounded-xl bg-white border border-slate-200 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <Monitor className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>٢. نسخة الكمبيوتر الرسمية (Electron .EXE)</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-5">
                      يبني ملفات <code className="font-mono">Hesba-POS-Setup.exe</code> و<code className="font-mono">Portable.exe</code> الفعلية (يتطلب Windows أو GitHub Actions CI). نزّل ملف التخصيص التالي وضعه بجانب الـ <code className="font-mono">.exe</code> لضبط القطاع والدور تلقائياً:
                    </p>
                    <div className="rounded-lg bg-[#050C0A] text-emerald-300 p-2.5 font-mono text-[10.5px] space-y-1" dir="ltr">
                      <div>npm run electron:build</div>
                      <div className="text-slate-400"># Outputs in dist-electron/*.exe</div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={handleDownloadElectronClientConfig}
                      className="w-full h-10 px-3 rounded-lg bg-[#050C0A] hover:bg-slate-900 text-white text-[11.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Download className="h-4 w-4 text-emerald-400" />
                      <span>تنزيل ملف الإعداد hesba-client-config.json</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyText('npm run electron:build', 'أمر بناء Electron .EXE')}
                      className="w-full h-9 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Terminal className="h-3.5 w-3.5" />
                      <span>نسخ أمر بناء .EXE</span>
                    </button>
                  </div>
                </div>

                {/* Channel 3: Android Capacitor Official APK */}
                <div className="rounded-xl bg-white border border-slate-200 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <PackageCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>٣. تطبيق الأندرويد الرسمي (Capacitor .APK)</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-5">
                      حزمة أندرويد أصلية (<code className="font-mono">com.hesba.pos</code>) داخل <code className="font-mono">android/</code> متزامنة مع نواة النظام. يُبنى ملف <code className="font-mono">.apk</code> الفعلي عبر Android Studio أو عبر سحابة GitHub Actions مجاناً بدون إعداد محلي:
                    </p>
                    <div className="rounded-lg bg-[#050C0A] text-emerald-300 p-2.5 font-mono text-[10.5px] space-y-1" dir="ltr">
                      <div>npm run cap:sync</div>
                      <div>cd android &amp;&amp; ./gradlew assembleRelease</div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          'npm run cap:sync && cd android && ./gradlew assembleDebug',
                          'أمر توليد Android APK'
                        )
                      }
                      className="w-full h-10 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11.5px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>نسخ أوامر بناء الـ .APK</span>
                    </button>
                    <div className="text-[10.5px] text-slate-500 font-bold text-center">
                      خط البناء السحابي: <span className="font-mono">.github/workflows/build-native-apps.yml</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <details className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-4">
              <summary className="cursor-pointer text-xs font-extrabold text-slate-700 select-none">
                أدوات التشغيل السريع الأوفلاين والاختصارات المؤقتة (HTML / BAT / ZIP — ملفات تشغيل محلية وليست .EXE أو .APK مُجمّع)
              </summary>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    runPackagerAction(
                      'external_kit',
                      `تم تنزيل أرشيف التشغيل الأوفلاين لقطاع «${selectedSectorMeta.labelAr}» (.ZIP)`,
                      (idToken) =>
                        downloadExternalPcTestKitZip(
                          selectedSector,
                          selectedRole,
                          cleanStart,
                          salonGender,
                          {
                            explicitIdToken: idToken,
                            customStoreName,
                            embeddedLicenseToken: embeddedHsb2Input,
                            preloadedMenu: activePreloadedMenu,
                          }
                        )
                    )
                  }
                  className="h-12 px-4 rounded-xl bg-[#050C0A] hover:bg-slate-900 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <PackageCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>أرشيف التشغيل الأوفلاين الكامل (.ZIP)</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    runPackagerAction(
                      'exe',
                      `تم تنزيل سكربت الاختصار المحلي للويندوز (.BAT) لقطاع «${selectedSectorMeta.labelAr}»`,
                      (idToken) =>
                        downloadWindowsDesktopAppInstaller(
                          selectedSector,
                          undefined,
                          cleanStart,
                          salonGender,
                          selectedRole,
                          customStoreName,
                          {
                            explicitIdToken: idToken,
                            customStoreName,
                            embeddedLicenseToken: embeddedHsb2Input,
                            preloadedMenu: activePreloadedMenu,
                          }
                        )
                    )
                  }
                  className="h-12 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Monitor className="h-4 w-4 shrink-0" />
                  <span>سكربت اختصار ويب للويندوز (.BAT)</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    runPackagerAction(
                      'html',
                      `تم تنزيل ملف التشغيل الأوفلاين (.HTML) لقطاع «${selectedSectorMeta.labelAr}»`,
                      (idToken) =>
                        downloadStandaloneAppBundle(
                          selectedRole === 'pos_only'
                            ? 'pos'
                            : selectedRole === 'admin_only'
                              ? 'admin'
                              : selectedRole === 'kds_only'
                                ? 'kds'
                                : 'full',
                          selectedSector,
                          cleanStart,
                          salonGender,
                          {
                            explicitIdToken: idToken,
                            customStoreName,
                            embeddedLicenseToken: embeddedHsb2Input,
                            preloadedMenu: activePreloadedMenu,
                          }
                        )
                    )
                  }
                  className="h-12 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <FileCode className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>نسخة أوفلاين مستقلة (.HTML)</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    runPackagerAction(
                      'zip',
                      `تم تنزيل أرشيف الويب الأوفلاين لقطاع «${selectedSectorMeta.labelAr}»`,
                      (idToken) =>
                        downloadDynamicApkPackageZip(
                          selectedSector,
                          cleanStart,
                          salonGender,
                          {
                            explicitIdToken: idToken,
                            customStoreName,
                            embeddedLicenseToken: embeddedHsb2Input,
                            preloadedMenu: activePreloadedMenu,
                          }
                        )
                    )
                  }
                  className="h-11 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Archive className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>أرشيف ويب أوفلاين (.ZIP — ليس .APK)</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    runPackagerAction(
                      'authority',
                      'تم تنزيل أداة التفعيل المعزولة للمالك (Hesba-Private-Authority.html)',
                      (idToken) => downloadPrivateAuthorityConsole(idToken)
                    )
                  }
                  className="h-11 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <KeyRound className="h-4 w-4 shrink-0" />
                  <span>أداة التفعيل المعزولة (.HTML)</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    runPackagerAction(
                      'owner_private_key_tab2',
                      'تم تنزيل ملف المفتاح الخاص (hesba-private-key.local.json) — احفظه على جهازك الشخصي فقط',
                      async (idToken) => {
                        await downloadOwnerPrivateKeyJson(idToken);
                        setOwnerKeyDownloaded(true);
                      }
                    )
                  }
                  className="h-11 px-4 rounded-xl bg-[#050C0A] hover:bg-slate-900 border border-amber-500/40 text-amber-300 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>ملف المفتاح الخاص للمالك (.JSON)</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    runPackagerAction(
                      'shortcut',
                      'تم تنزيل سكربت إصلاح الاختصارات المحلية',
                      () =>
                        downloadDirectDesktopLauncher(
                          selectedSector,
                          customStoreName,
                          salonGender,
                          selectedRole === 'admin_only'
                            ? 'admin'
                            : selectedRole === 'kds_only'
                              ? 'kds'
                              : selectedRole === 'pos_only'
                                ? 'pos'
                                : 'all'
                        )
                    )
                  }
                  className="h-11 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Download className="h-4 w-4 text-slate-700 shrink-0" />
                  <span>سكربت إصلاح الاختصارات (.BAT)</span>
                </button>
              </div>
            </details>

            <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => downloadStandaloneSalesPlaybook()}
                className="h-9 px-3.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>دليل عرض المبيعات</span>
              </button>
              <button
                type="button"
                onClick={() => downloadStandaloneDeliveryAggregatorBridge()}
                className="h-9 px-3.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileCode className="h-3.5 w-3.5" />
                <span>وحدة ربط منصات التوصيل</span>
              </button>
            </div>
          </div>
        )}

        {/* ================= TAB 3: CLOUD LICENSING & KILL SWITCH ================= */}
        {activeTab === 'cloud_licenses' && (
          <div className="space-y-6">
            {/* Signing Key Initialization & Management Panel */}
            <div
              className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${
                vaultStatus?.signingKeyConfigured
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : 'bg-rose-50 border-rose-300 text-rose-950'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  {vaultStatus?.signingKeyConfigured ? (
                    <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldAlert className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="text-sm font-extrabold">
                      {vaultStatus?.signingKeyConfigured
                        ? 'مفتاح التوقيع الرقمي Ed25519 مفعّل وجاهز على خزنة السيرفر ✓'
                        : 'مفتاح التوقيع Ed25519 الخاص غير مهيأ على الخادم بعد'}
                    </div>
                    <p className="text-xs mt-1 leading-5 opacity-90">
                      {vaultStatus?.signingKeyConfigured
                        ? `المصدر: ${
                            vaultStatus.signingKeySource === 'env'
                              ? 'متغير البيئة الآمن (HESBA_LICENSE_PRIVATE_KEY_HEX)'
                              : 'ملف الخزنة المحلي المحمي (hesba-private-key.local.json)'
                          }. يُنصح بتنزيل نسخة احتياطية للمفتاح الخاص وأداة التفعيل لجهازك، وفي حال إنشاء مفتاح جديد أعد رفع Drive أو تنزيل الحزم الأوفلاين لتطابقه.`
                        : 'لأمانك، السيرفر لا يخزن مفتاحاً سرياً افتراضياً داخل الكود. اضغط الزر التالي لتهيئة وتوليد مفتاح التوقيع الآن بضغطة واحدة، أو استورد مفتاحك السابق (Hex / hesba-private-key.local.json).'}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#050C0A] text-emerald-300 shrink-0">
                  PK: {shortPublicKey}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!vaultStatus?.signingKeyConfigured && (
                  <button
                    type="button"
                    disabled={isInitializingSigningKey}
                    onClick={() => handleInitSigningKey('generate')}
                    className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
                  >
                    {isInitializingSigningKey ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <KeyRound className="h-4 w-4" />
                    )}
                    <span>تهيئة وتوليد مفتاح توقيع Ed25519 الآن على السيرفر</span>
                  </button>
                )}

                {vaultStatus?.signingKeyConfigured && (
                  <>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        runPackagerAction(
                          'owner_private_key_tab3',
                          'تم تنزيل ملف المفتاح الخاص (hesba-private-key.local.json) — احفظه على جهازك الشخصي فقط',
                          async (idToken) => {
                            await downloadOwnerPrivateKeyJson(idToken);
                            setOwnerKeyDownloaded(true);
                          }
                        )
                      }
                      className="h-9 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#050C0A] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>تنزيل ملف المفتاح الخاص (.json)</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        runPackagerAction(
                          'authority_tab3',
                          'تم تنزيل برنامج التفعيل المعزول (Hesba-Private-Authority.html)',
                          (idToken) => downloadPrivateAuthorityConsole(idToken)
                        )
                      }
                      className="h-9 px-3.5 rounded-xl bg-[#050C0A] hover:bg-slate-900 text-emerald-300 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>تنزيل أداة التفعيل المعزولة (.html)</span>
                    </button>
                  </>
                )}

                {vaultStatus?.signingKeySource !== 'env' && (
                  <button
                    type="button"
                    onClick={() => setShowImportPrivKeyBox((prev) => !prev)}
                    className="h-9 px-3.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {vaultStatus?.signingKeyConfigured
                        ? 'استبدال / استيراد مفتاح خاص آخر'
                        : 'لديّ مفتاح خاص سابق (استيراد Hex أو JSON)'}
                    </span>
                  </button>
                )}
              </div>

              {showImportPrivKeyBox && vaultStatus?.signingKeySource !== 'env' && (
                <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-3 text-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold">
                      استيراد مفتاح Ed25519 خاص موجود (hesba-private-key.local.json أو 64 حرف Hex):
                    </span>
                    <button
                      type="button"
                      onClick={() => importPrivKeyFileRef.current?.click()}
                      className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>اختيار ملف hesba-private-key.local.json</span>
                    </button>
                    <input
                      ref={importPrivKeyFileRef}
                      type="file"
                      accept=".json,.txt"
                      onChange={handleImportPrivKeyFileUpload}
                      className="hidden"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="password"
                      dir="ltr"
                      spellCheck={false}
                      value={importPrivKeyInput}
                      onChange={(e) => setImportPrivKeyInput(e.target.value)}
                      placeholder="64 hex chars or JSON with privateKeyHex..."
                      className="flex-1 min-w-[220px] h-10 rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-xs text-slate-900"
                    />
                    <button
                      type="button"
                      disabled={isInitializingSigningKey}
                      onClick={() => handleInitSigningKey('import')}
                      className="h-10 px-4 rounded-xl bg-[#050C0A] hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                    >
                      حفظ وتفعيل المفتاح المستورد
                    </button>
                  </div>
                  {vaultStatus?.signingKeyConfigured && (
                    <label className="flex items-center gap-2 text-[11.5px] font-bold text-rose-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={signingKeyOverwrite}
                        onChange={(e) => setSigningKeyOverwrite(e.target.checked)}
                        className="h-4 w-4 accent-rose-600"
                      />
                      <span>
                        أوافق على استبدال المفتاح المحفوظ حالياً على السيرفر (تذكّر إعادة رفع Drive بعد التغيير)
                      </span>
                    </label>
                  )}
                </div>
              )}
            </div>

            {/* 1-Click Direct Server-Signed License & .hesbalic Generator */}
            <form
              onSubmit={handleIssueLicenseFromVault}
              className="bg-white rounded-2xl border border-emerald-300 p-5 sm:p-6 space-y-4 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <KeyRound className="h-5 w-5 text-emerald-600 shrink-0" />
                    <span>توليد ترخيص رقمي وملف (.hesbalic) مباشرة من خزنة السيرفر (بضغطة واحدة)</span>
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    أصدر كود التفعيل الموقّع (Ed25519) أو نزّل ملف <code className="font-mono">.hesbalic</code> فوراً دون الحاجة لفتح الأداة الخارجية أو رفع المفتاح الخاص يدوياً.
                  </p>
                </div>
                <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-900 text-emerald-300">
                  PK: {shortPublicKey}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    سيريال جهاز العميل:
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    value={vaultGenSerial}
                    onChange={(e) => setVaultGenSerial(e.target.value.toUpperCase())}
                    placeholder="HSB-XXXX-XXXX"
                    className="w-full h-10 rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-xs font-bold text-slate-900 focus:bg-white focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    القطاع المرخّص:
                  </label>
                  <select
                    value={vaultGenSector}
                    onChange={(e) => setVaultGenSector(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-900 focus:bg-white focus:border-emerald-600 focus:outline-none"
                  >
                    {ALL_12_SECTORS_CATALOG.filter((s) => s.id !== 'beauty_salon').map((sec) => {
                      const optCode =
                        ACTIVITY_LICENSE_CODES[
                          sec.id as keyof typeof ACTIVITY_LICENSE_CODES
                        ] || sec.code;
                      return (
                        <option key={sec.id} value={optCode}>
                          {sec.labelAr} ({optCode})
                        </option>
                      );
                    })}
                    <option value="SLN">صالون حلاقة وبيوتي سنتر — موحد (SLN)</option>
                    <option value="SAL-MEN">صالون حلاقة رجالي فقط (SAL-MEN)</option>
                    <option value="SAL-WOMEN">كوافير وبيوتي سنتر حريمي فقط (SAL-WOMEN)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    مدة الاشتراك:
                  </label>
                  <select
                    value={vaultGenDuration}
                    onChange={(e) =>
                      setVaultGenDuration(
                        e.target.value as 'lifetime' | '1_year' | '1_month' | '7_days'
                      )
                    }
                    className="w-full h-10 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-900 focus:bg-white focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="lifetime">مدى الحياة (Lifetime)</option>
                    <option value="1_year">سنة كاملة (365 يوم)</option>
                    <option value="1_month">شهر واحد (30 يوم)</option>
                    <option value="7_days">تجربة 7 أيام</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    اسم العميل / المنشأة:
                  </label>
                  <input
                    type="text"
                    value={vaultGenCustomer}
                    onChange={(e) => setVaultGenCustomer(e.target.value)}
                    placeholder="مثال: رويال جريل"
                    className="w-full h-10 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-900 focus:bg-white focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    واتساب العميل (اختياري):
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={vaultGenPhone}
                    onChange={(e) => setVaultGenPhone(e.target.value)}
                    placeholder="010xxxxxxxx"
                    className="w-full h-10 rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-xs text-slate-900 focus:bg-white focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={vaultGenBusy}
                  className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
                >
                  {vaultGenBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  <span>توليد كود التفعيل وملف (.hesbalic) الآن</span>
                </button>
              </div>

              {vaultGenToken && (
                <div className="rounded-xl bg-slate-950 text-slate-100 p-4 space-y-3 border border-emerald-500/40">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-emerald-400">
                      الكود الموقّع (HSB2) جاهز للتسليم والنشر:
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyVaultToken}
                        className="h-8 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>{vaultGenCopied ? 'تم النسخ!' : 'نسخ كود التفعيل'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadVaultHesbalic}
                        className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>تنزيل ملف (.hesbalic)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTokenInput(vaultGenToken)}
                        className="h-8 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>إدراج في نموذج النشر السحابي أدناه</span>
                      </button>
                    </div>
                  </div>
                  <div
                    dir="ltr"
                    className="font-mono text-[11px] break-all bg-black/50 border border-white/10 rounded-lg p-3 text-emerald-300 select-all"
                  >
                    {vaultGenToken}
                  </div>
                </div>
              )}
            </form>

            <form
              onSubmit={handlePublishToCloud}
              className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    نشر ترخيص موقّع رقمياً على السحابة (Firestore)
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    الصق توكن <code className="font-mono">HSB2</code> المولّد من أداتك المعزولة لتفعيل جهاز العميل سحابياً أو إيقافه عن بُعد.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => licFileRef.current?.click()}
                  className="h-9 px-3.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>استيراد ملف (.hesbalic)</span>
                </button>
                <input
                  ref={licFileRef}
                  type="file"
                  accept=".hesbalic,.json,.txt"
                  onChange={handleUploadHesbalic}
                  className="hidden"
                />
              </div>

              <textarea
                rows={3}
                dir="ltr"
                spellCheck={false}
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="HSB2.<payload_b64u>.<ed25519_sig_b64u>"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:bg-white focus:border-emerald-600 focus:outline-none"
              />

              {tokenInput.trim() && (
                <div
                  className={`rounded-xl border p-3.5 text-xs ${
                    inspectedToken.valid
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-rose-50 border-rose-300 text-rose-900'
                  }`}
                >
                  {inspectedToken.valid ? (
                    <div className="grid sm:grid-cols-4 gap-3 font-bold">
                      <div>
                        <span className="text-[11px] text-emerald-700 block">سيريال الجهاز</span>
                        <span className="font-mono tabular-nums" dir="ltr">
                          {inspectedToken.deviceSerial}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-emerald-700 block">القطاع المعتمد</span>
                        <span>
                          {inspectedToken.activityMode
                            ? getActivityArabicTitle(inspectedToken.activityMode)
                            : inspectedToken.activityCode}{' '}
                          ({inspectedToken.activityCode})
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-emerald-700 block">الصلاحية</span>
                        <span className="font-mono tabular-nums">
                          {inspectedToken.expiresAtCode}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-emerald-700 block">التوقيع</span>
                        <span className="inline-flex items-center gap-1 text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Ed25519 موثق
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="font-bold">{inspectedToken.errorMessage}</div>
                  )}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="اسم العميل / النشاط التجاري"
                  className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900"
                />
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="رقم هاتف العميل (010...)"
                  className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-mono font-bold text-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={isPublishing || !inspectedToken.valid}
                className="h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isPublishing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CloudUpload className="h-4 w-4" />
                )}
                <span>نشر وتفعيل الترخيص سحابياً</span>
              </button>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    سجل الأجهزة والتراخيص المصدرة ({licenses.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Remote Kill Switch — إيقاف أو إعادة تفعيل أي جهاز
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={ledgerSearch}
                      onChange={(e) => setLedgerSearch(e.target.value)}
                      placeholder="بحث بالسيريال أو الاسم..."
                      className="h-9 pr-8 pl-3 rounded-lg border border-slate-300 bg-slate-50 text-xs font-medium text-slate-900 w-52"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={refreshCloudLedger}
                    disabled={isLoadingLedger}
                    className="h-9 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isLoadingLedger ? 'animate-spin' : ''}`} />
                    <span>تحديث</span>
                  </button>
                </div>
              </div>

              {isLoadingLedger ? (
                <div className="py-10 text-center text-xs font-bold text-slate-500">
                  جاري جلب سجل التراخيص من Firestore...
                </div>
              ) : filteredLicenses.length === 0 ? (
                <div className="py-10 text-center text-xs font-semibold text-slate-500 border border-dashed border-slate-200 rounded-xl">
                  لا توجد تراخيص سحابية منشورة مطابقة حالياً.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2.5 px-3 font-bold">سيريال الجهاز</th>
                        <th className="py-2.5 px-3 font-bold">القطاع</th>
                        <th className="py-2.5 px-3 font-bold">العميل</th>
                        <th className="py-2.5 px-3 font-bold">الانتهاء</th>
                        <th className="py-2.5 px-3 font-bold">الحالة</th>
                        <th className="py-2.5 px-3 font-bold">التحكم</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLicenses.map((lic) => {
                        const liveAct = activationStatusMap.get(lic.deviceSerial);
                        const isRevoked = liveAct ? liveAct.revoked : lic.revoked;
                        return (
                          <tr key={lic.licenseId} className="hover:bg-slate-50/70">
                            <td className="py-3 px-3 font-mono font-bold text-slate-900 tabular-nums" dir="ltr">
                              {lic.deviceSerial}
                            </td>
                            <td className="py-3 px-3 font-mono font-bold text-emerald-700">
                              {lic.activityCode}
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-bold text-slate-900">{lic.customerName}</div>
                              <div className="text-[11px] font-mono text-slate-500 tabular-nums" dir="ltr">
                                {lic.customerPhone}
                              </div>
                            </td>
                            <td className="py-3 px-3 font-mono text-slate-700 tabular-nums">
                              {lic.expiresAt}
                            </td>
                            <td className="py-3 px-3">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${
                                  isRevoked
                                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                }`}
                              >
                                {isRevoked ? 'موقوف عن بُعد' : 'مفعّل وساري'}
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              <button
                                type="button"
                                disabled={togglingSerial === lic.deviceSerial}
                                onClick={() => handleToggleRevoke(lic)}
                                className={`h-8 px-3 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                                  isRevoked
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                    : 'bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200'
                                }`}
                              >
                                {isRevoked ? (
                                  <>
                                    <Power className="h-3.5 w-3.5" />
                                    <span>إعادة تفعيل</span>
                                  </>
                                ) : (
                                  <>
                                    <Ban className="h-3.5 w-3.5" />
                                    <span>إيقاف فوري</span>
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 4: SMART MENU VISION STUDIO ================= */}
        {activeTab === 'menu_vision' && (
          <SmartMenuVisionStudio
            getOwnerIdToken={async () =>
              authUser ? authUser.getIdToken(true) : null
            }
            activePreloadedMenu={activePreloadedMenu}
            onAttachPreloadedMenu={handleAttachPreloadedMenu}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* ================= MANDATORY USER CONFIRMATION MODAL FOR GOOGLE DRIVE UPLOAD ================= */}
      {confirmDriveModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="bg-[#050C0A] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <FolderUp className="h-5 w-5 text-emerald-400" />
                <h3 className="text-sm sm:text-base font-extrabold">
                  تأكيد رفع وتحديث الملفات على Google Drive
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDriveModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-700 leading-6">
              <p className="font-bold text-slate-900">
                سيتم إنشاء أو تحديث المجلدات والملفات التالية داخل حساب Google Drive الخاص بك ({authUser.email}):
              </p>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                <div>
                  <span className="text-slate-500 font-bold">المجلد الرئيسي: </span>
                  <span className="font-extrabold text-slate-900">{releaseFolderName.trim()}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-bold">عدد القطاعات المختارة: </span>
                  <span className="font-extrabold text-emerald-700">
                    {selectedVariants.length} نسخة قطاع
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 font-bold">إجمالي الملفات للرفع / التحديث: </span>
                  <span className="font-mono font-extrabold text-slate-900">
                    {estimatedUploadPlan.totalFiles} ملف
                  </span>
                </div>
              </div>

              <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-1 text-[11px] font-bold text-slate-700">
                {estimatedUploadPlan.folders.map((folder) => (
                  <div key={folder}>📁 {folder}</div>
                ))}
              </div>

              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] font-bold text-amber-900">
                ملاحظة أمان: ملف المفتاح الخاص للتوقيع (hesba-private-key.local.json) غير موجود على الخادم ولن يتم رفعه مطلقاً. في حال وجود ملفات بنفس الاسم داخل المجلد سيتم تحديثها بأحدث إصدار.
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDriveModalOpen(false)}
                className="h-10 px-4 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={executeBatchUploadToGoogleDrive}
                className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
              >
                <FolderUp className="h-4 w-4" />
                <span>تأكيد الرفع إلى Google Drive</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OwnerDriveSyncApp;
