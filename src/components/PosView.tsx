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
  Bike,
  PauseCircle,
  PlayCircle,
  User,
  Printer,
  Receipt,
  X,
  SlidersHorizontal,
  Scale,
  RotateCcw,
  Edit3,
  AlertTriangle,
  Wallet,
  Split,
  FileWarning,
  Droplets,
  Monitor,
  Flame,
  Coins,
  Award,
  Users,
  Scissors,
  Crown,
  ShoppingCart,
  ArrowRight,
  Keyboard,
  Calendar,
} from 'lucide-react';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import { useKeyboardShortcuts, KEYBOARD_HIGHWAY_ITEMS } from '../hooks/useKeyboardShortcuts';
import { DiningTableGraphic, RealTableIcon } from './DiningTableGraphic';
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
  DynamicMenuCategory,
  ProductVariant,
  CartItemSelectedModifier,
  getCartItemDisplayTitle,
  getCartItemLineKey,
  getCartItemUnitPrice,
} from '../types';
import {
  resolveResolvedCategories,
  getProductPriceSummary,
} from '../utils/menuCatalogPackage';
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
  generateUuidV4,
  generateZatcaTlvBase64,
} from '../utils/taxAndEInvoicingEngine';
import { ShiftXReportModal } from './ShiftXReportModal';
import { printHtmlDocumentViaIframe } from '../utils/directPrinter';
import { playCashDrawerKickSound } from '../utils/biometricAndGateController';
import { ProductFormModal } from './ProductFormModal';
import { AdminPinModal, ManagerOverrideReasonOption } from './AdminPinModal';
import { verifyPinInput } from '../utils/securityEngine';
import { CustomerDisplayModal } from './CustomerDisplayModal';
import { SplitBillModal } from './SplitBillModal';
import {
  ComboDealsModal,
  LoyaltyCustomerAccount,
  INITIAL_LOYALTY_CUSTOMERS,
} from './ComboDealsModal';
import { GeneralCommercialHub } from './GeneralCommercialHub';
import { PatisserieStudioHub } from './PatisserieStudioHub';
import { AggregatorImportModal } from './AggregatorImportModal';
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
  customCategories?: DynamicMenuCategory[];
}

