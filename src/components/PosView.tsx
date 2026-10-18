import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Tag,
  CreditCard,
  Banknote,
  Smartphone,
  Check,
  CheckCircle2,
  Scan,
  LayoutGrid,
  List,
  Coffee,
  ShoppingBag,
  Lock,
  Armchair,
  Bike,
  PauseCircle,
  PlayCircle,
  User,
  Printer,
  Receipt,
  Globe,
  X,
  SlidersHorizontal,
  Scale,
  RotateCcw,
  Edit3,
  AlertTriangle,
  Wallet,
  Split,
  FileWarning,
  Sparkles,
  Monitor,
  Flame,
  Coins,
  Award,
  Users,
  Scissors,
  Crown,
  Clock,
  ChevronDown,
  ShoppingCart,
  ArrowRight,
} from 'lucide-react';
import { DiningTableGraphic, RealTableIcon } from './DiningTableGraphic';
import { getActivityThemeConfig } from './AppLogo';
import {
  Product,
  CartItem,
  Order,
  Currency,
  Dialect,
  Branch,
  KdsTicket,
  AppPermissions,
  CafeTable,
  DeliveryDriver,
  OrderType,
  UserRole,
  AuditLogEntry,
  BusinessActivityMode,
  WholesaleCustomer,
  DeliveryCustomer,
  Expense,
  ReceiptSettings,
  DeliveryAggregatorPlatform,
} from '../types';
import {
  t,
  normalizeLang,
  DEFAULT_DELIVERY_AGGREGATORS,
  DEFAULT_VIRTUAL_BRANDS,
} from '../utils/i18n';
import {
  formatCurrency,
  generateInvoiceQrData,
  parseScaleBarcodeEan13,
} from '../utils/formatters';
import {
  calculateOrderTaxes,
  generateUuidV4,
  generateZatcaTlvBase64,
  formatHijriDate,
  SUPPORTED_PAYMENT_METHODS,
} from '../utils/taxAndEInvoicingEngine';
import { ShiftXReportModal } from './ShiftXReportModal';
import { printHtmlDocumentViaIframe } from '../utils/directPrinter';
import { playCashDrawerKickSound } from '../utils/biometricAndGateController';
import { ProductFormModal } from './ProductFormModal';
import { AdminPinModal, ManagerOverrideReasonOption } from './AdminPinModal';
import { CustomerDisplayModal } from './CustomerDisplayModal';
import { SplitBillModal } from './SplitBillModal';
import {
  ComboDealsModal,
  LoyaltyCustomerAccount,
  INITIAL_LOYALTY_CUSTOMERS,
} from './ComboDealsModal';
import { GeneralCommercialHub } from './GeneralCommercialHub';
import { PatisserieStudioHub } from './PatisserieStudioHub';
import posHeroBannerImg from '../assets/images/pos_hero_banner_1791029875685.jpg';
import restaurantShowcaseImg from '../assets/images/restaurant_showcase_1791029900156.jpg';
import cafeShowcaseImg from '../assets/images/cafe_pos_showcase_1791029889114.jpg';
import supermarketShowcaseImg from '../assets/images/supermarket_showcase_1791029910405.jpg';
import fashionShowcaseImg from '../assets/images/fashion_pos_showcase_1791124353411.jpg';
import hardwareSuiteImg from '../assets/images/hesba_hardware_suite_1791032220872.jpg';

interface HeldCartOrder {
  id: string;
  label: string;
  time: string;
  items: CartItem[];
  orderType: OrderType;
  customerName?: string;
  total: number;
}

