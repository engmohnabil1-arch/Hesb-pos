import React, { useState, useRef } from 'react';
import PrinterLabPanel from './PrinterLabPanel';
import {
  Cloud,
  CheckCircle2,
  Upload,
  Download,
  FileSpreadsheet,
  Database,
  Printer,
  Usb,
  RefreshCw,
  LogOut,
  LogIn,
  ShieldCheck,
  AlertCircle,
  LockOpen,
  Store,
  RotateCcw,
  HardDrive,
  Save,
  ExternalLink,
  Copy,
  Check,
  Wifi,
  KeyRound,
  Eye,
  EyeOff,
  UserPlus,
  Users,
  UserCheck,
  Ban,
} from 'lucide-react';
import { ModalShell, StatusIndicator } from './ui/SaasPrimitives';
import { BusinessActivityMode, Product } from '../types';
import {
  requestPersistentStorage,
  getStorageHealthInfo,
  formatStorageBytes,
  listVaultSnapshots,
  saveSnapshotToVault,
  restoreFromVaultSnapshot,
  isAutoBackupOnZReportEnabled,
  setAutoBackupOnZReportEnabled,
  StorageHealthInfo,
  VaultSnapshotMeta,
} from '../utils/offlineStorageProtection';
import {
  User,
  signInWithGoogleCloud,
  signOutCloud,
  getActiveStoreCloudCode,
  setActiveStoreCloudCode,
  getOutboxPendingCount,
  flushStoreOutboxQueue,
  getAuthOriginCompatibility,
  formatFirebaseAuthErrorAr,
  CloudStaffRole,
  StoreStaffInviteRecord,
  StoreStaffMemberRecord,
  createStoreStaffInvite,
  setStoreStaffInviteActive,
  setStoreStaffMemberAccess,
  listStoreStaffAndInvites,
  claimStoreStaffInvite,
  resolveSignedInStoreMembership,
} from '../utils/firebaseSync';
import { getPublicShareableOrigin } from '../utils/licenseManager';
import { getActiveSectorsCatalog } from '../data/sectorsCatalog';
import { getPinnedBuildSectorId } from '../sectors/manifests';
import {
  WebStoreSyncSession,
  WebSyncDevicePresence,
  normalizeStoreCodeInput,
  pairWebStoreSyncRoom,
  saveWebStoreSyncSession,
} from '../utils/webStoreSync';
import {
  exportProductsToCsv,
  downloadMenuCsvTemplate,
  parseProductsFromCsv,
  downloadFullSystemBackup,
  restoreFullSystemBackupFromJson,
} from '../utils/dataImportExport';
import { generateRecoveryKey, normalizeRecoveryKey } from '../utils/securityEngine';
import {
  getDirectPrinterStatus,
  getSavedPrinterConfig,
  savePrinterConfig,
  pairWebUsbPrinter,
  kickCashDrawerDirect,
  buildTestPageEscPosRasterBytes,
  sendToNetworkIpPrinter,
  sendToUsbPrinterViaBridge,
  printTestReceiptViaCleanIframe,
  hasActiveDirectHardware,
  DirectPrinterStatus,
} from '../utils/directPrinter';
import {
  connectUsbRelayGate,
  getGateHardwareConfig,
  saveGateHardwareConfig,
  triggerTurnstileRelayPulse,
  testBiometricDeviceConnection,
  connectUsbBiometricReader,
  testNetworkGateConnection,
  playBiometricSuccessBeep,
  appendGateAccessLog,
} from '../utils/biometricAndGateController';

export interface NewStoreResetConfig {
  storeName: string;
  taxNumber: string;
  commercialRecord: string;
  businessType: BusinessActivityMode;
  newAdminPin: string;
  resetScope: 'clear_transactions_keep_menu' | 'factory_blank_store';
}

interface CloudAndBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  cloudUser: User | null;
  lastCloudSyncIso: string | null;
  cloudSyncError?: string | null;
  isSyncingCloud: boolean;
  onTriggerManualCloudSync: () => Promise<void>;
  products: Product[];
  onBulkUpdateProducts: (updatedProducts: Product[]) => void;
  currentStoreName?: string;
  currentBusinessType?: BusinessActivityMode;
  onFactoryResetNewStore?: (config: NewStoreResetConfig) => void;
  pendingOutboxCount?: number;
  webSyncSession?: WebStoreSyncSession | null;
  webSyncConnected?: boolean;
  webConnectedDevices?: WebSyncDevicePresence[];
  onWebSyncSessionChange?: (session: WebStoreSyncSession | null) => void;
}