const DRINK_SUGAR_OPTIONS = ['سادة', 'على الريحة', 'مظبوط', 'زيادة', 'عسل نحل', 'سكر دايت'];
const DRINK_EXTRA_OPTIONS = ['حليب كامل', 'حليب شوفان', 'خالي الدسم', 'دبل شوت إسبريسو', 'ثلج خفيف', 'بدون ثلج'];
const PASTRY_SERVE_OPTIONS = ['تقديم في طبق بالصالة', 'تغليف سفري', 'تسخين قبل التقديم', 'إضافة صوص نوتيلا/لوتس/بستاشيو'];
const FASHION_DEFAULT_SIZES = ['S', 'M', 'L', 'XL', 'XXL', '3XL'];
const FASHION_DEFAULT_COLORS = ['أسود', 'كحلي', 'أبيض', 'بيج', 'جملي', 'زيتي', 'رمادي'];
const FASHION_TAG_OPTIONS = [
  'تغليف هدية فاخر',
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
  customCategories = [],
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
  const [layoutMode, setLayoutMode] = useState<'grid' | 'compact' | 'list'>('grid');
  const [mobilePosTab, setMobilePosTab] = useState<'catalog' | 'cart'>('catalog');
  const [isSpecialHubOpen, setIsSpecialHubOpen] = useState<boolean>(false);
  const [isTouchModeLarge, setIsTouchModeLarge] = useState<boolean>(false);
  const [drawerKickToast, setDrawerKickToast] = useState<string>('');

  // Track if items in cart have already been sent/printed or locked so any reduction/deletion requires Manager PIN
  const [isEditingPrintedOrder, setIsEditingPrintedOrder] = useState<boolean>(false);
  const [editingOrderNumber, setEditingOrderNumber] = useState<string | null>(null);

  // Expanded Item for Quick Modifiers (Sugar / Grind / Weight / Notes) - keyed by cart line key
  const [expandedItemProductId, setExpandedItemProductId] = useState<string | null>(null);

  // Interactive Variant & Modifiers Quick Picker Modal State
  const [variantPickerProduct, setVariantPickerProduct] = useState<Product | null>(null);
  const [selectedVariantIdState, setSelectedVariantIdState] = useState<string>('');
  const [selectedModifiersState, setSelectedModifiersState] = useState<Record<string, string[]>>({});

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
  const [isAggregatorImportOpen, setIsAggregatorImportOpen] = useState(false);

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
    { id: 'كابتن إسلام (كرسي 1)', label: 'كرسي 1 · إسلام', role: 'قص وتدريج', badge: '01' },
    { id: 'كابتن مازن (كرسي 2)', label: 'كرسي 2 · مازن', role: 'ذقن وبشرة', badge: '02' },
    { id: 'كابتن كريم (كرسي 3)', label: 'كرسي 3 · كريم', role: 'بروتين وصبغة', badge: '03' },
    { id: 'كابتن عمر (VIP)', label: 'غرفة العرسان VIP · عمر', role: 'باكدج عريس', badge: 'VIP' },
  ];

  const womenStylistChairs = [
    { id: 'مدام سارة (شعر وصبغة)', label: 'مدام سارة', role: 'شعر وصبغات', badge: '01' },
    { id: 'خبيرة ندى (بروتين)', label: 'خبيرة ندى', role: 'بروتين وفيلر', badge: '02' },
    { id: 'ميكب آرتست نورهان', label: 'نورهان آرتست', role: 'عرايس وسواريه', badge: '03' },
    { id: 'أخصائية مريم (بشرة وأظافر)', label: 'أخصائية مريم', role: 'هيدرافيشال وباديكير', badge: '04' },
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

  // Single-row clean category tabs adapted to Business Activity Mode (12 Standalone Activities)
  const categoryLabels =
    businessType === 'gym_fitness'
      ? {
          specialty_beans: 'باقات واشتراكات الجيم',
          espresso_drinks: 'تدريب شخصي PT وتأهيل',
          cold_signature: 'مكملات وبروتين بار',
          pastries: 'حصص يومية وInBody وساونا',
          gear: 'إكسسوارات ومستلزمات رياضية',
        }
      : businessType === 'electrical_hardware'
      ? {
          specialty_beans: 'أسلاك وكابلات',
          espresso_drinks: 'إضاءة ليد وكشافات',
          cold_signature: 'شفاطات وتركيبات',
          pastries: 'مفاتيح وبرايز',
          gear: 'عدد ومعدات كهربائية',
        }
      : businessType === 'bookstore_stationary'
      ? {
          specialty_beans: 'كتب ومناهج',
          espresso_drinks: 'تصوير وطباعة',
          cold_signature: 'أدوات هندسية وفنية',
          pastries: 'كشاكيل وأقلام',
          gear: 'شنط وآلات حاسبة',
        }
      : businessType === 'perfumery'
      ? {
          specialty_beans: 'عطور تركيب',
          espresso_drinks: 'دهن عود ومسك',
          cold_signature: 'زيوت عطرية بالجرام',
          pastries: 'بخور ومعطرات',
          gear: 'زجاجات وعلب هدايا',
        }
      : businessType === 'produce_market'
      ? {
          specialty_beans: 'خضروات يومية طازجة',
          espresso_drinks: 'فواكه الموسم والمانجو',
          cold_signature: 'ورقيات وخضرة محشي وسلطة',
          pastries: 'خضار مجهز ومقور للطبخ',
          gear: 'شنط وبوكسات التوفير العائلية',
        }
      : businessType === 'beauty_salon'
      ? salonGenderMode === 'women_salon'
        ? {
            specialty_beans: 'قص وسشوار وبيبي ليس',
            espresso_drinks: 'تنظيف بشرة وباديكير وأظافر',
            cold_signature: 'بروتين وفيلر وصبغات وهايلايت',
            pastries: 'باقات العروسة والميك آب السواريه',
            gear: 'شامبو وسيروم وعناية بالشعر',
          }
        : {
            specialty_beans: 'قص وتدريج شعر وذقن',
            espresso_drinks: 'تنظيف بشرة وبخار وماسك',
            cold_signature: 'فرد بروتين وصبغة رجالي',
            pastries: 'باقات العريس VIP وحمام مغربي',
            gear: 'واكس وسيروم وعناية رجالي',
          }
      : businessType === 'coffee_mill_only'
      ? {
          specialty_beans: 'بن محمص وتوليفات خاصة',
          espresso_drinks: 'مشروبات تذوق إسبريسو وتركي',
          cold_signature: 'حبهان وزعفران وتوابل',
          pastries: 'تمور ومكسرات وضيافة',
          gear: 'كنك ومطاحن وفلاتر قهوة',
        }
      : businessType === 'general_commercial'
      ? {
          specialty_beans: 'اشتراكات جيم وتدريب',
          espresso_drinks: 'أسلاك وكشافات وكهرباء',
          cold_signature: 'مكملات ومشروبات طاقة',
          pastries: 'مكتبة وورق وتصوير',
          gear: 'مفاتيح وعدد وقطع غيار',
        }
      : businessType === 'retail_fashion'
      ? {
          specialty_beans: 'رجالي وكاجوال',
          espresso_drinks: 'حريمي وفساتين',
          cold_signature: 'ملابس أطفال',
          pastries: 'أحذية وسنيكرز',
          gear: 'شنط وإكسسوارات',
        }
      : businessType === 'supermarket'
      ? {
          specialty_beans: 'بقالة جافة وأرز وزيت',
          espresso_drinks: 'ألبان وأجبان وثلاجة',
          cold_signature: 'مشروبات وعصائر ومياه',
          pastries: 'سناكس وحلويات ومخبوزات',
          gear: 'منظفات وعناية منزلية',
        }
      : businessType === 'cafe_only'
      ? {
          specialty_beans: 'ساندوتشات ومخبوزات كافيه',
          espresso_drinks: 'مشروبات ساخنة وإسبريسو',
          cold_signature: 'آيس كوفي وعصائر وفرابيه',
          pastries: 'وافل وكريب وحلويات',
          gear: 'إضافات وآيس كريم وصوصات',
        }
      : businessType === 'patisserie_sweets'
      ? {
          specialty_beans: 'شرقي بالميزان وصواني',
          espresso_drinks: 'تورت وجاتوهات وغربي',
          cold_signature: 'كرواسون ومخبوزات وساليزون',
          pastries: 'كحك وبسكويت وعلب مواسم',
          gear: 'بولات جيلاتو وإضافات وحفلات',
        }
      : {
          specialty_beans: 'مشويات ووجبات رئيسية',
          espresso_drinks: 'برجر وساندوتشات وبيتزا',
          cold_signature: 'مشروبات وعصائر طبيعية',
          pastries: 'حلويات شرقية وغربية',
          gear: 'مقبلات وبطاطس وسلطات',
        };

  const allCategories = React.useMemo(
    () => resolveResolvedCategories(modeProducts, categoryLabels, customCategories),
    [modeProducts, categoryLabels, customCategories]
  );
  const categories = allCategories;

  // Filtering products
  // [P1] Memoized: this used to re-filter the whole catalogue on every render
  // of this 7,400-line component (10k products -> jank on every keystroke).
  const filteredProducts = React.useMemo(() => modeProducts.filter((p) => {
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
  }), [modeProducts, selectedVirtualBrandId, searchQuery, selectedCategory]);

  // Desktop/tablet only: cursor lands in the product search the moment the POS opens
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(max-width: 1023px)').matches) return;
    const timer = setTimeout(() => searchInputRef.current?.focus(), 200);
    return () => clearTimeout(timer);
  }, []);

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

  const openVariantPickerForProduct = (product: Product) => {
    setVariantPickerProduct(product);
    setSelectedVariantIdState(product.variants?.[0]?.id || '');
    const initialMods: Record<string, string[]> = {};
    (product.modifiers || []).forEach((grp) => {
      if (grp.required && grp.options.length > 0) {
        initialMods[grp.id] = [grp.options[0].id];
      } else {
        initialMods[grp.id] = [];
      }
    });
    setSelectedModifiersState(initialMods);
  };

  // Cart operations with Stock Guard, Variant/Modifier Isolation & Manager Override for Voids/Reductions
  const addToCart = (
    product: Product,
    customQty: number = 1,
    options?: { variant?: ProductVariant; modifiers?: CartItemSelectedModifier[] }
  ) => {
    if (product.stock <= 0) return;
    try {
      navigator.vibrate?.(12);
    } catch {}

    const chosenVariant = options?.variant;
    const chosenModifiers = options?.modifiers && options.modifiers.length > 0 ? options.modifiers : undefined;
    const baseUnitPrice = chosenVariant ? chosenVariant.price : product.price;
    const modDeltaSum = (chosenModifiers || []).reduce((s, m) => s + (m.priceDelta || 0), 0);
    const computedUnitPrice = Number((baseUnitPrice + modDeltaSum).toFixed(2));
    const hasCustomPrice = Boolean(chosenVariant) || Boolean(chosenModifiers);

    const candidateItem: CartItem = {
      product,
      quantity: Number(customQty.toFixed(2)),
      selectedVariantId: chosenVariant?.id,
      selectedVariantLabel: chosenVariant?.label,
      selectedModifiers: chosenModifiers,
      appliedUnitPrice: hasCustomPrice ? computedUnitPrice : undefined,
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
    };
    const lineKey = getCartItemLineKey(candidateItem);
    candidateItem.cartLineId = lineKey;

    setCart((prev) => {
      const existing = prev.find((item) => getCartItemLineKey(item) === lineKey);
      if (existing) {
        const totalProdQty = prev
          .filter((i) => i.product.id === product.id)
          .reduce((s, i) => s + i.quantity, 0);
        if (totalProdQty + customQty > product.stock) {
          return prev;
        }
        return prev.map((item) =>
          getCartItemLineKey(item) === lineKey
            ? { ...item, quantity: Number((item.quantity + customQty).toFixed(2)) }
            : item
        );
      }
      return [...prev, candidateItem];
    });
  };

  const handleProductTileActivate = (product: Product, customQty: number = 1) => {
    if (product.stock <= 0) return;
    if ((product.variants && product.variants.length > 0) || (product.modifiers && product.modifiers.length > 0)) {
      openVariantPickerForProduct(product);
      return;
    }
    addToCart(product, customQty);
  };

  const handleConfirmVariantPicker = () => {
    if (!variantPickerProduct) return;
    const chosenVariant =
      variantPickerProduct.variants?.find((v) => v.id === selectedVariantIdState) ||
      variantPickerProduct.variants?.[0];
    const chosenModifiers: CartItemSelectedModifier[] = [];
    (variantPickerProduct.modifiers || []).forEach((grp) => {
      const selIds = selectedModifiersState[grp.id] || [];
      grp.options.forEach((opt) => {
        if (selIds.includes(opt.id)) {
          chosenModifiers.push({
            groupName: grp.name,
            optionName: opt.name,
            priceDelta: opt.priceDelta,
          });
        }
      });
    });
    addToCart(variantPickerProduct, 1, {
      variant: chosenVariant,
      modifiers: chosenModifiers,
    });
    setVariantPickerProduct(null);
  };

  const executeUpdateQuantity = (lineKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (getCartItemLineKey(item) === lineKey) {
            const newQty = Number((item.quantity + delta).toFixed(2));
            if (newQty > item.product.stock) return item;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const updateQuantity = (lineKey: string, delta: number) => {
    const targetItem = cart.find((i) => getCartItemLineKey(i) === lineKey);
    if (!targetItem) return;
    const unitPrice = getCartItemUnitPrice(targetItem);
    const displayName = getCartItemDisplayTitle(targetItem);

    // If reducing quantity or removing item when user does not have direct void permission, require Manager PIN!
    if (delta < 0 && !canVoidDirectly) {
      requestManagerOverride({
        title: `اعتماد مدير الفرع لتقليل أو إلغاء (${displayName})`,
        description:
          'لا يُسمح للكاشير بتقليل الكمية أو إلغاء صنف بعد تسجيله إلا بباسورد مدير الفرع أو المالك وتحديد السبب',
        requireReason: true,
        onApproved: (
          reason = 'بموافقة المدير',
          isWaste = false,
          approvedByLabel = 'مدير الفرع المناوب (PIN)'
        ) => {
          executeUpdateQuantity(lineKey, delta);
          const absReduced = Math.abs(delta);
          if (isWaste && onRecordWasteStock) {
            onRecordWasteStock(targetItem.product, absReduced, reason);
          }
          if (emitAuditLog) {
            emitAuditLog({
              actionType: isWaste ? 'waste_item' : 'void_item',
              title: isWaste
                ? `تسجيل هالك (${absReduced}× ${displayName})`
                : `تقليل كمية صنف (${absReduced}× ${displayName})`,
              details: `السعر: ${(unitPrice * absReduced).toFixed(2)} ج.م`,
              reason,
              cashierName,
              approvedBy: approvedByLabel,
              amountImpact: unitPrice * absReduced,
              isWaste,
            });
          }
        },
      });
      return;
    }

    executeUpdateQuantity(lineKey, delta);
  };

  const setExactQuantity = (lineKey: string, exactQty: number) => {
    const targetItem = cart.find((i) => getCartItemLineKey(i) === lineKey);
    if (!targetItem) return;
    const displayName = getCartItemDisplayTitle(targetItem);

    if (exactQty < targetItem.quantity && !canVoidDirectly) {
      requestManagerOverride({
        title: `اعتماد المدير لتقليل وزن (${displayName})`,
        description: 'تقليل الوزن المسجل في الفاتورة يتطلب موافقة المدير',
        requireReason: true,
        onApproved: (reason = 'تعديل وزن بموافقة المدير') => {
          setCart((prev) =>
            prev.map((item) =>
              getCartItemLineKey(item) === lineKey ? { ...item, quantity: exactQty } : item
            )
          );
          if (emitAuditLog) {
            emitAuditLog({
              actionType: 'void_item',
              title: `تعديل وزن (${displayName}) إلى ${exactQty}`,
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
        getCartItemLineKey(item) === lineKey ? { ...item, quantity: exactQty } : item
      )
    );
  };

  const removeFromCart = (lineKey: string) => {
    const targetItem = cart.find((i) => getCartItemLineKey(i) === lineKey);
    if (!targetItem) return;
    const unitPrice = getCartItemUnitPrice(targetItem);
    const displayName = getCartItemDisplayTitle(targetItem);

    if (!canVoidDirectly) {
      requestManagerOverride({
        title: `باسورد مدير الفرع لحذف صنف (${displayName})`,
        description:
          'لحماية الحسابات، لا يمكن للكاشير حذف صنف من الفاتورة إلا بعد إدخال باسورد مدير الفرع أو المالك وتحديد مصير الصنف (مرتجع للمخزن أم هالك)',
        requireReason: true,
        onApproved: (
          reason = 'حذف بموافقة المدير',
          isWaste = false,
          approvedByLabel = 'مدير الفرع المناوب (PIN)'
        ) => {
          setCart((prev) => prev.filter((item) => getCartItemLineKey(item) !== lineKey));
          if (expandedItemProductId === lineKey) setExpandedItemProductId(null);

          if (isWaste && onRecordWasteStock) {
            onRecordWasteStock(targetItem.product, targetItem.quantity, reason);
          }
          if (emitAuditLog) {
            emitAuditLog({
              actionType: isWaste ? 'waste_item' : 'void_item',
              title: isWaste
                ? `إلغاء وهالك (${targetItem.quantity}× ${displayName})`
                : `حذف صنف من الفاتورة (${targetItem.quantity}× ${displayName})`,
              details: `قيمة الصنف الملغي: ${(unitPrice * targetItem.quantity).toFixed(2)} ج.م`,
              reason,
              cashierName,
              approvedBy: approvedByLabel,
              amountImpact: unitPrice * targetItem.quantity,
              isWaste,
            });
          }
        },
      });
      return;
    }

    setCart((prev) => prev.filter((item) => getCartItemLineKey(item) !== lineKey));
    if (expandedItemProductId === lineKey) setExpandedItemProductId(null);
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

  const updateItemDetails = (lineKey: string, updates: Partial<CartItem>) => {
    setCart((prev) =>
      prev.map((item) =>
        getCartItemLineKey(item) === lineKey ? { ...item, ...updates } : item
      )
    );
  };

  const appendNoteTag = (lineKey: string, tag: string) => {
    setCart((prev) =>
      prev.map((item) => {
        if (getCartItemLineKey(item) !== lineKey) return item;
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
  const rawSubtotal = cart.reduce((sum, item) => sum + getCartItemUnitPrice(item) * item.quantity, 0);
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
    (paymentMethod === 'card' ||
      paymentMethod === 'instapay' ||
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
      verifyPinInput(payoutPin, adminPin, 'admin') ||
      verifyPinInput(payoutPin, managerPin, 'manager');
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
        : verifyPinInput(payoutPin, adminPin, 'admin')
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
      `تم تسجيل مصروف (${payoutTitle.trim()}) بقيمة ${amt} ج.م وخصمه من الدرج بنجاح. يمكنك مراجعته أو تصحيح مبلغه من السجل بالأسفل.`
    );
  };

  // [P3] Idempotency lock: one sale commit per 400ms window.
  const isFinalizingOrderRef = useRef(false);

  // [P3] Collision-free invoice number. HSB-##### only has 90k values, so at
  // 1000+ invoices a repeat makes handleOrderCompleted() treat the new sale as
  // a reprint of an old one and silently replace it (revenue + stock loss).
  const generateUniqueInvoiceNumber = (existingOrders: Order[]): string => {
    const taken = new Set(existingOrders.map((o) => o.orderNumber));
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const candidate = `HSB-${Math.floor(10000 + Math.random() * 90000)}`;
      if (!taken.has(candidate)) return candidate;
    }
    return `HSB-${Date.now().toString().slice(-8)}`;
  };

  const finalizeOrderCreation = (overridePaymentMethod?: any) => {
    // [P3] Idempotency-Key: ignore duplicate calls (double click / F2-F4 auto-repeat).
    if (isFinalizingOrderRef.current) return;
    isFinalizingOrderRef.current = true;
    setTimeout(() => {
      isFinalizingOrderRef.current = false;
    }, 400);

    const effectivePaymentMethod = overridePaymentMethod || paymentMethod;

    const invoiceNumber =
      editingOrderNumber || generateUniqueInvoiceNumber(orders);
    const qrData = generateInvoiceQrData(
      currentBranch.name,
      currentBranch.taxNumber,
      new Date().toISOString(),
      total,
      taxAmount
    );

    const actualPaid =
      effectivePaymentMethod === 'cash'
        ? hasCashInput && (!overridePaymentMethod || overridePaymentMethod === 'cash')
          ? parsedCashTendered
          : total
        : effectivePaymentMethod === 'credit'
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
      .reduce((s, i) => s + getCartItemUnitPrice(i) * i.quantity, 0);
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
      createdAtIso: new Date().toISOString(),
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
      changeAmount:
        effectivePaymentMethod === 'cash'
          ? hasCashInput && (!overridePaymentMethod || overridePaymentMethod === 'cash')
            ? cashChange
            : 0
          : 0,
      splitCashAmount: effectivePaymentMethod === 'split' ? parsedSplitCash : undefined,
      splitCardAmount: effectivePaymentMethod === 'split' ? calculatedSplitCard : undefined,
      creditDueAmount: effectivePaymentMethod === 'credit' ? creditRemainingDebt : undefined,
      printCount: 1,
      paymentMethod: effectivePaymentMethod,
      status: 'completed',
      invoiceQrData: qrData,
      eInvoiceUuid,
      zatcaTlvBase64: zatcaTlv,
      etaStatus: receiptSettings?.eInvoiceSystem === 'eta_egypt' ? 'draft' : undefined,
      serviceChargeAmount: serviceChargeAmt,
      taxExemptAmount: exemptSum,
      isTaxInclusive: receiptSettings?.taxPricingMode === 'tax_inclusive',
      isLocked: !!receiptSettings?.lockAfterPrint,
      // Delivery Aggregator Details
      aggregatorPlatform: orderType === 'delivery' ? selectedAggregator : undefined,
      aggregatorCommissionPercent:
        orderType === 'delivery'
          ? (DEFAULT_DELIVERY_AGGREGATORS.find((a) => a.id === selectedAggregator)?.defaultCommissionPercent || 0)
          : undefined,
      aggregatorCommissionAmount:
        orderType === 'delivery'
          ? Number(
              ((total * (DEFAULT_DELIVERY_AGGREGATORS.find((a) => a.id === selectedAggregator)?.defaultCommissionPercent || 0)) / 100).toFixed(2)
            )
          : undefined,
      netAfterAggregatorCommission:
        orderType === 'delivery'
          ? Number(
              (total - (total * (DEFAULT_DELIVERY_AGGREGATORS.find((a) => a.id === selectedAggregator)?.defaultCommissionPercent || 0)) / 100).toFixed(2)
            )
          : undefined,
      aggregatorOrderReference:
        orderType === 'delivery' && aggregatorOrderRef ? aggregatorOrderRef.trim() : undefined,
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
      (sum, item) => sum + getCartItemUnitPrice(item) * item.quantity,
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
      createdAtIso: now.toISOString(),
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
        const itemKey = getCartItemLineKey(item);
        const paidMatch = paidItems.find((p) => getCartItemLineKey(p) === itemKey);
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

    // If Credit Sale and Cashier is logged in, require Manager PIN approval
    if (paymentMethod === 'credit' && userRole === 'cashier') {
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

  // Instant Fast Cash Payment (F2): One-Touch immediate cash receipt & drawer kick
  const handleFastCash = () => {
    if (cart.length === 0 || total <= 0) return;
    if (isCashUnderpaid) return;
    try {
      navigator.vibrate?.([20, 30]);
    } catch {}
    setPaymentMethod('cash');
    finalizeOrderCreation('cash');
  };

  // Instant Fast Card Payment (F4): One-Touch immediate card/bank checkout
  const handleFastCard = () => {
    if (cart.length === 0 || total <= 0) return;
    try {
      navigator.vibrate?.([20, 30]);
    } catch {}
    setPaymentMethod('card');
    setCashTendered('');
    finalizeOrderCreation('card');
  };

  const [showKeyboardHighway, setShowKeyboardHighway] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('hisba_pos_show_highway_bar');
      if (saved !== null) return saved === 'true';
    } catch {}
    return true;
  });

  const toggleKeyboardHighway = () => {
    setShowKeyboardHighway((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('hisba_pos_show_highway_bar', String(next));
      } catch {}
      return next;
    });
  };

  // 1. Hardware Barcode Scanner Hook (< 40ms keystroke interceptor)
  useBarcodeScanner({
    onScan: (scannedCode) => {
      // 1. Electronic Scale Barcode (EAN-13 20..29)
      const scaleMatch = parseScaleBarcodeEan13(scannedCode, products);
      if (scaleMatch) {
        addToCart(scaleMatch.scaledProduct);
        return;
      }
      // 2. Exact Barcode or SKU
      const matched = products.find(
        (p) =>
          p.barcode === scannedCode ||
          (p.sku && p.sku.toLowerCase() === scannedCode.toLowerCase())
      );
      if (matched) {
        addToCart(matched);
      }
    },
  });

  // 2. Hardware & Desktop Keyboard Highway Hook (F1..F12, Space, Escape)
  useKeyboardShortcuts({
    onSearchFocus: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    },
    onFastCash: () => {
      handleFastCash();
    },
    onCardPay: () => {
      handleFastCard();
    },
    onToggleOrderType: () => {
      setOrderType((prev) =>
        prev === 'takeaway' ? 'dine_in' : prev === 'dine_in' ? 'delivery' : 'takeaway'
      );
    },
    onHoldCart: () => {
      if (cart.length > 0) {
        handleHoldCurrentOrder();
      } else {
        setShowHeldOrdersModal(true);
      }
    },
    onRecallCart: () => {
      setShowHeldOrdersModal(true);
    },
    onOpenBarcodeModal: () => {
      onOpenBarcodeScanner();
    },
    onKickDrawer: () => {
      playCashDrawerKickSound();
      setDrawerKickToast('تم إرسال نبضة فتح درج النقدية بنجاح (F12)');
      setTimeout(() => setDrawerKickToast(''), 3500);
    },
    onSplitBill: () => {
      if (cart.length > 0) {
        setIsSplitBillModalOpen(true);
      }
    },
    onEscape: () => {
      setIsComboLoyaltyOpen(false);
      setIsPartialRefundOpen(false);
      setShowHeldOrdersModal(false);
      setIsLocalXReportOpen(false);
      setIsMoreToolsOpen(false);
      setIsSplitBillModalOpen(false);
    },
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-start pb-20 lg:pb-4">
      {/* Mobile-Only Segmented Top Switcher (Catalog vs Cart) */}
      <div className="lg:hidden col-span-1 flex items-center bg-[#E9E9E3] p-1 rounded-xl border border-[#E4E4DF]">
        <button
          type="button"
          onClick={() => setMobilePosTab('catalog')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            mobilePosTab === 'catalog'
              ? 'bg-white text-[#0B0F14] shadow-2xs border border-[#E4E4DF]'
              : 'text-slate-600 hover:text-[#0B0F14]'
          }`}
        >
          <LayoutGrid className="h-4 w-4" />
          <span>{isEn ? 'Products & Menu' : 'قائمة الأصناف والمنيو'}</span>
        </button>
        <button
          type="button"
          onClick={() => setMobilePosTab('cart')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            mobilePosTab === 'cart'
              ? 'bg-[#0B0F14] text-white'
              : 'text-slate-600 hover:text-[#0B0F14]'
          }`}
        >
          <ShoppingCart className="h-4 w-4" />
          <span>{isEn ? 'Order Cart' : 'سلة الطلب'}</span>
          {cart.length > 0 && (
            <span className="rounded-md bg-emerald-600 text-white px-1.5 py-0.5 text-[10px] font-bold font-mono tabular-nums">
              {cart.reduce((s, i) => s + i.quantity, 0)}
            </span>
          )}
        </button>
      </div>

      {/* RIGHT SIDE: Enterprise Daylight Products Workspace (8 cols) */}
      <div className={`lg:col-span-7 xl:col-span-8 space-y-3 ${mobilePosTab === 'cart' ? 'hidden lg:block' : 'block'}`}>
        {/* Collapsible Specialized Activity Hub (Shown only when toggled open from operations menu) */}
        {isSpecialHubOpen &&
          (businessType === 'patisserie_sweets' ||
            businessType === 'gym_fitness' ||
            businessType === 'electrical_hardware' ||
            businessType === 'bookstore_stationary' ||
            businessType === 'perfumery' ||
            businessType === 'general_commercial') && (
          <div className="mb-2">
            <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-white text-slate-800 text-xs font-bold border border-slate-200 mb-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-slate-700" />
                <span>لوحة خدمات وأدوات النشاط التخصصي</span>
              </div>
              <button
                type="button"
                onClick={() => setIsSpecialHubOpen(false)}
                className="text-[11px] font-bold text-rose-700 hover:text-rose-800 px-2 py-0.5 rounded-md hover:bg-rose-50 cursor-pointer flex items-center gap-1"
              >
                <X className="h-3.5 w-3.5" />
                <span>إغلاق اللوحة</span>
              </button>
            </div>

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
                        imageUrl: '',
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
                      setActiveComboBadge(`خصم المخبوزات المسائي التلقائي (-${discPct}%)`);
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
                        imageUrl: '',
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
            <div className="rounded-xl border border-slate-200 bg-white p-3 flex flex-col gap-2.5">
              {/* Single Clean Row: Active Chair / Specialist Buttons + Bookings Button */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <span className="text-xs font-bold text-slate-600 shrink-0 ml-1 flex items-center gap-1.5">
                    <Scissors className={`h-3.5 w-3.5 ${isEffectiveWomen ? 'text-rose-600' : 'text-slate-700'}`} />
                    <span>{isEffectiveWomen ? 'المختصة:' : 'الكرسي:'}</span>
                  </span>
                  {chairsList.map((chair) => {
                    const isSelected = activeSalonStylist === chair.id;
                    return (
                      <button
                        key={chair.id}
                        type="button"
                        onClick={() => setActiveSalonStylist(chair.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer border whitespace-nowrap ${
                          isSelected
                            ? isEffectiveWomen
                              ? 'bg-rose-700 text-white border-rose-700'
                              : 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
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
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isEffectiveWomen
                        ? 'bg-rose-700 hover:bg-rose-800 text-white'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    <span>
                      {salonGenderMode === 'men_barber'
                        ? 'حجوزات العرسان والعربون'
                        : 'حجوزات العرايس والعربون'}
                    </span>
                    {pendingBookingsCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-white/20 text-white text-[10px] font-mono tabular-nums font-bold">
                        {pendingBookingsCount}
                      </span>
                    )}
                  </button>

                  {userRole === 'admin' && (
                    <button
                      type="button"
                      onClick={() => setIsSalonCommissionModalOpen(true)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 whitespace-nowrap"
                    >
                      <Coins className="h-3.5 w-3.5 text-emerald-600" />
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
          <div className="rounded-xl bg-emerald-700 text-white px-4 py-2.5 text-xs font-bold flex items-center justify-between shadow-md border border-emerald-500 animate-fade-in">
            <div className="flex items-center gap-2">
              <Coins className="h-4 w-4 text-emerald-200" />
              <span>{drawerKickToast}</span>
            </div>
            <span className="font-mono text-[10px] bg-white/20 px-2 py-0.5 rounded-md font-bold">ESC/POS Drawer Kick Pulse</span>
          </div>
        )}

        {/* Streamlined POS Command & Action Bar */}
        <div className="rounded-2xl border border-[#E4E4DF] bg-white p-3 space-y-2.5">
          {/* Cloud Kitchen Multi-Brand Switcher - Only shown when business is restaurant/cafe AND admin */}
          {businessType === 'restaurant_cafe' && userRole === 'admin' && DEFAULT_VIRTUAL_BRANDS.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 text-xs font-bold border-b border-[#E4E4DF]">
              <span className="text-[11px] text-slate-500 font-bold shrink-0 flex items-center gap-1">
                <Tag className="h-3.5 w-3.5 text-slate-400" />
                <span>{normalizeLang(dialect) === 'en' ? 'Brand:' : 'البراند:'}</span>
              </span>
              {DEFAULT_VIRTUAL_BRANDS.map((brand) => {
                const active = selectedVirtualBrandId === brand.id;
                return (
                  <button
                    key={brand.id}
                    type="button"
                    onClick={() => setSelectedVirtualBrandId(brand.id)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap border shrink-0 ${
                      active
                        ? 'bg-[#0B0F14] text-white border-[#0B0F14]'
                        : 'bg-[#F9F9F7] hover:bg-[#F4F4F2] text-slate-700 border-[#E4E4DF]'
                    }`}
                  >
                    <span>{normalizeLang(dialect) === 'en' ? brand.nameEn : brand.nameAr}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {/* Integrated Search + Barcode Input */}
            <div className="relative flex-1">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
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
                    searchInputRef.current?.focus();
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
                    handleProductTileActivate(exactProd);
                    setSearchQuery('');
                    searchInputRef.current?.focus();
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
              className="w-full rounded-xl bg-[#F9F9F7] border border-[#E4E4DF] pr-9 pl-24 py-2.5 text-xs font-bold text-[#0B0F14] placeholder-slate-400 focus:outline-none focus:border-[#0B0F14] focus:bg-white"
            />
            <div className="absolute left-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              {businessType !== 'beauty_salon' && (
                <button
                  type="button"
                  onClick={onOpenBarcodeScanner}
                  title={isEn ? "Scan barcode or scale item" : "مسح باركود الصنف أو الميزان الإلكتروني"}
                  className="flex items-center gap-1 rounded-lg bg-[#0B0F14] hover:bg-[#1B2430] px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Scan className="h-3.5 w-3.5" />
                  <span>{isEn ? 'Barcode' : 'باركود'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Unified Decluttered High-Speed Cashier Operational Tools */}
          <div className="relative flex items-center gap-1.5 shrink-0 overflow-x-auto no-scrollbar">
            {/* Held Orders */}
            <button
              type="button"
              onClick={() => setShowHeldOrdersModal(true)}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                heldOrders.length > 0
                  ? 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100'
                  : 'bg-[#F9F9F7] hover:bg-[#F4F4F2] border-[#E4E4DF] text-[#0B0F14]'
              }`}
            >
              <PauseCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span className="font-mono tabular-nums">{isEn ? `Held (${heldOrders.length})` : `المعلقة (${heldOrders.length})`}</span>
            </button>

            {/* Return/Refund */}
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
                className="flex items-center gap-1.5 rounded-lg bg-[#F9F9F7] hover:bg-[#F4F4F2] border border-[#E4E4DF] px-2.5 py-2 text-xs font-bold text-[#0B0F14] whitespace-nowrap transition-colors cursor-pointer shrink-0"
                title={isEn ? "Refund / Return item from previous invoice" : "استرجاع جزئي لصنف من أي فاتورة سابقة أو استبداله بصنف آخر"}
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                <span>{isEn ? 'Refund (F9)' : 'مرتجع'}</span>
              </button>
            )}

            {/* Direct Quick Button for Shift X-Report (Owner & Manager Only - Hidden from Regular Cashier) */}
            {(userRole === 'admin' || userRole === 'manager') && (
              <button
                type="button"
                onClick={() => setIsLocalXReportOpen(true)}
                className="flex items-center gap-1.5 rounded-lg bg-[#F9F9F7] hover:bg-[#F4F4F2] border border-[#E4E4DF] px-2.5 py-2 text-xs font-bold text-[#0B0F14] whitespace-nowrap transition-colors cursor-pointer shrink-0"
                title={isEn ? "X-Report: Shift summary without closing" : "تقرير X: استعلام ومراجعة مبيعات وضريبة الوردية الحالية وطباعة إيصال حراري دون إغلاق الوردية"}
              >
                <Receipt className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                <span>{isEn ? 'X-Report' : 'تقرير X'}</span>
              </button>
            )}

            {/* Fast Cash Drawer Kick Button (F12) */}
            <button
              type="button"
              onClick={() => {
                playCashDrawerKickSound();
                setDrawerKickToast(isEn ? 'Cash drawer kick pulse triggered (F12)' : 'تم فتح درج النقدية (F12)');
                setTimeout(() => setDrawerKickToast(''), 3000);
              }}
              className="flex items-center gap-1.5 rounded-lg bg-[#F9F9F7] hover:bg-[#F4F4F2] border border-[#E4E4DF] px-2.5 py-2 text-xs font-bold text-[#0B0F14] whitespace-nowrap transition-colors cursor-pointer shrink-0"
              title={isEn ? "Open Cash Drawer (F12)" : "فتح درج النقدية (F12)"}
            >
              <Coins className="h-3.5 w-3.5 text-emerald-600" />
              <span>{isEn ? 'Drawer (F12)' : 'الدرج (F12)'}</span>
            </button>

            {/* Clean Consolidated Secondary Operations Menu (Admin Only) */}
            {userRole === 'admin' && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsMoreToolsOpen((prev) => !prev)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                    isMoreToolsOpen
                      ? 'bg-[#0B0F14] text-white border-[#0B0F14]'
                      : 'bg-[#F9F9F7] hover:bg-[#F4F4F2] border-[#E4E4DF] text-[#0B0F14]'
                  }`}
                  title="العمليات وخيارات الإدارة"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                  <span>العمليات</span>
                </button>

              {isMoreToolsOpen && (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
                  onClick={() => setIsMoreToolsOpen(false)}
                  dir="rtl"
                >
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="أدوات وعمليات الكاشير السريعة"
                    className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-4 shadow-2xl space-y-2.5 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                        <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
                        <span>أدوات وعمليات الكاشير السريعة</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsMoreToolsOpen(false)}
                        aria-label="إغلاق"
                        className="h-7 w-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {/* Quick Cash Drawer Kick (F12) */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreToolsOpen(false);
                          playCashDrawerKickSound();
                          setDrawerKickToast(isEn ? 'Cash drawer kick pulse triggered (F12)' : 'تم إرسال نبضة فتح درج النقدية بنجاح (F12)');
                          setTimeout(() => setDrawerKickToast(''), 3500);
                        }}
                        className="w-full flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition cursor-pointer"
                      >
                        <div className="h-9 w-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <Coins className="h-4 w-4" />
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-slate-900">فتح درج النقدية (F12)</div>
                          <div className="text-[10px] text-slate-600 font-medium">
                            إرسال نبضة فتح الدرج الحرارية المباشرة ESC/POS
                          </div>
                        </div>
                      </button>

                      {/* 15-inch Touch Mode Toggle */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreToolsOpen(false);
                          setIsTouchModeLarge((prev) => !prev);
                        }}
                        className={`w-full flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-xs font-bold text-slate-800 transition cursor-pointer ${
                          isTouchModeLarge
                            ? 'bg-amber-100/90 border-amber-300 text-amber-950'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                        }`}
                      >
                        <div className="h-9 w-9 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                          <Monitor className="h-4 w-4" />
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-slate-900">
                            {isTouchModeLarge ? 'إيقاف وضع اللمس الكبير' : 'تفعيل وضع شاشات اللمس 15"'}
                          </div>
                          <div className="text-[10px] text-slate-600 font-medium">
                            تكبير أزرار الأصناف والسلة للبيع السريع باللمس
                          </div>
                        </div>
                      </button>

                      {/* Specialized Hub Toggle (if sector has one) */}
                      {(businessType === 'patisserie_sweets' ||
                        businessType === 'gym_fitness' ||
                        businessType === 'electrical_hardware' ||
                        businessType === 'bookstore_stationary' ||
                        businessType === 'perfumery' ||
                        businessType === 'general_commercial') && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMoreToolsOpen(false);
                            setIsSpecialHubOpen((prev) => !prev);
                          }}
                          className="w-full flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition cursor-pointer"
                        >
                          <div className="h-9 w-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                            <SlidersHorizontal className="h-4 w-4" />
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-slate-900">
                              {isSpecialHubOpen ? 'إخفاء أدوات النشاط التخصصي' : 'عرض أدوات النشاط التخصصي'}
                            </div>
                            <div className="text-[10px] text-slate-600 font-medium">
                              لوحة التحكم والخدمات الخاصة بالنشاط الحالي
                            </div>
                          </div>
                        </button>
                      )}

                      {/* Offers & Combos */}
                      {businessType !== 'beauty_salon' && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMoreToolsOpen(false);
                            setComboLoyaltyInitialTab('combos');
                            setIsComboLoyaltyOpen(true);
                          }}
                          className="w-full flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50/80 hover:bg-amber-100 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition cursor-pointer"
                        >
                          <div className="h-9 w-9 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                            <Flame className="h-4 w-4" />
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-slate-900">عروض الكومبو التلقائية</div>
                            <div className="text-[10px] text-slate-600 font-medium">
                              عروض الوجبات والباقات والخصم التلقائي
                            </div>
                          </div>
                        </button>
                      )}
                      {canManageProducts && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMoreToolsOpen(false);
                            setIs86ManageMode((prev) => !prev);
                          }}
                          className="w-full flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50/80 hover:bg-amber-100 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition cursor-pointer"
                        >
                          <div className="h-9 w-9 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 font-mono font-bold text-xs tabular-nums">
                            86
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-slate-900">
                              {is86ManageMode
                                ? 'إنهاء وضع إيقاف الأصناف المؤقت'
                                : 'إيقاف صنف نفد اليوم مؤقتاً'}
                            </div>
                            <div className="text-[10px] text-slate-600 font-medium">
                              إيقاف أو استئناف بيع أي صنف نفد مؤقتاً
                            </div>
                          </div>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreToolsOpen(false);
                          setPayoutError('');
                          setIsPayoutModalOpen(true);
                        }}
                        className="w-full flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition cursor-pointer"
                      >
                        <div className="h-9 w-9 rounded-lg bg-rose-500/10 text-rose-700 flex items-center justify-center shrink-0">
                          <Wallet className="h-4 w-4" />
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-slate-900">صرف نثرية من الدرج</div>
                          <div className="text-[10px] text-slate-500 font-medium">
                            سحب مصروف نقدي طارئ من الدرج أثناء الوردية
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreToolsOpen(false);
                          setComboLoyaltyInitialTab('loyalty');
                          setIsComboLoyaltyOpen(true);
                        }}
                        className="w-full flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition cursor-pointer"
                      >
                        <div className="h-9 w-9 rounded-lg bg-amber-500/15 text-amber-700 flex items-center justify-center shrink-0">
                          <Coins className="h-4 w-4" />
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-slate-900">
                            محفظة نقاط الولاء والكاش باك
                          </div>
                          <div className="text-[10px] text-slate-500 font-medium">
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
                        className="w-full flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition cursor-pointer"
                      >
                        <div className="h-9 w-9 rounded-lg bg-sky-500/15 text-sky-700 flex items-center justify-center shrink-0">
                          <Monitor className="h-4 w-4" />
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-slate-900">
                            شاشة عرض العميل التفاعلية (CDS)
                          </div>
                          <div className="text-[10px] text-slate-500 font-medium">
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
                          className="w-full flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition cursor-pointer"
                        >
                          <div className="h-9 w-9 rounded-lg bg-emerald-500/15 text-emerald-700 flex items-center justify-center shrink-0">
                            <Printer className="h-4 w-4" />
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-slate-900">
                              إعادة طباعة آخر بون ({lastOrder.orderNumber})
                            </div>
                            <div className="text-[10px] text-slate-500 font-medium">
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
                          className="w-full flex items-center gap-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-900 transition cursor-pointer"
                        >
                          <div className="h-9 w-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                            <Plus className="h-4 w-4 stroke-[2.5]" />
                          </div>
                          <div className="text-right">
                            <div className="font-bold">إضافة صنف جديد للمنيو</div>
                            <div className="text-[10px] text-emerald-700 font-medium">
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
            )}

            {/* View Mode Switcher: Comfort Grid (مريحة) | High-Density Compact (مكثفة سوبرماركت) | List (قائمة) */}
            <div className="flex items-center bg-[#F4F4F2] p-1 rounded-lg border border-[#E4E4DF] shrink-0 gap-0.5">
              <button
                type="button"
                onClick={() => setLayoutMode('grid')}
                title="عرض شبكي مريح بالصور (كافيه ومطاعم)"
                className={`flex items-center gap-1 py-1 px-2 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  layoutMode === 'grid'
                    ? 'bg-[#0B0F14] text-white'
                    : 'text-slate-600 hover:text-[#0B0F14]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">مريحة</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('compact')}
                title="عرض شبكي مكثف 25+ صنف للشاشة (سوبرماركت ومحامص)"
                className={`flex items-center gap-1 py-1 px-2 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  layoutMode === 'compact'
                    ? 'bg-[#0B0F14] text-white'
                    : 'text-slate-600 hover:text-[#0B0F14]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">مكثفة</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('list')}
                title="عرض قائمة كاشير سريعة بالباركود"
                className={`flex items-center gap-1 py-1 px-2 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  layoutMode === 'list'
                    ? 'bg-[#0B0F14] text-white'
                    : 'text-slate-600 hover:text-[#0B0F14]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">قائمة</span>
              </button>
            </div>
          </div>
          </div>
        </div>

        {/* Architectural Category Filter Track */}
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
                  ? Droplets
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
                ? Droplets
                : ShoppingBag;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-2 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 border cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-[#0B0F14] text-white border-[#0B0F14] shadow-2xs'
                    : 'bg-white text-[#0B0F14] border-[#E4E4DF] hover:border-[#CECEC6] hover:bg-[#F9F9F7]'
                }`}
              >
                <CatIcon className={`h-3.5 w-3.5 shrink-0 ${isSelected ? 'text-[var(--hesba-accent-on-dark,#FBBF24)]' : 'text-slate-500'}`} />
                <span>{cat.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums ${
                    isSelected
                      ? 'bg-white/15 text-white'
                      : 'bg-[#F4F4F2] text-slate-600'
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
          <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 flex items-center justify-between gap-3 text-xs shadow-2xs">
            <div className="flex items-center gap-2 font-bold text-amber-950">
              <span className="px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 font-mono tabular-nums">
                وضع 86 نشط
              </span>
              <span>
                اضغط على أي صنف في الشبكة لإيقافه مؤقتاً (نفد اليوم) أو إعادة تفعيله للبيع فوراً
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIs86ManageMode(false)}
              className="px-3 py-1 rounded-lg bg-slate-900 text-white font-bold text-[11px] cursor-pointer"
            >
              إنهاء وضع 86
            </button>
          </div>
        )}

        {/* Products Grid / List */}
        {filteredProducts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
            <Coffee className="h-10 w-10 mx-auto text-slate-400 mb-1" />
            <p className="font-bold text-sm text-slate-800">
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
                  className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-md transition cursor-pointer"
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
              const inCartQty = cart
                .filter((i) => i.product.id === p.id)
                .reduce((s, i) => s + i.quantity, 0);
              const isMarked86 = !!(outOfStock86Map[p.id] || p.isOutOfStock86);
              const isOutOfStock = p.stock <= 0 || isMarked86;
              const isLowStock = !isOutOfStock && p.stock <= p.lowStockThreshold;
              const priceSummary = getProductPriceSummary(p);

              return (
                <div
                  key={p.id}
                  onClick={() => {
                    if (is86ManageMode) {
                      toggleProduct86Status(p);
                      return;
                    }
                    if (!isOutOfStock) handleProductTileActivate(p);
                  }}
                  className={`group relative flex flex-col justify-between select-none overflow-hidden rounded-2xl border transition-all ${
                    is86ManageMode
                      ? 'border-amber-400 ring-1 ring-amber-400/40 bg-white cursor-pointer'
                      : isOutOfStock
                      ? 'border-[#E4E4DF] bg-[#F9F9F7] opacity-60 cursor-not-allowed'
                      : inCartQty > 0
                      ? 'border-emerald-600 ring-1 ring-emerald-600/25 bg-white cursor-pointer shadow-xs'
                      : 'border-[#E4E4DF] bg-white hover:border-[#0B0F14]/35 hover:shadow-sm cursor-pointer'
                  }`}
                >
                  {/* Product Image */}
                  <div className={`relative ${isTouchModeLarge ? 'h-36 sm:h-40' : 'h-28'} w-full overflow-hidden bg-[#F4F4F2]`}>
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
                    {inCartQty > 0 && (
                      <div className="absolute top-2 left-2 h-6 min-w-[28px] px-1.5 rounded-md bg-emerald-600 text-white font-mono font-bold text-xs flex items-center justify-center tabular-nums">
                        {inCartQty}×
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
                        className="absolute top-2 right-2 rounded-md bg-rose-600 hover:bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white shadow transition-colors whitespace-nowrap"
                        title="اضغط لإعادة تفعيل الصنف للبيع"
                      >
                        موقوف مؤقتاً (86)
                      </button>
                    ) : isOutOfStock ? (
                      <span className="absolute top-2 right-2 rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                        نفد
                      </span>
                    ) : isLowStock && canSeeStockAndProfits ? (
                      <span className="absolute top-2 right-2 rounded-md bg-amber-500 px-2 py-0.5 text-[9px] font-bold text-white shadow tabular-nums">
                        متبقي {p.stock}
                      </span>
                    ) : null}
                  </div>

                  {/* Title & Price (Clean Uncluttered Card) */}
                  <div className="p-2.5 flex-1 flex flex-col justify-between bg-white">
                    <div>
                      <h4 className="text-xs sm:text-[13px] font-bold text-slate-900 group-hover:text-emerald-700 transition-colors leading-snug line-clamp-2">
                        {p.nameEg}
                      </h4>
                      {priceSummary.hasVariants && (
                        <div className="mt-0.5 text-[10px] font-bold text-slate-500 truncate">
                          {p.variants?.length} أحجام / خيارات
                        </div>
                      )}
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
                              className="py-1 px-1 rounded-md bg-emerald-50 hover:bg-emerald-600 text-emerald-900 hover:text-white border border-emerald-200 text-[10px] font-bold transition-all cursor-pointer active:scale-95"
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
                                  className="py-1 px-1 rounded-md bg-amber-50 hover:bg-amber-600 text-amber-950 hover:text-white border border-amber-200 text-[10px] font-bold transition-all cursor-pointer active:scale-95"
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
                                  className="py-1 px-1 rounded-md bg-rose-50 hover:bg-rose-700 text-rose-950 hover:text-white border border-rose-200 text-[10px] font-bold transition-all cursor-pointer active:scale-95"
                                >
                                  + {dBtn.label}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div className="mt-1 text-[10px] font-bold text-amber-900 truncate">
                              الوحدة: {p.unit}
                            </div>
                          )}
                        </>
                      )}
                      {businessType === 'beauty_salon' && (
                        <div className="mt-1 flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold text-slate-600 truncate">
                            الخدمة: {p.unit}
                          </span>
                        </div>
                      )}
                      {businessType === 'perfumery' && (
                        <div className="mt-0.5 text-[9px] font-bold text-rose-900 truncate">
                          سعة العبوة: {p.unit}
                        </div>
                      )}
                    </div>

                    <div className="mt-2 pt-2 border-t border-[#E4E4DF]/70 flex items-center justify-between">
                      <span className="font-bold text-sm font-mono tabular-nums text-[#0B0F14]">
                        {priceSummary.hasVariants
                          ? `${formatCurrency(priceSummary.minPrice, currency, dialect)}+`
                          : formatCurrency(p.price, currency, dialect)}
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
                            className="h-7 w-7 rounded-lg bg-[#F4F4F2] hover:bg-[#EAEAE3] text-slate-700 flex items-center justify-center transition-colors border border-[#E4E4DF]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <span
                          className={`h-7 w-7 rounded-lg flex items-center justify-center transition-colors ${
                            isOutOfStock
                              ? 'bg-[#F4F4F2] text-slate-400'
                              : inCartQty > 0
                              ? 'bg-emerald-600 text-white font-bold'
                              : 'bg-[#F4F4F2] text-[#0B0F14] group-hover:bg-[#0B0F14] group-hover:text-white'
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
        ) : layoutMode === 'compact' ? (
          /* High-Density Compact Grid (24-30 items per screen for Supermarket, Roastery & Retail) */
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2 max-h-[76vh] overflow-y-auto no-scrollbar pr-0.5 pb-3">
            {filteredProducts.map((p) => {
              const inCartQty = cart
                .filter((i) => i.product.id === p.id)
                .reduce((s, i) => s + i.quantity, 0);
              const isMarked86 = !!(outOfStock86Map[p.id] || p.isOutOfStock86);
              const isOutOfStock = p.stock <= 0 || isMarked86;
              const priceSummary = getProductPriceSummary(p);

              return (
                <div
                  key={p.id}
                  onClick={() => {
                    if (is86ManageMode) {
                      toggleProduct86Status(p);
                      return;
                    }
                    if (!isOutOfStock) handleProductTileActivate(p);
                  }}
                  className={`group relative flex flex-col justify-between p-2 rounded-xl border transition-all select-none overflow-hidden cursor-pointer ${
                    is86ManageMode
                      ? 'border-amber-400 ring-1 ring-amber-400/40 bg-white'
                      : isOutOfStock
                      ? 'border-[#E4E4DF] bg-[#F9F9F7] opacity-60 cursor-not-allowed'
                      : inCartQty > 0
                      ? 'border-emerald-600 ring-1 ring-emerald-600/25 bg-white'
                      : 'border-[#E4E4DF] bg-white hover:border-[#0B0F14]/35'
                  }`}
                >
                  <div className="flex items-start gap-2">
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
                    <div className="min-w-0 flex-1">
                      <h4 className="text-[11px] font-bold text-slate-900 leading-snug line-clamp-2">
                        {p.nameEg}
                      </h4>
                      <p className="text-[9px] font-mono text-slate-400 truncate mt-0.5">
                        {priceSummary.hasVariants
                          ? `${p.variants?.length} أحجام`
                          : p.sku || p.barcode}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between">
                    <span className="font-bold text-xs font-mono tabular-nums text-slate-900">
                      {priceSummary.hasVariants
                        ? `${formatCurrency(priceSummary.minPrice, currency, dialect)}+`
                        : formatCurrency(p.price, currency, dialect)}
                    </span>
                    {isOutOfStock ? (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-50 text-rose-700">
                        نفد
                      </span>
                    ) : inCartQty > 0 ? (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-mono text-[10px] font-bold tabular-nums">
                        {inCartQty}×
                      </span>
                    ) : (
                      <span className="h-5 w-5 rounded bg-slate-100 text-slate-700 group-hover:bg-slate-900 group-hover:text-white flex items-center justify-center transition-colors">
                        <Plus className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Fast Cashier List Mode */
          <div className="space-y-1.5 max-h-[76vh] overflow-y-auto no-scrollbar">
            {filteredProducts.map((p) => {
              const inCartQty = cart
                .filter((i) => i.product.id === p.id)
                .reduce((s, i) => s + i.quantity, 0);
              const isOutOfStock = p.stock <= 0;
              const priceSummary = getProductPriceSummary(p);
              return (
                <div
                  key={p.id}
                  onClick={() => !isOutOfStock && handleProductTileActivate(p)}
                  className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                    isOutOfStock
                      ? 'border-rose-200 bg-slate-50 opacity-60 cursor-not-allowed'
                      : inCartQty > 0
                      ? 'border-emerald-600 ring-1 ring-emerald-600/20 bg-white cursor-pointer'
                      : 'border-slate-200 bg-white hover:border-emerald-400 cursor-pointer'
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
                      <h4 className="text-xs font-bold text-slate-900">{p.nameEg}</h4>
                      <p className="text-[10px] font-semibold text-slate-500">
                        {priceSummary.hasVariants
                          ? `${p.variants?.length} أحجام/خيارات`
                          : p.unit}
                        {canSeeStockAndProfits ? ` · المتاح بالمخزن: ${p.stock}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-bold text-sm font-mono tabular-nums text-slate-900">
                      {priceSummary.hasVariants
                        ? `${formatCurrency(priceSummary.minPrice, currency, dialect)}+`
                        : formatCurrency(p.price, currency, dialect)}
                    </span>
                    <span
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                        isOutOfStock
                          ? 'bg-rose-50 text-rose-700'
                          : inCartQty > 0
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      {isOutOfStock
                        ? 'نفد'
                        : inCartQty > 0
                        ? `${inCartQty}× في السلة`
                        : '+ إضافة'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* LEFT SIDE: Obsidian Carbon Cashier Ticket & Payment Terminal (4 cols) */}
      <div
        id="pos-checkout-panel"
        className={`lg:col-span-5 xl:col-span-4 rounded-2xl bg-[#0B0F14] text-white border border-white/10 p-3.5 sm:p-4 shadow-xl flex flex-col justify-between space-y-3 lg:sticky lg:top-[72px] ${
          mobilePosTab === 'catalog' ? 'hidden lg:flex' : 'flex'
        }`}
      >
        {/* Mobile Return to Catalog Button */}
        {mobilePosTab === 'cart' && (
          <button
            type="button"
            onClick={() => setMobilePosTab('catalog')}
            className="lg:hidden flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl bg-[#131A22] hover:bg-[#1B2430] border border-white/10 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <ArrowRight className="h-4 w-4 rotate-180 rtl:rotate-0 text-slate-300" />
            <span>{isEn ? 'Back to Products & Add Items' : 'العودة لقائمة الأصناف (إضافة المزيد)'}</span>
          </button>
        )}
        <div className="space-y-2.5">
          {/* Obsidian Live Digital Slip Header */}
          <div className="pb-2.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-lg bg-[#131A22] border border-white/10 flex items-center justify-center text-emerald-400">
                <Receipt className="h-4 w-4" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-sm font-bold text-white">
                    {isEn ? 'Live Digital Slip' : 'بون الحساب المباشر'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 font-medium">
                  {cashierName} · {currentBranch.name}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {cart.length > 0 && (
                <span className="text-emerald-400 font-mono text-xs font-bold tabular-nums">
                  {cart.reduce((s, i) => s + i.quantity, 0)} قطعة
                </span>
              )}
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearEntireCart}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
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
          </div>

          {/* Banner when editing a previously printed order */}
          {isEditingPrintedOrder && (
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-between text-xs text-amber-200 font-bold">
              <span>تعديل فاتورة مطبوعة ({editingOrderNumber}) بموافقة المدير</span>
              <span className="text-[10px] font-mono text-amber-300">
                تحت المراجعة
              </span>
            </div>
          )}

          {/* 1. Order Type Switcher */}
          {businessType === 'gym_fitness' ? (
            <div className="p-2.5 bg-[#131A22] rounded-xl border border-emerald-500/30 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-bold text-slate-100">
                  كاشير الجيم المباشر (تفعيل اشتراكات العضوية · PT · البروتين بار)
                </span>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-600 text-white whitespace-nowrap shrink-0">
                استقبال النادي
              </span>
            </div>
          ) : businessType === 'beauty_salon' ? (
            <div className="p-2.5 rounded-xl border border-white/10 bg-[#131A22] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scissors
                  className={`h-4 w-4 ${
                    salonGenderMode === 'women_salon' ? 'text-rose-400' : 'text-slate-300'
                  }`}
                />
                <span className="text-xs font-bold">
                  الكرسي / المختص الحالي: {activeSalonStylist}
                </span>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/15 text-white whitespace-nowrap shrink-0">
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
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#131A22] rounded-xl border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setOrderType('takeaway')}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  orderType === 'takeaway'
                    ? 'bg-white text-[#0B0F14] shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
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
                onClick={() => setOrderType('delivery')}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  orderType === 'delivery'
                    ? 'bg-white text-[#0B0F14] shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Bike className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {businessType === 'retail_fashion'
                    ? 'شحن وتوصيل أونلاين'
                    : businessType === 'electrical_hardware'
                    ? 'توريد تشطيبات للموقع'
                    : businessType === 'bookstore_stationary'
                    ? 'توصيل وشحن كتب'
                    : businessType === 'perfumery'
                    ? 'توصيل وشحن عطور وهدايا'
                    : businessType === 'produce_market'
                    ? 'توصيل خضار وفاكهة للمنزل'
                    : businessType === 'patisserie_sweets'
                    ? 'توصيل حلويات وتورت للمنزل'
                    : businessType === 'coffee_mill_only'
                    ? 'توصيل بن وتوابل'
                    : 'توصيل دليفري للمنزل'}
                </span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#131A22] rounded-xl border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setOrderType('takeaway')}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  orderType === 'takeaway'
                    ? 'bg-white text-[#0B0F14] shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                <span>سفري / تيك أواي</span>
              </button>

              <button
                type="button"
                onClick={() => setOrderType('dine_in')}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  orderType === 'dine_in'
                    ? 'bg-white text-[#0B0F14] shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <RealTableIcon className="h-3.5 w-3.5 shrink-0" />
                <span>صالة وطاولات</span>
              </button>

              <button
                type="button"
                onClick={() => setOrderType('delivery')}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  orderType === 'delivery'
                    ? 'bg-white text-[#0B0F14] shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Bike className="h-3.5 w-3.5 shrink-0" />
                <span>دليفري</span>
              </button>
            </div>
          )}

          {/* Obsidian Dine-In Table & Guests Card */}
          {orderType === 'dine_in' && (
            <div className="p-3 rounded-xl bg-[#131A22] border border-white/[0.08] space-y-2.5 text-xs">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                {/* Live Architectural Dining Table Graphic with Dynamic Chairs */}
                <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start bg-white rounded-xl border border-[#E4E4DF] px-3 py-1.5">
                  <DiningTableGraphic
                    tableNumber={selectedTable?.tableNumber || 'T1'}
                    guestCount={guestCount}
                    capacity={selectedTable?.capacity || 4}
                    status={selectedTable?.status === 'occupied' ? 'occupied' : 'available'}
                    size="sm"
                  />
                  <div className="space-y-1 text-right">
                    <label htmlFor="pos-table-select" className="block text-[10px] font-bold text-slate-600">
                      اختيار الطاولة بالصالة:
                    </label>
                    <select
                      id="pos-table-select"
                      value={selectedTableId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setSelectedTableId(nextId);
                        const foundTbl = tables.find((t) => t.id === nextId);
                        if (foundTbl?.activeOrder?.guestCount) {
                          setGuestCount(foundTbl.activeOrder.guestCount);
                        }
                      }}
                      className="bg-[#F9F9F7] border border-[#CECEC6] rounded-lg px-2.5 py-1.5 text-[#0B0F14] text-xs font-bold focus:outline-none focus:border-emerald-600 cursor-pointer"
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
                    <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-emerald-400" />
                      <span>عدد الضيوف:</span>
                    </span>

                    <div className="inline-flex items-center gap-1.5 bg-[#161F29] rounded-lg border border-white/10 p-1">
                      <button
                        type="button"
                        aria-label="تقليل عدد الأفراد"
                        onClick={() => setGuestCount((prev) => Math.max(1, prev - 1))}
                        disabled={guestCount <= 1}
                        className="h-7 w-7 rounded-md bg-white/10 hover:bg-rose-500/20 hover:text-rose-300 disabled:opacity-40 text-white flex items-center justify-center font-bold transition active:scale-90 cursor-pointer"
                        title="تقليل عدد الأفراد"
                      >
                        <Minus className="h-3.5 w-3.5 stroke-[2.5]" />
                      </button>

                      <div className="min-w-[64px] text-center px-1.5">
                        <span className="font-mono text-sm font-bold text-white tabular-nums">
                          {guestCount}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400 mr-1">
                          {guestCount === 1 ? 'فرد' : guestCount === 2 ? 'فردين' : 'أفراد'}
                        </span>
                      </div>

                      <button
                        type="button"
                        aria-label="زيادة عدد الأفراد"
                        onClick={() => setGuestCount((prev) => Math.min(12, prev + 1))}
                        className="h-7 w-7 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center font-bold transition active:scale-90 cursor-pointer"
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
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums transition-all active:scale-95 cursor-pointer ${
                          guestCount === num
                            ? 'bg-white text-[#0B0F14]'
                            : 'bg-[#161F29] border border-white/10 text-slate-300 hover:border-white/25'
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
            <div className="p-2.5 rounded-xl bg-[#131A22] border border-white/[0.08] space-y-2 text-xs">
              {/* Quick Customer Selector & Call Center / Backup Shortcut (Only if allowed by Owner in Permissions) */}
              {canCashierViewCustomerDb && (
                <div className="flex items-center justify-between gap-1.5 pb-2 border-b border-white/[0.08]">
                  <select
                    aria-label="اختيار عميل دليفري محفوظ"
                    value={matchedDeliveryCustomer?.id || ''}
                    onChange={(e) => {
                      const found = deliveryCustomers.find((c) => c.id === e.target.value);
                      if (found) {
                        handleSelectDeliveryCustomer(found);
                      }
                    }}
                    className="hesba-obsidian-input [color-scheme:dark] flex-1 rounded-lg bg-[#161F29] border border-white/15 px-2.5 py-1.5 text-white font-bold text-[11px] focus:outline-none focus:border-emerald-400"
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
                      className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[#1B2430] hover:bg-white hover:text-[#0B0F14] border border-white/15 text-slate-200 font-bold text-[10px] transition-all cursor-pointer whitespace-nowrap"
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
                  aria-label="موبايل العميل"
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
                  className="hesba-obsidian-input w-full rounded-lg bg-[#161F29] border border-white/15 px-2.5 py-1.5 text-white placeholder-slate-400 font-mono tabular-nums text-[11px] focus:outline-none focus:border-emerald-400"
                />
                <input
                  type="text"
                  aria-label="اسم العميل"
                  placeholder="اسم العميل..."
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="hesba-obsidian-input w-full rounded-lg bg-[#161F29] border border-white/15 px-2.5 py-1.5 text-white placeholder-slate-400 text-[11px] focus:outline-none focus:border-emerald-400"
                />
              </div>

              {/* Auto-Suggest Registered Customers Dropdown */}
              {deliveryCustomerSuggestions.length > 0 && (
                <div className="rounded-lg bg-[#161F29] border border-white/15 p-1.5 space-y-1">
                  <div className="text-[10px] text-sky-300 font-bold px-1">
                    عملاء دليفري مسجلين بالقاعدة (اضغط للتعبئة التلقائية):
                  </div>
                  {deliveryCustomerSuggestions.map((cust) => (
                    <button
                      key={cust.id}
                      type="button"
                      onClick={() => handleSelectDeliveryCustomer(cust)}
                      className="w-full text-right p-1.5 rounded-md hover:bg-white/10 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-white text-[11px] truncate">
                          {cust.name}{' '}
                          <span className="font-mono tabular-nums text-sky-300">({cust.phone})</span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {cust.address}
                        </div>
                      </div>
                      <span className="shrink-0 px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[10px] font-bold">
                        اختر
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Matched Customer Status & Repeat Last Order Button */}
              {matchedDeliveryCustomer && (
                <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        عميل مسجل (<span className="tabular-nums">{matchedDeliveryCustomer.ordersCount}</span> طلبات سابقة)
                      </span>
                    </div>
                    {matchedDeliveryCustomer.notes && (
                      <div className="text-[10px] text-slate-300 truncate mt-0.5">
                        ملاحظة: {matchedDeliveryCustomer.notes}
                      </div>
                    )}
                  </div>
                  {matchedDeliveryCustomer.lastOrderItems &&
                    matchedDeliveryCustomer.lastOrderItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setCart(matchedDeliveryCustomer.lastOrderItems || [])}
                        className="shrink-0 px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-[#0B0F14] font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>تكرار آخر أوردر</span>
                      </button>
                    )}
                </div>
              )}

              <input
                type="text"
                aria-label="العنوان التفصيلي"
                placeholder="العنوان التفصيلي (الشارع، العمارة، الدور)..."
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                className="hesba-obsidian-input w-full rounded-lg bg-[#161F29] border border-white/15 px-2.5 py-1.5 text-white placeholder-slate-400 text-[11px] focus:outline-none focus:border-emerald-400"
              />

              {/* Multi-Branch Call Center Target Branch Selector (Only if Call Center permission enabled) */}
              {canCashierAccessCallCenter && branches.length > 0 && (
                <div className="flex items-center justify-between gap-2 bg-[#161F29] px-2.5 py-1.5 rounded-lg border border-emerald-500/30">
                  <label htmlFor="pos-delivery-branch" className="text-[10px] font-bold text-emerald-300 shrink-0">
                    توجيه لفرع التنفيذ:
                  </label>
                  <select
                    id="pos-delivery-branch"
                    value={deliveryTargetBranch}
                    onChange={(e) => setDeliveryTargetBranch(e.target.value)}
                    className="hesba-obsidian-input [color-scheme:dark] flex-1 bg-[#0B0F14] border border-white/15 rounded-md px-2 py-1 text-white font-bold text-[11px] focus:outline-none"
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
                  aria-label="اختيار المندوب"
                  value={selectedDriverId}
                  onChange={(e) => setSelectedDriverId(e.target.value)}
                  className="hesba-obsidian-input [color-scheme:dark] flex-1 bg-[#161F29] border border-white/15 rounded-lg px-2 py-1.5 text-white text-[11px] focus:outline-none"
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
                      className={`px-2 py-1 rounded-md text-[10px] font-mono font-bold tabular-nums cursor-pointer ${
                        deliveryFee === fee
                          ? 'bg-white text-[#0B0F14]'
                          : 'bg-[#161F29] border border-white/15 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      {fee}ج
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 3. Numbered Cart Items List (Obsidian Ticket Ledger) */}
          <div className="max-h-[30vh] overflow-y-auto no-scrollbar divide-y divide-white/[0.07] rounded-xl bg-[#131A22] border border-white/[0.08] p-2">
            {cart.length === 0 ? (
              <div className="py-7 text-center text-slate-400">
                <ShoppingBag className="h-7 w-7 mx-auto text-slate-600 mb-1.5" />
                <p className="text-xs font-bold text-slate-400">الفاتورة فارغة · اضغط على أي صنف للإضافة</p>
              </div>
            ) : (
              cart.map((item, idx) => {
                const lineKey = getCartItemLineKey(item);
                const unitPrice = getCartItemUnitPrice(item);
                const displayTitle = getCartItemDisplayTitle(item);
                const isExpanded = expandedItemProductId === lineKey;
                const isDrink =
                  item.product.category === 'espresso_drinks' ||
                  item.product.category === 'cold_signature';
                const isBeans = item.product.category === 'specialty_beans';
                const isPastry = item.product.category === 'pastries';

                return (
                  <div key={lineKey} className="py-2.5 px-1.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-start gap-2 flex-1 min-w-0">
                        <span className="h-5 w-5 rounded-md bg-[#1B2430] border border-white/10 text-slate-200 font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h5 className="font-bold text-xs text-white truncate">
                            {displayTitle}
                          </h5>
                          <div className="flex flex-wrap items-center gap-1 mt-0.5 text-[10px] text-slate-400">
                            <span className="font-mono font-bold text-slate-300 tabular-nums">
                              {unitPrice} ج
                            </span>
                            {item.selectedModifiers && item.selectedModifiers.length > 0 && (
                              <span className="text-emerald-300 font-bold">
                                · +{item.selectedModifiers.map((m) => m.optionName).join('، ')}
                              </span>
                            )}
                            {item.selectedSize && (
                              <span className="text-amber-300 font-bold">
                                · مقاس: {item.selectedSize}
                              </span>
                            )}
                            {item.selectedColor && (
                              <span className="text-sky-300 font-bold">
                                · لون: {item.selectedColor}
                              </span>
                            )}
                            {item.notes && (
                              <span className="text-emerald-300 font-bold">· {item.notes}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Quantity Stepper (- requires Manager PIN for Cashier) */}
                      <div className="flex items-center gap-1 bg-[#161F29] rounded-lg border border-white/10 p-0.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`تقليل كمية ${displayTitle}`}
                          onClick={() => updateQuantity(lineKey, -1)}
                          title={
                            userRole === 'cashier'
                              ? 'تقليل الكمية يتطلب باسورد المدير'
                              : 'تقليل الكمية'
                          }
                          className="h-6 w-6 flex items-center justify-center rounded-md text-slate-300 hover:bg-rose-500/20 hover:text-rose-300 transition cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-[26px] text-center font-mono font-bold text-white text-xs tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`زيادة كمية ${displayTitle}`}
                          onClick={() => updateQuantity(lineKey, 1)}
                          className="h-6 w-6 flex items-center justify-center rounded-md text-slate-200 hover:bg-emerald-600 hover:text-white transition cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      {/* Price, Customize & Protected Delete */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono font-bold text-xs text-white min-w-[48px] text-left tabular-nums">
                          {(unitPrice * item.quantity).toFixed(0)} ج
                        </span>

                        {businessType !== 'produce_market' && businessType !== 'beauty_salon' && (
                          <button
                            type="button"
                            aria-label="تخصيص الصنف"
                            onClick={() =>
                              setExpandedItemProductId(isExpanded ? null : lineKey)
                            }
                            className={`p-1.5 rounded-md border transition-all cursor-pointer ${
                              isExpanded
                                ? 'bg-white text-[#0B0F14] border-white'
                                : 'bg-[#161F29] text-slate-300 border-white/10 hover:border-white/25 hover:text-white'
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
                          aria-label={`حذف ${displayTitle}`}
                          onClick={() => removeFromCart(lineKey)}
                          title={
                            userRole === 'cashier'
                              ? 'حذف الصنف يتطلب باسورد المدير وتحديد السبب'
                              : 'حذف الصنف'
                          }
                          className="text-slate-500 hover:text-rose-400 p-1 flex items-center transition cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Inline Ultra-Simple Weight & EGP Amount Bar for Produce Seller */}
                    {businessType === 'produce_market' && (
                      <div className="space-y-1.5 pt-1 pr-2 bg-white text-[#0B0F14] p-2 rounded-lg border border-emerald-200">
                        {/* Row 1: Quick Weight Buttons */}
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-[10px] font-bold text-emerald-950 ml-1 flex items-center gap-1">
                            <Scale className="h-3 w-3 text-emerald-700" />
                            <span>تحديد الوزن:</span>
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
                                onClick={() => setExactQuantity(lineKey, wOpt.q)}
                                className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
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
                        {unitPrice > 0 && (
                          <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-emerald-200/60">
                            <span className="text-[10px] font-bold text-amber-950 ml-1 flex items-center gap-1">
                              <Banknote className="h-3 w-3 text-amber-700" />
                              <span>أو بيع بالمبلغ:</span>
                            </span>
                            {[10, 15, 20, 25, 30, 50, 100].map((egpAmt) => {
                              const targetQty = Number((egpAmt / unitPrice).toFixed(3));
                              const currentLineTotal = Math.round(unitPrice * item.quantity);
                              const isCurrentAmt = currentLineTotal === egpAmt;
                              return (
                                <button
                                  key={egpAmt}
                                  type="button"
                                  onClick={() => setExactQuantity(lineKey, targetQty)}
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums transition-all cursor-pointer ${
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
                      <div className="space-y-1.5 pt-1 pr-2 bg-white text-[#0B0F14] p-2 rounded-lg border border-amber-200">
                        {item.product.unit.includes('كيلو') ? (
                          <>
                            {/* Row 1: Quick Oriental/Kahk Weight Buttons */}
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="text-[10px] font-bold text-amber-950 ml-1 flex items-center gap-1">
                                <Scale className="h-3 w-3 text-amber-700" />
                                <span>تحديد الوزن:</span>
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
                                    onClick={() => setExactQuantity(lineKey, wOpt.q)}
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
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
                            {unitPrice > 0 && (
                              <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-amber-200/60">
                                <span className="text-[10px] font-bold text-rose-950 ml-1 flex items-center gap-1">
                                  <Banknote className="h-3 w-3 text-rose-700" />
                                  <span>أو وزن بالمبلغ:</span>
                                </span>
                                {[50, 75, 100, 150, 200, 300].map((egpAmt) => {
                                  const targetQty = Number((egpAmt / unitPrice).toFixed(3));
                                  const currentLineTotal = Math.round(
                                    unitPrice * item.quantity
                                  );
                                  const isCurrentAmt = currentLineTotal === egpAmt;
                                  return (
                                    <button
                                      key={egpAmt}
                                      type="button"
                                      onClick={() => setExactQuantity(lineKey, targetQty)}
                                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums transition-all cursor-pointer ${
                                        isCurrentAmt
                                          ? 'bg-rose-700 text-white shadow-2xs'
                                          : 'bg-white border border-rose-200 text-rose-950 hover:bg-rose-50'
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
                            <span className="text-[10px] font-bold text-rose-950 ml-1">
                              تجهيز سريع:
                            </span>
                            {[
                              'كتابة إهداء بالشيكولاتة',
                              'شامل شموع مجانية',
                              'علبة هدايا بشريط ستان',
                              'حفظ مبرد للطريق',
                            ].map((tag) => {
                              const active = item.notes?.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => appendNoteTag(lineKey, tag)}
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                    active
                                      ? 'bg-rose-700 text-white shadow-2xs'
                                      : 'bg-white border border-amber-200 text-slate-800 hover:border-rose-400'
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
                          className={`flex flex-wrap items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border text-[10px] bg-white text-[#0B0F14] ${
                            isMenService
                              ? 'border-slate-200'
                              : 'border-rose-200'
                          }`}
                        >
                          {/* Compact Specialist Dropdown so each service in the same bill can belong to a different specialist */}
                          <div className="flex items-center gap-1">
                            <span className="font-bold text-slate-700">
                              {isMenService ? 'المنفذ:' : 'المختصة:'}
                            </span>
                            <select
                              aria-label="اختيار المختص"
                              value={
                                staffList.find((s) => item.notes?.includes(s)) ||
                                activeSalonStylist
                              }
                              onChange={(e) => {
                                const chosen = e.target.value;
                                updateItemDetails(lineKey, { notes: chosen });
                              }}
                              className="rounded-md bg-white border border-slate-300 px-2 py-0.5 font-bold text-slate-900 text-[10px] focus:outline-none cursor-pointer"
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
                                    prev.map((ci) => {
                                      if (getCartItemLineKey(ci) !== lineKey) return ci;
                                      const curUnit = getCartItemUnitPrice(ci);
                                      return {
                                        ...ci,
                                        appliedUnitPrice: curUnit + extraEgp,
                                        product: {
                                          ...ci.product,
                                          price: ci.product.price + extraEgp,
                                        },
                                      };
                                    })
                                  );
                                }}
                                title={`إضافة ${extraEgp} ج.م فرق طول أو كثافة شعر على هذه الخدمة`}
                                className={`px-1.5 py-0.5 rounded-md font-mono font-bold tabular-nums transition cursor-pointer ${
                                  isMenService
                                    ? 'bg-white hover:bg-slate-900 hover:text-emerald-400 text-slate-800 border border-slate-300'
                                    : 'bg-white hover:bg-rose-700 hover:text-white text-rose-900 border border-rose-200'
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
                              <span className="text-[10px] text-slate-900 font-bold block mb-1">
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
                                        updateItemDetails(lineKey, { selectedSize: sz })
                                      }
                                      className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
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
                              <span className="text-[10px] text-slate-900 font-bold block mb-1">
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
                                        updateItemDetails(lineKey, { selectedColor: clr })
                                      }
                                      className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                        active
                                          ? 'bg-emerald-600 text-white'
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
                                      onClick={() => appendNoteTag(lineKey, tag)}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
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
                              <span className="text-[10px] text-slate-900 font-bold block mb-1">
                                تحديد سريع للكمية أو الوزن أو العبوة:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {SUPERMARKET_QTY_OPTIONS.map((opt) => {
                                  const active = Math.abs(item.quantity - opt.qty) < 0.01;
                                  return (
                                    <button
                                      key={opt.label}
                                      type="button"
                                      onClick={() => setExactQuantity(lineKey, opt.qty)}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                        active
                                          ? 'bg-amber-500 text-white'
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
                                      onClick={() => appendNoteTag(lineKey, tag)}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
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
                        ) : businessType === 'electrical_hardware' ? (
                          /* CASE 3: ELECTRICAL, HARDWARE & AUTO PARTS (Warranty, Meter/Roll, Contractor Discount) */
                          <>
                            <div>
                              <span className="text-[10px] text-slate-900 font-bold block mb-1">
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
                                      onClick={() => appendNoteTag(lineKey, tag)}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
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
                              <span className="text-[10px] text-slate-900 font-bold block mb-1">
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
                                      onClick={() => appendNoteTag(lineKey, tag)}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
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
                              <span className="text-[10px] text-slate-900 font-bold block mb-1">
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
                                      onClick={() => appendNoteTag(lineKey, tag)}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                        active
                                          ? 'bg-slate-900 text-white'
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
                              <span className="text-[10px] text-slate-900 font-bold block mb-1">
                                1. تحديد سريع للوزن (بالكيلو / العبوة):
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {PRODUCE_WEIGHT_OPTIONS.map((opt) => {
                                  const active = Math.abs(item.quantity - opt.qty) < 0.01;
                                  return (
                                    <button
                                      key={opt.label}
                                      type="button"
                                      onClick={() => setExactQuantity(lineKey, opt.qty)}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                        active
                                          ? 'bg-emerald-600 text-white'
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
                              <span className="text-[10px] text-slate-700 font-bold block mb-1">
                                2. درجة الفرز والتجهيز والتعبئة:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  'فرز أول فاخر',
                                  'جامدة للسلطة',
                                  'مستوية للطبخ والصلصة',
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
                                      onClick={() => appendNoteTag(lineKey, tag)}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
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
                              <span className="text-[10px] text-slate-900 font-bold block mb-1">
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
                                      onClick={() => appendNoteTag(lineKey, specialist)}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                        active
                                          ? 'bg-rose-700 text-white'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-rose-400'
                                      }`}
                                    >
                                      {specialist}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <span className="text-[10px] text-slate-700 font-bold block mb-1">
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
                                      onClick={() => appendNoteTag(lineKey, tag)}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                        active
                                          ? 'bg-rose-700 text-white'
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
                              <span className="text-[10px] text-slate-900 font-bold block mb-1">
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
                                      onClick={() => appendNoteTag(lineKey, tag)}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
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
                              <span className="text-[10px] text-slate-900 font-bold block mb-1">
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
                                      onClick={() => setExactQuantity(lineKey, opt.qty)}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                        active
                                          ? 'bg-amber-600 text-white'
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
                              <span className="text-[10px] text-slate-700 font-bold block mb-1">
                                2. خيارات الخَبز، التسخين، والتغليف من الفرن:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  'طازج ساخن من الفرن',
                                  'تسخين وتغليف حراري',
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
                                      onClick={() => appendNoteTag(lineKey, tag)}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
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
                              <span className="text-[10px] text-slate-900 font-bold block mb-1">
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
                                      onClick={() => setExactQuantity(lineKey, opt.qty)}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                        active
                                          ? 'bg-rose-700 text-white'
                                          : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-rose-400'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <span className="text-[10px] text-slate-700 font-bold block mb-1">
                                2. تخصيص التغليف، كتابة التورتة، والملاحظات:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {[
                                  'كتابة تهنئة بالشيكولاتة على التورتة',
                                  'علبة هدايا قطيفة بشريط ستان',
                                  'تم خصم وزن العلبة الفارغة (صافي)',
                                  'شربات خفيف / سمن بلدي',
                                  'إكسترا فستق ومكسرات',
                                  'حفظ مبرد للسفر والطريق',
                                  'شامل شموع وألعاب نارية',
                                ].map((tag) => {
                                  const active = item.notes?.includes(tag);
                                  return (
                                    <button
                                      key={tag}
                                      type="button"
                                      onClick={() => appendNoteTag(lineKey, tag)}
                                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                        active
                                          ? 'bg-rose-700 text-white'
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
                                            updateItemDetails(lineKey, { notes: updated });
                                          }}
                                          className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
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
                                          'سبايسي',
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
                                          onClick={() => appendNoteTag(lineKey, extra)}
                                          className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                            active
                                              ? 'bg-emerald-600 text-white'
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
                                    <span className="text-[10px] text-slate-900 font-bold block mb-1">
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
                                            onClick={() => setExactQuantity(lineKey, opt.qty)}
                                            className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                              active
                                                ? 'bg-amber-600 text-white'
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
                                            onClick={() => appendNoteTag(lineKey, mod)}
                                            className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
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
                                      'سبايسي',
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
                                          onClick={() => appendNoteTag(lineKey, mod)}
                                          className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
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
                                        onClick={() => appendNoteTag(lineKey, opt)}
                                        className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-all cursor-pointer ${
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
                            aria-label="ملاحظة خاصة على الصنف"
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
                              updateItemDetails(lineKey, { notes: e.target.value })
                            }
                            className="flex-1 rounded-md bg-slate-50 border border-slate-200 px-2.5 py-1 text-[11px] text-slate-900 focus:outline-none focus:border-emerald-600"
                          />
                          <button
                            type="button"
                            onClick={() => setExpandedItemProductId(null)}
                            className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer"
                          >
                            تم
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* 4. Compact Obsidian Action Buttons (Customer / Discount Protected by Manager PIN / Split Bill / Hold) */}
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
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg font-bold border transition-colors cursor-pointer ${
                showCustomerPanel || customerName || customerPhone
                  ? 'bg-white border-white text-[#0B0F14]'
                  : 'bg-[#131A22] hover:bg-[#1B2430] border-white/10 text-slate-200'
              }`}
            >
              <User
                className={`h-3.5 w-3.5 shrink-0 ${
                  showCustomerPanel || customerName || customerPhone
                    ? 'text-[#0B0F14]'
                    : 'text-slate-400'
                }`}
              />
              <span className="truncate">{customerName || 'العميل'}</span>
            </button>

            <button
              type="button"
              onClick={handleOpenDiscountPanel}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg font-bold border transition-colors cursor-pointer ${
                showDiscountPanel || discountPercent > 0
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'bg-[#131A22] hover:bg-[#1B2430] border-white/10 text-slate-200'
              }`}
            >
              {userRole === 'cashier' && !isDiscountUnlockedByManager ? (
                <Lock className="h-3 w-3 text-amber-400 shrink-0" />
              ) : (
                <Tag
                  className={`h-3.5 w-3.5 shrink-0 ${
                    showDiscountPanel || discountPercent > 0
                      ? 'text-white'
                      : 'text-emerald-400'
                  }`}
                />
              )}
              <span>
                {discountPercent > 0 ? `خصم ${discountPercent}%` : 'خصم'}
              </span>
            </button>

            {businessType !== 'beauty_salon' && (
              <button
                type="button"
                onClick={() => setIsSplitBillModalOpen(true)}
                disabled={cart.length === 0}
                className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg font-bold bg-[#131A22] hover:bg-[#1B2430] border border-white/10 text-slate-200 disabled:opacity-40 transition-colors cursor-pointer"
                title="تقسيم الفاتورة"
              >
                <Split className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>تقسيم</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleHoldCurrentOrder}
              disabled={cart.length === 0}
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg font-bold bg-[#131A22] hover:bg-[#1B2430] border border-white/10 text-slate-200 disabled:opacity-40 transition-colors cursor-pointer"
              title="تعليق الفاتورة"
            >
              <PauseCircle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span>تعليق</span>
            </button>
          </div>

          {/* Collapsible Customer & Instant Loyalty Wallet Panel */}
          {(showCustomerPanel || paymentMethod === 'credit' || matchedLoyaltyCustomer) && (
            <div className="p-2.5 rounded-xl bg-[#131A22] border border-white/[0.08] space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  aria-label="اسم العميل"
                  placeholder="اسم العميل..."
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="hesba-obsidian-input rounded-lg bg-[#161F29] border border-white/15 px-2.5 py-1.5 text-white placeholder-slate-400 font-semibold text-xs focus:outline-none focus:border-emerald-400"
                />
                <input
                  type="tel"
                  aria-label="موبايل العميل"
                  placeholder="موبايل العميل (كشف النقاط)..."
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="hesba-obsidian-input rounded-lg bg-[#161F29] border border-white/15 px-2.5 py-1.5 text-white placeholder-slate-400 font-mono font-bold tabular-nums text-xs focus:outline-none focus:border-emerald-400"
                />
              </div>

              {/* Quick VIP Loyalty Customer Chips (Only if allowed to view Customer DB) */}
              {!matchedLoyaltyCustomer && canCashierViewCustomerDb && (
                <div className="flex flex-wrap items-center justify-between gap-1 pt-0.5">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-bold text-slate-400 whitespace-nowrap">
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
                        className="px-2 py-0.5 rounded-md bg-[#1B2430] hover:bg-amber-500/20 border border-white/10 text-[10px] font-bold text-slate-200 whitespace-nowrap cursor-pointer tabular-nums"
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
                    className="text-[10px] font-bold text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    كل العملاء ←
                  </button>
                </div>
              )}

              {/* Live Loyalty & Cashback Wallet Banner when Customer Matched */}
              {matchedLoyaltyCustomer && (
                <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Award className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="font-bold text-white text-[11px]">
                        {matchedLoyaltyCustomer.name}
                      </span>
                      <span className="text-amber-300 font-bold text-[10px] whitespace-nowrap shrink-0">
                        · {matchedLoyaltyCustomer.tier === 'platinum'
                          ? 'VIP'
                          : matchedLoyaltyCustomer.tier === 'gold'
                          ? 'ذهبي'
                          : 'فضي'}
                      </span>
                    </div>
                    <div className="text-[10px] font-semibold text-emerald-200 mt-0.5">
                      رصيد النقاط:{' '}
                      <strong className="font-mono tabular-nums text-white">{matchedLoyaltyCustomer.points} نقطة</strong> (={' '}
                      <strong className="font-mono tabular-nums text-white">
                        {formatCurrency(availableCustomerCashbackEgp, currency, dialect)}
                      </strong>{' '}
                      كاش باك) · سيكتسب{' '}
                      <strong className="font-mono tabular-nums text-emerald-300">+{earnedPointsThisOrder} نقطة</strong>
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
                      className={`px-2.5 py-1.5 rounded-lg font-bold text-[10px] flex items-center gap-1 transition cursor-pointer ${
                        redeemedCashbackEgp > 0
                          ? 'bg-rose-600 text-white'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white'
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
            <div className="p-2.5 rounded-xl bg-[#131A22] border border-emerald-500/30 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <label htmlFor="pos-discount-pct-input" className="text-[11px] text-emerald-300 font-bold">نسبة الخصم المعتمدة %:</label>
                <div className="flex items-center gap-1 bg-[#161F29] rounded-lg border border-white/15 p-1">
                  <button
                    type="button"
                    aria-label="تقليل الخصم"
                    onClick={() => setDiscountPercent((d) => Math.max(0, d - 1))}
                    className="h-6 w-6 rounded-md bg-white/10 text-white font-bold flex items-center justify-center cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    id="pos-discount-pct-input"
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
                    className="hesba-obsidian-input w-12 text-center bg-transparent font-mono font-bold tabular-nums text-emerald-300 text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="زيادة الخصم"
                    onClick={() =>
                      setDiscountPercent((d) => Math.min(maxDiscountAllowed, d + 1))
                    }
                    className="h-6 w-6 rounded-md bg-emerald-600 text-white font-bold flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                </div>
                {[0, 10, 15, 20].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setDiscountPercent(Math.min(pct, maxDiscountAllowed))}
                    className={`px-2 py-1 rounded-md font-mono font-bold tabular-nums text-[10px] cursor-pointer ${
                      discountPercent === pct
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#161F29] text-slate-200 border border-white/10'
                    }`}
                  >
                    {pct === 0 ? 'إلغاء' : `${pct}%`}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  aria-label="كود الخصم"
                  placeholder="أو كود خصم (ROYAL10)..."
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  className="hesba-obsidian-input flex-1 rounded-lg bg-[#161F29] border border-white/15 px-2.5 py-1.5 text-white placeholder-slate-400 text-xs uppercase focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0F14] font-bold text-xs cursor-pointer"
                >
                  تطبيق
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 5. Obsidian Totals, Payment Highway & Checkout Panel */}
        <div className="space-y-2.5 pt-2.5 border-t border-white/[0.08]">
          {/* Financial Breakdown Summary */}
          <div className="bg-[#131A22] rounded-xl p-3 border border-white/[0.08] space-y-1.5 text-xs">
            {activeComboBadge && (
              <div className="flex items-center justify-between gap-2 bg-amber-500/15 border border-amber-400/30 text-amber-200 rounded-lg px-2 py-1 text-[10px] font-bold">
                <span>{activeComboBadge}</span>
                <button
                  type="button"
                  onClick={() => setActiveComboBadge('')}
                  className="text-amber-300 hover:text-white cursor-pointer"
                  aria-label="إزالة الشارة"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
            <div className="flex justify-between text-slate-400 text-[11px] font-semibold">
              <span>{isEn ? `Subtotal (${cart.reduce((s, i) => s + i.quantity, 0)}):` : `المجموع الفرعي (${cart.reduce((s, i) => s + i.quantity, 0)} قطعة):`}</span>
              <span className="font-mono font-bold text-slate-200 tabular-nums">{formatCurrency(subtotal, currency, dialect)}</span>
            </div>

            {safeDiscountPercent > 0 && (
              <div className="flex justify-between text-emerald-400 text-[11px] font-bold">
                <span>{isEn ? `Discount (${safeDiscountPercent}%):` : `الخصم (${safeDiscountPercent}%):`}</span>
                <span className="font-mono tabular-nums">-{formatCurrency(percentageDiscountAmount, currency, dialect)}</span>
              </div>
            )}

            {effectiveCashbackDiscount > 0 && (
              <div className="flex justify-between text-emerald-300 text-[11px] font-bold bg-emerald-500/15 px-2 py-0.5 rounded-md border border-emerald-500/30">
                <span>{isEn ? 'Loyalty Cashback:' : 'خصم نقاط الولاء:'}</span>
                <span className="font-mono tabular-nums">-{formatCurrency(effectiveCashbackDiscount, currency, dialect)}</span>
              </div>
            )}

            <div className="flex justify-between text-slate-400 text-[11px] font-semibold">
              <span>{isEn ? `VAT (${taxRatePercent}%):` : `الضريبة (${taxRatePercent}%):`}</span>
              <span className="font-mono font-bold text-slate-200 tabular-nums">+{formatCurrency(taxAmount, currency, dialect)}</span>
            </div>

            {orderType === 'delivery' && (
              <div className="flex justify-between text-sky-300 text-[11px] font-bold">
                <span>{isEn ? 'Delivery Fee:' : 'التوصيل:'}</span>
                <span className="font-mono tabular-nums">+{formatCurrency(deliveryFee, currency, dialect)}</span>
              </div>
            )}

            {/* Obsidian Net Total Focal Dock */}
            <div className="flex justify-between items-center p-3 rounded-xl bg-[#161F29] border border-white/15 mt-1">
              <div>
                <span className="text-[11px] font-bold text-slate-300 block">
                  {isEn ? 'Final Total Due:' : 'الإجمالي النهائي المطلوب:'}
                </span>
                <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1 mt-0.5">
                  <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                  <span>{isEn ? 'VAT & Discounts Applied' : 'شامل الضريبة والخصومات'}</span>
                </span>
              </div>
              <div className="text-right">
                <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-white tracking-tight">
                  {formatCurrency(total, currency, dialect)}
                </span>
              </div>
            </div>
          </div>

          {/* Cash Tendered & Change Calculator */}
          {cart.length > 0 && (
            <div className={`p-2.5 rounded-xl border transition-colors ${
              isCashUnderpaid ? 'bg-rose-950/40 border-rose-500/50' : 'bg-[#131A22] border-white/[0.08]'
            }`}>
              <div className="flex items-center justify-between gap-1 flex-wrap">
                <span className="text-[11px] text-slate-200 font-bold flex items-center gap-1 shrink-0">
                  <Banknote className="h-3.5 w-3.5 text-emerald-400" />
                  <span>المستلم نقداً:</span>
                </span>
                <div className="flex items-center gap-1 flex-wrap justify-end">
                  <button
                    type="button"
                    onClick={() => setCashTendered(total.toFixed(2))}
                    className={`px-2 py-1 rounded-md font-bold text-[10px] transition-colors cursor-pointer ${
                      !hasCashInput || Math.abs(parsedCashTendered - total) < 0.01
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#1B2430] border border-white/10 text-slate-200 hover:bg-emerald-600/20'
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
                        className={`px-2 py-1 rounded-md font-mono font-bold text-[10px] transition-colors cursor-pointer ${
                          cashTendered === String(bill)
                            ? 'bg-white text-[#0B0F14]'
                            : 'bg-[#1B2430] border border-white/10 text-slate-200 hover:bg-[#232F3E]'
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
                    className={`hesba-obsidian-input w-20 rounded-md bg-[#0B0F14] border px-2 py-1 text-center font-mono font-bold text-xs focus:outline-none ${
                      isCashUnderpaid
                        ? 'border-rose-400 text-rose-300'
                        : 'border-white/20 text-white focus:border-emerald-400'
                    }`}
                  />
                </div>
              </div>

              {/* Hard error when cash tendered is less than total */}
              {isCashUnderpaid && (
                <div className="mt-1.5 p-2 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-200 flex items-start gap-1.5 text-[11px] font-bold">
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <span>المبلغ المدفوع أقل من الإجمالي! متبقي: </span>
                    <span className="font-mono font-bold underline text-white tabular-nums">{cashShortfall.toFixed(2)} ج.م</span>
                  </div>
                </div>
              )}

              {/* Change to return to customer */}
              {!isCashUnderpaid && hasCashInput && cashChange > 0 && (
                <div className="mt-1.5 flex items-center justify-between p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 font-bold text-xs">
                  <span className="flex items-center gap-1.5">
                    <Coins className="h-4 w-4 text-emerald-400" />
                    <span>الباقي للعميل من الدرج:</span>
                  </span>
                  <span className="font-mono text-sm bg-[#0B0F14] px-2 py-0.5 rounded border border-emerald-500/30 text-emerald-300 tabular-nums">
                    {formatCurrency(cashChange, currency, dialect)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* High-Contrast Payment Highway */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {/* Banking Emerald Fast Cash Button (F2) */}
            <button
              type="button"
              onClick={handleFastCash}
              disabled={cart.length === 0 || total <= 0 || isCashUnderpaid}
              title="كاش فوري وحفظ وإصدار الفاتورة (F2)"
              className={`h-14 rounded-xl flex items-center justify-between px-3.5 transition-all cursor-pointer ${
                cart.length === 0 || total <= 0 || isCashUnderpaid
                  ? 'bg-[#131A22] border border-white/[0.07] text-slate-600 cursor-not-allowed'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_6px_20px_-4px_rgba(16,185,129,0.45)]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                  cart.length === 0 || total <= 0 || isCashUnderpaid ? 'bg-white/[0.04] text-slate-600' : 'bg-white/15 text-white'
                }`}>
                  <Banknote className="h-4 w-4" />
                </span>
                <div className="text-right leading-tight">
                  <div className="font-bold text-xs sm:text-sm">كاش فوري (F2)</div>
                  <div className="text-[10px] opacity-90 font-medium">
                    {hasCashInput && cashChange > 0 ? `إرجاع باقي ${cashChange.toFixed(0)}ج` : 'تحصيل وطباعة البون'}
                  </div>
                </div>
              </div>
              <div className={`font-mono font-bold text-xs sm:text-sm tabular-nums px-2 py-1 rounded-lg ${
                cart.length === 0 || total <= 0 || isCashUnderpaid ? 'bg-white/[0.03] text-slate-600' : 'bg-black/20 text-white'
              }`}>
                {formatCurrency(total, currency, dialect)}
              </div>
            </button>

            {/* Crisp White Card / Visa Hardware Key (F4) */}
            <button
              type="button"
              onClick={handleFastCard}
              disabled={cart.length === 0 || total <= 0}
              title="دفع إلكتروني بالفيزا / البطاقة البنكية (F4)"
              className={`h-14 rounded-xl flex items-center justify-between px-3.5 transition-all cursor-pointer ${
                cart.length === 0 || total <= 0
                  ? 'bg-[#131A22] border border-white/[0.07] text-slate-600 cursor-not-allowed'
                  : 'bg-white hover:bg-slate-100 text-[#0B0F14]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                  cart.length === 0 || total <= 0 ? 'bg-white/[0.04] text-slate-600' : 'bg-[#0B0F14]/10 text-[#0B0F14]'
                }`}>
                  <CreditCard className="h-4 w-4" />
                </span>
                <div className="text-right leading-tight">
                  <div className="font-bold text-xs sm:text-sm">بطاقة / فيزا (F4)</div>
                  <div className="text-[10px] opacity-80 font-medium">سحب بنكي فوري</div>
                </div>
              </div>
              <div className={`font-mono font-bold text-xs sm:text-sm tabular-nums px-2 py-1 rounded-lg ${
                cart.length === 0 || total <= 0 ? 'bg-white/[0.03] text-slate-600' : 'bg-[#0B0F14]/10 text-[#0B0F14]'
              }`}>
                {formatCurrency(total, currency, dialect)}
              </div>
            </button>
          </div>

          {/* Secondary Payment Options Strip */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <span className="text-[10px] font-bold text-slate-500 shrink-0">طرق أخرى:</span>
              <button
                type="button"
                onClick={() => setPaymentMethod('instapay')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer shrink-0 flex items-center gap-1 border ${
                  paymentMethod === 'instapay'
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : 'bg-[#131A22] text-slate-300 border-white/10 hover:bg-[#1B2430] hover:text-white'
                }`}
              >
                <Smartphone className="h-3 w-3" />
                <span>انستاباي</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('split')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer shrink-0 flex items-center gap-1 border ${
                  paymentMethod === 'split'
                    ? 'bg-white text-[#0B0F14] border-white'
                    : 'bg-[#131A22] text-slate-300 border-white/10 hover:bg-[#1B2430] hover:text-white'
                }`}
              >
                <Split className="h-3 w-3" />
                <span>مختلط (كاش + فيزا)</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('credit')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer shrink-0 flex items-center gap-1 border ${
                  paymentMethod === 'credit'
                    ? 'bg-rose-600 text-white border-rose-500'
                    : 'bg-[#131A22] text-slate-300 border-white/10 hover:bg-[#1B2430] hover:text-white'
                }`}
              >
                <FileWarning className="h-3 w-3" />
                <span>آجل / ذمم</span>
              </button>

              <button
                type="button"
                onClick={() => setShowMorePaymentMethods((prev) => !prev)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer shrink-0 flex items-center gap-1 border ${
                  showMorePaymentMethods
                    ? 'bg-white text-[#0B0F14] border-white'
                    : 'bg-[#131A22] text-slate-300 border-white/10 hover:bg-[#1B2430] hover:text-white'
                }`}
              >
                <span>طرق إضافية (المحافظ الإلكترونية)</span>
                <span className="font-mono text-[10px]">{showMorePaymentMethods ? '−' : '+'}</span>
              </button>
            </div>

            {/* Expandable Regional Wallets / GCC Methods */}
            {showMorePaymentMethods && (
              <div className="p-2.5 rounded-xl bg-[#131A22] border border-white/[0.08] space-y-2 mt-1">
                <div className="text-[10px] font-bold text-slate-300 flex items-center justify-between">
                  <span>الخليج العربي والمملكة:</span>
                  <span className="text-[9px] text-slate-500 font-medium">معتمدة ومطابقة</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {[
                    { id: 'mada', label: 'بطاقة مدى' },
                    { id: 'stc_pay', label: 'STC Pay' },
                    { id: 'apple_pay', label: 'Apple Pay' },
                    { id: 'tabby', label: 'تابي تقسيط' },
                    { id: 'tamara', label: 'تمارا تقسيط' },
                  ].map((pm) => {
                    const active = paymentMethod === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id as any)}
                        className={`flex items-center justify-center gap-1 py-2 px-2 rounded-lg text-[11px] font-bold border transition cursor-pointer text-center leading-snug ${
                          active
                            ? 'bg-white text-[#0B0F14] border-white'
                            : 'bg-[#161F29] border-white/10 text-slate-200 hover:border-white/25'
                        }`}
                      >
                        <span>{pm.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="text-[10px] font-bold text-slate-300 pt-1.5 border-t border-white/[0.08] flex items-center justify-between">
                  <span>جمهورية مصر العربية:</span>
                  <span className="text-[9px] text-slate-500 font-medium">محافظ ودفع إلكتروني</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {[
                    { id: 'vodafone_cash', label: 'فودافون كاش' },
                    { id: 'fawry', label: 'فوري' },
                    { id: 'aman', label: 'أمان' },
                    { id: 'instapay', label: 'انستاباي' },
                  ].map((pm) => {
                    const active = paymentMethod === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id as any)}
                        className={`flex items-center justify-center gap-1 py-2 px-2 rounded-lg text-[11px] font-bold border transition cursor-pointer text-center leading-snug ${
                          active
                            ? 'bg-white text-[#0B0F14] border-white'
                            : 'bg-[#161F29] border-white/10 text-slate-200 hover:border-white/25'
                        }`}
                      >
                        <span>{pm.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Details for SPLIT PAYMENT (CASH + CARD) */}
          {paymentMethod === 'split' && cart.length > 0 && (
            <div className="p-2.5 rounded-xl bg-[#131A22] border border-white/10 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="pos-split-cash-input" className="text-[11px] text-slate-200 font-bold">
                  الجزء المدفوع كاش (ج.م):
                </label>
                <input
                  id="pos-split-cash-input"
                  type="number"
                  min="1"
                  max={total - 1}
                  step="any"
                  placeholder="اكتب مبلغ الكاش..."
                  value={splitCashInput}
                  onChange={(e) => setSplitCashInput(e.target.value)}
                  className="hesba-obsidian-input w-28 rounded-lg bg-[#0B0F14] border border-white/20 px-2.5 py-1 text-center font-mono font-bold tabular-nums text-white text-xs focus:outline-none focus:border-emerald-400"
                />
              </div>
              {isSplitValid ? (
                <div className="flex items-center justify-between pt-1.5 border-t border-white/10 text-slate-200 font-bold">
                  <span>المتبقي يُسحب بالفيزا تلقائياً:</span>
                  <span className="font-mono font-bold text-sm text-emerald-400 tabular-nums">
                    {formatCurrency(calculatedSplitCard, currency, dialect)}
                  </span>
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 font-medium">
                  أدخل مبلغ الكاش (أقل من {total.toFixed(0)} ج.م) وسيتم حساب باقي المبلغ على الفيزا تلقائياً.
                </p>
              )}

              <button
                type="button"
                onClick={handleCheckout}
                disabled={!isSplitValid}
                className="w-full py-2.5 rounded-lg bg-white hover:bg-slate-100 text-[#0B0F14] font-bold text-xs transition disabled:opacity-40 cursor-pointer"
              >
                تأكيد الدفع المختلط (كاش + فيزا)
              </button>
            </div>
          )}

          {/* Details for CREDIT / ON-ACCOUNT SALE (آجل / ذمم) */}
          {paymentMethod === 'credit' && cart.length > 0 && (
            <div className="p-2.5 rounded-xl bg-rose-950/35 border border-rose-500/35 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="pos-credit-paid-input" className="text-[11px] text-rose-200 font-bold">
                  المدفوع نقداً الآن (إن وجد):
                </label>
                <input
                  id="pos-credit-paid-input"
                  type="number"
                  min="0"
                  max={total - 1}
                  step="any"
                  value={creditPaidNowInput}
                  onChange={(e) => setCreditPaidNowInput(e.target.value)}
                  className="hesba-obsidian-input w-28 rounded-lg bg-[#0B0F14] border border-rose-400/40 px-2.5 py-1 text-center font-mono font-bold tabular-nums text-white text-xs focus:outline-none focus:border-rose-400"
                />
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-rose-500/25 text-rose-200 font-bold">
                <span>المتبقي مديونية على العميل:</span>
                <span className="font-mono text-sm text-white tabular-nums">{formatCurrency(creditRemainingDebt, currency, dialect)}</span>
              </div>
              {!isCreditCustomerValid && (
                <div className="text-[11px] text-amber-200 font-bold flex items-center gap-1">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span>يجب إدخال اسم العميل ورقم هاتفه بالأعلى لتسجيل المديونية</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleCheckout}
                disabled={!isCreditCustomerValid}
                className="w-full py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
              >
                {userRole === 'cashier' && <Lock className="h-3.5 w-3.5" />}
                <span>اعتماد البيع الآجل والمديونية {userRole === 'cashier' ? '(يتطلب باسورد المدير)' : ''}</span>
              </button>
            </div>
          )}

          {/* Details for INSTAPAY / WALLETS / REGIONAL */}
          {paymentMethod !== 'cash' && paymentMethod !== 'card' && paymentMethod !== 'split' && paymentMethod !== 'credit' && cart.length > 0 && (
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-emerald-200 font-bold text-xs">طريقة الدفع المختارة:</span>
                <span className="font-mono text-emerald-300 font-bold text-[11px] whitespace-nowrap shrink-0">
                  {paymentMethod.toUpperCase()}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCheckout}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition cursor-pointer"
              >
                تأكيد الدفع بـ ({paymentMethod}) وطباعة الفاتورة
              </button>
            </div>
          )}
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
            className="w-full rounded-xl bg-slate-900 text-white p-3.5 shadow-xl border border-slate-800 flex items-center justify-between cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <span className="h-7 w-7 rounded-lg bg-white/15 text-white font-mono font-bold tabular-nums text-xs flex items-center justify-center">
                {cart.length}
              </span>
              <div className="text-right">
                <div className="text-xs font-bold leading-none text-white">مراجعة الفاتورة والدفع</div>
                <div className="text-[10px] font-medium text-slate-300 mt-0.5">
                  اضغط للانتقال إلى الفاتورة وإتمام البون
                </div>
              </div>
            </div>
            <div className="font-mono font-bold tabular-nums text-sm bg-emerald-600 text-white px-3 py-1 rounded-lg">
              {formatCurrency(total, currency, dialect)}
            </div>
          </button>
        </div>
      )}

      {/* Modal: Held / Parked Orders */}
      {showHeldOrdersModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setShowHeldOrdersModal(false)}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="الفواتير المعلقة مؤقتاً"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl text-xs space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <PauseCircle className="h-4 w-4 text-amber-600" />
                <h3 className="font-bold text-slate-900 text-sm tabular-nums">
                  الفواتير المعلقة مؤقتاً ({heldOrders.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHeldOrdersModal(false)}
                aria-label="إغلاق"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 cursor-pointer"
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
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-slate-900 text-xs">{h.label}</div>
                      <div className="text-[10px] font-medium text-slate-500 tabular-nums">
                        {h.time} · {h.items.length} أصناف · {formatCurrency(h.total, currency, dialect)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreHeldOrder(h)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs cursor-pointer"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
          onClick={() => {
            setIsPayoutModalOpen(false);
            setEditingExpenseId(null);
            setPayoutSuccessMsg('');
          }}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="مصروفات الدرج اليومية وتصحيح المبالغ المسجلة"
            className="w-full max-w-xl max-h-[92vh] flex flex-col rounded-xl border border-slate-200 bg-white shadow-2xl text-xs overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 bg-slate-50 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Wallet className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    مصروفات الدرج اليومية وتصحيح المبالغ المسجلة
                  </h3>
                  <p className="text-[11px] font-medium text-slate-500">
                    سجّل مصروفات اليوم من الدرج، أو صحّح أي مبلغ أُدخل بالخطأ حتى بعد تسميعه في الإدارة
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => {
                  setIsPayoutModalOpen(false);
                  setEditingExpenseId(null);
                  setPayoutSuccessMsg('');
                }}
                className="p-2 rounded-lg bg-white hover:bg-slate-200 text-slate-600 hover:text-slate-900 border border-slate-200 transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 overflow-y-auto flex-1">
              {payoutSuccessMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{payoutSuccessMsg}</span>
                  </div>
                  <button
                    type="button"
                    aria-label="إغلاق التنبيه"
                    onClick={() => setPayoutSuccessMsg('')}
                    className="text-emerald-700 hover:text-emerald-950 p-1 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* 1. Form to Add New Drawer Expense */}
              <form
                onSubmit={handlePayoutSubmit}
                className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <Plus className="h-4 w-4 text-emerald-600" />
                    <span>تسجيل مصروف جديد خارج من الدرج الآن:</span>
                  </h4>
                  <span className="text-[10px] font-medium text-slate-500">
                    يُخصم آلياً من نقدية الدرج ويسمّع في الإدارة
                  </span>
                </div>

                <div>
                  <label htmlFor="pos-payout-title" className="block text-slate-800 font-bold mb-1">
                    بيان المصروف (صرفت في إيه؟):
                  </label>
                  <input
                    id="pos-payout-title"
                    type="text"
                    required
                    placeholder="مثال: شراء ثلج للبار / لبن طازج / أكياس سفري / صيانة"
                    value={payoutTitle}
                    onChange={(e) => setPayoutTitle(e.target.value)}
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-bold focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="pos-payout-amount" className="block text-slate-800 font-bold mb-1">
                      المبلغ المسحوب (ج.م):
                    </label>
                    <input
                      id="pos-payout-amount"
                      type="number"
                      min="1"
                      step="any"
                      required
                      placeholder="150"
                      value={payoutAmount}
                      onChange={(e) => setPayoutAmount(e.target.value)}
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-mono font-bold tabular-nums text-sm focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="pos-payout-paid-to" className="block text-slate-800 font-bold mb-1">
                      المستلم / المورد (اختياري):
                    </label>
                    <input
                      id="pos-payout-paid-to"
                      type="text"
                      placeholder="اسم المستلم أو المورد"
                      value={payoutPaidTo}
                      onChange={(e) => setPayoutPaidTo(e.target.value)}
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-bold focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                {!canPayoutDirectly && (
                  <div>
                    <label htmlFor="pos-payout-pin" className="block text-slate-900 font-bold mb-1">
                      باسورد مدير الفرع أو المالك لاعتماد السحب من الدرج (PIN):
                    </label>
                    <input
                      id="pos-payout-pin"
                      type="password"
                      maxLength={6}
                      required
                      placeholder="••••"
                      value={payoutPin}
                      onChange={(e) => setPayoutPin(e.target.value.replace(/\D/g, ''))}
                      className="w-full rounded-lg bg-white border border-amber-300 px-3 py-2 text-center font-mono text-base tracking-widest text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                )}

                {payoutError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-400 text-rose-700 font-bold">
                    {payoutError}
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition cursor-pointer"
                  >
                    + تأكيد الصرف وخصمه من الدرج
                  </button>
                </div>
              </form>

              {/* 2. Live Ledger of Today's Recorded Drawer Expenses with Edit/Correction & Reversal */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs sm:text-sm flex items-center gap-1.5 tabular-nums">
                      <span>سجل مصروفات الدرج المسجلة اليوم ({shiftDrawerExpenses.length})</span>
                    </h4>
                    <p className="text-[10px] font-medium text-slate-500 mt-0.5">
                      لو غلطت في رقم بعد ما سمع في الإدارة، اضغط «تصحيح المبلغ» أو «إلغاء واسترداد للدرج» وهيعدّل الدرج والإدارة معاً فوراً
                    </p>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-bold font-mono tabular-nums text-xs">
                    الإجمالي: {formatCurrency(shiftDrawerExpenses.reduce((s, e) => s + e.amount, 0), currency, dialect)}
                  </div>
                </div>

                {shiftDrawerExpenses.length === 0 ? (
                  <div className="py-6 text-center text-slate-500 font-bold text-xs bg-slate-50 rounded-lg border border-dashed border-slate-200">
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
                          className={`rounded-xl border p-3 transition-all ${
                            isBeingEdited
                              ? 'border-amber-400 bg-amber-50/50'
                              : 'border-slate-200 bg-slate-50/70 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5 flex-wrap">
                                <span>{exp.title}</span>
                                {exp.isEdited && exp.originalAmount !== undefined && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold tabular-nums">
                                    تم تصحيحه (كان {exp.originalAmount} ج.م)
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-medium text-slate-500">
                                {exp.paidTo ? `المستلم: ${exp.paidTo} · ` : ''}
                                الاعتماد: {exp.approvedBy}
                                {exp.lastEditedAt ? ` · آخر تعديل: ${exp.lastEditedAt}` : ''}
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                              <span className="font-mono font-bold tabular-nums text-sm text-rose-700 bg-white px-2.5 py-1 rounded-lg border border-rose-200">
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
                                className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 text-amber-900 hover:text-white border border-amber-400/50 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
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
                                className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
                                title="إلغاء المصروف واسترداد قيمته لدرج الكاشير"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>إلغاء</span>
                              </button>
                            </div>
                          </div>

                          {/* Inline Correction / Cancellation Box */}
                          {isBeingEdited && (
                            <div className="mt-3 pt-3 border-t border-amber-300/80 space-y-2.5 bg-white rounded-lg p-3 border">
                              {editExpenseMode === 'edit' ? (
                                <>
                                  <div className="flex items-center justify-between text-amber-900 font-bold text-[11px]">
                                    <span className="tabular-nums">
                                      تصحيح مبلغ المصروف (المسجل حالياً: {exp.amount} ج.م)
                                    </span>
                                    <span className="text-[10px] text-slate-500">
                                      سيتم تعديل الدرج وتقرير الإدارة تلقائياً
                                    </span>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div>
                                      <label htmlFor="pos-edit-expense-amount" className="block text-[10px] font-bold text-slate-700 mb-1">
                                        المبلغ الصحيح الفعلي (ج.م):
                                      </label>
                                      <input
                                        id="pos-edit-expense-amount"
                                        type="number"
                                        min="1"
                                        step="any"
                                        value={editExpenseAmount}
                                        onChange={(e) => setEditExpenseAmount(e.target.value)}
                                        className="w-full rounded-lg bg-amber-50/50 border-2 border-amber-400 px-3 py-1.5 font-mono font-bold tabular-nums text-sm text-slate-900 focus:outline-none"
                                      />
                                    </div>
                                    <div>
                                      <label htmlFor="pos-edit-expense-title" className="block text-[10px] font-bold text-slate-700 mb-1">
                                        البيان الصحيح:
                                      </label>
                                      <input
                                        id="pos-edit-expense-title"
                                        type="text"
                                        value={editExpenseTitle}
                                        onChange={(e) => setEditExpenseTitle(e.target.value)}
                                        className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-1.5 font-bold text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                                      />
                                    </div>
                                  </div>

                                  <div>
                                    <label htmlFor="pos-edit-expense-reason" className="block text-[10px] font-bold text-slate-700 mb-1">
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
                                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer ${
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
                                      id="pos-edit-expense-reason"
                                      type="text"
                                      value={editExpenseReason}
                                      onChange={(e) => setEditExpenseReason(e.target.value)}
                                      placeholder="اكتب سبب تعديل المبلغ..."
                                      className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                                    />
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="text-rose-800 font-bold text-[11px] tabular-nums">
                                    إلغاء هذا المصروف ({exp.amount} ج.م) واسترداد مبلغه لرصيد الدرج وإلغاؤه من الإدارة:
                                  </div>
                                  <div>
                                    <label htmlFor="pos-delete-expense-reason" className="block text-[10px] font-bold text-slate-700 mb-1">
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
                                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer ${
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
                                      id="pos-delete-expense-reason"
                                      type="text"
                                      value={editExpenseReason}
                                      onChange={(e) => setEditExpenseReason(e.target.value)}
                                      className="w-full rounded-lg bg-slate-50 border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                                    />
                                  </div>
                                </>
                              )}

                              {!canPayoutDirectly && (
                                <div>
                                  <label htmlFor="pos-edit-expense-pin" className="block text-[10px] font-bold text-slate-900 mb-1">
                                    باسورد مدير الفرع أو المالك لاعتماد التصحيح:
                                  </label>
                                  <input
                                    id="pos-edit-expense-pin"
                                    type="password"
                                    maxLength={6}
                                    placeholder="••••"
                                    value={editExpensePin}
                                    onChange={(e) =>
                                      setEditExpensePin(e.target.value.replace(/\D/g, ''))
                                    }
                                    className="w-full rounded-lg bg-slate-50 border border-amber-300 px-3 py-1.5 text-center font-mono text-sm tracking-widest text-slate-900 focus:outline-none focus:border-emerald-600"
                                  />
                                </div>
                              )}

                              {editExpenseError && (
                                <div className="p-2 rounded-lg bg-rose-50 border border-rose-300 text-rose-700 font-bold text-[11px]">
                                  {editExpenseError}
                                </div>
                              )}

                              <div className="flex items-center justify-end gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingExpenseId(null)}
                                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] cursor-pointer"
                                >
                                  تراجع
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const isPinOk =
                                      canPayoutDirectly ||
                                      verifyPinInput(editExpensePin, adminPin, 'admin') ||
                                      verifyPinInput(editExpensePin, managerPin, 'manager');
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
                                        : verifyPinInput(editExpensePin, adminPin, 'admin')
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
                                        `تم تصحيح مبلغ المصروف من ${exp.amount} ج.م إلى ${parsedNewAmt} ج.م وتحديث رصيد الدرج والإدارة فوراً!`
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
                                        `تم إلغاء المصروف (${exp.amount} ج.م) واسترداد المبلغ لرصيد درج الكاشير وإلغاؤه من الإدارة!`
                                      );
                                    }
                                    setEditingExpenseId(null);
                                  }}
                                  className={`px-4 py-1.5 rounded-lg text-white font-bold text-[11px] cursor-pointer ${
                                    editExpenseMode === 'edit'
                                      ? 'bg-amber-600 hover:bg-amber-700'
                                      : 'bg-rose-600 hover:bg-rose-700'
                                  }`}
                                >
                                  {editExpenseMode === 'edit'
                                    ? 'اعتماد التصحيح وتحديث الدرج والإدارة'
                                    : 'تأكيد الإلغاء واسترداد المبلغ للدرج'}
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
                className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer"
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
          customCategories={customCategories}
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
          setActiveComboBadge(comboTitle);
        }}
        onApplyTimedPromoDiscount={({ promoTitle, discountPercent: promoDisc }) => {
          setDiscountPercent(promoDisc);
          setIsDiscountUnlockedByManager(true);
          setActiveComboBadge(`${promoTitle} (-${promoDisc}%)`);
        }}
      />

      {/* Aggregator Slip Import & Scanner Modal */}
      <AggregatorImportModal
        isOpen={isAggregatorImportOpen}
        onClose={() => setIsAggregatorImportOpen(false)}
        products={products}
        onImportToCart={(imported) => {
          setOrderType('delivery');
          setSelectedAggregator(imported.platform);
          setAggregatorOrderRef(imported.orderReference);
          setCustomerName(imported.customerName);
          setCustomerPhone(imported.customerPhone);
          setCustomerAddress(imported.customerAddress);
          setCart(imported.items);
          setIsAggregatorImportOpen(false);
        }}
      />

      {/* Modal: Partial Refund & Instant Item Exchange (المرتجع الجزئي والاستبدال الذكي - F9) */}
      {isPartialRefundOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-5"
          onClick={() => setIsPartialRefundOpen(false)}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="نظام المرتجع الجزئي والاستبدال الفوري"
            className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-xl border border-slate-200 bg-white shadow-2xl text-xs overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Pinned Top Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-white border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-10 w-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <RotateCcw className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                    نظام المرتجع الجزئي والاستبدال الفوري (F9)
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium truncate">
                    اختر الصنف والكمية المراد إرجاعها لاسترداد قيمتها نقداً أو استبدالها بصنف آخر
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setIsPartialRefundOpen(false)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 font-bold text-xs transition cursor-pointer shrink-0"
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
                        className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer"
                      >
                        إغلاق النافذة
                      </button>
                    </div>
                  </>
                );
              }

              const totalRefundVal = targetRefundOrder.items.reduce((sum, item, idx) => {
                const q = refundQuantities[idx] || 0;
                return sum + q * getCartItemUnitPrice(item);
              }, 0);

              const returnedLinesForPrint = targetRefundOrder.items
                .map((item, idx) => ({
                  name: getCartItemDisplayTitle(item),
                  qty: refundQuantities[idx] || 0,
                  price: getCartItemUnitPrice(item),
                }))
                .filter((l) => l.qty > 0);

              return (
                <>
                  {/* Scrollable Modal Body */}
                  <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
                    {refundSuccessMsg && (
                      <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{refundSuccessMsg}</span>
                      </div>
                    )}

                    {/* Multi-Invoice Search & Payment Method Filter */}
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="relative sm:col-span-2">
                          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                          <input
                            type="text"
                            aria-label="بحث برقم البون أو الوقت أو العميل"
                            value={refundOrderSearch}
                            onChange={(e) => setRefundOrderSearch(e.target.value)}
                            placeholder="ابحث برقم البون (مثال: 104) أو الوقت أو اسم/هاتف العميل..."
                            className="w-full rounded-lg bg-white border border-slate-200 pr-8 pl-3 py-2 text-xs font-bold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-600"
                          />
                        </div>
                        <select
                          aria-label="تصفية الفواتير حسب طريقة الدفع"
                          value={refundPaymentFilter}
                          onChange={(e) => setRefundPaymentFilter(e.target.value)}
                          className="rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-emerald-600"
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
                          aria-label="اختيار الفاتورة المرجعية للمرتجع"
                          value={targetRefundOrder.id}
                          onChange={(e) => {
                            setSelectedRefundOrderId(e.target.value);
                            setRefundQuantities({ 0: 1 });
                            setRefundSuccessMsg('');
                          }}
                          className="flex-1 rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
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
                          className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] whitespace-nowrap transition cursor-pointer"
                        >
                          تحديد الفاتورة بالكامل (مرتجع كلي)
                        </button>
                      </div>
                    </div>

                    {/* Invoice Header & Quick Payment Method Correction */}
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                      <div>
                        <span className="text-slate-500">رقم الفاتورة المرجعية: </span>
                        <strong className="font-mono tabular-nums text-slate-900 text-sm">
                          {targetRefundOrder.orderNumber}
                        </strong>
                        <span className="text-[10px] text-slate-500 mr-2 tabular-nums">
                          ({targetRefundOrder.timestamp})
                        </span>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          إجمالي الفاتورة:{' '}
                          <strong className="font-mono tabular-nums text-slate-900">
                            {formatCurrency(targetRefundOrder.total, currency, dialect)}
                          </strong>
                        </div>
                      </div>

                      {/* Modify Payment Method of Past Invoice */}
                      <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                        <span className="text-[10px] font-bold text-slate-600">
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
                              className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                isCurrentPm
                                  ? 'bg-slate-900 text-white'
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
                      <div>
                        <label htmlFor="pos-refund-reason-select" className="block text-[11px] font-bold text-slate-700 mb-1">
                          سبب المرتجع أو الاستبدال:
                        </label>
                        <select
                          id="pos-refund-reason-select"
                          value={refundReason || activityRefundReasons[0]}
                          onChange={(e) => setRefundReason(e.target.value)}
                          className="w-full rounded-lg bg-white border border-slate-200 p-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                        >
                          {activityRefundReasons.map((rsn, idx) => (
                            <option key={idx} value={rsn}>
                              {rsn}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <span className="block text-[11px] font-bold text-slate-700 mb-1">
                          حالة الأصناف المرتجعة للمخزن:
                        </span>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setRefundCondition('restock')}
                            className={`py-2 px-2 rounded-lg font-bold text-[11px] border cursor-pointer ${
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
                            className={`py-2 px-2 rounded-lg font-bold text-[11px] border cursor-pointer ${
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
                    <div className="rounded-xl border border-slate-200 overflow-hidden">
                      <table className="w-full text-right text-xs">
                        <thead className="bg-slate-100 text-slate-700 font-bold">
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
                            const uPrice = getCartItemUnitPrice(item);
                            const dTitle = getCartItemDisplayTitle(item);
                            return (
                              <tr key={idx} className={rQty > 0 ? 'bg-rose-50/40' : ''}>
                                <td className="p-2.5 font-bold text-slate-900">
                                  {dTitle}
                                </td>
                                <td className="p-2.5 text-center font-mono font-bold tabular-nums">
                                  {item.quantity}
                                </td>
                                <td className="p-2.5 text-center font-mono tabular-nums">
                                  {uPrice.toFixed(2)} ج.م
                                </td>
                                <td className="p-2.5 text-center">
                                  <div className="inline-flex items-center gap-1.5 bg-slate-100 rounded-lg p-1 border border-slate-200">
                                    <button
                                      type="button"
                                      aria-label={`إنقاص الكمية المرتجعة لصنف ${dTitle}`}
                                      onClick={() =>
                                        setRefundQuantities((prev) => ({
                                          ...prev,
                                          [idx]: Math.max(0, (prev[idx] || 0) - 1),
                                        }))
                                      }
                                      className="h-6 w-6 rounded-md bg-white hover:bg-slate-200 text-slate-900 font-bold cursor-pointer"
                                    >
                                      -
                                    </button>
                                    <span className="w-8 text-center font-mono font-bold tabular-nums text-slate-900">
                                      {rQty}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`زيادة الكمية المرتجعة لصنف ${dTitle}`}
                                      onClick={() =>
                                        setRefundQuantities((prev) => ({
                                          ...prev,
                                          [idx]: Math.min(
                                            item.quantity,
                                            (prev[idx] || 0) + 1
                                          ),
                                        }))
                                      }
                                      className="h-6 w-6 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                                    >
                                      +
                                    </button>
                                  </div>
                                </td>
                                <td className="p-2.5 text-center font-mono font-bold tabular-nums text-rose-700">
                                  {(rQty * uPrice).toFixed(2)} ج.م
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Direct 1-Step Item Swap / Exchange Calculator */}
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-emerald-900 text-xs">
                          استبدال مباشر بصنف بديل (مع حساب فرق السعر تلقائياً):
                        </span>
                        <span className="text-[10px] font-medium text-slate-500">
                          اختر الصنف البديل لإتمام الاستبدال فوراً
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="sm:col-span-2">
                          <select
                            aria-label="اختيار الصنف البديل الجديد"
                            value={exchangeProductId}
                            onChange={(e) => setExchangeProductId(e.target.value)}
                            className="w-full rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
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
                          <label htmlFor="pos-exchange-qty" className="text-[11px] font-bold text-slate-700 shrink-0">
                            الكمية:
                          </label>
                          <input
                            id="pos-exchange-qty"
                            type="number"
                            min="1"
                            value={exchangeQty}
                            onChange={(e) => setExchangeQty(Math.max(1, Number(e.target.value) || 1))}
                            className="w-full rounded-lg bg-white border border-slate-200 px-2.5 py-2 text-center font-mono font-bold tabular-nums text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                          />
                        </div>
                      </div>

                      {(() => {
                        const replacementProd = products.find((p) => p.id === exchangeProductId);
                        if (!replacementProd) return null;
                        const effectiveRefundVal =
                          totalRefundVal > 0
                            ? totalRefundVal
                            : (targetRefundOrder.items[0] ? getCartItemUnitPrice(targetRefundOrder.items[0]) : 0);
                        const replacementTotal = Number(
                          (replacementProd.price * exchangeQty).toFixed(2)
                        );
                        const netDiff = Number((replacementTotal - effectiveRefundVal).toFixed(2));

                        return (
                          <div className="p-3 rounded-lg bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="space-y-0.5 text-[11px]">
                              <div>
                                قيمة المرتجع:{' '}
                                <strong className="font-mono tabular-nums text-rose-700">
                                  {effectiveRefundVal.toFixed(2)} ج.م
                                </strong>{' '}
                                | قيمة البديل ({replacementProd.nameEg} ×{exchangeQty}):{' '}
                                <strong className="font-mono tabular-nums text-slate-900">
                                  {replacementTotal.toFixed(2)} ج.م
                                </strong>
                              </div>
                              <div className="font-bold text-xs tabular-nums">
                                {netDiff > 0 ? (
                                  <span className="text-slate-900">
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
                              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shrink-0 cursor-pointer"
                            >
                              إتمام الاستبدال الفوري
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
                      <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-rose-700">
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
                        className="px-3.5 py-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs flex items-center gap-1.5 border border-slate-300 transition cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5 text-slate-700" />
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
                        className="px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition cursor-pointer"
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
                            `رصيد استبدال من فاتورة ${targetRefundOrder.orderNumber} (-${totalRefundVal.toFixed(
                              0
                            )} ج.م)`
                          );
                          setRefundQuantities({});
                          setIsPartialRefundOpen(false);
                        }}
                        className="px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition cursor-pointer"
                      >
                        تحويل لرصيد استبدال بالفاتورة
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsPartialRefundOpen(false)}
                        className="px-3.5 py-2.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs transition cursor-pointer"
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
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setIsSalonBookingsModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="دفتر حجوزات الصالون والعربون"
            className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-4xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-200 bg-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <span className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                  salonGenderMode === 'women_salon'
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : 'bg-slate-100 border-slate-200 text-slate-800'
                }`}>
                  <Calendar className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    {salonGenderMode === 'men_barber'
                      ? 'دفتر حجوزات العرسان VIP واستلام العربون'
                      : salonGenderMode === 'women_salon'
                      ? 'دفتر حجوزات العرايس وجلسات البروتين والصبغة (العربون والمتبقي)'
                      : 'دفتر حجوزات الصالون والبيوتي سنتر (العربون وتحصيل المتبقي)'}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    استلم العربون في الكاشير، أو حصّل باقي الحساب يوم المناسبة، أو أرسل تأكيد واتساب
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setIsSalonBookingsModalOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer flex items-center gap-1"
              >
                <X className="h-3.5 w-3.5" />
                <span>إغلاق</span>
              </button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 bg-slate-50/40">
              {/* Quick Add Booking Form */}
              <div className="rounded-xl bg-white border border-slate-200 p-3.5 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Plus className="h-3.5 w-3.5 text-emerald-600" />
                  <span>تسجيل حجز جديد (عريس / عروسة / بروتين / مناسبة)</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    aria-label="اسم العميل أو العروسة"
                    value={newBookingClient}
                    onChange={(e) => setNewBookingClient(e.target.value)}
                    placeholder="اسم العميل / العروسة..."
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                  <input
                    type="tel"
                    aria-label="رقم الواتساب"
                    value={newBookingPhone}
                    onChange={(e) => setNewBookingPhone(e.target.value)}
                    placeholder="رقم الواتساب (010...)"
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                  <input
                    type="text"
                    aria-label="الخدمة أو الباكدج"
                    value={newBookingService}
                    onChange={(e) => setNewBookingService(e.target.value)}
                    placeholder={
                      salonGenderMode === 'men_barber'
                        ? 'الباكدج (مثال: باكدج عريس VIP)'
                        : 'الخدمة (مثال: باكج عروسة / بروتين برازيلي)'
                    }
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                  <input
                    type="text"
                    aria-label="الموعد"
                    value={newBookingDate}
                    onChange={(e) => setNewBookingDate(e.target.value)}
                    placeholder="الموعد (مثال: الخميس 7 م)"
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                  <input
                    type="number"
                    aria-label="إجمالي الباكدج"
                    value={newBookingTotal}
                    onChange={(e) => setNewBookingTotal(e.target.value)}
                    placeholder="إجمالي الباكدج (ج.م)"
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs font-mono font-bold tabular-nums text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      aria-label="العربون المدفوع"
                      value={newBookingDeposit}
                      onChange={(e) => setNewBookingDeposit(e.target.value)}
                      placeholder="العربون المدفوع"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs font-mono font-bold tabular-nums text-slate-900 focus:outline-none focus:border-emerald-600"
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
                      className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer"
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
                        className={`p-3.5 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                          bk.status === 'completed'
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs sm:text-sm font-bold text-slate-900">
                              {bk.clientName}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500">
                              · {bk.appointmentDate} · {bk.stylist}
                            </span>
                            {bk.status === 'completed' ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold whitespace-nowrap shrink-0">
                                مكتمل وخالص الحساب
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-800 text-[10px] font-bold font-mono tabular-nums whitespace-nowrap shrink-0">
                                متبقي عند الحضور: {remainingAmount} ج.م
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-medium text-slate-600">
                            {bk.serviceTitle} — الإجمالي:{' '}
                            <strong className="text-slate-900 font-mono tabular-nums">{bk.totalPrice} ج.م</strong> · العربون المدفوع:{' '}
                            <strong className="text-emerald-700 font-mono tabular-nums">{bk.depositPaid} ج.م</strong>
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
                                  imageUrl: '',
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
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-[11px] font-bold cursor-pointer flex items-center gap-1"
                            >
                              <Banknote className="h-3.5 w-3.5 text-amber-700" />
                              <span>تسجيل العربون ({bk.depositPaid} ج)</span>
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
                                  imageUrl: '',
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
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                            >
                              تحصيل المتبقي ({remainingAmount} ج)
                            </button>
                          )}

                          {/* Button 3: Direct WhatsApp Reminder */}
                          <a
                            href={`https://wa.me/2${bk.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
                              `أهلاً بك ${bk.clientName}\nتأكيد حجز (${bk.serviceTitle}) مع (${bk.stylist})\nالموعد: ${bk.appointmentDate}\nالإجمالي: ${bk.totalPrice} ج.م | العربون المدفوع: ${bk.depositPaid} ج.م | المتبقي: ${remainingAmount} ج.م\nفي انتظار تشريفكم!`
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center gap-1"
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
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setIsSalonCommissionModalOpen(false)}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تصفية يومية وعمولات الكراسي والمختصين"
            className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-3xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                  <Coins className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    تصفية يومية وعمولات الكراسي والمختصين
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    يحسب إيراد كل حلاق / مختصة اليوم ونسبة العمولة المستحقة له قبل تقفيل الشيفت
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setIsSalonCommissionModalOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer flex items-center gap-1"
              >
                <X className="h-3.5 w-3.5" />
                <span>إغلاق</span>
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Commission Rate Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-xs font-bold text-slate-800">
                  نسبة عمولة الحلاق / المختصة من إيراد الكرسي:
                </span>
                <div className="flex items-center gap-1.5">
                  {[25, 30, 35, 40, 50].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setSalonCommissionPercent(pct)}
                      className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer ${
                        salonCommissionPercent === pct
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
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
                          totalRevenue += getCartItemUnitPrice(it) * it.quantity;
                        }
                      });
                    });

                    // Also include current active cart items for immediate preview if needed
                    cart.forEach((it) => {
                      if (it.notes?.includes(chair.id) || it.notes?.includes(chair.label)) {
                        servicesCount += it.quantity;
                        totalRevenue += getCartItemUnitPrice(it) * it.quantity;
                      }
                    });

                    const commissionAmount = Math.round(
                      (totalRevenue * salonCommissionPercent) / 100
                    );
                    const shopNet = totalRevenue - commissionAmount;

                    return (
                      <div
                        key={chair.id}
                        className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
                            <Scissors className="h-4 w-4" />
                          </span>
                          <div>
                            <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                              {chair.id}
                            </h4>
                            <p className="text-[11px] font-medium text-slate-500">
                              التخصص: {chair.role} · عدد الخدمات المنفذة: <span className="font-mono tabular-nums font-bold">{servicesCount}</span> خدمة
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 w-full sm:w-auto text-center">
                          <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
                            <span className="text-[10px] font-bold text-slate-500 block">
                              إجمالي الكرسي
                            </span>
                            <span className="text-xs font-mono tabular-nums font-bold text-slate-900">
                              {totalRevenue.toFixed(0)} ج.م
                            </span>
                          </div>
                          <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200">
                            <span className="text-[10px] font-bold text-emerald-700 block">
                              عمولة المختص ({salonCommissionPercent}%)
                            </span>
                            <span className="text-xs font-mono tabular-nums font-bold text-emerald-800">
                              {commissionAmount.toFixed(0)} ج.م
                            </span>
                          </div>
                          <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
                            <span className="text-[10px] font-bold text-slate-600 block">
                              صافي الصالون
                            </span>
                            <span className="text-xs font-mono tabular-nums font-bold text-slate-900">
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

      {/* Interactive Variant & Modifiers Quick Picker Modal */}
      {variantPickerProduct && (() => {
        const activeVariant =
          variantPickerProduct.variants?.find((v) => v.id === selectedVariantIdState) ||
          variantPickerProduct.variants?.[0];
        const baseVarPrice = activeVariant ? activeVariant.price : variantPickerProduct.price;
        let modsSum = 0;
        (variantPickerProduct.modifiers || []).forEach((grp) => {
          const pickedIds = selectedModifiersState[grp.id] || [];
          grp.options.forEach((opt) => {
            if (pickedIds.includes(opt.id)) modsSum += opt.priceDelta || 0;
          });
        });
        const liveUnitTotal = Number((baseVarPrice + modsSum).toFixed(2));

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-5"
            onClick={() => setVariantPickerProduct(null)}
            dir="rtl"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`اختيار حجم وإضافات ${variantPickerProduct.nameEg}`}
              className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-white">
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                    {variantPickerProduct.nameEg}
                  </h3>
                  {variantPickerProduct.description && (
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                      {variantPickerProduct.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="إغلاق"
                  onClick={() => setVariantPickerProduct(null)}
                  className="h-8 w-8 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {variantPickerProduct.variants && variantPickerProduct.variants.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-900 block">
                      اختر الحجم / الوزن / النوع:
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {variantPickerProduct.variants.map((vr) => {
                        const isSelected = (activeVariant?.id || '') === vr.id;
                        return (
                          <button
                            key={vr.id}
                            type="button"
                            onClick={() => setSelectedVariantIdState(vr.id)}
                            className={`p-2.5 rounded-lg border text-right transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-800 border-slate-200 hover:border-slate-400'
                            }`}
                          >
                            <div className="text-xs font-bold truncate">{vr.label}</div>
                            <div
                              className={`text-[11px] font-mono font-bold tabular-nums mt-1 ${
                                isSelected ? 'text-emerald-300' : 'text-emerald-700'
                              }`}
                            >
                              {formatCurrency(vr.price, currency, dialect)}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {variantPickerProduct.modifiers && variantPickerProduct.modifiers.length > 0 && (
                  <div className="space-y-3">
                    {variantPickerProduct.modifiers.map((grp) => {
                      const pickedIds = selectedModifiersState[grp.id] || [];
                      const isSingle = grp.maxSelect === 1 || grp.required;
                      return (
                        <div key={grp.id} className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-900">{grp.name}</span>
                            {grp.required && (
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                اختيار مطلوب
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {grp.options.map((opt) => {
                              const isPicked = pickedIds.includes(opt.id);
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedModifiersState((prev) => {
                                      const cur = prev[grp.id] || [];
                                      if (isSingle) {
                                        return { ...prev, [grp.id]: [opt.id] };
                                      }
                                      const exists = cur.includes(opt.id);
                                      const nextList = exists
                                        ? cur.filter((id) => id !== opt.id)
                                        : [...cur, opt.id];
                                      return { ...prev, [grp.id]: nextList };
                                    });
                                  }}
                                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                                    isPicked
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-slate-400'
                                  }`}
                                >
                                  <span>{opt.name}</span>
                                  {opt.priceDelta > 0 && (
                                    <span className="font-mono text-[10px] opacity-90">
                                      +{opt.priceDelta}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] text-slate-500 block">سعر الوحدة النهائي</span>
                  <strong className="text-base font-mono font-bold tabular-nums text-slate-900">
                    {formatCurrency(liveUnitTotal, currency, dialect)}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={handleConfirmVariantPicker}
                  className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>إضافة للفاتورة</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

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
            className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-900 text-white shadow-lg border border-slate-800 cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                <ShoppingBag className="h-4 w-4 text-white" />
              </div>
              <div className="text-right">
                <div className="text-xs font-bold">
                  {isEn
                    ? `${cart.reduce((s, i) => s + i.quantity, 0)} items in cart`
                    : `سلة الطلب (${cart.reduce((s, i) => s + i.quantity, 0)} قطع)`}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-emerald-400 font-bold">
                  {formatCurrency(total, currency, dialect)}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs shrink-0">
              <span>{isEn ? 'Review Cart & Pay' : 'عرض السلة والدفع'}</span>
              <span className="text-sm">←</span>
            </div>
          </button>
        </div>
      )}
      {/* Hardware Keyboard Highway Floating Bar (Desktop & Touch All-in-One POS) */}
      <div className="hidden lg:block fixed bottom-2 inset-x-4 z-20 pointer-events-none">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 pointer-events-auto">
          {showKeyboardHighway ? (
            <div className="flex-1 bg-white/95 backdrop-blur-xs text-slate-800 border border-slate-200 rounded-xl p-1.5 px-3 shadow-md flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold shrink-0 text-slate-700 pl-2 border-l border-slate-200">
                <Keyboard className="h-4 w-4 text-slate-500" />
                <span>الاختصارات السريعة:</span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {KEYBOARD_HIGHWAY_ITEMS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      if (item.key === 'F1') {
                        searchInputRef.current?.focus();
                        searchInputRef.current?.select();
                      } else if (item.key === 'F2') {
                        if (cart.length > 0 && total > 0) {
                          setPaymentMethod('cash');
                          setCashTendered('');
                          setTimeout(() => finalizeOrderCreation(), 10);
                        }
                      } else if (item.key === 'F3') {
                        setOrderType((prev) =>
                          prev === 'takeaway' ? 'dine_in' : prev === 'dine_in' ? 'delivery' : 'takeaway'
                        );
                      } else if (item.key === 'F4') {
                        if (cart.length > 0 && total > 0) {
                          setPaymentMethod('card');
                          setTimeout(() => finalizeOrderCreation(), 10);
                        }
                      } else if (item.key === 'F7') {
                        if (cart.length > 0) setIsSplitBillModalOpen(true);
                      } else if (item.key === 'F8') {
                        if (cart.length > 0) handleHoldCurrentOrder();
                        else setShowHeldOrdersModal(true);
                      } else if (item.key === 'F9') {
                        setShowHeldOrdersModal(true);
                      } else if (item.key === 'F10') {
                        onOpenBarcodeScanner();
                      } else if (item.key === 'F12') {
                        playCashDrawerKickSound();
                        setDrawerKickToast('تم إرسال نبضة فتح درج النقدية بنجاح (F12)');
                        setTimeout(() => setDrawerKickToast(''), 3500);
                      } else if (item.key === 'Space') {
                        if (cart.length > 0 && total > 0) {
                          setPaymentMethod('cash');
                          setCashTendered('');
                          setTimeout(() => finalizeOrderCreation(), 10);
                        }
                      } else if (item.key === 'Esc') {
                        setIsComboLoyaltyOpen(false);
                        setIsPartialRefundOpen(false);
                        setShowHeldOrdersModal(false);
                        setIsSplitBillModalOpen(false);
                      }
                    }}
                    title={item.descAr}
                    className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200 text-xs font-bold transition-colors cursor-pointer shrink-0"
                  >
                    <span className="font-mono font-bold text-[10px] px-1.5 py-0.5 rounded bg-slate-900 text-white">
                      {item.key}
                    </span>
                    <span className="text-[11px]">{item.labelAr}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-label="إخفاء شريط الاختصارات"
                onClick={toggleKeyboardHighway}
                className="text-slate-400 hover:text-slate-800 p-1 rounded-md hover:bg-slate-100 text-xs shrink-0 cursor-pointer"
                title="إخفاء شريط الاختصارات"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={toggleKeyboardHighway}
              className="mr-auto flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white text-slate-700 hover:text-slate-900 border border-slate-200 shadow-sm text-xs font-bold transition-colors cursor-pointer"
            >
              <Keyboard className="h-4 w-4 text-slate-500" />
              <span>إظهار الاختصارات (F1-F12)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
