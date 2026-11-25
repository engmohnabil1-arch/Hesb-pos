import React, { useState } from 'react';
import {
  ShieldCheck,
  Key,
  Receipt,
  Check,
  FileImage,
  Upload,
  Settings,
  Printer,
  Monitor,
  Layers,
  Calculator,
  EyeOff,
  Lock,
  Bluetooth,
  Smartphone,
  Trash2,
  FileText,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  MapPin,
  Plus,
  X
} from 'lucide-react';
import {
  AppPermissions,
  ReceiptSettings,
  SystemSetupConfig,
  KitchenWorkflowMode,
  Branch
} from '../types';
import {
  buildTestPageEscPosRasterBytes,
  sendToNetworkIpPrinter,
  sendToUsbPrinterViaBridge,
  downloadWindowsPrinterBridgeInstaller,
  pairWebUsbPrinter,
  pairWebSerialPrinter,
  printTestReceiptViaCleanIframe,
  checkLocalBridgeAlive,
  hasActiveDirectHardware,
  getSavedPrinterConfig,
  savePrinterConfig,
} from '../utils/directPrinter';
import {
  getOwnerDisplayPin,
  encryptPinForStorage,
} from '../utils/securityEngine';
import {
  executeDemoDataReset,
  executeFullFactoryReset,
} from '../services/resetService';

interface PermissionsViewProps {
  permissions: AppPermissions;
  onUpdatePermissions: (newPerms: AppPermissions) => void;
  adminPin: string;
  onUpdateAdminPin: (newPin: string) => void;
  managerPin?: string;
  onUpdateManagerPin?: (newPin: string) => void;
  cashierPin?: string;
  onUpdateCashierPin?: (newPin: string) => void;
  receiptSettings?: ReceiptSettings;
  onSaveReceiptSettings?: (newSettings: ReceiptSettings) => void;
  onOpenReceiptSettings?: () => void;
  systemSetup?: SystemSetupConfig;
  onUpdateSystemSetup?: (newConfig: SystemSetupConfig) => void;
  branches?: Branch[];
  activeBranch?: Branch;
  onSelectBranch?: (branch: Branch) => void;
  onUpdateBranches?: (nextBranches: Branch[]) => void;
}

