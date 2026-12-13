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
  QuickItemInput,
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
import { GymPanel } from './GymPanel';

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
  onAddQuickItemToCart: (item: QuickItemInput) => void;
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


  // PHASE 4: collect prepaid memberships as deferred revenue (2130) in the GL.
  // Recognition is straight-line by elapsed days between start/end (clamped), and the
  // row id is memberId + startDate so create/renew can never double-book the same period.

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
  }, [businessType, salonGenderMode]);

  // Reload all General Hub states when remote Cloud/Web Sync applies updated Hub records
  React.useEffect(() => {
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

    const onHubsUpdated = () => {

      const nextSpoilage = readEncryptedOrPlainHubState<
        Array<{ id: string; item: string; weightKg: number; reason: string; time: string }> | null
      >(spoilageKey, null);
      if (Array.isArray(nextSpoilage)) setProduceSpoilageList(nextSpoilage);

      const nextSalonApts = readEncryptedOrPlainHubState<typeof salonAppointments | null>(
        salonKey,
        null
      );
      if (Array.isArray(nextSalonApts)) setSalonAppointments(nextSalonApts);




    };
    window.addEventListener('hesba-hubs-updated', onHubsUpdated);
    return () => window.removeEventListener('hesba-hubs-updated', onHubsUpdated);
  }, [businessType, salonGenderMode]);

  // Print 50mm x 30mm Custom Perfume Bottle Sticker

  // Smart Check-In Gate Action (Increments Monthly Attendance Counter, Triggers Turnstile Relay & Logs Security Audit!)

  return (
    <div className="mb-3 space-y-2.5" dir="rtl">
      {subMode === 'general_commercial' && (
        <GeneralCommercialPanel products={products} onAddQuickItemToCart={onAddQuickItemToCart} />
      )}

      {/* =====================================================================
          MODE 1: GYM & FITNESS SMART GATE + WHATSAPP EXPIRY RADAR
         ===================================================================== */}
      <GymPanel
        storeName={storeName}
        deductionToast={deductionToast}
        setDeductionToast={setDeductionToast}
        businessType={businessType}
        salonGenderMode={salonGenderMode}
        isCashier={isCashier}
        canViewCustomerDatabase={canViewCustomerDatabase}
        isAdmin={isAdmin}
        onAddQuickItemToCart={onAddQuickItemToCart}
      />

      {subMode === 'hardware_electrical' && (
        <HardwareElectricalPanel
          isAdmin={isAdmin}
          products={products}
          onAddQuickItemToCart={onAddQuickItemToCart}
        />
      )}

      {subMode === 'bookstore_stationary' && (
        <BookstorePanel isAdmin={isAdmin} onAddQuickItemToCart={onAddQuickItemToCart} />
      )}

      {subMode === 'produce_market' && (
        <ProducePanel
          isAdmin={isAdmin}
          products={products}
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
        products={products}
        businessType={businessType}
        salonGenderMode={salonGenderMode}
        canViewCustomerDatabase={canViewCustomerDatabase}
        isCashier={isCashier}
        deductionToast={deductionToast}
        setDeductionToast={setDeductionToast}
        onAddQuickItemToCart={onAddQuickItemToCart}
      />

    </div>
  );
};
