import React, { useState, useMemo } from 'react';
import {
  Dumbbell,
  BellRing,
  MessageCircle,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Snowflake,
  Play,
  QrCode,
  Plus,
  Search,
  UserCheck,
  Clock,
  Calendar,
  Ruler,
  Printer,
  Copy,
  Check,
  X,
  Fingerprint,
  Unlock,
  Lock,
  Monitor,
  Usb,
  ShieldAlert,
  Scale,
  Scissors,
  FlaskConical,
  Users,
} from 'lucide-react';
import {
  printHtmlDocumentViaIframe,
  wrapThermalDocumentHtml,
} from '../utils/directPrinter';
import {
  ModalShell,
  MetricCell,
  StatusIndicator,
  EmptyStateView,
} from './ui/SaasPrimitives';
import {
  BusinessActivityMode,
  CustomPerfumeFormula,
  GeneralSubActivityType,
  GymMemberSubscription,
  Product,
  UserRole,
} from '../types';
import {
  GateAccessLogEntry,
  GateHardwareConfig,
  appendGateAccessLog,
  connectUsbRelayGate,
  getGateAccessLogs,
  getGateHardwareConfig,
  isUsbRelayConnected,
  saveGateHardwareConfig,
  triggerTurnstileRelayPulse,
} from '../utils/biometricAndGateController';
import { DeterministicQrSvg } from './SmartQrMenuModal';
import { isDemoTransactionsClearedFor, isResetInProgress } from '../services/resetService';
import {
  getSectorScopedHubStorageKey,
  notifySectorHubChanged,
  readEncryptedOrPlainHubState,
  readSectorScopedHubState,
  writeSectorScopedHubState,
} from '../utils/sectorHubSync';

const GYM_MEMBERS_STORAGE_KEY = 'hisba_gym_members_v1';
const PERFUME_FORMULAS_STORAGE_KEY = 'hisba_perfume_formulas_v1';
const PERFUME_OIL_DRUMS_STORAGE_KEY = 'hisba_perfume_oil_drums_v1';
const PRODUCE_SPOILAGE_STORAGE_KEY = 'hisba_produce_spoilage_v1';
const SALON_HUB_APPOINTMENTS_KEY = 'hisba_salon_appointments_hub_v1';

export interface PerfumeRawOilDrum {
  id: string;
  oilName: string;
  house: 'Givaudan سويسري' | 'Luzi سويسري' | 'Argeville فرنسي' | 'دهن شرقي أصلي';
  family: 'رجالي' | 'حريمي' | 'يونيسكس (مشترك)' | 'شرقي وعود';
  season: 'صيفي منعش' | 'شتوي دافئ' | 'جميع الفصول';
  topNotes: string;
  gramCostPrice: number;
  gramSellPrice: number;
  remainingGrams: number; // Out of 500g or 1000g aluminum drum
  drumCapacityGrams: number;
}

export const INITIAL_PERFUME_OIL_DRUMS: PerfumeRawOilDrum[] = [
  {
    id: 'oil-1',
    oilName: 'ديور سوفاج إكسترا (Sauvage Elixir)',
    house: 'Givaudan سويسري',
    family: 'رجالي',
    season: 'جميع الفصول',
    topNotes: 'برغموت، قرفة، عنبر، أخشاب',
    gramCostPrice: 5.5,
    gramSellPrice: 12,
    remainingGrams: 420,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-2',
    oilName: 'بكرات روج 540 (Baccarat Rouge 540)',
    house: 'Luzi سويسري',
    family: 'يونيسكس (مشترك)',
    season: 'شتوي دافئ',
    topNotes: 'زعفران، ياسمين، عنبر جريس، أرز',
    gramCostPrice: 7.0,
    gramSellPrice: 15,
    remainingGrams: 310,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-3',
    oilName: 'بلو دي شانيل (Bleu de Chanel)',
    house: 'Argeville فرنسي',
    family: 'رجالي',
    season: 'صيفي منعش',
    topNotes: 'جريب فروت، نعناع، بخور، صندل',
    gramCostPrice: 5.0,
    gramSellPrice: 11,
    remainingGrams: 385,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-4',
    oilName: 'كريد أفينتوس الملكي (Creed Aventus)',
    house: 'Givaudan سويسري',
    family: 'رجالي',
    season: 'صيفي منعش',
    topNotes: 'أناناس مدخن، برغموت، مسك، أخشاب البتولا',
    gramCostPrice: 6.5,
    gramSellPrice: 14,
    remainingGrams: 260,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-5',
    oilName: 'توم فورد عود وود (Tom Ford Oud Wood)',
    house: 'Luzi سويسري',
    family: 'شرقي وعود',
    season: 'شتوي دافئ',
    topNotes: 'عود كمبودي، حبهان، فانيليا، تونكا',
    gramCostPrice: 7.5,
    gramSellPrice: 16,
    remainingGrams: 190,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-6',
    oilName: 'سترونجر وذ يو إنتنسلي (Stronger With You)',
    house: 'Argeville فرنسي',
    family: 'رجالي',
    season: 'شتوي دافئ',
    topNotes: 'توفي، قرفة، فانيليا مدغشقر، كستناء',
    gramCostPrice: 5.5,
    gramSellPrice: 12,
    remainingGrams: 440,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-7',
    oilName: 'كوكو شانيل مدموازيل (Coco Mademoiselle)',
    house: 'Argeville فرنسي',
    family: 'حريمي',
    season: 'جميع الفصول',
    topNotes: 'برتقال، ورد جوري، باتشولي، فانيليا',
    gramCostPrice: 5.5,
    gramSellPrice: 12,
    remainingGrams: 350,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-8',
    oilName: 'ليبر إيف سان لوران (YSL Libre Intense)',
    house: 'Luzi سويسري',
    family: 'حريمي',
    season: 'شتوي دافئ',
    topNotes: 'لافندر فرنسي، زهر البرتقال، فانيليا',
    gramCostPrice: 6.0,
    gramSellPrice: 13,
    remainingGrams: 295,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-9',
    oilName: 'خمرة لطافة الملكي (Khamrah Royal)',
    house: 'Luzi سويسري',
    family: 'شرقي وعود',
    season: 'شتوي دافئ',
    topNotes: 'تمر، قرفة، برالين، فانيليا، مر',
    gramCostPrice: 5.0,
    gramSellPrice: 11,
    remainingGrams: 460,
    drumCapacityGrams: 500,
  },
  {
    id: 'oil-10',
    oilName: 'دهن عود كمبودي ومسك الطهارة الأبيض',
    house: 'دهن شرقي أصلي',
    family: 'شرقي وعود',
    season: 'جميع الفصول',
    topNotes: 'عود كمبودي معتق، مسك أبيض صافي، عنبر',
    gramCostPrice: 9.0,
    gramSellPrice: 20,
    remainingGrams: 145,
    drumCapacityGrams: 250,
  },
];

const getRelativeDateIso = (offsetDays: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
};

export const INITIAL_GYM_MEMBERS: GymMemberSubscription[] = [
  {
    id: 'gm-1',
    memberCode: 'GYM-101',
    name: 'كابتن أحمد طارق المنشاوي',
    phone: '01012345678',
    planName: 'اشتراك جيم شهري شامل (حديد + كارديو)',
    firstJoinDate: getRelativeDateIso(-210), // مشترك منذ 7 شهور
    startDate: getRelativeDateIso(-28),
    endDate: getRelativeDateIso(2), // 2 days left (Yellow Expiring Soon!)
    pricePaid: 600,
    renewalsCountThisYear: 6,
    monthlyAttendanceCount: 18,
    totalAttendanceDays: 124,
    reminderDaysBeforeExpiry: 3,
    remainingPtSessions: 3,
    remainingInbodyCount: 1,
    isFrozen: false,
  },
  {
    id: 'gm-2',
    memberCode: 'GYM-102',
    name: 'كابتن محمود وائل الششتاوي',
    phone: '01123456789',
    planName: 'اشتراك جيم شهري شامل (حديد + كارديو)',
    firstJoinDate: getRelativeDateIso(-120), // مشترك منذ 4 شهور
    startDate: getRelativeDateIso(-29),
    endDate: getRelativeDateIso(1), // 1 day left (Yellow Expiring Soon!)
    pricePaid: 600,
    renewalsCountThisYear: 3,
    monthlyAttendanceCount: 21,
    totalAttendanceDays: 78,
    reminderDaysBeforeExpiry: 3,
    remainingPtSessions: 0,
    remainingInbodyCount: 1,
    isFrozen: false,
  },
  {
    id: 'gm-3',
    memberCode: 'GYM-103',
    name: 'كابتن عمر خالد عبد العزيز',
    phone: '01234567890',
    planName: 'اشتراك جيم شهري شامل (حديد + كارديو)',
    firstJoinDate: getRelativeDateIso(-300), // مشترك منذ 10 شهور
    startDate: getRelativeDateIso(-33),
    endDate: getRelativeDateIso(-3), // Expired 3 days ago (Red!)
    pricePaid: 600,
    renewalsCountThisYear: 9,
    monthlyAttendanceCount: 14,
    totalAttendanceDays: 165,
    reminderDaysBeforeExpiry: 3,
    remainingPtSessions: 0,
    remainingInbodyCount: 0,
    isFrozen: false,
  },
  {
    id: 'gm-4',
    memberCode: 'GYM-104',
    name: 'كابتن كريم سامح الجندي',
    phone: '01098765432',
    planName: 'اشتراك ربع سنوي VIP (3 شهور + InBody)',
    firstJoinDate: getRelativeDateIso(-365), // مشترك منذ سنة كاملة
    startDate: getRelativeDateIso(-20),
    endDate: getRelativeDateIso(70), // 70 days left (Green Active!)
    pricePaid: 1500,
    renewalsCountThisYear: 4,
    monthlyAttendanceCount: 16,
    totalAttendanceDays: 210,
    reminderDaysBeforeExpiry: 5,
    remainingPtSessions: 8,
    remainingInbodyCount: 2,
    isFrozen: false,
  },
];

export function calculateMemberDaysRemaining(endDateIso: string): number {
  const end = new Date(endDateIso + 'T23:59:59');
  const now = new Date();
  return Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

// Web Audio synthesized gate tones (Green Beep, Yellow Alert, Red Buzzer)
function playGateTone(type: 'green' | 'yellow' | 'red') {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'green') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(1174, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
      osc.start();
      osc.stop(ctx.currentTime + 0.32);
    } else if (type === 'yellow') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587, ctx.currentTime);
      osc.frequency.setValueAtTime(440, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.22, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.42);
      osc.start();
      osc.stop(ctx.currentTime + 0.42);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.setValueAtTime(165, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.24, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.48);
      osc.start();
      osc.stop(ctx.currentTime + 0.48);
    }
  } catch (_e) {}
}

interface GeneralCommercialHubProps {
  storeName: string;
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
  userRole?: UserRole;
  canViewCustomerDatabase?: boolean;
  onAddQuickItemToCart: (item: {
    nameAr: string;
    price: number;
    unit: string;
    notes?: string;
    customerName?: string;
    customerPhone?: string;
  }) => void;
  products: Product[];
}