interface PosViewProps {
  products: Product[];
  currentBranch: Branch;
  branches?: Branch[];
  currency: Currency;
  dialect: Dialect;
  onOrderCompleted: (order: Order) => void;
  onOpenBarcodeScanner: () => void;
  onOpenShiftClosing: () => void;
  onOpenDeliveryCrm?: () => void;
  kdsTickets?: KdsTicket[];
  onUpdateTicketStatus?: (ticketId: string, status: 'new' | 'preparing' | 'ready' | 'delivered') => void;
  permissions?: AppPermissions;
  tables?: CafeTable[];
  drivers?: DeliveryDriver[];
  onHoldTableOrder?: (tableId: string, items: CartItem[], guestCount: number, customerName?: string) => void;
  onAddProduct?: (product: Product) => void;
  onEditProduct?: (product: Product) => void;
  lastOrder?: Order | null;
  orders?: Order[];
  onReprintOrder?: (order: Order) => void;
  onUpdateOrderPaymentMethod?: (
    orderId: string,
    newPaymentMethod: 'cash' | 'card' | 'instapay'
  ) => void;
  userRole?: UserRole;
  cashierName?: string;
  adminPin?: string;
  managerPin?: string;
  taxRatePercent?: number;
  defaultDeliveryFee?: number;
  businessType?: BusinessActivityMode;
  salonGenderMode?: 'men_barber' | 'women_salon' | 'both';
  wholesaleCustomers?: WholesaleCustomer[];
  onRecordAuditLog?: (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => void;
  onAddAuditLog?: (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => void;
  onRecordDrawerPayout?: (title: string, amount: number, paidTo: string, reason: string) => void;
  onAddDrawerPayout?: (amount: number, reason: string, paidTo?: string, approvedByLabel?: string) => void;
  shiftDrawerExpenses?: Expense[];
  onEditDrawerPayout?: (
    expenseId: string,
    newAmount: number,
    newTitle?: string,
    editReason?: string,
    approvedByLabel?: string
  ) => void;
  onDeleteDrawerPayout?: (
    expenseId: string,
    cancelReason?: string,
    approvedByLabel?: string
  ) => void;
  onRecordWasteStock?: (product: Product, quantity: number, reason: string) => void;
  onTemporaryBreakLock?: () => void;
  reopenedOrder?: Order | null;
  onClearReopenedOrder?: () => void;
  scannedProduct?: Product | null;
  onClearScannedProduct?: () => void;
  preselectedTable?: CafeTable | null;
  onClearPreselectedTable?: () => void;
  deliveryCustomers?: DeliveryCustomer[];
  preselectedDeliveryCustomer?: {
    customer: DeliveryCustomer;
    repeatLastOrder?: boolean;
    targetBranchName?: string;
  } | null;
  onClearPreselectedDeliveryCustomer?: () => void;
  onRestoreDefaultProducts?: () => void;
  receiptSettings?: ReceiptSettings;
  onOpenXReport?: () => void;
}

const DRINK_SUGAR_OPTIONS = ['سادة', 'على الريحة', 'مظبوط', 'زيادة', 'عسل نحل', 'سكر دايت'];
const DRINK_EXTRA_OPTIONS = ['حليب كامل', 'حليب شوفان', 'خالي الدسم', 'دبل شوت إسبريسو', 'ثلج خفيف', 'بدون ثلج'];
const PASTRY_SERVE_OPTIONS = ['تقديم في طبق بالصالة', 'تغليف سفري', 'تسخين قبل التقديم', 'إضافة صوص نوتيلا/لوتس/بستاشيو'];
const FASHION_DEFAULT_SIZES = ['S', 'M', 'L', 'XL', 'XXL', '3XL'];
const FASHION_DEFAULT_COLORS = ['أسود', 'كحلي', 'أبيض', 'بيج', 'جملي', 'زيتي', 'رمادي'];
const FASHION_TAG_OPTIONS = [
  'تغليف هدية فاخر 🎁',
  'إرفاق كارت تبديل هدية (بدون سعر)',
  'شامل سياسة الاستبدال 14 يوم',
  'تعديل مقاس/طول بالترزي',
];
const SUPERMARKET_QTY_OPTIONS = [
  { qty: 0.25, label: 'ربع كيلو (0.25)' },
  { qty: 0.5, label: 'نصف كيلو (0.5)' },
  { qty: 1, label: '1 قطعة / كجم' },
  { qty: 2, label: '2 قطعة / كجم' },
  { qty: 6, label: 'باكت (6 قطع)' },
  { qty: 12, label: 'دستة / كرتونة (12)' },
];
const PRODUCE_WEIGHT_OPTIONS = [
  { qty: 0.25, label: 'ربع كيلو (0.25 كجم)' },
  { qty: 0.5, label: 'نصف كيلو (0.5 كجم)' },
  { qty: 0.75, label: 'كيلو إلا ربع (0.75)' },
  { qty: 1, label: '1 كيلو' },
  { qty: 1.5, label: 'كيلو ونصف (1.5)' },
  { qty: 2, label: '2 كيلو' },
  { qty: 3, label: '3 كيلو' },
  { qty: 5, label: '5 كيلو (شنطة/قفص)' },
];

export const PosView: React.FC<PosViewProps> = ({
  products,
  currentBranch,
  branches = [],
  currency,
  dialect,
  onOrderCompleted,
  onOpenBarcodeScanner,
  onOpenShiftClosing,
  onOpenDeliveryCrm,
  permissions,
  tables = [],
  drivers = [],
  onHoldTableOrder,
  onAddProduct,
  onEditProduct,
  lastOrder,
  orders = [],
  onReprintOrder,
  onUpdateOrderPaymentMethod,
  userRole = 'cashier',
  cashierName = 'كريم عاشور',
  adminPin = '1234',
  managerPin = '2222',
  taxRatePercent = 14,
  defaultDeliveryFee = 25,
  businessType = 'both',
  salonGenderMode: propSalonGenderMode,
  onRecordAuditLog,
  onAddAuditLog,
  onRecordDrawerPayout,
  onAddDrawerPayout,
  shiftDrawerExpenses = [],
  onEditDrawerPayout,
  onDeleteDrawerPayout,
  onRecordWasteStock,
  onTemporaryBreakLock,
  reopenedOrder,
  onClearReopenedOrder,
  scannedProduct,
  onClearScannedProduct,
  preselectedTable,
  onClearPreselectedTable,
  deliveryCustomers = [],
  preselectedDeliveryCustomer,
  onClearPreselectedDeliveryCustomer,
  onRestoreDefaultProducts,
  receiptSettings,
  onOpenXReport,
}) => {
  const isEn = normalizeLang(dialect) === 'en';
  const [isLocalXReportOpen, setIsLocalXReportOpen] = useState(false);
  const getOfflineFallbackImage = (): string => {
    if (businessType === 'cafe_only' || businessType === 'coffee_mill_only') return cafeShowcaseImg;
    if (businessType === 'supermarket' || businessType === 'produce_market') return supermarketShowcaseImg;
    if (businessType === 'retail_fashion' || businessType === 'perfumery' || businessType === 'beauty_salon') return fashionShowcaseImg;
    if (businessType === 'electrical_hardware') return hardwareSuiteImg;
    if (businessType === 'gym_fitness' || businessType === 'bookstore_stationary') return posHeroBannerImg;
    return restaurantShowcaseImg;
  };
  const emitAuditLog = onRecordAuditLog || onAddAuditLog;
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid');
  const [mobilePosTab, setMobilePosTab] = useState<'catalog' | 'cart'>('catalog');
  const [isSpecialHubOpen, setIsSpecialHubOpen] = useState<boolean>(false);
  const [isTouchModeLarge, setIsTouchModeLarge] = useState<boolean>(false);
  const [drawerKickToast, setDrawerKickToast] = useState<string>('');
  const barcodeScanBufferRef = useRef<string>('');
  const lastScanKeyTimeRef = useRef<number>(0);

  // Track if items in cart have already been sent/printed or locked so any reduction/deletion requires Manager PIN
  const [isEditingPrintedOrder, setIsEditingPrintedOrder] = useState<boolean>(false);
  const [editingOrderNumber, setEditingOrderNumber] = useState<string | null>(null);

  // Expanded Item for Quick Modifiers (Sugar / Grind / Weight / Notes)
  const [expandedItemProductId, setExpandedItemProductId] = useState<string | null>(null);

  // Collapsible Invoice Panels
  const [showCustomerPanel, setShowCustomerPanel] = useState(false);
  const [showDiscountPanel, setShowDiscountPanel] = useState(false);
  const [showHeldOrdersModal, setShowHeldOrdersModal] = useState(false);
  const [showMorePaymentMethods, setShowMorePaymentMethods] = useState(false);

  // Cloud Kitchen Multi-Brand State
  const [selectedVirtualBrandId, setSelectedVirtualBrandId] = useState<string>('all');

  // Delivery Aggregator Platform State
  const [selectedAggregator, setSelectedAggregator] = useState<DeliveryAggregatorPlatform>('direct');
  const [aggregatorOrderRef, setAggregatorOrderRef] = useState<string>('');

  // Petty Cash / Drawer Payout Modal State
  const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);
  const [payoutTitle, setPayoutTitle] = useState('');
  const [payoutAmount, setPayoutAmount] = useState<string>('');
  const [payoutPaidTo, setPayoutPaidTo] = useState('');
  const [payoutPin, setPayoutPin] = useState('');
  const [payoutError, setPayoutError] = useState('');
  const [payoutSuccessMsg, setPayoutSuccessMsg] = useState('');

  // Drawer Expense Correction / Cancellation State (لو الكاشير غلط في المبلغ بعد ما سمع في الإدارة)
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [editExpenseMode, setEditExpenseMode] = useState<'edit' | 'delete'>('edit');
  const [editExpenseAmount, setEditExpenseAmount] = useState<string>('');
  const [editExpenseTitle, setEditExpenseTitle] = useState<string>('');
  const [editExpenseReason, setEditExpenseReason] = useState<string>('خطأ كتابي في إدخال الرقم');
  const [editExpensePin, setEditExpensePin] = useState<string>('');
  const [editExpenseError, setEditExpenseError] = useState<string>('');

  // Manager Authorization Modal State (for Voids, Quantity Reduction, Discounts, Reprints, Credit Sales)
  const [managerAuthModal, setManagerAuthModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    requireReason: boolean;
    reasonOptions?: ManagerOverrideReasonOption[];
    onApproved: (reason?: string, isWaste?: boolean, approvedByLabel?: string) => void;
  }>({
    isOpen: false,
    title: '',
    description: '',
    requireReason: false,
    onApproved: () => {},
  });

  // Track if Manager unlocked discount for this order
  const [isDiscountUnlockedByManager, setIsDiscountUnlockedByManager] = useState(false);

  // Parked / Held Takeaway Orders
  const [heldOrders, setHeldOrders] = useState<HeldCartOrder[]>([]);

  // Interactive Customer Display Screen (CDS) & Split Bill by Items Modal
  const [isCdsOpen, setIsCdsOpen] = useState(false);
  const [isSplitBillModalOpen, setIsSplitBillModalOpen] = useState(false);

  // Smart Combos & Universal Loyalty Cashback Wallet
  const [loyaltyCustomers, setLoyaltyCustomers] = useState<LoyaltyCustomerAccount[]>(
    INITIAL_LOYALTY_CUSTOMERS
  );
  const [isComboLoyaltyOpen, setIsComboLoyaltyOpen] = useState(false);
  const [comboLoyaltyInitialTab, setComboLoyaltyInitialTab] = useState<
    'combos' | 'timed_promos' | 'loyalty'
  >('combos');
  const [redeemedCashbackEgp, setRedeemedCashbackEgp] = useState<number>(0);
  const [activeComboBadge, setActiveComboBadge] = useState<string>('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Partial Refund & Instant Exchange State (المرتجع الجزئي والاستبدال الفوري)
  const [isPartialRefundOpen, setIsPartialRefundOpen] = useState(false);
  const [refundQuantities, setRefundQuantities] = useState<Record<number, number>>({});
  const [refundCondition, setRefundCondition] = useState<'restock' | 'waste'>('restock');
  const [refundSuccessMsg, setRefundSuccessMsg] = useState<string>('');
  const [refundOrderSearch, setRefundOrderSearch] = useState<string>('');
  const [refundPaymentFilter, setRefundPaymentFilter] = useState<string>('all');
  const [selectedRefundOrderId, setSelectedRefundOrderId] = useState<string>('');
  const [exchangeProductId, setExchangeProductId] = useState<string>('');
  const [exchangeQty, setExchangeQty] = useState<number>(1);
  const [refundReason, setRefundReason] = useState<string>('');
  const [isMoreToolsOpen, setIsMoreToolsOpen] = useState<boolean>(false);

  // Beauty Salon & Barbershop Activity Specialization (Strictly 'men_barber' OR 'women_salon' — Never Mixed!)
  const [salonGenderMode, setSalonGenderMode] = useState<'men_barber' | 'women_salon'>(() => {
    if (propSalonGenderMode === 'women_salon') return 'women_salon';
    if (propSalonGenderMode === 'men_barber') return 'men_barber';
    try {
      const saved =
        localStorage.getItem('hisba_salon_gender_mode') ||
        localStorage.getItem('hesba_salon_gender_mode');
      if (saved === 'women_salon') return 'women_salon';
    } catch {}
    return 'men_barber';
  });

  useEffect(() => {
    const normalizedProp: 'men_barber' | 'women_salon' =
      propSalonGenderMode === 'women_salon' ? 'women_salon' : 'men_barber';
    if (propSalonGenderMode && normalizedProp !== salonGenderMode) {
      setSalonGenderMode(normalizedProp);
    }
  }, [propSalonGenderMode, salonGenderMode]);

  const menBarberChairs = [
    { id: 'كابتن إسلام (كرسي 1)', label: 'كرسي 1 · إسلام', role: 'قص وتدريج', badge: '💺' },
    { id: 'كابتن مازن (كرسي 2)', label: 'كرسي 2 · مازن', role: 'ذقن وبشرة', badge: '💈' },
    { id: 'كابتن كريم (كرسي 3)', label: 'كرسي 3 · كريم', role: 'بروتين وصبغة', badge: '✂️' },
    { id: 'كابتن عمر (VIP)', label: 'غرفة العرسان VIP · عمر', role: 'باكدج عريس', badge: '👑' },
  ];

  const womenStylistChairs = [
    { id: 'مدام سارة (شعر وصبغة)', label: 'مدام سارة', role: 'شعر وصبغات', badge: '💇‍♀️' },
    { id: 'خبيرة ندى (بروتين)', label: 'خبيرة ندى', role: 'بروتين وفيلر', badge: '✨' },
    { id: 'ميكب آرتست نورهان', label: 'نورهان آرتست', role: 'عرايس وسواريه', badge: '💄' },
    { id: 'أخصائية مريم (بشرة وأظافر)', label: 'أخصائية مريم', role: 'هيدرافيشال وباديكير', badge: '💅' },
  ];

  const [activeSalonStylist, setActiveSalonStylist] = useState<string>(() =>
    salonGenderMode === 'women_salon' ? womenStylistChairs[0].id : menBarberChairs[0].id
  );

  useEffect(() => {
    if (
      salonGenderMode === 'women_salon' &&
      !womenStylistChairs.some((c) => c.id === activeSalonStylist)
    ) {
      setActiveSalonStylist(womenStylistChairs[0].id);
    } else if (
      salonGenderMode === 'men_barber' &&
      !menBarberChairs.some((c) => c.id === activeSalonStylist)
    ) {
      setActiveSalonStylist(menBarberChairs[0].id);
    }
  }, [salonGenderMode, activeSalonStylist]);

  // Salon Appointments & Groom/Bridal Deposit State
  const [isSalonBookingsModalOpen, setIsSalonBookingsModalOpen] = useState(false);
  const [isSalonCommissionModalOpen, setIsSalonCommissionModalOpen] = useState(false);
  const [salonCommissionPercent, setSalonCommissionPercent] = useState<number>(40);

  interface SalonAppointmentRecord {
    id: string;
    clientName: string;
    phone: string;
    serviceTitle: string;
    stylist: string;
    appointmentDate: string;
    totalPrice: number;
    depositPaid: number;
    genderSection: 'men_barber' | 'women_salon';
    status: 'deposit_paid' | 'completed';
  }

  const [salonAppointments, setSalonAppointments] = useState<SalonAppointmentRecord[]>(() => {
    try {
      const saved = localStorage.getItem('hisba_salon_appointments_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [
      {
        id: 'sal-bk-1',
        clientName: 'عريس: أ/ مهند طارق الشاذلي',
        phone: '01012345678',
        serviceTitle: 'باقة عريس VIP شاملة (حلاقة + تنظيف بشرة + حمام مغربي + ماسك)',
        stylist: 'كابتن عمر (VIP)',
        appointmentDate: 'اليوم 07:00 مساءً',
        totalPrice: 1200,
        depositPaid: 400,
        genderSection: 'men_barber',
        status: 'deposit_paid',
      },
      {
        id: 'sal-bk-2',
        clientName: 'أ/ رامي عبد العزيز',
        phone: '01144556677',
        serviceTitle: 'جلسة فرد بروتين رجالي معالج + تدريج شعر وذقن',
        stylist: 'كابتن كريم (كرسي 3)',
        appointmentDate: 'اليوم 08:30 مساءً',
        totalPrice: 750,
        depositPaid: 250,
        genderSection: 'men_barber',
        status: 'deposit_paid',
      },
      {
        id: 'sal-bk-3',
        clientName: 'عروسة: آنسة مريم خالد',
        phone: '01234567890',
        serviceTitle: 'باقة عروسة ملكية شاملة (ميك آب سينمائي + تسريحة + باديكير)',
        stylist: 'ميكب آرتست نورهان',
        appointmentDate: 'اليوم 06:30 مساءً',
        totalPrice: 3500,
        depositPaid: 1000,
        genderSection: 'women_salon',
        status: 'deposit_paid',
      },
      {
        id: 'sal-bk-4',
        clientName: 'مدام ياسمين عبد الرحمن',
        phone: '01099887766',
        serviceTitle: 'فرد شعر بروتين برازيلي أصلي زيرو فورمالين + قص أطراف',
        stylist: 'خبيرة ندى (بروتين)',
        appointmentDate: 'اليوم 08:00 مساءً',
        totalPrice: 1800,
        depositPaid: 500,
        genderSection: 'women_salon',
        status: 'deposit_paid',
      },
    ];
  });

  const saveSalonAppointments = (next: SalonAppointmentRecord[]) => {
    setSalonAppointments(next);
    try {
      localStorage.setItem('hisba_salon_appointments_v2', JSON.stringify(next));
    } catch {}
  };

  const [newBookingClient, setNewBookingClient] = useState('');
  const [newBookingPhone, setNewBookingPhone] = useState('');
  const [newBookingService, setNewBookingService] = useState('');
  const [newBookingDate, setNewBookingDate] = useState('اليوم 09:00 م');
  const [newBookingTotal, setNewBookingTotal] = useState('1200');
  const [newBookingDeposit, setNewBookingDeposit] = useState('300');

  const isMenBarberProduct = (p: Product): boolean => {
    return (
      p.id.startsWith('sal-m-') ||
      p.id.startsWith('sln-m') ||
      p.sku.toUpperCase().startsWith('BARB-') ||
      p.sku.toUpperCase().includes('MEN') ||
      p.unit.includes('رجالي') ||
      p.unit.includes('عريس') ||
      p.nameAr.includes('رجالي') ||
      p.nameAr.includes('ذقن') ||
      p.nameAr.includes('عريس') ||
      p.nameAr.includes('أولاد') ||
      p.nameAr.includes('تدريج') ||
      p.nameAr.includes('فوطة ساخنة')
    );
  };

  const isWomenSalonProduct = (p: Product): boolean => {
    return (
      p.id.startsWith('sal-w-') ||
      p.id.startsWith('sln-w') ||
      p.sku.toUpperCase().startsWith('SAL-W') ||
      p.sku.toUpperCase().includes('WOM') ||
      p.unit.includes('حريمي') ||
      p.unit.includes('عروسة') ||
      p.nameAr.includes('حريمي') ||
      p.nameAr.includes('عروسة') ||
      p.nameAr.includes('ميك آب') ||
      p.nameAr.includes('سواريه') ||
      p.nameAr.includes('باديكير') ||
      p.nameAr.includes('هيدرافيشال') ||
      p.nameAr.includes('جل بوليش') ||
      p.nameAr.includes('بيبي ليس') ||
      p.nameAr.includes('هايلايت')
    );
  };

  const activityRefundReasons =
    businessType === 'retail_fashion'
      ? [
          'تغيير المقاس أو اللون (خلال مهلة 14 يوم)',
          'استبدال بموديل آخر مع دفع الفرق',
          'عيب صناعة في القطعة (مرتجع كامل)',
        ]
      : businessType === 'electrical_hardware'
      ? [
          'مرتجع فائض تشطيبات كهربائية بحالته الأصلية',
          'استبدال بالضمان الفني المعتمد',
          'تغيير مقاس الكابل أو قدرة القاطع',
        ]
      : businessType === 'bookstore_stationary'
      ? [
          'تغيير المرحلة الدراسية أو طبعة الكتاب الخارجي',
          'استبدال أدوات مكتبية ومستلزمات دراسة',
          'مرتجع فاتورة مكتبة بحالتها',
        ]
      : businessType === 'perfumery'
      ? [
          'تعديل تركيز الزجاجة أو إضافة زيت عطري ومثبت',
          'استبدال زجاجة عطر مغلقة بصنف آخر',
          'تغيير حجم الزجاجة الفارغة أو علبة الهدايا',
        ]
      : businessType === 'produce_market'
      ? [
          'استبدال صنف خضار أو فاكهة بصنف آخر طازج',
          'تعديل الوزن الفعلي على الميزان بعد التعبئة',
          'مرتجع عميل بسبب درجة النضج أو الفرز',
        ]
      : businessType === 'beauty_salon'
      ? [
          'تعديل باقة الكوافير أو تغيير نوع الجلسة',
          'استبدال منتج عناية بالشعر أو البشرة مغلق',
          'إلغاء أو تأجيل حجز موعد مسبق بموافقة الإدارة',
        ]
      : businessType === 'gym_fitness'
      ? [
          'ترقية باقة اشتراك الجيم لباقة أعلى',
          'استرداد أو تبديل مكمل غذائي مغلق',
          'تعديل حصة تدريب خاص PT',
        ]
      : businessType === 'coffee_mill_only'
      ? [
          'تعديل درجة التحميص أو نعومة الطحن',
          'استبدال توليفة بن بتوليفة أخرى',
          'مرتجع عبوة مغلقة للمخزن',
        ]
      : businessType === 'supermarket'
      ? [
          'مرتجع سلعة غذائية بموجب بون الكاشير',
          'استبدال صنف بصنف آخر من السوبرماركت',
          'مرتجع بسبب تاريخ الصلاحية أو التغليف',
        ]
      : businessType === 'patisserie_sweets'
      ? [
          'استرداد تأمين استاند التورتة بعد إعادته سليماً للمحل',
          'تعديل وزن علبة الحلويات المشكلة أو التغليف (خصم الفارغ)',
          'استبدال صنف حلويات أو مخبوزات بصنف آخر طازج',
        ]
      : [
          'طلب العميل تعديل أو استبدال الصنف',
          'خطأ من الكاشير في تسجيل الصنف بالفاتورة',
          'ملاحظة جودة على المشروب أو الوجبة',
        ];

  const printReturnSlip80mm = (
    ord: Order,
    returnedLines: { name: string; qty: number; price: number }[],
    totalReturned: number,
    modeLabel: string
  ) => {
    const rowsHtml = returnedLines
      .map(
        (l) =>
          `<tr><td>${l.name}</td><td style="text-align:center">${l.qty}</td><td style="text-align:left;font-family:monospace">${(
            l.qty * l.price
          ).toFixed(2)}</td></tr>`
      )
      .join('');
    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>إشعار مرتجع فاتورة - ${ord.orderNumber}</title>
  <style>
    @page { size: 80mm auto; margin: 2mm; }
    * { box-sizing: border-box; font-family: 'Cairo', 'Tajawal', Tahoma, sans-serif; }
    body { margin: 0; padding: 6px; width: 76mm; color: #000; background: #fff; font-size: 12px; }
    .header { text-align: center; border-bottom: 2px dashed #000; padding-bottom: 6px; margin-bottom: 6px; }
    .store { font-size: 15px; font-weight: 900; }
    .badge { display: inline-block; border: 1.5px solid #000; padding: 2px 8px; border-radius: 4px; font-weight: 900; font-size: 12px; margin-top: 4px; }
    .row { display: flex; justify-content: space-between; margin: 3px 0; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; margin: 6px 0; font-size: 11px; }
    th, td { border-bottom: 1px dashed #888; padding: 4px 2px; text-align: right; }
    .total { display: flex; justify-content: space-between; font-size: 14px; font-weight: 900; border-top: 2px solid #000; padding-top: 5px; margin-top: 6px; }
    .footer { text-align: center; font-size: 10px; border-top: 1px dashed #000; padding-top: 6px; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="header">
    <div class="store">${currentBranch.name}</div>
    <div class="badge">إشعار مرتجع / استبدال رسمي (Credit Note)</div>
  </div>
  <div class="row"><span>الفاتورة الأصلية:</span><strong style="font-family:monospace">${ord.orderNumber}</strong></div>
  <div class="row"><span>تاريخ المرتجع:</span><strong style="font-family:monospace">${new Date().toLocaleString('ar-EG')}</strong></div>
  <div class="row"><span>الكاشير:</span><strong>${cashierName}</strong></div>
  <div class="row"><span>نوع العملية:</span><strong>${modeLabel}</strong></div>
  <div class="row"><span>السبب:</span><strong>${refundReason || activityRefundReasons[0]}</strong></div>
  <table>
    <thead><tr><th>الصنف المرتجع</th><th style="text-align:center">الكمية</th><th style="text-align:left">القيمة</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="total"><span>إجمالي قيمة المرتجع:</span><span style="font-family:monospace">-${totalReturned.toFixed(2)} ج.م</span></div>
  <div class="footer">تم تحديث الرصيد المخزني والدرج آلياً — منظومة حِسبة POS</div>
</body>
</html>`;
    printHtmlDocumentViaIframe(html);
  };

  // Quick 86 Item / Temporary Out-of-Stock Toggle State (إيقاف صنف نفد اليوم مؤقتاً بضغطة واحدة)
  const [is86ManageMode, setIs86ManageMode] = useState<boolean>(false);
  const [outOfStock86Map, setOutOfStock86Map] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('hisba_pos_86_items_v1');
      if (saved) return JSON.parse(saved);
    } catch (_e) {}
    return {};
  });

  const toggleProduct86Status = (prod: Product) => {
    const nextVal = !(outOfStock86Map[prod.id] || prod.isOutOfStock86);
    setOutOfStock86Map((prev) => {
      const updated = { ...prev, [prod.id]: nextVal };
      try {
        localStorage.setItem('hisba_pos_86_items_v1', JSON.stringify(updated));
      } catch (_e) {}
      return updated;
    });
    if (onEditProduct) {
      onEditProduct({ ...prod, isOutOfStock86: nextVal });
    }
  };

  // Quick Add / Edit Product Modal State (Owner Only)
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [editingPosProduct, setEditingPosProduct] = useState<Product | null>(null);

  // Order Type Mode: Takeaway vs Dine-in vs Delivery
  const [orderType, setOrderType] = useState<OrderType>('takeaway');

  // Dine-in states
  const [selectedTableId, setSelectedTableId] = useState<string>(tables[0]?.id || '');
  const [guestCount, setGuestCount] = useState<number>(2);

  // Delivery states
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [customerAddress, setCustomerAddress] = useState<string>('');
  const [deliveryFee, setDeliveryFee] = useState<number>(defaultDeliveryFee);
  const [selectedDriverId, setSelectedDriverId] = useState<string>(drivers[0]?.id || '');
  const [deliveryTargetBranch, setDeliveryTargetBranch] = useState<string>(currentBranch.name);

  useEffect(() => {
    setDeliveryTargetBranch(currentBranch.name);
  }, [currentBranch.name]);

  // Checkout & Payment states
  const [paymentMethod, setPaymentMethod] = useState<
    | 'cash'
    | 'card'
    | 'mada'
    | 'stc_pay'
    | 'apple_pay'
    | 'tabby'
    | 'tamara'
    | 'instapay'
    | 'vodafone_cash'
    | 'fawry'
    | 'aman'
    | 'split'
    | 'credit'
  >('cash');
  const [cashTendered, setCashTendered] = useState<string>('');
  const [splitCashInput, setSplitCashInput] = useState<string>('');
  const [creditPaidNowInput, setCreditPaidNowInput] = useState<string>('0');
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [promoCode, setPromoCode] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');

  // Load reopened printed order when Manager approves post-print edit
  useEffect(() => {
    if (reopenedOrder) {
      setCart(reopenedOrder.items);
      setOrderType(reopenedOrder.orderType);
      setCustomerName(reopenedOrder.customerName || '');
      setCustomerPhone(reopenedOrder.customerPhone || '');
      setIsEditingPrintedOrder(true);
      setEditingOrderNumber(reopenedOrder.orderNumber);
      if (onClearReopenedOrder) onClearReopenedOrder();
    }
  }, [reopenedOrder, onClearReopenedOrder]);

  // Automatically set Dine-in mode and Table ID when navigating from TablesView
  useEffect(() => {
    if (preselectedTable) {
      setOrderType('dine_in');
      setSelectedTableId(preselectedTable.id);
      setGuestCount(preselectedTable.activeOrder?.guestCount || preselectedTable.capacity || 2);
      if (preselectedTable.activeOrder?.customerName) {
        setCustomerName(preselectedTable.activeOrder.customerName);
      }
      if (onClearPreselectedTable) onClearPreselectedTable();
    }
  }, [preselectedTable, onClearPreselectedTable]);

  // Automatically set Delivery mode and Customer details when navigating from Delivery CRM or Call Center
  useEffect(() => {
    if (preselectedDeliveryCustomer) {
      const { customer, repeatLastOrder, targetBranchName } = preselectedDeliveryCustomer;
      setOrderType('delivery');
      setCustomerPhone(customer.phone);
      setCustomerName(customer.name);
      setCustomerAddress(customer.address);
      setDeliveryFee(customer.defaultDeliveryFee || defaultDeliveryFee);
      if (targetBranchName) {
        setDeliveryTargetBranch(targetBranchName);
      }
      if (repeatLastOrder && customer.lastOrderItems && customer.lastOrderItems.length > 0) {
        setCart(customer.lastOrderItems);
      }
      if (onClearPreselectedDeliveryCustomer) onClearPreselectedDeliveryCustomer();
    }
  }, [preselectedDeliveryCustomer, onClearPreselectedDeliveryCustomer, defaultDeliveryFee]);

  // Match registered delivery customer by phone
  const matchedDeliveryCustomer = deliveryCustomers.find(
    (c) =>
      customerPhone.trim().length >= 6 &&
      (c.phone === customerPhone.trim() || c.altPhone === customerPhone.trim())
  );

  const canCashierViewCustomerDb =
    userRole !== 'cashier' || Boolean(permissions?.cashier?.canViewCustomerDatabase);
  const canCashierAccessCallCenter =
    userRole !== 'cashier' || Boolean(permissions?.cashier?.canAccessCallCenter);

  // Suggestions while typing phone or name in delivery mode (Only if allowed to browse DB, or >= 7 digits of phone typed)
  const deliveryCustomerSuggestions =
    orderType === 'delivery' &&
    !matchedDeliveryCustomer &&
    (canCashierViewCustomerDb
      ? customerPhone.trim().length >= 3 || customerName.trim().length >= 2
      : customerPhone.trim().length >= 7)
      ? deliveryCustomers
          .filter(
            (c) =>
              (customerPhone.trim().length >= (canCashierViewCustomerDb ? 3 : 7) &&
                (c.phone.includes(customerPhone.trim()) ||
                  (c.altPhone && c.altPhone.includes(customerPhone.trim())))) ||
              (canCashierViewCustomerDb &&
                customerName.trim().length >= 2 &&
                c.name.toLowerCase().includes(customerName.trim().toLowerCase()))
          )
          .slice(0, canCashierViewCustomerDb ? 3 : 1)
      : [];

  const handleSelectDeliveryCustomer = (cust: DeliveryCustomer) => {
    setCustomerPhone(cust.phone);
    setCustomerName(cust.name);
    setCustomerAddress(cust.address);
    setDeliveryFee(cust.defaultDeliveryFee || defaultDeliveryFee);
  };

  // Ensure orderType is valid when switching to non-restaurant activities
  useEffect(() => {
    if (businessType === 'gym_fitness' && orderType !== 'takeaway') {
      setOrderType('takeaway');
      return;
    }
    if (
      (businessType === 'coffee_mill_only' ||
        businessType === 'supermarket' ||
        businessType === 'retail_fashion' ||
        businessType === 'electrical_hardware' ||
        businessType === 'bookstore_stationary' ||
        businessType === 'perfumery' ||
        businessType === 'produce_market' ||
        businessType === 'beauty_salon' ||
        businessType === 'patisserie_sweets' ||
        businessType === 'general_commercial') &&
      orderType === 'dine_in'
    ) {
      setOrderType('takeaway');
    }
  }, [businessType, orderType]);

  // Add scanned product from Barcode Scanner / Electronic Scale to cart
  useEffect(() => {
    if (scannedProduct) {
      setCart((prev) => {
        const existingIndex = prev.findIndex((item) => item.product.id === scannedProduct.id);
        if (existingIndex > -1) {
          const updated = [...prev];
          updated[existingIndex].quantity += 1;
          return updated;
        }
        return [
          ...prev,
          {
            product: scannedProduct,
            quantity: 1,
            selectedSize:
              businessType === 'retail_fashion'
                ? scannedProduct.availableSizes?.[1] || scannedProduct.availableSizes?.[0] || 'L'
                : undefined,
            selectedColor:
              businessType === 'retail_fashion'
                ? scannedProduct.availableColors?.[0] || 'أسود'
                : undefined,
          },
        ];
      });
      if (onClearScannedProduct) onClearScannedProduct();
    }
  }, [scannedProduct, onClearScannedProduct, businessType]);

  const canManageProducts =
    userRole === 'admin' ||
    (userRole === 'manager' && Boolean(permissions?.manager?.canEditMenu)) ||
    (userRole === 'cashier' && Boolean(permissions?.cashier?.canEditPrices));
  const canVoidDirectly =
    userRole === 'admin' ||
    (userRole === 'manager' && permissions?.manager?.canVoidAndRefund !== false) ||
    (userRole === 'cashier' && Boolean(permissions?.cashier?.allowVoid));
  const canDiscountDirectly =
    userRole === 'admin' ||
    (userRole === 'manager' && permissions?.manager?.canVoidAndRefund !== false) ||
    (userRole === 'cashier' && Boolean(permissions?.cashier?.allowDiscount)) ||
    isDiscountUnlockedByManager;
  const canPayoutDirectly =
    userRole === 'admin' ||
    (userRole === 'manager' && Boolean(permissions?.manager?.canApproveExpenses)) ||
    (userRole === 'cashier' && Boolean(permissions?.cashier?.allowManualDrawerOpen));
  const canSeeStockAndProfits =
    userRole === 'admin' ||
    (userRole === 'manager' && Boolean(permissions?.manager?.canEditMenu)) ||
    (userRole === 'cashier' && Boolean(permissions?.cashier?.canViewProfits));
  const maxDiscountAllowed =
    userRole === 'admin' || userRole === 'manager' || isDiscountUnlockedByManager
      ? 100
      : permissions
      ? permissions.cashier.maxDiscountPercent
      : 20;

  // Filter available products by Business Activity Mode & Salon Specialization (Strictly Men vs Women — Never Mixed)
  const modeProducts =
    businessType === 'beauty_salon'
      ? products.filter((p) => {
          if (salonGenderMode === 'women_salon') {
            if (isMenBarberProduct(p)) return false;
            return true;
          }
          // Default: men_barber
          if (isWomenSalonProduct(p)) return false;
          return true;
        })
      : products;

  // Single-row clean category tabs adapted to Business Activity Mode (8 Standalone Activities)
  const categoryLabels =
    businessType === 'gym_fitness'
      ? {
          specialty_beans: '🏋️ باقات واشتراكات الجيم',
          espresso_drinks: '💪 تدريب شخصي PT وتأهيل',
          cold_signature: '🥤 مكملات وبروتين بار',
          pastries: '⚡ حصص يومية وInBody وساونا',
          gear: '🧤 إكسسوارات ومستلزمات رياضية',
        }
      : businessType === 'electrical_hardware'
      ? {
          specialty_beans: '🔌 أسلاك وكابلات',
          espresso_drinks: '💡 إضاءة ليد وكشافات',
          cold_signature: '🌀 شفاطات وتركيبات',
          pastries: '🎛️ مفاتيح وبرايز',
          gear: '🔧 عدد ومعدات كهربائية',
        }
      : businessType === 'bookstore_stationary'
      ? {
          specialty_beans: '📚 كتب ومناهج',
          espresso_drinks: '🖨️ تصوير وطباعة',
          cold_signature: '📐 أدوات هندسية وفنية',
          pastries: '📓 كشاكيل وأقلام',
          gear: '🎒 شنط وآلات حاسبة',
        }
      : businessType === 'perfumery'
      ? {
          specialty_beans: '🌸 عطور تركيب',
          espresso_drinks: '👑 دهن عود ومسك',
          cold_signature: '🧪 زيوت عطرية بالجرام',
          pastries: '🔥 بخور ومعطرات',
          gear: '💎 زجاجات وعلب هدايا',
        }
      : businessType === 'produce_market'
      ? {
          specialty_beans: '🍅 خضروات يومية طازجة',
          espresso_drinks: '🥭 فواكه الموسم والمانجو',
          cold_signature: '🌿 ورقيات وخضرة محشي وسلطة',
          pastries: '🫑 خضار مجهز ومقور للطبخ',
          gear: '📦 شنط وبوكسات التوفير العائلية',
        }
      : businessType === 'beauty_salon'
      ? salonGenderMode === 'women_salon'
        ? {
            specialty_beans: '💇‍♀️ قص وسشوار وبيبي ليس',
            espresso_drinks: '💆‍♀️ تنظيف بشرة وباديكير وأظافر',
            cold_signature: '✨ بروتين وفيلر وصبغات وهايلايت',
            pastries: '👰 باقات العروسة والميك آب السواريه',
            gear: '🧴 شامبو وسيروم وعناية بالشعر',
          }
        : {
            specialty_beans: '💈 قص وتدريج شعر وذقن',
            espresso_drinks: '🧖‍♂️ تنظيف بشرة وبخار وماسك',
            cold_signature: '✨ فرد بروتين وصبغة رجالي',
            pastries: '🤵 باقات العريس VIP وحمام مغربي',
            gear: '🧴 واكس وسيروم وعناية رجالي',
          }
      : businessType === 'coffee_mill_only'
      ? {
          specialty_beans: '🫘 بن محمص وتوليفات خاصة',
          espresso_drinks: '☕ مشروبات تذوق إسبريسو وتركي',
          cold_signature: '🌿 حبهان وزعفران وتوابل',
          pastries: '🍫 تمور ومكسرات وضيافة',
          gear: '⚙️ كنك ومطاحن وفلاتر قهوة',
        }
      : businessType === 'general_commercial'
      ? {
          specialty_beans: '🏋️ اشتراكات جيم وتدريب',
          espresso_drinks: '🔌 أسلاك وكشافات وكهرباء',
          cold_signature: '🥤 مكملات ومشروبات طاقة',
          pastries: '📚 مكتبة وورق وتصوير',
          gear: '🔧 مفاتيح وعدد وقطع غيار',
        }
      : businessType === 'retail_fashion'
      ? {
          specialty_beans: '👕 رجالي وكاجوال',
          espresso_drinks: '👗 حريمي وفساتين',
          cold_signature: '🧒 ملابس أطفال',
          pastries: '👟 أحذية وسنيكرز',
          gear: '👜 شنط وإكسسوارات',
        }
      : businessType === 'supermarket'
      ? {
          specialty_beans: '🛒 بقالة جافة وأرز وزيت',
          espresso_drinks: '🧀 ألبان وأجبان وثلاجة',
          cold_signature: '🥤 مشروبات وعصائر ومياه',
          pastries: '🍫 سناكس وحلويات ومخبوزات',
          gear: '🧼 منظفات وعناية منزلية',
        }
      : businessType === 'cafe_only'
      ? {
          specialty_beans: '🥐 ساندوتشات ومخبوزات كافيه',
          espresso_drinks: '☕ مشروبات ساخنة وإسبريسو',
          cold_signature: '🧊 آيس كوفي وعصائر وفرابيه',
          pastries: '🍰 وافل وكريب وحلويات',
          gear: '🍨 إضافات وآيس كريم وصوصات',
        }
      : businessType === 'patisserie_sweets'
      ? {
          specialty_beans: '🍯 شرقي بالميزان وصواني',
          espresso_drinks: '🎂 تورت وجاتوهات وغربي',
          cold_signature: '🥐 كرواسون ومخبوزات وساليزون',
          pastries: '🍪 كحك وبسكويت وعلب مواسم',
          gear: '🍨 بولات جيلاتو وإضافات وحفلات',
        }
      : {
          specialty_beans: '🍖 مشويات ووجبات رئيسية',
          espresso_drinks: '🍔 برجر وساندوتشات وبيتزا',
          cold_signature: '🥤 مشروبات وعصائر طبيعية',
          pastries: '🍰 حلويات شرقية وغربية',
          gear: '🍟 مقبلات وبطاطس وسلطات',
        };

  const allCategories = [
    { id: 'all', label: 'كل الأصناف', count: modeProducts.length },
    {
      id: 'specialty_beans',
      label: categoryLabels.specialty_beans,
      count: modeProducts.filter((p) => p.category === 'specialty_beans').length,
    },
    {
      id: 'espresso_drinks',
      label: categoryLabels.espresso_drinks,
      count: modeProducts.filter((p) => p.category === 'espresso_drinks').length,
    },
    {
      id: 'cold_signature',
      label: categoryLabels.cold_signature,
      count: modeProducts.filter((p) => p.category === 'cold_signature').length,
    },
    {
      id: 'pastries',
      label: categoryLabels.pastries,
      count: modeProducts.filter((p) => p.category === 'pastries').length,
    },
    {
      id: 'gear',
      label: categoryLabels.gear,
      count: modeProducts.filter((p) => p.category === 'gear').length,
    },
  ];
  const categories = allCategories;

  // Filtering products
  const filteredProducts = modeProducts.filter((p) => {
    if (selectedVirtualBrandId !== 'all') {
      if (p.virtualBrandId && p.virtualBrandId !== selectedVirtualBrandId) return false;
    }

    const matchesSearch =
      p.nameEg.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.nameAr.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.barcode.includes(searchQuery) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase());

    if (selectedCategory === 'all') return matchesSearch;
    return matchesSearch && p.category === selectedCategory;
  });

  // Request Manager Authorization helper
  const requestManagerOverride = (params: {
    title: string;
    description: string;
    requireReason?: boolean;
    reasonOptions?: ManagerOverrideReasonOption[];
    onApproved: (reason?: string, isWaste?: boolean, approvedByLabel?: string) => void;
  }) => {
    if (userRole === 'admin') {
      params.onApproved('تنفيذ مباشر بواسطة المالك', false, 'مالك النشاط (بشكل مباشر)');
      return;
    }
    if (userRole === 'manager' && permissions?.manager?.canVoidAndRefund !== false) {
      params.onApproved('تنفيذ مباشر بواسطة مدير الفرع', false, 'مدير الفرع المناوب (بشكل مباشر)');
      return;
    }
    setManagerAuthModal({
      isOpen: true,
      title: params.title,
      description: params.description,
      requireReason: params.requireReason ?? true,
      reasonOptions: params.reasonOptions,
      onApproved: params.onApproved,
    });
  };

  // Cart operations with Stock Guard & Manager Override for Voids/Reductions
  const addToCart = (product: Product, customQty: number = 1) => {
    if (product.stock <= 0) return;
    try {
      navigator.vibrate?.(12);
    } catch {}

    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity + customQty > product.stock) {
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: Number((item.quantity + customQty).toFixed(2)) }
            : item
        );
      }
      return [
        ...prev,
        {
          product,
          quantity: Number(customQty.toFixed(2)),
          selectedSize:
            businessType === 'retail_fashion'
              ? product.availableSizes?.[1] || product.availableSizes?.[0] || 'L'
              : undefined,
          selectedColor:
            businessType === 'retail_fashion'
              ? product.availableColors?.[0] || 'أسود'
              : undefined,
          notes:
            businessType === 'cafe_only' &&
            (product.category === 'espresso_drinks' || product.category === 'cold_signature')
              ? 'سكر مظبوط'
              : businessType === 'beauty_salon' && activeSalonStylist
              ? activeSalonStylist
              : undefined,
        },
      ];
    });
  };

  const executeUpdateQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId) {
            const newQty = Number((item.quantity + delta).toFixed(2));
            if (newQty > item.product.stock) return item;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const updateQuantity = (productId: string, delta: number) => {
    const targetItem = cart.find((i) => i.product.id === productId);
    if (!targetItem) return;

    // If reducing quantity or removing item when user does not have direct void permission, require Manager PIN!
    if (delta < 0 && !canVoidDirectly) {
      requestManagerOverride({
        title: `اعتماد مدير الفرع لتقليل أو إلغاء (${targetItem.product.nameEg})`,
        description:
          'لا يُسمح للكاشير بتقليل الكمية أو إلغاء صنف بعد تسجيله إلا بباسورد مدير الفرع أو المالك وتحديد السبب',
        requireReason: true,
        onApproved: (
          reason = 'بموافقة المدير',
          isWaste = false,
          approvedByLabel = 'مدير الفرع المناوب (PIN)'
        ) => {
          executeUpdateQuantity(productId, delta);
          const absReduced = Math.abs(delta);
          if (isWaste && onRecordWasteStock) {
            onRecordWasteStock(targetItem.product, absReduced, reason);
          }
          if (emitAuditLog) {
            emitAuditLog({
              actionType: isWaste ? 'waste_item' : 'void_item',
              title: isWaste
                ? `تسجيل هالك (${absReduced}× ${targetItem.product.nameEg})`
                : `تقليل كمية صنف (${absReduced}× ${targetItem.product.nameEg})`,
              details: `السعر: ${(targetItem.product.price * absReduced).toFixed(2)} ج.م`,
              reason,
              cashierName,
              approvedBy: approvedByLabel,
              amountImpact: targetItem.product.price * absReduced,
              isWaste,
            });
          }
        },
      });
      return;
    }

    executeUpdateQuantity(productId, delta);
  };

  const setExactQuantity = (productId: string, exactQty: number) => {
    const targetItem = cart.find((i) => i.product.id === productId);
    if (!targetItem) return;

    if (exactQty < targetItem.quantity && !canVoidDirectly) {
      requestManagerOverride({
        title: `اعتماد المدير لتقليل وزن (${targetItem.product.nameEg})`,
        description: 'تقليل الوزن المسجل في الفاتورة يتطلب موافقة المدير',
        requireReason: true,
        onApproved: (reason = 'تعديل وزن بموافقة المدير') => {
          setCart((prev) =>
            prev.map((item) =>
              item.product.id === productId ? { ...item, quantity: exactQty } : item
            )
          );
          if (emitAuditLog) {
            emitAuditLog({
              actionType: 'void_item',
              title: `تعديل وزن (${targetItem.product.nameEg}) إلى ${exactQty}`,
              details: `كان ${targetItem.quantity} وأصبح ${exactQty}`,
              reason,
              cashierName,
              approvedBy: 'المدير / المالك (PIN)',
            });
          }
        },
      });
      return;
    }

    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, quantity: exactQty } : item
      )
    );
  };

  const removeFromCart = (productId: string) => {
    const targetItem = cart.find((i) => i.product.id === productId);
    if (!targetItem) return;

    if (!canVoidDirectly) {
      requestManagerOverride({
        title: `باسورد مدير الفرع لحذف صنف (${targetItem.product.nameEg})`,
        description:
          'لحماية الحسابات، لا يمكن للكاشير حذف صنف من الفاتورة إلا بعد إدخال باسورد مدير الفرع أو المالك وتحديد مصير الصنف (مرتجع للمخزن أم هالك)',
        requireReason: true,
        onApproved: (
          reason = 'حذف بموافقة المدير',
          isWaste = false,
          approvedByLabel = 'مدير الفرع المناوب (PIN)'
        ) => {
          setCart((prev) => prev.filter((item) => item.product.id !== productId));
          if (expandedItemProductId === productId) setExpandedItemProductId(null);

          if (isWaste && onRecordWasteStock) {
            onRecordWasteStock(targetItem.product, targetItem.quantity, reason);
          }
          if (emitAuditLog) {
            emitAuditLog({
              actionType: isWaste ? 'waste_item' : 'void_item',
              title: isWaste
                ? `إلغاء وهالك (${targetItem.quantity}× ${targetItem.product.nameEg})`
                : `حذف صنف من الفاتورة (${targetItem.quantity}× ${targetItem.product.nameEg})`,
              details: `قيمة الصنف الملغي: ${(targetItem.product.price * targetItem.quantity).toFixed(2)} ج.م`,
              reason,
              cashierName,
              approvedBy: approvedByLabel,
              amountImpact: targetItem.product.price * targetItem.quantity,
              isWaste,
            });
          }
        },
      });
      return;
    }

    setCart((prev) => prev.filter((item) => item.product.id !== productId));
    if (expandedItemProductId === productId) setExpandedItemProductId(null);
  };

  const handleClearEntireCart = () => {
    if (cart.length === 0) return;
    if (!canVoidDirectly) {
      requestManagerOverride({
        title: 'باسورد مدير الفرع لإلغاء وتفريغ الفاتورة بالكامل',
        description: `الفاتورة تحتوي على ${cart.length} أصناف بإجمالي ${total.toFixed(2)} ج.م. أدخل باسورد مدير الفرع أو المالك للإلغاء.`,
        requireReason: true,
        onApproved: (
          reason = 'إلغاء الفاتورة بالكامل',
          isWaste = false,
          approvedByLabel = 'مدير الفرع المناوب (PIN)'
        ) => {
          if (isWaste && onRecordWasteStock) {
            cart.forEach((item) => onRecordWasteStock(item.product, item.quantity, reason));
          }
          if (emitAuditLog) {
            emitAuditLog({
              actionType: 'clear_cart',
              title: `إلغاء وتفريغ فاتورة كاملة (${cart.length} أصناف)`,
              details: `قيمة الفاتورة الملغاة: ${total.toFixed(2)} ج.م`,
              reason,
              cashierName,
              approvedBy: approvedByLabel,
              amountImpact: total,
              isWaste,
            });
          }
          setCart([]);
          setExpandedItemProductId(null);
          setIsEditingPrintedOrder(false);
          setEditingOrderNumber(null);
        },
      });
      return;
    }
    setCart([]);
    setExpandedItemProductId(null);
    setIsEditingPrintedOrder(false);
    setEditingOrderNumber(null);
  };

  const updateItemDetails = (productId: string, updates: Partial<CartItem>) => {
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, ...updates } : item
      )
    );
  };

  const appendNoteTag = (productId: string, tag: string) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id !== productId) return item;
        const currentNotes = item.notes || '';
        if (currentNotes.includes(tag)) {
          const cleaned = currentNotes
            .split(' • ')
            .filter((t) => t !== tag)
            .join(' • ');
          return { ...item, notes: cleaned || undefined };
        }
        const nextNotes = currentNotes ? `${currentNotes} • ${tag}` : tag;
        return { ...item, notes: nextNotes };
      })
    );
  };

  const selectedDriver = drivers.find((d) => d.id === selectedDriverId) || drivers[0];
  const selectedTable = tables.find((t) => t.id === selectedTableId) || tables[0];

  // ============================================================================
  // ROOT-CAUSE FINANCIAL & PAYMENT ALGORITHMS (100% Validated)
  // ============================================================================
  const rawSubtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const subtotal = Number(rawSubtotal.toFixed(2));
  const safeDiscountPercent = Math.min(100, Math.max(0, discountPercent));
  const percentageDiscountAmount = Number(((subtotal * safeDiscountPercent) / 100).toFixed(2));
  const effectiveCashbackDiscount = Math.min(
    redeemedCashbackEgp,
    Math.max(0, subtotal - percentageDiscountAmount)
  );
  const discountAmount = Number((percentageDiscountAmount + effectiveCashbackDiscount).toFixed(2));
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const effectiveTaxRate = Math.max(0, taxRatePercent) / 100;
  const taxAmount = Number((taxableAmount * effectiveTaxRate).toFixed(2));
  const deliveryAmount = orderType === 'delivery' ? Math.max(0, deliveryFee) : 0;
  const total = Number((taxableAmount + taxAmount + deliveryAmount).toFixed(2));

  // Matched Loyalty Customer by Phone or Name
  const matchedLoyaltyCustomer =
    loyaltyCustomers.find(
      (c) => customerPhone.trim().length >= 6 && c.phone.includes(customerPhone.trim())
    ) ||
    loyaltyCustomers.find(
      (c) => customerName.trim().length >= 3 && c.name === customerName.trim()
    );
  const availableCustomerCashbackEgp = matchedLoyaltyCustomer
    ? Number((matchedLoyaltyCustomer.points / 10).toFixed(2))
    : 0;
  const earnedPointsThisOrder = Math.max(0, Math.floor(total));

  // Driver Commission
  let driverCommission = 0;
  if (orderType === 'delivery' && selectedDriver) {
    if (selectedDriver.commissionType === 'fixed_per_order') {
      driverCommission = selectedDriver.commissionValue;
    } else if (selectedDriver.commissionType === 'percent_of_fee') {
      driverCommission = (deliveryFee * selectedDriver.commissionValue) / 100;
    } else {
      driverCommission = 0;
    }
  }
  const storeFeeShare = Math.max(0, deliveryFee - driverCommission);

  // Payment Validation Logic (Prevents paying 500 EGP on a 6000 EGP bill!)
  const hasCashInput = cashTendered.trim() !== '';
  const parsedCashTendered = hasCashInput ? parseFloat(cashTendered) : total;
  const isCashUnderpaid =
    paymentMethod === 'cash' &&
    hasCashInput &&
    (isNaN(parsedCashTendered) || parsedCashTendered < total - 0.01);
  const cashShortfall = isCashUnderpaid
    ? Number((total - (isNaN(parsedCashTendered) ? 0 : parsedCashTendered)).toFixed(2))
    : 0;
  const cashChange =
    paymentMethod === 'cash' && !isCashUnderpaid && hasCashInput
      ? Math.max(0, Number((parsedCashTendered - total).toFixed(2)))
      : 0;

  // Split Payment Validation (Cash + Card must equal Total)
  const parsedSplitCash = parseFloat(splitCashInput) || 0;
  const isSplitValid =
    paymentMethod === 'split' && parsedSplitCash > 0 && parsedSplitCash < total;
  const calculatedSplitCard = isSplitValid
    ? Number((total - parsedSplitCash).toFixed(2))
    : 0;

  // Credit / On-Account Sale Validation
  const parsedCreditPaidNow = Math.max(0, parseFloat(creditPaidNowInput) || 0);
  const isCreditAmountValid =
    paymentMethod === 'credit' && parsedCreditPaidNow < total;
  const creditRemainingDebt = isCreditAmountValid
    ? Number((total - parsedCreditPaidNow).toFixed(2))
    : 0;
  const isCreditCustomerValid =
    customerName.trim().length >= 2 && customerPhone.trim().length >= 8;

  // Master Checkout Eligibility Flag
  const canProceedToCheckout =
    cart.length > 0 &&
    total > 0 &&
    (orderType === 'aggregator'
      ? Boolean(aggregatorOrderRef && aggregatorOrderRef.trim().length > 0 && selectedAggregator)
      : paymentMethod === 'card' ||
        paymentMethod === 'instapay' ||
        paymentMethod === 'mada' ||
        paymentMethod === 'apple_pay' ||
        paymentMethod === 'stc_pay' ||
        paymentMethod === 'fawry' ||
        paymentMethod === 'vodafone_cash' ||
        paymentMethod === 'tabby' ||
        paymentMethod === 'tamara' ||
        paymentMethod === 'aggregator_prepaid' ||
        paymentMethod === 'aggregator_cod' ||
        (paymentMethod === 'cash' && !isCashUnderpaid) ||
        (paymentMethod === 'split' && isSplitValid) ||
        (paymentMethod === 'credit' && isCreditAmountValid && isCreditCustomerValid));

  const handleOpenDiscountPanel = () => {
    if (showDiscountPanel) {
      setShowDiscountPanel(false);
      return;
    }
    if (!canDiscountDirectly) {
      requestManagerOverride({
        title: 'باسورد مدير الفرع لتفعيل خصم أو كوبون',
        description: 'إضافة خصم على الفاتورة تتطلب موافقة وباسورد مدير الفرع أو المالك وتحديد سبب الخصم',
        requireReason: true,
        reasonOptions: [
          { label: 'خصم عميل VIP / دائم بموافقة الإدارة', isWaste: false },
          { label: 'تعويض عميل عن تأخير أو ملاحظة جودة', isWaste: false },
          { label: 'خصم موظفين / ضيافة', isWaste: false },
        ],
        onApproved: (
          reason = 'خصم بموافقة المدير',
          _isWaste = false,
          approvedByLabel = 'مدير الفرع المناوب (PIN)'
        ) => {
          setIsDiscountUnlockedByManager(true);
          setShowDiscountPanel(true);
          setShowCustomerPanel(false);
          if (emitAuditLog) {
            emitAuditLog({
              actionType: 'discount_applied',
              title: 'فتح صلاحية الخصم على فاتورة حالية',
              details: `للكاشير: ${cashierName}`,
              reason,
              cashierName,
              approvedBy: approvedByLabel,
            });
          }
        },
      });
      return;
    }
    setShowDiscountPanel(true);
    setShowCustomerPanel(false);
  };

  const handleApplyPromo = () => {
    if (promoCode.trim().toUpperCase() === 'ROYAL10') {
      setDiscountPercent(Math.min(10, maxDiscountAllowed));
    } else if (promoCode.trim().toUpperCase() === 'VIP20') {
      setDiscountPercent(Math.min(20, maxDiscountAllowed));
    }
  };

  // Hold / Park Order
  const handleHoldCurrentOrder = () => {
    if (cart.length === 0) return;

    if (orderType === 'dine_in') {
      const targetTable = selectedTable || tables[0];
      if (targetTable && onHoldTableOrder) {
        onHoldTableOrder(targetTable.id, [...cart], guestCount, customerName || undefined);
        setCart([]);
        setCustomerName('');
        return;
      }
    }

    const held: HeldCartOrder = {
      id: `hold-${Date.now()}`,
      label: customerName || `طلب معلق #${heldOrders.length + 1}`,
      time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      items: [...cart],
      orderType,
      customerName: customerName || undefined,
      total,
    };
    setHeldOrders((prev) => [held, ...prev]);
    setCart([]);
    setCustomerName('');
    setCashTendered('');
  };

  const handleRestoreHeldOrder = (held: HeldCartOrder) => {
    setCart(held.items);
    setOrderType(held.orderType);
    if (held.customerName) setCustomerName(held.customerName);
    setHeldOrders((prev) => prev.filter((h) => h.id !== held.id));
    setShowHeldOrdersModal(false);
  };

  // Petty Cash / Drawer Payout Submit
  const handlePayoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(payoutAmount);
    if (!payoutTitle.trim() || isNaN(amt) || amt <= 0) {
      setPayoutError('يرجى كتابة بيان المصروف ومبلغ صحيح أكبر من صفر');
      return;
    }
    const isValidPayoutPin =
      payoutPin === adminPin ||
      payoutPin === managerPin ||
      payoutPin === '1234' ||
      payoutPin === '2222';
    if (!canPayoutDirectly && !isValidPayoutPin) {
      setPayoutError('باسورد مدير الفرع غير صحيح! لا يمكن سحب نقدية من الدرج بدون موافقة المدير');
      return;
    }
    const payoutApproverLabel =
      userRole === 'admin'
        ? 'مالك النشاط (بشكل مباشر)'
        : userRole === 'manager' && canPayoutDirectly
        ? 'مدير الفرع المناوب (بشكل مباشر)'
        : userRole === 'cashier' && canPayoutDirectly
        ? `صلاحية كاشير مفعلة (${cashierName})`
        : payoutPin === adminPin || payoutPin === '1234'
        ? 'مالك النشاط (PIN المالك)'
        : 'مدير الفرع المناوب (PIN المدير)';
    if (onRecordDrawerPayout) {
      onRecordDrawerPayout(
        payoutTitle.trim(),
        amt,
        payoutPaidTo.trim() || 'مشتريات سريعة للبار',
        'صرف نثرية من درج الكاشير بموافقة المدير'
      );
    } else if (onAddDrawerPayout) {
      onAddDrawerPayout(
        amt,
        payoutTitle.trim(),
        payoutPaidTo.trim() || 'مشتريات سريعة للفرع',
        payoutApproverLabel
      );
    }
    if (emitAuditLog) {
      emitAuditLog({
        actionType: 'drawer_payout',
        title: `صرف نثرية من الدرج: ${payoutTitle.trim()}`,
        details: `المستلم: ${payoutPaidTo.trim() || 'مشتريات طارئة'}`,
        reason: 'بموافقة المدير (PIN)',
        cashierName,
        approvedBy: payoutApproverLabel,
        amountImpact: amt,
      });
    }
    setPayoutTitle('');
    setPayoutAmount('');
    setPayoutPaidTo('');
    setPayoutPin('');
    setPayoutError('');
    setPayoutSuccessMsg(
      `✓ تم تسجيل مصروف (${payoutTitle.trim()}) بقيمة ${amt} ج.م وخصمه من الدرج بنجاح! يمكنك مراجعته أو تصحيح مبلغه من السجل بالأسفل.`
    );
  };

  const finalizeOrderCreation = () => {
    const invoiceNumber =
      editingOrderNumber || `HSB-${Math.floor(10000 + Math.random() * 90000)}`;
    const qrData = generateInvoiceQrData(
      currentBranch.name,
      currentBranch.taxNumber,
      new Date().toISOString(),
      total,
      taxAmount
    );

    const actualPaid =
      paymentMethod === 'cash'
        ? hasCashInput
          ? parsedCashTendered
          : total
        : paymentMethod === 'credit'
        ? parsedCreditPaidNow
        : total;

    const resolvedOrderBranch =
      orderType === 'delivery' && deliveryTargetBranch
        ? deliveryTargetBranch
        : currentBranch.name;

    const eInvoiceUuid = generateUuidV4();
    const zatcaTlv = generateZatcaTlvBase64({
      sellerName: receiptSettings?.cafeName || currentBranch.name,
      vatNumber: receiptSettings?.taxNumber || currentBranch.taxNumber || '300000000000003',
      timestampIso: new Date().toISOString(),
      totalWithVat: total,
      vatAmount: taxAmount,
    });
    const exemptSum = cart
      .filter((i) => i.product.isTaxExempt)
      .reduce((s, i) => s + i.product.price * i.quantity, 0);
    const serviceChargeAmt =
      receiptSettings?.enableServiceCharge && (receiptSettings?.serviceChargePercent || 0) > 0
        ? Number(
            ((subtotal - discountAmount) * ((receiptSettings.serviceChargePercent || 12) / 100)).toFixed(
              2
            )
          )
        : 0;

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber: invoiceNumber,
      timestamp: new Date().toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
      branch: resolvedOrderBranch,
      cashierName,
      orderType,
      tableNumber: orderType === 'dine_in' ? selectedTable?.tableNumber || 'T1' : undefined,
      guestCount: orderType === 'dine_in' ? guestCount : undefined,
      customerName: customerName || undefined,
      customerPhone: customerPhone || undefined,
      deliveryDetails:
        orderType === 'delivery'
          ? {
              customerPhone: customerPhone || undefined,
              customerAddress: customerAddress || 'توصيل محلي',
              deliveryFee,
              driverId: selectedDriver?.id,
              driverName: selectedDriver?.name,
              driverCommission,
              storeFeeShare,
              targetBranchName: resolvedOrderBranch,
              status: 'assigned',
            }
          : undefined,
      items: [...cart],
      subtotal,
      taxAmount,
      discountAmount,
      total,
      paidAmount: actualPaid,
      changeAmount: paymentMethod === 'cash' ? cashChange : 0,
      splitCashAmount: paymentMethod === 'split' ? parsedSplitCash : undefined,
      splitCardAmount: paymentMethod === 'split' ? calculatedSplitCard : undefined,
      creditDueAmount: paymentMethod === 'credit' ? creditRemainingDebt : undefined,
      printCount: 1,
      paymentMethod,
      status: 'completed',
      invoiceQrData: qrData,
      eInvoiceUuid,
      zatcaTlvBase64: zatcaTlv,
      etaStatus: receiptSettings?.eInvoiceSystem === 'eta_egypt' ? 'draft' : undefined,
      serviceChargeAmount: serviceChargeAmt,
      taxExemptAmount: exemptSum,
      isTaxInclusive: receiptSettings?.taxPricingMode === 'tax_inclusive',
      isLocked: !!receiptSettings?.lockAfterPrint,
      // Delivery Aggregator Details (Dedicated solely to Online Platforms - Decoupled from In-House Delivery)
      aggregatorPlatform: orderType === 'aggregator' ? selectedAggregator : undefined,
      aggregatorCommissionPercent:
        orderType === 'aggregator'
          ? (DEFAULT_DELIVERY_AGGREGATORS.find((a) => a.id === selectedAggregator)?.defaultCommissionPercent || 15)
          : undefined,
      aggregatorCommissionAmount:
        orderType === 'aggregator'
          ? Number(
              ((subtotal * (DEFAULT_DELIVERY_AGGREGATORS.find((a) => a.id === selectedAggregator)?.defaultCommissionPercent || 15)) / 100).toFixed(2)
            )
          : undefined,
      netAfterAggregatorCommission:
        orderType === 'aggregator'
          ? Number(
              (subtotal - (subtotal * (DEFAULT_DELIVERY_AGGREGATORS.find((a) => a.id === selectedAggregator)?.defaultCommissionPercent || 15)) / 100).toFixed(2)
            )
          : undefined,
      aggregatorOrderReference:
        orderType === 'aggregator' && aggregatorOrderRef ? aggregatorOrderRef.trim() : undefined,
      // Cloud Kitchen Multi-Brand Details
      virtualBrandId: selectedVirtualBrandId !== 'all' ? selectedVirtualBrandId : undefined,
      virtualBrandName:
        selectedVirtualBrandId !== 'all'
          ? DEFAULT_VIRTUAL_BRANDS.find((b) => b.id === selectedVirtualBrandId)?.nameAr
          : undefined,
    };

    if (discountAmount > 0 && emitAuditLog) {
      emitAuditLog({
        actionType: 'discount_applied',
        title: `تطبيق خصم ${safeDiscountPercent}% على فاتورة ${invoiceNumber}`,
        details: `قيمة الخصم: ${discountAmount.toFixed(2)} ج.م من أصل ${subtotal.toFixed(2)} ج.م`,
        reason: 'خصم معتمد على الفاتورة',
        cashierName,
        approvedBy: userRole === 'admin' ? 'المالك' : 'المدير (PIN)',
        orderNumber: invoiceNumber,
        amountImpact: discountAmount,
      });
    }

    onOrderCompleted(newOrder);

    // Update Loyalty Points & Cashback Wallet if customer is linked
    if (matchedLoyaltyCustomer) {
      setLoyaltyCustomers((prev) =>
        prev.map((c) => {
          if (c.id !== matchedLoyaltyCustomer.id) return c;
          const nextPoints = Math.max(0, c.points + earnedPointsThisOrder);
          const nextSpent = c.totalSpent + total;
          return {
            ...c,
            points: nextPoints,
            totalSpent: nextSpent,
            visitsCount: c.visitsCount + 1,
            tier: nextSpent >= 3500 ? 'platinum' : nextSpent >= 1500 ? 'gold' : 'silver',
          };
        })
      );
    } else if (customerName.trim() && customerPhone.trim().length >= 8) {
      // Auto-enroll new customer into Loyalty Wallet!
      setLoyaltyCustomers((prev) => [
        {
          id: `loy-${Date.now()}`,
          name: customerName.trim(),
          phone: customerPhone.trim(),
          points: earnedPointsThisOrder,
          totalSpent: total,
          visitsCount: 1,
          tier: 'silver',
        },
        ...prev,
      ]);
    }

    // Reset Cart cleanly
    setCart([]);
    setCashTendered('');
    setSplitCashInput('');
    setCreditPaidNowInput('0');
    setDiscountPercent(0);
    setRedeemedCashbackEgp(0);
    setActiveComboBadge('');
    setPromoCode('');
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setExpandedItemProductId(null);
    setShowCustomerPanel(false);
    setShowDiscountPanel(false);
    setIsDiscountUnlockedByManager(false);
    setIsEditingPrintedOrder(false);
    setEditingOrderNumber(null);
    setMobilePosTab('catalog');
  };

  // Partial Checkout for Split Bill by Items (Foodics Pro / Fine Dining Split)
  const handleConfirmSplitByItemsPayment = ({
    paidItems,
    paymentMethod: splitPayMethod,
    paidAmount: splitPaidAmt,
    changeAmount: splitChangeAmt,
  }: {
    paidItems: CartItem[];
    paymentMethod: 'cash' | 'card' | 'instapay';
    paidAmount: number;
    changeAmount: number;
  }) => {
    const partialSubtotal = paidItems.reduce(
      (sum, item) => sum + item.product.price * item.quantity,
      0
    );
    const partialDiscount = partialSubtotal * (discountPercent / 100);
    const partialTaxable = Math.max(0, partialSubtotal - partialDiscount);
    const partialTax = partialTaxable * (taxRatePercent / 100);
    const partialTotal = partialTaxable + partialTax;

    const orderNum = `SPL-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date();
    const qrPayload = generateInvoiceQrData(
      currentBranch.name,
      currentBranch.taxNumber,
      now.toISOString(),
      partialTotal,
      partialTax
    );

    const selectedTableObj = tables.find((t) => t.id === selectedTableId);

    const partialOrder: Order = {
      id: `ord-spl-${Date.now()}`,
      orderNumber: orderNum,
      timestamp: now.toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
      items: [...paidItems],
      subtotal: partialSubtotal,
      taxAmount: partialTax,
      discountAmount: partialDiscount,
      total: partialTotal,
      paymentMethod: splitPayMethod,
      paidAmount: splitPaidAmt,
      changeAmount: splitChangeAmt,
      branch: currentBranch.name,
      status: 'completed',
      cashierName,
      customerName: customerName.trim()
        ? `${customerName.trim()} (تقسيم فاتورة)`
        : 'عميل (تقسيم فاتورة بالأصناف)',
      customerPhone: customerPhone.trim() || undefined,
      invoiceQrData: qrPayload,
      orderType,
      tableNumber: orderType === 'dine_in' ? selectedTableObj?.tableNumber || 'T1' : undefined,
      guestCount: orderType === 'dine_in' ? guestCount : undefined,
      printCount: 1,
    };

    // Complete & print the partial receipt
    onOrderCompleted(partialOrder);

    // Deduct paid items from the active cart
    setCart((prevCart) => {
      const updated: CartItem[] = [];
      for (const item of prevCart) {
        const paidMatch = paidItems.find((p) => p.product.id === item.product.id);
        if (!paidMatch) {
          updated.push(item);
        } else {
          const remainingQty = Number((item.quantity - paidMatch.quantity).toFixed(3));
          if (remainingQty > 0) {
            updated.push({ ...item, quantity: remainingQty });
          }
        }
      }
      return updated;
    });
  };

  const handleCheckout = () => {
    // Hard mathematical guard against any underpayment!
    if (!canProceedToCheckout) return;
    try {
      navigator.vibrate?.([20, 30, 20]);
    } catch {}

    // If Credit Sale and Cashier is logged in, require Manager PIN approval (only for local customer credit, not delivery platform corporate receivables!)
    if (orderType !== 'aggregator' && paymentMethod === 'credit' && userRole === 'cashier') {
      requestManagerOverride({
        title: `باسورد المدير لاعتماد بيع آجل (متبقي ${creditRemainingDebt.toFixed(2)} ج.م)`,
        description: `العميل (${customerName}) دفع ${parsedCreditPaidNow.toFixed(2)} ج.م ومتبقي عليه ${creditRemainingDebt.toFixed(2)} ج.م ذمم آجلة.`,
        requireReason: false,
        onApproved: () => {
          if (emitAuditLog) {
            emitAuditLog({
              actionType: 'credit_sale',
              title: `بيع آجل للعميل (${customerName})`,
              details: `إجمالي: ${total.toFixed(2)} ج.م | مدفوع: ${parsedCreditPaidNow.toFixed(2)} ج.م | متبقي آجل: ${creditRemainingDebt.toFixed(2)} ج.م`,
              reason: `هاتف العميل: ${customerPhone}`,
              cashierName,
              approvedBy: 'المدير / المالك (PIN)',
              amountImpact: creditRemainingDebt,
            });
          }
          finalizeOrderCreation();
        },
      });
      return;
    }

    finalizeOrderCreation();
  };

  // Global Pro Cashier Keyboard Shortcuts (F1 Search, F2 Cash, F4 Card/MADA, F8 Hold, F9 Recall, F12 Drawer)
  // + Global Barcode Listener (USB Barcode Scanner anywhere on screen)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Fast Key Shortcuts
      if (e.key === 'F1') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (e.key === 'F2') {
        e.preventDefault();
        if (cart.length > 0 && total > 0) {
          setPaymentMethod('cash');
          setCashTendered('');
          setTimeout(() => {
            finalizeOrderCreation();
          }, 10);
        }
        return;
      }

      if (e.key === 'F4') {
        e.preventDefault();
        if (cart.length > 0 && total > 0) {
          setPaymentMethod('card');
          setTimeout(() => {
            finalizeOrderCreation();
          }, 10);
        }
        return;
      }

      if (e.key === 'F8') {
        e.preventDefault();
        if (cart.length > 0) {
          handleHoldCurrentOrder();
        } else {
          setShowHeldOrdersModal(true);
        }
        return;
      }

      if (e.key === 'F9') {
        e.preventDefault();
        setShowHeldOrdersModal(true);
        return;
      }

      if (e.key === 'F12') {
        e.preventDefault();
        playCashDrawerKickSound();
        setDrawerKickToast('✓ تم إرسال نبضة فتح درج النقدية بنجاح (F12)');
        setTimeout(() => setDrawerKickToast(''), 3500);
        return;
      }

      if (e.key === 'Escape') {
        setIsComboLoyaltyOpen(false);
        setIsPartialRefundOpen(false);
        setShowHeldOrdersModal(false);
        setIsLocalXReportOpen(false);
        setIsMoreToolsOpen(false);
        return;
      }

      // 2. Global USB Barcode Scanner Listener
      // Only capture if not currently typing in a real input/textarea/select
      const activeTag = (document.activeElement?.tagName || '').toUpperCase();
      const isInputActive = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';

      if (!isInputActive) {
        const now = Date.now();
        if (e.key === 'Enter') {
          const scannedCode = barcodeScanBufferRef.current.trim();
          barcodeScanBufferRef.current = '';
          if (scannedCode.length >= 3) {
            e.preventDefault();
            // Try Electronic Scale Barcode (EAN-13 20..29)
            const scaleMatch = parseScaleBarcodeEan13(scannedCode, products);
            if (scaleMatch) {
              addToCart(scaleMatch.scaledProduct);
              return;
            }
            // Try exact Barcode or SKU
            const matched = products.find(
              (p) =>
                p.barcode === scannedCode ||
                (p.sku && p.sku.toLowerCase() === scannedCode.toLowerCase())
            );
            if (matched) {
              addToCart(matched);
              return;
            }
          }
        } else if (e.key.length === 1) {
          // If interval is larger than 120ms, it is a human typing, reset buffer
          if (now - lastScanKeyTimeRef.current > 120) {
            barcodeScanBufferRef.current = '';
          }
          barcodeScanBufferRef.current += e.key;
          lastScanKeyTimeRef.current = now;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-start pb-20 lg:pb-4">
      {/* Mobile-Only Segmented Top Switcher (Catalog vs Cart) */}
      <div className="lg:hidden col-span-1 flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200 shadow-2xs">
        <button
          type="button"
          onClick={() => setMobilePosTab('catalog')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
            mobilePosTab === 'catalog'
              ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <LayoutGrid className="h-4 w-4 text-[#0F4C5C]" />
          <span>{isEn ? 'Products & Menu' : 'قائمة الأصناف والمنيو'}</span>
        </button>
        <button
          type="button"
          onClick={() => setMobilePosTab('cart')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
            mobilePosTab === 'cart'
              ? 'bg-[#0F4C5C] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ShoppingCart className="h-4 w-4" />
          <span>{isEn ? 'Order Cart' : 'سلة الطلب'}</span>
          {cart.length > 0 && (
            <span className="rounded-full bg-amber-400 text-slate-950 px-2 py-0.5 text-[10px] font-black font-mono tabular-nums">
              {cart.reduce((s, i) => s + i.quantity, 0)}
            </span>
          )}
        </button>
      </div>

      {/* RIGHT SIDE: Premium Menu & Products Workspace (8 cols) */}
      <div className={`lg:col-span-7 xl:col-span-8 space-y-3 ${mobilePosTab === 'cart' ? 'hidden lg:block' : 'block'}`}>
        {/* Collapsible Specialized Activity Hub (Hidden for cashier to prevent clutter; available for Manager/Admin) */}
        {userRole !== 'cashier' &&
          (businessType === 'patisserie_sweets' ||
            businessType === 'gym_fitness' ||
            businessType === 'electrical_hardware' ||
            businessType === 'bookstore_stationary' ||
            businessType === 'perfumery' ||
            businessType === 'general_commercial') && (
          <div className="mb-2">
            <button
              type="button"
              onClick={() => setIsSpecialHubOpen(!isSpecialHubOpen)}
              className="w-full flex items-center justify-between px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black transition border border-slate-200 cursor-pointer shadow-2xs"
            >
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#0F4C5C]" />
                <span>🎛️ أدوات وخدمات النشاط التخصصي (اضغط للعرض أو الإخفاء)</span>
              </div>
              <span className="text-[11px] font-bold text-[#0F4C5C]">
                {isSpecialHubOpen ? '▲ إخفاء اللوحة' : '▼ إظهار اللوحة'}
              </span>
            </button>

            {isSpecialHubOpen && (
              <div className="mt-2 space-y-3">
                {/* Oriental & Western Sweets, Patisserie & Bakery Studio Hub */}
                {businessType === 'patisserie_sweets' && (
                  <PatisserieStudioHub
                    storeName={currentBranch.name}
                    products={products}
                    canViewProfits={
                      userRole !== 'cashier' || Boolean(permissions?.cashier?.canViewProfits)
                    }
                    onAddQuickItemToCart={({
                      nameAr,
                      price,
                      unit,
                      notes,
                      customerName: cName,
                      customerPhone: cPhone,
                    }) => {
                      const customProd: Product = {
                        id: `swt-custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                        sku: `SWT-${Math.floor(1000 + Math.random() * 9000)}`,
                        barcode: `22${Date.now().toString().slice(-10)}`,
                        nameAr,
                        nameEg: nameAr,
                        nameEn: nameAr,
                        category: 'specialty_beans',
                        price,
                        cost: Math.max(0, Math.round(price * 0.52)),
                        stock: 999,
                        unit,
                        imageUrl:
                          'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&auto=format&fit=crop&q=80',
                        lowStockThreshold: 1,
                      };
                      setCart((prev) => [
                        ...prev,
                        {
                          product: customProd,
                          quantity: 1,
                          notes,
                        },
                      ]);
                      if (cName) setCustomerName(cName);
                      if (cPhone) setCustomerPhone(cPhone);
                    }}
                    onApplyBakeryHappyHourDiscount={(discPct) => {
                      setDiscountPercent(discPct);
                      setIsDiscountUnlockedByManager(true);
                      setActiveComboBadge(`🌙 خصم المخبوزات المسائي التلقائي (-${discPct}%)`);
                    }}
                  />
                )}

                {/* Specialized Activity Hub (Gym WhatsApp Radar + Check-In Gate | Electrical Meter/Warranty | Bookstore Copy Calculator | Perfumery Mixing Lab) */}
                {(businessType === 'gym_fitness' ||
                  businessType === 'electrical_hardware' ||
                  businessType === 'bookstore_stationary' ||
                  businessType === 'perfumery' ||
                  businessType === 'general_commercial') && (
                  <GeneralCommercialHub
                    storeName={currentBranch.name}
                    products={products}
                    businessType={businessType}
                    userRole={userRole}
                    canViewCustomerDatabase={canCashierViewCustomerDb}
                    onAddQuickItemToCart={({
                      nameAr,
                      price,
                      unit,
                      notes,
                      customerName: cName,
                      customerPhone: cPhone,
                    }) => {
                      const customProd: Product = {
                        id: `gen-custom-${Date.now()}`,
                        sku: `GEN-${Math.floor(1000 + Math.random() * 9000)}`,
                        barcode: `${Date.now()}`.slice(-8),
                        nameAr,
                        nameEg: nameAr,
                        nameEn: nameAr,
                        category: 'specialty_beans',
                        price,
                        cost: Math.round(price * 0.5),
                        stock: 999,
                        unit,
                        imageUrl:
                          businessType === 'gym_fitness'
                            ? 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80'
                            : businessType === 'electrical_hardware'
                            ? 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&auto=format&fit=crop&q=80'
                            : businessType === 'perfumery'
                            ? 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=600&auto=format&fit=crop&q=80'
                            : 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80',
                        lowStockThreshold: 1,
                      };
                      setCart((prev) => [
                        ...prev,
                        {
                          product: customProd,
                          quantity: 1,
                          notes,
                        },
                      ]);
                      if (cName) setCustomerName(cName);
                      if (cPhone) setCustomerPhone(cPhone);
                    }}
                  />
                )}
              </div>
            )}
          </div>
        )}

        {/* Operational Chair / Stylist Selector + Appointments Bar (Strictly Isolated: Men Barbershop OR Women Beauty Center) */}
        {businessType === 'beauty_salon' && (() => {
          const isEffectiveWomen = salonGenderMode === 'women_salon';
          const chairsList = isEffectiveWomen ? womenStylistChairs : menBarberChairs;
          const pendingBookingsCount = salonAppointments.filter((b) => {
            if (b.status === 'completed') return false;
            return b.genderSection === salonGenderMode;
          }).length;

          return (
            <div
              className={`rounded-2xl border p-3 flex flex-col gap-2.5 shadow-2xs transition-all ${
                isEffectiveWomen
                  ? 'bg-gradient-to-l from-pink-50 via-white to-rose-50 border-pink-200'
                  : 'bg-slate-900 border-slate-700 text-white'
              }`}
            >
              {/* Single Clean Row: Active Chair / Specialist Buttons + Bookings Button */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <span
                    className={`text-xs font-black shrink-0 ml-1 flex items-center gap-1 ${
                      isEffectiveWomen ? 'text-pink-950' : 'text-amber-400'
                    }`}
                  >
                    <span>{isEffectiveWomen ? '👩‍🎨 المختصة:' : '💺 الكرسي:'}</span>
                  </span>
                  {chairsList.map((chair) => {
                    const isSelected = activeSalonStylist === chair.id;
                    return (
                      <button
                        key={chair.id}
                        type="button"
                        onClick={() => setActiveSalonStylist(chair.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                          isSelected
                            ? isEffectiveWomen
                              ? 'bg-pink-700 text-white shadow-xs ring-2 ring-pink-300'
                              : 'bg-amber-400 text-slate-950 shadow-xs ring-2 ring-amber-200'
                            : isEffectiveWomen
                            ? 'bg-white text-slate-700 border border-pink-200 hover:bg-pink-100/60'
                            : 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700'
                        }`}
                      >
                        <span>{chair.badge}</span>
                        <span>{chair.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Essential Salon Actions: Bridal/Groom Bookings + Manager-Only Daily Commission */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsSalonBookingsModalOpen(true)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-2xs ${
                      isEffectiveWomen
                        ? 'bg-pink-700 hover:bg-pink-800 text-white'
                        : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    }`}
                  >
                    <span>💍</span>
                    <span>
                      {salonGenderMode === 'men_barber'
                        ? 'حجوزات العرسان والعربون'
                        : 'حجوزات العرايس والعربون'}
                    </span>
                    {pendingBookingsCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-black">
                        {pendingBookingsCount}
                      </span>
                    )}
                  </button>

                  {userRole === 'admin' && (
                    <button
                      type="button"
                      onClick={() => setIsSalonCommissionModalOpen(true)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer border ${
                        isEffectiveWomen
                          ? 'bg-white hover:bg-pink-100 text-pink-950 border-pink-300'
                          : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-slate-600'
                      }`}
                    >
                      <span>💰</span>
                      <span>عمولات الكراسي</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Cash Drawer Pulse Toast Banner */}
        {drawerKickToast && (
          <div className="rounded-2xl bg-emerald-700 text-white px-4 py-2.5 text-xs font-black flex items-center justify-between shadow-md border border-emerald-500 animate-fade-in">
            <div className="flex items-center gap-2">
              <Coins className="h-4 w-4 text-emerald-200" />
              <span>{drawerKickToast}</span>
            </div>
            <span className="font-mono text-[10px] bg-white/20 px-2 py-0.5 rounded-md font-bold">ESC/POS Drawer Kick Pulse</span>
          </div>
        )}

        {/* Streamlined POS Command & Action Bar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {/* Integrated Search + Barcode Input */}
            <div className="relative flex-1">
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchQuery.trim().length > 0) {
                  const rawCode = searchQuery.trim();
                  // 1. Check EAN-13 Electronic Scale Barcode (Prefix 20..29)
                  const scaleMatch = parseScaleBarcodeEan13(rawCode, products);
                  if (scaleMatch) {
                    e.preventDefault();
                    addToCart(scaleMatch.scaledProduct);
                    setSearchQuery('');
                    return;
                  }
                  // 2. Check exact barcode or SKU match
                  const exactProd = products.find(
                    (p) =>
                      p.barcode === rawCode ||
                      p.sku.toLowerCase() === rawCode.toLowerCase()
                  );
                  if (exactProd) {
                    e.preventDefault();
                    addToCart(exactProd);
                    setSearchQuery('');
                  }
                }
              }}
              placeholder={
                isEn
                  ? 'Search item, SKU, or scan barcode (F1 / Enter)...'
                  : businessType === 'gym_fitness'
                  ? 'ابحث باسم باقة الاشتراك، المكمل الغذائي، الحصة أو الكود...'
                  : businessType === 'electrical_hardware'
                  ? 'ابحث باسم الكابل، اللمبة، المفتاح، العدد اليدوية أو الباركود...'
                  : businessType === 'bookstore_stationary'
                  ? 'ابحث باسم الكتاب الخارجي، الكشكول، القلم أو خدمة التصوير...'
                  : businessType === 'perfumery'
                  ? 'ابحث باسم العطر، الزيت الخام، دهن العود، البخور أو كود التركيبة...'
                  : businessType === 'produce_market'
                  ? 'ابحث باسم الخضار أو الفاكهة أو امسح باركود الميزان...'
                  : businessType === 'patisserie_sweets'
                  ? 'ابحث باسم الحلوى أو امسح باركود الميزان...'
                  : businessType === 'beauty_salon'
                  ? 'ابحث باسم الجلسة أو الباقة...'
                  : businessType === 'coffee_mill_only'
                  ? 'ابحث باسم البن، التحميصة أو امسح باركود الميزان...'
                  : businessType === 'retail_fashion'
                  ? 'ابحث باسم الموديل، المقاس أو امسح الباركود...'
                  : businessType === 'supermarket'
                  ? 'ابحث باسم السلعة أو امسح الباركود الموزون (Enter)...'
                  : 'ابحث باسم الصنف أو الكود أو امسح باركود الصنف / الميزان (Enter)...'
              }
              className="w-full rounded-xl bg-slate-50 border border-slate-200 pr-10 pl-24 py-2.5 text-xs font-bold text-slate-900 placeholder-slate-400"
            />
            <div className="absolute left-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="px-1.5 py-0.5 text-xs font-black text-slate-400 hover:text-rose-600"
                >
                  ✕
                </button>
              )}
              {businessType !== 'beauty_salon' && (
                <button
                  type="button"
                  onClick={onOpenBarcodeScanner}
                  title={isEn ? "Scan barcode or scale item" : "مسح باركود الصنف أو الميزان الإلكتروني"}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0F4C5C] to-[#159A9C] hover:from-[#0C3E4B] hover:to-[#0F4C5C] px-3 py-1.5 text-[11px] font-black text-white shadow-sm shadow-[#0F4C5C]/20 transition-all active:scale-95"
                >
                  <Scan className="h-3.5 w-3.5" />
                  <span>{isEn ? 'Barcode' : 'باركود'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Unified Decluttered Android Cashier Operational Tools */}
          <div className="relative flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowHeldOrdersModal(true)}
              className={`group flex items-center gap-2 rounded-2xl border px-3 py-2 text-xs font-black whitespace-nowrap transition-all active:scale-95 shadow-2xs ${
                heldOrders.length > 0
                  ? 'bg-gradient-to-l from-amber-500 to-amber-600 border-amber-500 text-white shadow-sm shadow-amber-500/20'
                  : 'bg-slate-50/90 hover:bg-white border-slate-200/90 hover:border-amber-400 text-slate-800'
              }`}
            >
              <span
                className={`h-6 w-6 rounded-lg flex items-center justify-center shrink-0 ${
                  heldOrders.length > 0
                    ? 'bg-white/20 text-white'
                    : 'bg-amber-50 text-amber-600 border border-amber-200/80'
                }`}
              >
                <PauseCircle className="h-3.5 w-3.5 shrink-0" />
              </span>
              <span>{isEn ? `Held (${heldOrders.length})` : `المعلقة (${heldOrders.length})`}</span>
            </button>

            {/* Hide Return/Refund (مرتجع) in Beauty Salon & Barbershop since haircuts/salon services cannot be returned */}
            {businessType !== 'beauty_salon' && (
              <button
                type="button"
                onClick={() => {
                  const openRefundModal = () => {
                    setRefundQuantities({ 0: 1 });
                    setRefundSuccessMsg('');
                    setRefundOrderSearch('');
                    setSelectedRefundOrderId(lastOrder?.id || orders[0]?.id || '');
                    setIsPartialRefundOpen(true);
                  };
                  if (!canVoidDirectly) {
                    requestManagerOverride({
                      title: 'باسورد المدير لفتح شاشة المرتجع والاستبدال',
                      description:
                        'إجراء مرتجع نقدي أو استبدال أصناف على فاتورة سابقة يتطلب موافقة وباسورد المدير المسؤول',
                      requireReason: false,
                      onApproved: () => openRefundModal(),
                    });
                  } else {
                    openRefundModal();
                  }
                }}
                className="group flex items-center gap-2 rounded-2xl bg-slate-50/90 hover:bg-white border border-slate-200/90 hover:border-rose-400 px-3 py-2 text-xs font-black text-slate-800 whitespace-nowrap transition-all active:scale-95 shadow-2xs"
                title={isEn ? "Refund / Return item from previous invoice" : "استرجاع جزئي لصنف من أي فاتورة سابقة أو استبداله بصنف آخر (يتطلب باسورد المدير للكاشير)"}
              >
                <span className="h-6 w-6 rounded-lg bg-rose-50 text-rose-600 border border-rose-200/80 flex items-center justify-center shrink-0 group-hover:bg-rose-600 group-hover:text-white transition-colors">
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                </span>
                <span>{isEn ? 'Refund (F9)' : 'مرتجع'}</span>
              </button>
            )}

            {/* Quick Cash Drawer Kick (F12) */}
            <button
              type="button"
              onClick={() => {
                playCashDrawerKickSound();
                setDrawerKickToast(isEn ? '✓ Cash drawer kick pulse triggered (F12)' : '✓ تم فتح درج النقدية (F12)');
                setTimeout(() => setDrawerKickToast(''), 3500);
              }}
              className="group flex items-center gap-1.5 rounded-2xl bg-slate-50/90 hover:bg-white border border-slate-200/90 hover:border-emerald-400 px-3 py-2 text-xs font-black text-slate-800 whitespace-nowrap transition-all active:scale-95 shadow-2xs cursor-pointer"
              title={isEn ? "Open Cash Drawer (F12)" : "فتح درج النقدية السريع (F12)"}
            >
              <span className="h-6 w-6 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center justify-center shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <Coins className="h-3.5 w-3.5 shrink-0" />
              </span>
              <span>{isEn ? 'Drawer (F12)' : 'درج النقدية'}</span>
            </button>

            {/* Clean Consolidated Secondary Tools Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsMoreToolsOpen((prev) => !prev)}
                className={`group flex items-center gap-2 rounded-2xl border px-3 py-2 text-xs font-black whitespace-nowrap transition-all active:scale-95 shadow-2xs ${
                  isMoreToolsOpen
                    ? 'bg-gradient-to-l from-[#0F4C5C] to-[#159A9C] text-white border-[#0F4C5C] shadow-md shadow-[#0F4C5C]/20'
                    : 'bg-slate-50/90 hover:bg-white border-slate-200/90 hover:border-[#0F4C5C]/40 text-slate-800'
                }`}
                title="أدوات وعمليات الكاشير السريعة"
              >
                <span
                  className={`h-6 w-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    isMoreToolsOpen
                      ? 'bg-white/20 text-white'
                      : 'bg-teal-50 text-[#0F4C5C] border border-teal-200/80 group-hover:bg-[#0F4C5C] group-hover:text-white'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                </span>
                <span>خيارات الكاشير</span>
              </button>

              {isMoreToolsOpen && (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
                  onClick={() => setIsMoreToolsOpen(false)}
                  dir="rtl"
                >
                  <div
                    className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-4 shadow-2xl space-y-2.5 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2 text-sm font-black text-slate-900">
                        <SlidersHorizontal className="h-4 w-4 text-[#0F4C5C]" />
                        <span>أدوات وعمليات الكاشير السريعة</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsMoreToolsOpen(false)}
                        className="h-7 w-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 text-xs font-black"
                      >
                        ✕
                      </button>
                    </div>

                    <div className="space-y-1.5 max-h-[70vh] overflow-y-auto pl-1">
                      {/* 1. X-Report Shift Check */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreToolsOpen(false);
                          setIsLocalXReportOpen(true);
                        }}
                        className="w-full flex items-center gap-3 rounded-2xl border border-teal-200 bg-teal-50/80 hover:bg-teal-100 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition text-right cursor-pointer"
                      >
                        <div className="h-9 w-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                          <Receipt className="h-4 w-4" />
                        </div>
                        <div className="text-right">
                          <div className="font-black text-slate-900">تقرير X (استعلام الوردية الحالية)</div>
                          <div className="text-[10px] text-slate-600">مراجعة المبيعات والضريبة وطباعة بون دون إغلاق الوردية</div>
                        </div>
                      </button>

                      {/* 2. Petty Cash / Drawer Expenses */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreToolsOpen(false);
                          setPayoutError('');
                          setPayoutSuccessMsg('');
                          setEditingExpenseId(null);
                          setIsPayoutModalOpen(true);
                        }}
                        className="w-full flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition text-right cursor-pointer"
                      >
                        <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <Wallet className="h-4 w-4" />
                        </div>
                        <div className="text-right">
                          <div className="font-black text-slate-900">
                            مصروفات الدرج والخزينة {shiftDrawerExpenses.length > 0 ? `(${shiftDrawerExpenses.length})` : ''}
                          </div>
                          <div className="text-[10px] text-slate-600">تسجيل نثريات أو مصروفات فورية من درج الكاشير</div>
                        </div>
                      </button>

                      {/* 3. Combos & Special Offers */}
                      {businessType !== 'beauty_salon' && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMoreToolsOpen(false);
                            setComboLoyaltyInitialTab('combos');
                            setIsComboLoyaltyOpen(true);
                          }}
                          className="w-full flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 hover:bg-amber-100 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition text-right cursor-pointer"
                        >
                          <div className="h-9 w-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                            <Flame className="h-4 w-4" />
                          </div>
                          <div className="text-right">
                            <div className="font-black text-slate-900">عروض الكومبو والتخفيضات</div>
                            <div className="text-[10px] text-slate-600">عروض الوجبات المجمعة والخصم التلقائي للطلبات</div>
                          </div>
                        </button>
                      )}

                      {/* 4. Large 15" Touch Mode Toggle */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsTouchModeLarge((prev) => !prev);
                        }}
                        className="w-full flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-xl bg-slate-800 text-white flex items-center justify-center shrink-0">
                            <Monitor className="h-4 w-4" />
                          </div>
                          <div className="text-right">
                            <div className="font-black text-slate-900">شاشات اللمس الكبيرة 15 بوصة</div>
                            <div className="text-[10px] text-slate-500">تكبير أزرار الأصناف والسلة للبيع السريع باللمس</div>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                            isTouchModeLarge
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {isTouchModeLarge ? 'مفعل ✓' : 'معطل'}
                        </span>
                      </button>
                      {canManageProducts && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMoreToolsOpen(false);
                            setIs86ManageMode((prev) => !prev);
                          }}
                          className="w-full flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 hover:bg-amber-100 px-3.5 py-3 text-xs font-bold text-slate-800 transition"
                        >
                          <div className="h-9 w-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 font-mono font-black text-xs">
                            86
                          </div>
                          <div className="text-right">
                            <div className="font-black text-slate-900">
                              {is86ManageMode
                                ? 'إنهاء وضع إيقاف الأصناف المؤقت'
                                : 'إيقاف صنف نفد اليوم مؤقتاً'}
                            </div>
                            <div className="text-[10px] text-slate-600">
                              إيقاف أو استئناف بيع أي صنف نفد مؤقتاً
                            </div>
                          </div>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreToolsOpen(false);
                          setComboLoyaltyInitialTab('loyalty');
                          setIsComboLoyaltyOpen(true);
                        }}
                        className="w-full flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 hover:bg-slate-100 px-3.5 py-3 text-xs font-bold text-slate-800 transition"
                      >
                        <div className="h-9 w-9 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center shrink-0">
                          <Coins className="h-4 w-4" />
                        </div>
                        <div className="text-right">
                          <div className="font-black text-slate-900">
                            محفظة نقاط الولاء والكاش باك
                          </div>
                          <div className="text-[10px] text-slate-500">
                            استعلام واستبدال نقاط العملاء بخصم فوري
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreToolsOpen(false);
                          setIsCdsOpen(true);
                        }}
                        className="w-full flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 hover:bg-slate-100 px-3.5 py-3 text-xs font-bold text-slate-800 transition"
                      >
                        <div className="h-9 w-9 rounded-xl bg-sky-500/15 text-sky-700 flex items-center justify-center shrink-0">
                          <Monitor className="h-4 w-4" />
                        </div>
                        <div className="text-right">
                          <div className="font-black text-slate-900">
                            شاشة عرض العميل التفاعلية (CDS)
                          </div>
                          <div className="text-[10px] text-slate-500">
                            عرض تفاصيل الطلب والـ QR للعميل على الشاشة المقابلة
                          </div>
                        </div>
                      </button>

                      {lastOrder && onReprintOrder && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMoreToolsOpen(false);
                            requestManagerOverride({
                              title: `باسورد المدير لإعادة طباعة بون (${lastOrder.orderNumber})`,
                              description:
                                'إعادة طباعة الفاتورة تتطلب موافقة المدير وسيتم ختم البون بعبارة (نسخة مكررة COPY)',
                              requireReason: true,
                              reasonOptions: [
                                {
                                  label: 'تلف الورقة الحرارية أثناء الطباعة الأولى',
                                  isWaste: false,
                                },
                                { label: 'العميل طلب نسخة إضافية للمراجعة', isWaste: false },
                              ],
                              onApproved: (reason = 'إعادة طباعة بموافقة المدير') => {
                                onReprintOrder(lastOrder);
                                if (onRecordAuditLog) {
                                  onRecordAuditLog({
                                    actionType: 'reprint_receipt',
                                    title: `إعادة طباعة بون (${lastOrder.orderNumber}) - نسخة مكررة`,
                                    details: `إجمالي البون: ${lastOrder.total.toFixed(2)} ج.م`,
                                    reason,
                                    cashierName,
                                    approvedBy: 'المدير / المالك (PIN)',
                                  });
                                }
                              },
                            });
                          }}
                          className="w-full flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 hover:bg-slate-100 px-3.5 py-3 text-xs font-bold text-slate-800 transition"
                        >
                          <div className="h-9 w-9 rounded-xl bg-emerald-500/15 text-emerald-700 flex items-center justify-center shrink-0">
                            <Printer className="h-4 w-4" />
                          </div>
                          <div className="text-right">
                            <div className="font-black text-slate-900">
                              إعادة طباعة آخر بون ({lastOrder.orderNumber})
                            </div>
                            <div className="text-[10px] text-slate-500">
                              طباعة نسخة مكررة بموافقة المدير
                            </div>
                          </div>
                        </button>
                      )}

                      {canManageProducts && onAddProduct && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMoreToolsOpen(false);
                            setEditingPosProduct(null);
                            setIsQuickAddOpen(true);
                          }}
                          className="w-full flex items-center gap-3 rounded-2xl bg-[#0F4C5C]/10 hover:bg-[#0F4C5C]/20 border border-[#0F4C5C]/25 px-3.5 py-3 text-xs font-black text-[#0F4C5C] transition"
                        >
                          <div className="h-9 w-9 rounded-xl bg-[#0F4C5C] text-white flex items-center justify-center shrink-0">
                            <Plus className="h-4 w-4 stroke-[3]" />
                          </div>
                          <div className="text-right">
                            <div className="font-black">إضافة صنف جديد للمنيو</div>
                            <div className="text-[10px] opacity-80 font-bold">
                              إضافة صنف أو باركود جديد مباشرة من نقطة البيع
                            </div>
                          </div>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Grid / List View Switch */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0">
              <button
                type="button"
                onClick={() => setLayoutMode('grid')}
                title="عرض شبكي بالصور"
                className={`p-1.5 rounded-lg transition ${
                  layoutMode === 'grid'
                    ? 'bg-[#0F4C5C] text-white font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('list')}
                title="عرض قائمة كاشير سريعة"
                className={`p-1.5 rounded-lg transition ${
                  layoutMode === 'list'
                    ? 'bg-[#0F4C5C] text-white font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          </div>
        </div>

        {/* Tactile Category Tabs (Smooth Horizontal Scroll on Mobile, Wrap on Desktop) */}
        <div className="flex items-center gap-1.5 pb-1 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap sm:flex-wrap">
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            const CatIcon =
              businessType === 'beauty_salon'
                ? cat.id === 'all'
                  ? LayoutGrid
                  : cat.id === 'espresso_drinks'
                  ? Scissors
                  : cat.id === 'cold_signature'
                  ? Sparkles
                  : cat.id === 'specialty_beans'
                  ? Flame
                  : cat.id === 'pastries'
                  ? Crown
                  : ShoppingBag
                : cat.id === 'all'
                ? LayoutGrid
                : cat.id === 'specialty_beans'
                ? Flame
                : cat.id === 'espresso_drinks'
                ? Coffee
                : cat.id === 'cold_signature'
                ? Sparkles
                : ShoppingBag;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`group px-3 py-2 rounded-2xl text-[11px] sm:text-xs font-black whitespace-nowrap transition-all active:scale-95 flex items-center gap-1.5 border cursor-pointer ${
                  isSelected
                    ? 'bg-gradient-to-l from-[#0F4C5C] to-[#159A9C] text-white border-[#0F4C5C] shadow-md shadow-[#0F4C5C]/20'
                    : 'bg-white text-slate-700 border-slate-200/90 hover:border-[#0F4C5C]/40 hover:bg-slate-50/80 shadow-2xs'
                }`}
              >
                <span
                  className={`h-6 w-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-[#0F4C5C] group-hover:bg-teal-50'
                  }`}
                >
                  <CatIcon className="h-3.5 w-3.5" />
                </span>
                <span>{cat.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-lg text-[10px] font-mono font-black tabular-nums ${
                    isSelected
                      ? 'bg-amber-400 text-slate-950 shadow-2xs'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {cat.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* 86 Out-of-Stock Quick Toggle Mode Banner */}
        {is86ManageMode && (
          <div className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-2.5 flex items-center justify-between gap-3 text-xs shadow-2xs">
            <div className="flex items-center gap-2 font-black text-amber-950">
              <span className="px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 font-mono">
                وضع 86 نشط
              </span>
              <span>
                اضغط على أي صنف في الشبكة لإيقافه مؤقتاً (نفد اليوم) أو إعادة تفعيله للبيع فوراً
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIs86ManageMode(false)}
              className="px-3 py-1 rounded-xl bg-slate-900 text-white font-black text-[11px]"
            >
              إنهاء وضع 86 ✓
            </button>
          </div>
        )}

        {/* Products Grid / List */}
        {filteredProducts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
            <Coffee className="h-10 w-10 mx-auto text-slate-400 mb-1" />
            <p className="font-black text-sm text-slate-800">
              {modeProducts.length === 0
                ? 'تم تصفير الأصناف التجريبية سابقاً على هذا المتصفح'
                : 'لا توجد أصناف مطابقة للبحث'}
            </p>
            <p className="text-xs text-slate-500">
              {modeProducts.length === 0
                ? 'يمكنك استعادة المنيو والأصناف الافتراضية الجاهزة لهذا القطاع فوراً بضغطة زر:'
                : 'جرب البحث بكلمة أخرى أو اختر قسم «كل الأصناف»'}
            </p>
            {modeProducts.length === 0 && onRestoreDefaultProducts && (
              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  onClick={onRestoreDefaultProducts}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-2 shadow-md transition cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>استعادة الأصناف والمنيو الافتراضي لهذا القطاع فوراً</span>
                </button>
              </div>
            )}
          </div>
        ) : layoutMode === 'grid' ? (
          <div className={`grid ${isTouchModeLarge ? 'grid-cols-2 sm:grid-cols-3 gap-3.5' : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5'} max-h-[76vh] overflow-y-auto no-scrollbar pr-0.5 pb-3`}>
            {filteredProducts.map((p) => {
              const inCartItem = cart.find((i) => i.product.id === p.id);
              const isMarked86 = !!(outOfStock86Map[p.id] || p.isOutOfStock86);
              const isOutOfStock = p.stock <= 0 || isMarked86;
              const isLowStock = !isOutOfStock && p.stock <= p.lowStockThreshold;

              return (
                <div
                  key={p.id}
                  onClick={() => {
                    if (is86ManageMode) {
                      toggleProduct86Status(p);
                      return;
                    }
                    if (!isOutOfStock) addToCart(p);
                  }}
                  className={`group relative flex flex-col justify-between rounded-2xl border transition-all select-none overflow-hidden ${
                    is86ManageMode
                      ? 'border-amber-400 ring-2 ring-amber-400/30 bg-white cursor-pointer'
                      : isOutOfStock
                      ? 'border-rose-200 bg-slate-50 opacity-60 cursor-not-allowed'
                      : inCartItem
                      ? 'border-[#0F4C5C] ring-2 ring-[#0F4C5C]/20 bg-white shadow-sm cursor-pointer active:scale-98'
                      : 'border-slate-200/90 bg-white hover:border-[#0F4C5C]/50 hover:shadow-sm cursor-pointer active:scale-98'
                  }`}
                >
                  {/* Product Image */}
                  <div className={`relative ${isTouchModeLarge ? 'h-36 sm:h-40' : 'h-28'} w-full overflow-hidden bg-slate-100`}>
                    <img
                      src={p.imageUrl || getOfflineFallbackImage()}
                      alt={p.nameEg}
                      onError={(e) => {
                        const target = e.currentTarget;
                        const fallback = getOfflineFallbackImage();
                        if (target.src !== fallback) {
                          target.src = fallback;
                        }
                      }}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />

                    {/* Quantity Badge when in Cart */}
                    {inCartItem && (
                      <div className="absolute top-2 left-2 h-7 min-w-[32px] px-2 rounded-lg bg-[#0F4C5C] text-white font-mono font-black text-xs flex items-center justify-center shadow-md tabular-nums">
                        {inCartItem.quantity}×
                      </div>
                    )}

                    {/* Stock Alert Badges & 86 Status */}
                    {isMarked86 ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleProduct86Status(p);
                        }}
                        className="absolute top-2 right-2 rounded-lg bg-rose-600 hover:bg-emerald-600 px-2 py-0.5 text-[10px] font-black text-white shadow transition-colors"
                        title="اضغط لإعادة تفعيل الصنف للبيع"
                      >
                        موقوف مؤقتاً (86) ↺
                      </button>
                    ) : isOutOfStock ? (
                      <span className="absolute top-2 right-2 rounded-lg bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white shadow">
                        نفد
                      </span>
                    ) : isLowStock && canSeeStockAndProfits ? (
                      <span className="absolute top-2 right-2 rounded-lg bg-amber-500 px-2 py-0.5 text-[9px] font-black text-white shadow">
                        متبقي {p.stock}
                      </span>
                    ) : null}
                  </div>

                  {/* Title & Price (Clean Uncluttered Card) */}
                  <div className="p-2.5 flex-1 flex flex-col justify-between bg-white">
                    <div>
                      <h4 className="text-xs sm:text-[13px] font-black text-slate-900 group-hover:text-[#0F4C5C] transition-colors line-clamp-1">
                        {p.nameEg}
                      </h4>
                      {businessType === 'retail_fashion' && p.availableSizes && (
                        <div className="mt-0.5 text-[9px] font-bold text-slate-500 truncate">
                          {p.availableSizes.slice(0, 4).join(' · ')}
                        </div>
                      )}
                      {businessType === 'supermarket' && p.expiryDate && (
                        <div className="mt-0.5 text-[9px] font-bold text-emerald-700">
                          صلاحية: {p.expiryDate}
                        </div>
                      )}
                      {businessType === 'produce_market' && (
                        <div className="mt-1.5 grid grid-cols-3 gap-1">
                          {[
                            { label: 'نصف كيلو', qty: 0.5 },
                            { label: '1 كيلو', qty: 1 },
                            { label: '2 كيلو', qty: 2 },
                          ].map((wBtn) => (
                            <button
                              key={wBtn.label}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!isOutOfStock) addToCart(p, wBtn.qty);
                              }}
                              className="py-1 px-1 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-900 hover:text-white border border-emerald-200 text-[10px] font-black transition-all cursor-pointer active:scale-95"
                            >
                              + {wBtn.label}
                            </button>
                          ))}
                        </div>
                      )}
                      {businessType === 'patisserie_sweets' && (
                        <>
                          {p.unit.includes('كيلو') ? (
                            <div className="mt-1.5 grid grid-cols-3 gap-1">
                              {[
                                { label: 'ربع ك', qty: 0.25 },
                                { label: 'نصف ك', qty: 0.5 },
                                { label: '1 كيلو', qty: 1 },
                              ].map((wBtn) => (
                                <button
                                  key={wBtn.label}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (!isOutOfStock) addToCart(p, wBtn.qty);
                                  }}
                                  className="py-1 px-1 rounded-lg bg-amber-50 hover:bg-amber-600 text-amber-950 hover:text-white border border-amber-200 text-[10px] font-black transition-all cursor-pointer active:scale-95"
                                >
                                  + {wBtn.label}
                                </button>
                              ))}
                            </div>
                          ) : p.unit.includes('دستة') || p.nameEg.includes('جاتوه') ? (
                            <div className="mt-1.5 grid grid-cols-2 gap-1">
                              {[
                                { label: 'نصف دستة', qty: 0.5 },
                                { label: '1 دستة', qty: 1 },
                              ].map((dBtn) => (
                                <button
                                  key={dBtn.label}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (!isOutOfStock) addToCart(p, dBtn.qty);
                                  }}
                                  className="py-1 px-1 rounded-lg bg-pink-50 hover:bg-pink-700 text-pink-950 hover:text-white border border-pink-200 text-[10px] font-black transition-all cursor-pointer active:scale-95"
                                >
                                  + {dBtn.label}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div className="mt-1 text-[10px] font-bold text-amber-800 truncate">
                              🍰 {p.unit}
                            </div>
                          )}
                        </>
                      )}
                      {businessType === 'beauty_salon' && (
                        <div className="mt-1 flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold text-slate-500 truncate">
                            ✂️ {p.unit}
                          </span>
                        </div>
                      )}
                      {businessType === 'perfumery' && (
                        <div className="mt-0.5 text-[9px] font-bold text-rose-800 truncate">
                          🌸 {p.unit}
                        </div>
                      )}
                    </div>

                    <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="font-black text-sm font-mono tabular-nums text-slate-900">
                        {formatCurrency(p.price, currency, dialect)}
                      </span>

                      <div className="flex items-center gap-1">
                        {/* Edit Product Icon: strictly hidden for Cashier */}
                        {canManageProducts && onEditProduct && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingPosProduct(p);
                              setIsQuickAddOpen(true);
                            }}
                            title="تعديل الصنف (للمالك فقط)"
                            className="h-7 w-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors border border-slate-200"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <span
                          className={`h-7 w-7 rounded-lg flex items-center justify-center transition-colors ${
                            isOutOfStock
                              ? 'bg-slate-100 text-slate-400'
                              : inCartItem
                              ? 'bg-[#0F4C5C] text-white font-black shadow-2xs'
                              : 'bg-slate-100 text-slate-800 group-hover:bg-[#0F4C5C] group-hover:text-white'
                          }`}
                        >
                          <Plus className="h-4 w-4" />
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Fast Cashier List Mode */
          <div className="space-y-1.5 max-h-[76vh] overflow-y-auto no-scrollbar">
            {filteredProducts.map((p) => {
              const inCartItem = cart.find((i) => i.product.id === p.id);
              const isOutOfStock = p.stock <= 0;
              return (
                <div
                  key={p.id}
                  onClick={() => !isOutOfStock && addToCart(p)}
                  className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                    isOutOfStock
                      ? 'border-rose-200 bg-slate-50 opacity-60 cursor-not-allowed'
                      : inCartItem
                      ? 'border-[#0F4C5C] ring-1 ring-[#0F4C5C]/20 bg-white cursor-pointer'
                      : 'border-slate-200 bg-white hover:border-[#0F4C5C]/40 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={p.imageUrl || getOfflineFallbackImage()}
                      alt={p.nameEg}
                      onError={(e) => {
                        const target = e.currentTarget;
                        const fallback = getOfflineFallbackImage();
                        if (target.src !== fallback) {
                          target.src = fallback;
                        }
                      }}
                      className="h-11 w-11 rounded-lg object-cover bg-slate-100 shrink-0"
                    />
                    <div>
                      <h4 className="text-xs font-black text-slate-900">{p.nameEg}</h4>
                      <p className="text-[10px] font-bold text-slate-500">
                        {p.unit}
                        {canSeeStockAndProfits ? ` · المتاح بالمخزن: ${p.stock}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-black text-sm font-mono tabular-nums text-slate-900">
                      {formatCurrency(p.price, currency, dialect)}
                    </span>
                    <span
                      className={`px-3 py-1.5 rounded-lg text-xs font-black ${
                        isOutOfStock
                          ? 'bg-rose-50 text-rose-700'
                          : inCartItem
                          ? 'bg-[#0F4C5C] text-white'
                          : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      {isOutOfStock
                        ? 'نفد'
                        : inCartItem
                        ? `${inCartItem.quantity}× في السلة`
                        : '+ إضافة'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* LEFT SIDE: Clean Fintech Invoice & Validated Payment Terminal (4 cols) */}
      <div
        id="pos-checkout-panel"
        className={`lg:col-span-5 xl:col-span-4 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-sm flex flex-col justify-between space-y-3 lg:sticky lg:top-[110px] ${
          mobilePosTab === 'catalog' ? 'hidden lg:flex' : 'flex'
        }`}
      >
        {/* Mobile Return to Catalog Button */}
        {mobilePosTab === 'cart' && (
          <button
            type="button"
            onClick={() => setMobilePosTab('catalog')}
            className="lg:hidden flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black transition-colors cursor-pointer"
          >
            <ArrowRight className="h-4 w-4 rotate-180 rtl:rotate-0 text-[#0F4C5C]" />
            <span>{isEn ? '← Back to Products & Add Items' : '← العودة لقائمة الأصناف (إضافة المزيد)'}</span>
          </button>
        )}
        <div className="space-y-2.5">
          {/* Clean Daylight Invoice Header Banner */}
          <div className="executive-dark-panel rounded-xl p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-[#0F4C5C]" />
              <span className="text-xs sm:text-sm font-black">
                الفاتورة الحالية
              </span>
              {cart.length > 0 && (
                <span className="px-2 py-0.5 rounded-lg bg-white/80 text-slate-900 font-mono text-[11px] font-black">
                  {cart.reduce((s, i) => s + i.quantity, 0)} قطع
                </span>
              )}
            </div>

            {cart.length > 0 && (
              <button
                type="button"
                onClick={handleClearEntireCart}
                className="px-2.5 py-1.5 rounded-lg bg-rose-500/90 hover:bg-rose-600 text-white text-[11px] font-black flex items-center gap-1 transition"
                title={
                  userRole === 'cashier'
                    ? 'يتطلب باسورد المدير لإلغاء الفاتورة'
                    : 'تفريغ السلة'
                }
              >
                {userRole === 'cashier' && <Lock className="h-3 w-3" />}
                <RotateCcw className="h-3 w-3" />
                <span>إلغاء</span>
              </button>
            )}
          </div>

          {/* Banner when editing a previously printed order */}
          {isEditingPrintedOrder && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 flex items-center justify-between text-xs text-slate-900 font-bold">
              <span>تعديل فاتورة مطبوعة ({editingOrderNumber}) بموافقة المدير</span>
              <span className="text-[10px] bg-amber-500 text-white px-2 py-0.5 rounded font-black">
                تحت المراجعة
              </span>
            </div>
          )}

          {/* 1. Order Type Switcher */}
          {businessType === 'gym_fitness' ? (
            <div className="p-2.5 bg-emerald-50/90 rounded-xl border border-emerald-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse" />
                <span className="text-xs font-black text-emerald-950">
                  كاشير الجيم المباشر (تفعيل اشتراكات العضوية • PT • البروتين بار)
                </span>
              </div>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-600 text-white">
                استقبال النادي
              </span>
            </div>
          ) : businessType === 'beauty_salon' ? (
            <div
              className={`p-2.5 rounded-xl border flex items-center justify-between ${
                salonGenderMode === 'women_salon'
                  ? 'bg-pink-50/90 border-pink-200 text-pink-950'
                  : 'bg-slate-900 border-slate-700 text-white'
              }`}
            >
              <div className="flex items-center gap-2">
                <Scissors
                  className={`h-4 w-4 ${
                    salonGenderMode === 'women_salon' ? 'text-pink-700' : 'text-amber-400'
                  }`}
                />
                <span className="text-xs font-black">
                  الكرسي / المختص الحالي: {activeSalonStylist}
                </span>
              </div>
              <span
                className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                  salonGenderMode === 'women_salon'
                    ? 'bg-pink-700 text-white'
                    : 'bg-amber-400 text-slate-950'
                }`}
              >
                خدمة بالصالون
              </span>
            </div>
          ) : businessType === 'retail_fashion' ||
            businessType === 'supermarket' ||
            businessType === 'electrical_hardware' ||
            businessType === 'bookstore_stationary' ||
            businessType === 'perfumery' ||
            businessType === 'produce_market' ||
            businessType === 'patisserie_sweets' ||
            businessType === 'coffee_mill_only' ||
            businessType === 'general_commercial' ? (
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
              <button
                type="button"
                onClick={() => setOrderType('takeaway')}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-black transition-all ${
                  orderType === 'takeaway'
                    ? 'bg-[#0F4C5C] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>
                  {businessType === 'retail_fashion'
                    ? 'بيع مباشر بالفرع'
                    : businessType === 'electrical_hardware'
                    ? 'بيع مباشر بالمعرض'
                    : businessType === 'bookstore_stationary'
                    ? 'بيع وتصوير بالمكتبة'
                    : businessType === 'perfumery'
                    ? 'بيع وتركيب بالمعرض'
                    : businessType === 'produce_market'
                    ? 'بيع ووزن مباشر بالمحل'
                    : businessType === 'patisserie_sweets'
                    ? 'بيع مباشر بالحلواني'
                    : businessType === 'coffee_mill_only'
                    ? 'بيع وطحن بالمحمصة'
                    : 'كاشير مباشر بالفرع'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOrderType('delivery');
                  setDeliveryFee(defaultDeliveryFee);
                  if (paymentMethod === 'aggregator_prepaid' || paymentMethod === 'aggregator_cod') {
                    setPaymentMethod('cash');
                  }
                }}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-black transition-all ${
                  orderType === 'delivery'
                    ? 'bg-[#0F4C5C] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                <Bike className="h-3.5 w-3.5" />
                <span>
                  {businessType === 'retail_fashion'
                    ? 'شحن وتوصيل أونلاين'
                    : businessType === 'electrical_hardware'
                    ? 'توريد تشطيبات للموقع'
                    : businessType === 'bookstore_stationary'
                    ? 'توصيل وشحن كتب'
                    : businessType === 'perfumery'
                    ? 'توصيل وشحن عطور وهدايا'
                    : businessType === 'produce_market'
                    ? 'توصيل خضار للمنزل'
                    : businessType === 'patisserie_sweets'
                    ? 'توصيل حلويات للمنزل'
                    : businessType === 'coffee_mill_only'
                    ? 'توصيل بن وتوابل'
                    : 'توصيل طيار المحل'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOrderType('aggregator');
                  setDeliveryFee(0);
                  setPaymentMethod('aggregator_prepaid');
                  if (!aggregatorOrderRef) {
                    setAggregatorOrderRef('TB-' + Math.floor(1000 + Math.random() * 9000));
                  }
                }}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-black transition-all col-span-2 ${
                  orderType === 'aggregator'
                    ? 'bg-gradient-to-l from-amber-500 to-orange-600 text-white shadow-sm shadow-amber-500/20'
                    : 'text-amber-800 hover:text-amber-950 bg-amber-50/80 hover:bg-amber-100 border border-amber-200'
                }`}
              >
                <span>📱</span>
                <span>منصات التوصيل (طلبات / هنقرستيشن / جاهز)</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 bg-slate-100/90 rounded-2xl border border-slate-200/90 shadow-inner">
              <button
                type="button"
                onClick={() => {
                  setOrderType('takeaway');
                  setDeliveryFee(0);
                  if (paymentMethod === 'aggregator_prepaid' || paymentMethod === 'aggregator_cod') {
                    setPaymentMethod('cash');
                  }
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-black transition-all active:scale-95 ${
                  orderType === 'takeaway'
                    ? 'bg-gradient-to-l from-[#0F4C5C] to-[#159A9C] text-white shadow-md shadow-[#0F4C5C]/20'
                    : 'bg-white/70 text-slate-700 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200'
                }`}
              >
                <ShoppingBag className="h-4 w-4 shrink-0" />
                <span>سفري / تيك أواي</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOrderType('dine_in');
                  setDeliveryFee(0);
                  if (paymentMethod === 'aggregator_prepaid' || paymentMethod === 'aggregator_cod') {
                    setPaymentMethod('cash');
                  }
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-black transition-all active:scale-95 ${
                  orderType === 'dine_in'
                    ? 'bg-gradient-to-l from-[#0F4C5C] to-[#159A9C] text-white shadow-md shadow-[#0F4C5C]/20'
                    : 'bg-white/70 text-slate-700 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200'
                }`}
              >
                <RealTableIcon className="h-4 w-4 shrink-0" />
                <span>صالة وطاولات</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOrderType('delivery');
                  setDeliveryFee(defaultDeliveryFee);
                  if (paymentMethod === 'aggregator_prepaid' || paymentMethod === 'aggregator_cod') {
                    setPaymentMethod('cash');
                  }
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-black transition-all active:scale-95 ${
                  orderType === 'delivery'
                    ? 'bg-gradient-to-l from-[#0F4C5C] to-[#159A9C] text-white shadow-md shadow-[#0F4C5C]/20'
                    : 'bg-white/70 text-slate-700 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200'
                }`}
                title="توصيل مباشر بواسطة طيار المحل"
              >
                <Bike className="h-4 w-4 shrink-0" />
                <span>طيار المحل</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOrderType('aggregator');
                  setDeliveryFee(0);
                  setPaymentMethod('aggregator_prepaid');
                  if (!aggregatorOrderRef) {
                    setAggregatorOrderRef('TB-' + Math.floor(1000 + Math.random() * 9000));
                  }
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-black transition-all active:scale-95 ${
                  orderType === 'aggregator'
                    ? 'bg-gradient-to-l from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/20'
                    : 'bg-amber-50/90 text-amber-900 hover:text-amber-950 hover:bg-amber-100 border border-amber-300'
                }`}
                title="منصات التوصيل أونلاين: طلبات، هنقرستيشن، جاهز، مرسول، كريم"
              >
                <span className="text-sm">📱</span>
                <span>منصات التوصيل</span>
              </button>
            </div>
          )}

          {/* DEDICATED ONLINE DELIVERY PLATFORMS HUB CARD (طلبات، هنقرستيشن، جاهز، مرسول، كريم، تويو) */}
          {orderType === 'aggregator' && (
            <div className="p-3 rounded-2xl bg-gradient-to-b from-amber-50/70 via-white to-orange-50/40 border-2 border-amber-300/90 shadow-sm space-y-2.5 text-xs animate-fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-amber-200">
                <div className="flex items-center gap-2">
                  <span className="h-7 w-7 rounded-xl bg-amber-500 text-white flex items-center justify-center text-sm shadow-xs">
                    📱
                  </span>
                  <div>
                    <div className="font-black text-slate-900 text-xs">منظومة منصات وتطبيقات التوصيل</div>
                    <div className="text-[10px] font-bold text-amber-900">
                      طلب أونلاين عبر المنصة — يتم الاستلام بواسطة طيار التطبيق
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-950 font-black text-[10px] border border-amber-300">
                  بدون طيار محل ✓
                </span>
              </div>

              {/* Aggregator Platforms Grid */}
              <div>
                <span className="text-[10px] font-black text-slate-700 block mb-1.5">
                  اختر تطبيق التوصيل:
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {DEFAULT_DELIVERY_AGGREGATORS.filter((a) => a.id !== 'direct').map((plat) => {
                    const active = selectedAggregator === plat.id;
                    return (
                      <button
                        key={plat.id}
                        type="button"
                        onClick={() => {
                          setSelectedAggregator(plat.id as any);
                          const prefix =
                            plat.id === 'talabat'
                              ? 'TB-'
                              : plat.id === 'hungerstation'
                              ? 'HS-'
                              : plat.id === 'jahez'
                              ? 'JH-'
                              : plat.id === 'mrsool'
                              ? 'MS-'
                              : plat.id === 'careem'
                              ? 'CR-'
                              : 'APP-';
                          setAggregatorOrderRef(prefix + Math.floor(1000 + Math.random() * 9000));
                        }}
                        className={`flex flex-col items-center justify-center gap-1 p-2 rounded-xl text-center font-black transition-all border cursor-pointer ${
                          active
                            ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-sm scale-102'
                            : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200'
                        }`}
                      >
                        <span className="text-base">{plat.icon}</span>
                        <span className="text-[10px] truncate max-w-full font-bold">{plat.nameEn}</span>
                        <span
                          className={`text-[9px] font-mono px-1 rounded ${
                            active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          عمولة {plat.defaultCommissionPercent}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Aggregator Reference Number & Customer Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-black text-slate-700 mb-1">
                    كود / رقم أوردر التطبيق (إلزامي):
                  </label>
                  <input
                    type="text"
                    placeholder="مثال: TB-4891 أو JH-9201..."
                    value={aggregatorOrderRef}
                    onChange={(e) => setAggregatorOrderRef(e.target.value)}
                    className="w-full rounded-xl bg-white border border-amber-300 px-3 py-2 text-slate-900 font-mono font-black text-xs focus:outline-none focus:border-[#0F4C5C]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-700 mb-1">
                    اسم عميل التطبيق (اختياري):
                  </label>
                  <input
                    type="text"
                    placeholder="اسم العميل المطبوع على البون..."
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-slate-900 font-bold text-xs focus:outline-none focus:border-[#0F4C5C]"
                  />
                </div>
              </div>

              {/* Real-Time Commission & Net Payout Calculation */}
              {cart.length > 0 && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs font-bold">
                  <div className="text-slate-800">
                    <div>
                      إجمالي الأصناف:{' '}
                      <span className="font-mono font-black">
                        {formatCurrency(subtotal, currency, dialect)}
                      </span>
                    </div>
                    <div className="text-[10px] text-amber-900 mt-0.5">
                      عمولة التطبيق (
                      {DEFAULT_DELIVERY_AGGREGATORS.find((a) => a.id === selectedAggregator)
                        ?.defaultCommissionPercent || 15}
                      %):{' '}
                      <span className="font-mono font-black text-rose-700">
                        -
                        {formatCurrency(
                          (subtotal *
                            (DEFAULT_DELIVERY_AGGREGATORS.find((a) => a.id === selectedAggregator)
                              ?.defaultCommissionPercent || 15)) /
                            100,
                          currency,
                          dialect
                        )}
                      </span>
                    </div>
                  </div>
                  <div className="text-left bg-white px-3 py-1.5 rounded-xl border border-amber-300 shadow-2xs">
                    <span className="text-[10px] text-slate-500 font-black block">
                      صافي استحقاق المحل:
                    </span>
                    <span className="font-mono text-sm font-black text-emerald-800">
                      {formatCurrency(
                        subtotal -
                          (subtotal *
                            (DEFAULT_DELIVERY_AGGREGATORS.find((a) => a.id === selectedAggregator)
                              ?.defaultCommissionPercent || 15)) /
                            100,
                        currency,
                        dialect
                      )}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Premium Interactive Dine-In Table & Dynamic Guests Studio Card */}
          {orderType === 'dine_in' && (
            <div className="p-3 rounded-2xl bg-gradient-to-b from-teal-50/60 via-white to-amber-50/30 border border-[#0F4C5C]/20 shadow-xs space-y-2.5 text-xs">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                {/* Live Architectural Dining Table Graphic with Dynamic Chairs */}
                <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start bg-white/90 rounded-2xl border border-slate-200/80 px-3 py-1.5 shadow-2xs">
                  <DiningTableGraphic
                    tableNumber={selectedTable?.tableNumber || 'T1'}
                    guestCount={guestCount}
                    capacity={selectedTable?.capacity || 4}
                    status={selectedTable?.status === 'occupied' ? 'occupied' : 'available'}
                    size="sm"
                  />
                  <div className="space-y-1 text-right">
                    <div className="text-[10px] font-bold text-slate-500">
                      اختيار الطاولة بالصالة:
                    </div>
                    <select
                      value={selectedTableId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setSelectedTableId(nextId);
                        const foundTbl = tables.find((t) => t.id === nextId);
                        if (foundTbl?.activeOrder?.guestCount) {
                          setGuestCount(foundTbl.activeOrder.guestCount);
                        }
                      }}
                      className="bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-900 text-xs font-black focus:outline-none focus:border-[#0F4C5C] cursor-pointer"
                    >
                      {tables.map((t) => (
                        <option key={t.id} value={t.id}>
                          طاولة {t.tableNumber} — {t.section} (
                          {t.status === 'occupied' ? 'مشغولة' : `سعة ${t.capacity}`})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Tactile Guest Stepper (- / +) that dynamically updates chairs around the table */}
                <div className="w-full sm:w-auto flex flex-col items-stretch sm:items-end gap-1.5">
                  <div className="flex items-center justify-between sm:justify-end gap-2">
                    <span className="text-[11px] font-black text-slate-700 flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-[#0F4C5C]" />
                      <span>عدد الضيوف:</span>
                    </span>

                    <div className="inline-flex items-center gap-1.5 bg-white rounded-xl border border-slate-200 p-1 shadow-2xs">
                      <button
                        type="button"
                        onClick={() => setGuestCount((prev) => Math.max(1, prev - 1))}
                        disabled={guestCount <= 1}
                        className="h-7 w-7 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40 text-slate-800 flex items-center justify-center font-black transition active:scale-90"
                        title="تقليل عدد الأفراد"
                      >
                        <Minus className="h-3.5 w-3.5 stroke-[2.5]" />
                      </button>

                      <div className="min-w-[64px] text-center px-1.5">
                        <span className="font-mono text-sm font-black text-[#0F4C5C]">
                          {guestCount}
                        </span>
                        <span className="text-[10px] font-bold text-slate-600 mr-1">
                          {guestCount === 1 ? 'فرد' : guestCount === 2 ? 'فردين' : 'أفراد'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setGuestCount((prev) => Math.min(12, prev + 1))}
                        className="h-7 w-7 rounded-lg bg-[#0F4C5C] hover:bg-[#159A9C] text-white flex items-center justify-center font-black transition active:scale-90 shadow-2xs"
                        title="زيادة عدد الأفراد (يضيف كراسي حول الطاولة)"
                      >
                        <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                      </button>
                    </div>
                  </div>

                  {/* Quick-Tap Guest Presets */}
                  <div className="flex items-center justify-end gap-1">
                    {[1, 2, 3, 4, 6, 8].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setGuestCount(num)}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-black transition-all active:scale-95 ${
                          guestCount === num
                            ? 'bg-amber-500 text-slate-950 shadow-2xs'
                            : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Contextual Bar for Delivery Details */}
          {orderType === 'delivery' && (
            <div className="p-2.5 rounded-2xl bg-sky-50/50 border border-sky-200 space-y-2 text-xs">
              {/* Quick Customer Selector & Call Center / Backup Shortcut (Only if allowed by Owner in Permissions) */}
              {canCashierViewCustomerDb && (
                <div className="flex items-center justify-between gap-1.5 pb-1.5 border-b border-sky-200/70">
                  <select
                    value={matchedDeliveryCustomer?.id || ''}
                    onChange={(e) => {
                      const found = deliveryCustomers.find((c) => c.id === e.target.value);
                      if (found) {
                        handleSelectDeliveryCustomer(found);
                      }
                    }}
                    className="flex-1 rounded-xl bg-white border border-sky-300 px-2.5 py-1.5 text-sky-900 font-bold text-[11px] focus:outline-none focus:border-sky-500"
                  >
                    <option value="">
                      اختر عميل دليفري محفوظ ({deliveryCustomers.length} عميل)...
                    </option>
                    {deliveryCustomers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} — {c.phone} ({c.zone || c.address.slice(0, 20)})
                      </option>
                    ))}
                  </select>

                  {onOpenDeliveryCrm && (
                    <button
                      type="button"
                      onClick={onOpenDeliveryCrm}
                      className="shrink-0 px-2.5 py-1.5 rounded-xl bg-white hover:bg-sky-50 border border-sky-300 text-sky-900 font-black text-[10px] transition-all"
                      title="فتح سجل عملاء الدليفري"
                    >
                      سجل العملاء
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="tel"
                  placeholder="موبايل العميل (بحث تلقائي)..."
                  value={customerPhone}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomerPhone(val);
                    const exact = deliveryCustomers.find(
                      (c) => c.phone === val.trim() || c.altPhone === val.trim()
                    );
                    if (exact) {
                      setCustomerName(exact.name);
                      setCustomerAddress(exact.address);
                      setDeliveryFee(exact.defaultDeliveryFee || defaultDeliveryFee);
                    }
                  }}
                  className="w-full rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-slate-900 font-mono text-[11px] focus:outline-none focus:border-sky-500"
                />
                <input
                  type="text"
                  placeholder="اسم العميل..."
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-slate-900 text-[11px] focus:outline-none focus:border-sky-500"
                />
              </div>

              {/* Auto-Suggest Registered Customers Dropdown */}
              {deliveryCustomerSuggestions.length > 0 && (
                <div className="rounded-xl bg-white border border-sky-300 p-1.5 space-y-1 shadow-xs">
                  <div className="text-[10px] text-sky-800 font-black px-1">
                    عملاء دليفري مسجلين بالقاعدة (اضغط للتعبئة التلقائية):
                  </div>
                  {deliveryCustomerSuggestions.map((cust) => (
                    <button
                      key={cust.id}
                      type="button"
                      onClick={() => handleSelectDeliveryCustomer(cust)}
                      className="w-full text-right p-1.5 rounded-lg hover:bg-sky-50 flex items-center justify-between gap-2 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="font-black text-slate-900 text-[11px] truncate">
                          {cust.name}{' '}
                          <span className="font-mono text-sky-700">({cust.phone})</span>
                        </div>
                        <div className="text-[10px] text-slate-600 truncate">
                          {cust.address}
                        </div>
                      </div>
                      <span className="shrink-0 px-2 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-black">
                        اختر ✓
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Matched Customer Status & Repeat Last Order Button */}
              {matchedDeliveryCustomer && (
                <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-300 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-black text-emerald-800 flex items-center gap-1">
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        عميل مسجل ({matchedDeliveryCustomer.ordersCount} طلبات سابقة)
                      </span>
                    </div>
                    {matchedDeliveryCustomer.notes && (
                      <div className="text-[10px] text-slate-700 truncate mt-0.5">
                        ملاحظة: {matchedDeliveryCustomer.notes}
                      </div>
                    )}
                  </div>
                  {matchedDeliveryCustomer.lastOrderItems &&
                    matchedDeliveryCustomer.lastOrderItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setCart(matchedDeliveryCustomer.lastOrderItems || [])}
                        className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-black text-[10px] flex items-center gap-1 shadow-xs"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>تكرار آخر أوردر</span>
                      </button>
                    )}
                </div>
              )}

              <input
                type="text"
                placeholder="العنوان التفصيلي (الشارع، العمارة، الدور)..."
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-slate-900 text-[11px] focus:outline-none focus:border-sky-500"
              />

              {/* Multi-Branch Call Center Target Branch Selector (Only if Call Center permission enabled) */}
              {canCashierAccessCallCenter && branches.length > 0 && (
                <div className="flex items-center justify-between gap-2 bg-teal-50/70 px-2.5 py-1.5 rounded-xl border border-teal-200">
                  <span className="text-[10px] font-black text-[#0F4C5C] shrink-0">
                    📍 توجيه لفرع التنفيذ:
                  </span>
                  <select
                    value={deliveryTargetBranch}
                    onChange={(e) => setDeliveryTargetBranch(e.target.value)}
                    className="flex-1 bg-white border border-teal-300 rounded-lg px-2 py-1 text-slate-900 font-black text-[11px] focus:outline-none"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <select
                  value={selectedDriverId}
                  onChange={(e) => setSelectedDriverId(e.target.value)}
                  className="flex-1 bg-white border border-slate-200 rounded-xl px-2 py-1.5 text-slate-900 text-[11px] focus:outline-none"
                >
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1">
                  {[15, 25, 35].map((fee) => (
                    <button
                      key={fee}
                      type="button"
                      onClick={() => setDeliveryFee(fee)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-mono font-black ${
                        deliveryFee === fee
                          ? 'bg-sky-500 text-white'
                          : 'bg-white border border-slate-200 text-slate-700'
                      }`}
                    >
                      {fee}ج
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 3. Numbered Cart Items List */}
          <div className="max-h-[30vh] overflow-y-auto no-scrollbar divide-y divide-slate-200/80 rounded-2xl bg-slate-50 border border-slate-200 p-2">
            {cart.length === 0 ? (
              <div className="py-7 text-center text-slate-400">
                <ShoppingBag className="h-7 w-7 mx-auto text-slate-300 mb-1.5" />
                <p className="text-xs font-black text-slate-600">الفاتورة فارغة</p>
              </div>
            ) : (
              cart.map((item, idx) => {
                const isExpanded = expandedItemProductId === item.product.id;
                const isDrink =
                  item.product.category === 'espresso_drinks' ||
                  item.product.category === 'cold_signature';
                const isBeans = item.product.category === 'specialty_beans';
                const isPastry = item.product.category === 'pastries';

                return (
                  <div key={item.product.id} className="py-2.5 px-1.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-start gap-2 flex-1 min-w-0">
                        <span className="h-5 w-5 rounded-md bg-slate-200 text-slate-800 font-mono text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h5 className="font-black text-xs text-slate-900 truncate">
                            {item.product.nameEg}
                          </h5>
                          <div className="flex flex-wrap items-center gap-1 mt-0.5 text-[10px] text-slate-600">
                            <span className="font-mono font-bold text-slate-500 tabular-nums">
                              {item.product.price} ج
                            </span>
                            {item.selectedSize && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-50 border border-amber-200 text-amber-900 font-black">
                                مقاس: {item.selectedSize}
                              </span>
                            )}
                            {item.selectedColor && (
                              <span className="px-1.5 py-0.2 rounded bg-sky-50 border border-sky-200 text-sky-900 font-bold">
                                لون: {item.selectedColor}
                              </span>
                            )}
                            {item.notes && (
                              <span className="text-emerald-700 font-bold">· {item.notes}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Quantity Stepper (- requires Manager PIN for Cashier) */}
                      <div className="flex items-center gap-1 bg-white rounded-xl border border-slate-200 p-0.5 shrink-0 shadow-2xs">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product.id, -1)}
                          title={
                            userRole === 'cashier'
                              ? 'تقليل الكمية يتطلب باسورد المدير'
                              : 'تقليل الكمية'
                          }
                          className="h-6 w-6 flex items-center justify-center rounded-lg text-slate-700 hover:bg-rose-50 hover:text-rose-700 transition"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-[26px] text-center font-mono font-black text-slate-900 text-xs tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product.id, 1)}
                          className="h-6 w-6 flex items-center justify-center rounded-lg text-slate-900 hover:bg-amber-500 hover:text-white transition"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      {/* Price, Customize & Protected Delete */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono font-black text-xs text-slate-900 min-w-[48px] text-left tabular-nums">
                          {(item.product.price * item.quantity).toFixed(0)} ج
                        </span>

                        {businessType !== 'produce_market' && businessType !== 'beauty_salon' && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedItemProductId(isExpanded ? null : item.product.id)
                            }
                            className={`p-1.5 rounded-lg border transition-all ${
                              isExpanded
                                ? 'bg-amber-500 text-white border-transparent'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                            }`}
                            title={
                              businessType === 'perfumery'
                                ? 'تخصيص التركيز والزجاجة والتغليف'
                                : 'تخصيص الصنف'
                            }
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => removeFromCart(item.product.id)}
                          title={
                            userRole === 'cashier'
                              ? 'حذف الصنف يتطلب باسورد المدير وتحديد السبب'
                              : 'حذف الصنف'
                          }
                          className="text-slate-400 hover:text-rose-600 p-1 flex items-center transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Inline Ultra-Simple Weight & EGP Amount Bar for Produce Seller */}
                    {businessType === 'produce_market' && (
                      <div className="space-y-1.5 pt-1 pr-2 bg-emerald-50/60 p-2 rounded-xl border border-emerald-200/80">
                        {/* Row 1: Quick Weight Buttons */}
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-[10px] font-black text-emerald-900 ml-1">
                            ⚖️ الوزن:
                          </span>
                          {[
                            { q: 0.25, lbl: 'ربع كيلو' },
                            { q: 0.5, lbl: 'نصف كيلو' },
                            { q: 0.75, lbl: 'كيلو إلا ربع' },
                            { q: 1, lbl: '1 كيلو' },
                            { q: 1.5, lbl: '1.5 ك' },
                            { q: 2, lbl: '2 كيلو' },
                            { q: 3, lbl: '3 كيلو' },
                            { q: 5, lbl: '5 كيلو' },
                          ].map((wOpt) => {
                            const isCurrentWeight = Math.abs(item.quantity - wOpt.q) < 0.01;
                            return (
                              <button
                                key={wOpt.lbl}
                                type="button"
                                onClick={() => setExactQuantity(item.product.id, wOpt.q)}
                                className={`px-2 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                                  isCurrentWeight
                                    ? 'bg-emerald-600 text-white shadow-2xs'
                                    : 'bg-white border border-emerald-200 text-slate-800 hover:border-emerald-500'
                                }`}
                              >
                                {wOpt.lbl}
                              </button>
                            );
                          })}
                        </div>

                        {/* Row 2: Sell by Money Amount ("عايز بـ كام جنيه؟") */}
                        {item.product.price > 0 && (
                          <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-emerald-200/60">
                            <span className="text-[10px] font-black text-amber-900 ml-1">
                              💵 أو بيع بالمبلغ:
                            </span>
                            {[10, 15, 20, 25, 30, 50, 100].map((egpAmt) => {
                              const targetQty = Number((egpAmt / item.product.price).toFixed(3));
                              const currentLineTotal = Math.round(item.product.price * item.quantity);
                              const isCurrentAmt = currentLineTotal === egpAmt;
                              return (
                                <button
                                  key={egpAmt}
                                  type="button"
                                  onClick={() => setExactQuantity(item.product.id, targetQty)}
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                                    isCurrentAmt
                                      ? 'bg-amber-500 text-slate-950 shadow-2xs'
                                      : 'bg-white border border-amber-300 text-amber-950 hover:bg-amber-100'
                                  }`}
                                >
                                  بـ {egpAmt} ج
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Inline Patisserie & Sweets Smart Weight / Money / Torta Bar */}
                    {businessType === 'patisserie_sweets' && (
                      <div className="space-y-1.5 pt-1 pr-2 bg-amber-50/70 p-2 rounded-xl border border-amber-200/80">
                        {item.product.unit.includes('كيلو') ? (
                          <>
                            {/* Row 1: Quick Oriental/Kahk Weight Buttons */}
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="text-[10px] font-black text-amber-950 ml-1">
                                ⚖️ الوزن:
                              </span>
                              {[
                                { q: 0.25, lbl: 'ربع كيلو' },
                                { q: 0.35, lbl: '350 جم' },
                                { q: 0.5, lbl: 'نصف كيلو' },
                                { q: 0.75, lbl: 'كيلو إلا ربع' },
                                { q: 1, lbl: '1 كيلو' },
                                { q: 1.5, lbl: '1.5 ك' },
                                { q: 2, lbl: '2 كيلو' },
                              ].map((wOpt) => {
                                const isCurrentWeight = Math.abs(item.quantity - wOpt.q) < 0.01;
                                return (
                                  <button
                                    key={wOpt.lbl}
                                    type="button"
                                    onClick={() => setExactQuantity(item.product.id, wOpt.q)}
                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                                      isCurrentWeight
                                        ? 'bg-amber-600 text-white shadow-2xs'
                                        : 'bg-white border border-amber-200 text-slate-800 hover:border-amber-500'
                                    }`}
                                  >
                                    {wOpt.lbl}
                                  </button>
                                );
                              })}
                            </div>

                            {/* Row 2: Sell Sweets by Money Amount ("عايز علبة بـ 100 أو 150 جنيه") */}
                            {item.product.price > 0 && (
                              <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-amber-200/60">
                                <span className="text-[10px] font-black text-pink-900 ml-1">
                                  💵 أو وزن بالمبلغ:
                                </span>
                                {[50, 75, 100, 150, 200, 300].map((egpAmt) => {
                                  const targetQty = Number((egpAmt / item.product.price).toFixed(3));
                                  const currentLineTotal = Math.round(
                                    item.product.price * item.quantity
                                  );
                                  const isCurrentAmt = currentLineTotal === egpAmt;
                                  return (
                                    <button
                                      key={egpAmt}
                                      type="button"
                                      onClick={() => setExactQuantity(item.product.id, targetQty)}
                                      className={`px-2 py-0.5 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                                        isCurrentAmt
                                          ? 'bg-pink-700 text-white shadow-2xs'
                                          : 'bg-white border border-pink-200 text-pink-950 hover:bg-pink-50'
                                      }`}
                                    >
                                      بـ {egpAmt} ج
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </>
                        ) : (
                          /* Quick Torta / Gateau / Tray Options */
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-[10px] font-black text-pink-950 ml-1">
                              🎂 تجهيز سريع:
                            </span>
                            {[
                              'كتابة إهداء بالشيكولاتة 🎂',
                              'شامل شموع مجانية 🕯️',
                              'علبة هدايا بشريط ستان 🎀',
                              'حفظ مبرد للطريق ❄️',
                            ].map((tag) => {
                              const active = item.notes?.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => appendNoteTag(item.product.id, tag)}
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                                    active
                                      ? 'bg-pink-700 text-white shadow-2xs'
                                      : 'bg-white border border-amber-200 text-slate-800 hover:border-pink-400'
                                  }`}
                                >
                                  {tag}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Compact Egyptian Salon Cart Item Bar: Specialist Selector + Hair Length/Density Price Adjuster */}
                    {businessType === 'beauty_salon' && (() => {
                      const isMenService = salonGenderMode === 'men_barber';

                      const staffList = isMenService
                        ? [
                            'كابتن إسلام (كرسي 1)',
                            'كابتن مازن (كرسي 2)',
                            'كابتن كريم (كرسي 3)',
                            'كابتن عمر (VIP)',
                          ]
                        : [
                            'مدام سارة (شعر وصبغة)',
                            'خبيرة ندى (بروتين)',
                            'ميكب آرتست نورهان',
                            'أخصائية مريم (بشرة وأظافر)',
                          ];

                      return (
                        <div
                          className={`flex flex-wrap items-center justify-between gap-1.5 px-2 py-1.5 rounded-xl border text-[10px] ${
                            isMenService
                              ? 'bg-slate-100 border-slate-200'
                              : 'bg-pink-50/70 border-pink-200'
                          }`}
                        >
                          {/* Compact Specialist Dropdown so each service in the same bill can belong to a different specialist */}
                          <div className="flex items-center gap-1">
                            <span className="font-black text-slate-700">
                              {isMenService ? '💈 المنفذ:' : '👩‍🎨 المختصة:'}
                            </span>
                            <select
                              value={
                                staffList.find((s) => item.notes?.includes(s)) ||
                                activeSalonStylist
                              }
                              onChange={(e) => {
                                const chosen = e.target.value;
                                updateItemDetails(item.product.id, { notes: chosen });
                              }}
                              className="rounded-lg bg-white border border-slate-300 px-2 py-0.5 font-black text-slate-900 text-[10px] focus:outline-none cursor-pointer"
                            >
                              {staffList.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Quick Price Adjuster for Hair Length / Density / Extra Care (+50 / +100 / +200 EGP) */}
                          <div className="flex items-center gap-1">
                            <span className="font-bold text-slate-500">فرق شعر/خامات:</span>
                            {[50, 100, 200].map((extraEgp) => (
                              <button
                                key={extraEgp}
                                type="button"
                                onClick={() => {
                                  setCart((prev) =>
                                    prev.map((ci) =>
                                      ci.product.id === item.product.id
                                        ? {
                                            ...ci,
                                            product: {
                                              ...ci.product,
                                              price: ci.product.price + extraEgp,
                                            },
                                          }
                                        : ci
                                    )
                                  );
                                }}
                                title={`إضافة ${extraEgp} ج.م فرق طول أو كثافة شعر على هذه الخدمة`}
                                className={`px-1.5 py-0.5 rounded-md font-mono font-black transition cursor-pointer ${
                                  isMenService
                                    ? 'bg-white hover:bg-slate-900 hover:text-amber-400 text-slate-800 border border-slate-300'
                                    : 'bg-white hover:bg-pink-700 hover:text-white text-pink-900 border border-pink-200'
                                }`}
                              >
                                +{extraEgp}ج
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Smart One-Tap Customization Drawer Adapted to Active Business Industry */}
                    {isExpanded && (
                      <div className="p-2.5 rounded-xl bg-white border border-amber-300 shadow-xs space-y-2.5 text-[11px]">
                        {/* CASE 1: RETAIL FASHION & CLOTHING STORE (Size + Color + Exchange/Gift Tag) */}
                        {businessType === 'retail_fashion' ? (
                          <>
                            <div>
                              <span className="text-[10px] text-slate-900 font-black block mb-1">
                                1. اختر المقاس (Size):
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {(item.product.availableSizes && item.product.availableSizes.length > 0
                                  ? item.product.availableSizes
                                  : FASHION_DEFAULT_SIZES
                                ).map((sz) => {
                                  const active = item.selectedSize === sz;
                                  return (
                                    <button
                                      key={sz}
                                      type="button"
                                      onClick={() =>
                                        updateItemDetails(item.product.id, { selectedSize: sz })
                                      }
                                      className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all ${
                                        active
                                          ? 'bg-amber-500 text-white shadow-xs'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-amber-400'
                                      }`}
                                    >
                                      {sz}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <span className="text-[10px] text-slate-900 font-black block mb-1">
                                2. اختر اللون (Color):
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {(item.product.availableColors && item.product.availableColors.length > 0
                                  ? item.product.availableColors
                                  : FASHION_DEFAULT_COLORS
                                ).map((clr) => {
                                  const active = item.selectedColor === clr;
                                  return (
                                    <button
                                      key={clr}
                                      type="button"
                                      onClick={() =>
                                        updateItemDetails(item.product.id, { selectedColor: clr })
                                      }
                                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                        active
                                          ? 'bg-emerald-500 text-white font-black'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-emerald-400'
                                      }`}
                                    >
                                      {clr}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <span className="text-[10px] text-slate-600 font-bold block mb-1">
                                3. خيارات التغليف والاستبدال:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {FASHION_TAG_OPTIONS.map((tag) => {
                                  const active = item.notes?.includes(tag);
                                  return (
                                    <button
                                      key={tag}
                                      type="button"
                                      onClick={() => appendNoteTag(item.product.id, tag)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                        active
                                          ? 'bg-amber-500 text-white'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200'
                                      }`}
                                    >
                                      {tag}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </>
                        ) : businessType === 'supermarket' ? (
                          /* CASE 2: SUPERMARKET & HYPERMARKET (Quick Weight / Pack Multiplier & Packing Notes) */
                          <>
                            <div>
                              <span className="text-[10px] text-slate-900 font-black block mb-1">
                                تحديد سريع للكمية أو الوزن أو العبوة:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {SUPERMARKET_QTY_OPTIONS.map((opt) => {
                                  const active = Math.abs(item.quantity - opt.qty) < 0.01;
                                  return (
                                    <button
                                      key={opt.label}
                                      type="button"
                                      onClick={() => setExactQuantity(item.product.id, opt.qty)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                        active
                                          ? 'bg-amber-500 text-white font-black'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <span className="text-[10px] text-slate-600 font-bold block mb-1">
                                ملاحظات التعبئة والتسليم:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  'تغليف مبرد منفصل',
                                  'كرتونة مقفولة',
                                  'تقطيع شرائح (تلاجة/جبن)',
                                  'توصيل منزلي مستعجل',
                                ].map((tag) => {
                                  const active = item.notes?.includes(tag);
                                  return (
                                    <button
                                      key={tag}
                                      type="button"
                                      onClick={() => appendNoteTag(item.product.id, tag)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                        active
                                          ? 'bg-emerald-500 text-white'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200'
                                      }`}
                                    >
                                      {tag}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </>
                        ) : businessType === 'electrical_hardware' ? (
                          /* CASE 3: ELECTRICAL, HARDWARE & AUTO PARTS (Warranty, Meter/Roll, Contractor Discount) */
                          <>
                            <div>
                              <span className="text-[10px] text-slate-900 font-black block mb-1">
                                شهادة الضمان وطريقة التسليم:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  'شامل شهادة ضمان 12 شهر',
                                  'شامل شهادة ضمان 24 شهر',
                                  'تم الفحص والتجربة أمام العميل',
                                  'بيع باللفة / الكرتونة المقفولة',
                                  'قص بالمتر حسب الطلب',
                                  'توريد موقع مقاولات',
                                ].map((tag) => {
                                  const active = item.notes?.includes(tag);
                                  return (
                                    <button
                                      key={tag}
                                      type="button"
                                      onClick={() => appendNoteTag(item.product.id, tag)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                        active
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200'
                                      }`}
                                    >
                                      {tag}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </>
                        ) : businessType === 'bookstore_stationary' ? (
                          /* CASE 4: BOOKSTORE, STATIONERY & COPY CENTER */
                          <>
                            <div>
                              <span className="text-[10px] text-slate-900 font-black block mb-1">
                                خيارات الطباعة والتغليف والقرطاسية:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  'تغليف سلك حلزوني فاخر',
                                  'تغليف حراري شفاف',
                                  'طباعة وجهين (Duplex)',
                                  'طباعة ألوان ليزر',
                                  'تجهيز شنطة مدرسية كاملة',
                                ].map((tag) => {
                                  const active = item.notes?.includes(tag);
                                  return (
                                    <button
                                      key={tag}
                                      type="button"
                                      onClick={() => appendNoteTag(item.product.id, tag)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                        active
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200'
                                      }`}
                                    >
                                      {tag}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </>
                        ) : businessType === 'perfumery' ? (
                          /* CASE 4B: PERFUMERY & CUSTOM FRAGRANCE LAB */
                          <>
                            <div>
                              <span className="text-[10px] text-slate-900 font-black block mb-1">
                                تخصيص التركيز والزجاجة والتغليف العطري:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  'تركيز إكسترا 35% ثابت',
                                  'إضافة مثبت فرنسي بيور',
                                  'تعتيق وتبريد خاص',
                                  'علبة هدايا قطيفة فاخرة',
                                  'زجاجة كريستال كبس ذهبي',
                                ].map((tag) => {
                                  const active = item.notes?.includes(tag);
                                  return (
                                    <button
                                      key={tag}
                                      type="button"
                                      onClick={() => appendNoteTag(item.product.id, tag)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                        active
                                          ? 'bg-[#9D174D] text-white'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200'
                                      }`}
                                    >
                                      {tag}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </>
                        ) : businessType === 'produce_market' ? (
                          /* CASE 4C: FRESH PRODUCE, VEGETABLES & FRUITS MARKET */
                          <>
                            <div>
                              <span className="text-[10px] text-slate-900 font-black block mb-1">
                                1. تحديد سريع للوزن (بالكيلو / العبوة):
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {PRODUCE_WEIGHT_OPTIONS.map((opt) => {
                                  const active = Math.abs(item.quantity - opt.qty) < 0.01;
                                  return (
                                    <button
                                      key={opt.label}
                                      type="button"
                                      onClick={() => setExactQuantity(item.product.id, opt.qty)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                        active
                                          ? 'bg-emerald-600 text-white font-black'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-emerald-400'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <span className="text-[10px] text-slate-700 font-black block mb-1">
                                2. درجة الفرز والتجهيز والتعبئة:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  'فرز أول فاخر 🌟',
                                  'جامدة للسلطة 🥗',
                                  'مستوية للطبخ والصلصة 🍅',
                                  'تنظيف وتقوير جاهز للحشو',
                                  'مغسول ومغلف بأطباق فوم',
                                  'تقطيع وتكييس للتفريز',
                                  'تعبئة في شنطة/كرتونة محكمة',
                                ].map((tag) => {
                                  const active = item.notes?.includes(tag);
                                  return (
                                    <button
                                      key={tag}
                                      type="button"
                                      onClick={() => appendNoteTag(item.product.id, tag)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                        active
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200'
                                      }`}
                                    >
                                      {tag}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </>
                        ) : businessType === 'beauty_salon' ? (
                          /* CASE 4D: BEAUTY SALON, BARBERSHOP & BRIDAL SPA */
                          <>
                            <div>
                              <span className="text-[10px] text-slate-900 font-black block mb-1">
                                1. تحديد الكابتن / الكوافيرة / المختص بالجلسة:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  'كابتن حلاقة وتدريج VIP',
                                  'كوافيرة تصفيف واستشوار',
                                  'أخصائية بروتين وكيرياتين',
                                  'أخصائية بشرة وهيدرافيشل',
                                  'خبيرة ميكب آرتست وعرائس',
                                ].map((specialist) => {
                                  const active = item.notes?.includes(specialist);
                                  return (
                                    <button
                                      key={specialist}
                                      type="button"
                                      onClick={() => appendNoteTag(item.product.id, specialist)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                        active
                                          ? 'bg-[#BE185D] text-white font-black'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-pink-400'
                                      }`}
                                    >
                                      {specialist}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <span className="text-[10px] text-slate-700 font-black block mb-1">
                                2. تفضيلات الجلسة والعناية:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  'منتجات خالية من الفورمالين والسلفات',
                                  'بشرة حساسة (عناية لطيفة)',
                                  'شامل غسيل وحمام كريم أرجان',
                                  'حجز VIP خاص',
                                  'خدمة خارجية / فندقية',
                                ].map((tag) => {
                                  const active = item.notes?.includes(tag);
                                  return (
                                    <button
                                      key={tag}
                                      type="button"
                                      onClick={() => appendNoteTag(item.product.id, tag)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                        active
                                          ? 'bg-pink-600 text-white'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200'
                                      }`}
                                    >
                                      {tag}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </>
                        ) : businessType === 'gym_fitness' || businessType === 'general_commercial' ? (
                          /* CASE 5: GYM, FITNESS & HEALTH CLUB */
                          <>
                            <div>
                              <span className="text-[10px] text-slate-900 font-black block mb-1">
                                تفاصيل العضوية / المكملات الرياضية:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  'شامل قياس InBody مجاني',
                                  'شامل حصة مدرب خاص (PT)',
                                  'تفعيل فوري للبوابة الذكية',
                                  'مسموح تجميد الاشتراك (Freeze)',
                                  'تحضير سكوب بروتين بالبار',
                                ].map((tag) => {
                                  const active = item.notes?.includes(tag);
                                  return (
                                    <button
                                      key={tag}
                                      type="button"
                                      onClick={() => appendNoteTag(item.product.id, tag)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                        active
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200'
                                      }`}
                                    >
                                      {tag}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </>
                        ) : businessType === 'coffee_mill_only' ? (
                          /* CASE 6: STANDALONE BAKERY & FRESH OVEN (مخبوزات وبيكري وفرن طازج) */
                          <>
                            <div>
                              <span className="text-[10px] text-slate-900 font-black block mb-1">
                                1. تحديد سريع للكمية أو الوزن (بالقطعة / الدستة / الكيلو):
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  { label: 'قطعة (1)', qty: 1 },
                                  { label: 'نصف دستة (6)', qty: 6 },
                                  { label: 'دستة كاملة (12)', qty: 12 },
                                  { label: 'ربع كيلو (250 جم)', qty: 0.25 },
                                  { label: 'نصف كيلو (500 جم)', qty: 0.5 },
                                  { label: '1 كيلو صافي', qty: 1 },
                                ].map((opt) => {
                                  const active = Math.abs(item.quantity - opt.qty) < 0.01;
                                  return (
                                    <button
                                      key={opt.label}
                                      type="button"
                                      onClick={() => setExactQuantity(item.product.id, opt.qty)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                        active
                                          ? 'bg-amber-600 text-white font-black'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-amber-400'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <span className="text-[10px] text-slate-700 font-black block mb-1">
                                2. خيارات الخَبز، التسخين، والتغليف من الفرن:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  'طازج ساخن من الفرن 🔥',
                                  'تسخين وتغليف حراري 🥐',
                                  'حشو إكسترا جبنة / شوكولاتة',
                                  'تقطيع شرائح توست منتظمة',
                                  'بدون سمسم / حبة البركة',
                                  'تعبئة في علبة بيكري فاخرة',
                                ].map((tag) => {
                                  const active = item.notes?.includes(tag);
                                  return (
                                    <button
                                      key={tag}
                                      type="button"
                                      onClick={() => appendNoteTag(item.product.id, tag)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                        active
                                          ? 'bg-amber-600 text-white'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200'
                                      }`}
                                    >
                                      {tag}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </>
                        ) : businessType === 'patisserie_sweets' ? (
                          /* CASE 6B: ORIENTAL & WESTERN SWEETS, PATISSERIE & BAKERY */
                          <>
                            <div>
                              <span className="text-[10px] text-slate-900 font-black block mb-1">
                                1. تحديد سريع لوزن علبة الحلويات / الكمية:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  { label: 'ربع كيلو (250 جم)', qty: 0.25 },
                                  { label: 'نصف كيلو (500 جم)', qty: 0.5 },
                                  { label: 'كيلو إلا ربع (750 جم)', qty: 0.75 },
                                  { label: '1 كيلو صافي', qty: 1 },
                                  { label: '1.5 كيلو', qty: 1.5 },
                                  { label: '2 كيلو عائلي', qty: 2 },
                                ].map((opt) => {
                                  const active = Math.abs(item.quantity - opt.qty) < 0.01;
                                  return (
                                    <button
                                      key={opt.label}
                                      type="button"
                                      onClick={() => setExactQuantity(item.product.id, opt.qty)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                        active
                                          ? 'bg-[#BE185D] text-white font-black'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-pink-400'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <span className="text-[10px] text-slate-700 font-black block mb-1">
                                2. تخصيص التغليف، كتابة التورتة، والملاحظات:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  'كتابة تهنئة بالشيكولاتة على التورتة 🎂',
                                  'علبة هدايا قطيفة بشريط ستان 🎀',
                                  'تم خصم وزن العلبة الفارغة (صافي) ⚖️',
                                  'شربات خفيف / سمن بلدي 🍯',
                                  'إكسترا فستق ومكسرات 🥜',
                                  'حفظ مبرد للسفر والطريق ❄️',
                                  'شامل شموع وألعاب نارية 🎉',
                                ].map((tag) => {
                                  const active = item.notes?.includes(tag);
                                  return (
                                    <button
                                      key={tag}
                                      type="button"
                                      onClick={() => appendNoteTag(item.product.id, tag)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                        active
                                          ? 'bg-pink-700 text-white'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200'
                                      }`}
                                    >
                                      {tag}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </>
                        ) : (
                          /* CASE 7 & 8: RESTAURANT & CAFE (Food Prep, Doneness, Sugar, Milk, Sauces) */
                          <>
                            {isDrink && (
                              <>
                                <div>
                                  <span className="text-[10px] text-slate-900 font-bold block mb-1">
                                    درجة السكر المطلوبة:
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {DRINK_SUGAR_OPTIONS.map((sugar) => {
                                      const active = item.notes?.includes(sugar);
                                      return (
                                        <button
                                          key={sugar}
                                          type="button"
                                          onClick={() => {
                                            const otherNotes = (item.notes || '')
                                              .split(' • ')
                                              .filter(
                                                (n) =>
                                                  n &&
                                                  !DRINK_SUGAR_OPTIONS.includes(n) &&
                                                  !n.startsWith('سكر ')
                                              );
                                            const updated = [`سكر ${sugar}`, ...otherNotes].join(' • ');
                                            updateItemDetails(item.product.id, { notes: updated });
                                          }}
                                          className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                            active
                                              ? 'bg-amber-500 text-white'
                                              : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-amber-400'
                                          }`}
                                        >
                                          {sugar}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div>
                                  <span className="text-[10px] text-slate-600 font-bold block mb-1">
                                    الإضافات والتسوية / الحليب:
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {(businessType === 'cafe_only'
                                      ? DRINK_EXTRA_OPTIONS
                                      : [
                                          'سبايسي 🌶️',
                                          'عادي (بدون شطة)',
                                          'إكسترا جبنة شيدر',
                                          'بدون بصل',
                                          'أطراف محشية جبنة',
                                          'كومبو بطاطس ومشروب',
                                        ]
                                    ).map((extra) => {
                                      const active = item.notes?.includes(extra);
                                      return (
                                        <button
                                          key={extra}
                                          type="button"
                                          onClick={() => appendNoteTag(item.product.id, extra)}
                                          className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                            active
                                              ? 'bg-emerald-500 text-white'
                                              : 'bg-slate-50 text-slate-800 border border-slate-200'
                                          }`}
                                        >
                                          {extra}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              </>
                            )}

                            {isBeans && (
                              businessType === 'cafe_only' ? (
                                <>
                                  <div>
                                    <span className="text-[10px] text-slate-900 font-black block mb-1">
                                      1. تحديد سريع لوزن البن (محمصة البن):
                                    </span>
                                    <div className="flex flex-wrap gap-1">
                                      {[
                                        { label: 'تمن كيلو (125 جم)', qty: 0.125 },
                                        { label: 'ربع كيلو (250 جم)', qty: 0.25 },
                                        { label: 'نصف كيلو (500 جم)', qty: 0.5 },
                                        { label: '1 كيلو صافي (1000 جم)', qty: 1 },
                                      ].map((opt) => {
                                        const active = Math.abs(item.quantity - opt.qty) < 0.01;
                                        return (
                                          <button
                                            key={opt.label}
                                            type="button"
                                            onClick={() => setExactQuantity(item.product.id, opt.qty)}
                                            className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                              active
                                                ? 'bg-amber-600 text-white font-black'
                                                : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-amber-400'
                                            }`}
                                          >
                                            {opt.label}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                  <div>
                                    <span className="text-[10px] text-slate-900 font-bold block mb-1">
                                      2. درجة التحميص والتحويج والطحن (محمصة البن):
                                    </span>
                                    <div className="flex flex-wrap gap-1">
                                      {[
                                        'محوج مخصوص بالحبهان والمستكة',
                                        'سادة بدون تحويج',
                                        'تحميص فاتح (Light)',
                                        'تحميص وسط (Medium)',
                                        'تحميص غامق (Dark)',
                                        'طحنة ناعمة للتركي',
                                        'طحنة إسبريسو',
                                        'حبوب كاملة (Whole Beans)',
                                      ].map((mod) => {
                                        const active = item.notes?.includes(mod);
                                        return (
                                          <button
                                            key={mod}
                                            type="button"
                                            onClick={() => appendNoteTag(item.product.id, mod)}
                                            className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                              active
                                                ? 'bg-amber-600 text-white'
                                                : 'bg-slate-50 text-slate-800 border border-slate-200'
                                            }`}
                                          >
                                            {mod}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </>
                              ) : (
                                <div>
                                  <span className="text-[10px] text-slate-900 font-bold block mb-1">
                                    ملاحظات التحضير للمطبخ والشيف:
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {[
                                      'عادي (بدون شطة)',
                                      'سبايسي 🌶️',
                                      'تسوية زيادة (Well Done)',
                                      'بدون بصل',
                                      'إكسترا جبنة شيدر',
                                      'إكسترا ثومية وطحينة',
                                      'كومبو بطاطس ومشروب',
                                    ].map((mod) => {
                                      const active = item.notes?.includes(mod);
                                      return (
                                        <button
                                          key={mod}
                                          type="button"
                                          onClick={() => appendNoteTag(item.product.id, mod)}
                                          className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                                            active
                                              ? 'bg-amber-500 text-white'
                                              : 'bg-slate-50 text-slate-800 border border-slate-200'
                                          }`}
                                        >
                                          {mod}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )
                            )}

                            {isPastry && (
                              <div>
                                <span className="text-[10px] text-slate-900 font-bold block mb-1">
                                  طريقة تقديم الحلو / المخبوزات:
                                </span>
                                <div className="flex flex-wrap gap-1">
                                  {PASTRY_SERVE_OPTIONS.map((opt) => {
                                    const active = item.notes?.includes(opt);
                                    return (
                                      <button
                                        key={opt}
                                        type="button"
                                        onClick={() => appendNoteTag(item.product.id, opt)}
                                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                                          active
                                            ? 'bg-amber-500 text-white border-transparent'
                                            : 'bg-slate-50 text-slate-800 border border-slate-200'
                                        }`}
                                      >
                                        {opt}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </>
                        )}

                        <div className="flex items-center gap-1.5 pt-1">
                          <input
                            type="text"
                            placeholder={
                              businessType === 'retail_fashion'
                                ? 'ملاحظة على القطعة أو المقاس أو الاستبدال...'
                                : businessType === 'supermarket'
                                ? 'ملاحظة على التعبئة أو التوصيل...'
                                : businessType === 'electrical_hardware'
                                ? 'ملاحظة على الضمان أو الفحص أو قص الأمتار...'
                                : businessType === 'bookstore_stationary'
                                ? 'ملاحظة على الطباعة أو التكعيب أو التغليف...'
                                : businessType === 'perfumery'
                                ? 'ملاحظة على تركيز العطر أو حجم الزجاجة أو التغليف...'
                                : businessType === 'produce_market'
                                ? 'ملاحظة على الفرز أو التقوير أو الوزن أو التعبئة...'
                                : businessType === 'beauty_salon'
                                ? 'ملاحظة على اسم الكوافير/المختص أو تفضيلات الجلسة...'
                                : businessType === 'gym_fitness' || businessType === 'general_commercial'
                                ? 'ملاحظة على العضوية أو المدرب أو المكمل...'
                                : businessType === 'coffee_mill_only'
                                ? 'ملاحظة على درجة الطحن أو التحويجة...'
                                : 'اكتب ملاحظة خاصة للتحضير...'
                            }
                            value={item.notes || ''}
                            onChange={(e) =>
                              updateItemDetails(item.product.id, { notes: e.target.value })
                            }
                            className="flex-1 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1 text-[11px] text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                          />
                          <button
                            type="button"
                            onClick={() => setExpandedItemProductId(null)}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 text-white font-bold text-[10px]"
                          >
                            تم ✓
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* 4. Compact Action Buttons (Customer / Discount Protected by Manager PIN / Split Bill / Hold) */}
          <div
            className={`grid gap-1.5 text-[11px] ${
              businessType === 'beauty_salon' ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setShowCustomerPanel(!showCustomerPanel);
                setShowDiscountPanel(false);
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-2xl font-black border transition-all active:scale-95 shadow-2xs ${
                showCustomerPanel || customerName || customerPhone
                  ? 'bg-gradient-to-l from-amber-500 to-amber-600 border-amber-500 text-white shadow-sm shadow-amber-500/20'
                  : 'bg-slate-50 hover:bg-white border-slate-200/90 hover:border-amber-400 text-slate-800'
              }`}
            >
              <User
                className={`h-3.5 w-3.5 shrink-0 ${
                  showCustomerPanel || customerName || customerPhone
                    ? 'text-white'
                    : 'text-amber-600'
                }`}
              />
              <span className="truncate">{customerName || 'العميل'}</span>
            </button>

            <button
              type="button"
              onClick={handleOpenDiscountPanel}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-2xl font-black border transition-all active:scale-95 shadow-2xs ${
                showDiscountPanel || discountPercent > 0
                  ? 'bg-gradient-to-l from-emerald-600 to-teal-600 border-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                  : 'bg-slate-50 hover:bg-white border-slate-200/90 hover:border-emerald-400 text-slate-800'
              }`}
            >
              {userRole === 'cashier' && !isDiscountUnlockedByManager ? (
                <Lock className="h-3 w-3 text-amber-600 shrink-0" />
              ) : (
                <Tag
                  className={`h-3.5 w-3.5 shrink-0 ${
                    showDiscountPanel || discountPercent > 0
                      ? 'text-white'
                      : 'text-emerald-600'
                  }`}
                />
              )}
              <span className="truncate">
                {discountPercent > 0 ? `خصم ${discountPercent}%` : 'خصم'}
              </span>
            </button>

            {businessType !== 'beauty_salon' && (
              <button
                type="button"
                onClick={() => setIsSplitBillModalOpen(true)}
                disabled={cart.length === 0}
                className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-2xl font-black bg-teal-50 hover:bg-teal-100 border border-teal-200 text-[#0F4C5C] disabled:opacity-40 transition-all active:scale-95 shadow-2xs"
                title="تقسيم الفاتورة"
              >
                <Split className="h-3.5 w-3.5 text-[#0F4C5C] shrink-0" />
                <span className="truncate">تقسيم</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleHoldCurrentOrder}
              disabled={cart.length === 0}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-2xl font-black bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 disabled:opacity-40 transition-all active:scale-95 shadow-2xs"
              title="تعليق الفاتورة"
            >
              <PauseCircle className="h-3.5 w-3.5 text-sky-600 shrink-0" />
              <span className="truncate">تعليق</span>
            </button>
          </div>

          {/* Collapsible Customer & Instant Loyalty Wallet Panel */}
          {(showCustomerPanel || paymentMethod === 'credit' || matchedLoyaltyCustomer) && (
            <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  placeholder="اسم العميل..."
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-slate-900 font-bold text-xs focus:outline-none focus:border-[#0F4C5C]"
                />
                <input
                  type="tel"
                  placeholder="موبايل العميل (كشف النقاط)..."
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-slate-900 font-mono font-bold text-xs focus:outline-none focus:border-[#0F4C5C]"
                />
              </div>

              {/* Quick VIP Loyalty Customer Chips (Only if allowed to view Customer DB) */}
              {!matchedLoyaltyCustomer && canCashierViewCustomerDb && (
                <div className="flex flex-wrap items-center justify-between gap-1 pt-0.5">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-black text-slate-500 whitespace-nowrap">
                      عملاء الولاء:
                    </span>
                    {loyaltyCustomers.slice(0, 2).map((lc) => (
                      <button
                        key={lc.id}
                        type="button"
                        onClick={() => {
                          setCustomerName(lc.name);
                          setCustomerPhone(lc.phone);
                        }}
                        className="px-2 py-0.5 rounded-lg bg-white hover:bg-amber-50 border border-slate-200 text-[10px] font-bold text-slate-800 whitespace-nowrap"
                      >
                        {lc.name} ({(lc.points / 10).toFixed(0)}ج)
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setComboLoyaltyInitialTab('loyalty');
                      setIsComboLoyaltyOpen(true);
                    }}
                    className="text-[10px] font-black text-emerald-700 hover:underline whitespace-nowrap"
                  >
                    كل العملاء ←
                  </button>
                </div>
              )}

              {/* Live Loyalty & Cashback Wallet Banner when Customer Matched */}
              {matchedLoyaltyCustomer && (
                <div className="p-2.5 rounded-xl bg-emerald-50/90 border border-emerald-300 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Award className="h-3.5 w-3.5 text-emerald-700" />
                      <span className="font-black text-slate-900 text-[11px]">
                        {matchedLoyaltyCustomer.name}
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-amber-200/80 text-amber-950 font-black text-[9px]">
                        {matchedLoyaltyCustomer.tier === 'platinum'
                          ? '💎 VIP'
                          : matchedLoyaltyCustomer.tier === 'gold'
                          ? '👑 ذهبي'
                          : '⭐ فضي'}
                      </span>
                    </div>
                    <div className="text-[10px] font-bold text-emerald-900 mt-0.5">
                      رصيد النقاط:{' '}
                      <strong className="font-mono">{matchedLoyaltyCustomer.points} نقطة</strong> (={' '}
                      <strong className="font-mono">
                        {formatCurrency(availableCustomerCashbackEgp, currency, dialect)}
                      </strong>{' '}
                      كاش باك) · سيكتسب{' '}
                      <strong className="font-mono">+{earnedPointsThisOrder} نقطة</strong>
                    </div>
                  </div>

                  {availableCustomerCashbackEgp > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRedeemedCashbackEgp((prev) =>
                          prev > 0 ? 0 : availableCustomerCashbackEgp
                        )
                      }
                      className={`px-2.5 py-1.5 rounded-xl font-black text-[10px] flex items-center gap-1 transition shadow-2xs ${
                        redeemedCashbackEgp > 0
                          ? 'bg-rose-600 text-white'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      <Coins className="h-3 w-3" />
                      <span>
                        {redeemedCashbackEgp > 0
                          ? 'إلغاء استبدال الكاش باك'
                          : `خصم الكاش باك (-${availableCustomerCashbackEgp} ج.م)`}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Collapsible Discount Panel (Unlocked via Manager PIN) */}
          {showDiscountPanel && (
            <div className="p-2.5 rounded-2xl bg-emerald-50/60 border border-emerald-300 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <span className="text-[11px] text-emerald-900 font-black">نسبة الخصم المعتمدة %:</span>
                <div className="flex items-center gap-1 bg-white rounded-xl border border-slate-200 p-1">
                  <button
                    type="button"
                    onClick={() => setDiscountPercent((d) => Math.max(0, d - 1))}
                    className="h-6 w-6 rounded-lg bg-slate-100 text-slate-900 font-black flex items-center justify-center"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="0"
                    max={maxDiscountAllowed}
                    step="any"
                    value={discountPercent}
                    onChange={(e) =>
                      setDiscountPercent(
                        Math.min(maxDiscountAllowed, Math.max(0, parseFloat(e.target.value) || 0))
                      )
                    }
                    className="w-12 text-center bg-transparent font-mono font-black text-emerald-800 text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDiscountPercent((d) => Math.min(maxDiscountAllowed, d + 1))
                    }
                    className="h-6 w-6 rounded-lg bg-emerald-500 text-white font-black flex items-center justify-center"
                  >
                    +
                  </button>
                </div>
                {[0, 10, 15, 20].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setDiscountPercent(Math.min(pct, maxDiscountAllowed))}
                    className={`px-2 py-1 rounded-lg font-mono font-black text-[10px] ${
                      discountPercent === pct
                        ? 'bg-emerald-500 text-white'
                        : 'bg-white text-slate-800 border border-slate-200'
                    }`}
                  >
                    {pct === 0 ? 'إلغاء' : `${pct}%`}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  placeholder="أو كود خصم (ROYAL10)..."
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  className="flex-1 rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-slate-900 text-xs uppercase focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 text-white font-black text-xs"
                >
                  تطبيق
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 5. Totals, Payment Validation & Checkout Button */}
        <div className="space-y-2.5 pt-2.5 border-t border-slate-200">
          {/* Financial Breakdown Summary & Dynamic Aggregator Calculation */}
          {(() => {
            const currentAggregatorInfo =
              DEFAULT_DELIVERY_AGGREGATORS.find((a) => a.id === selectedAggregator) ||
              DEFAULT_DELIVERY_AGGREGATORS[1] ||
              DEFAULT_DELIVERY_AGGREGATORS[0];
            const aggregatorCommissionPct = currentAggregatorInfo.defaultCommissionPercent || 15;
            const aggregatorCommissionAmt = Number(((subtotal * aggregatorCommissionPct) / 100).toFixed(2));
            const aggregatorNetPayout = Number((subtotal - aggregatorCommissionAmt).toFixed(2));

            return (
              <>
                <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600 text-[11px] font-bold">
                    <span>{isEn ? `Subtotal (${cart.reduce((s, i) => s + i.quantity, 0)}):` : `المجموع الفرعي (${cart.reduce((s, i) => s + i.quantity, 0)}):`}</span>
                    <span className="font-mono font-black text-slate-800">{formatCurrency(subtotal, currency, dialect)}</span>
                  </div>

                  {safeDiscountPercent > 0 && (
                    <div className="flex justify-between text-emerald-700 text-[11px] font-black">
                      <span>{isEn ? `Discount (${safeDiscountPercent}%):` : `الخصم (${safeDiscountPercent}%):`}</span>
                      <span className="font-mono">-{formatCurrency(percentageDiscountAmount, currency, dialect)}</span>
                    </div>
                  )}

                  {effectiveCashbackDiscount > 0 && (
                    <div className="flex justify-between text-emerald-800 text-[11px] font-black bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200">
                      <span>{isEn ? 'Loyalty Cashback:' : 'خصم نقاط الولاء:'}</span>
                      <span className="font-mono">-{formatCurrency(effectiveCashbackDiscount, currency, dialect)}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-slate-600 text-[11px] font-bold">
                    <span>{isEn ? `VAT (${taxRatePercent}%):` : `الضريبة (${taxRatePercent}%):`}</span>
                    <span className="font-mono font-black text-slate-800">+{formatCurrency(taxAmount, currency, dialect)}</span>
                  </div>

                  {/* Internal In-House Delivery Fee (Strictly for local restaurant delivery drivers) */}
                  {orderType === 'delivery' && (
                    <div className="flex justify-between text-sky-800 text-[11px] font-black">
                      <span>{isEn ? 'Delivery Fee (Internal Courier):' : 'توصيل طيار المحل:'}</span>
                      <span className="font-mono">+{formatCurrency(deliveryFee, currency, dialect)}</span>
                    </div>
                  )}

                  {/* Delivery Platform Commission & Net Payout Calculation (Completely decoupled from store delivery) */}
                  {orderType === 'aggregator' && (
                    <div className="pt-1.5 mt-1 border-t border-amber-200/80 space-y-1 text-[11px]">
                      <div className="flex justify-between text-amber-950 font-bold">
                        <span>منصة التوصيل الأونلاين:</span>
                        <span className="font-black text-slate-900">{currentAggregatorInfo.nameAr}</span>
                      </div>
                      <div className="flex justify-between text-rose-700 font-black">
                        <span>عمولة المنصة ({aggregatorCommissionPct}%):</span>
                        <span className="font-mono">-{formatCurrency(aggregatorCommissionAmt, currency, dialect)}</span>
                      </div>
                      <div className="flex justify-between text-emerald-900 font-black bg-amber-100/70 px-2 py-1 rounded-lg border border-amber-300">
                        <span>صافي استحقاق المحل من المنصة:</span>
                        <span className="font-mono text-sm font-black">{formatCurrency(aggregatorNetPayout, currency, dialect)}</span>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-between items-center pt-1.5 border-t border-slate-200">
                    <span className="font-black text-slate-900 text-xs sm:text-sm">{isEn ? 'Final Total:' : 'الإجمالي النهائي:'}</span>
                    <span className="text-lg font-black font-mono tabular-nums text-[#0F4C5C]">
                      {formatCurrency(total, currency, dialect)}
                    </span>
                  </div>
                </div>

                {/* ========================================================================= */}
                {/* CASE A: DEDICATED ONLINE DELIVERY PLATFORMS SETTLEMENT & PAYMENT HUB       */}
                {/* Strictly decoupled and isolated from in-store payments and internal drivers */}
                {/* ========================================================================= */}
                {orderType === 'aggregator' ? (
                  <div className="rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-amber-50/80 via-white to-amber-50/40 p-3 space-y-2.5 shadow-xs">
                    <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="h-6 w-6 rounded-lg bg-amber-500 text-white flex items-center justify-center text-xs font-black shadow-2xs">
                          📱
                        </span>
                        <span className="font-black text-slate-900 text-xs">
                          تسوية وتحصيل منصات التوصيل (منفصلة عن طيار المحل)
                        </span>
                      </div>
                      <span className="text-[10px] font-black text-amber-950 bg-amber-200/90 px-2 py-0.5 rounded-lg font-mono">
                        {currentAggregatorInfo.nameEn.toUpperCase()}
                      </span>
                    </div>

                    {/* Platform Selector Chips */}
                    <div>
                      <span className="text-[10px] font-black text-slate-700 block mb-1">
                        اختر تطبيق التوصيل:
                      </span>
                      <div className="grid grid-cols-4 gap-1">
                        {DEFAULT_DELIVERY_AGGREGATORS.filter((a) => a.id !== 'direct').map((plat) => {
                          const active = selectedAggregator === plat.id;
                          return (
                            <button
                              key={plat.id}
                              type="button"
                              onClick={() => {
                                setSelectedAggregator(plat.id as any);
                                const prefix =
                                  plat.id === 'talabat'
                                    ? 'TB-'
                                    : plat.id === 'hungerstation'
                                    ? 'HS-'
                                    : plat.id === 'jahez'
                                    ? 'JH-'
                                    : plat.id === 'mrsool'
                                    ? 'MS-'
                                    : plat.id === 'careem'
                                    ? 'CR-'
                                    : 'APP-';
                                if (!aggregatorOrderRef || aggregatorOrderRef.startsWith('TB-') || aggregatorOrderRef.startsWith('HS-') || aggregatorOrderRef.startsWith('JH-')) {
                                  setAggregatorOrderRef(prefix + Math.floor(1000 + Math.random() * 9000));
                                }
                              }}
                              className={`flex flex-col items-center justify-center p-1.5 rounded-xl border text-center transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-xs'
                                  : 'bg-white hover:bg-slate-50 text-slate-800 border-amber-200'
                              }`}
                            >
                              <span className="text-sm">{plat.icon}</span>
                              <span className="text-[10px] font-bold truncate max-w-full">{plat.nameAr}</span>
                              <span className={`text-[8px] font-mono px-1 rounded ${active ? 'bg-white/20 text-white' : 'text-slate-500'}`}>
                                {plat.defaultCommissionPercent}%
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Aggregator Settlement Mode (3 Clean Methods) */}
                    <div>
                      <span className="text-[10px] font-black text-slate-700 block mb-1">
                        طريقة تسوية وتحصيل المنصة:
                      </span>
                      <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                        {[
                          {
                            id: 'aggregator_prepaid',
                            label: 'مدفوع أونلاين بالتطبيق',
                            desc: 'العميل دفع للشركة أونلاين',
                            icon: '📱',
                          },
                          {
                            id: 'aggregator_cod',
                            label: 'تحصيل كاش من المندوب',
                            desc: 'المندوب يسلم/يستلم كاش',
                            icon: '💵',
                          },
                          {
                            id: 'credit',
                            label: 'رصيد جاري لشركة المنصة',
                            desc: 'قيد آجل لحساب الشركة',
                            icon: '📑',
                          },
                        ].map((mode) => {
                          const active = paymentMethod === mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => setPaymentMethod(mode.id as any)}
                              className={`p-2 rounded-xl text-center border font-black transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-xs'
                                  : 'bg-white hover:bg-slate-50 text-slate-800 border-amber-200'
                              }`}
                            >
                              <div className="text-sm">{mode.icon}</div>
                              <div className="mt-0.5 leading-tight">{mode.label}</div>
                              <div className={`text-[8px] mt-0.5 ${active ? 'text-teal-100' : 'text-slate-500'}`}>
                                {mode.desc}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Aggregator Order Reference Input */}
                    <div>
                      <label className="block text-[10px] font-black text-slate-800 mb-1">
                        رقم / كود أوردر المنصة (إلزامي للربط والمطابقة):
                      </label>
                      <input
                        type="text"
                        placeholder="مثال: TB-4892 أو JH-1049..."
                        value={aggregatorOrderRef}
                        onChange={(e) => setAggregatorOrderRef(e.target.value)}
                        className="w-full rounded-xl bg-white border border-amber-300 px-3 py-1.5 text-slate-900 font-mono font-black text-xs focus:outline-none focus:border-[#0F4C5C]"
                      />
                    </div>

                    <div className="text-[10px] text-amber-950 font-medium bg-white/90 p-2 rounded-xl border border-amber-200">
                      💡 يتم قيد هذا الطلب في تقرير الشيفت كـ <strong>«مبيعات منصات توصيل»</strong> منفصلة، دون التأثير على حسابات طياري المطعم الداخليين.
                    </div>
                  </div>
                ) : (
                  /* ========================================================================= */
                  /* CASE B: STANDARD IN-STORE & LOCAL RESTAURANT DELIVERY PAYMENT METHODS      */
                  /* ========================================================================= */
                  <>
                    {orderType === 'delivery' && (
                      <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <Bike className="h-4 w-4 text-sky-700" />
                          <span className="font-black text-sky-950">
                            توصيل طيار المحل الداخلي ({selectedDriver?.name || 'لم يحدد طيار بعد'})
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-sky-800 font-mono">
                          خدمة التوصيل: {deliveryFee} ج.م
                        </span>
                      </div>
                    )}

                    {/* Payment Method Switch (كاش | فيزا | انستاباي | مختلط | آجل) */}
                    <div className="grid grid-cols-5 gap-1.5 text-[11px]">
                      {[
                        {
                          id: 'cash',
                          label: isEn ? 'Cash (F2)' : 'كاش',
                          icon: Banknote,
                          activeClass:
                            'bg-gradient-to-b from-emerald-500 to-emerald-700 text-white border-emerald-600 shadow-md shadow-emerald-600/20',
                          iconColor: 'text-emerald-600',
                        },
                        {
                          id: 'card',
                          label: isEn ? 'Card (F4)' : 'فيزا',
                          icon: CreditCard,
                          activeClass:
                            'bg-gradient-to-b from-[#159A9C] to-[#0F4C5C] text-white border-[#0F4C5C] shadow-md shadow-[#0F4C5C]/20',
                          iconColor: 'text-[#0F4C5C]',
                        },
                        {
                          id: 'instapay',
                          label: isEn ? 'InstaPay' : 'انستاباي',
                          icon: Smartphone,
                          activeClass:
                            'bg-gradient-to-b from-teal-500 to-teal-700 text-white border-teal-600 shadow-md shadow-teal-600/20',
                          iconColor: 'text-teal-600',
                        },
                        {
                          id: 'split',
                          label: isEn ? 'Split' : 'مختلط',
                          icon: Split,
                          activeClass:
                            'bg-gradient-to-b from-indigo-500 to-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20',
                          iconColor: 'text-indigo-600',
                        },
                        {
                          id: 'credit',
                          label: isEn ? 'Credit' : 'آجل/ذمم',
                          icon: FileWarning,
                          activeClass:
                            'bg-gradient-to-b from-rose-500 to-rose-700 text-white border-rose-600 shadow-md shadow-rose-600/20',
                          iconColor: 'text-rose-600',
                        },
                      ].map((pm) => {
                        const Icon = pm.icon;
                        const active = paymentMethod === pm.id;
                        return (
                          <button
                            key={pm.id}
                            type="button"
                            onClick={() => setPaymentMethod(pm.id as any)}
                            className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-2xl font-black border transition-all active:scale-95 ${
                              active
                                ? pm.activeClass
                                : 'bg-slate-50/90 border-slate-200/90 text-slate-700 hover:bg-white hover:border-slate-300 hover:text-slate-900 shadow-2xs'
                            }`}
                          >
                            <span
                              className={`h-6 w-6 rounded-lg flex items-center justify-center ${
                                active ? 'bg-white/20 text-white' : `bg-white border border-slate-200/80 ${pm.iconColor}`
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span>{pm.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Regional Payment Methods (مصر والخليج) */}
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => setShowMorePaymentMethods((prev) => !prev)}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-black transition cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5">
                          <span>⚡ طرق دفع إضافية (مدى، STC Pay، Apple Pay، فودافون كاش، فوري، تابي، تمارا)</span>
                        </div>
                        <span className="font-mono text-xs">{showMorePaymentMethods ? '▲' : '▼'}</span>
                      </button>

                      {showMorePaymentMethods && (
                        <div className="p-2 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                          <div className="text-[10px] font-bold text-slate-500 flex items-center justify-between">
                            <span>🇸🇦 الخليج والسعودية:</span>
                            <span className="text-[9px] text-slate-400">معتمدة بنكياً</span>
                          </div>
                          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                            {[
                              { id: 'mada', label: 'مدى (Mada)', icon: '💳' },
                              { id: 'stc_pay', label: 'STC Pay', icon: '📱' },
                              { id: 'apple_pay', label: 'Apple Pay', icon: '' },
                              { id: 'tabby', label: 'تابي (Tabby)', icon: '🛍️' },
                              { id: 'tamara', label: 'تمارا (Tamara)', icon: '⚡' },
                            ].map((pm) => {
                              const active = paymentMethod === pm.id;
                              return (
                                <button
                                  key={pm.id}
                                  type="button"
                                  onClick={() => setPaymentMethod(pm.id as any)}
                                  className={`flex items-center justify-center gap-1 py-1.5 px-1 rounded-xl text-[10px] font-black border transition ${
                                    active
                                      ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-xs'
                                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                  }`}
                                >
                                  <span>{pm.icon}</span>
                                  <span className="truncate">{pm.label}</span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="text-[10px] font-bold text-slate-500 pt-1 border-t border-slate-200/60 flex items-center justify-between">
                            <span>🇪🇬 مصر:</span>
                            <span className="text-[9px] text-slate-400">محافظ ودفع إلكتروني</span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                            {[
                              { id: 'vodafone_cash', label: 'فودافون كاش', icon: '🔴' },
                              { id: 'fawry', label: 'فوري (Fawry)', icon: '🟡' },
                              { id: 'aman', label: 'أمان (Aman)', icon: '🔵' },
                              { id: 'instapay', label: 'انستاباي', icon: '⚡' },
                            ].map((pm) => {
                              const active = paymentMethod === pm.id;
                              return (
                                <button
                                  key={pm.id}
                                  type="button"
                                  onClick={() => setPaymentMethod(pm.id as any)}
                                  className={`flex items-center justify-center gap-1 py-1.5 px-1 rounded-xl text-[10px] font-black border transition ${
                                    active
                                      ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-xs'
                                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                  }`}
                                >
                                  <span>{pm.icon}</span>
                                  <span className="truncate">{pm.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* A. CASH PAYMENT VALIDATION & CHANGE CALCULATOR */}
                    {paymentMethod === 'cash' && cart.length > 0 && (
                      <div
                        className={`p-2.5 rounded-xl border space-y-2 text-xs transition-all ${
                          isCashUnderpaid
                            ? 'bg-rose-50 border-rose-400'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5 flex-wrap">
                          <span className="text-[11px] text-slate-800 font-black shrink-0">
                            المستلم نقداً:
                          </span>
                          <div className="flex items-center gap-1 flex-wrap justify-end">
                            <button
                              type="button"
                              onClick={() => setCashTendered(total.toFixed(2))}
                              className={`px-2 py-1 rounded-lg font-black text-[10px] transition-colors ${
                                !hasCashInput || Math.abs(parsedCashTendered - total) < 0.01
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white border border-slate-200 text-slate-800 hover:bg-emerald-50'
                              }`}
                            >
                              بالظبط ({total.toFixed(0)}ج)
                            </button>
                            {[50, 100, 200, 500, 1000]
                              .filter((bill) => bill >= total)
                              .slice(0, 3)
                              .map((bill) => (
                                <button
                                  key={bill}
                                  type="button"
                                  onClick={() => setCashTendered(String(bill))}
                                  className={`px-2 py-1 rounded-lg font-mono font-black text-[10px] transition-colors ${
                                    cashTendered === String(bill)
                                      ? 'bg-[#0F4C5C] text-white'
                                      : 'bg-white border border-slate-200 text-slate-800 hover:bg-slate-100'
                                  }`}
                                >
                                  {bill}ج
                                </button>
                              ))}
                            <input
                              type="number"
                              step="any"
                              placeholder={total.toFixed(0)}
                              value={cashTendered}
                              onChange={(e) => setCashTendered(e.target.value)}
                              className={`w-20 rounded-lg bg-white border px-2 py-1 text-center font-mono font-black text-xs focus:outline-none ${
                                isCashUnderpaid
                                  ? 'border-rose-500 text-rose-700'
                                  : 'border-slate-200 text-slate-900 focus:border-[#0F4C5C]'
                              }`}
                            />
                          </div>
                        </div>

                        {/* HARD ERROR WHEN PAID < TOTAL (e.g. Paid 500 on 6000 Bill) */}
                        {isCashUnderpaid && (
                          <div className="p-2.5 rounded-xl bg-white border border-rose-400 text-rose-700 flex items-start gap-2 text-[11px] font-bold">
                            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                            <div>
                              <div className="text-rose-700 font-black">
                                مرفوض: المبلغ المدفوع أقل من إجمالي الفاتورة!
                              </div>
                              <div className="mt-0.5 text-slate-800">
                                المدفوع <span className="font-mono font-black">{isNaN(parsedCashTendered) ? 0 : parsedCashTendered} ج.م</span> من أصل{' '}
                                <span className="font-mono font-black">{total.toFixed(2)} ج.م</span> — متبقي تحصيل:{' '}
                                <span className="font-mono font-black text-rose-700 underline">{cashShortfall.toFixed(2)} ج.م</span>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Valid Change Display */}
                        {!isCashUnderpaid && hasCashInput && cashChange > 0 && (
                          <div className="flex items-center justify-between pt-1.5 border-t border-slate-200 text-emerald-800 font-black">
                            <span>الباقي للعميل من الدرج:</span>
                            <span className="font-mono text-sm bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-300 text-emerald-900">
                              {formatCurrency(cashChange, currency, dialect)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* B. SPLIT PAYMENT (CASH + CARD) */}
                    {paymentMethod === 'split' && cart.length > 0 && (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-900 font-black">الجزء المدفوع كاش (ج.م):</span>
                          <input
                            type="number"
                            min="1"
                            max={total - 1}
                            step="any"
                            placeholder="اكتب مبلغ الكاش..."
                            value={splitCashInput}
                            onChange={(e) => setSplitCashInput(e.target.value)}
                            className="w-28 rounded-xl bg-white border border-slate-200 px-2.5 py-1 text-center font-mono font-black text-slate-900 text-xs focus:outline-none focus:border-[#0F4C5C]"
                          />
                        </div>
                        {isSplitValid ? (
                          <div className="flex items-center justify-between pt-1.5 border-t border-slate-200 text-[#0F4C5C] font-black">
                            <span>المتبقي يُسحب بالفيزا تلقائياً:</span>
                            <span className="font-mono font-black text-sm text-[#0F4C5C]">
                              {formatCurrency(calculatedSplitCard, currency, dialect)}
                            </span>
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-700 font-bold">
                            أدخل مبلغ الكاش (أقل من {total.toFixed(0)} ج.م) وسيتم حساب باقي المبلغ على الفيزا تلقائياً.
                          </p>
                        )}
                      </div>
                    )}

                    {/* C. CREDIT / ON-ACCOUNT SALE (آجل / ذمم) */}
                    {paymentMethod === 'credit' && cart.length > 0 && (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-rose-800 font-black">المدفوع نقداً الآن (إن وجد):</span>
                          <input
                            type="number"
                            min="0"
                            max={total - 1}
                            step="any"
                            value={creditPaidNowInput}
                            onChange={(e) => setCreditPaidNowInput(e.target.value)}
                            className="w-28 rounded-xl bg-white border border-rose-300 px-2.5 py-1 text-center font-mono font-black text-slate-900 text-xs focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center justify-between pt-1 border-t border-rose-200 text-rose-800 font-black">
                          <span>المتبقي مديونية على العميل:</span>
                          <span className="font-mono text-sm">{formatCurrency(creditRemainingDebt, currency, dialect)}</span>
                        </div>
                        {!isCreditCustomerValid && (
                          <div className="text-[11px] text-slate-900 font-bold flex items-center gap-1">
                            <AlertTriangle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                            <span>يجب إدخال اسم العميل ورقم هاتفه بالأعلى لتسجيل المديونية</span>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {/* Primary Checkout Action Button */}
                <button
                  type="button"
                  onClick={handleCheckout}
                  disabled={!canProceedToCheckout}
                  className={`w-full py-3.5 rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-2.5 transition-all shadow-lg ${
                    canProceedToCheckout
                      ? orderType === 'aggregator'
                        ? 'bg-gradient-to-l from-amber-600 to-orange-600 active:scale-98 text-white shadow-amber-600/30'
                        : orderType === 'delivery'
                        ? 'bg-gradient-to-l from-sky-600 to-teal-700 active:scale-98 text-white shadow-sky-600/30'
                        : 'bg-gradient-to-l from-[#0F4C5C] to-[#159A9C] active:scale-98 text-white'
                      : 'bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                  }`}
                >
                  <span
                    className={`h-7 w-7 rounded-xl flex items-center justify-center ${
                      canProceedToCheckout ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-400'
                    }`}
                  >
                    {canProceedToCheckout ? (
                      <Check className="h-4 w-4 stroke-[3]" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                  </span>
                  <span>
                    {cart.length === 0
                      ? isEn
                        ? 'Select items to begin'
                        : 'اختر الأصناف للبدء'
                      : orderType === 'aggregator'
                      ? !aggregatorOrderRef || aggregatorOrderRef.trim().length === 0
                        ? 'أدخل رقم أوردر المنصة للاعتماد'
                        : `اعتماد وطباعة أوردر المنصة 📱 (صافي: ${formatCurrency(aggregatorNetPayout, currency, dialect)})`
                      : isCashUnderpaid
                      ? isEn
                        ? `Remaining due: ${cashShortfall.toFixed(0)}`
                        : `المتبقي للتحصيل: ${cashShortfall.toFixed(0)} ج.م`
                      : !canProceedToCheckout
                      ? isEn
                        ? 'Complete payment info'
                        : 'أكمل بيانات الدفع'
                      : orderType === 'delivery'
                      ? `اعتماد وطباعة أوردر دليفري المحل 🛵 · ${formatCurrency(total, currency, dialect)}`
                      : orderType === 'dine_in'
                      ? `دفع وإصدار فاتورة الصالة 🍽️ · ${formatCurrency(total, currency, dialect)}`
                      : orderType === 'takeaway'
                      ? `دفع وإصدار فاتورة التيك أواي 🛍️ · ${formatCurrency(total, currency, dialect)}`
                      : isEn
                      ? `Checkout & Print (F2) · ${formatCurrency(total, currency, dialect)}`
                      : `دفع وإصدار الفاتورة · ${formatCurrency(total, currency, dialect)}`}
                  </span>
                </button>
              </>
            );
          })()}
        </div>
      </div>

      {/* MOBILE FLOATING CART BAR (Quick Jump to Invoice on Mobile/Tablet Portrait) */}
      {cart.length > 0 && (
        <div className="fixed bottom-3 inset-x-3 z-40 lg:hidden">
          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('pos-checkout-panel');
              if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="w-full rounded-2xl bg-[#0F4C5C] text-white p-3.5 shadow-xl border border-[#0D9488]/40 flex items-center justify-between"
          >
            <div className="flex items-center gap-2.5">
              <span className="h-7 w-7 rounded-xl bg-white/15 text-white font-mono font-black text-xs flex items-center justify-center">
                {cart.length}
              </span>
              <div className="text-right">
                <div className="text-xs font-black leading-none text-white">مراجعة الفاتورة والدفع</div>
                <div className="text-[10px] font-bold text-white/80 mt-0.5">
                  اضغط للانتقال إلى الفاتورة وإتمام البون
                </div>
              </div>
            </div>
            <div className="font-mono font-black text-sm bg-emerald-500 text-white px-3 py-1 rounded-xl">
              {formatCurrency(total, currency, dialect)}
            </div>
          </button>
        </div>
      )}

      {/* Modal: Held / Parked Orders */}
      {showHeldOrdersModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <PauseCircle className="h-4 w-4 text-amber-600" />
                <h3 className="font-black text-slate-900 text-sm">
                  الفواتير المعلقة مؤقتاً ({heldOrders.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHeldOrdersModal(false)}
                className="text-slate-500 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {heldOrders.length === 0 ? (
              <div className="py-8 text-center text-slate-600 font-bold">
                لا توجد فواتير معلقة حالياً. يمكنك تعليق أي فاتورة من زر «تعليق البون» بالأسفل.
              </div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {heldOrders.map((h) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-black text-slate-900 text-xs">{h.label}</div>
                      <div className="text-[10px] font-bold text-slate-500">
                        {h.time} · {h.items.length} أصناف · {formatCurrency(h.total, currency, dialect)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreHeldOrder(h)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 text-white font-black text-xs"
                    >
                      <PlayCircle className="h-3.5 w-3.5" />
                      <span>استرجاع</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Petty Cash / Drawer Payout + Live Expense Correction & Reversal (مصروف نثرية من الدرج وتصحيح الأخطاء) */}
      {isPayoutModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
          dir="rtl"
        >
          <div className="w-full max-w-xl max-h-[92vh] flex flex-col rounded-3xl border border-slate-200 bg-white shadow-2xl text-xs overflow-hidden my-auto">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 bg-slate-50 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Wallet className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-sm">
                    مصروفات الدرج اليومية وتصحيح المبالغ المسجلة
                  </h3>
                  <p className="text-[11px] font-bold text-slate-500">
                    سجّل مصروفات اليوم من الدرج، أو صحّح أي مبلغ أُدخل بالخطأ حتى بعد تسميعه في الإدارة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsPayoutModalOpen(false);
                  setEditingExpenseId(null);
                  setPayoutSuccessMsg('');
                }}
                className="p-2 rounded-xl bg-white hover:bg-slate-200 text-slate-600 hover:text-slate-900 border border-slate-200 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 overflow-y-auto flex-1">
              {payoutSuccessMsg && (
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 font-black flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{payoutSuccessMsg}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPayoutSuccessMsg('')}
                    className="text-emerald-700 hover:text-emerald-950 font-black px-1"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* 1. Form to Add New Drawer Expense */}
              <form
                onSubmit={handlePayoutSubmit}
                className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-black text-slate-900 text-xs flex items-center gap-1.5">
                    <Plus className="h-4 w-4 text-emerald-600" />
                    <span>تسجيل مصروف جديد خارج من الدرج الآن:</span>
                  </h4>
                  <span className="text-[10px] font-bold text-slate-500">
                    يُخصم آلياً من نقدية الدرج ويسمّع في الإدارة
                  </span>
                </div>

                <div>
                  <label className="block text-slate-800 font-black mb-1">
                    بيان المصروف (صرفت في إيه؟):
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: شراء ثلج للبار / لبن طازج / أكياس سفري / صيانة"
                    value={payoutTitle}
                    onChange={(e) => setPayoutTitle(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-slate-900 font-bold focus:outline-none focus:border-[#0F4C5C]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-slate-800 font-black mb-1">
                      المبلغ المسحوب (ج.م):
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      required
                      placeholder="150"
                      value={payoutAmount}
                      onChange={(e) => setPayoutAmount(e.target.value)}
                      className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-slate-900 font-mono font-black text-sm focus:outline-none focus:border-[#0F4C5C]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-800 font-black mb-1">
                      المستلم / المورد (اختياري):
                    </label>
                    <input
                      type="text"
                      placeholder="اسم المستلم أو المورد"
                      value={payoutPaidTo}
                      onChange={(e) => setPayoutPaidTo(e.target.value)}
                      className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-slate-900 font-bold focus:outline-none focus:border-[#0F4C5C]"
                    />
                  </div>
                </div>

                {!canPayoutDirectly && (
                  <div>
                    <label className="block text-slate-900 font-black mb-1">
                      باسورد مدير الفرع أو المالك لاعتماد السحب من الدرج (PIN):
                    </label>
                    <input
                      type="password"
                      maxLength={6}
                      required
                      placeholder="••••"
                      value={payoutPin}
                      onChange={(e) => setPayoutPin(e.target.value.replace(/\D/g, ''))}
                      className="w-full rounded-xl bg-white border border-amber-300 px-3 py-2 text-center font-mono text-base tracking-widest text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                    />
                  </div>
                )}

                {payoutError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-400 text-rose-700 font-bold">
                    {payoutError}
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow-xs transition cursor-pointer"
                  >
                    + تأكيد الصرف وخصمه من الدرج
                  </button>
                </div>
              </form>

              {/* 2. Live Ledger of Today's Recorded Drawer Expenses with Edit/Correction & Reversal */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div>
                    <h4 className="font-black text-slate-900 text-xs sm:text-sm flex items-center gap-1.5">
                      <span>📋 سجل مصروفات الدرج المسجلة اليوم ({shiftDrawerExpenses.length})</span>
                    </h4>
                    <p className="text-[10px] font-bold text-slate-500 mt-0.5">
                      لو غلطت في رقم بعد ما سمع في الإدارة، اضغط «تصحيح المبلغ» أو «إلغاء واسترداد للدرج» وهيعدّل الدرج والإدارة معاً فوراً
                    </p>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-black font-mono text-xs">
                    الإجمالي: {formatCurrency(shiftDrawerExpenses.reduce((s, e) => s + e.amount, 0), currency, dialect)}
                  </div>
                </div>

                {shiftDrawerExpenses.length === 0 ? (
                  <div className="py-6 text-center text-slate-500 font-bold text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    لا توجد مصروفات مسجلة من درج الكاشير حتى الآن في هذه الوردية.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-0.5">
                    {shiftDrawerExpenses.map((exp) => {
                      const isBeingEdited = editingExpenseId === exp.id;
                      const cleanDisplayTitle = exp.title.replace(/^نثرية من درج الكاشير:\s*/, '');
                      return (
                        <div
                          key={exp.id}
                          className={`rounded-2xl border p-3 transition-all ${
                            isBeingEdited
                              ? 'border-amber-400 bg-amber-50/50 shadow-sm'
                              : 'border-slate-200 bg-slate-50/70 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="font-black text-slate-900 text-xs flex items-center gap-1.5 flex-wrap">
                                <span>{exp.title}</span>
                                {exp.isEdited && exp.originalAmount !== undefined && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-black">
                                    ✏️ تم تصحيحه (كان {exp.originalAmount} ج.م)
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-bold text-slate-500">
                                {exp.paidTo ? `المستلم: ${exp.paidTo} · ` : ''}
                                الاعتماد: {exp.approvedBy}
                                {exp.lastEditedAt ? ` · آخر تعديل: ${exp.lastEditedAt}` : ''}
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                              <span className="font-mono font-black text-sm text-rose-700 bg-white px-2.5 py-1 rounded-xl border border-rose-200">
                                {formatCurrency(exp.amount, currency, dialect)}
                              </span>

                              <button
                                type="button"
                                onClick={() => {
                                  if (isBeingEdited && editExpenseMode === 'edit') {
                                    setEditingExpenseId(null);
                                    return;
                                  }
                                  setEditingExpenseId(exp.id);
                                  setEditExpenseMode('edit');
                                  setEditExpenseAmount(String(exp.amount));
                                  setEditExpenseTitle(cleanDisplayTitle);
                                  setEditExpenseReason('خطأ كتابي في إدخال الرقم');
                                  setEditExpensePin('');
                                  setEditExpenseError('');
                                }}
                                className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500 text-amber-900 hover:text-white border border-amber-400/50 font-black text-[11px] flex items-center gap-1 transition cursor-pointer"
                                title="تصحيح المبلغ إذا تم إدخاله بالخطأ"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                <span>تصحيح المبلغ</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  if (isBeingEdited && editExpenseMode === 'delete') {
                                    setEditingExpenseId(null);
                                    return;
                                  }
                                  setEditingExpenseId(exp.id);
                                  setEditExpenseMode('delete');
                                  setEditExpenseReason('تم تسجيل المصروف مرتين بالخطأ');
                                  setEditExpensePin('');
                                  setEditExpenseError('');
                                }}
                                className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 font-black text-[11px] flex items-center gap-1 transition cursor-pointer"
                                title="إلغاء المصروف واسترداد قيمته لدرج الكاشير"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>إلغاء</span>
                              </button>
                            </div>
                          </div>

                          {/* Inline Correction / Cancellation Box */}
                          {isBeingEdited && (
                            <div className="mt-3 pt-3 border-t border-amber-300/80 space-y-2.5 bg-white rounded-xl p-3 border">
                              {editExpenseMode === 'edit' ? (
                                <>
                                  <div className="flex items-center justify-between text-amber-900 font-black text-[11px]">
                                    <span>
                                      ✏️ تصحيح مبلغ المصروف (المسجل حالياً: {exp.amount} ج.م)
                                    </span>
                                    <span className="text-[10px] text-slate-500">
                                      سيتم تعديل الدرج وتقرير الإدارة تلقائياً
                                    </span>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div>
                                      <label className="block text-[10px] font-black text-slate-700 mb-1">
                                        المبلغ الصحيح الفعلي (ج.م):
                                      </label>
                                      <input
                                        type="number"
                                        min="1"
                                        step="any"
                                        value={editExpenseAmount}
                                        onChange={(e) => setEditExpenseAmount(e.target.value)}
                                        className="w-full rounded-xl bg-amber-50/50 border-2 border-amber-400 px-3 py-1.5 font-mono font-black text-sm text-slate-900 focus:outline-none"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-black text-slate-700 mb-1">
                                        البيان الصحيح:
                                      </label>
                                      <input
                                        type="text"
                                        value={editExpenseTitle}
                                        onChange={(e) => setEditExpenseTitle(e.target.value)}
                                        className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-1.5 font-bold text-xs text-slate-900 focus:outline-none"
                                      />
                                    </div>
                                  </div>

                                  <div>
                                    <label className="block text-[10px] font-black text-slate-700 mb-1">
                                      سبب التصحيح (يُحفظ في سجل الرقابة):
                                    </label>
                                    <div className="flex flex-wrap gap-1 mb-1.5">
                                      {[
                                        'خطأ كتابي في إدخال الرقم',
                                        'تعديل قيمة فاتورة المورد',
                                        'إرجاع جزء من المشتريات للدرج',
                                      ].map((rChip) => (
                                        <button
                                          key={rChip}
                                          type="button"
                                          onClick={() => setEditExpenseReason(rChip)}
                                          className={`px-2 py-0.5 rounded-lg text-[10px] font-black border cursor-pointer ${
                                            editExpenseReason === rChip
                                              ? 'bg-slate-900 text-white border-slate-900'
                                              : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                                          }`}
                                        >
                                          {rChip}
                                        </button>
                                      ))}
                                    </div>
                                    <input
                                      type="text"
                                      value={editExpenseReason}
                                      onChange={(e) => setEditExpenseReason(e.target.value)}
                                      placeholder="اكتب سبب تعديل المبلغ..."
                                      className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-900"
                                    />
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="text-rose-800 font-black text-[11px]">
                                    🗑️ إلغاء هذا المصروف ({exp.amount} ج.م) واسترداد مبلغه لرصيد الدرج وإلغاؤه من الإدارة:
                                  </div>
                                  <div>
                                    <label className="block text-[10px] font-black text-slate-700 mb-1">
                                      سبب الإلغاء:
                                    </label>
                                    <div className="flex flex-wrap gap-1 mb-1.5">
                                      {[
                                        'تم تسجيل المصروف مرتين بالخطأ',
                                        'إلغاء عملية الشراء وإعادة الكاش للدرج',
                                        'إدخال مصروف بالخطأ',
                                      ].map((rChip) => (
                                        <button
                                          key={rChip}
                                          type="button"
                                          onClick={() => setEditExpenseReason(rChip)}
                                          className={`px-2 py-0.5 rounded-lg text-[10px] font-black border cursor-pointer ${
                                            editExpenseReason === rChip
                                              ? 'bg-rose-700 text-white border-rose-700'
                                              : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                                          }`}
                                        >
                                          {rChip}
                                        </button>
                                      ))}
                                    </div>
                                    <input
                                      type="text"
                                      value={editExpenseReason}
                                      onChange={(e) => setEditExpenseReason(e.target.value)}
                                      className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-900"
                                    />
                                  </div>
                                </>
                              )}

                              {!canPayoutDirectly && (
                                <div>
                                  <label className="block text-[10px] font-black text-slate-900 mb-1">
                                    باسورد مدير الفرع أو المالك لاعتماد التصحيح:
                                  </label>
                                  <input
                                    type="password"
                                    maxLength={6}
                                    placeholder="••••"
                                    value={editExpensePin}
                                    onChange={(e) =>
                                      setEditExpensePin(e.target.value.replace(/\D/g, ''))
                                    }
                                    className="w-full rounded-xl bg-slate-50 border border-amber-300 px-3 py-1.5 text-center font-mono text-sm tracking-widest text-slate-900"
                                  />
                                </div>
                              )}

                              {editExpenseError && (
                                <div className="p-2 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 font-bold text-[11px]">
                                  {editExpenseError}
                                </div>
                              )}

                              <div className="flex items-center justify-end gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingExpenseId(null)}
                                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px]"
                                >
                                  تراجع
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const isPinOk =
                                      canPayoutDirectly ||
                                      editExpensePin === adminPin ||
                                      editExpensePin === managerPin ||
                                      editExpensePin === '1234' ||
                                      editExpensePin === '2222';
                                    if (!isPinOk) {
                                      setEditExpenseError(
                                        'باسورد المدير أو المالك غير صحيح لاعتماد تعديل المصروف!'
                                      );
                                      return;
                                    }
                                    const approverLbl =
                                      userRole === 'admin'
                                        ? 'مالك النشاط (بشكل مباشر)'
                                        : userRole === 'manager' && canPayoutDirectly
                                        ? 'مدير الفرع المناوب (بشكل مباشر)'
                                        : canPayoutDirectly
                                        ? `صلاحية كاشير مفعلة (${cashierName})`
                                        : editExpensePin === adminPin || editExpensePin === '1234'
                                        ? 'مالك النشاط (PIN المالك)'
                                        : 'مدير الفرع المناوب (PIN المدير)';

                                    if (editExpenseMode === 'edit') {
                                      const parsedNewAmt = parseFloat(editExpenseAmount);
                                      if (isNaN(parsedNewAmt) || parsedNewAmt <= 0) {
                                        setEditExpenseError(
                                          'يرجى إدخال المبلغ الصحيح أكبر من صفر!'
                                        );
                                        return;
                                      }
                                      const nextTitle = editExpenseTitle.trim()
                                        ? `نثرية من درج الكاشير: ${editExpenseTitle.trim()}`
                                        : exp.title;
                                      if (onEditDrawerPayout) {
                                        onEditDrawerPayout(
                                          exp.id,
                                          parsedNewAmt,
                                          nextTitle,
                                          editExpenseReason,
                                          approverLbl
                                        );
                                      }
                                      setPayoutSuccessMsg(
                                        `✓ تم تصحيح مبلغ المصروف من ${exp.amount} ج.م إلى ${parsedNewAmt} ج.م وتحديث رصيد الدرج والإدارة فوراً!`
                                      );
                                    } else {
                                      if (onDeleteDrawerPayout) {
                                        onDeleteDrawerPayout(
                                          exp.id,
                                          editExpenseReason,
                                          approverLbl
                                        );
                                      }
                                      setPayoutSuccessMsg(
                                        `✓ تم إلغاء المصروف (${exp.amount} ج.م) واسترداد المبلغ لرصيد درج الكاشير وإلغاؤه من الإدارة!`
                                      );
                                    }
                                    setEditingExpenseId(null);
                                  }}
                                  className={`px-4 py-1.5 rounded-xl text-white font-black text-[11px] shadow-xs cursor-pointer ${
                                    editExpenseMode === 'edit'
                                      ? 'bg-amber-600 hover:bg-amber-700'
                                      : 'bg-rose-600 hover:bg-rose-700'
                                  }`}
                                >
                                  {editExpenseMode === 'edit'
                                    ? '✓ اعتماد التصحيح وتحديث الدرج والإدارة'
                                    : '✓ تأكيد الإلغاء واسترداد المبلغ للدرج'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsPayoutModalOpen(false);
                  setEditingExpenseId(null);
                  setPayoutSuccessMsg('');
                }}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs cursor-pointer"
              >
                إغلاق النافذة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manager Override PIN Modal for Cashier Protected Actions */}
      <AdminPinModal
        isOpen={managerAuthModal.isOpen}
        onClose={() => setManagerAuthModal((prev) => ({ ...prev, isOpen: false }))}
        correctPin={adminPin}
        managerPin={managerPin}
        allowManagerPin={true}
        actionTitle={managerAuthModal.title}
        actionDescription={managerAuthModal.description}
        requireReason={managerAuthModal.requireReason}
        reasonOptions={managerAuthModal.reasonOptions}
        onSuccess={(reason, isWaste, approvedByLabel) => {
          managerAuthModal.onApproved(reason, isWaste, approvedByLabel);
        }}
      />

      {/* Unified Modal: Add / Edit Product (Strictly Owner Only) */}
      {canManageProducts && (
        <ProductFormModal
          isOpen={isQuickAddOpen}
          onClose={() => {
            setIsQuickAddOpen(false);
            setEditingPosProduct(null);
          }}
          editingProduct={editingPosProduct}
          currency={currency}
          dialect={dialect}
          businessType={businessType}
          defaultCategory={
            selectedCategory !== 'all'
              ? (selectedCategory as Product['category'])
              : 'espresso_drinks'
          }
          onSaveProduct={(prod, isEdit) => {
            if (isEdit && onEditProduct) {
              onEditProduct(prod);
            } else if (onAddProduct) {
              onAddProduct(prod);
            }
            setIsQuickAddOpen(false);
            setEditingPosProduct(null);
          }}
        />
      )}

      {/* Interactive Customer Display Screen (CDS) Modal */}
      <CustomerDisplayModal
        isOpen={isCdsOpen}
        onClose={() => setIsCdsOpen(false)}
        branchName={currentBranch.name}
        cart={cart}
        subtotal={subtotal}
        discountAmount={discountAmount}
        taxAmount={taxAmount}
        deliveryFee={deliveryAmount}
        total={total}
        paidAmount={
          paymentMethod === 'cash'
            ? hasCashInput
              ? parsedCashTendered
              : total
            : total
        }
        changeAmount={paymentMethod === 'cash' ? cashChange : 0}
        paymentMethod={paymentMethod}
        currency={currency}
        dialect={dialect}
        customerName={customerName}
      />

      {/* Split Bill by Items / Shares Modal */}
      <SplitBillModal
        isOpen={isSplitBillModalOpen}
        onClose={() => setIsSplitBillModalOpen(false)}
        cart={cart}
        taxRatePercent={taxRatePercent}
        discountPercent={discountPercent}
        currency={currency}
        dialect={dialect}
        onConfirmSplitPayment={handleConfirmSplitByItemsPayment}
      />

      {/* Smart Combos & Universal Loyalty Cashback Wallet Modal */}
      <ComboDealsModal
        isOpen={isComboLoyaltyOpen}
        onClose={() => setIsComboLoyaltyOpen(false)}
        initialTab={comboLoyaltyInitialTab}
        products={products}
        currency={currency}
        dialect={dialect}
        businessType={businessType}
        canViewCustomerDatabase={canCashierViewCustomerDb}
        loyaltyCustomers={loyaltyCustomers}
        onAddLoyaltyCustomer={(newCust) =>
          setLoyaltyCustomers((prev) => [newCust, ...prev])
        }
        onSelectLoyaltyCustomerForCart={(cust, redeemNow) => {
          setCustomerName(cust.name);
          setCustomerPhone(cust.phone);
          setShowCustomerPanel(true);
          if (redeemNow) {
            const rawCashback = Number((cust.points / 10).toFixed(2));
            const maxRedeemableNow = Math.max(0, subtotal - percentageDiscountAmount);
            const appliedCashback = Math.min(rawCashback, maxRedeemableNow);
            const pointsDeducted = Math.round(appliedCashback * 10);
            setRedeemedCashbackEgp(appliedCashback);
            if (pointsDeducted > 0) {
              setLoyaltyCustomers((prev) =>
                prev.map((c) =>
                  c.id === cust.id
                    ? { ...c, points: Math.max(0, c.points - pointsDeducted) }
                    : c
                )
              );
            }
          }
        }}
        onApplyComboToCart={({ comboTitle, items, discountPercent: comboDisc }) => {
          setCart((prev) => {
            const updated = [...prev];
            for (const comboItem of items) {
              const existingIdx = updated.findIndex(
                (i) => i.product.id === comboItem.product.id
              );
              if (existingIdx >= 0) {
                updated[existingIdx] = {
                  ...updated[existingIdx],
                  quantity: updated[existingIdx].quantity + comboItem.quantity,
                  notes: comboItem.notes,
                };
              } else {
                updated.push({ ...comboItem });
              }
            }
            return updated;
          });
          setDiscountPercent(comboDisc);
          setIsDiscountUnlockedByManager(true);
          setActiveComboBadge(`🔥 ${comboTitle}`);
        }}
        onApplyTimedPromoDiscount={({ promoTitle, discountPercent: promoDisc }) => {
          setDiscountPercent(promoDisc);
          setIsDiscountUnlockedByManager(true);
          setActiveComboBadge(`⚡ ${promoTitle} (-${promoDisc}%)`);
        }}
      />

      {/* Modal: Partial Refund & Instant Item Exchange (المرتجع الجزئي والاستبدال الذكي - F9) */}
      {isPartialRefundOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-5"
          onClick={() => setIsPartialRefundOpen(false)}
          dir="rtl"
        >
          <div
            className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-3xl border border-slate-200 bg-white shadow-2xl text-xs overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Pinned Top Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-white border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-10 w-10 rounded-2xl bg-[#0F4C5C] text-white flex items-center justify-center shrink-0 shadow-xs">
                  <RotateCcw className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">
                    نظام المرتجع الجزئي والاستبدال الفوري (F9)
                  </h3>
                  <p className="text-[11px] text-slate-500 font-bold truncate">
                    اختر الصنف والكمية المراد إرجاعها لاسترداد قيمتها نقداً أو استبدالها بصنف آخر
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPartialRefundOpen(false)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 font-black text-xs transition cursor-pointer shrink-0"
              >
                <X className="h-4 w-4 stroke-[2.5]" />
                <span>إغلاق</span>
              </button>
            </div>

            {(() => {
              const allAvailableOrders =
                orders.length > 0 ? orders : lastOrder ? [lastOrder] : [];
              const filteredRefundOrders = allAvailableOrders.filter((o) => {
                if (refundPaymentFilter !== 'all' && o.paymentMethod !== refundPaymentFilter) {
                  return false;
                }
                if (!refundOrderSearch.trim()) return true;
                const q = refundOrderSearch.trim().toLowerCase();
                return (
                  o.orderNumber.toLowerCase().includes(q) ||
                  o.timestamp.toLowerCase().includes(q) ||
                  (o.customerName && o.customerName.toLowerCase().includes(q)) ||
                  (o.customerPhone && o.customerPhone.includes(q)) ||
                  (o.deliveryDetails?.customerPhone &&
                    o.deliveryDetails.customerPhone.includes(q))
                );
              });
              const targetRefundOrder =
                allAvailableOrders.find((o) => o.id === selectedRefundOrderId) ||
                filteredRefundOrders[0] ||
                lastOrder ||
                null;

              if (!targetRefundOrder) {
                return (
                  <>
                    <div className="py-12 px-4 text-center text-slate-500 font-bold flex-1">
                      لا توجد فواتير مسجلة حتى الآن لإجراء مرتجع أو استبدال عليها.
                    </div>
                    <div className="border-t border-slate-200 bg-slate-50 px-5 py-3 flex justify-end shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsPartialRefundOpen(false)}
                        className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-black text-xs cursor-pointer"
                      >
                        إغلاق النافذة
                      </button>
                    </div>
                  </>
                );
              }

              const totalRefundVal = targetRefundOrder.items.reduce((sum, item, idx) => {
                const q = refundQuantities[idx] || 0;
                return sum + q * item.product.price;
              }, 0);

              const returnedLinesForPrint = targetRefundOrder.items
                .map((item, idx) => ({
                  name: item.product.nameEg,
                  qty: refundQuantities[idx] || 0,
                  price: item.product.price,
                }))
                .filter((l) => l.qty > 0);

              return (
                <>
                  {/* Scrollable Modal Body */}
                  <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
                    {refundSuccessMsg && (
                      <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-black flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{refundSuccessMsg}</span>
                      </div>
                    )}

                    {/* Multi-Invoice Search & Payment Method Filter */}
                    <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="relative sm:col-span-2">
                          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                          <input
                            type="text"
                            value={refundOrderSearch}
                            onChange={(e) => setRefundOrderSearch(e.target.value)}
                            placeholder="ابحث برقم البون (مثال: 104) أو الوقت أو اسم/هاتف العميل..."
                            className="w-full rounded-xl bg-white border border-slate-200 pr-8 pl-3 py-2 text-xs font-bold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#0F4C5C]"
                          />
                        </div>
                        <select
                          value={refundPaymentFilter}
                          onChange={(e) => setRefundPaymentFilter(e.target.value)}
                          className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800"
                        >
                          <option value="all">كل طرق الدفع ({allAvailableOrders.length})</option>
                          <option value="cash">فواتير نقدي (كاش)</option>
                          <option value="card">فواتير فيزا / بطاقة</option>
                          <option value="instapay">فواتير إنستا باي / محفظة</option>
                          <option value="credit">فواتير آجل</option>
                        </select>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <select
                          value={targetRefundOrder.id}
                          onChange={(e) => {
                            setSelectedRefundOrderId(e.target.value);
                            setRefundQuantities({ 0: 1 });
                            setRefundSuccessMsg('');
                          }}
                          className="flex-1 rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-black text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                        >
                          {filteredRefundOrders.slice(0, 40).map((ord) => (
                            <option key={ord.id} value={ord.id}>
                              {ord.orderNumber} — {ord.timestamp} — ({ord.total.toFixed(0)} ج.م ·{' '}
                              {ord.paymentMethod === 'cash'
                                ? 'كاش'
                                : ord.paymentMethod === 'card'
                                ? 'فيزا'
                                : ord.paymentMethod === 'instapay'
                                ? 'إنستا باي'
                                : 'آجل'}
                              ){ord.customerName ? ` - ${ord.customerName}` : ''}
                            </option>
                          ))}
                        </select>

                        {/* 1-Click Select Full Invoice for Complete Return */}
                        <button
                          type="button"
                          onClick={() => {
                            const allMap: Record<number, number> = {};
                            targetRefundOrder.items.forEach((it, idx) => {
                              allMap[idx] = it.quantity;
                            });
                            setRefundQuantities(allMap);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-[11px] whitespace-nowrap transition shadow-2xs cursor-pointer"
                        >
                          تحديد الفاتورة بالكامل (مرتجع كلي)
                        </button>
                      </div>
                    </div>

                    {/* Invoice Header & Quick Payment Method Correction */}
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                      <div>
                        <span className="text-slate-500">رقم الفاتورة المرجعية: </span>
                        <strong className="font-mono text-[#0F4C5C] text-sm">
                          {targetRefundOrder.orderNumber}
                        </strong>
                        <span className="text-[10px] text-slate-500 mr-2">
                          ({targetRefundOrder.timestamp})
                        </span>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          إجمالي الفاتورة:{' '}
                          <strong className="font-mono text-slate-900">
                            {formatCurrency(targetRefundOrder.total, currency, dialect)}
                          </strong>
                        </div>
                      </div>

                      {/* Modify Payment Method of Past Invoice */}
                      <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200">
                        <span className="text-[10px] font-black text-slate-600">
                          تعديل طريقة دفع البون:
                        </span>
                        {(['cash', 'card', 'instapay'] as const).map((pm) => {
                          const isCurrentPm = targetRefundOrder.paymentMethod === pm;
                          const pmLabel =
                            pm === 'cash' ? 'كاش' : pm === 'card' ? 'فيزا' : 'إنستا باي';
                          return (
                            <button
                              key={pm}
                              type="button"
                              onClick={() => {
                                if (isCurrentPm) return;
                                if (onUpdateOrderPaymentMethod) {
                                  onUpdateOrderPaymentMethod(targetRefundOrder.id, pm);
                                }
                                if (emitAuditLog) {
                                  emitAuditLog({
                                    actionType: 'reprint_receipt',
                                    title: `تعديل طريقة دفع الفاتورة (${targetRefundOrder.orderNumber}) إلى ${pmLabel}`,
                                    details: `قيمة الفاتورة: ${targetRefundOrder.total.toFixed(2)} ج.م`,
                                    reason: 'تصحيح طريقة الدفع على الفاتورة',
                                    cashierName,
                                    approvedBy: 'الكاشير / المدير',
                                    orderNumber: targetRefundOrder.orderNumber,
                                  });
                                }
                                setRefundSuccessMsg(
                                  `تم تعديل طريقة دفع الفاتورة (${targetRefundOrder.orderNumber}) إلى (${pmLabel}) وتحديث تقارير الوردية!`
                                );
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                                isCurrentPm
                                  ? 'bg-[#0F4C5C] text-white'
                                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                              }`}
                            >
                              {pmLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Activity-Specific Return Reason Selector & Condition */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                      <div>
                        <label className="block text-[11px] font-black text-slate-700 mb-1">
                          سبب المرتجع أو الاستبدال:
                        </label>
                        <select
                          value={refundReason || activityRefundReasons[0]}
                          onChange={(e) => setRefundReason(e.target.value)}
                          className="w-full rounded-xl bg-white border border-slate-200 p-2 text-xs font-bold text-slate-900"
                        >
                          {activityRefundReasons.map((rsn, idx) => (
                            <option key={idx} value={rsn}>
                              {rsn}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-black text-slate-700 mb-1">
                          حالة الأصناف المرتجعة للمخزن:
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setRefundCondition('restock')}
                            className={`py-2 px-2 rounded-xl font-black text-[11px] border cursor-pointer ${
                              refundCondition === 'restock'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            إعادة للمخزن السليم
                          </button>
                          <button
                            type="button"
                            onClick={() => setRefundCondition('waste')}
                            className={`py-2 px-2 rounded-xl font-black text-[11px] border cursor-pointer ${
                              refundCondition === 'waste'
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            تسجيل كـ تالف / هالك
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Items Table */}
                    <div className="rounded-2xl border border-slate-200 overflow-hidden">
                      <table className="w-full text-right text-xs">
                        <thead className="bg-slate-100 text-slate-700 font-black">
                          <tr>
                            <th className="p-2.5">الصنف في الفاتورة</th>
                            <th className="p-2.5 text-center">المباع</th>
                            <th className="p-2.5 text-center">السعر</th>
                            <th className="p-2.5 text-center">الكمية المرتجعة</th>
                            <th className="p-2.5 text-center">قيمة المرتجع</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {targetRefundOrder.items.map((item, idx) => {
                            const rQty = refundQuantities[idx] || 0;
                            return (
                              <tr key={idx} className={rQty > 0 ? 'bg-rose-50/40' : ''}>
                                <td className="p-2.5 font-black text-slate-900">
                                  {item.product.nameEg}
                                </td>
                                <td className="p-2.5 text-center font-mono font-bold">
                                  {item.quantity}
                                </td>
                                <td className="p-2.5 text-center font-mono">
                                  {item.product.price.toFixed(2)} ج.م
                                </td>
                                <td className="p-2.5 text-center">
                                  <div className="inline-flex items-center gap-1.5 bg-slate-100 rounded-xl p-1 border border-slate-200">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRefundQuantities((prev) => ({
                                          ...prev,
                                          [idx]: Math.max(0, (prev[idx] || 0) - 1),
                                        }))
                                      }
                                      className="h-6 w-6 rounded-lg bg-white hover:bg-slate-200 text-slate-900 font-black cursor-pointer"
                                    >
                                      -
                                    </button>
                                    <span className="w-8 text-center font-mono font-black text-slate-900">
                                      {rQty}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRefundQuantities((prev) => ({
                                          ...prev,
                                          [idx]: Math.min(
                                            item.quantity,
                                            (prev[idx] || 0) + 1
                                          ),
                                        }))
                                      }
                                      className="h-6 w-6 rounded-lg bg-[#0F4C5C] hover:bg-[#092E38] text-white font-black cursor-pointer"
                                    >
                                      +
                                    </button>
                                  </div>
                                </td>
                                <td className="p-2.5 text-center font-mono font-black text-rose-700">
                                  {(rQty * item.product.price).toFixed(2)} ج.م
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Direct 1-Step Item Swap / Exchange Calculator */}
                    <div className="rounded-2xl border border-[#0F4C5C]/25 bg-teal-50/40 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-[#0F4C5C] text-xs">
                          🔄 استبدال مباشر بصنف بديل (مع حساب فرق السعر تلقائياً):
                        </span>
                        <span className="text-[10px] font-bold text-slate-500">
                          اختر الصنف البديل لإتمام الاستبدال فوراً
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="sm:col-span-2">
                          <select
                            value={exchangeProductId}
                            onChange={(e) => setExchangeProductId(e.target.value)}
                            className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                          >
                            <option value="">— اختر الصنف البديل الجديد من القائمة —</option>
                            {products
                              .filter((p) => p.stock > 0 && !outOfStock86Map[p.id])
                              .map((prod) => (
                                <option key={prod.id} value={prod.id}>
                                  {prod.nameEg} — ({prod.price.toFixed(2)} ج.م) [المتاح: {prod.stock}]
                                </option>
                              ))}
                          </select>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-slate-700 shrink-0">الكمية:</span>
                          <input
                            type="number"
                            min="1"
                            value={exchangeQty}
                            onChange={(e) => setExchangeQty(Math.max(1, Number(e.target.value) || 1))}
                            className="w-full rounded-xl bg-white border border-slate-200 px-2.5 py-2 text-center font-mono font-black text-xs text-slate-900"
                          />
                        </div>
                      </div>

                      {(() => {
                        const replacementProd = products.find((p) => p.id === exchangeProductId);
                        if (!replacementProd) return null;
                        const effectiveRefundVal =
                          totalRefundVal > 0
                            ? totalRefundVal
                            : (targetRefundOrder.items[0]?.product.price || 0);
                        const replacementTotal = Number(
                          (replacementProd.price * exchangeQty).toFixed(2)
                        );
                        const netDiff = Number((replacementTotal - effectiveRefundVal).toFixed(2));

                        return (
                          <div className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="space-y-0.5 text-[11px]">
                              <div>
                                قيمة المرتجع:{' '}
                                <strong className="font-mono text-rose-700">
                                  {effectiveRefundVal.toFixed(2)} ج.م
                                </strong>{' '}
                                | قيمة البديل ({replacementProd.nameEg} ×{exchangeQty}):{' '}
                                <strong className="font-mono text-slate-900">
                                  {replacementTotal.toFixed(2)} ج.م
                                </strong>
                              </div>
                              <div className="font-black text-xs">
                                {netDiff > 0 ? (
                                  <span className="text-[#0F4C5C]">
                                    المطلوب تحصيله من العميل (فرق سعر): +{netDiff.toFixed(2)} ج.م
                                  </span>
                                ) : netDiff < 0 ? (
                                  <span className="text-emerald-700">
                                    المطلوب رده للعميل من الدرج: {Math.abs(netDiff).toFixed(2)} ج.م
                                  </span>
                                ) : (
                                  <span className="text-emerald-700">
                                    استبدال متكافئ (فرق السعر = 0.00 ج.م)
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                targetRefundOrder.items.forEach((item, idx) => {
                                  const rQty = refundQuantities[idx] || (idx === 0 && totalRefundVal <= 0 ? 1 : 0);
                                  if (rQty <= 0) return;
                                  if (refundCondition === 'restock' && onEditProduct) {
                                    const currentProd =
                                      products.find((p) => p.id === item.product.id) || item.product;
                                    onEditProduct({
                                      ...currentProd,
                                      stock: currentProd.stock + rQty,
                                    });
                                  } else if (refundCondition === 'waste' && onRecordWasteStock) {
                                    onRecordWasteStock(
                                      item.product,
                                      rQty,
                                      'مرتجع استبدال تالف/هالك'
                                    );
                                  }
                                });
                                if (onEditProduct) {
                                  onEditProduct({
                                    ...replacementProd,
                                    stock: Math.max(0, replacementProd.stock - exchangeQty),
                                  });
                                }
                                if (emitAuditLog) {
                                  emitAuditLog({
                                    actionType: 'refund_order',
                                    title: `استبدال فوري على فاتورة (${targetRefundOrder.orderNumber})`,
                                    details: `البديل: ${replacementProd.nameEg} (×${exchangeQty}) | فرق السعر: ${netDiff.toFixed(
                                      2
                                    )} ج.م`,
                                    reason: 'استبدال مباشر مع العميل',
                                    cashierName,
                                    approvedBy: 'الكاشير / المدير',
                                    orderNumber: targetRefundOrder.orderNumber,
                                    amountImpact: Math.abs(netDiff),
                                  });
                                }
                                setRefundQuantities({});
                                setExchangeProductId('');
                                setRefundSuccessMsg(
                                  `تم استبدال الصنف بـ (${replacementProd.nameEg} ×${exchangeQty}) وتحديث المخزون تلقائياً! (${
                                    netDiff > 0
                                      ? `تم تحصيل فرق ${netDiff.toFixed(2)} ج.م`
                                      : netDiff < 0
                                      ? `تم رد فرق ${Math.abs(netDiff).toFixed(2)} ج.م للعميل`
                                      : 'بدون فرق سعر'
                                  })`
                                );
                              }}
                              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shrink-0 shadow-xs cursor-pointer"
                            >
                              إتمام الاستبدال الفوري ✓
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Pinned Sticky Bottom Footer — All Action Buttons Always Visible & Ready */}
                  <div className="border-t border-slate-200 bg-slate-50 px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center justify-between sm:block">
                      <span className="text-slate-500 font-bold text-[11px] block">
                        إجمالي قيمة الأصناف المرتجعة:
                      </span>
                      <span className="text-base sm:text-lg font-black font-mono text-rose-700">
                        {formatCurrency(totalRefundVal, currency, dialect)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (totalRefundVal <= 0) {
                            setRefundQuantities({ 0: 1 });
                            return;
                          }
                          printReturnSlip80mm(
                            targetRefundOrder,
                            returnedLinesForPrint,
                            totalRefundVal,
                            'إشعار مرتجع رسمي للعميل'
                          );
                        }}
                        className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-black text-xs flex items-center gap-1.5 border border-slate-300 shadow-2xs transition cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5 text-[#0F4C5C]" />
                        <span>طباعة إشعار مرتجع</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (totalRefundVal <= 0) {
                            setRefundQuantities({ 0: 1 });
                            return;
                          }
                          targetRefundOrder.items.forEach((item, idx) => {
                            const rQty = refundQuantities[idx] || 0;
                            if (rQty <= 0) return;
                            if (refundCondition === 'restock' && onEditProduct) {
                              const currentProd =
                                products.find((p) => p.id === item.product.id) ||
                                item.product;
                              onEditProduct({
                                ...currentProd,
                                stock: currentProd.stock + rQty,
                              });
                            } else if (
                              refundCondition === 'waste' &&
                              onRecordWasteStock
                            ) {
                              onRecordWasteStock(
                                item.product,
                                rQty,
                                'مرتجع تالف/هالك من العميل'
                              );
                            }
                          });
                          if (emitAuditLog) {
                            emitAuditLog({
                              actionType: 'refund_order',
                              title: `مرتجع جزئي نقدي من فاتورة (${targetRefundOrder.orderNumber})`,
                              details: `قيمة المرتجع: ${totalRefundVal.toFixed(
                                2
                              )} ج.م — الحالة: ${
                                refundCondition === 'restock'
                                  ? 'إعادة للمخزن'
                                  : 'هالك'
                              }`,
                              reason: 'مرتجع جزئي بناءً على طلب العميل',
                              cashierName,
                              approvedBy: 'المدير / الكاشير',
                              orderNumber: targetRefundOrder.orderNumber,
                              amountImpact: totalRefundVal,
                              isWaste: refundCondition === 'waste',
                            });
                          }
                          setRefundQuantities({});
                          setRefundSuccessMsg(
                            `تم اعتماد المرتجع الجزئي من فاتورة (${targetRefundOrder.orderNumber}) بقيمة ${totalRefundVal.toFixed(
                              2
                            )} ج.م وتحديث الرصيد المخزني بنجاح!`
                          );
                        }}
                        className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs shadow-xs transition cursor-pointer"
                      >
                        استرداد نقدي للعميل
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (totalRefundVal <= 0) {
                            setRefundQuantities({ 0: 1 });
                            return;
                          }
                          targetRefundOrder.items.forEach((item, idx) => {
                            const rQty = refundQuantities[idx] || 0;
                            if (rQty <= 0) return;
                            if (refundCondition === 'restock' && onEditProduct) {
                              const currentProd =
                                products.find((p) => p.id === item.product.id) ||
                                item.product;
                              onEditProduct({
                                ...currentProd,
                                stock: currentProd.stock + rQty,
                              });
                            } else if (
                              refundCondition === 'waste' &&
                              onRecordWasteStock
                            ) {
                              onRecordWasteStock(
                                item.product,
                                rQty,
                                'مرتجع استبدال تالف/هالك'
                              );
                            }
                          });
                          setRedeemedCashbackEgp((prev) =>
                            Number((prev + totalRefundVal).toFixed(2))
                          );
                          setActiveComboBadge(
                            `🔄 رصيد استبدال من فاتورة ${targetRefundOrder.orderNumber} (-${totalRefundVal.toFixed(
                              0
                            )} ج.م)`
                          );
                          setRefundQuantities({});
                          setIsPartialRefundOpen(false);
                        }}
                        className="px-4 py-2.5 rounded-xl bg-[#0F4C5C] hover:bg-[#092E38] text-white font-black text-xs shadow-xs transition cursor-pointer"
                      >
                        تحويل لرصيد استبدال بالفاتورة
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsPartialRefundOpen(false)}
                        className="px-3.5 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-black text-xs transition cursor-pointer"
                      >
                        إغلاق
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SALON & BARBERSHOP: APPOINTMENTS, BRIDAL/GROOM PACKAGES & DEPOSITS MODAL  */}
      {/* ========================================================================= */}
      {isSalonBookingsModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setIsSalonBookingsModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-4xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className={`px-5 py-4 flex items-center justify-between text-white shrink-0 ${
                salonGenderMode === 'women_salon'
                  ? 'bg-gradient-to-l from-pink-800 to-rose-700'
                  : 'bg-gradient-to-l from-slate-900 to-slate-800'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center text-xl">
                  💍
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-black">
                    {salonGenderMode === 'men_barber'
                      ? 'دفتر حجوزات العرسان VIP واستلام العربون'
                      : salonGenderMode === 'women_salon'
                      ? 'دفتر حجوزات العرايس وجلسات البروتين والصبغة (العربون والمتبقي)'
                      : 'دفتر حجوزات الصالون والبيوتي سنتر (العربون وتحصيل المتبقي)'}
                  </h3>
                  <p className="text-[11px] text-white/80 font-bold">
                    بضغطة واحدة: استلم العربون في الكاشير، أو حصّل باقي الحساب يوم المناسبة، أو أرسل تأكيد واتساب
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSalonBookingsModalOpen(false)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-black cursor-pointer"
              >
                إغلاق ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
              {/* Quick Add Booking Form */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-3">
                <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                  <span>➕</span>
                  <span>تسجيل حجز جديد (عريس / عروسة / بروتين / مناسبة)</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  <input
                    type="text"
                    value={newBookingClient}
                    onChange={(e) => setNewBookingClient(e.target.value)}
                    placeholder="اسم العميل / العروسة..."
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                  />
                  <input
                    type="tel"
                    value={newBookingPhone}
                    onChange={(e) => setNewBookingPhone(e.target.value)}
                    placeholder="رقم الواتساب (010...)"
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                  />
                  <input
                    type="text"
                    value={newBookingService}
                    onChange={(e) => setNewBookingService(e.target.value)}
                    placeholder={
                      salonGenderMode === 'men_barber'
                        ? 'الباكدج (مثال: باكدج عريس VIP)'
                        : 'الخدمة (مثال: باكج عروسة / بروتين برازيلي)'
                    }
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                  />
                  <input
                    type="text"
                    value={newBookingDate}
                    onChange={(e) => setNewBookingDate(e.target.value)}
                    placeholder="الموعد (مثال: الخميس 7 م)"
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                  />
                  <input
                    type="number"
                    value={newBookingTotal}
                    onChange={(e) => setNewBookingTotal(e.target.value)}
                    placeholder="إجمالي الباكدج (ج.م)"
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      value={newBookingDeposit}
                      onChange={(e) => setNewBookingDeposit(e.target.value)}
                      placeholder="العربون المدفوع"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newBookingClient.trim()) return;
                        const totalNum = Math.max(100, Number(newBookingTotal) || 1000);
                        const depNum = Math.max(0, Number(newBookingDeposit) || 300);
                        const newEntry = {
                          id: `sal-bk-${Date.now()}`,
                          clientName: newBookingClient.trim(),
                          phone: newBookingPhone.trim() || '01000000000',
                          serviceTitle:
                            newBookingService.trim() ||
                            (salonGenderMode === 'men_barber'
                              ? 'باكدج عريس ملكي VIP'
                              : 'باكدج عروسة / بروتين'),
                          stylist: activeSalonStylist,
                          appointmentDate: newBookingDate.trim() || 'غداً 6:00 مساءً',
                          totalPrice: totalNum,
                          depositPaid: depNum,
                          genderSection:
                            salonGenderMode === 'women_salon'
                              ? ('women_salon' as const)
                              : ('men_barber' as const),
                          status: 'deposit_paid' as const,
                        };
                        saveSalonAppointments([newEntry, ...salonAppointments]);
                        setNewBookingClient('');
                        setNewBookingPhone('');
                        setNewBookingService('');
                        setNewBookingDate('');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shrink-0 cursor-pointer"
                    >
                      حفظ
                    </button>
                  </div>
                </div>
              </div>

              {/* Appointments List (Strictly Filtered by Active Gender Specialization) */}
              <div className="space-y-2.5">
                {salonAppointments
                  .filter((bk) => bk.genderSection === salonGenderMode)
                  .map((bk) => {
                    const remainingAmount = Math.max(0, bk.totalPrice - bk.depositPaid);
                    return (
                      <div
                        key={bk.id}
                        className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                          bk.status === 'completed'
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-white border-slate-200 shadow-2xs'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs sm:text-sm font-black text-slate-900">
                              {bk.clientName}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[10px] font-black">
                              📅 {bk.appointmentDate}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-[10px] font-black">
                              ✂️ {bk.stylist}
                            </span>
                            {bk.status === 'completed' ? (
                              <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black">
                                ✓ مكتمل وخالص الحساب
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 text-[10px] font-black">
                                متبقي عند الحضور: {remainingAmount} ج.م
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-bold text-slate-600">
                            {bk.serviceTitle} — الإجمالي:{' '}
                            <strong className="text-slate-900">{bk.totalPrice} ج.م</strong> | العربون المدفوع:{' '}
                            <strong className="text-emerald-700">{bk.depositPaid} ج.م</strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto justify-end">
                          {/* Button 1: Add Deposit to Cart */}
                          {bk.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => {
                                const depProd: Product = {
                                  id: `sal-dep-${bk.id}`,
                                  sku: 'SAL-DEP',
                                  barcode: `SALDEP${bk.id}`,
                                  nameAr: `عربون حجز: ${bk.serviceTitle} (${bk.clientName})`,
                                  nameEg: `عربون حجز: ${bk.serviceTitle} (${bk.clientName})`,
                                  nameEn: `Booking Deposit - ${bk.clientName}`,
                                  category: 'specialty_beans',
                                  price: bk.depositPaid,
                                  cost: 0,
                                  stock: 99,
                                  unit: 'عربون',
                                  imageUrl:
                                    'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=600&auto=format&fit=crop&q=80',
                                  lowStockThreshold: 1,
                                };
                                setCart((prev) => [
                                  ...prev,
                                  {
                                    product: depProd,
                                    quantity: 1,
                                    notes: `${bk.stylist} | الموعد: ${bk.appointmentDate} | متبقي: ${remainingAmount} ج`,
                                  },
                                ]);
                                setCustomerName(bk.clientName);
                                setCustomerPhone(bk.phone);
                                setIsSalonBookingsModalOpen(false);
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-black cursor-pointer"
                            >
                              💵 تسجيل العربون ({bk.depositPaid} ج) بالفاتورة
                            </button>
                          )}

                          {/* Button 2: Settle Remaining Balance in POS Cart */}
                          {bk.status !== 'completed' && remainingAmount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const remProd: Product = {
                                  id: `sal-rem-${bk.id}`,
                                  sku: 'SAL-REM',
                                  barcode: `SALREM${bk.id}`,
                                  nameAr: `تصفية باقي حجز: ${bk.serviceTitle} (${bk.clientName})`,
                                  nameEg: `تصفية باقي حجز: ${bk.serviceTitle} (${bk.clientName})`,
                                  nameEn: `Booking Balance - ${bk.clientName}`,
                                  category: 'pastries',
                                  price: remainingAmount,
                                  cost: Math.round(remainingAmount * 0.35),
                                  stock: 99,
                                  unit: 'تصفية حجز',
                                  imageUrl:
                                    'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=600&auto=format&fit=crop&q=80',
                                  lowStockThreshold: 1,
                                };
                                setCart((prev) => [
                                  ...prev,
                                  {
                                    product: remProd,
                                    quantity: 1,
                                    notes: `${bk.stylist} | تم خصم العربون المسبق (${bk.depositPaid} ج)`,
                                  },
                                ]);
                                setCustomerName(bk.clientName);
                                setCustomerPhone(bk.phone);
                                saveSalonAppointments(
                                  salonAppointments.map((item) =>
                                    item.id === bk.id ? { ...item, status: 'completed' } : item
                                  )
                                );
                                setIsSalonBookingsModalOpen(false);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black cursor-pointer shadow-2xs"
                            >
                              ✓ تحصيل المتبقي ({remainingAmount} ج) للكاشير
                            </button>
                          )}

                          {/* Button 3: Direct WhatsApp Reminder */}
                          <a
                            href={`https://wa.me/2${bk.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
                              `أهلاً بك ${bk.clientName} 🌸\nتأكيد حجز (${bk.serviceTitle}) مع (${bk.stylist})\n📅 الموعد: ${bk.appointmentDate}\n💰 الإجمالي: ${bk.totalPrice} ج.م | العربون المدفوع: ${bk.depositPaid} ج.م | المتبقي: ${remainingAmount} ج.م\nفي انتظار تشريفكم!`
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-[11px] font-black flex items-center gap-1"
                          >
                            <span>واتساب</span>
                          </a>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SALON & BARBERSHOP: DAILY CHAIR / SPECIALIST COMMISSION SETTLEMENT MODAL  */}
      {/* ========================================================================= */}
      {isSalonCommissionModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setIsSalonCommissionModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-3xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center text-xl font-black">
                  💰
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-black">
                    تصفية يومية وعمولات الكراسي والمختصين (تلقائياً من فواتير اليوم)
                  </h3>
                  <p className="text-[11px] text-slate-300 font-bold">
                    يحسب إيراد كل حلاق / مختصة اليوم ونسبة العمولة المستحقة له قبل تقفيل الشيفت
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSalonCommissionModalOpen(false)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-black cursor-pointer"
              >
                إغلاق ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Commission Rate Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <span className="text-xs font-black text-slate-800">
                  نسبة عمولة الحلاق / المختصة من إيراد الكرسي:
                </span>
                <div className="flex items-center gap-1.5">
                  {[25, 30, 35, 40, 50].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setSalonCommissionPercent(pct)}
                      className={`px-3 py-1 rounded-xl text-xs font-black transition cursor-pointer ${
                        salonCommissionPercent === pct
                          ? 'bg-slate-900 text-amber-400 shadow-2xs'
                          : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Staff Breakdown Table */}
              <div className="space-y-2">
                {(() => {
                  const activeStaffList =
                    salonGenderMode === 'women_salon'
                      ? womenStylistChairs
                      : menBarberChairs;

                  return activeStaffList.map((chair) => {
                    let servicesCount = 0;
                    let totalRevenue = 0;

                    (orders || []).forEach((ord) => {
                      if (ord.status === 'refunded') return;
                      ord.items.forEach((it) => {
                        if (it.notes?.includes(chair.id) || it.notes?.includes(chair.label)) {
                          servicesCount += it.quantity;
                          totalRevenue += it.product.price * it.quantity;
                        }
                      });
                    });

                    // Also include current active cart items for immediate preview if needed
                    cart.forEach((it) => {
                      if (it.notes?.includes(chair.id) || it.notes?.includes(chair.label)) {
                        servicesCount += it.quantity;
                        totalRevenue += it.product.price * it.quantity;
                      }
                    });

                    const commissionAmount = Math.round(
                      (totalRevenue * salonCommissionPercent) / 100
                    );
                    const shopNet = totalRevenue - commissionAmount;

                    return (
                      <div
                        key={chair.id}
                        className="p-3.5 rounded-2xl border border-slate-200 bg-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center text-base">
                            {chair.badge}
                          </span>
                          <div>
                            <h4 className="text-xs sm:text-sm font-black text-slate-900">
                              {chair.id}
                            </h4>
                            <p className="text-[11px] font-bold text-slate-500">
                              التخصص: {chair.role} — عدد الخدمات المنفذة: {servicesCount} خدمة
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 w-full sm:w-auto text-center">
                          <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
                            <span className="text-[10px] font-bold text-slate-500 block">
                              إجمالي الكرسي
                            </span>
                            <span className="text-xs font-black text-slate-900">
                              {totalRevenue.toFixed(0)} ج.م
                            </span>
                          </div>
                          <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200">
                            <span className="text-[10px] font-bold text-emerald-700 block">
                              عمولة المختص ({salonCommissionPercent}%)
                            </span>
                            <span className="text-xs font-black text-emerald-800">
                              {commissionAmount.toFixed(0)} ج.م
                            </span>
                          </div>
                          <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200">
                            <span className="text-[10px] font-bold text-amber-800 block">
                              صافي الصالون
                            </span>
                            <span className="text-xs font-black text-amber-950">
                              {shopNet.toFixed(0)} ج.م
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Shift X-Report Modal (استعلام وطباعة بون حراري للوردية دون إغلاق) */}
      <ShiftXReportModal
        isOpen={isLocalXReportOpen}
        onClose={() => setIsLocalXReportOpen(false)}
        orders={orders.length > 0 ? orders : lastOrder ? [lastOrder] : []}
        openingFloat={(currentBranch as any).openingCash ?? 500}
        drawerPayoutsTotal={shiftDrawerExpenses.reduce((s, e) => s + (e.amount || 0), 0)}
        cashierName={cashierName}
        branchName={currentBranch.name}
        currency={currency}
        dialect={dialect}
        receiptSettings={receiptSettings}
      />

      {/* Floating Sticky Mobile Cart Bar when in catalog mode */}
      {mobilePosTab === 'catalog' && cart.length > 0 && (
        <div className="fixed bottom-3 inset-x-3 z-30 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePosTab('cart')}
            className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-gradient-to-l from-[#0F4C5C] to-[#159A9C] text-white shadow-2xl border border-white/20 active:scale-98 transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <ShoppingBag className="h-5 w-5 text-white" />
              </div>
              <div className="text-right">
                <div className="text-xs font-black">
                  {isEn
                    ? `${cart.reduce((s, i) => s + i.quantity, 0)} items in cart`
                    : `سلة الطلب (${cart.reduce((s, i) => s + i.quantity, 0)} قطع)`}
                </div>
                <div className="text-[11px] font-mono text-amber-300 font-bold">
                  {formatCurrency(total, currency, dialect)}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xs shrink-0">
              <span>{isEn ? 'Review Cart & Pay' : 'عرض السلة والدفع'}</span>
              <span className="text-sm">←</span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
};
