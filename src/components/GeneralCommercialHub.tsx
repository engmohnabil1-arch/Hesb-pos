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
import { INITIAL_PERFUME_OIL_DRUMS, INITIAL_GYM_MEMBERS, calculateMemberDaysRemaining, getRelativeDateIso } from './sectorHubSeedData';
import type { PerfumeRawOilDrum } from './sectorHubSeedData';
import { playGateTone } from './gateTone';
import { GeneralCommercialPanel } from './GeneralCommercialPanel';
import { HardwareElectricalPanel } from './HardwareElectricalPanel';
import { BookstorePanel } from './BookstorePanel';
import { ProducePanel } from './ProducePanel';
import { SalonPanel } from './SalonPanel';
import { PerfumeryPanel } from './PerfumeryPanel';

const GYM_MEMBERS_STORAGE_KEY = 'hisba_gym_members_v1';
const PRODUCE_SPOILAGE_STORAGE_KEY = 'hisba_produce_spoilage_v1';
const SALON_HUB_APPOINTMENTS_KEY = 'hisba_salon_appointments_hub_v1';

export { INITIAL_PERFUME_OIL_DRUMS, INITIAL_GYM_MEMBERS, calculateMemberDaysRemaining } from './sectorHubSeedData';
export type { PerfumeRawOilDrum } from './sectorHubSeedData';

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

  const isWomenSalon = salonGenderMode === 'women_salon';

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
  const [deductionToast, setDeductionToast] = useState<string | null>(null);


  React.useEffect(() => {
    setMembers(loadScopedMembers(businessType, salonGenderMode));
    setProduceSpoilageList(loadScopedSpoilage(businessType, salonGenderMode));
    setSalonAppointments(loadScopedSalonAppointments(businessType, salonGenderMode));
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
      {subMode === 'general_commercial' && (
        <GeneralCommercialPanel products={products} onAddQuickItemToCart={onAddQuickItemToCart} />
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

      {subMode === 'hardware_electrical' && (
        <HardwareElectricalPanel isAdmin={isAdmin} onAddQuickItemToCart={onAddQuickItemToCart} />
      )}

      {subMode === 'bookstore_stationary' && (
        <BookstorePanel isAdmin={isAdmin} onAddQuickItemToCart={onAddQuickItemToCart} />
      )}

      {subMode === 'produce_market' && (
        <ProducePanel
          isAdmin={isAdmin}
          onAddQuickItemToCart={onAddQuickItemToCart}
          produceSpoilageList={produceSpoilageList}
          setProduceSpoilageList={setProduceSpoilageList}
          newSpoilageItem={newSpoilageItem}
          setNewSpoilageItem={setNewSpoilageItem}
          newSpoilageKg={newSpoilageKg}
          setNewSpoilageKg={setNewSpoilageKg}
          newSpoilageReason={newSpoilageReason}
          setNewSpoilageReason={setNewSpoilageReason}
        />
      )}

      {subMode === 'beauty_salon' && (
        <SalonPanel
          isWomenSalon={isWomenSalon}
          onAddQuickItemToCart={onAddQuickItemToCart}
          recordSalonServiceCommission={recordSalonServiceCommission}
          salonAppointments={salonAppointments}
          setSalonAppointments={setSalonAppointments}
          newAptCustomer={newAptCustomer}
          setNewAptCustomer={setNewAptCustomer}
          newAptPhone={newAptPhone}
          setNewAptPhone={setNewAptPhone}
          newAptService={newAptService}
          setNewAptService={setNewAptService}
          newAptStylist={newAptStylist}
          newAptTime={newAptTime}
          setNewAptTime={setNewAptTime}
          newAptTotal={newAptTotal}
          setNewAptTotal={setNewAptTotal}
          newAptDeposit={newAptDeposit}
          setNewAptDeposit={setNewAptDeposit}
        />
      )}

      {/* =====================================================================
          MODE 4: PERFUMERY & CUSTOM FRAGRANCE MIXING LAB (Independent 1-Oil / 2-Oil Pricing)
         ===================================================================== */}
      <PerfumeryPanel
        storeName={storeName}
        businessType={businessType}
        salonGenderMode={salonGenderMode}
        canViewCustomerDatabase={canViewCustomerDatabase}
        isCashier={isCashier}
        deductionToast={deductionToast}
        setDeductionToast={setDeductionToast}
        onAddQuickItemToCart={onAddQuickItemToCart}
      />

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