export const GeneralCommercialHub: React.FC<GeneralCommercialHubProps> = ({
  storeName,
  businessType = 'gym_fitness',
  salonGenderMode,
  userRole = 'cashier',
  canViewCustomerDatabase = false,
  products,
  onAddQuickItemToCart,
}) => {
  const isCashier = userRole === 'cashier';
  const isAdmin = !isCashier;
  const subMode: GeneralSubActivityType =
    businessType === 'electrical_hardware'
      ? 'hardware_electrical'
      : businessType === 'bookstore_stationary'
      ? 'bookstore_stationary'
      : businessType === 'perfumery'
      ? 'perfumery'
      : businessType === 'produce_market'
      ? 'produce_market'
      : businessType === 'beauty_salon'
      ? 'beauty_salon'
      : businessType === 'general_commercial'
      ? 'general_commercial'
      : 'gym_fitness';

  const loadScopedMembers = (
    targetBusinessType: BusinessActivityMode,
    targetSalonGender?: string
  ): GymMemberSubscription[] => {
    const saved = readSectorScopedHubState<GymMemberSubscription[] | null>(
      GYM_MEMBERS_STORAGE_KEY,
      targetBusinessType,
      null,
      targetSalonGender
    );
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(targetBusinessType, targetSalonGender)) return [];
    return INITIAL_GYM_MEMBERS;
  };

  const [members, setMembers] = useState<GymMemberSubscription[]>(() =>
    loadScopedMembers(businessType, salonGenderMode)
  );

  const saveMembers = (next: GymMemberSubscription[]) => {
    setMembers(next);
    if (isResetInProgress()) return;
    writeSectorScopedHubState(
      GYM_MEMBERS_STORAGE_KEY,
      businessType,
      next,
      salonGenderMode
    );
  };

  // PHASE 4: collect prepaid memberships as deferred revenue (2130) in the GL.
  // Recognition is straight-line by elapsed days between start/end (clamped), and the
  // row id is memberId + startDate so create/renew can never double-book the same period.
  const recordDeferredSubscription = (member: GymMemberSubscription) => {
    if (isResetInProgress()) return;
    const totalAmount = Math.max(0, Number(member.pricePaid) || 0);
    if (totalAmount <= 0) return;
    const startMs = Date.parse(member.startDate + 'T00:00:00');
    const endMs = Date.parse(member.endDate + 'T23:59:59');
    const nowMs = Date.now();
    const spanMs = Math.max(1, endMs - startMs);
    const elapsedRatio = Math.min(1, Math.max(0, (nowMs - startMs) / spanMs));
    const recognizedAmount = Math.round(totalAmount * elapsedRatio * 100) / 100;
    const rowId = 'sub-' + member.id + '-' + member.startDate;
    void rowId;
    const existing = readSectorScopedHubState<Array<{ id: string }>>(
      'hisba_deferred_subscriptions_v1',
      businessType,
      [],
      salonGenderMode
    );
    const rows = Array.isArray(existing) ? existing : [];
    if (rows.some((r) => r.id === rowId)) return;
    writeSectorScopedHubState(
      'hisba_deferred_subscriptions_v1',
      businessType,
      [
        {
          id: rowId,
          reference: 'SUB-' + member.memberCode,
          description: member.planName + ' — ' + member.name + ' (' + member.memberCode + ')',
          totalAmount,
          recognizedAmount,
          date: member.startDate,
        },
        ...rows,
      ],
      salonGenderMode
    );
  };

  // PHASE 4: book the stylist commission as expense 6950 vs payable 2140 at session time.
  // The id hashes specialist + chair + service + price + minute so repeated clicks on the
  // same session cannot double-book, while a genuinely new session minutes later still can.
  const recordSalonServiceCommission = (params: {
    stylistName: string;
    chair: string;
    serviceName: string;
    servicePrice: number;
    commissionPct: number;
    commissionAmount: number;
    customerName?: string;
  }) => {
    if (isResetInProgress()) return;
    const amount = Math.max(0, Math.round(Number(params.commissionAmount) || 0));
    if (amount <= 0) return;
    const now = new Date();
    const minuteKey = now.toISOString().slice(0, 16);
    const seed = [params.stylistName, params.chair, params.serviceName, String(params.servicePrice), minuteKey].join('|');
    let hash = 0;
    for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
    const rowId = 'com-salon-' + hash.toString(36);
    const existing = readSectorScopedHubState<Array<{ id: string }>>(
      'hisba_service_commissions_v1',
      businessType,
      [],
      salonGenderMode
    );
    const rows = Array.isArray(existing) ? existing : [];
    if (rows.some((r) => r.id === rowId)) return;
    writeSectorScopedHubState(
      'hisba_service_commissions_v1',
      businessType,
      [
        {
          id: rowId,
          reference: 'COM-' + params.stylistName + '-' + hash.toString(36).toUpperCase(),
          description:
            'عمولة مختص ' + params.stylistName + ' (' + params.chair + ') — ' + params.serviceName +
            ' (' + params.commissionPct + '% من ' + params.servicePrice + ' ج.م)' +
            (params.customerName ? ' — عميل: ' + params.customerName : ''),
          amount,
          date: now.toISOString().split('T')[0],
        },
        ...rows,
      ],
      salonGenderMode
    );
  };

  // Gym Modal & Gate States
  const [isRadarModalOpen, setIsRadarModalOpen] = useState(false);
  const [isNewMemberModalOpen, setIsNewMemberModalOpen] = useState(false);
  const [isSelfKioskOpen, setIsSelfKioskOpen] = useState(false);
  const [isGateAuditModalOpen, setIsGateAuditModalOpen] = useState(false);
  const [kioskInputCode, setKioskInputCode] = useState('');
  const [gateConfig, setGateConfig] = useState<GateHardwareConfig>(() =>
    getGateHardwareConfig()
  );
  const [gateLogs, setGateLogs] = useState<GateAccessLogEntry[]>(() =>
    getGateAccessLogs()
  );
  const [usbRelayConnectedState, setUsbRelayConnectedState] = useState<boolean>(() =>
    isUsbRelayConnected()
  );
  const [gateRelayActivePulse, setGateRelayActivePulse] = useState<boolean>(false);
  const [relayStatusMsg, setRelayStatusMsg] = useState<string>('');
  const [manualOpenReason] = useState<string>('دخول زائر / طوارئ');
  const [alertDaysThreshold, setAlertDaysThreshold] = useState<number>(() => {
    const saved = readSectorScopedHubState<number | string | null>(
      'hisba_gym_alert_days_v1',
      businessType,
      null,
      salonGenderMode
    );
    const parsed = typeof saved === 'number' ? saved : parseInt(String(saved ?? ''), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 3;
  });
  const [selectedPassMember, setSelectedPassMember] =
    useState<GymMemberSubscription | null>(null);
  const [checkInSearch, setCheckInSearch] = useState('');
  const [gateAlertBanner, setGateAlertBanner] = useState<{
    status: 'green' | 'yellow' | 'red';
    member: GymMemberSubscription;
    daysLeft: number;
    message: string;
  } | null>(null);
  const [copiedPassId, setCopiedPassId] = useState(false);

  // New Member Form
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberPhone, setNewMemberPhone] = useState('');
  const [newMemberCardOrBioId, setNewMemberCardOrBioId] = useState('');
  const [newMemberPlanDays, setNewMemberPlanDays] = useState<number>(30);
  const [newMemberPrice, setNewMemberPrice] = useState<string>('600');
  const [newMemberPt, setNewMemberPt] = useState<string>('0');
  const [newMemberInbody, setNewMemberInbody] = useState<string>('1');
  const [newMemberReminderDays, setNewMemberReminderDays] = useState<number>(3);
  const [cardBindInput, setCardBindInput] = useState<string>('');
  const [cardBindSavedMsg, setCardBindSavedMsg] = useState<string>('');

  // Hardware & Electrical Quick Meter/Warranty States
  const [wireName, setWireName] = useState('سلك السويدي نحاس أصلي 2 ملم');
  const [metersCount, setMetersCount] = useState<string>('15');
  const [meterPrice, setMeterPrice] = useState<string>('18');
  const [warrantyMonths, setWarrantyMonths] = useState<string>('12');
  const [tradeDiscountPct, setTradeDiscountPct] = useState<number>(0);

  // Bookstore & Copy Center Quick Calculator States
  const [serviceType, setServiceType] = useState('تصوير ورق ليزر A4');
  const [pagesCount, setPagesCount] = useState<string>('50');
  const [pageRate, setPageRate] = useState<string>('1.0');
  const [bindingExtra, setBindingExtra] = useState<number>(15);

  // Produce Market (الخضار والفاكهة والطازج) Quick Scale & Daily Board States
  const [produceSelectedItem, setProduceSelectedItem] = useState('طماطم بلدي صلصة وسلطة درجة أولى');
  const [produceKiloPrice, setProduceKiloPrice] = useState<string>('20');
  const [produceWeightGrams, setProduceWeightGrams] = useState<number>(1000);
  const [produceTargetAmount, setProduceTargetAmount] = useState<string>('');
  const [produceCuttingOption, setProduceCuttingOption] = useState<string>('بدون تجهيز (وزن صافي)');
  const loadScopedSpoilage = (
    targetBusinessType: BusinessActivityMode,
    targetSalonGender?: string
  ) => {
    const saved = readSectorScopedHubState<
      Array<{ id: string; item: string; weightKg: number; reason: string; time: string }> | null
    >(PRODUCE_SPOILAGE_STORAGE_KEY, targetBusinessType, null, targetSalonGender);
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(targetBusinessType, targetSalonGender)) return [];
    return [
      { id: 'sp-1', item: 'طماطم بلدي فرز تاني', weightKg: 3.5, reason: 'فرز وتالف نهاية اليوم', time: '09:30 ص' },
      { id: 'sp-2', item: 'موز بلدي مستوي', weightKg: 2.0, reason: 'تحويل لعصير / خصم هالك', time: '11:15 ص' },
    ];
  };

  const [produceSpoilageList, setProduceSpoilageList] = useState<
    Array<{ id: string; item: string; weightKg: number; reason: string; time: string }>
  >(() => loadScopedSpoilage(businessType, salonGenderMode));

  React.useEffect(() => {
    if (isResetInProgress()) return;
    writeSectorScopedHubState(
      PRODUCE_SPOILAGE_STORAGE_KEY,
      businessType,
      produceSpoilageList,
      salonGenderMode
    );
  }, [produceSpoilageList, businessType, salonGenderMode]);
  const [newSpoilageItem, setNewSpoilageItem] = useState('طماطم بلدي');
  const [newSpoilageKg, setNewSpoilageKg] = useState('2');
  const [newSpoilageReason, setNewSpoilageReason] = useState('فرز وتالف يومي');

  // Beauty Salon & Barbershop (الكوافير الحريمي والرجالي والبيوتي سنتر) States
  const isWomenSalon = salonGenderMode === 'women_salon';
  const [salonStylistName, setSalonStylistName] = useState(
    isWomenSalon ? 'مدام سارة (صبغة وبروتين وعرائس)' : 'كابتن إسلام (حلاقة وتدريج VIP)'
  );
  const [salonChairNumber, setSalonChairNumber] = useState(
    isWomenSalon ? 'كرسي 3 - حريمي وتصفيف' : 'كرسي 1 - رجالي'
  );
  const [salonServiceName, setSalonServiceName] = useState(
    isWomenSalon
      ? 'سيشوار وبيبي ليس شعر حريمي + سيروم لمعان'
      : 'قص وتدريج شعر وذقن VIP + غسيل واستشوار'
  );
  const [salonServicePrice, setSalonServicePrice] = useState<string>(isWomenSalon ? '200' : '180');
  const [salonCommissionPct, setSalonCommissionPct] = useState<number>(30);
  const [salonCustomerName, setSalonCustomerName] = useState('');
  const [salonCustomerPhone, setSalonCustomerPhone] = useState('');

  const loadScopedSalonAppointments = (
    targetBusinessType: BusinessActivityMode,
    targetSalonGender?: string
  ) => {
    const saved = readSectorScopedHubState<
      Array<{
        id: string;
        customerName: string;
        customerPhone: string;
        serviceName: string;
        stylistName: string;
        timeSlot: string;
        totalPrice: number;
        depositPaid: number;
        status: 'waiting' | 'in_chair' | 'completed';
      }> | null
    >(SALON_HUB_APPOINTMENTS_KEY, targetBusinessType, null, targetSalonGender);
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(targetBusinessType, targetSalonGender)) return [];
    const womenOnly = targetSalonGender === 'women_salon';
    if (womenOnly) {
      return [
        {
          id: 'apt-w-1',
          customerName: 'مدام ياسمين عبد الرحمن',
          customerPhone: '01123456789',
          serviceName: 'فرد شعر بروتين برازيلي معالج (شعر متوسط)',
          stylistName: 'مدام سارة (صبغة وبروتين وعرائس)',
          timeSlot: '07:30 م',
          totalPrice: 1800,
          depositPaid: 400,
          status: 'waiting' as const,
        },
        {
          id: 'apt-w-2',
          customerName: 'عروسة: آنسة مريم خالد',
          customerPhone: '01234567890',
          serviceName: 'باقة عروسة ملكية كاملة (ميك آب سينمائي + لفة طرحة + باديكير)',
          stylistName: 'مدام سارة (صبغة وبروتين وعرائس)',
          timeSlot: '08:30 م',
          totalPrice: 3500,
          depositPaid: 1000,
          status: 'waiting' as const,
        },
      ];
    }
    return [
      {
        id: 'apt-m-1',
        customerName: 'عريس: أ. مهند طارق الشاذلي',
        customerPhone: '01012345678',
        serviceName: 'باقة عريس ملكي شاملة (قص + تنظيف بشرة + ماسك + حمام مغربي)',
        stylistName: 'كابتن إسلام (حلاقة وتدريج VIP)',
        timeSlot: '06:00 م',
        totalPrice: 1200,
        depositPaid: 500,
        status: 'in_chair' as const,
      },
    ];
  };

  const [salonAppointments, setSalonAppointments] = useState<
    Array<{
      id: string;
      customerName: string;
      customerPhone: string;
      serviceName: string;
      stylistName: string;
      timeSlot: string;
      totalPrice: number;
      depositPaid: number;
      status: 'waiting' | 'in_chair' | 'completed';
    }>
  >(() => loadScopedSalonAppointments(businessType, salonGenderMode));

  React.useEffect(() => {
    if (isResetInProgress()) return;
    writeSectorScopedHubState(
      SALON_HUB_APPOINTMENTS_KEY,
      businessType,
      salonAppointments,
      salonGenderMode
    );
  }, [salonAppointments, businessType, salonGenderMode]);
  const [newAptCustomer, setNewAptCustomer] = useState('');
  const [newAptPhone, setNewAptPhone] = useState('');
  const [newAptService, setNewAptService] = useState(
    isWomenSalon ? 'باقة عروسة ملكية كاملة' : 'باقة عريس ملكي شاملة'
  );
  const [newAptStylist] = useState(
    isWomenSalon ? 'مدام سارة (صبغة وبروتين وعرائس)' : 'كابتن إسلام (حلاقة وتدريج VIP)'
  );
  const [newAptTime, setNewAptTime] = useState('09:00 م');
  const [newAptTotal, setNewAptTotal] = useState('1200');
  const [newAptDeposit, setNewAptDeposit] = useState('300');

  const loadScopedOilDrums = (
    targetBusinessType: BusinessActivityMode,
    targetSalonGender?: string
  ): PerfumeRawOilDrum[] => {
    const saved = readSectorScopedHubState<PerfumeRawOilDrum[] | null>(
      PERFUME_OIL_DRUMS_STORAGE_KEY,
      targetBusinessType,
      null,
      targetSalonGender
    );
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(targetBusinessType, targetSalonGender)) return [];
    return INITIAL_PERFUME_OIL_DRUMS;
  };

  // Perfumery & Custom Fragrance Mixing Lab States
  const [oilDrums, setOilDrums] = useState<PerfumeRawOilDrum[]>(() =>
    loadScopedOilDrums(businessType, salonGenderMode)
  );

  const saveOilDrums = (next: PerfumeRawOilDrum[]) => {
    setOilDrums(next);
    if (isResetInProgress()) return;
    writeSectorScopedHubState(
      PERFUME_OIL_DRUMS_STORAGE_KEY,
      businessType,
      next,
      salonGenderMode
    );
  };

  const [scentFamilyFilter, setScentFamilyFilter] = useState<string>('all');
  const [isMixTwoOils, setIsMixTwoOils] = useState<boolean>(false);
  const [primaryOilName, setPrimaryOilName] = useState('ديور سوفاج إكسترا (Sauvage Elixir)');
  const [secondaryOilName, setSecondaryOilName] = useState('بكرات روج 540 (Baccarat Rouge 540)');
  const [primaryOilRatioPct, setPrimaryOilRatioPct] = useState<number>(60); // 60% Primary / 40% Secondary
  const [bottleSizeMl, setBottleSizeMl] = useState<number>(50);
  const [bottlePackagingTier, setBottlePackagingTier] = useState<
    'refill_customer' | 'standard_spray' | 'crystal_gold' | 'vip_gift_box'
  >('standard_spray');
  const [concentrationPct, setConcentrationPct] = useState<number>(35);
  const [oilGramPrice, setOilGramPrice] = useState<string>('12');
  const [secondaryOilGramPrice, setSecondaryOilGramPrice] = useState<string>('15');
  const [manualPrimaryGrams, setManualPrimaryGrams] = useState<number | null>(null);
  const [manualSecondaryGrams, setManualSecondaryGrams] = useState<number | null>(null);
  const [emptyBottlePrice, setEmptyBottlePrice] = useState<number>(30);
  const [macerationHours] = useState<number>(48);
  const [perfumeCustName, setPerfumeCustName] = useState('');
  const [perfumeCustPhone, setPerfumeCustPhone] = useState('');
  const [formulaSearch, setFormulaSearch] = useState('');
  const [isOilDrumModalOpen, setIsOilDrumModalOpen] = useState(false);
  const [isCustomerArchiveModalOpen, setIsCustomerArchiveModalOpen] = useState(false);
  const [deductionToast, setDeductionToast] = useState<string | null>(null);

  const loadScopedPerfumeFormulas = (
    targetBusinessType: BusinessActivityMode,
    targetSalonGender?: string
  ): CustomPerfumeFormula[] => {
    const saved = readSectorScopedHubState<CustomPerfumeFormula[] | null>(
      PERFUME_FORMULAS_STORAGE_KEY,
      targetBusinessType,
      null,
      targetSalonGender
    );
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(targetBusinessType, targetSalonGender)) return [];
    return [
      {
        id: 'prf-1',
        formulaCode: 'PRF-101',
        customerName: 'أ/ طارق المنشاوي',
        customerPhone: '01002233445',
        primaryOilName: 'ديور سوفاج إكسترا (Sauvage Elixir)',
        secondaryOilName: 'بلو دي شانيل (Bleu de Chanel)',
        bottleSizeMl: 50,
        concentrationPct: 35,
        oilGrams: 18,
        fixativeDrops: 5,
        pricePaid: 265,
        createdAt: getRelativeDateIso(-12),
      },
      {
        id: 'prf-2',
        formulaCode: 'PRF-102',
        customerName: 'أ/ نرمين سامي',
        customerPhone: '01115566778',
        primaryOilName: 'بكرات روج 540 (Baccarat Rouge)',
        secondaryOilName: 'فانيليا مدغشقر ومسك أبيض',
        bottleSizeMl: 50,
        concentrationPct: 45,
        oilGrams: 22,
        fixativeDrops: 6,
        pricePaid: 325,
        createdAt: getRelativeDateIso(-5),
      },
    ];
  };

  const [savedFormulas, setSavedFormulas] = useState<CustomPerfumeFormula[]>(() =>
    loadScopedPerfumeFormulas(businessType, salonGenderMode)
  );

  const savePerfumeFormulas = (next: CustomPerfumeFormula[]) => {
    setSavedFormulas(next);
    if (isResetInProgress()) return;
    writeSectorScopedHubState(
      PERFUME_FORMULAS_STORAGE_KEY,
      businessType,
      next,
      salonGenderMode
    );
  };

  React.useEffect(() => {
    setMembers(loadScopedMembers(businessType, salonGenderMode));
    setProduceSpoilageList(loadScopedSpoilage(businessType, salonGenderMode));
    setSalonAppointments(loadScopedSalonAppointments(businessType, salonGenderMode));
    setOilDrums(loadScopedOilDrums(businessType, salonGenderMode));
    setSavedFormulas(loadScopedPerfumeFormulas(businessType, salonGenderMode));
    const savedAlertDays = readSectorScopedHubState<number | string | null>(
      'hisba_gym_alert_days_v1',
      businessType,
      null,
      salonGenderMode
    );
    const parsedAlert =
      typeof savedAlertDays === 'number'
        ? savedAlertDays
        : parseInt(String(savedAlertDays ?? ''), 10);
    setAlertDaysThreshold(Number.isFinite(parsedAlert) && parsedAlert > 0 ? parsedAlert : 3);
  }, [businessType, salonGenderMode]);

  // Reload all General Hub states when remote Cloud/Web Sync applies updated Hub records
  React.useEffect(() => {
    const membersKey = getSectorScopedHubStorageKey(
      GYM_MEMBERS_STORAGE_KEY,
      businessType,
      salonGenderMode
    );
    const spoilageKey = getSectorScopedHubStorageKey(
      PRODUCE_SPOILAGE_STORAGE_KEY,
      businessType,
      salonGenderMode
    );
    const salonKey = getSectorScopedHubStorageKey(
      SALON_HUB_APPOINTMENTS_KEY,
      businessType,
      salonGenderMode
    );
    const drumsKey = getSectorScopedHubStorageKey(
      PERFUME_OIL_DRUMS_STORAGE_KEY,
      businessType,
      salonGenderMode
    );
    const formulasKey = getSectorScopedHubStorageKey(
      PERFUME_FORMULAS_STORAGE_KEY,
      businessType,
      salonGenderMode
    );
    const alertDaysKey = getSectorScopedHubStorageKey(
      'hisba_gym_alert_days_v1',
      businessType,
      salonGenderMode
    );

    const onHubsUpdated = () => {
      const nextMembers = readEncryptedOrPlainHubState<GymMemberSubscription[] | null>(
        membersKey,
        null
      );
      if (Array.isArray(nextMembers)) setMembers(nextMembers);

      const nextSpoilage = readEncryptedOrPlainHubState<
        Array<{ id: string; item: string; weightKg: number; reason: string; time: string }> | null
      >(spoilageKey, null);
      if (Array.isArray(nextSpoilage)) setProduceSpoilageList(nextSpoilage);

      const nextSalonApts = readEncryptedOrPlainHubState<typeof salonAppointments | null>(
        salonKey,
        null
      );
      if (Array.isArray(nextSalonApts)) setSalonAppointments(nextSalonApts);

      const nextDrums = readEncryptedOrPlainHubState<PerfumeRawOilDrum[] | null>(
        drumsKey,
        null
      );
      if (Array.isArray(nextDrums)) setOilDrums(nextDrums);

      const nextFormulas = readEncryptedOrPlainHubState<CustomPerfumeFormula[] | null>(
        formulasKey,
        null
      );
      if (Array.isArray(nextFormulas)) setSavedFormulas(nextFormulas);

      const savedAlertDays = readEncryptedOrPlainHubState<number | string | null>(
        alertDaysKey,
        null
      );
      if (savedAlertDays !== null) {
        const parsedDays =
          typeof savedAlertDays === 'number'
            ? savedAlertDays
            : parseInt(String(savedAlertDays), 10);
        if (Number.isFinite(parsedDays) && parsedDays > 0) setAlertDaysThreshold(parsedDays);
      }

      setGateConfig(getGateHardwareConfig());
      setGateLogs(getGateAccessLogs());
    };
    window.addEventListener('hesba-hubs-updated', onHubsUpdated);
    return () => window.removeEventListener('hesba-hubs-updated', onHubsUpdated);
  }, [businessType, salonGenderMode]);

  // Print 50mm x 30mm Custom Perfume Bottle Sticker
  const handlePrintPerfumeSticker = (formula: {
    formulaCode: string;
    primaryOilName: string;
    secondaryOilName?: string;
    bottleSizeMl: number;
    concentrationPct: number;
    oilGrams: number;
    customerName?: string;
  }) => {
    const esc = (raw: string) =>
      String(raw || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const blendLabel =
      formula.secondaryOilName && !formula.secondaryOilName.includes('بدون')
        ? `${formula.primaryOilName} × ${formula.secondaryOilName}`
        : formula.primaryOilName;

    const stickerBody = [
      `<div class="receipt-page" style="border: 1.5px solid #000; border-radius: 4px; text-align: center;">`,
      `  <div class="sub-bold">${esc(storeName || 'دار العود والعطور الملكية')}</div>`,
      `  <div class="title" style="font-size: 11px; margin: 2px 0;">${esc(blendLabel)}</div>`,
      `  <div class="sub" dir="ltr">${formula.bottleSizeMl}ml · Extrait ${formula.concentrationPct}% (${formula.oilGrams}g Oil)</div>`,
      `  <div class="sub-bold">كود: ${esc(formula.formulaCode)}${formula.customerName ? ` · ${esc(formula.customerName)}` : ''}</div>`,
      `</div>`,
    ].join('\n');

    const html = wrapThermalDocumentHtml(
      stickerBody,
      `استيكر زجاجة عطر - ${formula.formulaCode}`,
      '50mm 30mm'
    );
    printHtmlDocumentViaIframe(html);
    setDeductionToast(
      `تم إرسال استيكر الزجاجة (${formula.formulaCode} · ${formula.bottleSizeMl}ml · ${formula.concentrationPct}%) للطباعة`
    );
    setTimeout(() => setDeductionToast(null), 4000);
  };

  // Compute Radar Lists (Expiring within alertDaysThreshold or member's custom reminderDaysBeforeExpiry & Expired)
  const { expiringSoonMembers, expiredMembers } = useMemo(() => {
    const soon: { member: GymMemberSubscription; days: number }[] = [];
    const exp: { member: GymMemberSubscription; days: number }[] = [];

    members.forEach((m) => {
      if (m.isFrozen) return;
      const days = calculateMemberDaysRemaining(m.endDate);
      const memberThreshold = m.reminderDaysBeforeExpiry || alertDaysThreshold;
      if (days >= 0 && days <= memberThreshold) {
        soon.push({ member: m, days });
      } else if (days < 0) {
        exp.push({ member: m, days });
      }
    });

    return { expiringSoonMembers: soon, expiredMembers: exp };
  }, [members, alertDaysThreshold]);

  // Smart Check-In Gate Action (Increments Monthly Attendance Counter, Triggers Turnstile Relay & Logs Security Audit!)
  const handleCheckInMember = async (
    member: GymMemberSubscription,
    source: 'reception' | 'kiosk' = 'reception'
  ) => {
    if (member.isFrozen) {
      playGateTone('yellow');
      const nextLogs = appendGateAccessLog({
        eventType: 'denied_expired',
        memberName: member.name,
        memberCode: member.memberCode,
        biometricOrCardId: member.biometricDeviceId || member.memberCode,
        daysRemaining: member.frozenDaysRemaining || 0,
        triggeredByRole:
          source === 'kiosk'
            ? 'kiosk_self_service'
            : isCashier
            ? 'cashier'
            : 'owner',
        notes: 'رفض فتح البوابة — الاشتراك مجمّد حالياً (Freeze)',
        relayOpened: false,
      });
      setGateLogs(nextLogs);
      setGateAlertBanner({
        status: 'yellow',
        member,
        daysLeft: member.frozenDaysRemaining || 0,
        message: `اشتراك الكابتن «${member.name}» مجمّد حالياً — البوابة مغلقة لحين فك التجميد.`,
      });
      return;
    }

    const daysLeft = calculateMemberDaysRemaining(member.endDate);
    const todayIso = new Date().toISOString().slice(0, 10);
    const newMonthCount = (member.monthlyAttendanceCount ?? 12) + 1;
    const newTotalCount = (member.totalAttendanceDays ?? 45) + 1;

    const updated = members.map((m) =>
      m.id === member.id
        ? {
            ...m,
            lastCheckInIso: new Date().toLocaleTimeString('ar-EG', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            monthlyAttendanceCount: daysLeft >= 0 ? newMonthCount : m.monthlyAttendanceCount,
            totalAttendanceDays: daysLeft >= 0 ? newTotalCount : m.totalAttendanceDays,
            attendanceDates: [todayIso, ...(m.attendanceDates || []).slice(0, 29)],
          }
        : m
    );
    saveMembers(updated);

    const memberThreshold = member.reminderDaysBeforeExpiry || alertDaysThreshold;

    if (daysLeft >= 0) {
      // Valid Subscription: Trigger Physical Turnstile / Door Relay Pulse!
      if (gateConfig.autoOpenOnValidScan) {
        setGateRelayActivePulse(true);
        triggerTurnstileRelayPulse(gateConfig.pulseDurationSeconds).then(() => {
          setTimeout(
            () => setGateRelayActivePulse(false),
            (gateConfig.pulseDurationSeconds || 3) * 1000
          );
        });
      }

      const nextLogs = appendGateAccessLog({
        eventType: 'allowed_member',
        memberName: member.name,
        memberCode: member.memberCode,
        biometricOrCardId: member.biometricDeviceId || member.memberCode,
        daysRemaining: daysLeft,
        triggeredByRole:
          source === 'kiosk'
            ? 'kiosk_self_service'
            : isCashier
            ? 'cashier'
            : 'owner',
        notes: `فتح البوابة تلقائياً (${gateConfig.pulseDurationSeconds} ثوانٍ) — حضور الشهر: ${newMonthCount} يوم`,
        relayOpened: true,
      });
      setGateLogs(nextLogs);

      if (daysLeft > memberThreshold) {
        playGateTone('green');
        setGateAlertBanner({
          status: 'green',
          member: {
            ...member,
            monthlyAttendanceCount: newMonthCount,
            totalAttendanceDays: newTotalCount,
          },
          daysLeft,
          message: `البوابة مفتوحة (${gateConfig.pulseDurationSeconds} ث) — أهلاً بك يا ${member.name} · حضور الشهر: ${newMonthCount} يوم · متبقي: ${daysLeft} يوم`,
        });
      } else {
        playGateTone('yellow');
        setGateAlertBanner({
          status: 'yellow',
          member: {
            ...member,
            monthlyAttendanceCount: newMonthCount,
            totalAttendanceDays: newTotalCount,
          },
          daysLeft,
          message: `البوابة مفتوحة (${gateConfig.pulseDurationSeconds} ث) — تم تسجيل حضور «${member.name}» (${newMonthCount} يوم) · تنبيه: ينتهي خلال ${daysLeft} أيام`,
        });
      }
    } else {
      // Expired Subscription: Keep Turnstile Locked & Log Denied Attempt!
      playGateTone('red');
      setGateRelayActivePulse(false);
      const nextLogs = appendGateAccessLog({
        eventType: 'denied_expired',
        memberName: member.name,
        memberCode: member.memberCode,
        biometricOrCardId: member.biometricDeviceId || member.memberCode,
        daysRemaining: daysLeft,
        triggeredByRole:
          source === 'kiosk'
            ? 'kiosk_self_service'
            : isCashier
            ? 'cashier'
            : 'owner',
        notes: `منع فتح البوابة — الاشتراك منتهي منذ ${Math.abs(daysLeft)} يوم`,
        relayOpened: false,
      });
      setGateLogs(nextLogs);

      setGateAlertBanner({
        status: 'red',
        member,
        daysLeft,
        message: `البوابة مغلقة — انتهى اشتراك «${member.name}» منذ ${Math.abs(
          daysLeft
        )} أيام — يرجى التجديد الآن لفتح البوابة.`,
      });
    }
  };

  // Manual Turnstile Release (Logged in Security Audit so Owner knows when Cashier opens gate manually)
  const handleManualGateOpen = async (reasonText?: string) => {
    const cleanReason = (reasonText || manualOpenReason || 'فتح يدوي من الاستقبال').trim();
    const res = await triggerTurnstileRelayPulse(gateConfig.pulseDurationSeconds);
    if (!res.opened) {
      setGateRelayActivePulse(false);
      setDeductionToast(
        res.error ||
          'لا يوجد جهاز بوابة دخول متصل حالياً بالكمبيوتر أو الشبكة'
      );
      setTimeout(() => setDeductionToast(null), 4500);
      return;
    }
    setGateRelayActivePulse(true);
    setTimeout(
      () => setGateRelayActivePulse(false),
      (gateConfig.pulseDurationSeconds || 3) * 1000
    );

    const nextLogs = appendGateAccessLog({
      eventType: 'manual_override',
      memberName: 'فتح بوابة يدوي (بدون كارت)',
      memberCode: 'MANUAL-RELEASE',
      triggeredByRole: isCashier ? 'cashier' : 'owner',
      notes: cleanReason,
      relayOpened: true,
    });
    setGateLogs(nextLogs);
  };

  // Send 1-Click WhatsApp Renewal Reminder & Mark as Sent
  const handleSendWhatsappReminder = (
    member: GymMemberSubscription,
    daysLeft: number
  ) => {
    const cleanPhone = member.phone.replace(/\D/g, '');
    const intlPhone = cleanPhone.startsWith('2') ? cleanPhone : `2${cleanPhone}`;

    const statusLine =
      daysLeft >= 0
        ? `نود تذكيرك بأن اشتراكك الحالي (${member.planName}) ينتهي خلال *(${daysLeft} أيام)* بتاريخ *${member.endDate}*.`
        : `نود إعلامك بأن اشتراكك (${member.planName}) قد انتهى بتاريخ *${member.endDate}*.`;

    const msg = [
      `أهلاً بك يا *${member.name}* في *${storeName || 'الجيم'}* 💪🔥`,
      statusLine,
      `🎁 جهزنا لك أولوية التجديد السريع مع الاحتفاظ بجميع مميزات باقتك (${member.remainingInbodyCount} InBody + ${member.remainingPtSessions} حصص PT).`,
      `كرت العضوية الخاص بك: *${member.memberCode}*`,
      `نسعد برؤيتك في التمرين اليوم!`,
    ].join('\n');

    const updated = members.map((m) =>
      m.id === member.id
        ? {
            ...m,
            lastWhatsappReminderSentIso: new Date().toLocaleTimeString('ar-EG', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          }
        : m
    );
    saveMembers(updated);

    window.open(
      `https://wa.me/${intlPhone}?text=${encodeURIComponent(msg)}`,
      '_blank'
    );
  };

  // Toggle Freeze / Unfreeze Membership
  const handleToggleFreezeMember = (member: GymMemberSubscription) => {
    if (!member.isFrozen) {
      const daysLeft = Math.max(1, calculateMemberDaysRemaining(member.endDate));
      const next = members.map((m) =>
        m.id === member.id
          ? {
              ...m,
              isFrozen: true,
              frozenAtDate: new Date().toISOString().slice(0, 10),
              frozenDaysRemaining: daysLeft,
            }
          : m
      );
      saveMembers(next);
    } else {
      const restoreDays = member.frozenDaysRemaining || 14;
      const newEndDate = getRelativeDateIso(restoreDays);
      const next = members.map((m) =>
        m.id === member.id
          ? {
              ...m,
              isFrozen: false,
              endDate: newEndDate,
              frozenAtDate: undefined,
              frozenDaysRemaining: undefined,
            }
          : m
      );
      saveMembers(next);
    }
  };

  // Instant 1-Tap Deduction for PT Sessions, InBody Measurements & Guest Invitations
  const handleDeductMemberQuota = (
    member: GymMemberSubscription,
    quotaType: 'pt' | 'inbody' | 'invitation'
  ) => {
    const nowTime = new Date().toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (quotaType === 'pt') {
      if ((member.remainingPtSessions || 0) <= 0) {
        setDeductionToast(
          `رصيد حصص التدريب الشخصي (PT) للمشترك «${member.name}» انتهى (0) — يمكنك إضافة باكدج PT جديد للفاتورة`
        );
        setTimeout(() => setDeductionToast(null), 4000);
        return;
      }
      const nextCount = Math.max(0, (member.remainingPtSessions || 0) - 1);
      const next = members.map((m) =>
        m.id === member.id
          ? {
              ...m,
              remainingPtSessions: nextCount,
              lastPtSessionIso: nowTime,
            }
          : m
      );
      saveMembers(next);
      playGateTone('green');
      setDeductionToast(
        `تم خصم (1 حصة PT) للمشترك «${member.name}» مع (${
          member.assignedPtCaptain || 'كابتن الصالة'
        }) — المتبقي: ${nextCount} حصص`
      );
      setTimeout(() => setDeductionToast(null), 4000);
      return;
    }

    if (quotaType === 'inbody') {
      if ((member.remainingInbodyCount || 0) <= 0) {
        setDeductionToast(
          `رصيد قياسات InBody للمشترك «${member.name}» انتهى (0) — يمكنك قطع تذكرة InBody منفردة بضغطة واحدة`
        );
        setTimeout(() => setDeductionToast(null), 4000);
        return;
      }
      const nextCount = Math.max(0, (member.remainingInbodyCount || 0) - 1);
      const next = members.map((m) =>
        m.id === member.id ? { ...m, remainingInbodyCount: nextCount } : m
      );
      saveMembers(next);
      playGateTone('green');
      setDeductionToast(
        `تم خصم (1 قياس InBody) للمشترك «${member.name}» — المتبقي في الباقة: ${nextCount}`
      );
      setTimeout(() => setDeductionToast(null), 4000);
      return;
    }

    if (quotaType === 'invitation') {
      const currentInv = member.invitationsRemaining ?? 2;
      if (currentInv <= 0) {
        setDeductionToast(
          `رصيد دعوات المرافقين للمشترك «${member.name}» انتهى — يمكن قطع تذكرة تمرينة يومية للمرافق`
        );
        setTimeout(() => setDeductionToast(null), 4000);
        return;
      }
      const nextCount = Math.max(0, currentInv - 1);
      const next = members.map((m) =>
        m.id === member.id ? { ...m, invitationsRemaining: nextCount } : m
      );
      saveMembers(next);
      playGateTone('green');
      setDeductionToast(
        `تم تسجيل دخول مرافق على عضوية «${member.name}» — المتبقي: ${nextCount} دعوة`
      );
      setTimeout(() => setDeductionToast(null), 4000);
    }
  };

  const handleAssignPtCaptain = (memberId: string, captainName: string) => {
    const next = members.map((m) =>
      m.id === memberId ? { ...m, assignedPtCaptain: captainName } : m
    );
    saveMembers(next);
  };

  // Renew Member & Push Invoice to POS Cart (Increments Annual Renewal Counter & Resets Monthly Attendance)
  const handleRenewMemberNow = (
    member: GymMemberSubscription,
    daysToAdd: number = 30,
    price: number = 600
  ) => {
    const currentDays = Math.max(0, calculateMemberDaysRemaining(member.endDate));
    const newStart = getRelativeDateIso(0);
    const newEnd = getRelativeDateIso(currentDays + daysToAdd);
    const nextRenewalCount = (member.renewalsCountThisYear ?? 1) + 1;
    const planTitle =
      daysToAdd === 90
        ? 'تجديد اشتراك 3 شهور (90 يوم)'
        : daysToAdd === 365
        ? 'تجديد اشتراك سنوي (365 يوم)'
        : 'تجديد اشتراك شهري (30 يوم)';

    const next = members.map((m) =>
      m.id === member.id
        ? {
            ...m,
            startDate: newStart,
            endDate: newEnd,
            isFrozen: false,
            pricePaid: price,
            renewalsCountThisYear: nextRenewalCount,
            monthlyAttendanceCount: 0,
          }
        : m
    );
    saveMembers(next);
    recordDeferredSubscription({ ...member, startDate: newStart, endDate: newEnd, pricePaid: price });

    onAddQuickItemToCart({
      nameAr: `${planTitle} — ${member.name} (${member.memberCode})`,
      price,
      unit: `تجديد رقم (${nextRenewalCount}) · ساري حتى ${newEnd}`,
      notes: `كرت عضوية: ${member.memberCode} | تجديد رقم ${nextRenewalCount} في السنة | ساري حتى ${newEnd}`,
      customerName: member.name,
      customerPhone: member.phone,
    });

    setGateAlertBanner(null);
    setIsRadarModalOpen(false);
  };

  const handleCreateNewMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim() || !newMemberPhone.trim()) return;

    const code = `GYM-${Math.floor(100 + Math.random() * 899)}`;
    const startIso = getRelativeDateIso(0);
    const endIso = getRelativeDateIso(newMemberPlanDays);
    const priceNum = parseFloat(newMemberPrice) || 600;
    const planTitle =
      newMemberPlanDays === 90
        ? 'اشتراك جيم ربع سنوي (3 شهور)'
        : newMemberPlanDays === 180
        ? 'اشتراك جيم نصف سنوي (6 شهور)'
        : newMemberPlanDays === 365
        ? 'اشتراك جيم سنوي (365 يوم)'
        : 'اشتراك جيم شهري شامل (30 يوم)';

    const created: GymMemberSubscription = {
      id: `gm-${Date.now()}`,
      memberCode: code,
      biometricDeviceId: newMemberCardOrBioId.trim() || undefined,
      rfidCardCode: newMemberCardOrBioId.trim() || undefined,
      name: newMemberName.trim(),
      phone: newMemberPhone.trim(),
      planName: planTitle,
      firstJoinDate: startIso,
      startDate: startIso,
      endDate: endIso,
      pricePaid: priceNum,
      renewalsCountThisYear: 1,
      monthlyAttendanceCount: 1,
      totalAttendanceDays: 1,
      reminderDaysBeforeExpiry: newMemberReminderDays,
      remainingPtSessions: parseInt(newMemberPt, 10) || 0,
      remainingInbodyCount: parseInt(newMemberInbody, 10) || 1,
      isFrozen: false,
    };

    saveMembers([created, ...members]);
    recordDeferredSubscription(created);

    onAddQuickItemToCart({
      nameAr: `${planTitle} — ${created.name} (${created.memberCode})`,
      price: priceNum,
      unit: `ينتهي ${endIso}`,
      notes: `عضوية رقم ${created.memberCode}${
        created.rfidCardCode ? ` | كارت بوابة: ${created.rfidCardCode}` : ''
      } | انتهاء: ${endIso}`,
      customerName: created.name,
      customerPhone: created.phone,
    });

    setNewMemberName('');
    setNewMemberPhone('');
    setNewMemberCardOrBioId('');
    setIsNewMemberModalOpen(false);
    setCardBindInput(created.rfidCardCode || created.biometricDeviceId || '');
    setSelectedPassMember(created);
  };

  const filteredCheckInMembers = useMemo(() => {
    const q = checkInSearch.trim().toLowerCase();
    if (!q) return canViewCustomerDatabase ? members.slice(0, 4) : [];
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.phone.includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        (m.rfidCardCode && m.rfidCardCode.toLowerCase().includes(q)) ||
        (m.biometricDeviceId && m.biometricDeviceId.toLowerCase().includes(q))
    );
  }, [members, checkInSearch, canViewCustomerDatabase]);

  return (
    <div className="mb-3 space-y-2.5" dir="rtl">
      {/* =====================================================================
          MODE 0: GENERAL COMMERCIAL RETAIL (Warranty / Pickup / Delivery panel)
         ===================================================================== */}
      {subMode === 'general_commercial' && (
        <div className="md3-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <span>تشغيل تجاري عام — الضمان والاستلام والتوصيل</span>
            </div>
            <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              إضافة سريعة لأي صنف للسلة مع ملاحظة ضمان/استلام
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {products.slice(0, 6).map((prod) => (
              <button
                key={prod.id}
                type="button"
                onClick={() =>
                  onAddQuickItemToCart({
                    nameAr: prod.nameAr,
                    price: prod.price,
                    unit: prod.unit || 'قطعة',
                    notes: 'شامل ضمان الوكيل سنة — معاينة واستلام بالمحل',
                  })
                }
                className="px-3 py-2 rounded-xl text-xs font-bold border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] hover:border-[var(--md-sys-color-primary)] transition-colors cursor-pointer"
              >
                {prod.nameAr} — {prod.price} ج
              </button>
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          MODE 1: GYM & FITNESS SMART GATE + WHATSAPP EXPIRY RADAR
         ===================================================================== */}
      {subMode === 'gym_fitness' && (
        <div className="md3-card p-4 sm:p-5 space-y-4">
          {/* Compact Top Gym Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="h-10 w-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <Dumbbell className="h-4 w-4" />
              </div>
              <div className="flex flex-col">
                <span className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                  {isCashier
                    ? 'استقبال الجيم وتسجيل الحضور'
                    : `إدارة المشتركين وبوابة الدخول (${members.length} مشترك)`}
                </span>
                <div className="mt-0.5" title="حالة ذراع بوابة الجيم الإلكترونية أو القفل المغناطيسي للباب">
                  <StatusIndicator
                    tone={gateRelayActivePulse ? 'success' : 'neutral'}
                    icon={
                      gateRelayActivePulse ? (
                        <Unlock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                      )
                    }
                    label={
                      gateRelayActivePulse
                        ? `البوابة مفتوحة (${gateConfig.pulseDurationSeconds} ث)`
                        : 'البوابة مغلقة'
                    }
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Manual Gate Release Button (Logged in Audit) */}
              <button
                type="button"
                onClick={() => handleManualGateOpen('فتح يدوي من شاشة الاستقبال')}
                className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                title="إرسال نبضة فتح فورية للبوابة (تُسجل في تقرير الرقابة)"
              >
                <Unlock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>فتح البوابة</span>
              </button>

              {/* Admin-Only Tools: Kiosk Mode, Hardware Gate Setup & Audit Log, Expiry Radar */}
              {!isCashier && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setKioskInputCode('');
                      setIsSelfKioskOpen(true);
                    }}
                    className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-all"
                    title="فتح شاشة الكشك الذاتي للاعبين على مدخل الصالة (تمرير الكارت أو كود البصمة)"
                  >
                    <Monitor className="h-3.5 w-3.5" />
                    <span>شاشة دخول اللاعبين (Kiosk)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsGateAuditModalOpen(true)}
                    className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors font-mono tabular-nums"
                    title="إعدادات ربط بوابة الجيم وقارئ الكروت وسجل الرقابة الأمنية"
                  >
                    <Usb className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                    <span>ربط البوابة وسجل الرقابة ({gateLogs.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsRadarModalOpen(true)}
                    className="h-9 px-3.5 rounded-full bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800/60 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors font-mono tabular-nums"
                  >
                    <BellRing className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
                    <span>
                      الانتهاء ({expiringSoonMembers.length + expiredMembers.length})
                    </span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setIsNewMemberModalOpen(true)}
                className="h-9 px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>مشترك جديد</span>
              </button>
            </div>
          </div>

          {/* Morning Renewal Radar Strip (Admin configures threshold) */}
          {!isCashier && (
            <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] flex-wrap">
                <BellRing className="h-4 w-4 text-amber-600 dark:text-amber-300 shrink-0" />
                <span>إعدادات الإدارة — تنبيه قبل الانتهاء بـ</span>
                <select
                  value={alertDaysThreshold}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10) || 3;
                    setAlertDaysThreshold(val);
                    if (!isResetInProgress()) {
                      writeSectorScopedHubState(
                        'hisba_gym_alert_days_v1',
                        businessType,
                        val,
                        salonGenderMode
                      );
                    }
                  }}
                  className="h-9 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] cursor-pointer focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                >
                  <option value={1}>يوم واحد (24 ساعة)</option>
                  <option value={2}>يومين (48 ساعة)</option>
                  <option value={3}>3 أيام (الافتراضي)</option>
                  <option value={5}>5 أيام</option>
                  <option value={7}>7 أيام (أسبوع)</option>
                </select>
                <span className="text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums font-semibold">
                  · {expiringSoonMembers.length} قارب على الانتهاء · {expiredMembers.length} منتهي
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsRadarModalOpen(true)}
                className="h-9 px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>إرسال تذكير واتساب</span>
              </button>
            </div>
          )}

          {/* Smart Check-In Gate Search Bar (Supports USB RFID/Barcode Wedge & Instant Enter Trigger) */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
              <input
                type="text"
                value={checkInSearch}
                onChange={(e) => setCheckInSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && checkInSearch.trim()) {
                    e.preventDefault();
                    const q = checkInSearch.trim().toLowerCase();
                    const exactMatch =
                      members.find(
                        (m) =>
                          m.memberCode.toLowerCase() === q ||
                          (m.biometricDeviceId && m.biometricDeviceId.toLowerCase() === q) ||
                          m.phone === q
                      ) || filteredCheckInMembers[0];
                    if (exactMatch) {
                      handleCheckInMember(exactMatch, 'reception');
                      setCheckInSearch('');
                    }
                  }
                }}
                placeholder="مرر كارت العضوية RFID / باركود QR أو اكتب كود البصمة أو الاسم ثم اضغط Enter لفتح البوابة..."
                className="w-full h-10 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] pr-10 pl-4 text-xs font-semibold text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            {/* 1-Tap Walk-In Non-Member / Quick Gym Services Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] ml-1 shrink-0">
                تذاكر فورية:
              </span>
              {[
                { title: 'تمرينة يومية Walk-In Day Pass', price: 80, unit: 'حصة يومية' },
                { title: 'قياس InBody وتحليل عضلات ودهون', price: 70, unit: 'قياس InBody' },
                { title: 'جلسة ساونا وجاكوزي واستشفاء', price: 120, unit: 'جلسة استشفاء' },
                { title: 'باكدج 8 حصص تدريب شخصي PT', price: 1200, unit: 'باكدج 8 حصص' },
              ].map((quickTicket) => (
                <button
                  key={quickTicket.title}
                  type="button"
                  onClick={() =>
                    onAddQuickItemToCart({
                      nameAr: quickTicket.title,
                      price: quickTicket.price,
                      unit: quickTicket.unit,
                      notes: 'تذكرة سريعة من شاشة استقبال الجيم',
                    })
                  }
                  className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer font-mono tabular-nums"
                >
                  {quickTicket.unit} ({quickTicket.price} ج)
                </button>
              ))}
            </div>
          </div>

          {/* Instant PT / InBody / Guest Pass Deduction Toast */}
          {deductionToast && (
            <div className="rounded-2xl bg-[#0F172A] dark:bg-[#0D131D] text-white px-4 py-3 text-xs font-bold flex items-center justify-between gap-2 shadow-sm">
              <span>{deductionToast}</span>
              <button
                type="button"
                onClick={() => setDeductionToast(null)}
                aria-label="إغلاق"
                className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-[#1E293B] cursor-pointer transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Active Gate Audio/Color Feedback Banner */}
          {gateAlertBanner && (
            <div
              className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                gateAlertBanner.status === 'green'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-950 dark:text-emerald-100'
                  : gateAlertBanner.status === 'yellow'
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-950 dark:text-amber-100'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-950 dark:text-rose-100'
              }`}
            >
              <div className="flex items-center gap-2.5 text-xs font-bold">
                {gateAlertBanner.status === 'green' ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : gateAlertBanner.status === 'yellow' ? (
                  <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-300 shrink-0" />
                ) : (
                  <XCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0" />
                )}
                <span>{gateAlertBanner.message}</span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {gateAlertBanner.status !== 'green' && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        handleSendWhatsappReminder(
                          gateAlertBanner.member,
                          gateAlertBanner.daysLeft
                        )
                      }
                      className="h-9 px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>واتساب</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleRenewMemberNow(gateAlertBanner.member, 30, 600)
                      }
                      className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-all"
                    >
                      تجديد فوري
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setGateAlertBanner(null)}
                  aria-label="إغلاق"
                  className="h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Quick Member Cards Grid */}
          {filteredCheckInMembers.length === 0 ? (
            <EmptyStateView
              icon={<Dumbbell className="h-5 w-5" />}
              title="لا يوجد مشترك مطابق للبحث"
              description="تحقق من الاسم أو كود العضوية أو مرر كارت الـ RFID، كما يمكنك تسجيل مشترك جديد من الزر بالأعلى."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredCheckInMembers.map((m) => {
                const days = calculateMemberDaysRemaining(m.endDate);
                const memberThreshold = m.reminderDaysBeforeExpiry || alertDaysThreshold;
                const isSoon = !m.isFrozen && days >= 0 && days <= memberThreshold;
                const isExp = !m.isFrozen && days < 0;
                const joinDate = m.firstJoinDate || m.startDate;
                const renewalsThisYear = m.renewalsCountThisYear ?? 1;
                const monthAttendance = m.monthlyAttendanceCount ?? 12;
                const invitationsLeft = m.invitationsRemaining ?? 2;

                return (
                  <div
                    key={m.id}
                    className={`md3-card-interactive p-3.5 flex flex-col justify-between gap-3 ${
                      m.isFrozen
                        ? 'border-sky-200 dark:border-sky-800/60'
                        : isExp
                        ? 'border-rose-200 dark:border-rose-800/60'
                        : isSoon
                        ? 'border-amber-200 dark:border-amber-800/60'
                        : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)] truncate">
                            {m.name}
                          </span>
                          <span
                            className="font-mono tabular-nums text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]"
                            dir="ltr"
                          >
                            {m.memberCode}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap font-mono tabular-nums">
                          {m.isFrozen ? (
                            <StatusIndicator
                              tone="info"
                              label={`مجمّد · متبقي ${m.frozenDaysRemaining} يوم`}
                            />
                          ) : isExp ? (
                            <StatusIndicator
                              tone="danger"
                              label={`منتهي منذ ${Math.abs(days)} يوم`}
                            />
                          ) : isSoon ? (
                            <StatusIndicator
                              tone="warning"
                              label={`ينتهي خلال ${days} أيام · تنبيه قبل ${memberThreshold} يوم`}
                            />
                          ) : (
                            <StatusIndicator
                              tone="success"
                              label={`ساري · متبقي ${days} يوم`}
                            />
                          )}
                          {m.lastWhatsappReminderSentIso && (
                            <StatusIndicator tone="success" label="تم التذكير واتساب" />
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCheckInMember(m)}
                          className="h-8 px-3 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-all"
                          title="تسجيل حضور المشترك على البوابة وزيادة عداد الحضور الشهري"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>حضور (+1)</span>
                        </button>

                        {!isCashier && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSendWhatsappReminder(m, days)}
                              className="h-8 w-8 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center cursor-pointer transition-colors"
                              title="إرسال تنبيه واتساب للمشترك"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleFreezeMember(m)}
                              className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-sky-700 dark:text-sky-300 flex items-center justify-center cursor-pointer transition-colors"
                              title={
                                m.isFrozen
                                  ? 'فك تجميد الاشتراك (Unfreeze)'
                                  : 'تجميد الاشتراك مؤقتاً (Freeze)'
                              }
                            >
                              {m.isFrozen ? (
                                <Play className="h-3.5 w-3.5" />
                              ) : (
                                <Snowflake className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setCardBindInput(
                              m.rfidCardCode || m.biometricDeviceId || ''
                            );
                            setCardBindSavedMsg('');
                            setSelectedPassMember(m);
                          }}
                          className="h-8 px-3 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                          title="عرض كارت الـ QR الرقمي للمشترك"
                        >
                          <QrCode className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                          <span>QR العضوية</span>
                        </button>
                      </div>
                    </div>

                    {/* 1-Tap PT Session / InBody / Guest Pass Deduction & PT Captain Selector */}
                    <div className="pt-2.5 border-t border-[var(--md-sys-color-outline-variant)] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeductMemberQuota(m, 'pt')}
                          className={`h-7 px-2.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 font-mono tabular-nums ${
                            m.remainingPtSessions > 0
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]'
                          }`}
                          title="اضغط لخصم حصة تدريب شخصي PT واحدة من رصيد المشترك"
                        >
                          <span>حصة PT: {m.remainingPtSessions}</span>
                          <span className="opacity-80">-1</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeductMemberQuota(m, 'inbody')}
                          className={`h-7 px-2.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 font-mono tabular-nums border ${
                            m.remainingInbodyCount > 0
                              ? 'bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-800/60'
                              : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)]'
                          }`}
                          title="اضغط لخصم قياس InBody واحد من رصيد المشترك"
                        >
                          <span>InBody: {m.remainingInbodyCount}</span>
                          <span className="opacity-75">-1</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeductMemberQuota(m, 'invitation')}
                          className="h-7 px-2.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 font-mono tabular-nums"
                          title="خصم دعوة مرافق (Guest Pass) من رصيد العضوية"
                        >
                          دعوات: {invitationsLeft} (-1)
                        </button>
                      </div>

                      <select
                        value={m.assignedPtCaptain || 'كابتن سيف (PT)'}
                        onChange={(e) => handleAssignPtCaptain(m.id, e.target.value)}
                        className="h-7 px-3 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-[11px] font-bold text-[var(--md-sys-color-on-surface)] cursor-pointer focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        title="مدرب الـ PT المسؤول عن اللاعب"
                      >
                        <option value="كابتن سيف (PT)">كابتن سيف (PT)</option>
                        <option value="كابتن مروان (تأهيل)">كابتن مروان (تأهيل)</option>
                        <option value="كابتن نورهان (فيتنس)">كابتن نورهان (فيتنس)</option>
                        <option value="بدون مدرب خاص">بدون مدرب خاص</option>
                      </select>
                    </div>

                    {/* Member History & Attendance Counters Strip (Unboxed typographic row) */}
                    {!isCashier && (
                      <div className="pt-2 border-t border-[var(--md-sys-color-outline-variant)] flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                        <span>
                          أول اشتراك: <strong className="font-bold text-[var(--md-sys-color-on-surface)]">{joinDate}</strong>
                        </span>
                        <span aria-hidden="true" className="opacity-40">·</span>
                        <span>
                          تجديدات السنة: <strong className="font-bold text-[var(--md-sys-color-on-surface)]">{renewalsThisYear} مرات</strong>
                        </span>
                        <span aria-hidden="true" className="opacity-40">·</span>
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                          حضور الشهر: {monthAttendance} / 30 يوم
                        </span>
                        {m.lastCheckInIso && (
                          <>
                            <span aria-hidden="true" className="opacity-40">·</span>
                            <span>آخر حضور: {m.lastCheckInIso}</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          MODE 2: ELECTRICAL, HARDWARE & AUTO PARTS (Meter Sales + Warranty + Trade Discount)
         ===================================================================== */}
      {subMode === 'hardware_electrical' && (
        <div className="md3-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <Ruler className="h-4 w-4" />
              </div>
              <span>حاسبة البيع بالمتر / اللفة وشهادة الضمان</span>
            </div>
            <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              يُطبع الضمان تلقائياً على البون الحراري
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                اسم السلك / الخرطوم / قطعة الغيار:
              </label>
              <input
                type="text"
                value={wireName}
                onChange={(e) => setWireName(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                الكمية بالمتر / القطعة:
              </label>
              <input
                type="number"
                min="0.5"
                step="0.5"
                value={metersCount}
                onChange={(e) => setMetersCount(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                <span>سعر المتر / الوحدة:</span>
              </label>
              <input
                type="number"
                min="1"
                readOnly={!isAdmin}
                value={meterPrice}
                onChange={(e) => {
                  if (!isAdmin) return;
                  setMeterPrice(e.target.value);
                }}
                className={`w-full h-10 rounded-2xl border px-3 text-center font-mono tabular-nums text-xs font-extrabold ${
                  isAdmin
                    ? 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]'
                    : 'bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] cursor-not-allowed'
                }`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                مدة الضمان على البون:
              </label>
              <select
                value={warrantyMonths}
                onChange={(e) => setWarrantyMonths(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                <option value="0">بدون ضمان</option>
                <option value="6">ضمان 6 شهور</option>
                <option value="12">ضمان سنة (12 شهر)</option>
                <option value="24">ضمان سنتين (24 شهر)</option>
                <option value="60">ضمان 5 سنوات</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
            {isAdmin ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                  خصم المقاول / الفني:
                </span>
                <div className="md3-segmented">
                  {[0, 5, 10, 15].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setTradeDiscountPct(pct)}
                      data-active={tradeDiscountPct === pct ? 'true' : 'false'}
                      className="font-mono tabular-nums text-[11px] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {pct === 0 ? 'سعر جمهور' : `خصم فني ${pct}%`}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                السعر المعتمد للجمهور
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                const m = parseFloat(metersCount) || 1;
                const p = parseFloat(meterPrice) || 10;
                const gross = m * p;
                const net = Math.round(gross * (1 - tradeDiscountPct / 100));
                const wLabel =
                  warrantyMonths !== '0'
                    ? `شامل ضمان ${warrantyMonths} شهر من تاريخ الفاتورة`
                    : 'مفحوص بحالة ممتازة';
                onAddQuickItemToCart({
                  nameAr: `${wireName} (${m} متر/وحدة)`,
                  price: net,
                  unit: `${m} متر × ${p} ج`,
                  notes: `${wLabel}${
                    tradeDiscountPct > 0 ? ` | بعد خصم فني ${tradeDiscountPct}%` : ''
                  }`,
                });
              }}
              className="h-10 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة للفاتورة مع شهادة الضمان</span>
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODE 3: BOOKSTORE, STATIONERY & COPY CENTER (Instant Print/Copy Calculator)
         ===================================================================== */}
      {subMode === 'bookstore_stationary' && (
        <div className="md3-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <Printer className="h-4 w-4" />
              </div>
              <span>حاسبة خدمات التصوير والطباعة والتغليف للمكتبات</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                نوع الخدمة الفورية:
              </label>
              <select
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                <option value="تصوير ورق ليزر A4">تصوير ورق ليزر A4</option>
                <option value="طباعة ألوان ليزر فاخرة">طباعة ألوان ليزر فاخرة</option>
                <option value="طباعة أبحاث ومذكرات جامعية">طباعة أبحاث ومذكرات جامعية</option>
                <option value="شنطة مستلزمات مدرسية مجمعة">شنطة مستلزمات مدرسية مجمعة</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                عدد الورق / النسخ:
              </label>
              <input
                type="number"
                min="1"
                value={pagesCount}
                onChange={(e) => setPagesCount(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                <span>سعر الورقة (ج.م):</span>
              </label>
              <input
                type="number"
                step="0.25"
                min="0.25"
                readOnly={!isAdmin}
                value={pageRate}
                onChange={(e) => {
                  if (!isAdmin) return;
                  setPageRate(e.target.value);
                }}
                className={`w-full h-10 rounded-2xl border px-3 text-center font-mono tabular-nums text-xs font-extrabold ${
                  isAdmin
                    ? 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]'
                    : 'bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] cursor-not-allowed'
                }`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                إضافة تغليف / كعب سلك:
              </label>
              <select
                value={bindingExtra}
                onChange={(e) => setBindingExtra(parseInt(e.target.value, 10))}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                <option value={0}>بدون تغليف (0 ج)</option>
                <option value={15}>كعب سلك حلزوني (+15 ج)</option>
                <option value={25}>تغليف حراري فاخر (+25 ج)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
            <div className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
              الإجمالي المحسوب:{' '}
              <span className="text-[var(--md-sys-color-on-surface)] font-mono tabular-nums text-sm font-extrabold">
                {(
                  (parseFloat(pagesCount) || 1) * (parseFloat(pageRate) || 1) +
                  bindingExtra
                ).toFixed(2)}{' '}
                ج.م
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                const cnt = parseFloat(pagesCount) || 1;
                const rate = parseFloat(pageRate) || 1;
                const total = Math.round(cnt * rate + bindingExtra);
                onAddQuickItemToCart({
                  nameAr: `${serviceType} (${cnt} ورقة)`,
                  price: total,
                  unit: 'خدمة مكتبية',
                  notes:
                    bindingExtra > 0
                      ? `شامل تغليف/كعب سلك بقيمة ${bindingExtra} ج`
                      : undefined,
                });
              }}
              className="h-10 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة الخدمة للفاتورة</span>
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          5. PRODUCE MARKET (محلات الخضار والفاكهة والطازج): QUICK WEIGHT SCALE & DAILY BOARD
         ===================================================================== */}
      {subMode === 'produce_market' && (
        <div className="md3-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <Scale className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                  حاسبة الميزان الرقمي السريع وبورصة أسعار الخضار والفاكهة
                </h4>
                <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  بيع بالوزن الحر أو بالمبلغ مباشرة مع خيارات التجهيز والتقطيع
                </p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              ميزان الكاشير السريع · يقبل الكسور والأوزان الدقيقة
            </span>
          </div>

          {/* Quick Produce Items Preset Buttons */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { name: 'طماطم بلدي صلصة وسلطة درجة أولى', price: 20 },
              { name: 'بطاطس تحمير شيبسي كاره (1 كجم)', price: 25 },
              { name: 'خيار بلدي صوب طازج', price: 22 },
              { name: 'بصل أحمر وأبيض ناشف', price: 30 },
              { name: 'فلفل ألوان أحمر وأصفر طازج', price: 50 },
              { name: 'كوسة وباذنجان عروس للمحشي', price: 25 },
              { name: 'مانجو عويس إسماعيلاوي فاخر', price: 75 },
              { name: 'موز بلدي طازج درجة أولى', price: 30 },
              { name: 'فراولة بلدي طازجة للمائدة', price: 40 },
              { name: 'تفاح سكري مستورد فاخر', price: 95 },
            ].map((item) => {
              const active = produceSelectedItem === item.name;
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => {
                    setProduceSelectedItem(item.name);
                    setProduceKiloPrice(String(item.price));
                    setProduceTargetAmount('');
                  }}
                  className={`h-8 px-3 rounded-full text-[11px] font-bold transition-all cursor-pointer border whitespace-nowrap shrink-0 font-mono tabular-nums ${
                    active
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                  }`}
                >
                  {item.name} ({item.price} ج/ك)
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                الصنف الطازج (خضار / فاكهة)
              </label>
              <input
                type="text"
                value={produceSelectedItem}
                onChange={(e) => setProduceSelectedItem(e.target.value)}
                className="w-full h-10 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                سعر الكيلو اليوم (ج.م)
              </label>
              <input
                type="number"
                value={produceKiloPrice}
                onChange={(e) => {
                  setProduceKiloPrice(e.target.value);
                  setProduceTargetAmount('');
                }}
                className="w-full h-10 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                الوزن بالجرام (1000 جرام = 1 كيلو)
              </label>
              <input
                type="number"
                step="50"
                value={produceWeightGrams}
                onChange={(e) => {
                  setProduceWeightGrams(Math.max(50, parseInt(e.target.value, 10) || 0));
                  setProduceTargetAmount('');
                }}
                className="w-full h-10 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                أو بيع بالمبلغ مباشرة («عايز بـ كام جنيه؟»)
              </label>
              <input
                type="number"
                placeholder="مثال: 25 جنيه..."
                value={produceTargetAmount}
                onChange={(e) => {
                  const val = e.target.value;
                  setProduceTargetAmount(val);
                  const money = parseFloat(val);
                  const kPrice = parseFloat(produceKiloPrice) || 1;
                  if (money > 0 && kPrice > 0) {
                    const calcGrams = Math.round((money / kPrice) * 1000);
                    setProduceWeightGrams(calcGrams);
                  }
                }}
                className="w-full h-10 px-3 rounded-2xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 text-xs font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Quick Weight Preset Buttons + Cleaning/Cutting Option */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] ml-1">أوزان سريعة:</span>
              {[
                { label: 'ربع كيلو (250 جم)', grams: 250 },
                { label: 'نصف كيلو (500 جم)', grams: 500 },
                { label: 'كيلو إلا ربع (750 جم)', grams: 750 },
                { label: '1 كيلو', grams: 1000 },
                { label: '1.5 كيلو', grams: 1500 },
                { label: '2 كيلو', grams: 2000 },
                { label: '3 كيلو', grams: 3000 },
                { label: '5 كيلو (شنطة توفير)', grams: 5000 },
              ].map((w) => (
                <button
                  key={w.grams}
                  type="button"
                  onClick={() => {
                    setProduceWeightGrams(w.grams);
                    setProduceTargetAmount('');
                  }}
                  className={`h-8 px-3 rounded-full text-[11px] font-bold transition-all cursor-pointer border whitespace-nowrap shrink-0 font-mono tabular-nums ${
                    produceWeightGrams === w.grams && !produceTargetAmount
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">تجهيز:</span>
              <select
                value={produceCuttingOption}
                onChange={(e) => setProduceCuttingOption(e.target.value)}
                className="h-9 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                <option value="بدون تجهيز (وزن صافي)">بدون تجهيز (وزن صافي)</option>
                <option value="تقوير وتنظيف للمحشي (+10 ج)">تقوير وتنظيف للمحشي (+10 ج)</option>
                <option value="تقطيع وتقشير جاهز للطبخ (+10 ج)">تقطيع وتقشير جاهز للطبخ (+10 ج)</option>
                <option value="تغليف أطباق فوم واسترتش (+5 ج)">تغليف أطباق فوم واسترتش (+5 ج)</option>
              </select>
            </div>
          </div>

          {/* Calculated Summary & Add to POS Button */}
          {(() => {
            const kPrice = parseFloat(produceKiloPrice) || 0;
            const extraPrep =
              produceCuttingOption.includes('+10')
                ? 10
                : produceCuttingOption.includes('+5')
                ? 5
                : 0;
            const basePrice = produceTargetAmount
              ? parseFloat(produceTargetAmount) || 0
              : Math.round(((produceWeightGrams / 1000) * kPrice) * 100) / 100;
            const finalPrice = Math.round((basePrice + extraPrep) * 100) / 100;
            const weightLabel =
              produceWeightGrams >= 1000
                ? `${(produceWeightGrams / 1000).toFixed(2).replace(/\.00$/, '')} كجم (${produceWeightGrams} جم)`
                : `${produceWeightGrams} جرام`;

            return (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--md-sys-color-surface-container-low)] p-3.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                  <span>
                    الوزن الصافي:{' '}
                    <strong className="text-[var(--md-sys-color-on-surface)]">{weightLabel}</strong>
                  </span>
                  <span aria-hidden="true" className="opacity-40">·</span>
                  <span>
                    سعر الكيلو: <strong className="text-[var(--md-sys-color-on-surface)]">{kPrice} ج.م</strong>
                  </span>
                  {extraPrep > 0 && (
                    <>
                      <span aria-hidden="true" className="opacity-40">·</span>
                      <span className="text-amber-700 dark:text-amber-300">
                        تجهيز (+{extraPrep} ج.م)
                      </span>
                    </>
                  )}
                  <span aria-hidden="true" className="opacity-40">·</span>
                  <span className="text-emerald-700 dark:text-emerald-400 text-sm font-extrabold">
                    الإجمالي: {finalPrice} ج.م
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onAddQuickItemToCart({
                      nameAr: `${produceSelectedItem} — ${weightLabel}${
                        extraPrep > 0 ? ` (${produceCuttingOption})` : ''
                      }`,
                      price: finalPrice,
                      unit: 'وزن',
                      notes: `وزن الميزان: ${weightLabel} × ${kPrice} ج/كجم | ${produceCuttingOption}`,
                    });
                  }}
                  className="h-10 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 font-mono tabular-nums"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة الصنف بالوزن ({finalPrice} ج.م)</span>
                </button>
              </div>
            );
          })()}

          {/* Admin Spoilage & Tare Quick Tracker */}
          {isAdmin && (
            <div className="pt-3.5 border-t border-[var(--md-sys-color-outline-variant)] flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                <span className="font-extrabold text-[var(--md-sys-color-on-surface)]">
                  سجل فرز الهالك والتوالف اليومي:
                </span>
                {produceSpoilageList.map((sp) => (
                  <span key={sp.id} className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    {sp.item} ({sp.weightKg} كجم · {sp.reason})
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={newSpoilageItem}
                  onChange={(e) => setNewSpoilageItem(e.target.value)}
                  placeholder="الصنف..."
                  className="w-28 h-9 px-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <input
                  type="number"
                  value={newSpoilageKg}
                  onChange={(e) => setNewSpoilageKg(e.target.value)}
                  placeholder="كجم"
                  className="w-16 h-9 px-2 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-extrabold text-center text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <input
                  type="text"
                  value={newSpoilageReason}
                  onChange={(e) => setNewSpoilageReason(e.target.value)}
                  placeholder="السبب (فرز تاني / تالف)"
                  className="w-36 h-9 px-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const kg = parseFloat(newSpoilageKg) || 0;
                    if (!newSpoilageItem.trim() || kg <= 0) return;
                    setProduceSpoilageList((prev) => [
                      ...prev,
                      {
                        id: `sp-${Date.now()}`,
                        item: newSpoilageItem.trim(),
                        weightKg: kg,
                        reason: newSpoilageReason.trim() || 'فرز يومي',
                        time: new Date().toLocaleTimeString('ar-EG', {
                          hour: '2-digit',
                          minute: '2-digit',
                        }),
                      },
                    ]);
                  }}
                  className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-[11px] cursor-pointer whitespace-nowrap shrink-0 transition-all"
                >
                  + تسجيل فرز/هالك
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          6. BEAUTY SALON & BARBERSHOP (الكوافير الحريمي والرجالي والبيوتي سنتر)
         ===================================================================== */}
      {subMode === 'beauty_salon' && (
        <div className="md3-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <Scissors className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                  لوحة إدارة كراسي الكوافير والبيوتي سنتر وحجوزات المواعيد
                </h4>
                <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  تخصيص المختص لكل جلسة وحساب العمولة الفورية وجدول مواعيد العرسان والعرائس
                </p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              حساب عمولة المختص تلقائياً · حجوزات مواعيد وعربون
            </span>
          </div>

          {/* Quick Service & Package Presets */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { name: 'قص وتدريج شعر وذقن VIP + غسيل واستشوار', price: 180, comm: 35 },
              { name: 'سيشوار وبيبي ليس شعر حريمي + سيروم لمعان', price: 200, comm: 30 },
              { name: 'جلسة تنظيف بشرة عميق بالبخار وماسكات تفتيح', price: 350, comm: 30 },
              { name: 'صبغة شعر عالمية + هايلايت / بالياج احترافي', price: 950, comm: 25 },
              { name: 'فرد شعر بروتين برازيلي معالج (شعر متوسط)', price: 1800, comm: 25 },
              { name: 'باقة عريس ملكي شاملة (قص + بشرة + حمام مغربي)', price: 1200, comm: 30 },
              { name: 'باقة عروسة ملكية كاملة (ميك آب + تسريحة + باديكير)', price: 3500, comm: 25 },
            ].map((srv) => {
              const active = salonServiceName === srv.name;
              return (
                <button
                  key={srv.name}
                  type="button"
                  onClick={() => {
                    setSalonServiceName(srv.name);
                    setSalonServicePrice(String(srv.price));
                    setSalonCommissionPct(srv.comm);
                  }}
                  className={`h-8 px-3 rounded-full text-[11px] font-bold transition-all cursor-pointer border whitespace-nowrap shrink-0 font-mono tabular-nums ${
                    active
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                  }`}
                >
                  {srv.name} ({srv.price} ج)
                </button>
              );
            })}
          </div>

          {/* Stylist, Chair, Price, Commission, and Customer Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                الخدمة أو الباقة المنفذة
              </label>
              <input
                type="text"
                value={salonServiceName}
                onChange={(e) => setSalonServiceName(e.target.value)}
                className="w-full h-10 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                الكابتن / الكوافيرة (المختص)
              </label>
              <select
                value={salonStylistName}
                onChange={(e) => setSalonStylistName(e.target.value)}
                className="w-full h-10 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                <option value="كابتن إسلام (حلاقة وتدريج VIP)">كابتن إسلام (حلاقة وتدريج VIP)</option>
                <option value="مدام سارة (صبغة وبروتين وعرائس)">مدام سارة (صبغة وبروتين وعرائس)</option>
                <option value="كابتن كريم (استشوار وتنظيف بشرة)">كابتن كريم (استشوار وتنظيف بشرة)</option>
                <option value="كوافيرة نورهان (ميك آب وباديكير)">كوافيرة نورهان (ميك آب وباديكير)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                الكرسي / الغرفة
              </label>
              <select
                value={salonChairNumber}
                onChange={(e) => setSalonChairNumber(e.target.value)}
                className="w-full h-10 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                <option value="كرسي 1 - رجالي">كرسي 1 - رجالي</option>
                <option value="كرسي 2 - رجالي">كرسي 2 - رجالي</option>
                <option value="كرسي 3 - حريمي وتصفيف">كرسي 3 - حريمي وتصفيف</option>
                <option value="ركن البروتين والصبغة">ركن البروتين والصبغة</option>
                <option value="غرفة VIP العرسان والعرائس">غرفة VIP العرسان والعرائس</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                سعر الخدمة (ج.م)
              </label>
              <input
                type="number"
                value={salonServicePrice}
                onChange={(e) => setSalonServicePrice(e.target.value)}
                className="w-full h-10 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5 font-mono tabular-nums">
                عمولة المختص ({salonCommissionPct}%)
              </label>
              <div className="md3-segmented w-full h-10">
                {[20, 25, 30, 35, 50].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setSalonCommissionPct(pct)}
                    data-active={salonCommissionPct === pct ? 'true' : 'false'}
                    className="flex-1 text-[11px] font-mono tabular-nums cursor-pointer"
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Optional Customer Info + Add Service to Cart */}
          {(() => {
            const sPrice = parseFloat(salonServicePrice) || 0;
            const stylistCommissionVal = Math.round((sPrice * salonCommissionPct) / 100);
            const salonNetShare = sPrice - stylistCommissionVal;

            return (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--md-sys-color-surface-container-low)] p-3.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="اسم العميل / العريس / العروسة (اختياري)..."
                    value={salonCustomerName}
                    onChange={(e) => setSalonCustomerName(e.target.value)}
                    className="w-48 h-9 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                  <input
                    type="text"
                    placeholder="رقم الموبايل / واتساب..."
                    value={salonCustomerPhone}
                    onChange={(e) => setSalonCustomerPhone(e.target.value)}
                    className="w-36 h-9 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                    <span>
                      عمولة المختص ({salonCommissionPct}%): <strong className="text-[var(--md-sys-color-on-surface)]">{stylistCommissionVal} ج.م</strong>
                    </span>
                    <span aria-hidden="true" className="opacity-40">·</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-extrabold">
                      صافي السنتر: {salonNetShare} ج.م
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onAddQuickItemToCart({
                      nameAr: `${salonServiceName} — [${salonStylistName} | ${salonChairNumber}]`,
                      price: sPrice,
                      unit: 'جلسة',
                      notes: `تنفيذ: ${salonStylistName} (${salonChairNumber}) | عمولة المختص ${salonCommissionPct}% (${stylistCommissionVal} ج.م)`,
                      customerName: salonCustomerName.trim() || undefined,
                      customerPhone: salonCustomerPhone.trim() || undefined,
                    });
                    recordSalonServiceCommission({
                      stylistName: salonStylistName,
                      chair: salonChairNumber,
                      serviceName: salonServiceName,
                      servicePrice: sPrice,
                      commissionPct: salonCommissionPct,
                      commissionAmount: stylistCommissionVal,
                      customerName: salonCustomerName.trim() || undefined,
                    });
                  }}
                  className="h-10 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 font-mono tabular-nums"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة الجلسة للفاتورة ({sPrice} ج.م)</span>
                </button>
              </div>
            );
          })()}

          {/* Today's Salon & Bridal Appointments Radar */}
          <div className="pt-3.5 border-t border-[var(--md-sys-color-outline-variant)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2 font-mono tabular-nums">
                <Calendar className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)]" />
                <span>جدول مواعيد اليوم وحجوزات العرسان والعرائس والبروتين ({salonAppointments.length} حجز)</span>
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  placeholder="اسم العميل/العروسة..."
                  value={newAptCustomer}
                  onChange={(e) => setNewAptCustomer(e.target.value)}
                  className="w-32 h-9 px-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <input
                  type="text"
                  placeholder="الموبايل..."
                  value={newAptPhone}
                  onChange={(e) => setNewAptPhone(e.target.value)}
                  className="w-24 h-9 px-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <input
                  type="text"
                  placeholder="الباقة/الخدمة..."
                  value={newAptService}
                  onChange={(e) => setNewAptService(e.target.value)}
                  className="w-32 h-9 px-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <input
                  type="text"
                  placeholder="الموعد (08:00 م)"
                  value={newAptTime}
                  onChange={(e) => setNewAptTime(e.target.value)}
                  className="w-24 h-9 px-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <input
                  type="number"
                  placeholder="الإجمالي"
                  value={newAptTotal}
                  onChange={(e) => setNewAptTotal(e.target.value)}
                  className="w-20 h-9 px-2 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-extrabold text-center text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <input
                  type="number"
                  placeholder="العربون"
                  value={newAptDeposit}
                  onChange={(e) => setNewAptDeposit(e.target.value)}
                  className="w-20 h-9 px-2 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-extrabold text-center text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newAptCustomer.trim()) return;
                    setSalonAppointments((prev) => [
                      ...prev,
                      {
                        id: `apt-${Date.now()}`,
                        customerName: newAptCustomer.trim(),
                        customerPhone: newAptPhone.trim() || '01000000000',
                        serviceName: newAptService.trim() || 'جلسة تجميل وعناية',
                        stylistName: newAptStylist,
                        timeSlot: newAptTime.trim() || '08:00 م',
                        totalPrice: parseFloat(newAptTotal) || 500,
                        depositPaid: parseFloat(newAptDeposit) || 0,
                        status: 'waiting',
                      },
                    ]);
                    setNewAptCustomer('');
                    setNewAptPhone('');
                  }}
                  className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-all"
                >
                  + حجز موعد جديد
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {salonAppointments.map((apt) => {
                const remaining = Math.max(0, apt.totalPrice - apt.depositPaid);
                return (
                  <div
                    key={apt.id}
                    className={`md3-card-interactive p-3.5 text-xs flex flex-col justify-between gap-2.5 ${
                      apt.status === 'in_chair'
                        ? 'border-[var(--md-sys-color-primary)]'
                        : apt.status === 'completed'
                        ? 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[var(--md-sys-color-on-surface)] truncate">{apt.customerName}</span>
                        <span className="text-[11px] font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                          {apt.timeSlot}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-1">{apt.serviceName}</p>
                      <div className="flex items-center justify-between gap-2 mt-1.5">
                        <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface)]">
                          المختص: {apt.stylistName}
                        </span>
                        <StatusIndicator
                          tone={
                            apt.status === 'completed'
                              ? 'success'
                              : apt.status === 'in_chair'
                              ? 'info'
                              : 'warning'
                          }
                          label={
                            apt.status === 'completed'
                              ? 'مكتمل'
                              : apt.status === 'in_chair'
                              ? 'على الكرسي'
                              : 'في الانتظار'
                          }
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]">
                      <span className="text-[11px] font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                        {apt.totalPrice} ج · عربون {apt.depositPaid} ج ·{' '}
                        <strong className="text-rose-700 dark:text-rose-400">متبقي {remaining} ج</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onAddQuickItemToCart({
                            nameAr: `تصفية حجز: ${apt.serviceName} (${apt.customerName})`,
                            price: remaining > 0 ? remaining : apt.totalPrice,
                            unit: 'باقة',
                            notes: `إجمالي الباقة ${apt.totalPrice} ج - عربون مدفوع ${apt.depositPaid} ج - متبقي ${remaining} ج | تنفيذ: ${apt.stylistName}`,
                            customerName: apt.customerName,
                            customerPhone: apt.customerPhone,
                          });
                          setSalonAppointments((prev) =>
                            prev.map((a) =>
                              a.id === apt.id ? { ...a, status: 'completed' } : a
                            )
                          );
                        }}
                        className="h-8 px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors font-mono tabular-nums"
                      >
                        تحصيل المتبقي ({remaining} ج)
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODE 4: PERFUMERY & CUSTOM FRAGRANCE MIXING LAB (Independent 1-Oil / 2-Oil Pricing)
         ===================================================================== */}
      {subMode === 'perfumery' && (() => {
        const defaultTotalOilGrams =
          bottleSizeMl === 12 || bottleSizeMl === 6 || bottleSizeMl === 3
            ? bottleSizeMl
            : Math.round((bottleSizeMl * concentrationPct) / 100);

        const defaultPrimaryGrams = isMixTwoOils
          ? Math.round((defaultTotalOilGrams * primaryOilRatioPct) / 100)
          : defaultTotalOilGrams;
        const defaultSecondaryGrams = isMixTwoOils
          ? Math.max(1, defaultTotalOilGrams - defaultPrimaryGrams)
          : 0;

        const primaryGrams =
          manualPrimaryGrams !== null ? manualPrimaryGrams : defaultPrimaryGrams;
        const secondaryGrams = isMixTwoOils
          ? manualSecondaryGrams !== null
            ? manualSecondaryGrams
            : defaultSecondaryGrams
          : 0;
        const computedOilGrams = primaryGrams + secondaryGrams;

        const alcoholMl =
          bottleSizeMl <= 12 ? 0 : Math.max(0, bottleSizeMl - computedOilGrams);
        const fixativeDrops =
          bottleSizeMl <= 12 ? 0 : bottleSizeMl >= 100 ? 8 : bottleSizeMl >= 50 ? 5 : 3;

        const primaryRate = parseFloat(oilGramPrice) || 12;
        const secondaryRate = parseFloat(secondaryOilGramPrice) || 15;

        const primaryOilCost = Math.round(primaryGrams * primaryRate);
        const secondaryOilCost = isMixTwoOils
          ? Math.round(secondaryGrams * secondaryRate)
          : 0;

        const effectiveBottleCost =
          bottlePackagingTier === 'refill_customer' ? 0 : emptyBottlePrice;

        const totalBottlePrice =
          primaryOilCost + secondaryOilCost + effectiveBottleCost;

        const fullBlendTitle = isMixTwoOils
          ? `ميكس (${primaryOilName} ${primaryGrams}g + ${secondaryOilName} ${secondaryGrams}g)`
          : `${primaryOilName} (${primaryGrams}g)`;

        const filteredOilsForSelect =
          scentFamilyFilter === 'all'
            ? oilDrums
            : oilDrums.filter(
                (o) =>
                  o.family === scentFamilyFilter || o.season === scentFamilyFilter
              );

        const filteredFormulas = savedFormulas.filter((f) => {
          const q = formulaSearch.trim().toLowerCase();
          if (!q) return canViewCustomerDatabase;
          if (!canViewCustomerDatabase && q.length < 4) return false;
          return (
            f.customerName.toLowerCase().includes(q) ||
            f.customerPhone.includes(q) ||
            f.primaryOilName.toLowerCase().includes(q) ||
            f.formulaCode.toLowerCase().includes(q)
          );
        });

        const applyPackagingPreset = (
          tier: 'refill_customer' | 'standard_spray' | 'crystal_gold' | 'vip_gift_box',
          sizeMl: number
        ) => {
          setBottlePackagingTier(tier);
          if (tier === 'refill_customer') {
            setEmptyBottlePrice(0);
          } else if (tier === 'standard_spray') {
            setEmptyBottlePrice(sizeMl >= 100 ? 45 : sizeMl >= 50 ? 30 : 20);
          } else if (tier === 'crystal_gold') {
            setEmptyBottlePrice(sizeMl >= 100 ? 85 : sizeMl >= 50 ? 60 : 40);
          } else if (tier === 'vip_gift_box') {
            setEmptyBottlePrice(sizeMl >= 100 ? 140 : sizeMl >= 50 ? 95 : 70);
          }
        };

        return (
          <div className="md3-card p-4 sm:p-5 space-y-4">
            {/* Top Bar: Clean Mode Switcher (Single Perfume vs 2-Perfume Mix) + Quick Modals */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[var(--md-sys-color-outline-variant)]">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="h-9 w-9 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                  <FlaskConical className="h-4 w-4" />
                </div>
                <span className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                  تركيب زجاجة عطر فورية
                </span>

                {/* Single vs 2-Perfume Mix Toggle */}
                <div className="md3-segmented">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMixTwoOils(false);
                      setManualPrimaryGrams(null);
                      setManualSecondaryGrams(null);
                    }}
                    data-active={!isMixTwoOils ? 'true' : 'false'}
                    className="whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    عطر منفرد (صنف واحد)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMixTwoOils(true);
                      setManualPrimaryGrams(null);
                      setManualSecondaryGrams(null);
                      const foundSec = oilDrums.find((d) => d.oilName === secondaryOilName);
                      if (foundSec) {
                        setSecondaryOilGramPrice(String(foundSec.gramSellPrice));
                      }
                    }}
                    data-active={isMixTwoOils ? 'true' : 'false'}
                    className="whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    ميكس عطرين (حساب كل صنف بسعره)
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsCustomerArchiveModalOpen(true)}
                  className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Users className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span className="font-mono tabular-nums">
                    {canViewCustomerDatabase
                      ? `تركيبات العملاء (${savedFormulas.length})`
                      : 'استرجاع تركيبة عميل'}
                  </span>
                </button>

                {/* Raw Oil Drums Inventory & Cost Pricing is STRICTLY for Admin/Management */}
                {!isCashier && (
                  <button
                    type="button"
                    onClick={() => setIsOilDrumModalOpen(true)}
                    className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <FlaskConical className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                    <span className="font-mono tabular-nums">
                      جرد وتسعير الزيوت الخام ({oilDrums.length})
                    </span>
                  </button>
                )}
              </div>
            </div>

            {deductionToast && (
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-3.5 py-2.5 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-2">
                <span>{deductionToast}</span>
                <button
                  type="button"
                  aria-label="إغلاق"
                  onClick={() => setDeductionToast(null)}
                  className="p-1.5 rounded-full text-emerald-700 dark:text-emerald-300 hover:text-emerald-950 dark:hover:text-emerald-100 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Row 1: Bottle Size + Concentration + Bottle Type */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                  حجم الزجاجة / التولة:
                </label>
                <select
                  value={bottleSizeMl}
                  onChange={(e) => {
                    const sz = parseInt(e.target.value, 10);
                    setBottleSizeMl(sz);
                    setManualPrimaryGrams(null);
                    setManualSecondaryGrams(null);
                    applyPackagingPreset(bottlePackagingTier, sz);
                  }}
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                >
                  <option value={30}>زجاجة 30 مل</option>
                  <option value={50}>زجاجة 50 مل</option>
                  <option value={100}>زجاجة 100 مل</option>
                  <option value={12}>تولة 12 جرام (زيت صافي)</option>
                  <option value={6}>نصف تولة 6 جرام</option>
                  <option value={3}>ربع تولة 3 جرام</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                  درجة التركيز:
                </label>
                <select
                  value={concentrationPct}
                  onChange={(e) => {
                    setConcentrationPct(parseInt(e.target.value, 10));
                    setManualPrimaryGrams(null);
                    setManualSecondaryGrams(null);
                  }}
                  disabled={bottleSizeMl <= 12}
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] disabled:opacity-60 focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                >
                  <option value={20}>تركيز 20% خفيف</option>
                  <option value={30}>تركيز 30% قياسي</option>
                  <option value={35}>تركيز 35% إكسترا ثابت</option>
                  <option value={45}>تركيز 45% ملكي ثقيل</option>
                </select>
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                  نوع الزجاجة:
                </label>
                <div className="md3-segmented w-full h-10">
                  {[
                    { id: 'refill_customer' as const, label: 'إعادة ملء' },
                    { id: 'standard_spray' as const, label: 'عادية' },
                    { id: 'crystal_gold' as const, label: 'كريستال' },
                    { id: 'vip_gift_box' as const, label: 'هدايا VIP' },
                  ].map((pkg) => (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => applyPackagingPreset(pkg.id, bottleSizeMl)}
                      data-active={bottlePackagingTier === pkg.id ? 'true' : 'false'}
                      className="flex-1 text-[11px] text-center whitespace-nowrap cursor-pointer"
                    >
                      {pkg.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                  سعر الزجاجة (ج.م):
                </label>
                <input
                  type="number"
                  min="0"
                  disabled={bottlePackagingTier === 'refill_customer' || isCashier}
                  value={effectiveBottleCost}
                  onChange={(e) => setEmptyBottlePrice(parseFloat(e.target.value) || 0)}
                  title={isCashier ? 'السعر محدد من الإدارة' : 'تعديل سعر الزجاجة'}
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] disabled:opacity-75 focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
              </div>
            </div>

            {/* Row 2: Perfume Oil Selection & Independent Gram Pricing */}
            {!isMixTwoOils ? (
              /* SINGLE PERFUME MODE */
              <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-6">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                      اختر الزيت العطري:
                    </label>
                    <div className="flex items-center gap-1">
                      {['all', 'رجالي', 'حريمي', 'شرقي وعود'].map((fam) => (
                        <button
                          key={fam}
                          type="button"
                          onClick={() => setScentFamilyFilter(fam)}
                          className={`h-6 px-2.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            scentFamilyFilter === fam
                              ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                              : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                          }`}
                        >
                          {fam === 'all' ? 'الكل' : fam}
                        </button>
                      ))}
                    </div>
                  </div>
                  <select
                    value={primaryOilName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPrimaryOilName(val);
                      const found = oilDrums.find((d) => d.oilName === val);
                      if (found) setOilGramPrice(String(found.gramSellPrice));
                    }}
                    className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  >
                    {filteredOilsForSelect.map((o) => (
                      <option key={o.id} value={o.oilName}>
                        {o.oilName} — ({o.gramSellPrice} ج/جرام
                        {!isCashier ? ` · متبقي ${o.remainingGrams}g` : ''})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                    وزن الزيت (جرام):
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={primaryGrams}
                    onChange={(e) =>
                      setManualPrimaryGrams(Math.max(1, parseInt(e.target.value, 10) || 1))
                    }
                    className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                    سعر الجرام (ج.م):
                  </label>
                  <input
                    type="number"
                    min="1"
                    disabled={isCashier}
                    value={oilGramPrice}
                    onChange={(e) => setOilGramPrice(e.target.value)}
                    title={isCashier ? 'سعر الجرام محدد من الإدارة' : 'تعديل سعر الجرام'}
                    className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] disabled:bg-[var(--md-sys-color-surface-container)] disabled:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 flex flex-col items-center justify-center">
                    <div className="text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)]">حساب الزيت</div>
                    <div className="font-mono tabular-nums text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                      {primaryOilCost} ج.م
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* TWO-PERFUME MIX MODE (Independent Grams & Price per Gram for Oil 1 and Oil 2!) */
              <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3.5 space-y-3">
                {/* Quick Ratio Split Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--md-sys-color-outline-variant)]">
                  <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] font-mono tabular-nums">
                    تقسيم جرامات الميكس (إجمالي {computedOilGrams} جرام زيت)
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[
                      { pct: 50, label: '50% / 50% بالتساوي' },
                      { pct: 60, label: '60% أول / 40% ثاني' },
                      { pct: 70, label: '70% أول / 30% ثاني' },
                      { pct: 80, label: '80% أول / 20% ثاني' },
                    ].map((r) => (
                      <button
                        key={r.pct}
                        type="button"
                        onClick={() => {
                          setPrimaryOilRatioPct(r.pct);
                          setManualPrimaryGrams(null);
                          setManualSecondaryGrams(null);
                        }}
                        className={`h-8 px-3 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          primaryOilRatioPct === r.pct &&
                          manualPrimaryGrams === null &&
                          manualSecondaryGrams === null
                            ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                            : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Two Side-by-Side Perfume Panels */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Panel 1: First Perfume */}
                  <div className="md3-card p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                        01. العطر الأول (الأساسي)
                      </span>
                      <span className="font-mono tabular-nums text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        {primaryGrams}g × {primaryRate} ج = {primaryOilCost} ج.م
                      </span>
                    </div>

                    <select
                      value={primaryOilName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPrimaryOilName(val);
                        const found = oilDrums.find((d) => d.oilName === val);
                        if (found) setOilGramPrice(String(found.gramSellPrice));
                      }}
                      className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    >
                      {oilDrums.map((o) => (
                        <option key={o.id} value={o.oilName}>
                          {o.oilName} ({o.gramSellPrice} ج/جرام)
                        </option>
                      ))}
                    </select>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                          جرامات العطر الأول:
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={primaryGrams}
                          onChange={(e) =>
                            setManualPrimaryGrams(
                              Math.max(1, parseInt(e.target.value, 10) || 1)
                            )
                          }
                          className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                          سعر جرام العطر الأول (ج.م):
                        </label>
                        <input
                          type="number"
                          min="1"
                          disabled={isCashier}
                          value={oilGramPrice}
                          onChange={(e) => setOilGramPrice(e.target.value)}
                          title={isCashier ? 'سعر الجرام محدد من الإدارة' : 'تعديل سعر الجرام'}
                          className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] disabled:bg-[var(--md-sys-color-surface-container)] disabled:text-[var(--md-sys-color-on-surface-variant)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Panel 2: Second Perfume */}
                  <div className="md3-card p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                        02. العطر الثاني (المضاف للميكس)
                      </span>
                      <span className="font-mono tabular-nums text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        {secondaryGrams}g × {secondaryRate} ج = {secondaryOilCost} ج.م
                      </span>
                    </div>

                    <select
                      value={secondaryOilName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSecondaryOilName(val);
                        const found = oilDrums.find((d) => d.oilName === val);
                        if (found) setSecondaryOilGramPrice(String(found.gramSellPrice));
                      }}
                      className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    >
                      {oilDrums.map((o) => (
                        <option key={o.id} value={o.oilName}>
                          {o.oilName} ({o.gramSellPrice} ج/جرام)
                        </option>
                      ))}
                    </select>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                          جرامات العطر الثاني:
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={secondaryGrams}
                          onChange={(e) =>
                            setManualSecondaryGrams(
                              Math.max(1, parseInt(e.target.value, 10) || 1)
                            )
                          }
                          className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                          سعر جرام العطر الثاني (ج.م):
                        </label>
                        <input
                          type="number"
                          min="1"
                          disabled={isCashier}
                          value={secondaryOilGramPrice}
                          onChange={(e) => setSecondaryOilGramPrice(e.target.value)}
                          title={isCashier ? 'سعر الجرام محدد من الإدارة' : 'تعديل سعر الجرام'}
                          className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] disabled:bg-[var(--md-sys-color-surface-container)] disabled:text-[var(--md-sys-color-on-surface-variant)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Row 3: Optional Customer Name/Phone + Summary + Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
              {/* Recipe & Price Summary */}
              <div className="flex items-center gap-3 flex-wrap text-xs">
                <div className="h-10 px-4 rounded-2xl bg-[#0F172A] dark:bg-[#0D131D] text-white font-bold flex items-center gap-2.5">
                  <span>إجمالي الزجاجة</span>
                  <span className="font-mono tabular-nums text-sm font-extrabold text-emerald-400">
                    {totalBottlePrice} ج.م
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                  {isMixTwoOils ? (
                    <span>
                      عطر 1 ({primaryOilCost}ج) + عطر 2 ({secondaryOilCost}ج) + زجاجة ({effectiveBottleCost}ج)
                    </span>
                  ) : (
                    <span>
                      زيت {primaryGrams}g ({primaryOilCost}ج) + زجاجة ({effectiveBottleCost}ج)
                    </span>
                  )}
                  {bottleSizeMl > 12 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        كحول {alcoholMl}ml · مثبت {fixativeDrops} نقط
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Optional Customer Save Inputs + Add to Cart */}
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="text"
                  value={perfumeCustName}
                  onChange={(e) => setPerfumeCustName(e.target.value)}
                  placeholder="اسم العميل (اختياري)"
                  className="w-36 h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <input
                  type="tel"
                  dir="ltr"
                  value={perfumeCustPhone}
                  onChange={(e) => setPerfumeCustPhone(e.target.value)}
                  placeholder="موبايل العميل"
                  className="w-32 h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-center font-mono tabular-nums text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />

                <button
                  type="button"
                  onClick={() =>
                    handlePrintPerfumeSticker({
                      formulaCode: `PRF-${Math.floor(100 + Math.random() * 899)}`,
                      primaryOilName,
                      secondaryOilName: isMixTwoOils ? secondaryOilName : undefined,
                      bottleSizeMl,
                      concentrationPct,
                      oilGrams: computedOilGrams,
                      customerName: perfumeCustName || undefined,
                    })
                  }
                  className="h-10 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border border-[var(--md-sys-color-outline-variant)] transition-colors"
                  title="طباعة استيكر الزجاجة"
                >
                  <Printer className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>استيكر</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const code = `PRF-${Math.floor(100 + Math.random() * 899)}`;
                    const macText =
                      macerationHours > 0
                        ? `تعتيق ${macerationHours} ساعة`
                        : 'جاهز فوراً';

                    // Automatically deduct oil grams from both raw aluminum drums!
                    const nextDrums = oilDrums.map((drum) => {
                      let deduct = 0;
                      if (drum.oilName === primaryOilName) deduct += primaryGrams;
                      if (isMixTwoOils && drum.oilName === secondaryOilName) {
                        deduct += secondaryGrams;
                      }
                      if (deduct > 0) {
                        return {
                          ...drum,
                          remainingGrams: Math.max(0, drum.remainingGrams - deduct),
                        };
                      }
                      return drum;
                    });
                    saveOilDrums(nextDrums);
                    setDeductionToast(
                      isMixTwoOils
                        ? `تم خصم (${primaryGrams}g من الصنف الأول + ${secondaryGrams}g من الصنف الثاني) وإضافة الزجاجة للفاتورة.`
                        : `تم خصم (${primaryGrams}g زيت خام) وإضافة الزجاجة للفاتورة.`
                    );

                    if (perfumeCustName.trim() || perfumeCustPhone.trim()) {
                      const newRec: CustomPerfumeFormula = {
                        id: `prf-${Date.now()}`,
                        formulaCode: code,
                        customerName: perfumeCustName.trim() || 'عميل مميز',
                        customerPhone: perfumeCustPhone.trim() || '—',
                        primaryOilName,
                        secondaryOilName: isMixTwoOils ? secondaryOilName : undefined,
                        oilRatioPct: isMixTwoOils ? primaryOilRatioPct : 100,
                        bottleSizeMl,
                        isRefillOnly: bottlePackagingTier === 'refill_customer',
                        concentrationPct,
                        oilGrams: computedOilGrams,
                        primaryOilGrams: primaryGrams,
                        secondaryOilGrams: secondaryGrams,
                        alcoholMl,
                        fixativeDrops,
                        macerationNote: macText,
                        pricePaid: totalBottlePrice,
                        createdAt: getRelativeDateIso(0),
                      };
                      savePerfumeFormulas([newRec, ...savedFormulas]);
                    }

                    const breakdownNote = isMixTwoOils
                      ? `${primaryOilName} (${primaryGrams}g×${primaryRate}ج) + ${secondaryOilName} (${secondaryGrams}g×${secondaryRate}ج) + زجاجة ${effectiveBottleCost}ج`
                      : `${primaryGrams}g زيت (${primaryRate}ج/g) + زجاجة ${effectiveBottleCost}ج`;

                    onAddQuickItemToCart({
                      nameAr: `${
                        bottlePackagingTier === 'refill_customer'
                          ? 'إعادة ملء'
                          : 'تركيب'
                      } ${fullBlendTitle} (${bottleSizeMl} مل)`,
                      price: totalBottlePrice,
                      unit: `${computedOilGrams} جرام زيت · تركيز ${concentrationPct}%`,
                      notes: `كود: ${code} | ${breakdownNote}`,
                      customerName: perfumeCustName.trim() || undefined,
                      customerPhone: perfumeCustPhone.trim() || undefined,
                    });
                  }}
                  className="h-10 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all"
                >
                  <Plus className="h-4 w-4" />
                  <span>إضافة للفاتورة</span>
                </button>
              </div>
            </div>

            {/* MODAL: Customer Scent Archive (Opened on demand so POS stays clean!) */}
            <ModalShell
              isOpen={isCustomerArchiveModalOpen}
              onClose={() => setIsCustomerArchiveModalOpen(false)}
              title={
                canViewCustomerDatabase
                  ? `سجل تركيبات العملاء المحفوظة (${savedFormulas.length})`
                  : 'البحث واسترجاع تركيبة عميل'
              }
              subtitle="استرجاع تركيبات العطور المحفوظة وإرسال تذكيرات إعادة الملء واتساب أو طباعة الاستيكر"
              icon={<Users className="h-4 w-4" />}
              maxWidthClass="max-w-2xl"
            >
              <div className="space-y-3.5">
                <div className="relative">
                  <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                  <input
                    type="text"
                    value={formulaSearch}
                    onChange={(e) => setFormulaSearch(e.target.value)}
                    placeholder="ابحث برقم موبايل العميل أو كود التركيبة..."
                    className="w-full h-10 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] pr-10 pl-4 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>

                {!canViewCustomerDatabase && formulaSearch.trim().length < 4 ? (
                  <EmptyStateView
                    icon={<Search className="h-5 w-5" />}
                    title="أدخل رقم الموبايل أو كود التركيبة"
                    description="أدخل 4 أرقام على الأقل من موبايل العميل أو كود التركيبة لاسترجاع بيانات العطر المحفوظة."
                  />
                ) : filteredFormulas.length === 0 ? (
                  <EmptyStateView
                    icon={<FlaskConical className="h-5 w-5" />}
                    title="لا توجد تركيبات مطابقة للبحث"
                    description="تأكد من كود التركيبة أو رقم الموبايل، أو احفظ تركيبة جديدة مع بيانات العميل عند الإضافة للفاتورة."
                  />
                ) : (
                  <div className="divide-y divide-[var(--md-sys-color-outline-variant)] border border-[var(--md-sys-color-outline-variant)] rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] overflow-hidden">
                    {filteredFormulas.map((f) => (
                      <div
                        key={f.id}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--md-sys-color-surface-container-low)] transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)] truncate">
                              {f.customerName}
                            </span>
                            <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">·</span>
                            <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]" dir="ltr">
                              {f.customerPhone}
                            </span>
                            <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">·</span>
                            <span className="font-mono tabular-nums text-[11px] font-bold text-[var(--md-sys-color-on-surface)]">
                              {f.formulaCode}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                            {f.primaryOilName}
                            {f.secondaryOilName ? ` + ${f.secondaryOilName}` : ''}
                          </div>
                          <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mt-0.5 font-mono tabular-nums">
                            زجاجة {f.bottleSizeMl} مل · تركيز {f.concentrationPct}% ({f.oilGrams}g زيت) ·{' '}
                            <span className="text-[var(--md-sys-color-on-surface)] font-extrabold">{f.pricePaid} ج.م</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            aria-label="إرسال رسالة واتساب للعميل"
                            onClick={() => {
                              const clean = f.customerPhone.replace(/\D/g, '');
                              const intl = clean.startsWith('2') ? clean : `2${clean}`;
                              const msg = [
                                `أهلاً بك يا *${f.customerName}* في *${storeName || 'دار العطور الملكية'}* 🌸✨`,
                                `تركيبتك الخاصة المفضلة لدينا جاهزة للتحضير:`,
                                `🔹 *العطر:* ${f.primaryOilName}${f.secondaryOilName ? ` + ${f.secondaryOilName}` : ''}`,
                                `🔹 *كود التركيبة:* ${f.formulaCode} (${f.bottleSizeMl} مل - تركيز ${f.concentrationPct}%)`,
                                `🎁 أحضر زجاجتك الفارغة معك واحصل على *إعادة الملء (Refill)* بدون دفع ثمن الزجاجة!`,
                              ].join('\n');
                              window.open(
                                `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`,
                                '_blank'
                              );
                            }}
                            className="h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-[var(--md-sys-color-outline-variant)] text-emerald-700 dark:text-emerald-400 flex items-center justify-center cursor-pointer transition-colors"
                            title="إرسال رسالة واتساب للعميل"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            aria-label="طباعة استيكر الزجاجة"
                            onClick={() => handlePrintPerfumeSticker(f)}
                            className="h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center cursor-pointer transition-colors"
                            title="طباعة استيكر الزجاجة"
                          >
                            <Printer className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onAddQuickItemToCart({
                                nameAr: `إعادة تركيب (${f.formulaCode}) — ${f.primaryOilName} (${f.bottleSizeMl} مل)`,
                                price: f.pricePaid,
                                unit: `${f.oilGrams} جرام زيت · تركيز ${f.concentrationPct}%`,
                                notes: `تركيبة العميل المحفوظة ${f.formulaCode} (${f.oilGrams}g زيت خام)`,
                                customerName: f.customerName,
                                customerPhone: f.customerPhone,
                              });
                              setIsCustomerArchiveModalOpen(false);
                            }}
                            className="h-9 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all"
                          >
                            إضافة للفاتورة
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </ModalShell>

            {/* MODAL: Raw Oil Aluminum Drums Gram Inventory Tracker */}
            <ModalShell
              isOpen={isOilDrumModalOpen}
              onClose={() => setIsOilDrumModalOpen(false)}
              title="جرد عبوات الزيوت العطرية الخام الألومنيوم بالجرام"
              subtitle="متابعة الوزن المتبقي بالجرام في كل عبوة وسعر التكلفة والبيع للجرام"
              icon={<FlaskConical className="h-4 w-4" />}
              maxWidthClass="max-w-3xl"
            >
              <div className="space-y-2.5">
                {oilDrums.map((drum) => {
                  const pctLeft = Math.round(
                    (drum.remainingGrams / drum.drumCapacityGrams) * 100
                  );
                  const isLow = drum.remainingGrams <= 100;
                  return (
                    <div
                      key={drum.id}
                      className={`md3-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isLow ? 'border-rose-200 dark:border-rose-800/60 bg-rose-50/40 dark:bg-rose-950/30' : ''
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                            {drum.oilName}
                          </span>
                          <StatusIndicator
                            tone={isLow ? 'danger' : 'success'}
                            label={isLow ? 'رصيد منخفض' : 'متاح'}
                          />
                          <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">·</span>
                          <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                            {drum.house}
                          </span>
                          <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">·</span>
                          <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                            {drum.family} · {drum.season}
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                          النوتة العطرية: {drum.topNotes} · تكلفة الجرام:{' '}
                          <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                            {drum.gramCostPrice} ج
                          </strong>{' '}
                          · بيع الجرام:{' '}
                          <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {drum.gramSellPrice} ج
                          </strong>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-left">
                          <div className="font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                            متبقي: {drum.remainingGrams}g / {drum.drumCapacityGrams}g ({pctLeft}%)
                          </div>
                          <div className="w-36 h-1.5 bg-[var(--md-sys-color-surface-container-high)] rounded-full overflow-hidden mt-1.5">
                            <div
                              className={`h-full ${
                                isLow ? 'bg-rose-600 dark:bg-rose-400' : 'bg-[var(--md-sys-color-primary)]'
                              }`}
                              style={{ width: `${Math.min(100, pctLeft)}%` }}
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const next = oilDrums.map((d) =>
                              d.id === drum.id
                                ? {
                                    ...d,
                                    remainingGrams: d.remainingGrams + 250,
                                    drumCapacityGrams: Math.max(
                                      d.drumCapacityGrams,
                                      d.remainingGrams + 250
                                    ),
                                  }
                                : d
                            );
                            saveOilDrums(next);
                          }}
                          className="h-9 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all"
                          title="تزويد رصيد العبوة بـ 250 جرام خام جديد"
                        >
                          تزويد 250g
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ModalShell>
          </div>
        );
      })()}

      {/* =====================================================================
          MODAL 1: WHATSAPP EXPIRY RADAR MODAL (1-Click WhatsApp Queue)
         ===================================================================== */}
      <ModalShell
        isOpen={isRadarModalOpen}
        onClose={() => setIsRadarModalOpen(false)}
        title="رادار انتهاء اشتراكات الجيم وإرسال تذكيرات الواتساب"
        subtitle="اضغط «إرسال تذكير واتساب» أمام كل مشترك لتنبيهه قبل انتهاء باقته أو تجديدها فوراً"
        icon={<BellRing className="h-4 w-4" />}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-5">
          {/* Expiring soon */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-amber-800 dark:text-amber-200 flex items-center gap-1.5 font-mono tabular-nums">
                <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <span>
                  مشتركون تنتهي باقتهم خلال {alertDaysThreshold} أيام ({expiringSoonMembers.length})
                </span>
              </div>
              <StatusIndicator tone="warning" label="متابعة قريبة" />
            </div>

            {expiringSoonMembers.length === 0 ? (
              <EmptyStateView
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="لا توجد اشتراكات قاربت على الانتهاء"
                description="جميع اشتراكات المشتركين النشطين ما زالت سارية بعد فترة التنبيه المحددة."
              />
            ) : (
              <div className="divide-y divide-[var(--md-sys-color-outline-variant)] border border-[var(--md-sys-color-outline-variant)] rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] overflow-hidden">
                {expiringSoonMembers.map(({ member, days }) => (
                  <div
                    key={member.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50/40 dark:bg-amber-950/25"
                  >
                    <div>
                      <div className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                        {member.name}{' '}
                        <span className="font-mono tabular-nums text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                          ({member.phone})
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-amber-800 dark:text-amber-300 mt-0.5 font-mono tabular-nums">
                        باقي {days} أيام · ينتهي في {member.endDate} · {member.planName}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSendWhatsappReminder(member, days)}
                        className="h-9 px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>
                          {member.lastWhatsappReminderSentIso
                            ? 'أُرسل (إعادة إرسال)'
                            : 'إرسال تذكير واتساب'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRenewMemberNow(member, 30, 600)}
                        className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all"
                      >
                        تجديد الآن
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Already Expired */}
          <div className="space-y-2.5 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-rose-800 dark:text-rose-200 flex items-center gap-1.5 font-mono tabular-nums">
                <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                <span>مشتركون انتهت باقتهم ({expiredMembers.length})</span>
              </div>
              <StatusIndicator tone="danger" label="منتهي الصلاحية" />
            </div>

            {expiredMembers.length === 0 ? (
              <EmptyStateView
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="لا توجد اشتراكات منتهية حالياً"
                description="لا يوجد أي مشترك متجاوز لتاريخ انتهاء الاشتراك."
              />
            ) : (
              <div className="divide-y divide-[var(--md-sys-color-outline-variant)] border border-[var(--md-sys-color-outline-variant)] rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] overflow-hidden">
                {expiredMembers.map(({ member, days }) => (
                  <div
                    key={member.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-rose-50/40 dark:bg-rose-950/25"
                  >
                    <div>
                      <div className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                        {member.name}{' '}
                        <span className="font-mono tabular-nums text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                          ({member.phone})
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-rose-700 dark:text-rose-300 mt-0.5 font-mono tabular-nums">
                        انتهى منذ {Math.abs(days)} يوم (بتاريخ {member.endDate})
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSendWhatsappReminder(member, days)}
                        className="h-9 px-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>رسالة عرض تجديد واتساب</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRenewMemberNow(member, 30, 600)}
                        className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all"
                      >
                        تجديد الآن
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </ModalShell>

      {/* =====================================================================
          MODAL 2: NEW GYM MEMBER REGISTRATION MODAL
         ===================================================================== */}
      <ModalShell
        isOpen={isNewMemberModalOpen}
        onClose={() => setIsNewMemberModalOpen(false)}
        title="تسجيل مشترك جيم جديد وإصدار كارت العضوية"
        subtitle="إصدار كود عضوية وباركود QR فوري قابل للمسح على بوابة الدخول"
        icon={<Dumbbell className="h-4 w-4" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateNewMember} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
              اسم المشترك (الكابتن):
            </label>
            <input
              type="text"
              required
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              placeholder="مثال: كابتن زياد محمود"
              className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
              رقم الموبايل (لإرسال تنبيهات الواتساب وكارت العضوية):
            </label>
            <input
              type="tel"
              required
              dir="ltr"
              value={newMemberPhone}
              onChange={(e) => setNewMemberPhone(e.target.value)}
              placeholder="010xxxxxxxx"
              className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3.5 space-y-2">
            <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
              <QrCode className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
              <span>
                ربط المشترك بالبوابة (مرر كارت الـ RFID أو اكتب رقم البصمة):
              </span>
            </label>
            <input
              type="text"
              dir="ltr"
              value={newMemberCardOrBioId}
              onChange={(e) => setNewMemberCardOrBioId(e.target.value)}
              placeholder="اختياري: مرر الكارت (مثال: 000849215) أو اتركه لـ QR تلقائي"
              className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
            <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
              سيُصدر النظام تلقائياً كود عضوية وباركود QR قابل للمسح الضوئي على البوابة فور الحفظ.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                مدة الاشتراك:
              </label>
              <select
                value={newMemberPlanDays}
                onChange={(e) => {
                  const d = parseInt(e.target.value, 10);
                  setNewMemberPlanDays(d);
                  if (d === 30) setNewMemberPrice('600');
                  if (d === 90) setNewMemberPrice('1500');
                  if (d === 180) setNewMemberPrice('2600');
                  if (d === 365) setNewMemberPrice('4500');
                }}
                className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                <option value={30}>شهر واحد (30 يوم)</option>
                <option value={90}>3 شهور (90 يوم)</option>
                <option value={180}>6 شهور (180 يوم)</option>
                <option value={365}>سنة كاملة (365 يوم)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                <span>قيمة الاشتراك (ج.م):</span>
              </label>
              <input
                type="number"
                readOnly={!isAdmin}
                value={newMemberPrice}
                onChange={(e) => {
                  if (!isAdmin) return;
                  setNewMemberPrice(e.target.value);
                }}
                className={`w-full h-11 rounded-2xl border px-3 text-center font-mono tabular-nums text-xs font-extrabold ${
                  isAdmin
                    ? 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]'
                    : 'bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] cursor-not-allowed'
                }`}
              />
            </div>
          </div>

          {isAdmin && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                    حصص التمرين الخاص (PT):
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newMemberPt}
                    onChange={(e) => setNewMemberPt(e.target.value)}
                    className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                    قياسات InBody المجانية:
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newMemberInbody}
                    onChange={(e) => setNewMemberInbody(e.target.value)}
                    className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                  إرسال تنبيه واتساب قبل انتهاء الاشتراك بـ:
                </label>
                <select
                  value={newMemberReminderDays}
                  onChange={(e) => setNewMemberReminderDays(parseInt(e.target.value, 10) || 3)}
                  className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                >
                  <option value={1}>قبل الانتهاء بيوم واحد (24 ساعة)</option>
                  <option value={2}>قبل الانتهاء بيومين</option>
                  <option value={3}>قبل الانتهاء بـ 3 أيام (الافتراضي)</option>
                  <option value={5}>قبل الانتهاء بـ 5 أيام</option>
                  <option value={7}>قبل الانتهاء بـ 7 أيام (أسبوع)</option>
                </select>
              </div>
            </>
          )}

          <button
            type="submit"
            className="w-full h-11 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>تسجيل المشترك وإضافة الاشتراك للفاتورة</span>
          </button>
        </form>
      </ModalShell>

      {/* =====================================================================
          MODAL 3: DIGITAL QR MEMBER PASS CARD & GATE RFID/BIOMETRIC PAIRING
         ===================================================================== */}
      <ModalShell
        isOpen={Boolean(selectedPassMember)}
        onClose={() => setSelectedPassMember(null)}
        title="كارت العضوية الرقمي (QR) وربط بوابة الدخول"
        subtitle={selectedPassMember ? `${selectedPassMember.name} · ${selectedPassMember.planName}` : undefined}
        icon={<QrCode className="h-4 w-4" />}
        maxWidthClass="max-w-md"
      >
        {selectedPassMember && (
          <div className="space-y-4 text-center">
            <div className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
              {storeName || 'نادي وجيم حِسبة الرياضي'}
            </div>
            <div className="text-base font-extrabold text-[var(--md-sys-color-on-surface)]">{selectedPassMember.name}</div>

            {/* REAL SCANNABLE 2D OFFLINE QR CODE FOR GATE SCANNER */}
            <div className="flex flex-col items-center justify-center py-1">
              <div className="p-3 rounded-2xl bg-white border border-[var(--md-sys-color-outline-variant)] inline-block shadow-xs">
                <DeterministicQrSvg value={selectedPassMember.memberCode} size={136} color="#0F172A" />
              </div>
              <div
                className="mt-2.5 inline-block px-4 py-1.5 rounded-full bg-[#0F172A] dark:bg-[#0D131D] text-white font-mono tabular-nums text-sm font-extrabold tracking-widest"
                dir="ltr"
              >
                {selectedPassMember.memberCode}
              </div>
              <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-1.5">
                يمرر المشترك هذا الـ QR من موبايله أمام قارئ البوابة للدخول الفوري
              </span>
            </div>

            <div className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
              {selectedPassMember.planName}
            </div>

            {/* Bind Physical RFID Card or Gate Biometric ID to this Member (Admin Only) */}
            {!isCashier && (
              <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3.5 text-right space-y-2">
                <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface)]">
                  ربط كارت بلاستيك (RFID) أو رقم بصمة البوابة بهذا المشترك (للإدارة):
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={cardBindInput}
                    onChange={(e) => setCardBindInput(e.target.value)}
                    placeholder="مرر الكارت على القارئ أو اكتب رقم البصمة..."
                    className="flex-1 h-10 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const cleanCode = cardBindInput.trim();
                      const next = members.map((m) =>
                        m.id === selectedPassMember.id
                          ? {
                              ...m,
                              rfidCardCode: cleanCode || undefined,
                              biometricDeviceId: cleanCode || undefined,
                            }
                          : m
                      );
                      saveMembers(next);
                      setSelectedPassMember({
                        ...selectedPassMember,
                        rfidCardCode: cleanCode || undefined,
                        biometricDeviceId: cleanCode || undefined,
                      });
                      setCardBindSavedMsg(
                        cleanCode
                          ? `تم ربط الكارت/البصمة (${cleanCode}) بالمشترك على البوابة`
                          : 'تم مسح الكارت الإضافي والاكتفاء بكود الـ QR'
                      );
                    }}
                    className="h-10 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    حفظ بالبوابة
                  </button>
                </div>
                {cardBindSavedMsg && (
                  <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                    {cardBindSavedMsg}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[var(--md-sys-color-outline-variant)] text-[11px] font-bold">
              <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3">
                <div className="text-[var(--md-sys-color-on-surface-variant)]">تاريخ أول اشتراك</div>
                <div className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)] mt-0.5 font-extrabold">
                  {selectedPassMember.firstJoinDate || selectedPassMember.startDate}
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3">
                <div className="text-[var(--md-sys-color-on-surface-variant)]">تاريخ انتهاء الباقة</div>
                <div className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5 font-extrabold">
                  {selectedPassMember.endDate}
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3">
                <div className="text-[var(--md-sys-color-on-surface-variant)]">مرات التجديد بالسنة</div>
                <div className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)] mt-0.5 font-extrabold">
                  {selectedPassMember.renewalsCountThisYear ?? 1} مرات تجديد
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3">
                <div className="text-[var(--md-sys-color-on-surface-variant)]">حضور الشهر / الكلي</div>
                <div className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5 font-extrabold">
                  {selectedPassMember.monthlyAttendanceCount ?? 12} يوم ({selectedPassMember.totalAttendanceDays ?? 45} كلي)
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const days = calculateMemberDaysRemaining(
                    selectedPassMember.endDate
                  );
                  handleSendWhatsappReminder(selectedPassMember, days);
                }}
                className="flex-1 h-10 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <MessageCircle className="h-4 w-4" />
                <span>إرسال الكارت والـ QR واتساب</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="h-10 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all"
                title="طباعة كارت العضوية والـ QR"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة</span>
              </button>

              <button
                type="button"
                aria-label="نسخ كود العضوية"
                onClick={() => {
                  navigator.clipboard.writeText(selectedPassMember.memberCode);
                  setCopiedPassId(true);
                  setTimeout(() => setCopiedPassId(false), 1800);
                }}
                className="h-10 w-10 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                {copiedPassId ? <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}
      </ModalShell>

      {/* =====================================================================
          MODAL 4: SELF CHECK-IN KIOSK SCREEN (For Tablet / Entrance Turnstile)
         ===================================================================== */}
      {isSelfKioskOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="بوابة الدخول الذاتي للاعبين"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0F172A] text-white p-4 sm:p-8"
          dir="rtl"
        >
          <div className="w-full max-w-2xl space-y-6">
            {/* Top Bar */}
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-emerald-600 flex items-center justify-center shrink-0">
                  <Dumbbell className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h2 className="text-base sm:text-xl font-extrabold text-white">
                    بوابة الدخول الذاتي للاعبين — {storeName || 'نادي وجيم حِسبة'}
                  </h2>
                  <p className="text-xs text-slate-300 font-medium">
                    مرر كارت العضوية (RFID) أو امسح الـ QR أو أدخل رقم الموبايل / كود العضوية
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsSelfKioskOpen(false)}
                className="h-10 px-4 rounded-full bg-[#162032] hover:bg-[#1E293B] border border-white/10 text-slate-200 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <X className="h-4 w-4" />
                <span>إغلاق الكشك</span>
              </button>
            </div>

            {/* Live Turnstile Gate Status Visual */}
            <div
              className={`md3-dark-card rounded-3xl p-6 text-center transition-colors ${
                gateRelayActivePulse ? 'border-emerald-500/70 bg-emerald-950/60' : ''
              }`}
            >
              <div className="mx-auto mb-3.5 h-16 w-16 rounded-2xl flex items-center justify-center bg-[#0F172A] border border-white/10">
                {gateRelayActivePulse ? (
                  <Unlock className="h-9 w-9 text-emerald-400" />
                ) : (
                  <Fingerprint className="h-9 w-9 text-slate-300" />
                )}
              </div>

              <div className="text-lg sm:text-2xl font-extrabold font-mono tabular-nums">
                {gateRelayActivePulse
                  ? `البوابة مفتوحة الآن — تفضل بالدخول (${gateConfig.pulseDurationSeconds} ثوانٍ)`
                  : 'بانتظار تمرير الكارت أو البصمة لفتح البوابة...'}
              </div>

              {/* Input Form for USB Reader / Keypad */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = kioskInputCode.trim().toLowerCase();
                  if (!q) return;
                  const found = members.find(
                    (m) =>
                      m.memberCode.toLowerCase() === q ||
                      m.phone === q ||
                      (m.biometricDeviceId && m.biometricDeviceId.toLowerCase() === q) ||
                      m.name.toLowerCase().includes(q)
                  );
                  if (found) {
                    handleCheckInMember(found, 'kiosk');
                  } else {
                    playGateTone('red');
                    setGateAlertBanner({
                      status: 'red',
                      member: members[0],
                      daysLeft: -1,
                      message: `الكود «${kioskInputCode}» غير مسجل في قاعدة بيانات المشتركين — راجع الاستقبال.`,
                    });
                  }
                  setKioskInputCode('');
                }}
                className="mt-5 flex flex-col sm:flex-row gap-2.5 max-w-lg mx-auto"
              >
                <input
                  type="text"
                  autoFocus
                  value={kioskInputCode}
                  onChange={(e) => setKioskInputCode(e.target.value)}
                  placeholder="امسح الكارت هنا (مثال: GYM-101 أو رقم الموبايل)..."
                  className="md3-dark-input flex-1 h-12 rounded-full px-5 text-center font-mono tabular-nums text-base font-extrabold text-white"
                />
                <button
                  type="submit"
                  className="h-12 px-6 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  تسجيل دخول
                </button>
              </form>

              {/* Quick Demo Buttons for Testing on Kiosk (Only shown if customer DB view is allowed) */}
              {canViewCustomerDatabase && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <span className="text-[11px] text-slate-400 font-semibold">
                    تجربة تمرير كارت سريع:
                  </span>
                  {members.slice(0, 3).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleCheckInMember(m, 'kiosk')}
                      className="h-9 px-3.5 rounded-full bg-[#0F172A] hover:bg-[#1E293B] border border-white/10 text-xs font-bold font-mono tabular-nums text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      {m.name} ({m.memberCode})
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Active Result Card on Kiosk */}
            {gateAlertBanner && (
              <div
                className={`rounded-2xl p-5 border flex items-center justify-between gap-4 ${
                  gateAlertBanner.status === 'green'
                    ? 'bg-emerald-950/90 border-emerald-500 text-emerald-100'
                    : gateAlertBanner.status === 'yellow'
                    ? 'bg-amber-950/90 border-amber-500 text-amber-100'
                    : 'bg-rose-950/90 border-rose-500 text-rose-100'
                }`}
              >
                <div className="space-y-1">
                  <div className="text-base sm:text-lg font-extrabold">
                    {gateAlertBanner.message}
                  </div>
                  <div className="text-xs font-semibold opacity-85 font-mono tabular-nums">
                    كود العضوية: {gateAlertBanner.member.memberCode} · رصيد PT:{' '}
                    {gateAlertBanner.member.remainingPtSessions} حصص · InBody:{' '}
                    {gateAlertBanner.member.remainingInbodyCount}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 5: GATE HARDWARE SETUP WIZARD & ADMIN SECURITY AUDIT LOG MODAL
         ===================================================================== */}
      <ModalShell
        isOpen={isGateAuditModalOpen}
        onClose={() => setIsGateAuditModalOpen(false)}
        title="طريقة ربط البوابة الإلكترونية وقارئ الكروت ورموز المرور"
        subtitle="توصيل كابل البوابة أو بوابة الشبكة + خطوات إضافة كارت المشترك أو رمز الدخول وسجل الرقابة"
        icon={<Fingerprint className="h-4 w-4" />}
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-5">
          {/* Step-by-Step Practical Guide for Gym Gate Setup */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="md3-card bg-[var(--md-sys-color-surface-container-low)] p-3.5 space-y-1.5">
              <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                01. توصيل قارئ الكروت والباركود
              </div>
              <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                وصّل قارئ الباركود أو قارئ كروت العضوية بمنفذ USB في الكمبيوتر (يعمل تلقائياً بدون تعريف).
              </p>
            </div>

            <div className="md3-card bg-[var(--md-sys-color-surface-container-low)] p-3.5 space-y-1.5">
              <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                02. توصيل وحدة فتح البوابة
              </div>
              <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                وصّل كابل وحدة التحكم في البوابة بالكمبيوتر ثم اضغط زر «توصيل كابل البوابة بالكمبيوتر» بالأسفل.
              </p>
            </div>

            <div className="md3-card bg-[var(--md-sys-color-surface-container-low)] p-3.5 space-y-1.5">
              <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                03. إضافة المشترك للبوابة
              </div>
              <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                اضغط زر «QR / كارت البوابة» أمام أي مشترك لطباعة كارت الدخول أو تمرير كارت بلاستيك لربطه باسمه.
              </p>
            </div>
          </div>

          {/* Hardware Connection Box */}
          <div className="md3-card bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                <Usb className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                <span>إعدادات توصيل بوابة الدخول وقفل الباب</span>
              </div>

              <button
                type="button"
                onClick={async () => {
                  const res = await connectUsbRelayGate();
                  setUsbRelayConnectedState(res.connected);
                  setRelayStatusMsg(res.message);
                }}
                className={`h-9 px-4 rounded-full text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  usbRelayConnectedState
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)]'
                }`}
              >
                <Usb className="h-3.5 w-3.5" />
                <span>
                  {usbRelayConnectedState
                    ? 'متصل بكابل البوابة'
                    : 'توصيل كابل البوابة بالكمبيوتر'}
                </span>
              </button>
            </div>

            {relayStatusMsg && (
              <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5 text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
                {relayStatusMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                  نوع توصيل البوابة:
                </label>
                <select
                  value={gateConfig.connectionMode}
                  onChange={(e) => {
                    const next: GateHardwareConfig = {
                      ...gateConfig,
                      connectionMode: e.target.value as GateHardwareConfig['connectionMode'],
                    };
                    setGateConfig(next);
                    saveGateHardwareConfig(next);
                  }}
                  className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                >
                  <option value="usb_serial_relay">كابل توصيل مباشر (USB)</option>
                  <option value="network_ip_webhook">بوابة شبكة محلية (IP)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                  عنوان IP للبوابة (في وضع الشبكة):
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={gateConfig.networkGateIp}
                  onChange={(e) => {
                    const next = { ...gateConfig, networkGateIp: e.target.value };
                    setGateConfig(next);
                    saveGateHardwareConfig(next);
                  }}
                  placeholder="192.168.1.205"
                  className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                  زمن فتح الذراع (بالثواني):
                </label>
                <select
                  value={gateConfig.pulseDurationSeconds}
                  onChange={(e) => {
                    const next = {
                      ...gateConfig,
                      pulseDurationSeconds: parseInt(e.target.value, 10) || 3,
                    };
                    setGateConfig(next);
                    saveGateHardwareConfig(next);
                  }}
                  className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                >
                  <option value={2}>ثانيتان (2 ث)</option>
                  <option value={3}>3 ثوانٍ (القياسي للبوابات)</option>
                  <option value={5}>5 ثوانٍ (للأبواب الزجاجية)</option>
                </select>
              </div>
            </div>
          </div>

          {!isCashier && (
            <>
              {/* Security Summary Counters (Admin Only) */}
              <div className="md3-kpi-strip grid-cols-1 sm:grid-cols-3">
                <MetricCell
                  label="دخول نظامي باشتراك ساري"
                  value={gateLogs.filter((l) => l.eventType === 'allowed_member').length}
                  tone="success"
                />
                <MetricCell
                  label="محاولات مرفوضة (اشتراك منتهي)"
                  value={gateLogs.filter((l) => l.eventType === 'denied_expired').length}
                  tone="danger"
                />
                <MetricCell
                  label="فتح يدوي من الاستقبال (بدون كارت)"
                  value={gateLogs.filter((l) => l.eventType === 'manual_override').length}
                  tone="warning"
                />
              </div>

              {/* Detailed Gate Log List */}
              <div className="space-y-2.5">
                <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>سجل حركات البوابة التفصيلي (خاص بالإدارة لمراقبة الدخول والفتح اليدوي):</span>
                </div>

                {gateLogs.length === 0 ? (
                  <EmptyStateView
                    icon={<ShieldAlert className="h-5 w-5" />}
                    title="لا توجد حركات مسجلة للبوابة"
                    description="ستظهر هنا كل محاولات الدخول النظامية والمرفوضة وحركات الفتح اليدوي."
                  />
                ) : (
                  <div className="divide-y divide-[var(--md-sys-color-outline-variant)] border border-[var(--md-sys-color-outline-variant)] rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] max-h-64 overflow-y-auto">
                    {gateLogs.map((log) => (
                      <div
                        key={log.id}
                        className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                          log.eventType === 'denied_expired'
                            ? 'bg-rose-50/40 dark:bg-rose-950/25'
                            : log.eventType === 'manual_override'
                            ? 'bg-amber-50/40 dark:bg-amber-950/25'
                            : ''
                        }`}
                      >
                        <div>
                          <div className="font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2 flex-wrap">
                            <span>{log.memberName}</span>
                            <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">·</span>
                            <span
                              className="font-mono tabular-nums text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]"
                              dir="ltr"
                            >
                              {log.memberCode}
                            </span>
                            {log.eventType === 'manual_override' && (
                              <StatusIndicator tone="warning" label="فتح يدوي بدون كارت" />
                            )}
                            {log.eventType === 'denied_expired' && (
                              <StatusIndicator tone="danger" label="مرفوض" />
                            )}
                          </div>
                          <div className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                            {log.notes}
                          </div>
                        </div>

                        <div className="text-left font-mono tabular-nums text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                          <div>{log.timeFormatted}</div>
                          <div className="text-[10px]">
                            {log.triggeredByRole === 'kiosk_self_service'
                              ? 'كشك اللاعبين'
                              : log.triggeredByRole === 'cashier'
                              ? 'الكاشير'
                              : 'الإدارة'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </ModalShell>
    </div>
  );
};