export const CloudAndBackupModal: React.FC<CloudAndBackupModalProps> = ({
  isOpen,
  onClose,
  cloudUser,
  lastCloudSyncIso,
  cloudSyncError = null,
  isSyncingCloud,
  onTriggerManualCloudSync,
  products,
  onBulkUpdateProducts,
  currentStoreName = 'مطعم وكافيه رويال جريل',
  currentBusinessType = 'restaurant_cafe',
  onFactoryResetNewStore,
  pendingOutboxCount = 0,
  webSyncSession = null,
  webSyncConnected = false,
  webConnectedDevices = [],
  onWebSyncSessionChange,
}) => {
  const [activeTab, setActiveTab] = useState<'cloud' | 'excel' | 'printer' | 'onboarding'>('cloud');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [printerStatus, setPrinterStatus] = useState<DirectPrinterStatus>(
    getDirectPrinterStatus()
  );
  const initialPrinterCfg = getSavedPrinterConfig();
  const [modalPrinterIp, setModalPrinterIp] = useState<string>(
    initialPrinterCfg.ip || '192.168.1.200'
  );
  const [modalPrinterPort, setModalPrinterPort] = useState<string>(
    String(initialPrinterCfg.port || 9100)
  );
  const [modalKitchenMode, setModalKitchenMode] = useState<
    'same_printer_cut' | 'network_ip' | 'windows_printer'
  >(initialPrinterCfg.kitchenPrinterMode);
  const [modalKitchenIp, setModalKitchenIp] = useState<string>(
    initialPrinterCfg.kitchenPrinterIp || '192.168.1.201'
  );
  const [modalKitchenPort, setModalKitchenPort] = useState<string>(
    String(initialPrinterCfg.kitchenPrinterPort || 9100)
  );
  const [modalKitchenPrinterName, setModalKitchenPrinterName] = useState<string>(
    initialPrinterCfg.kitchenPrinterName
  );
  const [modalSeparateBrowserSlips, setModalSeparateBrowserSlips] = useState<boolean>(
    initialPrinterCfg.separateBrowserSlips
  );
  const [modalBioIp, setModalBioIp] = useState<string>('192.168.1.201');
  const [modalBioPort, setModalBioPort] = useState<string>('4370');
  const [bioVerifiedConnected, setBioVerifiedConnected] = useState<boolean>(false);
  const [bioLiveEvent, setBioLiveEvent] = useState<string | null>(null);
  const initialGateCfg = getGateHardwareConfig();
  const [modalGateIp, setModalGateIp] = useState<string>(
    initialGateCfg.networkGateIp || '192.168.1.205'
  );
  const [gateVerifiedConnected, setGateVerifiedConnected] = useState<boolean>(false);
  const [modalGateOpenState, setModalGateOpenState] = useState<
    'closed' | 'open_granted' | 'denied_alarm'
  >('closed');
  const [modalGateMessage, setModalGateMessage] = useState<string>('');
  const [modalScaleReading, setModalScaleReading] = useState<{ ok: boolean; text: string } | null>(null);
  const [liveBarcodeTestInput, setLiveBarcodeTestInput] = useState<string>('');
  const [branchCloudCode, setBranchCloudCode] = useState<string>(() =>
    webSyncSession?.storeCode || getActiveStoreCloudCode(cloudUser?.uid || 'BRANCH-MAIN-01')
  );
  const [webStoreCodeInput, setWebStoreCodeInput] = useState<string>(() =>
    webSyncSession?.storeCode || getActiveStoreCloudCode('STORE-01') || 'STORE-01'
  );
  const [webSyncPinInput, setWebSyncPinInput] = useState<string>('');
  const [showWebSyncPin, setShowWebSyncPin] = useState<boolean>(false);
  const [webPairingBusy, setWebPairingBusy] = useState<boolean>(false);
  // OWNER DECISION (recovery key): the key that seals/opens a full backup. Never stored.
  const [backupRecoveryKeyInput, setBackupRecoveryKeyInput] = useState<string>('');
  const [restoreRecoveryKeyInput, setRestoreRecoveryKeyInput] = useState<string>('');
  const [restoreNeedsKey, setRestoreNeedsKey] = useState<boolean>(false);
  const [pendingRestoreContent, setPendingRestoreContent] = useState<string>('');

  // New Store Onboarding & Factory Reset State
  const [newStoreName, setNewStoreName] = useState<string>(currentStoreName);
  const [newTaxNumber, setNewTaxNumber] = useState<string>('300-847-921');
  const [newCommRecord] = useState<string>('104928 القاهرة');
  const [newBusinessType, setNewBusinessType] = useState<BusinessActivityMode>(currentBusinessType);
  const [newAdminPin, setNewAdminPin] = useState<string>('');
  const [resetScope, setResetScope] = useState<
    'clear_transactions_keep_menu' | 'factory_blank_store'
  >('clear_transactions_keep_menu');
  const [autoBackupBeforeReset, setAutoBackupBeforeReset] = useState<boolean>(true);
  const [confirmResetStep, setConfirmResetStep] = useState<boolean>(false);

  // Offline Storage Resilience & Local Vault State
  const [storageHealth, setStorageHealth] = useState<StorageHealthInfo | null>(null);
  const [vaultSnapshots, setVaultSnapshots] = useState<VaultSnapshotMeta[]>([]);
  const [autoBackupEnabled, setAutoBackupEnabledState] = useState<boolean>(() =>
    isAutoBackupOnZReportEnabled()
  );
  const [isRequestingPersistence, setIsRequestingPersistence] = useState<boolean>(false);
  const [confirmVaultRestoreId, setConfirmVaultRestoreId] = useState<string | null>(null);
  const [copiedCloudUrl, setCopiedCloudUrl] = useState<boolean>(false);

  // Multi-Staff Firebase RBAC State
  const [staffInvites, setStaffInvites] = useState<StoreStaffInviteRecord[]>([]);
  const [staffMembers, setStaffMembers] = useState<StoreStaffMemberRecord[]>([]);
  const [myStaffMembership, setMyStaffMembership] = useState<StoreStaffMemberRecord | null>(null);
  const [staffRbacLoading, setStaffRbacLoading] = useState<boolean>(false);
  const [staffInviteEmail, setStaffInviteEmail] = useState<string>('');
  const [staffInviteName, setStaffInviteName] = useState<string>('');
  const [staffInviteRole, setStaffInviteRole] = useState<CloudStaffRole>('cashier');
  const [staffInviteBranchId, setStaffInviteBranchId] = useState<string>('b1');
  const [claimStoreIdInput, setClaimStoreIdInput] = useState<string>(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      return p.get('store') || getActiveStoreCloudCode('STORE-01');
    } catch {
      return 'STORE-01';
    }
  });
  const [claimInviteCodeInput, setClaimInviteCodeInput] = useState<string>(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      return p.get('invite') || '';
    } catch {
      return '';
    }
  });
  const [rbacSubmitting, setRbacSubmitting] = useState<boolean>(false);

  const authOriginStatus = getAuthOriginCompatibility();
  const liveCloudOrigin = getPublicShareableOrigin() || authOriginStatus.liveCloudOrigin;
  const effectiveStoreCode = webSyncSession?.storeCode || branchCloudCode || 'BRANCH-MAIN-01';
  const liveCloudAppUrl = `${liveCloudOrigin}/app?app=admin&store=${encodeURIComponent(
    effectiveStoreCode
  )}`;

  const resolveCurrentSectorKey = (): string => {
    if (currentBusinessType === 'beauty_salon') {
      try {
        const raw = localStorage.getItem('royal_system_setup');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.salonGenderMode === 'women_salon') return 'beauty_salon_women';
        }
        if (localStorage.getItem('hisba_salon_gender_mode_v1') === 'women_salon') {
          return 'beauty_salon_women';
        }
      } catch (_e) {}
      return 'beauty_salon_men';
    }
    return currentBusinessType;
  };

  const refreshCloudStaffRbac = async () => {
    if (!cloudUser) return;
    setStaffRbacLoading(true);
    try {
      const targetStore = branchCloudCode || getActiveStoreCloudCode(cloudUser.uid);
      const membership = await resolveSignedInStoreMembership({
        user: cloudUser,
        storeId: targetStore,
      });
      setMyStaffMembership(membership);
      try {
        const roster = await listStoreStaffAndInvites({
          user: cloudUser,
          storeId: targetStore,
        });
        setStaffInvites(roster.invites);
        setStaffMembers(roster.members);
      } catch {
        setStaffInvites([]);
        setStaffMembers([]);
      }
    } finally {
      setStaffRbacLoading(false);
    }
  };

  React.useEffect(() => {
    if (isOpen) {
      getStorageHealthInfo().then(setStorageHealth);
      listVaultSnapshots().then(setVaultSnapshots);
      setConfirmVaultRestoreId(null);
      if (webSyncSession?.storeCode) {
        setWebStoreCodeInput(webSyncSession.storeCode);
        setBranchCloudCode(webSyncSession.storeCode);
        setClaimStoreIdInput(webSyncSession.storeCode);
      }
      if (cloudUser) {
        void refreshCloudStaffRbac();
      }
    }
  }, [isOpen, activeTab, webSyncSession?.storeCode, cloudUser?.uid]);

  const handleRequestPersistence = async () => {
    setIsRequestingPersistence(true);
    const granted = await requestPersistentStorage();
    const updated = await getStorageHealthInfo();
    setStorageHealth(updated);
    setIsRequestingPersistence(false);
    setStatusMessage({
      type: granted ? 'success' : 'info',
      text: granted
        ? 'تم قفل التخزين الدائم بنجاح! لن يقوم المتصفح بمسح بيانات النظام تحت أي ظرف.'
        : 'تم التحقق من حالة التخزين، المتصفح يحافظ على البيانات محلياً.',
    });
  };

  const handleToggleAutoBackup = (enabled: boolean) => {
    setAutoBackupEnabledState(enabled);
    setAutoBackupOnZReportEnabled(enabled);
    setStatusMessage({
      type: 'info',
      text: enabled
        ? 'تم تفعيل التنزيل والنسخ الاحتياطي التلقائي لملف على جهازك عند كل تقفيل وردية.'
        : 'تم إيقاف التنزيل التلقائي عند تقفيل الوردية.',
    });
  };

  const handleSaveImmediateVaultSnapshot = async () => {
    await saveSnapshotToVault({
      storeName: currentStoreName,
      businessType: currentBusinessType,
      source: 'manual_modal',
    });
    const snaps = await listVaultSnapshots();
    setVaultSnapshots(snaps);
    setStatusMessage({
      type: 'success',
      text: 'تم حفظ لقطة فورية مؤمنة داخل الخزنة المحلية للجهاز بنجاح!',
    });
  };

  const handleRestoreVaultSnapshot = async (id: string) => {
    const res = await restoreFromVaultSnapshot(id);
    setConfirmVaultRestoreId(null);
    if (res.ok) {
      setStatusMessage({
        type: 'success',
        text: `${res.message} — جاري إعادة تحميل النظام...`,
      });
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } else {
      setStatusMessage({ type: 'error', text: res.message });
    }
  };

  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const jsonBackupInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    try {
      setStatusMessage({ type: 'info', text: 'جاري تسجيل الدخول بحساب Google للربط السحابي...' });
      await signInWithGoogleCloud();
      setStatusMessage({
        type: 'success',
        text: 'تم الربط السحابي بنجاح! يتم الآن مزامنة الكاشير وشاشة المطبخ والإدارة لحظياً.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: formatFirebaseAuthErrorAr(err),
      });
    }
  };

  const copyTextSafely = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_e) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (_e) {
      return false;
    }
  };

  const handleCopyCloudUrl = async (customUrl?: string) => {
    const targetUrl = customUrl || liveCloudAppUrl;
    const copied = await copyTextSafely(targetUrl);
    if (copied) {
      setCopiedCloudUrl(true);
      setTimeout(() => setCopiedCloudUrl(false), 2200);
    } else {
      setStatusMessage({
        type: 'info',
        text: `انسخ هذا الرابط وافتحه في المتصفح: ${targetUrl}`,
      });
    }
  };

  const handlePairWebStoreSync = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanedCode = normalizeStoreCodeInput(webStoreCodeInput);
    if (cleanedCode.length < 3) {
      setStatusMessage({
        type: 'error',
        text: 'يرجى كتابة كود متجر لا يقل عن 3 حروف أو أرقام إنجليزية (مثال: ROYAL-01).',
      });
      return;
    }
    if (webSyncPinInput.trim().length < 4) {
      setStatusMessage({
        type: 'error',
        text: 'يرجى إدخال رمز المزامنة السري (Sync PIN) لا يقل عن 4 أرقام أو أحرف لحماية بيانات المتجر.',
      });
      return;
    }

    setWebPairingBusy(true);
    setStatusMessage({
      type: 'info',
      text: 'جاري تفعيل غرفة المزامنة الأونلاين عبر الويب بدون الحاجة لحساب Google...',
    });

    try {
      const session = await pairWebStoreSyncRoom({
        storeCode: cleanedCode,
        syncPin: webSyncPinInput.trim(),
        action: 'auto',
        sectorKey: resolveCurrentSectorKey(),
        businessType: currentBusinessType,
        storeName: currentStoreName,
        deviceRole: 'admin',
        deviceName: 'لوحة الإدارة الرئيسية',
        branchName: 'الفرع الرئيسي',
      });
      setActiveStoreCloudCode(session.storeCode);
      setBranchCloudCode(session.storeCode);
      setWebStoreCodeInput(session.storeCode);
      setWebSyncPinInput('');
      onWebSyncSessionChange?.(session);
      setStatusMessage({
        type: 'success',
        text: `تم الربط الأونلاين بنجاح على غرفة المتجر (${session.storeCode})! افتح نفس الكود والرمز السري على جهاز الكاشير للمزامنة اللحظية الفورية.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر الربط أونلاين بالخادم، تأكد من الإنترنت وحاول مجدداً.',
      });
    } finally {
      setWebPairingBusy(false);
    }
  };

  const handleDisconnectWebStoreSync = () => {
    saveWebStoreSyncSession(null);
    onWebSyncSessionChange?.(null);
    setStatusMessage({
      type: 'info',
      text: 'تم فصل هذا الجهاز عن غرفة المزامنة الأونلاين والعودة للعمل المحلي.',
    });
  };

  const handleGoogleSignOut = async () => {
    try {
      await signOutCloud();
      setStatusMessage({
        type: 'info',
        text: 'تم إيقاف المزامنة السحابية والعودة لوضع العمل المحلي بدون إنترنت.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'حدث خطأ أثناء تسجيل الخروج',
      });
    }
  };

  const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = String(event.target?.result || '');
      const { importedProducts, addedCount, updatedCount } = parseProductsFromCsv(
        content,
        products
      );
      if (addedCount === 0 && updatedCount === 0) {
        setStatusMessage({
          type: 'error',
          text: 'لم يتم العثور على أصناف صالحة داخل الملف. تأكد من استخدام القالب القياسي.',
        });
        return;
      }
      onBulkUpdateProducts(importedProducts);
      setStatusMessage({
        type: 'success',
        text: `تم استيراد المنيو بنجاح: إضافة (${addedCount}) صنف جديد وتحديث (${updatedCount}) صنف حالي!`,
      });
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  // Applies a backup file (plain JSON or a recovery-key sealed one) and reports the result.
  const runBackupRestore = (content: string, recoveryKey: string) => {
    const result = restoreFullSystemBackupFromJson(content, recoveryKey);
    if (result.ok) {
      setRestoreNeedsKey(false);
      setPendingRestoreContent('');
      setRestoreRecoveryKeyInput('');
      setStatusMessage({ type: 'success', text: result.message });
      setTimeout(() => {
        window.location.reload();
      }, 1200);
      return;
    }
    if (result.needsRecoveryKey) {
      // Ask for the key instead of failing: the file is intact, it is only sealed.
      setRestoreNeedsKey(true);
      setPendingRestoreContent(content);
    }
    setStatusMessage({ type: 'error', text: result.message });
  };

  const handleJsonRestoreChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      runBackupRestore(String(event.target?.result || ''), '');
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handlePairUsb = async () => {
    try {
      const st = await pairWebUsbPrinter();
      setPrinterStatus(st);
      setStatusMessage({
        type: 'success',
        text: `تم ربط الطابعة ${st.deviceName} بنجاح!`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'لم يتم اختيار طابعة USB',
      });
    }
  };

  const handleKickDrawer = async () => {
    const res = await kickCashDrawerDirect();
    setStatusMessage({
      type: res.ok ? 'success' : 'error',
      text: res.message,
    });
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="مركز المزامنة السحابية، استيراد Excel، والعتاد المباشر"
      subtitle="ربط الأجهزة لحظياً عبر السحابة · استيراد المنيو · النسخ الاحتياطي · الطباعة المباشرة"
      icon={<Cloud className="h-5 w-5" />}
      maxWidthClass="max-w-3xl"
      footer={
        <div className="w-full flex items-center justify-between gap-3">
          <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
            جميع البيانات تُحفظ محلياً تلقائياً وتُزامن سحابياً فور الاتصال
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-full bg-[#131518] dark:bg-[#2B2F34] hover:opacity-90 text-white text-xs font-bold transition-opacity cursor-pointer whitespace-nowrap shrink-0"
          >
            إغلاق
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Navigation Tabs */}
        <div className="md3-segmented flex-wrap w-full">
          <button
            type="button"
            onClick={() => {
              setActiveTab('cloud');
              setStatusMessage(null);
            }}
            className={`px-3.5 py-2 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'cloud' ? 'is-active' : ''
            }`}
          >
            <Cloud className="h-4 w-4 shrink-0" />
            <span>المزامنة والنسخ الاحتياطي</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('excel');
              setStatusMessage(null);
            }}
            className={`px-3.5 py-2 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'excel' ? 'is-active' : ''
            }`}
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" />
            <span>ملفات Excel</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('printer');
              setStatusMessage(null);
            }}
            className={`px-3.5 py-2 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'printer' ? 'is-active' : ''
            }`}
          >
            <Printer className="h-4 w-4 shrink-0" />
            <span>الطابعة والأجهزة</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('onboarding');
              setStatusMessage(null);
              setConfirmResetStep(false);
            }}
            className={`px-3.5 py-2 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'onboarding' ? 'is-active' : ''
            }`}
          >
            <Store className="h-4 w-4 shrink-0" />
            <span>تهيئة المتجر</span>
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5">
          {cloudSyncError && !statusMessage && (
            <div className="rounded-2xl p-3.5 border bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] flex items-center justify-between gap-2.5 text-xs font-bold">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="h-4 w-4 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] shrink-0" />
                <span className="truncate">خطأ مزامنة سحابية: {cloudSyncError}</span>
              </div>
              <button
                type="button"
                onClick={() => void onTriggerManualCloudSync()}
                className="px-3 py-1 rounded-full bg-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error)] text-white text-[11px] font-bold shrink-0 cursor-pointer"
              >
                إعادة المحاولة
              </button>
            </div>
          )}

          {statusMessage && (
            <div
              className={`rounded-2xl p-3.5 border flex items-center gap-2.5 text-xs font-bold ${
                statusMessage.type === 'success'
                  ? 'bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'
                  : statusMessage.type === 'error'
                  ? 'bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]'
                  : 'bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/40 border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)]'
              }`}
            >
              {statusMessage.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {activeTab === 'cloud' && (
            <div className="space-y-5">
              {/* HERO SECTION: Direct Web Store Sync (Zero Google Auth Required) */}
              <div className="md3-card p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="h-8 w-8 rounded-2xl bg-[#131518] dark:bg-[#111417] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                        <Wifi className="h-4 w-4" />
                      </div>
                      <span className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)]">
                        المزامنة اللحظية عبر الويب بين الأجهزة (بدون الحاجة لحساب Google)
                      </span>
                      {webSyncSession ? (
                        <StatusIndicator
                          tone={webSyncConnected ? 'success' : 'warning'}
                          label={webSyncConnected ? 'متصل أونلاين الآن' : 'جاري إعادة الاتصال'}
                        />
                      ) : (
                        <StatusIndicator tone="neutral" label="غير مربوط بعد" />
                      )}
                    </div>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium leading-relaxed">
                      اربط جهاز الكاشير بجهاز الإدارة وموبايل المالك وشاشة المطبخ أونلاين فوراً باستخدام كود المتجر ورمز المزامنة السري (PIN) فقط — يعمل على أي متصفح وجهاز بدون إيميل مطور أو حساب Google.
                    </p>
                  </div>
                </div>

                {!webSyncSession ? (
                  <form onSubmit={handlePairWebStoreSync} className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-[var(--md-sys-color-outline-variant)]">
                    <div className="sm:col-span-4 space-y-1">
                      <label htmlFor="web-sync-store-code" className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                        كود المتجر الموحد (Store Code)
                      </label>
                      <input
                        id="web-sync-store-code"
                        type="text"
                        dir="ltr"
                        value={webStoreCodeInput}
                        onChange={(e) => setWebStoreCodeInput(normalizeStoreCodeInput(e.target.value))}
                        placeholder="ROYAL-01"
                        className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-mono font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                      />
                    </div>
                    <div className="sm:col-span-4 space-y-1">
                      <label htmlFor="web-sync-pin-input" className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                        رمز المزامنة السري (Sync PIN · 4+ أرقام)
                      </label>
                      <div className="relative">
                        <input
                          id="web-sync-pin-input"
                          type={showWebSyncPin ? 'text' : 'password'}
                          dir="ltr"
                          value={webSyncPinInput}
                          onChange={(e) => setWebSyncPinInput(e.target.value)}
                          placeholder="••••"
                          className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] pr-3 pl-9 text-xs font-mono font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowWebSyncPin(!showWebSyncPin)}
                          aria-label={showWebSyncPin ? 'إخفاء الرمز السري' : 'إظهار الرمز السري'}
                          className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] p-1 cursor-pointer"
                        >
                          {showWebSyncPin ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                    <div className="sm:col-span-4 flex items-end">
                      <button
                        type="submit"
                        disabled={webPairingBusy}
                        className="w-full h-10 px-4 rounded-full bg-[#131518] dark:bg-[#2B2F34] hover:opacity-90 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 transition-opacity cursor-pointer"
                      >
                        <KeyRound className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] shrink-0" />
                        <span>{webPairingBusy ? 'جاري التفعيل...' : 'تفعيل وربط المتجر أونلاين الآن'}</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-3 pt-2 border-t border-[var(--md-sys-color-outline-variant)]">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3">
                        <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] block">غرفة المتجر النشطة</span>
                        <span className="font-mono font-bold text-[var(--md-sys-color-on-surface)] text-sm block mt-0.5" dir="ltr">
                          {webSyncSession.storeCode}
                        </span>
                      </div>
                      <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3">
                        <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] block">الأجهزة المتصلة بالغرفة</span>
                        <span className="font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] text-sm block mt-0.5 tabular-nums">
                          {Math.max(1, webConnectedDevices.length)} جهاز متصل
                        </span>
                      </div>
                      <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3">
                        <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] block">آخر تحديث مزامنة</span>
                        <span className="font-mono font-bold text-[var(--md-sys-color-on-surface)] text-xs block mt-0.5 tabular-nums">
                          {lastCloudSyncIso ? new Date(lastCloudSyncIso).toLocaleTimeString('ar-EG') : 'مزامنة تلقائية فورية'}
                        </span>
                      </div>
                    </div>

                    {webConnectedDevices.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {webConnectedDevices.map((dev) => (
                          <div
                            key={dev.deviceId}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 px-3 py-1 text-[11px] font-semibold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]"
                          >
                            <span className="h-2 w-2 rounded-full bg-[var(--md-sys-color-primary)] shrink-0" />
                            <span>{dev.deviceName}</span>
                            <span className="text-[var(--md-sys-color-on-primary-container)]/80 dark:text-[var(--md-sys-color-on-primary-container)]/80">
                              ({dev.deviceRole === 'pos' ? 'كاشير' : dev.deviceRole === 'admin' ? 'إدارة' : dev.deviceRole === 'kds' ? 'مطبخ' : 'شامل'})
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyCloudUrl(`${liveCloudOrigin}/?app=pos&store=${encodeURIComponent(webSyncSession.storeCode)}`)}
                          className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>نسخ رابط الكاشير</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyCloudUrl(`${liveCloudOrigin}/?app=admin&store=${encodeURIComponent(webSyncSession.storeCode)}`)}
                          className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>نسخ رابط الإدارة</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyCloudUrl(`${liveCloudOrigin}/?app=kds&store=${encodeURIComponent(webSyncSession.storeCode)}`)}
                          className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>نسخ رابط المطبخ KDS</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={onTriggerManualCloudSync}
                          disabled={isSyncingCloud}
                          className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${isSyncingCloud ? 'animate-spin' : ''}`} />
                          <span>مزامنة الآن</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDisconnectWebStoreSync}
                          className="px-3.5 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          <span>فصل هذا الجهاز</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Secondary Optional Google/Firebase Cloud Section */}
              <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                        النسخ الاحتياطي والمزامنة السحابية عبر حساب Google (اختياري)
                      </span>
                      {cloudUser ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] text-[11px] font-semibold whitespace-nowrap shrink-0">
                          متصل سحابياً
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] text-[11px] font-semibold whitespace-nowrap shrink-0">
                          غير مفعل (اختياري)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
                      خيار إضافي إذا أردت ربط حساب Google الشخصي كنسخة احتياطية سحابية إضافية بجانب المزامنة المباشرة عبر الويب بالأعلى.
                    </p>
                  </div>

                  {cloudUser ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={onTriggerManualCloudSync}
                        disabled={isSyncingCloud}
                        className="px-4 py-2.5 rounded-full bg-[#131518] dark:bg-[#2B2F34] hover:opacity-90 text-white text-xs font-bold flex items-center gap-1.5 transition-opacity cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw
                          className={`h-4 w-4 ${isSyncingCloud ? 'animate-spin' : ''}`}
                        />
                        <span>مزامنة الآن</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleGoogleSignOut}
                        className="px-3.5 py-2.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>إيقاف</span>
                      </button>
                    </div>
                  ) : authOriginStatus.supported ? (
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      className="px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-2 transition-opacity shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      <LogIn className="h-4 w-4" />
                      <span>ربط الحساب السحابي (Google)</span>
                    </button>
                  ) : (
                    <a
                      href={liveCloudAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-2 transition-opacity shrink-0 whitespace-nowrap"
                    >
                      <ExternalLink className="h-4 w-4" />
                      <span>فتح النسخة السحابية لربط Google</span>
                    </a>
                  )}
                </div>

                {!cloudUser && !authOriginStatus.supported && (
                  <div className="mt-4 rounded-2xl border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 bg-[var(--md-sys-color-secondary-container)]/70 dark:bg-[var(--md-sys-color-secondary-container)]/30 p-4 space-y-2.5">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="h-4 w-4 text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] shrink-0 mt-0.5" />
                      <div className="space-y-1 text-xs">
                        <div className="font-bold text-[var(--md-sys-color-on-surface)]">
                          {authOriginStatus.reason === 'private_lan_ip'
                            ? `تشغيل عبر عنوان شبكة محلية (${authOriginStatus.hostname})`
                            : 'أنت تشغّل الآن النسخة المعزولة من ملف الجهاز (بدون نطاق ويب)'}
                        </div>
                        <p className="text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                          {authOriginStatus.reason === 'private_lan_ip'
                            ? 'تمنع سياسة أمان Google تسجيل الدخول السحابي من عناوين الشبكة المحلية. لربط حساب Google والمزامنة بين الأجهزة، افتح الرابط السحابي الرسمي أدناه.'
                            : 'تمنع سياسة أمان المتصفح وGoogle تسجيل الدخول السحابي من ملفات القرص المباشرة (file://). يعمل البيع والفواتير والنسخ الاحتياطي هنا محلياً 100%، وللربط السحابي عبر الأجهزة افتح النسخة السحابية على المتصفح:'}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <a
                        href={liveCloudAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-full bg-[#131518] dark:bg-[#2B2F34] hover:opacity-90 text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition-opacity whitespace-nowrap"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>تشغيل النسخة السحابية لإتمام ربط Google</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopyCloudUrl()}
                        className="px-3.5 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {copiedCloudUrl ? (
                          <Check className="h-3.5 w-3.5 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedCloudUrl ? 'تم نسخ الرابط!' : 'نسخ رابط المزامنة السحابي'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {cloudUser && (
                  <div className="mt-4 pt-4 border-t border-[var(--md-sys-color-outline-variant)] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="bg-[var(--md-sys-color-surface-container-low)] rounded-2xl p-3 border border-[var(--md-sys-color-outline-variant)]">
                      <span className="text-[var(--md-sys-color-on-surface-variant)] block text-[11px] font-medium">الحساب المتصل</span>
                      <span className="font-bold text-[var(--md-sys-color-on-surface)] truncate block mt-0.5">
                        {cloudUser.email}
                      </span>
                    </div>
                    <div className="bg-[var(--md-sys-color-surface-container-low)] rounded-2xl p-3 border border-[var(--md-sys-color-outline-variant)]">
                      <span className="text-[var(--md-sys-color-on-surface-variant)] block text-[11px] font-medium">حالة الأمان</span>
                      <span className="font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] flex items-center gap-1 mt-0.5">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                        مشفر ومحمي بصلاحيات مشددة
                      </span>
                    </div>
                    <div className="bg-[var(--md-sys-color-surface-container-low)] rounded-2xl p-3 border border-[var(--md-sys-color-outline-variant)]">
                      <span className="text-[var(--md-sys-color-on-surface-variant)] block text-[11px] font-medium">آخر مزامنة سحابية</span>
                      <span className="font-mono font-bold text-[var(--md-sys-color-on-surface)] block mt-0.5 tabular-nums">
                        {lastCloudSyncIso
                          ? new Date(lastCloudSyncIso).toLocaleTimeString('ar-EG')
                          : 'متزامن تلقائياً'}
                      </span>
                    </div>
                  </div>
                )}

                {/* Unified Branch Code for linking Cashier + Admin + KDS of the same branch */}
                <div className="mt-4 pt-4 border-t border-[var(--md-sys-color-outline-variant)] space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <label htmlFor="branch-cloud-code-input" className="text-xs font-bold text-[var(--md-sys-color-on-surface)] block">
                        كود ربط الفرع الموحد (الكاشير + الإدارة + موبايل المالك + KDS):
                      </label>
                      <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                        أدخل نفس الكود في جهاز الكاشير وفي موبايل المالك وسجل دخول بحساب Google لمتابعة المبيعات والتقارير لحظياً من أي مكان:
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="branch-cloud-code-input"
                      type="text"
                      dir="ltr"
                      value={branchCloudCode}
                      onChange={(e) => setBranchCloudCode(e.target.value.toUpperCase())}
                      placeholder="BRANCH-MAIN-01"
                      className="flex-1 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2 text-xs font-mono font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const saved = setActiveStoreCloudCode(branchCloudCode || 'BRANCH-MAIN-01');
                        setBranchCloudCode(saved);
                        if (cloudUser) {
                          await onTriggerManualCloudSync();
                        }
                        setStatusMessage({
                          type: 'success',
                          text: `تم تثبيت كود ربط الفرع (${saved}) بنجاح! ضع نفس الكود في جهاز الإدارة أو الكاشير ليتم الربط الفوري لنفس الفرع.`,
                        });
                      }}
                      className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold transition-opacity cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      حفظ كود ربط الفرع وتحديث المزامنة
                    </button>
                  </div>

                  {/* Outbox Queue & Mobile Admin Pairing Strip */}
                  <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
                    <div>
                      <span className="font-bold text-[var(--md-sys-color-on-surface)] block">
                        طابور المزامنة المحلية:{' '}
                        <span className={pendingOutboxCount > 0 || getOutboxPendingCount() > 0 ? 'text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]' : 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'}>
                          {Math.max(pendingOutboxCount, getOutboxPendingCount()) > 0
                            ? `${Math.max(pendingOutboxCount, getOutboxPendingCount())} حركة محفوظة مؤقتاً بانتظار الرفع`
                            : 'جميع الحركات والفواتير مرفوعة ومتزامنة 100%'}
                        </span>
                      </span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)] block mt-0.5 font-mono break-all" dir="ltr">
                        {liveCloudAppUrl}
                      </span>
                    </div>
                    {cloudUser && (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await flushStoreOutboxQueue(cloudUser);
                          setStatusMessage({
                            type: 'success',
                            text:
                              res.flushed > 0
                                ? `تم رفع ${res.flushed} حركة معلقة للسحابة بنجاح (المتبقي: ${res.remaining}).`
                                : 'لا توجد حركات معلقة أو تم فحص الطابور بنجاح.',
                          });
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-[#131518] dark:bg-[#2B2F34] hover:opacity-90 text-white font-bold transition-opacity cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        دفع الحركات المعلقة الآن
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Multi-Staff Firebase RBAC Section */}
              {cloudUser && (
                <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Users className="h-5 w-5 text-[var(--md-sys-color-primary)] shrink-0" />
                      <div>
                        <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                          صلاحيات الموظفين السحابية (Multi-Staff Google RBAC)
                        </h3>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
                          دعوة الموظفين ببريد Google مع تحديد الدور (مدير فرع / محاسب / كاشير / شاشة مطبخ KDS) وإمكانية الإيقاف الفوري.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void refreshCloudStaffRbac()}
                      disabled={staffRbacLoading}
                      className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${staffRbacLoading ? 'animate-spin' : ''}`} />
                      <span>تحديث القائمة</span>
                    </button>
                  </div>

                  {/* Owner: Invite New Staff Member */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setRbacSubmitting(true);
                      try {
                        const invite = await createStoreStaffInvite({
                          user: cloudUser,
                          storeId: branchCloudCode || undefined,
                          brandName: currentStoreName,
                          businessType: currentBusinessType,
                          email: staffInviteEmail,
                          displayName: staffInviteName,
                          role: staffInviteRole,
                          branchId: staffInviteBranchId || 'b1',
                        });
                        setStaffInviteEmail('');
                        setStaffInviteName('');
                        setStatusMessage({
                          type: 'success',
                          text: `تم إصدار كود الدعوة (${invite.inviteId}) للبريد ${invite.emailLower}. انسخ الكود وأرسله للموظف لتفعيل حسابه.`,
                        });
                        await refreshCloudStaffRbac();
                      } catch (err) {
                        setStatusMessage({
                          type: 'error',
                          text: err instanceof Error ? err.message : 'تعذر إصدار دعوة الموظف.',
                        });
                      } finally {
                        setRbacSubmitting(false);
                      }
                    }}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3.5"
                  >
                    <div className="sm:col-span-3 space-y-1">
                      <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                        اسم الموظف
                      </label>
                      <input
                        type="text"
                        required
                        value={staffInviteName}
                        onChange={(e) => setStaffInviteName(e.target.value)}
                        placeholder="مثال: أحمد محمود"
                        className="w-full h-9 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-4 space-y-1">
                      <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                        بريد Google للموظف
                      </label>
                      <input
                        type="email"
                        dir="ltr"
                        required
                        value={staffInviteEmail}
                        onChange={(e) => setStaffInviteEmail(e.target.value)}
                        placeholder="staff@gmail.com"
                        className="w-full h-9 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-mono font-semibold text-[var(--md-sys-color-on-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-3 space-y-1">
                      <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                        الصلاحية السحابية
                      </label>
                      <select
                        value={staffInviteRole}
                        onChange={(e) => setStaffInviteRole(e.target.value as CloudStaffRole)}
                        className="w-full h-9 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                      >
                        <option value="cashier">كاشير (مبيعات ووردية فقط)</option>
                        <option value="manager">مدير فرع (مبيعات + مرتجعات + تقارير)</option>
                        <option value="accountant">محاسب (تقارير + مصروفات)</option>
                        <option value="kds">شاشة مطبخ KDS (تجهيز فقط)</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2 flex items-end">
                      <button
                        type="submit"
                        disabled={rbacSubmitting}
                        className="w-full h-9 px-3 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 disabled:opacity-60 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <UserPlus className="h-3.5 w-3.5 shrink-0" />
                        <span>إصدار دعوة</span>
                      </button>
                    </div>
                  </form>

                  {/* Invites & Claimed Staff Lists */}
                  {(staffInvites.length > 0 || staffMembers.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] p-3 space-y-2">
                        <div className="font-bold text-[var(--md-sys-color-on-surface)] flex items-center justify-between">
                          <span>الدعوات الصادرة ({staffInvites.length})</span>
                        </div>
                        <div className="space-y-1.5 max-h-40 overflow-y-auto">
                          {staffInvites.map((inv) => (
                            <div
                              key={inv.inviteId}
                              className="rounded-xl bg-[var(--md-sys-color-surface-container-low)] p-2.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="font-bold truncate">{inv.displayName}</div>
                                <div className="text-[11px] font-mono text-[var(--md-sys-color-on-surface-variant)] truncate" dir="ltr">
                                  {inv.emailLower} · {inv.inviteId}
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopyCloudUrl(
                                      `${liveCloudOrigin}/?store=${encodeURIComponent(
                                        inv.storeId
                                      )}&invite=${encodeURIComponent(inv.inviteId)}`
                                    )
                                  }
                                  className="px-2 py-1 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[10px] font-bold cursor-pointer"
                                  title="نسخ رابط الدعوة"
                                >
                                  نسخ
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await setStoreStaffInviteActive({
                                      storeId: inv.storeId,
                                      inviteId: inv.inviteId,
                                      active: !inv.active,
                                    });
                                    await refreshCloudStaffRbac();
                                  }}
                                  className={`px-2 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                                    inv.active
                                      ? 'bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] dark:bg-[var(--md-sys-color-error)]/60 dark:text-[var(--md-sys-color-on-error-container)]'
                                      : 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] dark:bg-[var(--md-sys-color-primary)]/60 dark:text-[var(--md-sys-color-on-primary-container)]'
                                  }`}
                                >
                                  {inv.active ? 'إلغاء' : 'تفعيل'}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] p-3 space-y-2">
                        <div className="font-bold text-[var(--md-sys-color-on-surface)]">
                          أعضاء الفريق المفعلون ({staffMembers.length})
                        </div>
                        <div className="space-y-1.5 max-h-40 overflow-y-auto">
                          {staffMembers.map((mem) => (
                            <div
                              key={mem.uid}
                              className="rounded-xl bg-[var(--md-sys-color-surface-container-low)] p-2.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="font-bold truncate flex items-center gap-1.5">
                                  <span>{mem.displayName}</span>
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--md-sys-color-surface-container)] font-mono">
                                    {mem.role}
                                  </span>
                                </div>
                                <div className="text-[11px] font-mono text-[var(--md-sys-color-on-surface-variant)] truncate" dir="ltr">
                                  {mem.emailLower}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={async () => {
                                  await setStoreStaffMemberAccess({
                                    storeId: mem.storeId,
                                    staffUid: mem.uid,
                                    active: !mem.active,
                                  });
                                  await refreshCloudStaffRbac();
                                }}
                                className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 shrink-0 cursor-pointer ${
                                  mem.active
                                    ? 'bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] dark:bg-[var(--md-sys-color-error)]/60 dark:text-[var(--md-sys-color-on-error-container)]'
                                    : 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] dark:bg-[var(--md-sys-color-primary)]/60 dark:text-[var(--md-sys-color-on-primary-container)]'
                                }`}
                              >
                                <Ban className="h-3 w-3" />
                                <span>{mem.active ? 'إيقاف فوري' : 'إعادة تفعيل'}</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Staff Side: Claim Invite / Active Membership */}
                  <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-3.5 space-y-2.5">
                    {myStaffMembership ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <UserCheck className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] shrink-0" />
                          <span>
                            عضوية الموظف السحابية:{' '}
                            <strong>{myStaffMembership.displayName}</strong> · الدور:{' '}
                            <strong className="font-mono">{myStaffMembership.role}</strong>
                          </span>
                        </div>
                        <StatusIndicator
                          tone={myStaffMembership.active ? 'success' : 'danger'}
                          label={myStaffMembership.active ? 'صلاحية نشطة' : 'تم إيقاف الصلاحية'}
                        />
                      </div>
                    ) : (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          setRbacSubmitting(true);
                          try {
                            const member = await claimStoreStaffInvite({
                              user: cloudUser,
                              storeId: claimStoreIdInput,
                              inviteCode: claimInviteCodeInput,
                            });
                            setMyStaffMembership(member);
                            setBranchCloudCode(member.storeId);
                            setStatusMessage({
                              type: 'success',
                              text: `تم ربط حسابك السحابي بمتجر (${member.storeId}) بصلاحية (${member.role}) بنجاح!`,
                            });
                          } catch (err) {
                            setStatusMessage({
                              type: 'error',
                              text: err instanceof Error ? err.message : 'تعذر قبول دعوة الموظف.',
                            });
                          } finally {
                            setRbacSubmitting(false);
                          }
                        }}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                      >
                        <div className="sm:col-span-4 space-y-1">
                          <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                            انضمام موظف: كود المتجر
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            required
                            value={claimStoreIdInput}
                            onChange={(e) => setClaimStoreIdInput(e.target.value)}
                            placeholder="STORE-01"
                            className="w-full h-9 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-mono font-bold"
                          />
                        </div>
                        <div className="sm:col-span-4 space-y-1">
                          <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                            كود الدعوة (INV_...)
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            required
                            value={claimInviteCodeInput}
                            onChange={(e) => setClaimInviteCodeInput(e.target.value.toUpperCase())}
                            placeholder="INV_XXXXXXXXXXXX"
                            className="w-full h-9 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-mono font-bold"
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <button
                            type="submit"
                            disabled={rbacSubmitting}
                            className="w-full h-9 px-3 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                          >
                            قبول الدعوة والربط كموظف
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              )}

              {/* Offline Full Backup & Restore */}
              <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-5 space-y-4">
                <div className="flex items-center gap-2.5">
                  <Database className="h-5 w-5 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                  <div>
                    <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                      النسخ الاحتياطي الشامل للنظام على جهازك (حفظ واسترجاع)
                    </h3>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
                      احفظ نسخة كاملة من جميع الأصناف، الريسبي، الفواتير، الموردين، والإعدادات في ملف واحد على جهازك أو الفلاشة.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      downloadFullSystemBackup(
                        {
                          exportedBy: cloudUser?.email || 'local_admin',
                          businessType: currentBusinessType,
                          storeName: currentStoreName,
                        },
                        backupRecoveryKeyInput
                      );
                      const hasRecoveryKey = String(backupRecoveryKeyInput || '').trim().length > 0;
                      setStatusMessage({
                        type: 'success',
                        text: hasRecoveryKey
                          ? 'تم تحميل نسخة مشفرة بمفتاح الاسترجاع. احتفظ بالمفتاح في مكان آمن لان الملف لن يفتح بدونه.'
                          : 'تم تحميل ملف النسخة الاحتياطية الكاملة للنشاط على جهازك بنجاح!',
                      });
                    }}
                    className="p-4 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[#131518] hover:text-white hover:border-[#131518] text-[var(--md-sys-color-on-surface)] transition-colors flex items-center justify-between group cursor-pointer"
                  >
                    <div className="text-right">
                      <div className="font-bold text-xs">تحميل نسخة احتياطية كاملة</div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] group-hover:text-slate-300 mt-0.5">
                        ملف نسخة احتياطية يشمل كل الأصناف والفواتير وحسابات الآجل والموردين
                      </div>
                    </div>
                    <Download className="h-5 w-5 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-white shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => jsonBackupInputRef.current?.click()}
                    className="p-4 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-primary)] hover:text-white hover:border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-surface)] transition-colors flex items-center justify-between group cursor-pointer"
                  >
                    <div className="text-right">
                      <div className="font-bold text-xs">استعادة نسخة احتياطية سابقة</div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-primary-container)] mt-0.5">
                        رفع ملف النسخة الاحتياطية لاسترجاع كل البيانات فوراً
                      </div>
                    </div>
                    <Upload className="h-5 w-5 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] group-hover:text-white shrink-0" />
                  </button>
                  <input
                    ref={jsonBackupInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleJsonRestoreChange}
                    className="hidden"
                  />
                </div>

                {/* OWNER DECISION (recovery key): a backup sealed with a key restores on ANY PC. */}
                <div className="rounded-2xl border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 bg-[var(--md-sys-color-secondary-container)]/40 dark:bg-[var(--md-sys-color-secondary-container)]/20 p-4 space-y-3">
                  <div>
                    <h4 className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                      مفتاح استرجاع للنسخة الاحتياطية (ينصح به)
                    </h4>
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium mt-0.5">
                      بدون مفتاح، النسخة بتتفتح على نفس الجهاز بس (السيريال هو ملح التشفير). حدد مفتاحاً
                      قبل التحميل ولن يفتح الملف إلا به — على أي جهاز تاني.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={backupRecoveryKeyInput}
                      onChange={(e) => setBackupRecoveryKeyInput(e.target.value.toUpperCase())}
                      placeholder="XXXX-XXXX-XXXX"
                      dir="ltr"
                      className="flex-1 min-w-[180px] h-10 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono text-xs text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => setBackupRecoveryKeyInput(generateRecoveryKey())}
                      className="h-10 px-3 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-bold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-secondary-container)] hover:text-white transition-colors cursor-pointer"
                    >
                      توليد مفتاح
                    </button>
                    <button
                      type="button"
                      onClick={() => setBackupRecoveryKeyInput('')}
                      className="h-10 px-3 rounded-xl border border-[var(--md-sys-color-outline-variant)] text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] cursor-pointer"
                    >
                      من غير مفتاح
                    </button>
                  </div>
                  {backupRecoveryKeyInput ? (
                    <p className="text-[11px] font-mono text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)] text-center tracking-wider" dir="ltr">
                      {normalizeRecoveryKey(backupRecoveryKeyInput)
                        ? 'المفتاح صالح'
                        : `${backupRecoveryKeyInput.replace(/[^A-Z0-9]/gi, '').length}/12 حرفاً`}
                    </p>
                  ) : null}
                </div>

                {restoreNeedsKey && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      runBackupRestore(pendingRestoreContent, restoreRecoveryKeyInput);
                    }}
                    className="rounded-2xl border border-[var(--hesba-warn)] dark:border-[var(--hesba-warn)] bg-[var(--md-sys-color-secondary-container)]/60 dark:bg-[var(--md-sys-color-secondary-container)]/30 p-4 space-y-2"
                  >
                    <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                      الملف مُشفَّر — اكتب مفتاح الاسترجاع:
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={restoreRecoveryKeyInput}
                        onChange={(e) => setRestoreRecoveryKeyInput(e.target.value.toUpperCase())}
                        placeholder="XXXX-XXXX-XXXX"
                        dir="ltr"
                        className="flex-1 min-w-[180px] h-10 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono text-xs text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        required
                      />
                      <button
                        type="submit"
                        className="h-10 px-4 rounded-xl bg-[var(--md-sys-color-primary)] text-white text-xs font-bold cursor-pointer"
                      >
                        فتح واستعادة
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Offline Storage Resilience & Local Vault */}
              <div className="rounded-2xl border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 bg-[var(--md-sys-color-primary-container)]/30 dark:bg-[var(--md-sys-color-primary)]/20 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-2xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center shrink-0">
                      <HardDrive className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                          حماية التخزين المحلي والأمان أوفلاين
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 whitespace-nowrap shrink-0">
                          شغال 100% بدون نت
                        </span>
                      </div>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium mt-0.5">
                        حماية مزدوجة ضد مسح المتصفح: تخزين مستمر محمي + خزنة داخلية مشفرة + نسخ تلقائي على جهازك.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveImmediateVaultSnapshot}
                    className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold transition-opacity flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Save className="h-3.5 w-3.5 shrink-0" />
                    <span>حفظ لقطة فورية في الخزنة</span>
                  </button>
                </div>

                {/* Storage Health & Persistence Status Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-3.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-semibold">حالة التخزين على الجهاز:</div>
                      <div className="flex items-center gap-1.5 mt-1">
                        {storageHealth?.isPersisted ? (
                          <>
                            <CheckCircle2 className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] shrink-0" />
                            <span className="text-xs font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                              تخزين دائم محمي من المسح
                            </span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="h-4 w-4 text-[var(--hesba-warn)] shrink-0" />
                            <span className="text-xs font-bold text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--hesba-warn)]">
                              تخزين متصفح قياسي
                            </span>
                          </>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        {storageHealth?.isPersisted
                          ? 'المتصفح ونظام التشغيل لن يقوموا بمسح البيانات تلقائياً.'
                          : 'يمكنك قفل التخزين الدائم لمنع المتصفح من مسح البيانات.'}
                      </div>
                    </div>
                    {!storageHealth?.isPersisted && (
                      <button
                        type="button"
                        onClick={handleRequestPersistence}
                        disabled={isRequestingPersistence}
                        className="px-3 py-1.5 rounded-full bg-[var(--hesba-warn)] hover:bg-[var(--hesba-warn)] text-white text-[11px] font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        {isRequestingPersistence ? 'جاري القفل...' : 'قفل التخزين الآن'}
                      </button>
                    )}
                  </div>

                  <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-3.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-semibold">مساحة القرص الصلب (Hard Disk):</div>
                      <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] mt-1 font-mono tabular-nums">
                        {formatStorageBytes(storageHealth?.usageBytes)} مستخدمة
                        {storageHealth?.quotaBytes ? ` من أصل ${formatStorageBytes(storageHealth.quotaBytes)}` : ''}
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        قاعدة البيانات المحلية تكفي لملايين الفواتير والعمليات.
                      </div>
                    </div>
                    <div className="h-8 w-8 rounded-2xl bg-[var(--md-sys-color-surface-container)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                      <Database className="h-4 w-4" />
                    </div>
                  </div>
                </div>

                {/* Auto-backup on shift close toggle */}
                <div className="rounded-2xl border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 bg-[var(--md-sys-color-surface-container-lowest)] p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="h-5 w-5 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                        النسخ الاحتياطي التلقائي على الجهاز عند تقفيل الوردية
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        يقوم النظام تلقائياً بتنزيل ملف نسخة احتياطية على جهازك فور إغلاق الوردية، لحفظ كافة المعاملات أوفلاين.
                      </div>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      aria-label="تفعيل النسخ الاحتياطي التلقائي عند تقفيل الوردية"
                      checked={autoBackupEnabled}
                      onChange={(e) => handleToggleAutoBackup(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-[var(--md-sys-color-surface-container-high)] peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--md-sys-color-primary)]"></div>
                  </label>
                </div>

                {/* Local Vault Snapshots History */}
                {vaultSnapshots.length > 0 && (
                  <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                      <span className="flex items-center gap-1.5">
                        <RotateCcw className="h-3.5 w-3.5 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
                        <span>لقطات الخزنة المحلية المحفوظة على هذا الجهاز ({vaultSnapshots.length}):</span>
                      </span>
                      <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">محفوظة في الخزنة الداخلية للجهاز</span>
                    </div>

                    <div className="max-h-40 overflow-y-auto space-y-1.5 divide-y divide-[var(--md-sys-color-outline-variant)]/60">
                      {vaultSnapshots.slice(0, 5).map((snap) => (
                        <div
                          key={snap.id}
                          className="pt-2 first:pt-0 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="tabular-nums">
                            <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                              {snap.dateStr} — {new Date(snap.timestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            <span className="text-[var(--md-sys-color-on-surface-variant)] text-[10px] mr-2">
                              ({snap.recordsCount} سجل محلي)
                            </span>
                          </div>

                          {confirmVaultRestoreId === snap.id ? (
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">تأكيد الاستعادة؟</span>
                              <button
                                type="button"
                                onClick={() => handleRestoreVaultSnapshot(snap.id)}
                                className="px-2.5 py-1 rounded-full bg-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error)] text-white text-[10px] font-bold transition-colors cursor-pointer"
                              >
                                نعم، استرجاع
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmVaultRestoreId(null)}
                                className="px-2.5 py-1 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-[10px] font-semibold transition-colors cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmVaultRestoreId(snap.id)}
                              className="px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] text-[var(--md-sys-color-on-surface)] text-[10px] font-bold transition-colors cursor-pointer"
                            >
                              استعادة هذه اللقطة
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'excel' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                    إدارة الأصناف السريعة عبر Microsoft Excel — مخصص لنشاطك
                  </h3>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium mt-1">
                    بدل إدخال الأصناف صنفاً بصنف، يمكنك تحميل قالب Excel الجاهز لنشاطك، ملء الأصناف والأسعار والأرصدة، ثم رفعه بضغطة زر واحدة. (العدد الحالي: <span className="tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">{products.length}</span> صنف).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      downloadMenuCsvTemplate(currentBusinessType);
                      setStatusMessage({
                        type: 'info',
                        text: 'تم تنزيل قالب Excel المخصص لنشاطك. افتحه وأضف أصنافك ثم ارفعه من زر الاستيراد.',
                      });
                    }}
                    className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)] text-right transition-colors flex flex-col justify-between gap-3 cursor-pointer"
                  >
                    <FileSpreadsheet className="h-6 w-6 text-[var(--md-sys-color-on-surface)]" />
                    <div>
                      <div className="font-bold text-xs text-[var(--md-sys-color-on-surface)]">
                        1. تحميل قالب إكسل لنشاطك
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        شيت Excel جاهز بأمثلة النشاط والعناوين العربية
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      exportProductsToCsv(products, currentBusinessType);
                      setStatusMessage({
                        type: 'success',
                        text: `تم تصدير ${products.length} صنف إلى ملف Excel بنجاح!`,
                      });
                    }}
                    className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)] text-right transition-colors flex flex-col justify-between gap-3 cursor-pointer"
                  >
                    <Download className="h-6 w-6 text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)]" />
                    <div>
                      <div className="font-bold text-xs text-[var(--md-sys-color-on-surface)]">
                        2. تصدير المنيو الحالي لـ Excel
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        تعديل الأسعار والأرصدة بالجملة
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => csvInputRef.current?.click()}
                    className="p-4 rounded-2xl bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-right transition-opacity flex flex-col justify-between gap-3 cursor-pointer"
                  >
                    <Upload className="h-6 w-6 text-[var(--md-sys-color-on-primary)]" />
                    <div>
                      <div className="font-bold text-xs text-[var(--md-sys-color-on-primary)]">
                        3. استيراد ملف Excel جاهز
                      </div>
                      <div className="text-[11px] opacity-90 mt-0.5">
                        إضافة وتحديث الأصناف دفعة واحدة
                      </div>
                    </div>
                  </button>
                  <input
                    ref={csvInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleCsvFileChange}
                    className="hidden"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'printer' && (
            <div className="space-y-4">
              <PrinterLabPanel />
              <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                      الربط المباشر بالطابعة الحرارية (شبكة IP / كابل USB) ودرج النقدية
                    </h3>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                      يدعم جميع طابعات الكاشير الحرارية (Xprinter / Epson / Star / Rongta / Bixolon) عبر شبكة الـ IP أو كابل USB أو البلوتوث.
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap shrink-0 ${
                      printerStatus.connected
                        ? 'bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60'
                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--md-sys-color-outline-variant)]'
                    }`}
                  >
                    {printerStatus.deviceName}
                  </span>
                </div>

                {/* 1. Network IP Printer Box */}
                <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] p-4 space-y-3">
                  <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    أولاً: ربط طابعة الكاشير عبر الشبكة (Network IP / LAN / Wi-Fi)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-2">
                      <label htmlFor="printer-ip-input" className="block text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                        عنوان IP الطابعة (المطبوع في ورقة التست):
                      </label>
                      <input
                        id="printer-ip-input"
                        type="text"
                        dir="ltr"
                        value={modalPrinterIp}
                        onChange={(e) => {
                          setModalPrinterIp(e.target.value);
                          try {
                            localStorage.setItem('hisba_printer_mode', 'network_ip');
                            localStorage.setItem('hisba_printer_ip', e.target.value.trim());
                          } catch {}
                        }}
                        placeholder="192.168.1.200"
                        className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)] text-xs focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="printer-port-input" className="block text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                        المنفذ (Port):
                      </label>
                      <input
                        id="printer-port-input"
                        type="text"
                        dir="ltr"
                        value={modalPrinterPort}
                        onChange={(e) => {
                          setModalPrinterPort(e.target.value);
                          try {
                            localStorage.setItem('hisba_printer_port', e.target.value.trim() || '9100');
                          } catch {}
                        }}
                        placeholder="9100"
                        className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)] text-xs focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5">
                    <button
                      type="button"
                      onClick={async () => {
                        const cleanIp = modalPrinterIp.trim();
                        const cleanPort = parseInt(modalPrinterPort || '9100', 10) || 9100;
                        try {
                          localStorage.setItem('hisba_printer_mode', 'network_ip');
                          localStorage.setItem('hisba_printer_ip', cleanIp);
                          localStorage.setItem('hisba_printer_port', String(cleanPort));
                        } catch {}
                        setStatusMessage({
                          type: 'info',
                          text: `جاري فحص الاتصال الفعلي بطابعة الشبكة على (${cleanIp}:${cleanPort})...`,
                        });
                        const testBytes = buildTestPageEscPosRasterBytes(`${cleanIp}:${cleanPort}`, '80mm', true, true);
                        const res = await sendToNetworkIpPrinter(cleanIp, cleanPort, testBytes);
                        if (res.ok) {
                          const usedIp = res.discoveredIp || cleanIp;
                          if (res.discoveredIp) setModalPrinterIp(res.discoveredIp);
                          try {
                            localStorage.setItem('hisba_printer_verified_ok', 'true');
                          } catch {}
                          setPrinterStatus(getDirectPrinterStatus());
                          setStatusMessage({
                            type: 'success',
                            text: `تم الاتصال الفعلي بطابعة الشبكة (${usedIp}:${cleanPort}) وطباعة فاتورة الاختبار بنجاح!`,
                          });
                        } else {
                          try {
                            localStorage.setItem('hisba_printer_verified_ok', 'false');
                          } catch {}
                          setPrinterStatus(getDirectPrinterStatus());
                          setStatusMessage({
                            type: 'error',
                            text: `تعذر الاتصال بطابعة الشبكة على (${cleanIp}:${cleanPort}) — تأكد من توصيل الطابعة بالراوتر وعلى نفس الشبكة المحلية، أو اطبع عبر نافذة النظام بالأسفل.`,
                          });
                        }
                      }}
                      className="py-2.5 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-opacity"
                    >
                      <Printer className="h-4 w-4" />
                      <span>فحص واختبار طابعة الشبكة (<span className="tabular-nums font-mono">{modalPrinterIp}</span>)</span>
                    </button>
                  </div>
                </div>

                {/* 2. USB Cable Printer Box */}
                <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] p-4 space-y-3">
                  <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    ثانياً: ربط طابعة الكاشير عبر كابل (USB Cable المباشر أو طابعة النظام)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          localStorage.setItem('hisba_printer_mode', 'usb_otg');
                        } catch {}
                        if (!hasActiveDirectHardware()) {
                          printTestReceiptViaCleanIframe('كابل USB / طابعة النظام', 'Windows / System Printer', '80mm');
                          setStatusMessage({
                            type: 'info',
                            text: 'تم فتح نافذة طباعة النظام فوراً — اختر طابعتك المتصلة واضغط طباعة.',
                          });
                          return;
                        }
                        const testBytes = buildTestPageEscPosRasterBytes('USB Direct Cable', '80mm', true, true);
                        const bridgeUsb = await sendToUsbPrinterViaBridge(testBytes);
                        if (bridgeUsb.ok) {
                          try {
                            localStorage.setItem('hisba_printer_verified_ok', 'true');
                          } catch {}
                          setPrinterStatus(getDirectPrinterStatus());
                          setStatusMessage({
                            type: 'success',
                            text: `تمت طباعة فاتورة الاختبار مباشرة عبر كابل USB (${bridgeUsb.printerName}) بنجاح!`,
                          });
                          return;
                        }
                        printTestReceiptViaCleanIframe('كابل USB / طابعة النظام', 'Windows / System Printer', '80mm');
                        setStatusMessage({
                          type: 'info',
                          text: 'تم فتح نافذة طباعة النظام — اختر طابعتك المتصلة واضغط طباعة.',
                        });
                      }}
                      className="p-3.5 rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 hover:border-[var(--md-sys-color-primary)] text-right transition-all flex flex-col justify-between gap-1.5 cursor-pointer"
                    >
                      <Printer className="h-5 w-5 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
                      <div>
                        <div className="font-bold text-xs text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                          طباعة اختبار عبر نافذة النظام
                        </div>
                        <div className="text-[11px] text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] mt-0.5">
                          يطبع على أي طابعة USB أو شبكة معرفة على الجهاز
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={handlePairUsb}
                      className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)] text-right transition-all flex flex-col justify-between gap-1.5 cursor-pointer"
                    >
                      <Usb className="h-5 w-5 text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)]" />
                      <div>
                        <div className="font-bold text-xs text-[var(--md-sys-color-on-surface)]">
                          إقران مباشر بطابعة كابل USB
                        </div>
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                          بحث فعلي عن طابعة كابل USB متصلة بالجهاز
                        </div>
                      </div>
                    </button>
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={handleKickDrawer}
                      className="w-full py-2.5 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer transition-opacity"
                    >
                      <LockOpen className="h-4 w-4" />
                      <span>فحص وفتح درج النقدية الفعلي</span>
                    </button>
                  </div>
                </div>

                {/* 2B. Kitchen Ticket Separation & Dual-Printer Routing */}
                <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-[var(--md-sys-color-on-surface)]">
                        توجيه بون المطبخ والبار وفصل القص التلقائي
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        يمنع خروج فاتورة العميل وبون المطبخ في ورقة واحدة متصلة ويُفعّل القص التلقائي بينهما
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'same_printer_cut' as const, label: 'نفس الطابعة مع قص بين البونين' },
                      { id: 'network_ip' as const, label: 'طابعة شبكة مستقلة للمطبخ (IP)' },
                      { id: 'windows_printer' as const, label: 'طابعة ويندوز / USB للمطبخ' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setModalKitchenMode(opt.id);
                          savePrinterConfig({ kitchenPrinterMode: opt.id });
                        }}
                        className={`p-2.5 rounded-2xl border text-right font-semibold text-[11px] transition-colors cursor-pointer ${
                          modalKitchenMode === opt.id
                            ? 'bg-[#131518] dark:bg-[#111417] text-white border-[#131518] dark:border-[var(--md-sys-color-primary)]/60'
                            : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {modalKitchenMode === 'network_ip' && (
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label className="block text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                          عنوان IP طابعة المطبخ:
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={modalKitchenIp}
                          onChange={(e) => {
                            setModalKitchenIp(e.target.value);
                            savePrinterConfig({ kitchenPrinterIp: e.target.value });
                          }}
                          placeholder="192.168.1.201"
                          className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-1.5 font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] text-xs focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                          المنفذ:
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={modalKitchenPort}
                          onChange={(e) => {
                            setModalKitchenPort(e.target.value);
                            savePrinterConfig({
                              kitchenPrinterPort: parseInt(e.target.value || '9100', 10) || 9100,
                            });
                          }}
                          placeholder="9100"
                          className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-1.5 font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] text-xs focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                        />
                      </div>
                    </div>
                  )}

                  {modalKitchenMode === 'windows_printer' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                        اسم طابعة المطبخ في الويندوز:
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={modalKitchenPrinterName}
                        onChange={(e) => {
                          setModalKitchenPrinterName(e.target.value);
                          savePrinterConfig({ kitchenPrinterName: e.target.value });
                        }}
                        placeholder="Kitchen-XP80"
                        className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-1.5 font-mono text-[var(--md-sys-color-on-surface)] text-xs focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                      />
                    </div>
                  )}

                  <label className="flex items-center gap-2 cursor-pointer text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                    <input
                      type="checkbox"
                      checked={modalSeparateBrowserSlips}
                      onChange={(e) => {
                        setModalSeparateBrowserSlips(e.target.checked);
                        savePrinterConfig({ separateBrowserSlips: e.target.checked });
                      }}
                      className="rounded border-[var(--md-sys-color-outline-variant)]"
                    />
                    <span>فصل فاتورة العميل عن بون المطبخ في مهمتي طباعة منفصلتين بالمتصفح</span>
                  </label>

                  <div className="p-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-[11px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    عند تفعيل طابعة المطبخ المستقلة، يُرسل كل بون لوجهته المحددة مع قص الورق تلقائياً بين فاتورة العميل وبون المطبخ.
                  </div>
                </div>

                {/* 3. Biometric Attendance Device (ZKTeco / Hikvision TCP 4370) */}
                <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                        ثالثاً: توصيل وفحص جهاز البصمة والحضور والانصراف
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        يتحقق فعلياً من وجود جهاز البصمة على الشبكة المحلية أو عبر كابل USB المباشر.
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap shrink-0 ${
                        bioVerifiedConnected
                          ? 'bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'
                          : 'bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]'
                      }`}
                    >
                      {bioVerifiedConnected ? (
                        <span>متصل فعلياً (<span className="font-mono tabular-nums">{modalBioIp}:{modalBioPort}</span>)</span>
                      ) : (
                        <span>غير متصل بجهاز بصمة حالياً</span>
                      )}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-2">
                      <label htmlFor="bio-ip-input" className="block text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                        عنوان الشبكة (IP) لجهاز البصمة:
                      </label>
                      <input
                        id="bio-ip-input"
                        type="text"
                        dir="ltr"
                        value={modalBioIp}
                        onChange={(e) => {
                          setModalBioIp(e.target.value);
                          setBioVerifiedConnected(false);
                        }}
                        placeholder="192.168.1.201"
                        className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-xs font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)] focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="bio-port-input" className="block text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                        المنفذ:
                      </label>
                      <input
                        id="bio-port-input"
                        type="text"
                        dir="ltr"
                        value={modalBioPort}
                        onChange={(e) => {
                          setModalBioPort(e.target.value);
                          setBioVerifiedConnected(false);
                        }}
                        placeholder="4370"
                        className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-xs font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)] text-center focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setStatusMessage({
                          type: 'info',
                          text: `جاري الفحص الفعلي للاتصال بجهاز البصمة على (${modalBioIp}:${modalBioPort})...`,
                        });
                        const res = await testBiometricDeviceConnection(modalBioIp, modalBioPort);
                        if (res.connected) {
                          if (res.resolvedIp) setModalBioIp(res.resolvedIp);
                          setBioVerifiedConnected(true);
                          setBioLiveEvent(res.message);
                          setStatusMessage({
                            type: 'success',
                            text: res.message,
                          });
                        } else {
                          setBioVerifiedConnected(false);
                          setBioLiveEvent(res.message);
                          setStatusMessage({
                            type: 'error',
                            text: res.message,
                          });
                        }
                      }}
                      className="py-2.5 px-3 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-opacity"
                    >
                      <span>فحص الاتصال الفعلي بجهاز البصمة</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        const res = await connectUsbBiometricReader();
                        setBioVerifiedConnected(res.connected);
                        setBioLiveEvent(res.message);
                        setStatusMessage({
                          type: res.connected ? 'success' : 'error',
                          text: res.message,
                        });
                      }}
                      className="py-2.5 px-3 rounded-full bg-[#131518] dark:bg-[#2B2F34] hover:opacity-90 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-opacity"
                    >
                      <Usb className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)]" />
                      <span>إقران جهاز بصمة عبر كابل USB المباشر</span>
                    </button>
                  </div>

                  {bioLiveEvent && (
                    <div
                      className={`rounded-2xl border px-3.5 py-2.5 text-xs font-semibold ${
                        bioVerifiedConnected
                          ? 'bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60'
                          : 'bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60'
                      }`}
                    >
                      {bioLiveEvent}
                    </div>
                  )}
                </div>

                {/* 4. Electronic Entry Gate & Turnstile */}
                <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                        رابعاً: توصيل وفحص بوابة الدخول الإلكترونية للأعضاء
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        يتحقق فعلياً من وجود بوابة الدخول عبر كابل التوصيل المباشر أو بوابة الشبكة قبل إرسال أمر الفتح.
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold transition-all border whitespace-nowrap shrink-0 ${
                        modalGateOpenState === 'open_granted'
                          ? 'bg-[var(--md-sys-color-primary)] text-white border-[var(--md-sys-color-primary)]'
                          : gateVerifiedConnected
                          ? 'bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60'
                          : 'bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60'
                      }`}
                    >
                      {modalGateOpenState === 'open_granted'
                        ? 'البوابة مفتوحة فعلياً الآن'
                        : gateVerifiedConnected
                        ? 'البوابة متصلة وجاهزة'
                        : 'غير متصل ببوابة دخول حالياً'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-2">
                      <label htmlFor="gate-ip-input" className="block text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                        عنوان الشبكة (IP) لوحدة تحكم البوابة:
                      </label>
                      <input
                        id="gate-ip-input"
                        type="text"
                        dir="ltr"
                        value={modalGateIp}
                        onChange={(e) => {
                          setModalGateIp(e.target.value);
                          setGateVerifiedConnected(false);
                          saveGateHardwareConfig({
                            ...getGateHardwareConfig(),
                            networkGateIp: e.target.value,
                          });
                        }}
                        placeholder="192.168.1.205"
                        className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-xs font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)] focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await connectUsbRelayGate();
                          setGateVerifiedConnected(res.connected);
                          setModalGateMessage(res.message);
                          setStatusMessage({
                            type: res.connected ? 'success' : 'error',
                            text: res.message,
                          });
                        }}
                        className="w-full py-2 px-3 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Usb className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
                        <span>إقران كابل البوابة (USB)</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setStatusMessage({
                          type: 'info',
                          text: `جاري الفحص الفعلي لاتصال بوابة الدخول على (${modalGateIp})...`,
                        });
                        const res = await testNetworkGateConnection(modalGateIp);
                        setGateVerifiedConnected(res.connected);
                        setModalGateMessage(res.message);
                        setStatusMessage({
                          type: res.connected ? 'success' : 'error',
                          text: res.message,
                        });
                      }}
                      className="py-2.5 px-3 rounded-full bg-[#131518] dark:bg-[#2B2F34] hover:opacity-90 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-opacity"
                    >
                      <span>فحص اتصال بوابة الشبكة (<span className="font-mono tabular-nums">{modalGateIp}</span>)</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        const res = await triggerTurnstileRelayPulse(3);
                        if (res.opened) {
                          setGateVerifiedConnected(true);
                          setModalGateOpenState('open_granted');
                          const msg = `تم إرسال أمر فتح البوابة الفعلية بنجاح — البوابة مفتوحة لمدة ${res.durationSec} ثوانٍ.`;
                          setModalGateMessage(msg);
                          setStatusMessage({ type: 'success', text: msg });
                          appendGateAccessLog({
                            eventType: 'manual_override',
                            memberName: 'فتح بوابة الدخول من الإدارة',
                            memberCode: 'ADMIN-OPEN',
                            triggeredByRole: 'owner',
                            notes: 'فتح فعلي لبوابة الدخول من إعدادات التوصيل',
                            relayOpened: true,
                          });
                          setTimeout(() => setModalGateOpenState('closed'), 3200);
                        } else {
                          setGateVerifiedConnected(false);
                          setModalGateOpenState('closed');
                          const errMsg =
                            res.error ||
                            'فشل فتح البوابة: لا يوجد جهاز بوابة دخول متصل حالياً.';
                          setModalGateMessage(errMsg);
                          setStatusMessage({ type: 'error', text: errMsg });
                        }
                      }}
                      className="py-2.5 px-3 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-opacity"
                    >
                      <LockOpen className="h-4 w-4" />
                      <span>إرسال نبضة فتح البوابة الفعلية (3 ثوانٍ)</span>
                    </button>
                  </div>

                  {modalGateMessage && (
                    <div
                      className={`rounded-2xl px-3.5 py-2.5 text-xs font-bold border ${
                        gateVerifiedConnected
                          ? 'bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60'
                          : 'bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60'
                      }`}
                    >
                      {modalGateMessage}
                    </div>
                  )}
                </div>

                {/* 5. Digital Scale & Barcode Scanner Test */}
                <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] p-4 space-y-3">
                  <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    خامساً: فحص الميزان الإلكتروني وقارئ الباركود الفعلي
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const nav = navigator as any;
                          if (!nav.serial) {
                            const msg =
                              'متصفحك الحالي لا يدعم التوصيل المباشر للميزان — استخدم متصفح Chrome أو Edge على الكمبيوتر.';
                            setModalScaleReading({ ok: false, text: msg });
                            setStatusMessage({ type: 'error', text: msg });
                            return;
                          }
                          const port = await nav.serial.requestPort();
                          await port.open({ baudRate: 9600 });
                          playBiometricSuccessBeep();
                          const okMsg =
                            'تم الاتصال الفعلي بمنفذ الميزان الإلكتروني بنجاح.';
                          setModalScaleReading({ ok: true, text: okMsg });
                          setStatusMessage({ type: 'success', text: okMsg });
                        } catch (err: any) {
                          const errMsg =
                            err?.name === 'NotFoundError'
                              ? 'فشل الاتصال بالميزان: لا يوجد ميزان إلكتروني متصل بالكمبيوتر حالياً.'
                              : `تعذر فتح منفذ الميزان: ${err?.message || 'غير متصل'}`;
                          setModalScaleReading({ ok: false, text: errMsg });
                          setStatusMessage({ type: 'error', text: errMsg });
                        }
                      }}
                      className="py-2.5 px-3 rounded-full bg-[#131518] dark:bg-[#2B2F34] hover:opacity-90 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-opacity"
                    >
                      <Usb className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)]" />
                      <span>إقران وفحص الميزان الإلكتروني (USB)</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <label htmlFor="live-barcode-test-input" className="sr-only">
                        امسح باركود بقارئ الـ USB هنا ثم Enter
                      </label>
                      <input
                        id="live-barcode-test-input"
                        type="text"
                        dir="ltr"
                        value={liveBarcodeTestInput}
                        onChange={(e) => setLiveBarcodeTestInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && liveBarcodeTestInput.trim()) {
                            playBiometricSuccessBeep();
                            const code = liveBarcodeTestInput.trim();
                            const msg = `تم استلام قراءة باركود فعلية من القارئ: (${code})`;
                            setModalScaleReading({ ok: true, text: msg });
                            setStatusMessage({ type: 'success', text: msg });
                            setLiveBarcodeTestInput('');
                          }
                        }}
                        placeholder="امسح باركود بقارئ الـ USB هنا ثم Enter..."
                        className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-xs font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)] focus:outline-none focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)]"
                      />
                    </div>
                  </div>
                  {modalScaleReading && (
                    <div
                      className={`rounded-2xl border px-3.5 py-2.5 text-xs font-semibold ${
                        modalScaleReading.ok
                          ? 'bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60'
                          : 'bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60'
                      }`}
                    >
                      {modalScaleReading.text}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'onboarding' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--hesba-warn)] dark:border-[var(--md-sys-color-secondary-container)]/60 bg-[var(--md-sys-color-secondary-container)]/50 dark:bg-[var(--md-sys-color-secondary-container)]/25 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                      <Store className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
                      <span>معالج تهيئة المتجر وبدء دورة التشغيل الفعلية</span>
                    </h3>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">
                      يمكنك من هنا تخصيص اسم المتجر ونشاطه وبدء دورة العمل الفعلية للمبيعات من الفاتورة رقم #1.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="onboarding-store-name" className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                      اسم المتجر / المطعم / الكافيه الجديد:
                    </label>
                    <input
                      id="onboarding-store-name"
                      type="text"
                      value={newStoreName}
                      onChange={(e) => setNewStoreName(e.target.value)}
                      placeholder="مثال: كافيه ومحمصة السلطان"
                      className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>

                  <div>
                    <label htmlFor="onboarding-business-type" className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                      نوع النشاط التجاري للعميل:
                    </label>
                    <select
                      id="onboarding-business-type"
                      value={getPinnedBuildSectorId() || newBusinessType}
                      disabled={Boolean(getPinnedBuildSectorId())}
                      onChange={(e) => {
                        if (getPinnedBuildSectorId()) return;
                        setNewBusinessType(e.target.value as BusinessActivityMode);
                      }}
                      className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)] disabled:opacity-80"
                    >
                      {getActiveSectorsCatalog().map((sector) => (
                        <option key={sector.id} value={sector.id}>
                          {sector.emoji} {sector.labelAr} ({sector.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="onboarding-tax-number" className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                      الرقم الضريبي للمتجر (يظهر على الفاتورة):
                    </label>
                    <input
                      id="onboarding-tax-number"
                      type="text"
                      value={newTaxNumber}
                      onChange={(e) => setNewTaxNumber(e.target.value)}
                      placeholder="300-000-000"
                      className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2 text-xs font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>

                  <div>
                    <label htmlFor="onboarding-admin-pin" className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                      كود PIN المدير العام الجديد:
                    </label>
                    <input
                      id="onboarding-admin-pin"
                      type="text"
                      dir="ltr"
                      maxLength={8}
                      value={newAdminPin}
                      onChange={(e) => setNewAdminPin(e.target.value.replace(/\D/g, ''))}
                      required
                      minLength={4}
                      placeholder="4 أرقام على الأقل — مطلوب"
                      className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2 text-xs font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)] text-center focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                </div>

                {/* Reset Scope Options */}
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    اختر نوع التصفير والتهيئة:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setResetScope('clear_transactions_keep_menu')}
                      className={`p-3.5 rounded-2xl border-2 text-right transition-all cursor-pointer ${
                        resetScope === 'clear_transactions_keep_menu'
                          ? 'border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-surface-container-lowest)] shadow-xs'
                          : 'border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)]/60 hover:bg-[var(--md-sys-color-surface-container-lowest)]'
                      }`}
                    >
                      <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                        1. تصفير المبيعات والفواتير فقط (مع بقاء المنيو الجاهز)
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
                        يمسح جميع الفواتير والمصاريف وتقارير الورديات السابقة للبدء من فاتورة #1 مع الاحتفاظ بالأصناف الحالية.
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setResetScope('factory_blank_store')}
                      className={`p-3.5 rounded-2xl border-2 text-right transition-all cursor-pointer ${
                        resetScope === 'factory_blank_store'
                          ? 'border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)] bg-[var(--md-sys-color-error-container)]/40 dark:bg-[var(--md-sys-color-error)]/30 shadow-xs'
                          : 'border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)]/60 hover:bg-[var(--md-sys-color-surface-container-lowest)]'
                      }`}
                    >
                      <div className="text-xs font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">
                        2. تصفير شامل (0 فواتير + منيو فارغ تماماً)
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
                        يمسح الفواتير والأصناف بالكامل لرفع شيت Excel جديد أو إدخال الأصناف الخاصة بك من الصفر.
                      </div>
                    </button>
                  </div>
                </div>

                <label htmlFor="auto-backup-before-reset" className="flex items-center gap-2 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] cursor-pointer pt-1">
                  <input
                    id="auto-backup-before-reset"
                    type="checkbox"
                    checked={autoBackupBeforeReset}
                    onChange={(e) => setAutoBackupBeforeReset(e.target.checked)}
                    className="h-4 w-4 rounded border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-primary-container)] focus:ring-[var(--md-sys-color-primary)]"
                  />
                  <span>
                    تنزيل نسخة احتياطية كاملة على الجهاز قبل التصفير للأمان
                  </span>
                </label>

                <div className="pt-2 border-t border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 flex items-center justify-between gap-3">
                  {!confirmResetStep ? (
                    <button
                      type="button"
                      onClick={() => setConfirmResetStep(true)}
                      className="w-full py-3 rounded-full bg-[var(--hesba-warn)] hover:bg-[var(--hesba-warn)] text-white text-xs font-bold flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>بدء تأسيس المتجر الجديد وتصفير بيانات الديمو</span>
                    </button>
                  ) : (
                    <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-2 bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60 p-3 rounded-2xl">
                      <span className="text-xs font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">
                        هل أنت متأكد من تصفير الديمو وتهيئة متجر «{newStoreName || 'المتجر الجديد'}»؟
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            // SECURITY (audit C-04): a factory reset used to silently fall back to
                            // the classic `1234` admin PIN, leaving a brand-new store with a PIN
                            // every employee already knows. The owner must choose one now.
                            if (!/^\d{4,8}$/.test(newAdminPin.trim())) {
                              setStatusMessage({
                                type: 'error',
                                text: 'اختر كود PIN للمدير العام من 4 إلى 8 أرقام قبل تنفيذ التصفير — لا يُقبل ترك الحقل فارغاً.',
                              });
                              return;
                            }
                            if (autoBackupBeforeReset) {
                              downloadFullSystemBackup({
                                exportedBy: cloudUser?.email || 'pre_reset_backup',
                              });
                            }
                            if (onFactoryResetNewStore) {
                              onFactoryResetNewStore({
                                storeName: newStoreName.trim() || 'متجر جديد',
                                taxNumber: newTaxNumber.trim() || '300-000-000',
                                commercialRecord: newCommRecord.trim() || 'القاهرة',
                                businessType: newBusinessType,
                                newAdminPin: newAdminPin.trim(),
                                resetScope,
                              });
                            }
                            setConfirmResetStep(false);
                            setStatusMessage({
                              type: 'success',
                              text: `تم تأسيس «${newStoreName}» وتصفير بيانات الديمو بنجاح! المنظومة جاهزة للعمل الفعلي من فاتورة #1.`,
                            });
                          }}
                          className="px-4 py-2 rounded-full bg-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error)] text-white text-xs font-bold transition cursor-pointer"
                        >
                          نعم، اعتمد التصفير والتأسيس الآن
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetStep(false)}
                          className="px-3.5 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-semibold cursor-pointer"
                        >
                          تراجع
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};