export const PermissionsView: React.FC<PermissionsViewProps> = ({
  permissions,
  onUpdatePermissions,
  adminPin,
  onUpdateAdminPin,
  managerPin = '',
  onUpdateManagerPin,
  cashierPin = '',
  onUpdateCashierPin,
  receiptSettings,
  onSaveReceiptSettings,
  onOpenReceiptSettings,
  systemSetup,
  onUpdateSystemSetup,
  branches = [],
  activeBranch,
  onSelectBranch,
  onUpdateBranches,
}) => {
  const [newBranchNameInput, setNewBranchNameInput] = useState<string>('');
  const [activeSettingsTab, setActiveSettingsTab] = useState<
    | 'branding_printers'
    | 'financial_rules'
    | 'permissions'
    | 'security_themes'
    | 'android_google_play'
  >('branding_printers');

  const [draftReceipt, setDraftReceipt] = useState<ReceiptSettings>(() => {
    return (
      receiptSettings || {
        logoUrl: '',
        showLogo: true,
        logoWidth: 120,
        monochromeFilter: true,
        cafeName: 'حِسبة POS — لإدارة المطاعم والأنشطة التجارية',
        cafeSubName: 'الفرع الرئيسي',
        taxNumber: '310-894-221',
        commercialRecord: 'ت.س 99421 القاهرة',
        footerNote: 'شكراً لزيارتكم.. نسعد بخدمتكم دائماً',
      }
    );
  });

  React.useEffect(() => {
    if (receiptSettings) {
      setDraftReceipt(receiptSettings);
    }
  }, [receiptSettings]);

  const updateDraftReceiptField = (field: keyof ReceiptSettings, value: any) => {
    const next: ReceiptSettings = {
      ...draftReceipt,
      [field]: value,
    };
    setDraftReceipt(next);
    if (onSaveReceiptSettings) {
      onSaveReceiptSettings(next);
    }
  };

  // Universal Printer Engine (Bluetooth / Wi-Fi LAN IP / USB OTG / System Print) & Google Play Compliance State
  const [printerConnectionMode, setPrinterConnectionMode] = useState<
    'bluetooth' | 'network_ip' | 'usb_otg' | 'system_print'
  >(() => {
    return (localStorage.getItem('hisba_printer_mode') as any) || 'bluetooth';
  });
  const [networkPrinterIp, setNetworkPrinterIp] = useState<string>(() => {
    return localStorage.getItem('hisba_printer_ip') || '192.168.1.200';
  });
  const [networkPrinterPort, setNetworkPrinterPort] = useState<string>(() => {
    return localStorage.getItem('hisba_printer_port') || '9100';
  });
  const [btPrinterName, setBtPrinterName] = useState<string>(() => {
    return (
      localStorage.getItem('hisba_bt_printer_name') ||
      'لم يتم إقران طابعة مباشرة بعد (يستخدم نافذة طباعة النظام)'
    );
  });
  const [btPrinterConnected, setBtPrinterConnected] = useState<boolean>(() => {
    return localStorage.getItem('hisba_printer_verified_ok') === 'true';
  });
  const [btPaperWidth, setBtPaperWidth] = useState<'58mm' | '80mm' | 'A4'>(() => {
    return (localStorage.getItem('hisba_printer_paper_width') as any) || '80mm';
  });
  const [btAutoCut, setBtAutoCut] = useState<boolean>(() => {
    return localStorage.getItem('hisba_printer_autocut') !== 'false';
  });
  const [btCashDrawerKick, setBtCashDrawerKick] = useState<boolean>(() => {
    return localStorage.getItem('hisba_printer_drawer_kick') !== 'false';
  });
  const initialSavedPrinter = getSavedPrinterConfig();
  const [cashierPrinterName, setCashierPrinterName] = useState<string>(
    () => initialSavedPrinter.cashierPrinterName
  );
  const [kitchenPrinterEnabled, setKitchenPrinterEnabled] = useState<boolean>(
    () => initialSavedPrinter.kitchenPrinterEnabled
  );
  const [kitchenPrinterMode, setKitchenPrinterMode] = useState<
    'same_printer_cut' | 'network_ip' | 'windows_printer'
  >(() => initialSavedPrinter.kitchenPrinterMode);
  const [kitchenPrinterIp, setKitchenPrinterIp] = useState<string>(
    () => initialSavedPrinter.kitchenPrinterIp || '192.168.1.201'
  );
  const [kitchenPrinterPort, setKitchenPrinterPort] = useState<string>(
    () => String(initialSavedPrinter.kitchenPrinterPort || 9100)
  );
  const [kitchenPrinterName, setKitchenPrinterName] = useState<string>(
    () => initialSavedPrinter.kitchenPrinterName
  );
  const [separateBrowserSlips, setSeparateBrowserSlips] = useState<boolean>(
    () => initialSavedPrinter.separateBrowserSlips
  );
  const [btStatusMessage, setBtStatusMessage] = useState<string>('');
  const [showPrivacyModal, setShowPrivacyModal] = useState<boolean>(false);
  const [showDeleteAccountConfirm, setShowDeleteAccountConfirm] = useState<boolean>(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState<string>('');
  const [deletionSubmittedMsg, setDeletionSubmittedMsg] = useState<string>('');

  const persistPrinterConfig = (
    mode = printerConnectionMode,
    ip = networkPrinterIp,
    port = networkPrinterPort,
    width = btPaperWidth,
    cut = btAutoCut,
    kick = btCashDrawerKick
  ) => {
    savePrinterConfig({
      mode,
      ip: ip.trim(),
      port: parseInt(port.trim() || '9100', 10) || 9100,
      paperWidth: width,
      autoCut: cut,
      drawerKick: kick,
      cashierPrinterName: cashierPrinterName.trim(),
      kitchenPrinterEnabled,
      kitchenPrinterMode,
      kitchenPrinterIp: kitchenPrinterIp.trim(),
      kitchenPrinterPort: parseInt(kitchenPrinterPort.trim() || '9100', 10) || 9100,
      kitchenPrinterName: kitchenPrinterName.trim(),
      separateBrowserSlips,
    });
  };

  const handlePairBluetoothPrinter = async () => {
    persistPrinterConfig();
    if (printerConnectionMode === 'network_ip') {
      const cleanIp = networkPrinterIp.trim();
      const cleanPort = parseInt(networkPrinterPort.trim() || '9100', 10) || 9100;
      setBtStatusMessage(`جاري الفحص الفعلي للاتصال بطابعة الشبكة على ${cleanIp}:${cleanPort}...`);

      const testBytes = buildTestPageEscPosRasterBytes(
        `${cleanIp}:${cleanPort}`,
        btPaperWidth,
        btAutoCut,
        btCashDrawerKick
      );
      const res = await sendToNetworkIpPrinter(cleanIp, cleanPort, testBytes);
      if (res.ok) {
        const finalIp = res.discoveredIp || cleanIp;
        const netName = `Network ESC/POS (${finalIp}:${cleanPort})`;
        setBtPrinterName(netName);
        setBtPrinterConnected(true);
        localStorage.setItem('hisba_bt_printer_name', netName);
        localStorage.setItem('hisba_printer_verified_ok', 'true');
        if (res.discoveredIp && res.discoveredIp !== cleanIp) {
          setNetworkPrinterIp(res.discoveredIp);
          persistPrinterConfig('network_ip', res.discoveredIp, networkPrinterPort);
        }
        setBtStatusMessage(
          `تم الاتصال الفعلي بطابعة الشبكة (${finalIp}:${cleanPort}) وطباعة صفحة الاختبار بنجاح.`
        );
      } else {
        setBtPrinterConnected(false);
        localStorage.setItem('hisba_printer_verified_ok', 'false');
        setBtStatusMessage(
          `فشل الاتصال بطابعة الشبكة على (${cleanIp}:${cleanPort}) — لا توجد طابعة متصلة بهذا العنوان حالياً أو أن موصل الطباعة للويندوز غير مشغل! تأكد من توصيل الطابعة بالراوتر، أو حمّل موصل الشبكة من الزر بالأسفل.`
        );
      }
      return;
    }

    if (printerConnectionMode === 'usb_otg') {
      setBtStatusMessage('جاري البحث الفعلي عن طابعة كابل USB متصلة بالجهاز...');
      const testBytes = buildTestPageEscPosRasterBytes(
        'USB Direct Cable',
        btPaperWidth,
        btAutoCut,
        btCashDrawerKick
      );
      const bridgeUsb = await sendToUsbPrinterViaBridge(testBytes);
      if (bridgeUsb.ok) {
        const pName = bridgeUsb.printerName || 'طابعة كابل USB مباشر';
        setBtPrinterName(pName);
        setBtPrinterConnected(true);
        localStorage.setItem('hisba_bt_printer_name', pName);
        localStorage.setItem('hisba_printer_verified_ok', 'true');
        setBtStatusMessage(`تم الاتصال الفعلي بطابعة الكابل (${pName}) وطباعة فاتورة الاختبار بنجاح.`);
        return;
      }
      try {
        const usbRes = await pairWebUsbPrinter();
        setBtPrinterName(usbRes.deviceName);
        setBtPrinterConnected(true);
        localStorage.setItem('hisba_bt_printer_name', usbRes.deviceName);
        localStorage.setItem('hisba_printer_verified_ok', 'true');
        setBtStatusMessage(`تم توصيل طابعة الكابل المباشر USB بنجاح: ${usbRes.deviceName}`);
        return;
      } catch {}
      try {
        const serRes = await pairWebSerialPrinter(9600);
        setBtPrinterName(serRes.deviceName);
        setBtPrinterConnected(true);
        localStorage.setItem('hisba_bt_printer_name', serRes.deviceName);
        localStorage.setItem('hisba_printer_verified_ok', 'true');
        setBtStatusMessage('تم توصيل طابعة كابل USB/Serial المباشر بنجاح.');
        return;
      } catch {}
      setBtPrinterConnected(false);
      localStorage.setItem('hisba_printer_verified_ok', 'false');
      setBtStatusMessage(
        'لم يتم العثور على طابعة كابل USB متصلة حالياً! تأكد من توصيل كابل الطابعة بالجهاز، أو استخدم زر «طباعة صفحة اختبار فورية».'
      );
      return;
    }

    if (printerConnectionMode === 'system_print') {
      const sysName = 'نافذة طباعة النظام القياسية (Windows / Android Print)';
      setBtPrinterName(sysName);
      setBtPrinterConnected(false);
      localStorage.setItem('hisba_bt_printer_name', sysName);
      setBtStatusMessage(
        'تم الضبط على نافذة طباعة النظام القياسية — اضغط «طباعة صفحة اختبار فورية» لفتح نافذة اختيار الطابعة.'
      );
      return;
    }

    setBtStatusMessage('جاري البحث الفعلي عن طابعات البلوتوث القريبة...');
    try {
      const navAny = navigator as any;
      if (navAny.bluetooth && typeof navAny.bluetooth.requestDevice === 'function') {
        const device = await navAny.bluetooth.requestDevice({
          acceptAllDevices: true,
          optionalServices: ['000018f0-0000-1000-8000-00805f9b34fb'],
        });
        if (device) {
          const name = device.name || 'Bluetooth Thermal Printer';
          setBtPrinterName(name);
          setBtPrinterConnected(true);
          localStorage.setItem('hisba_bt_printer_name', name);
          localStorage.setItem('hisba_printer_verified_ok', 'true');
          setBtStatusMessage(`تم الاقتران الفعلي بنجاح مع طابعة البلوتوث: ${name}`);
          return;
        }
      }
      setBtPrinterConnected(false);
      localStorage.setItem('hisba_printer_verified_ok', 'false');
      setBtStatusMessage('متصفحك الحالي لا يدعم البلوتوث المباشر أو لم يتم العثور على طابعة بلوتوث.');
    } catch (_err) {
      setBtPrinterConnected(false);
      localStorage.setItem('hisba_printer_verified_ok', 'false');
      setBtStatusMessage('لم يتم اختيار أي طابعة بلوتوث — تأكد من تشغيل الطابعة والبلوتوث.');
    }
  };

  React.useEffect(() => {
    checkLocalBridgeAlive().catch(() => {});
  }, []);

  const handleTestBluetoothPrint = async () => {
    persistPrinterConfig();
    const modeLabel =
      printerConnectionMode === 'bluetooth'
        ? 'البلوتوث الشامل'
        : printerConnectionMode === 'network_ip'
        ? `الشبكة ${networkPrinterIp}:${networkPrinterPort}`
        : printerConnectionMode === 'usb_otg'
        ? 'كابل USB المباشر'
        : 'طابعة النظام';

    if (!hasActiveDirectHardware()) {
      printTestReceiptViaCleanIframe(modeLabel, btPrinterName, btPaperWidth);
      setBtStatusMessage(
        `تم فتح نافذة طباعة الاختبار (${btPaperWidth}) فوراً — اختر طابعتك المتصلة واضغط Print.`
      );
      return;
    }

    if (printerConnectionMode === 'network_ip') {
      const cleanIp = networkPrinterIp.trim();
      const cleanPort = parseInt(networkPrinterPort.trim() || '9100', 10) || 9100;
      setBtStatusMessage(`جاري إرسال فاتورة الاختبار إلى طابعة الشبكة ${cleanIp}:${cleanPort}...`);
      const testBytes = buildTestPageEscPosRasterBytes(
        `${cleanIp}:${cleanPort}`,
        btPaperWidth,
        btAutoCut,
        btCashDrawerKick
      );
      const res = await sendToNetworkIpPrinter(cleanIp, cleanPort, testBytes);
      if (res.ok) {
        const finalIp = res.discoveredIp || cleanIp;
        if (res.discoveredIp && res.discoveredIp !== cleanIp) {
          setNetworkPrinterIp(res.discoveredIp);
          persistPrinterConfig('network_ip', res.discoveredIp, networkPrinterPort);
        }
        setBtStatusMessage(
          `تمت طباعة فاتورة الاختبار مباشرة على طابعة الشبكة (${finalIp}:${cleanPort}) بنجاح.`
        );
        return;
      }
      if (res.error && res.error !== 'BRIDGE_NOT_RUNNING') {
        setBtStatusMessage(`تنبيه: ${res.error}`);
        return;
      }
      setBtStatusMessage(
        `جاري الطباعة عبر نافذة النظام، أو اضغط "تشغيل موصل طابعة الشبكة الفوري" للطباعة الفورية الصامتة على ${cleanIp}:${cleanPort}`
      );
      printTestReceiptViaCleanIframe(modeLabel, `${cleanIp}:${cleanPort}`, btPaperWidth);
      return;
    }

    if (printerConnectionMode === 'usb_otg') {
      const testBytes = buildTestPageEscPosRasterBytes(
        'USB Direct Cable',
        btPaperWidth,
        btAutoCut,
        btCashDrawerKick
      );
      const bridgeUsb = await sendToUsbPrinterViaBridge(testBytes);
      if (bridgeUsb.ok) {
        setBtStatusMessage(
          `تمت طباعة فاتورة الاختبار مباشرة عبر كابل USB (${bridgeUsb.printerName || 'USB'}) بنجاح.`
        );
        return;
      }
    }

    setBtStatusMessage(`تم إرسال صفحة الاختبار (${btPaperWidth}) عبر (${modeLabel}) إلى ${btPrinterName}`);
    printTestReceiptViaCleanIframe(modeLabel, btPrinterName, btPaperWidth);
  };

  const [localPerms, setLocalPerms] = useState<AppPermissions>(permissions);
  const [newAdminPin, setNewAdminPin] = useState<string>('');
  const [newManagerPin, setNewManagerPin] = useState<string>('');
  const [newCashierPin, setNewCashierPin] = useState<string>('');
  const [pinChangeSuccess, setPinChangeSuccess] = useState<string>('');
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  const currentSetup: SystemSetupConfig = systemSetup || {
    deviceEdition: 'cashier_edition',
    kitchenWorkflow: 'dual_printers',
    themeId: 'royal_gold',
    autoPrintOnCheckout: true,
    instantPrintSkipPreview: true,
    allowCashierThemeSwitch: false,
    taxRatePercent: 14,
    defaultDeliveryFee: 25,
    defaultOpeningFloat: 500,
    blindShiftClosing: true,
  };

  const triggerSavedBanner = () => {
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const handleToggle = (
    role: keyof AppPermissions,
    field: string,
    value: boolean
  ) => {
    const updated = {
      ...localPerms,
      [role]: {
        ...localPerms[role],
        [field]: value,
      },
    };
    setLocalPerms(updated);
    onUpdatePermissions(updated);
    triggerSavedBanner();
  };

  const handleMaxDiscountChange = (val: number) => {
    const updated = {
      ...localPerms,
      cashier: {
        ...localPerms.cashier,
        maxDiscountPercent: val,
      },
    };
    setLocalPerms(updated);
    onUpdatePermissions(updated);
    triggerSavedBanner();
  };

  const handleAdminPinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newAdminPin.length === 4 && /^\d+$/.test(newAdminPin)) {
      onUpdateAdminPin(encryptPinForStorage(newAdminPin));
      setPinChangeSuccess('تم تشفير وتحديث الرقم السري لمالك النشاط (Owner PIN) بنجاح');
      setNewAdminPin('');
      setTimeout(() => setPinChangeSuccess(''), 3000);
    }
  };

  const handleManagerPinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      newManagerPin.length === 4 &&
      /^\d+$/.test(newManagerPin) &&
      onUpdateManagerPin
    ) {
      onUpdateManagerPin(encryptPinForStorage(newManagerPin));
      setPinChangeSuccess('تم تشفير وتحديث باسورد مدير الفرع / الصالة (Manager PIN) بنجاح');
      setNewManagerPin('');
      setTimeout(() => setPinChangeSuccess(''), 3000);
    }
  };

  const handleCashierPinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      newCashierPin.length === 4 &&
      /^\d+$/.test(newCashierPin) &&
      onUpdateCashierPin
    ) {
      onUpdateCashierPin(encryptPinForStorage(newCashierPin));
      setPinChangeSuccess('تم تشفير وتحديث رمز دخول الكاشير (Cashier PIN) بنجاح');
      setNewCashierPin('');
      setTimeout(() => setPinChangeSuccess(''), 3000);
    }
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      {/* Top Section Header */}
      <div className="rounded-2xl border border-[#E4E4DF] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#0B0F14] text-emerald-400 flex items-center justify-center shrink-0">
            <Settings className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#0B0F14]">
              إعدادات النظام الشاملة (خاصة بالمالك فقط)
            </h2>
            <p className="text-xs text-[#525A65] mt-0.5">
              مقسمة إلى أقسام واضحة للتحكم في البون واللوجو، الضرائب والدرج، صلاحيات الكاشير، وأرقام الدخول والطابعات
            </p>
          </div>
        </div>

        {saveSuccess && (
          <div className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold whitespace-nowrap shrink-0">
            <Check className="h-4 w-4" />
            <span>تم حفظ الإعدادات تلقائياً</span>
          </div>
        )}
      </div>

      {/* Clean 5-Tab Navigation for Settings (Zero Clipping) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5">
        {[
          {
            id: 'branding_printers',
            label: '1. هوية المكان والبون',
            sub: 'اللوجو والاسم والعنوان والطابعات',
            icon: Printer,
          },
          {
            id: 'financial_rules',
            label: '2. الضرائب والدرج والخدمة',
            sub: 'الضريبة والفكة والجرد الأعمى',
            icon: Calculator,
          },
          {
            id: 'permissions',
            label: '3. صلاحيات ورقابة الكاشير',
            sub: 'قفل الحذف والخصم والأسعار',
            icon: ShieldCheck,
          },
          {
            id: 'security_themes',
            label: '4. أرقام الدخول والأجهزة',
            sub: 'رموز الدخول ووظيفة كل جهاز',
            icon: Key,
          },
          {
            id: 'android_google_play',
            label: '5. الطابعات والأمان',
            sub: 'طابعات البلوتوث والشبكة والخصوصية',
            icon: Bluetooth,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSettingsTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSettingsTab(tab.id as any)}
              className={`text-right p-3.5 rounded-2xl border transition-colors flex items-start gap-2.5 cursor-pointer h-full ${
                isActive
                  ? 'bg-[#0B0F14] text-white border-[#0B0F14]'
                  : 'bg-white text-[#0B0F14] border-[#E4E4DF] hover:bg-[#F9F9F7]'
              }`}
            >
              <div
                className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                  isActive
                    ? 'bg-[#131A22] border border-white/10 text-emerald-400'
                    : 'bg-[#F4F4F2] text-[#525A65]'
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className={`font-bold text-xs sm:text-[13px] leading-snug ${
                    isActive ? 'text-white' : 'text-[#0B0F14]'
                  }`}
                >
                  {tab.label}
                </div>
                <div
                  className={`text-[11px] mt-0.5 leading-snug ${
                    isActive ? 'text-slate-300' : 'text-[#525A65]'
                  }`}
                >
                  {tab.sub}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* TAB 1: BRANDING, RECEIPT LOGO & PRINTERS */}
      {activeSettingsTab === 'branding_printers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Receipt Logo & Cafe Info (5 Cols) */}
          <div className="lg:col-span-5 rounded-2xl border border-[#E4E4DF] bg-white p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-[#E4E4DF]">
                <div className="h-9 w-9 rounded-xl bg-[#F4F4F2] text-[#0B0F14] border border-[#E4E4DF] flex items-center justify-center shrink-0">
                  <FileImage className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    لوجو وبيانات البون المطبوع (حصرياً للمالك)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    تم إخفاء تعديل اللوجو تماماً من واجهة الكاشير لمنع أي عبث
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-slate-800 font-semibold">
                      اسم المكان / النشاط التجاري:
                    </label>
                    <span className="text-[11px] font-semibold text-emerald-700">
                      حفظ فوري وتلقائي
                    </span>
                  </div>
                  <input
                    type="text"
                    value={draftReceipt.cafeName || ''}
                    placeholder="اكتب اسم مطعمك أو محلك أو شركتك هنا..."
                    onChange={(e) => updateDraftReceiptField('cafeName', e.target.value)}
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-bold text-sm focus:outline-none focus:border-slate-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      عنوان الفرع على الفاتورة:
                    </label>
                    <input
                      type="text"
                      value={draftReceipt.storeAddress || ''}
                      onChange={(e) => updateDraftReceiptField('storeAddress', e.target.value)}
                      placeholder="مثال: ش التسعين - التجمع الخامس"
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      أرقام الهاتف / الدليفري:
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={draftReceipt.storePhone || ''}
                      onChange={(e) => updateDraftReceiptField('storePhone', e.target.value)}
                      placeholder="01151586158 - 01018657101"
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-mono tabular-nums font-semibold focus:outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      الرقم الضريبي:
                    </label>
                    <input
                      type="text"
                      value={draftReceipt.taxNumber || ''}
                      onChange={(e) => updateDraftReceiptField('taxNumber', e.target.value)}
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-mono tabular-nums font-semibold focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      السجل التجاري:
                    </label>
                    <input
                      type="text"
                      value={draftReceipt.commercialRecord || ''}
                      onChange={(e) => updateDraftReceiptField('commercialRecord', e.target.value)}
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-mono tabular-nums font-semibold focus:outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    رسالة الترحيب أسفل الفاتورة:
                  </label>
                  <input
                    type="text"
                    value={draftReceipt.footerNote || ''}
                    onChange={(e) => updateDraftReceiptField('footerNote', e.target.value)}
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-slate-900"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (onSaveReceiptSettings) {
                      onSaveReceiptSettings({ ...draftReceipt });
                    }
                    triggerSavedBanner();
                  }}
                  className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-2 text-center leading-snug transition-colors cursor-pointer"
                >
                  <Check className="h-4 w-4 shrink-0" />
                  <span>حفظ وتثبيت اسم وبيانات المكان</span>
                </button>

                {/* Branch Count & Multi-Branch Configuration */}
                {onUpdateBranches && (
                  <div className="pt-3 border-t border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-slate-900 font-bold text-xs flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-slate-700" />
                        <span>نظام الفروع للمنشأة ({branches.length === 1 ? 'فرع واحد فقط' : `${branches.length} فروع`}):</span>
                      </label>
                      {branches.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const mainOnly = [branches[0]];
                            onUpdateBranches(mainOnly);
                            if (onSelectBranch && branches[0]) onSelectBranch(branches[0]);
                            triggerSavedBanner();
                          }}
                          className="text-[11px] font-semibold text-rose-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          إبقاء فرع واحد فقط
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      الافتراضي هو <strong>فرع رئيسي واحد فقط</strong>. إذا كان لديك أكثر من فرع يمكنك إضافتها هنا:
                    </p>
                    <div className="space-y-1.5">
                      {branches.map((b, idx) => (
                        <div
                          key={b.id}
                          className="flex items-center gap-2 bg-slate-50 rounded-lg border border-slate-200 px-2.5 py-1.5"
                        >
                          <span className="text-[11px] font-mono tabular-nums font-semibold text-slate-500 shrink-0">
                            فرع #{idx + 1}:
                          </span>
                          <input
                            type="text"
                            value={b.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              const updated = branches.map((item) =>
                                item.id === b.id ? { ...item, name: val } : item
                              );
                              onUpdateBranches(updated);
                              if (activeBranch?.id === b.id && onSelectBranch) {
                                onSelectBranch({ ...b, name: val });
                              }
                            }}
                            className="flex-1 text-xs font-bold text-slate-900 bg-transparent focus:outline-none"
                          />
                          {branches.length > 1 && (
                            <button
                              type="button"
                              aria-label="حذف هذا الفرع"
                              onClick={() => {
                                const filtered = branches.filter((item) => item.id !== b.id);
                                if (filtered.length > 0) {
                                  onUpdateBranches(filtered);
                                  if (activeBranch?.id === b.id && onSelectBranch) {
                                    onSelectBranch(filtered[0]);
                                  }
                                  triggerSavedBanner();
                                }
                              }}
                              className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
                              title="حذف هذا الفرع"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newBranchNameInput}
                        onChange={(e) => setNewBranchNameInput(e.target.value)}
                        placeholder="إضافة فرع إضافي (مثال: فرع 2)..."
                        className="flex-1 rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-900 focus:outline-none focus:border-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const trimmed = newBranchNameInput.trim();
                          if (!trimmed) return;
                          const newBr: Branch = {
                            id: `b-${Date.now()}`,
                            name: trimmed,
                            city: 'القاهرة',
                            taxNumber: draftReceipt.taxNumber || '300-847-921',
                            phone: draftReceipt.storePhone || '01151586158',
                            isMainRoastery: false,
                          };
                          onUpdateBranches([...branches, newBr]);
                          setNewBranchNameInput('');
                          triggerSavedBanner();
                        }}
                        className="rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-3 py-1.5 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>إضافة فرع</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Owner-Only Salon Activity Specialization Lock */}
                {currentSetup.businessType === 'beauty_salon' && (
                  <div className="pt-3 border-t border-slate-200 space-y-2">
                    <label className="block text-slate-900 font-bold text-xs">
                      تخصيص هوية المحل (يفصل شاشة الكاشير والمنيو والمختصين والفواتير بالكامل):
                    </label>
                    <p className="text-[11px] text-slate-500">
                      اختر تخصص المحل من هنا مرة واحدة؛ وسيدخل الكاشير مباشرة على واجهته المخصصة دون اختلاط:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {[
                        {
                          id: 'men_barber' as const,
                          label: 'صالون حلاقة رجالي فقط',
                          sub: 'قص، تدريج، ذقن، تنظيف بشرة رجالي، باكدج عريس VIP',
                        },
                        {
                          id: 'women_salon' as const,
                          label: 'كوافير وبيوتي سنتر حريمي فقط',
                          sub: 'قص وسشوار، صبغة، بروتين، هيدرافيشال، عروسة، باديكير',
                        },
                      ].map((opt) => {
                        const rawMode =
                          currentSetup.salonGenderMode ||
                          localStorage.getItem('hisba_salon_gender_mode') ||
                          'men_barber';
                        const activeMode =
                          rawMode === 'women_salon' ? 'women_salon' : 'men_barber';
                        const isSelected = activeMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              try {
                                localStorage.setItem('hisba_salon_gender_mode', opt.id);
                                localStorage.setItem('hesba_salon_gender_mode', opt.id);
                              } catch (_e) {}
                              if (onUpdateSystemSetup) {
                                onUpdateSystemSetup({
                                  ...currentSetup,
                                  salonGenderMode: opt.id,
                                });
                                triggerSavedBanner();
                              }
                            }}
                            className={`p-3 rounded-lg border text-right transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <div className="text-xs font-bold">{opt.label}</div>
                            <div
                              className={`text-[11px] mt-0.5 ${
                                isSelected ? 'text-slate-300' : 'text-slate-500'
                              }`}
                            >
                              {opt.sub}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {onOpenReceiptSettings && (
              <button
                type="button"
                onClick={onOpenReceiptSettings}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0B0F14] hover:bg-[#161F29] text-white font-bold text-xs flex items-center justify-center gap-2 text-center leading-snug transition-colors cursor-pointer"
              >
                <Upload className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>رفع اللوجو ومعاينة شكل البون الحراري</span>
              </button>
            )}
          </div>

          {/* Printers & Kitchen Routing (7 Cols) */}
          <div className="lg:col-span-7 rounded-2xl border border-[#E4E4DF] bg-white p-5 space-y-4">
            <div className="pb-3 border-b border-[#E4E4DF]">
              <h3 className="text-sm font-bold text-[#0B0F14] flex items-center gap-2">
                <Printer className="h-4 w-4 text-[#525A65]" />
                <span>نظام الطابعات وإرسال الطلبات للبار والمطبخ</span>
              </h3>
              <p className="text-xs text-[#525A65] mt-1">
                يعمل تلقائياً عند ضغط الكاشير على زر الدفع
              </p>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  id: 'dual_printers' as KitchenWorkflowMode,
                  title: 'نظام طابعتين (طابعة للعميل + طابعة للمطبخ/البار)',
                  desc: 'يطبع فاتورة بالأسعار للعميل + بون تحضير بدون أسعار لمسؤول التحضير.',
                  icon: Layers,
                },
                {
                  id: 'printer_plus_kds' as KitchenWorkflowMode,
                  title: 'طابعة للعميل فقط + شاشة مسؤول تحضير تفاعلية (KDS)',
                  desc: 'يطبع فاتورة العميل ورقياً، ويرسل تفاصيل التحضير لشاشة المطبخ (KDS) داخل البار.',
                  icon: Monitor,
                },
                {
                  id: 'hybrid_printers_kds' as KitchenWorkflowMode,
                  title: 'النظام المزدوج (طابعتين + شاشة مسؤول تحضير معاً)',
                  desc: 'يطبع بون العميل وبون المطبخ ورقياً، ويعرض الطلب على شاشة المطبخ (KDS) في نفس الوقت.',
                  icon: CheckCircle2,
                },
                {
                  id: 'single_customer_print' as KitchenWorkflowMode,
                  title: 'طابعة واحدة فقط (فاتورة العميل فقط)',
                  desc: 'يطبع فاتورة العميل فقط، مناسب للمحامص والبيع المباشر.',
                  icon: Receipt,
                },
              ].map((wf) => {
                const Icon = wf.icon;
                const selected = currentSetup.kitchenWorkflow === wf.id;
                return (
                  <button
                    key={wf.id}
                    type="button"
                    onClick={() => {
                      if (onUpdateSystemSetup) {
                        onUpdateSystemSetup({ ...currentSetup, kitchenWorkflow: wf.id });
                        triggerSavedBanner();
                      }
                    }}
                    className={`w-full text-right p-3.5 rounded-xl border transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                      selected
                        ? 'bg-emerald-50/50 border-emerald-500'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Icon
                        className={`h-5 w-5 mt-0.5 shrink-0 ${
                          selected ? 'text-emerald-700' : 'text-slate-600'
                        }`}
                      />
                      <div>
                        <div className="font-bold text-slate-900 text-xs sm:text-sm">
                          {wf.title}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {wf.desc}
                        </div>
                      </div>
                    </div>
                    {selected && (
                      <span className="h-5 w-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#E4E4DF] space-y-2.5 text-xs">
              <label className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                <div>
                  <div className="font-bold text-slate-900">الطباعة التلقائية عند إتمام الدفع</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    إرسال الفاتورة تلقائياً بمجرد ضغط الكاشير على «كاش فوري» أو «فيزا»
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={currentSetup.autoPrintOnCheckout !== false}
                  onChange={(e) => {
                    if (onUpdateSystemSetup) {
                      onUpdateSystemSetup({
                        ...currentSetup,
                        autoPrintOnCheckout: e.target.checked,
                      });
                      triggerSavedBanner();
                    }
                  }}
                  className="mt-1 h-4 w-4 rounded border-slate-300"
                />
              </label>

              <label className="flex items-start justify-between gap-3 p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 cursor-pointer">
                <div>
                  <div className="font-bold text-emerald-950">
                    طباعة فورية مباشرة بدون فتح شاشة المعاينة (سلوك الكاشير السريع)
                  </div>
                  <div className="text-[11px] text-emerald-800 mt-0.5">
                    يطبع فوراً على الطابعة المتصلة دون إظهار شاشة المعاينة أولاً (ويمكنك معاينة آخر بون أو إرساله واتساب من شريط الكاشير في أي وقت).
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={currentSetup.instantPrintSkipPreview !== false}
                  onChange={(e) => {
                    if (onUpdateSystemSetup) {
                      onUpdateSystemSetup({
                        ...currentSetup,
                        instantPrintSkipPreview: e.target.checked,
                      });
                      triggerSavedBanner();
                    }
                  }}
                  className="mt-1 h-4 w-4 rounded border-emerald-400"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TAX, SHIFT FLOAT & BLIND CLOSING */}
      {activeSettingsTab === 'financial_rules' && (
        <div className="rounded-2xl border border-[#E4E4DF] bg-white p-5 sm:p-6 space-y-5">
          <div className="pb-3.5 border-b border-[#E4E4DF]">
            <h3 className="text-sm font-bold text-[#0B0F14] flex items-center gap-2">
              <Calculator className="h-4 w-4 text-[#525A65]" />
              <span>قواعد الحسابات، الضرائب، ورقابة درج النقدية</span>
            </h3>
            <p className="text-xs text-[#525A65] mt-0.5">
              ضبط نسبة الضريبة، رسوم التوصيل، عهدة الفكة الافتراضية، ونظام الجرد الأعمى
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-[#F9F9F7] border border-[#E4E4DF] space-y-2">
              <label className="block font-semibold text-[#0B0F14] text-xs sm:text-sm">
                نسبة ضريبة القيمة المضافة (%)
              </label>
              <p className="text-[11px] text-[#525A65]">
                تُضاف تلقائياً على الفاتورة (الافتراضي في مصر 14%، أو 0% لإلغائها)
              </p>
              <input
                type="number"
                min="0"
                max="100"
                step="any"
                value={currentSetup.taxRatePercent ?? 14}
                onChange={(e) => {
                  if (onUpdateSystemSetup) {
                    onUpdateSystemSetup({
                      ...currentSetup,
                      taxRatePercent: Math.max(0, parseFloat(e.target.value) || 0),
                    });
                    triggerSavedBanner();
                  }
                }}
                className="w-full rounded-lg bg-white border border-[#E4E4DF] px-3 py-2 text-[#0B0F14] font-mono tabular-nums font-bold text-sm focus:outline-none focus:border-[#0B0F14]"
              />
            </div>

            <div className="p-4 rounded-xl bg-[#F9F9F7] border border-[#E4E4DF] space-y-2">
              <label className="block font-semibold text-[#0B0F14] text-xs sm:text-sm">
                عهدة الفكة الافتراضية بداية الوردية (ج.م)
              </label>
              <p className="text-[11px] text-[#525A65]">
                المبلغ الافتراضي الذي يستلمه الكاشير كفكة عند فتح الوردية
              </p>
              <input
                type="number"
                min="0"
                step="any"
                value={currentSetup.defaultOpeningFloat ?? 500}
                onChange={(e) => {
                  if (onUpdateSystemSetup) {
                    onUpdateSystemSetup({
                      ...currentSetup,
                      defaultOpeningFloat: Math.max(0, parseFloat(e.target.value) || 0),
                    });
                    triggerSavedBanner();
                  }
                }}
                className="w-full rounded-lg bg-white border border-[#E4E4DF] px-3 py-2 text-emerald-700 font-mono tabular-nums font-bold text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="p-4 rounded-xl bg-[#F9F9F7] border border-[#E4E4DF] space-y-2">
              <label className="block font-semibold text-[#0B0F14] text-xs sm:text-sm">
                رسوم خدمة التوصيل الافتراضية (ج.م)
              </label>
              <p className="text-[11px] text-[#525A65]">
                تظهر تلقائياً عند اختيار طلب دليفري في شاشة الكاشير
              </p>
              <input
                type="number"
                min="0"
                step="any"
                value={currentSetup.defaultDeliveryFee ?? 25}
                onChange={(e) => {
                  if (onUpdateSystemSetup) {
                    onUpdateSystemSetup({
                      ...currentSetup,
                      defaultDeliveryFee: Math.max(0, parseFloat(e.target.value) || 0),
                    });
                    triggerSavedBanner();
                  }
                }}
                className="w-full rounded-lg bg-white border border-[#E4E4DF] px-3 py-2 text-[#0B0F14] font-mono tabular-nums font-bold text-sm focus:outline-none focus:border-[#0B0F14]"
              />
            </div>

            <div className="p-4 rounded-xl bg-[#F9F9F7] border border-[#E4E4DF] space-y-2 md:col-span-3">
              <label className="block font-semibold text-[#0B0F14] text-xs sm:text-sm">
                ساعات تشغيل المحل (تتحكم في توقع إقفال اليوم)
              </label>
              <p className="text-[11px] text-[#525A65]">
                بنظام 24 ساعة — مثال: من 9 إلى 23 يعني من 9 صباحاً حتى 11 مساءً لاحتساب معدل البيع في لوحة المالك.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md pt-1">
                <div>
                  <span className="block text-[11px] font-semibold text-[#525A65] mb-1">من ساعة (الفتح)</span>
                  <input
                    type="number"
                    min="0"
                    max="23"
                    step="1"
                    value={currentSetup.shiftOpenHour ?? 9}
                    onChange={(e) => {
                      if (onUpdateSystemSetup) {
                        const raw = parseInt(e.target.value, 10);
                        onUpdateSystemSetup({
                          ...currentSetup,
                          shiftOpenHour: isNaN(raw) ? 9 : Math.min(23, Math.max(0, raw)),
                        });
                        triggerSavedBanner();
                      }
                    }}
                    className="w-full rounded-lg bg-white border border-[#E4E4DF] px-3 py-2 text-[#0B0F14] font-mono tabular-nums font-bold text-sm focus:outline-none focus:border-[#0B0F14]"
                  />
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-[#525A65] mb-1">إلى ساعة (الإقفال)</span>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    step="1"
                    value={currentSetup.shiftCloseHour ?? 23}
                    onChange={(e) => {
                      if (onUpdateSystemSetup) {
                        const raw = parseInt(e.target.value, 10);
                        onUpdateSystemSetup({
                          ...currentSetup,
                          shiftCloseHour: isNaN(raw) ? 23 : Math.min(24, Math.max(1, raw)),
                        });
                        triggerSavedBanner();
                      }
                    }}
                    className="w-full rounded-lg bg-white border border-[#E4E4DF] px-3 py-2 text-[#0B0F14] font-mono tabular-nums font-bold text-sm focus:outline-none focus:border-[#0B0F14]"
                  />
                </div>
              </div>
              {(currentSetup.shiftCloseHour ?? 23) <= (currentSetup.shiftOpenHour ?? 9) && (
                <p className="text-[11px] text-rose-700 font-semibold">
                  ساعة الإقفال يجب أن تكون بعد ساعة الفتح — يعمل التوقع افتراضياً على 9 ص – 11 م لحين التعديل.
                </p>
              )}
            </div>
          </div>

          {/* Blind Shift Closing Toggle */}
          <div className="p-4 rounded-xl bg-[#F9F9F7] border border-[#E4E4DF] flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <EyeOff className="h-5 w-5 text-[#525A65] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-[#0B0F14] text-xs sm:text-sm">
                  تفعيل تقفيل الوردية الأعمى لمنع التلاعب بالدرج
                </div>
                <p className="text-[11px] text-[#525A65] mt-0.5 leading-relaxed">
                  عند التفعيل: يخفي النظام إجمالي الكاش المتوقع عن الكاشير وقت التقفيل ويجبره على عدّ النقدية الفعلية أولاً، ثم يظهر العجز أو الزيادة في تقرير المالك.
                </p>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={currentSetup.blindShiftClosing ?? true}
                onChange={(e) => {
                  if (onUpdateSystemSetup) {
                    onUpdateSystemSetup({
                      ...currentSetup,
                      blindShiftClosing: e.target.checked,
                    });
                    triggerSavedBanner();
                  }
                }}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-300 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
            </label>
          </div>
        </div>
      )}

      {/* TAB 3: CASHIER & BRANCH MANAGER PERMISSIONS MATRIX */}
      {activeSettingsTab === 'permissions' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                مصفوفة تحديد الصلاحيات المخصصة (للكاشير · ومدير الفرع)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                تحكم كامل بضغطة زر في صلاحيات الكاشير ومدير الفرع (تعديل المنيو، الإلغاء، الخصم، المخزن، والتقارير)
              </p>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const strictPerms: AppPermissions = {
                    ...localPerms,
                    cashier: {
                      ...localPerms.cashier,
                      allowVoid: false,
                      canEditPrices: false,
                      allowDiscount: false,
                      allowManualDrawerOpen: false,
                      canViewProfits: false,
                      canViewCustomerDatabase: false,
                      canAccessCallCenter: false,
                    },
                    manager: {
                      ...localPerms.manager,
                      canVoidAndRefund: true,
                      canEditMenu: false,
                      canApproveExpenses: true,
                      canReceiveSupplies: true,
                      canCloseShiftZReport: true,
                      canViewNetProfits: false,
                    },
                  };
                  setLocalPerms(strictPerms);
                  onUpdatePermissions(strictPerms);
                  triggerSavedBanner();
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>وضع الرقابة المشددة (الافتراضي)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const flexibleCashierPerms: AppPermissions = {
                    ...localPerms,
                    cashier: {
                      ...localPerms.cashier,
                      allowVoid: true,
                      canEditPrices: true,
                      allowDiscount: true,
                      allowManualDrawerOpen: true,
                      canViewCustomerDatabase: true,
                      canAccessCallCenter: true,
                    },
                  };
                  setLocalPerms(flexibleCashierPerms);
                  onUpdatePermissions(flexibleCashierPerms);
                  triggerSavedBanner();
                }}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                فتح الإلغاء وتعديل المنيو للكاشير
              </button>
              <button
                type="button"
                onClick={() => {
                  const fullManagerPerms: AppPermissions = {
                    ...localPerms,
                    manager: {
                      ...localPerms.manager,
                      canVoidAndRefund: true,
                      canEditMenu: true,
                      canApproveExpenses: true,
                      canReceiveSupplies: true,
                      canCloseShiftZReport: true,
                      canViewNetProfits: false,
                    },
                  };
                  setLocalPerms(fullManagerPerms);
                  onUpdatePermissions(fullManagerPerms);
                  triggerSavedBanner();
                }}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-slate-600" />
                <span>فتح تعديل المنيو والمخزن لمدير الفرع</span>
              </button>
            </div>
          </div>

          {/* SECTION 1: CASHIER PERMISSIONS */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                أولاً: صلاحيات الكاشير (نقطة البيع)
              </h4>
              <span className="text-[11px] text-slate-500">
                حدد ما يستطيع الكاشير تنفيذه أو الاطلاع عليه بنفسه بدون باسورد المدير
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {[
                {
                  field: 'allowVoid',
                  title: 'السماح للكاشير بالإلغاء والحذف والمرتجعات مباشرة (بدون باسورد المدير)',
                  desc: 'عند التفعيل: يقدر الكاشير يحذف صنف أو يلغي فاتورة أو يعمل مرتجع بنفسه بدون طلب باسورد مدير الفرع',
                  checked: Boolean(localPerms.cashier.allowVoid),
                },
                {
                  field: 'canEditPrices',
                  title: 'السماح للكاشير بتعديل المنيو والأسعار وإضافة أصناف جديدة',
                  desc: 'عند التفعيل: يظهر للكاشير زر تعديل الأسعار وإضافة أصناف جديدة ويُفتح له تبويب (المنيو والمخزن)',
                  checked: Boolean(localPerms.cashier.canEditPrices),
                },
                {
                  field: 'allowDiscount',
                  title: 'السماح للكاشير بعمل خصم على الفاتورة مباشرة (بدون باسورد المدير)',
                  desc: 'عند التفعيل: يفتح الكاشير خانة الخصم مباشرة في حدود نسبة سقف الخصم المحددة بالأسفل',
                  checked: Boolean(localPerms.cashier.allowDiscount),
                },
                {
                  field: 'allowManualDrawerOpen',
                  title: 'السماح للكاشير بصرف نثرية من الدرج مباشرة (بدون باسورد المدير)',
                  desc: 'عند التفعيل: يسجل الكاشير مصروف نثرية من درج الكاشير مباشرة بدون انتظار اعتماد المدير',
                  checked: Boolean(localPerms.cashier.allowManualDrawerOpen),
                },
                {
                  field: 'canViewProfits',
                  title: 'إظهار كميات المخزن المتبقية وتكلفة الأصناف للكاشير',
                  desc: 'يُنصح بإبقائها مغلقة إذا كنت لا ترغب في كشف أرصدة المخزن وتكاليف الشراء للكاشير',
                  checked: Boolean(localPerms.cashier.canViewProfits),
                },
                {
                  field: 'canViewCustomerDatabase',
                  title: 'إظهار قاعدة بيانات العملاء وسجل الأرقام والعناوين للكاشير',
                  desc: 'مغلقة افتراضياً لحماية سرية داتا العملاء — عند الإغلاق يبحث الكاشير برقم الموبايل فقط دون كشف القوائم الكاملة',
                  checked: Boolean(localPerms.cashier.canViewCustomerDatabase),
                },
                {
                  field: 'canAccessCallCenter',
                  title: 'فتح شاشة الكول سنتر وتوجيه الأوردرات بين الفروع للكاشير',
                  desc: 'تُفعّل فقط لموظف الكول سنتر أو الكاشير المسؤول عن استقبال الاتصالات وتوزيع الطلبات على الفروع',
                  checked: Boolean(localPerms.cashier.canAccessCallCenter),
                },
              ].map((item) => (
                <div
                  key={item.field}
                  className={`flex items-center justify-between p-4 rounded-xl border gap-3 transition-colors ${
                    item.checked
                      ? 'bg-emerald-50/40 border-emerald-200'
                      : 'bg-slate-50/70 border-slate-200'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-slate-900 text-xs sm:text-sm">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                      {item.desc}
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => handleToggle('cashier', item.field, e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                  </label>
                </div>
              ))}

              <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <span className="text-slate-900 font-semibold block text-xs sm:text-sm">
                    سقف نسبة الخصم المسموح بها للكاشير (%)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    أقصى نسبة خصم يقدر الكاشير يطبقها على الفاتورة
                  </span>
                </div>
                <div className="flex items-center gap-1.5 bg-white p-1 rounded-lg border border-slate-200 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      handleMaxDiscountChange(
                        Math.max(1, localPerms.cashier.maxDiscountPercent - 1)
                      )
                    }
                    className="h-7 w-7 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-900 font-mono font-semibold flex items-center justify-center cursor-pointer"
                  >
                    -1
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    value={localPerms.cashier.maxDiscountPercent}
                    onChange={(e) =>
                      handleMaxDiscountChange(
                        Math.min(100, Math.max(1, Number(e.target.value) || 1))
                      )
                    }
                    className="w-14 text-center bg-transparent font-mono tabular-nums font-bold text-slate-900 text-xs focus:outline-none"
                  />
                  <span className="text-slate-500 font-mono font-semibold text-xs">%</span>
                  <button
                    type="button"
                    onClick={() =>
                      handleMaxDiscountChange(
                        Math.min(100, localPerms.cashier.maxDiscountPercent + 1)
                      )
                    }
                    className="h-7 w-7 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-mono font-semibold flex items-center justify-center cursor-pointer"
                  >
                    +1
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 2: BRANCH / SHIFT MANAGER PERMISSIONS */}
          <div className="pt-5 border-t border-slate-200 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                ثانياً: صلاحيات مدير الفرع / الصالة المناوب
              </h4>
              <span className="text-[11px] text-slate-500">
                العمليات المسموحة عند الدخول برمز المدير (<span className="font-mono tabular-nums font-semibold text-slate-700">{getOwnerDisplayPin(managerPin, 'manager')}</span>)
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {[
                {
                  field: 'canVoidAndRefund',
                  title: 'صلاحية الإلغاء والتعديل بعد الطباعة والمرتجعات والخصومات',
                  desc: 'السماح لمدير الفرع بالموافقة بباسورده على إلغاء الفواتير وحذف الأصناف وعمل الخصومات',
                  checked: localPerms.manager.canVoidAndRefund !== false,
                },
                {
                  field: 'canEditMenu',
                  title: 'صلاحية تعديل المنيو والأسعار وإدارة المخزون والريسبي',
                  desc: 'عند التفعيل: يظهر لمدير الفرع تبويب (المخزن والمنيو) ويقدر يضيف أصناف ويعدل الأسعار',
                  checked: Boolean(localPerms.manager.canEditMenu),
                },
                {
                  field: 'canApproveExpenses',
                  title: 'صلاحية إدارة المصروفات اليومية والنثريات ودفتر الآجل',
                  desc: 'السماح لمدير الفرع بتسجيل واعتماد مصروفات الفرع اليومية ومتابعة حسابات الآجل',
                  checked: Boolean(localPerms.manager.canApproveExpenses),
                },
                {
                  field: 'canReceiveSupplies',
                  title: 'صلاحية إدارة شؤون الموظفين وحسابات الموردين واستلام البضاعة',
                  desc: 'يفتح لمدير الفرع شاشات حضور الموظفين والرواتب وفواتير الموردين واستلام التوريدات',
                  checked: Boolean(localPerms.manager.canReceiveSupplies),
                },
                {
                  field: 'canCloseShiftZReport',
                  title: 'صلاحية تقفيل شفت الكاشير والاطلاع على التقارير وسجل الرقابة',
                  desc: 'السماح لمدير الفرع باستلام إيراد الوردية ومراجعة تقارير المبيعات وسجل الرقابة',
                  checked: Boolean(localPerms.manager.canCloseShiftZReport),
                },
                {
                  field: 'canViewNetProfits',
                  title: 'السماح لمدير الفرع برؤية لوحة الأرباح الصافية (Dashboard المالك)',
                  desc: 'مغلقة افتراضياً لحماية سرية صافي الربح عن المدير — فعّلها فقط إذا كان المدير شريكاً',
                  checked: Boolean(localPerms.manager.canViewNetProfits),
                },
              ].map((mItem) => (
                <div
                  key={mItem.field}
                  className={`flex items-center justify-between p-4 rounded-xl border gap-3 transition-colors ${
                    mItem.checked
                      ? 'bg-emerald-50/40 border-emerald-200'
                      : 'bg-slate-50/70 border-slate-200'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-slate-900 text-xs sm:text-sm">
                      {mItem.title}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                      {mItem.desc}
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={mItem.checked}
                      onChange={(e) => handleToggle('manager', mItem.field, e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-slate-900"></div>
                  </label>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SECURITY PINS & THEMES */}
      {activeSettingsTab === 'security_themes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* PIN Management (5 Cols) */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-3 pb-3.5 border-b border-slate-200">
              <div className="h-9 w-9 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center shrink-0">
                <Key className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  أرقام الدخول السرية المشفرة (المالك · مدير الفرع · الكاشير)
                </h3>
                <p className="text-xs text-slate-500">
                  مشفرة ومربوطة بسيريال الجهاز — 3 مستويات صلاحيات منفصلة تماماً
                </p>
              </div>
            </div>

            {/* 1. Owner Master PIN */}
            <form onSubmit={handleAdminPinSubmit} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-slate-700 shrink-0" />
                  <span>1. باسورد مالك النشاط (الأونر - تحكم كامل)</span>
                </span>
                <span className="font-mono tabular-nums font-bold text-sm text-slate-900 bg-white px-2.5 py-0.5 rounded-md border border-slate-200">
                  {getOwnerDisplayPin(adminPin, 'admin')}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                يفتح لوحة الأرباح الصافية، تعديل الأسعار والتكاليف، جرد المخازن، وإعدادات النظام.
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                <input
                  type="password"
                  maxLength={4}
                  value={newAdminPin}
                  onChange={(e) => setNewAdminPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="PIN المالك الجديد (4 أرقام)"
                  className="flex-1 rounded-lg bg-white border border-slate-200 px-3 py-2 text-center font-mono tabular-nums text-slate-900 focus:outline-none focus:border-slate-400"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  حفظ
                </button>
              </div>
            </form>

            {/* 2. Branch / Shift Manager PIN */}
            <form onSubmit={handleManagerPinSubmit} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-slate-700 shrink-0" />
                  <span>2. باسورد مدير الفرع / الصالة (للإلغاء والتعديل)</span>
                </span>
                <span className="font-mono tabular-nums font-bold text-sm text-slate-900 bg-white px-2.5 py-0.5 rounded-md border border-slate-200">
                  {getOwnerDisplayPin(managerPin, 'manager')}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                يُسلّم لمدير الصالة لاعتماد (حذف صنف، تعديل بون مطبوع، خصم، مرتجع، نثرية) بدون كشف أرباح المالك.
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                <input
                  type="password"
                  maxLength={4}
                  value={newManagerPin}
                  onChange={(e) => setNewManagerPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="PIN المدير الجديد (4 أرقام)"
                  className="flex-1 rounded-lg bg-white border border-slate-200 px-3 py-2 text-center font-mono tabular-nums text-slate-900 focus:outline-none focus:border-slate-400"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  حفظ
                </button>
              </div>
            </form>

            {/* 3. Cashier PIN */}
            <form onSubmit={handleCashierPinSubmit} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-slate-700 shrink-0" />
                  <span>3. رمز دخول الكاشير (للبيع فقط)</span>
                </span>
                <span className="font-mono tabular-nums font-bold text-sm text-emerald-700 bg-white px-2.5 py-0.5 rounded-md border border-slate-200">
                  {getOwnerDisplayPin(cashierPin, 'cashier')}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                يفتح شاشة البيع والطاولات والدليفري فقط، ولا يملك صلاحية الحذف أو التعديل أو الخصم.
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                <input
                  type="password"
                  maxLength={4}
                  value={newCashierPin}
                  onChange={(e) => setNewCashierPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="PIN الكاشير الجديد (4 أرقام)"
                  className="flex-1 rounded-lg bg-white border border-slate-200 px-3 py-2 text-center font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  حفظ
                </button>
              </div>
            </form>

            {pinChangeSuccess && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-semibold">
                <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>{pinChangeSuccess}</span>
              </div>
            )}
          </div>

          {/* Device Role & Business Activity Configuration (7 Cols) */}
          <div className="lg:col-span-7 rounded-2xl border border-[#E4E4DF] bg-white p-5 space-y-4">
            <div className="pb-3.5 border-b border-[#E4E4DF]">
              <h3 className="text-sm font-bold text-[#0B0F14] flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-[#525A65]" />
                <span>تخصيص وظيفة هذا الجهاز</span>
              </h3>
              <p className="text-xs text-[#525A65] mt-0.5">
                حدد هل هذا التابلت أو الموبايل أو الكمبيوتر مخصص للكاشير أم لجهاز المالك للمتابعة أم لشاشة المطبخ
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {[
                {
                  id: 'cashier_edition' as const,
                  title: 'نسخة الكاشير ونقطة البيع السريعة',
                  desc: 'تفتح مباشرة على شاشة البيع والطاولات والدليفري، مع قفل كافة التقارير والأرباح والإعدادات الإدارية بباسورد المالك.',
                },
                {
                  id: 'owner_edition' as const,
                  title: 'نسخة المالك والإدارة الشاملة',
                  desc: 'تفتح على لوحة المؤشرات المالية، الأرباح الصافية، المخازن، الموردين، ومتابعة الفروع لحظياً.',
                },
                {
                  id: 'barista_kds' as const,
                  title: 'نسخة شاشة المطبخ والبار التفاعلية',
                  desc: 'تحول التابلت لشاشة عرض داخل المطبخ أو البار لاستقبال الطلبات الجديدة وتنبيه الكاشير فور انتهاء التحضير.',
                },
              ].map((ed) => {
                const isSelected = (currentSetup.deviceEdition || 'cashier_edition') === ed.id;
                return (
                  <button
                    key={ed.id}
                    type="button"
                    onClick={() => {
                      if (onUpdateSystemSetup) {
                        onUpdateSystemSetup({ ...currentSetup, deviceEdition: ed.id });
                        triggerSavedBanner();
                      }
                    }}
                    className={`text-right p-4 rounded-xl border transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'border-slate-900 bg-slate-50'
                        : 'border-slate-200 bg-white hover:bg-slate-50/70'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-slate-900 text-xs sm:text-sm">
                        {ed.title}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                        {ed.desc}
                      </div>
                    </div>
                    {isSelected && (
                      <span className="h-6 w-6 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: UNIVERSAL PRINTER ENGINE & GOOGLE PLAY STORE COMPLIANCE */}
      {activeSettingsTab === 'android_google_play' && (() => {
        const isPrinterMsgError =
          btStatusMessage.startsWith('فشل') ||
          btStatusMessage.startsWith('لم يتم') ||
          btStatusMessage.startsWith('متصفحك') ||
          btStatusMessage.startsWith('تنبيه:');

        return (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Universal Printer Engine (6 Cols) */}
              <div className="lg:col-span-6 rounded-2xl border border-[#E4E4DF] bg-white p-5 space-y-4">
                <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-[#E4E4DF]">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-[#F4F4F2] text-[#0B0F14] border border-[#E4E4DF] flex items-center justify-center shrink-0 mt-0.5">
                      <Printer className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#0B0F14] leading-snug">
                        محرك الطباعة الشامل لجميع الطابعات
                      </h3>
                      <p className="text-[11px] text-[#525A65] mt-0.5 leading-relaxed">
                        يدعم كافة الطابعات الحرارية وطابعات المكتب (Epson, Xprinter, Star, Rongta, Zebra, HP, Canon)
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-bold whitespace-nowrap shrink-0 px-2 py-0.5 rounded-md border ${
                      btPrinterConnected
                        ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        : 'text-amber-700 bg-amber-50 border-amber-200'
                    }`}
                  >
                    {btPrinterConnected ? 'متصل وجاهز' : 'غير مقترن'}
                  </span>
                </div>

                {/* 4 Connection Mode Selector (Zero Truncate) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {[
                    { id: 'bluetooth', label: 'بلوتوث لاسلكي', sub: 'للموبايل والتابلت' },
                    { id: 'network_ip', label: 'شبكة واي فاي / IP', sub: 'ربط مباشر بالراوتر' },
                    { id: 'usb_otg', label: 'كابل USB مباشر', sub: 'للكمبيوتر والتابلت' },
                    { id: 'system_print', label: 'طابعة النظام / A4', sub: 'أندرويد وويندوز' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setPrinterConnectionMode(m.id as any);
                        persistPrinterConfig(m.id as any);
                      }}
                      className={`p-2.5 rounded-xl border text-right transition-colors cursor-pointer flex flex-col justify-between ${
                        printerConnectionMode === m.id
                          ? 'border-[#0B0F14] bg-[#0B0F14] text-white font-semibold'
                          : 'border-[#E4E4DF] bg-[#F9F9F7] text-[#0B0F14] font-medium hover:bg-[#F4F4F2]'
                      }`}
                    >
                      <div className="leading-snug font-bold text-[11px]">{m.label}</div>
                      <div
                        className={`text-[10px] mt-1 leading-snug ${
                          printerConnectionMode === m.id ? 'text-slate-300' : 'text-[#525A65]'
                        }`}
                      >
                        {m.sub}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="p-4 rounded-xl bg-[#F9F9F7] border border-[#E4E4DF] space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[#525A65] font-semibold shrink-0">الطابعة النشطة حالياً:</span>
                    <span className="font-mono font-bold text-[#0B0F14] break-all">{btPrinterName}</span>
                  </div>

                  {printerConnectionMode === 'network_ip' && (
                    <div className="space-y-2.5 pt-1">
                      <div className="grid grid-cols-3 gap-2">
                        <div className="col-span-2">
                          <label className="block text-[#0B0F14] font-semibold mb-1">
                            عنوان IP لطابعة الشبكة / الواي فاي
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={networkPrinterIp}
                            onChange={(e) => {
                              setNetworkPrinterIp(e.target.value);
                              persistPrinterConfig(
                                printerConnectionMode,
                                e.target.value,
                                networkPrinterPort
                              );
                            }}
                            placeholder="192.168.1.200"
                            className="w-full rounded-lg bg-white border border-[#E4E4DF] px-3 py-2 font-mono tabular-nums font-bold text-[#0B0F14] focus:outline-none focus:border-[#0B0F14]"
                          />
                        </div>
                        <div>
                          <label className="block text-[#0B0F14] font-semibold mb-1">المنفذ</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={networkPrinterPort}
                            onChange={(e) => {
                              setNetworkPrinterPort(e.target.value);
                              persistPrinterConfig(
                                printerConnectionMode,
                                networkPrinterIp,
                                e.target.value
                              );
                            }}
                            placeholder="9100"
                            className="w-full rounded-lg bg-white border border-[#E4E4DF] px-3 py-2 font-mono tabular-nums font-bold text-[#0B0F14] focus:outline-none focus:border-[#0B0F14]"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          persistPrinterConfig();
                          downloadWindowsPrinterBridgeInstaller(
                            networkPrinterIp,
                            parseInt(networkPrinterPort || '9100', 10) || 9100,
                            btPaperWidth,
                            'network_ip'
                          );
                          setBtStatusMessage(
                            `تم تنزيل موصل طابعة الشبكة (${networkPrinterIp}:${networkPrinterPort}) — افتح الملف الذي تم تحميله ضغطة واحدة ليطبع فوراً ويفعل الطباعة الصامتة.`
                          );
                        }}
                        className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-2 text-center leading-snug cursor-pointer"
                      >
                        <Printer className="h-4 w-4 shrink-0" />
                        <span>
                          تحميل وتشغيل موصل طابعة الشبكة الفوري ({networkPrinterIp}:{networkPrinterPort})
                        </span>
                      </button>
                    </div>
                  )}

                  {printerConnectionMode === 'usb_otg' && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          persistPrinterConfig();
                          downloadWindowsPrinterBridgeInstaller(
                            networkPrinterIp,
                            9100,
                            btPaperWidth,
                            'usb'
                          );
                          setBtStatusMessage(
                            'تم تنزيل موصل طابعة الكابل — افتح الملف الذي تم تحميله ضغطة واحدة ليطبع فوراً على طابعة الكابل ويفعل الطباعة الصامتة.'
                          );
                        }}
                        className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-2 text-center leading-snug cursor-pointer"
                      >
                        <Printer className="h-4 w-4 shrink-0" />
                        <span>
                          تحميل وتشغيل موصل طابعة الكابل المباشر للويندوز
                        </span>
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[#0B0F14] font-semibold mb-1">
                        مقاس الورق المدعوم
                      </label>
                      <select
                        value={btPaperWidth}
                        onChange={(e) => setBtPaperWidth(e.target.value as any)}
                        className="w-full rounded-lg bg-white border border-[#E4E4DF] px-3 py-2 font-semibold text-[#0B0F14] focus:outline-none focus:border-[#0B0F14]"
                      >
                        <option value="80mm">80 مم (جميع طابعات الكاشير المكتبية)</option>
                        <option value="58mm">58 مم (جميع الطابعات المحمولة والماكينات)</option>
                        <option value="A4">ورق A4 عادي (طابعات الليزر والألوان)</option>
                      </select>
                    </div>

                    <div className="flex flex-col justify-end gap-2">
                      <label className="flex items-center gap-2 cursor-pointer font-medium text-[#0B0F14]">
                        <input
                          type="checkbox"
                          checked={btAutoCut}
                          onChange={(e) => {
                            setBtAutoCut(e.target.checked);
                            savePrinterConfig({ autoCut: e.target.checked });
                          }}
                          className="rounded border-slate-300"
                        />
                        <span>قص الورق تلقائياً بعد الطباعة</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer font-medium text-[#0B0F14]">
                        <input
                          type="checkbox"
                          checked={btCashDrawerKick}
                          onChange={(e) => {
                            setBtCashDrawerKick(e.target.checked);
                            savePrinterConfig({ drawerKick: e.target.checked });
                          }}
                          className="rounded border-slate-300"
                        />
                        <span>فتح درج النقدية تلقائياً مع الفاتورة</span>
                      </label>
                    </div>
                  </div>

                  {/* Kitchen & Dual-Slip Auto-Cut Routing */}
                  <div className="pt-3 mt-1 border-t border-[#E4E4DF] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-[#0B0F14]">
                          توجيه بون المطبخ والبار (فصل البونات والقص التلقائي)
                        </div>
                        <div className="text-[11px] text-[#525A65]">
                          يطبع فاتورة العميل مستقلة ثم بون المطبخ مستقلاً بقص تلقائي بينهما
                        </div>
                      </div>
                      <label className="inline-flex items-center gap-1.5 font-semibold text-[#0B0F14] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={kitchenPrinterEnabled}
                          onChange={(e) => {
                            setKitchenPrinterEnabled(e.target.checked);
                            savePrinterConfig({ kitchenPrinterEnabled: e.target.checked });
                            triggerSavedBanner();
                          }}
                          className="rounded border-slate-300"
                        />
                        <span>تفعيل طابعة المطبخ</span>
                      </label>
                    </div>

                    <div>
                      <label className="block text-[#0B0F14] font-semibold mb-1">
                        اسم طابعة الكاشير في الويندوز (اختياري — اتركه فارغاً للافتراضي)
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={cashierPrinterName}
                        onChange={(e) => {
                          setCashierPrinterName(e.target.value);
                          savePrinterConfig({ cashierPrinterName: e.target.value });
                        }}
                        placeholder="XP-80C / EPSON TM-T20"
                        className="w-full rounded-lg bg-white border border-[#E4E4DF] px-3 py-1.5 font-mono text-[#0B0F14] focus:outline-none focus:border-[#0B0F14]"
                      />
                    </div>

                    {kitchenPrinterEnabled && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {[
                            {
                              id: 'same_printer_cut' as const,
                              label: 'نفس الطابعة مع قص تلقائي',
                              sub: 'مهمتان منفصلتان بفاصل قص',
                            },
                            {
                              id: 'network_ip' as const,
                              label: 'طابعة شبكة للمطبخ (IP)',
                              sub: 'توجيه مباشر لمطبخ / بار مستقل',
                            },
                            {
                              id: 'windows_printer' as const,
                              label: 'طابعة ويندوز / USB للمطبخ',
                              sub: 'اختيار اسم طابعة ثانية على الجهاز',
                            },
                          ].map((km) => (
                            <button
                              key={km.id}
                              type="button"
                              onClick={() => {
                                setKitchenPrinterMode(km.id);
                                savePrinterConfig({ kitchenPrinterMode: km.id });
                                triggerSavedBanner();
                              }}
                              className={`p-2 rounded-lg border text-right transition-colors cursor-pointer ${
                                kitchenPrinterMode === km.id
                                  ? 'bg-[#0B0F14] text-white border-[#0B0F14]'
                                  : 'bg-white text-[#0B0F14] border-[#E4E4DF] hover:bg-[#F4F4F2]'
                              }`}
                            >
                              <div className="font-bold text-[11px]">{km.label}</div>
                              <div
                                className={`text-[10px] mt-0.5 ${
                                  kitchenPrinterMode === km.id ? 'text-slate-300' : 'text-[#525A65]'
                                }`}
                              >
                                {km.sub}
                              </div>
                            </button>
                          ))}
                        </div>

                        {kitchenPrinterMode === 'network_ip' && (
                          <div className="grid grid-cols-3 gap-2">
                            <div className="col-span-2">
                              <label className="block text-[#0B0F14] font-semibold mb-1">
                                IP طابعة المطبخ والبار
                              </label>
                              <input
                                type="text"
                                dir="ltr"
                                value={kitchenPrinterIp}
                                onChange={(e) => {
                                  setKitchenPrinterIp(e.target.value);
                                  savePrinterConfig({ kitchenPrinterIp: e.target.value });
                                }}
                                placeholder="192.168.1.201"
                                className="w-full rounded-lg bg-white border border-[#E4E4DF] px-3 py-1.5 font-mono tabular-nums font-bold text-[#0B0F14] focus:outline-none focus:border-[#0B0F14]"
                              />
                            </div>
                            <div>
                              <label className="block text-[#0B0F14] font-semibold mb-1">
                                المنفذ
                              </label>
                              <input
                                type="text"
                                dir="ltr"
                                value={kitchenPrinterPort}
                                onChange={(e) => {
                                  setKitchenPrinterPort(e.target.value);
                                  savePrinterConfig({
                                    kitchenPrinterPort: parseInt(e.target.value || '9100', 10) || 9100,
                                  });
                                }}
                                placeholder="9100"
                                className="w-full rounded-lg bg-white border border-[#E4E4DF] px-3 py-1.5 font-mono tabular-nums font-bold text-[#0B0F14] focus:outline-none focus:border-[#0B0F14]"
                              />
                            </div>
                          </div>
                        )}

                        {kitchenPrinterMode === 'windows_printer' && (
                          <div>
                            <label className="block text-[#0B0F14] font-semibold mb-1">
                              اسم طابعة المطبخ في الويندوز
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              value={kitchenPrinterName}
                              onChange={(e) => {
                                setKitchenPrinterName(e.target.value);
                                savePrinterConfig({ kitchenPrinterName: e.target.value });
                              }}
                              placeholder="Kitchen-XP80"
                              className="w-full rounded-lg bg-white border border-[#E4E4DF] px-3 py-1.5 font-mono text-[#0B0F14] focus:outline-none focus:border-[#0B0F14]"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    <label className="flex items-start gap-2 cursor-pointer font-medium text-[#0B0F14]">
                      <input
                        type="checkbox"
                        checked={separateBrowserSlips}
                        onChange={(e) => {
                          setSeparateBrowserSlips(e.target.checked);
                          savePrinterConfig({ separateBrowserSlips: e.target.checked });
                          triggerSavedBanner();
                        }}
                        className="mt-0.5 rounded border-slate-300"
                      />
                      <span>
                        فصل بون العميل والمطبخ في مهمتي طباعة منفصلتين بالمتصفح ليتم القص التلقائي بينهما
                      </span>
                    </label>

                    <div className="p-2.5 rounded-lg bg-white border border-[#E4E4DF] text-[11px] text-[#525A65] leading-relaxed">
                      <strong className="text-[#0B0F14]">لطباعة فورية صامتة بدون شاشة المتصفح:</strong>{' '}
                      استخدم نسخة سطح المكتب أو شغّل «موصل الويندوز» أعلاه، أو أضف{' '}
                      <code dir="ltr" className="font-mono bg-[#F4F4F2] px-1 rounded text-[#0B0F14]">
                        --kiosk-printing
                      </code>{' '}
                      لاختصار Chrome / Edge ليطبع مباشرة دون أي نافذة معاينة.
                    </div>
                  </div>
                </div>

                {btStatusMessage && (
                  <div
                    className={`p-3 rounded-xl border text-xs font-semibold flex items-start gap-2 leading-relaxed ${
                      isPrinterMsgError
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    {isPrinterMsgError ? (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                    )}
                    <span>{btStatusMessage}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handlePairBluetoothPrinter}
                    className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-2 text-center leading-snug cursor-pointer"
                  >
                    <Bluetooth className="h-4 w-4 shrink-0" />
                    <span>
                      {printerConnectionMode === 'bluetooth'
                        ? 'بحث واقتران بأي طابعة بلوتوث'
                        : printerConnectionMode === 'network_ip'
                        ? 'حفظ وربط طابعة الشبكة'
                        : printerConnectionMode === 'usb_otg'
                        ? 'تفعيل طابعة كابل USB'
                        : 'تفعيل طابعة النظام الافتراضية'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTestBluetoothPrint}
                    className="py-2.5 px-4 rounded-xl bg-[#0B0F14] hover:bg-[#161F29] text-white font-semibold text-xs flex items-center justify-center gap-2 text-center leading-snug cursor-pointer"
                  >
                    <Printer className="h-4 w-4 shrink-0" />
                    <span>طباعة صفحة اختبار فورية</span>
                  </button>
                </div>
              </div>

              {/* Data Safety & Privacy Compliance Pack (6 Cols) */}
              <div className="lg:col-span-6 rounded-2xl border border-[#E4E4DF] bg-white p-5 space-y-4">
                <div className="flex items-center justify-between pb-3.5 border-b border-[#E4E4DF]">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-[#F4F4F2] text-[#0B0F14] border border-[#E4E4DF] flex items-center justify-center shrink-0">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#0B0F14]">
                        أمان البيانات وسياسة الخصوصية
                      </h3>
                      <p className="text-[11px] text-[#525A65]">
                        معايير التشفير والأمان المالي وحماية بيانات المنشأة والمبيعات
                      </p>
                    </div>
                  </div>
                </div>

                {/* Data Safety Info Box */}
                <div className="p-4 rounded-xl bg-[#F9F9F7] border border-[#E4E4DF] space-y-1.5 text-xs">
                  <span className="font-bold text-[#0B0F14] block">
                    الحماية والخصوصية وحفظ البيانات محلياً
                  </span>
                  <p className="text-[11px] text-[#525A65] leading-relaxed">
                    يتم حفظ جميع سجلات المبيعات، الفواتير، المخزون، وحسابات العملاء والموردين محلياً على جهازك وفق أعلى معايير الخصوصية، ولا تتم مشاركة أي بيانات مع أي جهة خارجية.
                  </p>
                </div>

                {/* Privacy Policy & Account Reset Buttons (Zero Clipping) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowPrivacyModal(true)}
                    className="py-2.5 px-3 rounded-xl bg-white hover:bg-[#F9F9F7] text-[#0B0F14] border border-[#E4E4DF] font-semibold text-xs flex items-center justify-center gap-1.5 text-center leading-snug cursor-pointer"
                  >
                    <FileText className="h-4 w-4 text-[#525A65] shrink-0" />
                    <span>سياسة الخصوصية</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void executeDemoDataReset({
                        businessType: systemSetup?.businessType,
                        salonGender: systemSetup?.salonGenderMode,
                        resetScope: 'factory_blank_store',
                        reloadPage: true,
                      });
                    }}
                    className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 text-center leading-snug cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4 shrink-0" />
                    <span>تصفير الداتا التجريبية</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowDeleteAccountConfirm(true)}
                    className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 text-center leading-snug cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4 shrink-0" />
                    <span>إعادة ضبط المصنع بالكامل</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Privacy Policy Modal */}
            {showPrivacyModal && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
                onClick={() => setShowPrivacyModal(false)}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="سياسة الخصوصية وأمان البيانات المعتمدة"
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl text-xs space-y-4 max-h-[85vh] overflow-y-auto"
                >
                  <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900">
                      سياسة الخصوصية وأمان البيانات المعتمدة
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowPrivacyModal(false)}
                      aria-label="إغلاق"
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-3 text-slate-700 leading-relaxed">
                    <p className="font-bold text-slate-900">
                      1. التزام الخصوصية وحماية البيانات التجارية:
                    </p>
                    <p>
                      يعمل نظام «حِسبة» (Hesba POS & ERP) وفق معايير التشفير والحفظ الآمن لبيانات المبيعات، الفواتير، المخزون، وحسابات العملاء والموردين الخاصة بالمنشأة التجارية، ولا تتم مشاركة أي بيانات مالية أو تجارية مع أي طرف ثالث.
                    </p>
                    <p className="font-bold text-slate-900">
                      2. أذونات التشغيل والأجهزة المتصلة:
                    </p>
                    <ul className="list-disc pr-5 space-y-1">
                      <li>
                        <strong>الكاميرا (CAMERA):</strong> تُستخدم حصرياً لقراءة الباركود (Barcode / QR Scanner) للأصناف والفواتير.
                      </li>
                      <li>
                        <strong>البلوتوث والشبكة (BLUETOOTH / USB / LAN):</strong> تُستخدم حصرياً للاقتران بالطابعات الحرارية (ESC/POS Thermal Printers) لطباعة الفواتير وفتح درج النقدية.
                      </li>
                      <li>
                        <strong>التخزين المحلي والسحابي:</strong> لحفظ قواعد البيانات المحلية ومزامنتها بين أجهزة الكاشير ولوحة تحكم الإدارة.
                      </li>
                    </ul>
                    <p className="font-bold text-slate-900">
                      3. إدارة وتصفير البيانات:
                    </p>
                    <p>
                      يحق لمالك المنشأة في أي وقت تصفير سجلات الفواتير والعملاء والمخزون أو إعادة ضبط المصنع بالكامل من خلال قسم «إعدادات النظام ← إعادة ضبط المصنع بالكامل».
                    </p>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => setShowPrivacyModal(false)}
                      className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      موافق وإغلاق
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Account & Data Reset Modal */}
            {showDeleteAccountConfirm && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
                onClick={() => {
                  setShowDeleteAccountConfirm(false);
                  setDeletionSubmittedMsg('');
                }}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="تصفير كافة البيانات وإعادة ضبط المصنع"
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl text-xs space-y-4"
                >
                  <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
                    <h3 className="text-sm font-bold text-rose-700 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>تصفير كافة البيانات وإعادة ضبط المصنع</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setShowDeleteAccountConfirm(false);
                        setDeletionSubmittedMsg('');
                      }}
                      aria-label="إغلاق"
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <p className="text-slate-700 leading-relaxed">
                    يسمح هذا الخيار لمالك المنشأة بمسح كافة الفواتير والسجلات التشغيلية وإعادة ضبط النظام بالكامل. اكتب كلمة <strong>حذف</strong> للتأكيد:
                  </p>

                  <input
                    type="text"
                    value={deleteConfirmInput}
                    onChange={(e) => setDeleteConfirmInput(e.target.value)}
                    placeholder="اكتب كلمة: حذف"
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-center font-bold text-slate-900 focus:outline-none focus:border-rose-400"
                  />

                  {deletionSubmittedMsg && (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                      {deletionSubmittedMsg}
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowDeleteAccountConfirm(false);
                        setDeleteConfirmInput('');
                        setDeletionSubmittedMsg('');
                      }}
                      className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      disabled={deleteConfirmInput.trim() !== 'حذف'}
                      onClick={() => {
                        setDeletionSubmittedMsg(
                          'جاري إعادة ضبط المصنع بالكامل مع الحفاظ على سيريال الجهاز لإعادة التفعيل...'
                        );
                        void executeFullFactoryReset({ reloadPage: true });
                      }}
                      className={`px-4 py-2 rounded-lg font-semibold whitespace-nowrap shrink-0 ${
                        deleteConfirmInput.trim() === 'حذف'
                          ? 'bg-rose-600 hover:bg-rose-700 text-white cursor-pointer'
                          : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      تأكيد الحذف النهائي للبيانات
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
};
