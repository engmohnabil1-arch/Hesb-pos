import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Plus,
  Trash2,
  Banknote,
  CheckCircle2,
  LayoutGrid,
  ShoppingBag,
  PauseCircle,
  PlayCircle,
  Printer,
  X,
  SlidersHorizontal,
  RotateCcw,
  Edit3,
  Wallet,
  Coins,
  Scissors,
  ShoppingCart,
  Calendar,
  Scan,
  Receipt,
  Flame,
  Monitor,
  AlertTriangle,
  QrCode,
  Bell,
  ChefHat,
} from 'lucide-react';
import {
  QrSelfOrderRequest,
  readQrSelfOrders,
  subscribeToQrOrders,
  updateQrSelfOrderStatus,
  validateAndRepriceQrOrderItems,
} from '../utils/qrOrderBridge';
import { validateOrderStockAvailability } from '../services/inventoryService';
import { getOrCreateDeviceSerial } from '../utils/licenseManager';
import { readEncryptedJson, writeEncryptedJson } from '../utils/securityEngine';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { getSectorCategoryLabels } from '../data/sectorsCatalog';
import { isDemoTransactionsClearedFor } from '../services/resetService';
import {
  getSectorScopedHubStorageKey,
  notifySectorHubChanged,
  readEncryptedOrPlainHubState,
  readSectorScopedHubState,
  writeSectorScopedHubState,
} from '../utils/sectorHubSync';
import {
  Product,
  BOMRecipe,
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
  PaymentMethod,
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
  ShiftZReport,
  getCartItemDisplayTitle,
  getCartItemLineKey,
  getCartItemUnitPrice,
} from '../types';
import { resolveResolvedCategories } from '../utils/menuCatalogPackage';
import { normalizeLang } from '../utils/i18n';
import { formatCurrency, formatWhatsappPhoneIntl } from '../utils/formatters';
import { ProductGrid } from './pos/ProductGrid';
import { Cart } from './pos/Cart';
import { Payment } from './pos/Payment';
import {
  createBarcodeIndex,
  findProductByBarcodeOrSku,
  parseScaleBarcodeEan13Fast,
  searchCatalogFast,
} from '../utils/barcode';
import {
  addMoney,
  calculateCashChange,
  calculateCreditDue,
  calculateInstantExchangeDiff,
  calculatePartialRefundTotals,
  calculateProportionalRefundAmount,
  calculateRemainingRefundAmount,
  calculateSplitPayment,
  multiplyMoney,
  percentOfMoney,
  roundMoney,
  roundQuantity,
  subtractMoney,
  sumMoney,
} from '../utils/money';
import { printReturnSlip80mm } from '../utils/printer';
import {
  addItemToCart,
  calculateCartFinancials,
  executeAtomicSale,
  claimFinalizedInvoiceId,
  executeSplitItemsSale,
  releaseFinalizedInvoiceIdClaim,
  removeCartLine,
  setCartLineExactQuantity,
  updateCartLineQuantity,
} from '../services/posService';
import {
  getVisibleInvoicesForRole,
} from '../services/invoiceService';
import { ShiftXReportModal } from './ShiftXReportModal';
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
  customerPhone?: string;
  customerAddress?: string;
  discountPercent?: number;
  redeemedCashbackEgp?: number;
  activeComboBadge?: string;
  paymentMethod?: PaymentMethod;
  total: number;
}

interface PosViewProps {
  products: Product[];
  recipes?: BOMRecipe[];
  currentBranch: Branch;
  branches?: Branch[];
  currency: Currency;
  dialect: Dialect;
  isLicenseActivated?: boolean;
  openingFloat?: number;
  onOrderCompleted: (
    order: Order,
    precommittedProducts?: Product[]
  ) => { ok: boolean; errorMessage?: string } | void;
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
  zReports?: ShiftZReport[];
  onReprintOrder?: (order: Order) => void;
  onPreviewLastOrder?: (order: Order) => void;
  onUpdateOrderPaymentMethod?: (
    orderId: string,
    newPaymentMethod: 'cash' | 'card' | 'instapay'
  ) => boolean | void;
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
  onApplyPartialRefundRestock?: (params: {
    order: Order;
    returnedLines: { product: Product; quantity: number; lineIndex?: number }[];
    restock: boolean;
    refundReason: string;
    totalRefundAmount: number;
    refundMode?: 'cash' | 'store_credit';
    refundTender?: 'original_tender' | 'cash_drawer';
  }) => { ok: boolean; errorMessage?: string } | void;
  onApplyInstantExchangeStock?: (params: {
    order: Order;
    returnedLines: { product: Product; quantity: number; lineIndex?: number }[];
    restockReturned: boolean;
    replacementProduct: Product;
    replacementQty: number;
    netPriceDiff: number;
  }) => { ok: boolean; errorMessage?: string } | void;
}

/**
 * How long a manager's PIN approval stays valid on this POS. Long enough to finish the invoice the
 * manager was called for, short enough that the next customer is back under the cashier ceiling.
 */
const DISCOUNT_UNLOCK_TTL_MS = 3 * 60 * 1000;

/** One opened store-credit line: which refunded invoice released it, and how much. */
export interface ExchangeCreditLedgerEntry {
  orderId: string;
  orderNumber: string;
  amount: number;
  openedAtIso: string;
}

/** The invoice a store-credit refund was issued for, as seen by the POS. */
export interface ExchangeCreditSourceOrder {
  id: string;
  orderNumber: string;
}

export const PosView: React.FC<PosViewProps> = ({
  products,
  recipes = [],
  currentBranch,
  branches = [],
  currency,
  dialect,
  isLicenseActivated = true,
  openingFloat,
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
  zReports = [],
  onReprintOrder,
  onPreviewLastOrder,
  onUpdateOrderPaymentMethod,
  userRole = 'cashier',
  cashierName = 'كريم عاشور',
  adminPin = '',
  managerPin = '',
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
  onApplyPartialRefundRestock,
  onApplyInstantExchangeStock,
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
  const [layoutMode, setLayoutMode] = useState<'tiles' | 'grid' | 'compact' | 'list'>('tiles');
  const [mobilePosTab, setMobilePosTab] = useState<'catalog' | 'cart'>('catalog');
  const [isSpecialHubOpen, setIsSpecialHubOpen] = useState<boolean>(false);
  const [isTouchModeLarge, setIsTouchModeLarge] = useState<boolean>(false);
  const [drawerKickToast, setDrawerKickToast] = useState<string>('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [scanFeedback, setScanFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const scanFeedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showScanFeedback = (type: 'success' | 'error', message: string) => {
    setScanFeedback({ type, message });
    if (scanFeedbackTimerRef.current) {
      clearTimeout(scanFeedbackTimerRef.current);
    }
    scanFeedbackTimerRef.current = setTimeout(() => {
      setScanFeedback(null);
    }, 2800);
  };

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

  // Interactive QR Self-Orders Queue (Synced from Table QR Menus)
  const [incomingQrOrders, setIncomingQrOrders] = useState<QrSelfOrderRequest[]>(() =>
    readQrSelfOrders(businessType, propSalonGenderMode)
  );
  const [isQrOrdersModalOpen, setIsQrOrdersModalOpen] = useState(false);
  const [activeQrOrderId, setActiveQrOrderId] = useState<string | null>(null);
  const [qrOrderAlertMessage, setQrOrderAlertMessage] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => {
      setIncomingQrOrders(readQrSelfOrders(businessType, propSalonGenderMode));
    };
    refresh();
    return subscribeToQrOrders(refresh);
  }, [businessType, propSalonGenderMode]);

  const activeQrQueue = incomingQrOrders.filter(
    (q) =>
      q.status !== 'completed' &&
      q.status !== 'cancelled' &&
      (!q.branchName || q.branchName === currentBranch.name)
  );
  const pendingQrCount = activeQrQueue.filter(
    (q) => q.status === 'pending_cashier' || q.waiterCalled || q.billRequested
  ).length;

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

  // Track if Manager unlocked discount for this order.
  // LOGIC (audit H-02): the unlock used to stay ON for the rest of the process once a manager
  // typed the PIN a single time, so every following sale ignored the cashier's discount ceiling
  // and the below-cost floor. It is now a one-shot ticket that expires on its own and is
  // consumed by the sale it was granted for.
  const [discountUnlockExpiresAt, setDiscountUnlockExpiresAt] = useState<number>(0);
  const grantManagerDiscountUnlock = React.useCallback(() => {
    setDiscountUnlockExpiresAt(Date.now() + DISCOUNT_UNLOCK_TTL_MS);
  }, []);
  const isDiscountUnlockedByManager = discountUnlockExpiresAt > Date.now();

  const posSectorStorageKey = `${businessType || 'both'}_${propSalonGenderMode || 'men_barber'}`;
  const heldOrdersStorageKey = `hisba_held_orders_v1_${posSectorStorageKey}`;
  const loyaltyStorageKey = `hisba_loyalty_customers_v1_${posSectorStorageKey}`;

  // Parked / Held Takeaway Orders (persisted across reloads/tab switches)
  const [heldOrders, setHeldOrders] = useState<HeldCartOrder[]>(() => {
    try {
      const saved = localStorage.getItem(heldOrdersStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_e) {}
    return [];
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(heldOrdersStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setHeldOrders(parsed);
          return;
        }
      }
    } catch (_e) {}
    setHeldOrders([]);
  }, [heldOrdersStorageKey]);

  useEffect(() => {
    try {
      const serialized = JSON.stringify(heldOrders);
      if (localStorage.getItem(heldOrdersStorageKey) !== serialized) {
        localStorage.setItem(heldOrdersStorageKey, serialized);
        notifySectorHubChanged(heldOrdersStorageKey);
      }
    } catch (_e) {}
  }, [heldOrders, heldOrdersStorageKey]);

  // Interactive Customer Display Screen (CDS) & Split Bill by Items Modal
  const [isCdsOpen, setIsCdsOpen] = useState(false);
  const [isSplitBillModalOpen, setIsSplitBillModalOpen] = useState(false);

  // Smart Combos & Universal Loyalty Cashback Wallet (persisted per sector)
  const [loyaltyCustomers, setLoyaltyCustomers] = useState<LoyaltyCustomerAccount[]>(() => {
    try {
      const saved = localStorage.getItem(loyaltyStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_e) {}
    return isDemoTransactionsClearedFor(businessType, propSalonGenderMode)
      ? []
      : INITIAL_LOYALTY_CUSTOMERS;
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(loyaltyStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setLoyaltyCustomers(parsed);
          return;
        }
      }
    } catch (_e) {}
    setLoyaltyCustomers(
      isDemoTransactionsClearedFor(businessType, propSalonGenderMode)
        ? []
        : INITIAL_LOYALTY_CUSTOMERS
    );
  }, [loyaltyStorageKey, businessType, propSalonGenderMode]);

  useEffect(() => {
    try {
      const serialized = JSON.stringify(loyaltyCustomers);
      if (localStorage.getItem(loyaltyStorageKey) !== serialized) {
        localStorage.setItem(loyaltyStorageKey, serialized);
        notifySectorHubChanged(loyaltyStorageKey);
      }
    } catch (_e) {}
  }, [loyaltyCustomers, loyaltyStorageKey]);
  const [isComboLoyaltyOpen, setIsComboLoyaltyOpen] = useState(false);
  const [comboLoyaltyInitialTab, setComboLoyaltyInitialTab] = useState<
    'combos' | 'timed_promos' | 'loyalty'
  >('combos');
  const [redeemedCashbackEgp, setRedeemedCashbackEgp] = useState<number>(0);
  const [activeComboBadge, setActiveComboBadge] = useState<string>('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const exchangeCreditStorageKey = `hisba_exchange_credit_v1_${posSectorStorageKey}`;
  // SECURITY (audit M-01): the store-credit record used to be a plain JSON object holding only
  // `amount` + a free-text order number. Anyone with DevTools could edit the amount and pay for
  // merchandise with money that never existed. It is now an authenticated envelope (AES-CTR +
  // HMAC bound to this device serial) holding an append-only ledger: every open credit names the
  // refunded invoice and the amount that invoice actually released.
  const licenseDeviceSerial = getOrCreateDeviceSerial();
  const readStoredExchangeCredit = (): {
    amount: number;
    sourceOrderNumber: string;
    expiresAtIso?: string;
    ledger: ExchangeCreditLedgerEntry[];
  } | null => {
    const parsed = readEncryptedJson<{
      amount?: unknown;
      sourceOrderNumber?: unknown;
      expiresAtIso?: unknown;
      ledger?: unknown;
    } | null>(exchangeCreditStorageKey, null, licenseDeviceSerial);
    if (!parsed || typeof parsed !== 'object') return null;
    const amount = roundMoney(Number(parsed.amount) || 0);
    if (!(amount > 0)) return null;
    const expiresAtIso =
      typeof parsed.expiresAtIso === 'string' ? parsed.expiresAtIso : undefined;
    // An expired credit is worth nothing: report it as absent, never as spendable.
    if (expiresAtIso && Date.parse(expiresAtIso) < Date.now()) return null;
    const rawLedger = Array.isArray(parsed.ledger) ? parsed.ledger : [];
    const ledger: ExchangeCreditLedgerEntry[] = rawLedger
      .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object')
      .map((entry) => ({
        orderId: String(entry.orderId || ''),
        orderNumber: String(entry.orderNumber || ''),
        amount: roundMoney(Math.max(0, Number(entry.amount) || 0)),
        openedAtIso: typeof entry.openedAtIso === 'string' ? entry.openedAtIso : '',
      }))
      .filter((entry) => entry.amount > 0);
    // A legacy value with no ledger (or a hand-edited one) can never be spent: every credit has
    // to be traceable to the invoice that released it.
    const ledgerTotal = sumMoney(ledger.map((entry) => entry.amount));
    if (Math.abs(ledgerTotal - amount) > 0.01) return null;
    return {
      amount,
      sourceOrderNumber: String(parsed.sourceOrderNumber || ''),
      expiresAtIso,
      ledger,
    };
  };
  const [exchangeCredit, setExchangeCredit] = useState<{
    amount: number;
    sourceOrderNumber: string;
    expiresAtIso?: string;
    ledger: ExchangeCreditLedgerEntry[];
  } | null>(readStoredExchangeCredit);

  // Every way of opening credit goes through here so the ledger and the spendable total can
  // never disagree: a credit that cannot name its invoice is not created at all.
  const applyExchangeCreditMutation = (
    mutation: (prev: { amount: number; ledger: ExchangeCreditLedgerEntry[] } | null) => {
      amount: number;
      ledger: ExchangeCreditLedgerEntry[];
      sourceOrderNumber?: string;
      expiresAtIso?: string;
    }
  ) => {
    setExchangeCredit((prev) => {
      const next = mutation(
        prev ? { amount: prev.amount, ledger: prev.ledger } : null
      );
      const amount = roundMoney(Math.max(0, next.amount));
      if (!(amount > 0)) return null;
      return {
        amount,
        ledger: next.ledger,
        sourceOrderNumber:
          next.sourceOrderNumber ?? prev?.sourceOrderNumber ?? next.ledger.slice(-1)[0]?.orderNumber ?? '',
        expiresAtIso: next.expiresAtIso ?? prev?.expiresAtIso,
      };
    });
  };

  /**
   * Opens store credit for a refund. FM-04: the credit can never exceed the amount that invoice
   * still had refundable, and it is stamped with the invoice identity so a hand-made record is
   * rejected on read.
   */
  const openExchangeCreditFromRefund = (params: {
    order: ExchangeCreditSourceOrder;
    amount: number;
    expiresAtIso?: string;
  }): { ok: boolean; errorMessage?: string } => {
    const openedAmount = roundMoney(Math.max(0, params.amount));
    if (!(openedAmount > 0)) {
      return { ok: false, errorMessage: 'قيمة رصيد الاستبدال غير صالحة.' };
    }
    if (!params.order?.id || !params.order?.orderNumber) {
      return { ok: false, errorMessage: 'تعذر ربط رصيد الاستبدال بالفاتورة الأصلية.' };
    }
    applyExchangeCreditMutation((prev) => ({
      amount: addMoney(prev?.amount || 0, openedAmount),
      ledger: [
        ...(prev?.ledger || []),
        {
          orderId: params.order.id,
          orderNumber: params.order.orderNumber,
          amount: openedAmount,
          openedAtIso: new Date().toISOString(),
        },
      ],
      sourceOrderNumber: params.order.orderNumber,
      expiresAtIso: params.expiresAtIso,
    }));
    return { ok: true };
  };

  /** Spends up to `amount` of credit and removes it from the ledger (never from thin air). */
  const consumeExchangeCredit = (amount: number): boolean => {
    const spend = roundMoney(Math.max(0, amount));
    if (!(spend > 0)) return true;
    const current = exchangeCredit;
    if (!current) return false;
    if (spend > current.amount + 0.01) return false;
    let remaining = spend;
    const nextLedger: ExchangeCreditLedgerEntry[] = [];
    for (const entry of current.ledger) {
      if (remaining <= 0.001) {
        nextLedger.push(entry);
        continue;
      }
      const used = Math.min(entry.amount, remaining);
      remaining = roundMoney(remaining - used);
      const leftover = roundMoney(entry.amount - used);
      if (leftover > 0.001) nextLedger.push({ ...entry, amount: leftover });
    }
    applyExchangeCreditMutation(() => ({
      amount: Math.max(0, roundMoney(current.amount - spend)),
      ledger: nextLedger,
      sourceOrderNumber: current.sourceOrderNumber,
      expiresAtIso: current.expiresAtIso,
    }));
    return true;
  };

  useEffect(() => {
    setExchangeCredit(readStoredExchangeCredit());
  }, [exchangeCreditStorageKey]);

  useEffect(() => {
    try {
      if (exchangeCredit && exchangeCredit.amount > 0) {
        // Bind the envelope to THIS device: a copied `localStorage` no longer carries value.
        writeEncryptedJson(exchangeCreditStorageKey, exchangeCredit, licenseDeviceSerial);
      } else {
        localStorage.removeItem(exchangeCreditStorageKey);
      }
    } catch (_e) {}
  }, [exchangeCredit, exchangeCreditStorageKey, licenseDeviceSerial]);

  // Partial Refund & Instant Exchange State (المرتجع الجزئي والاستبدال الفوري)
  const [isPartialRefundOpen, setIsPartialRefundOpen] = useState(false);
  const [refundQuantities, setRefundQuantities] = useState<Record<number, number>>({});
  const [refundCondition, setRefundCondition] = useState<'restock' | 'waste'>('restock');
  const [refundSuccessMsg, setRefundSuccessMsg] = useState<string>('');
  const [refundErrorMsg, setRefundErrorMsg] = useState<string>('');
  const [refundOrderSearch, setRefundOrderSearch] = useState<string>('');
  const [refundPaymentFilter, setRefundPaymentFilter] = useState<string>('all');
  const [selectedRefundOrderId, setSelectedRefundOrderId] = useState<string>('');
  const [exchangeProductId, setExchangeProductId] = useState<string>('');
  const [exchangeQty, setExchangeQty] = useState<number>(1);
  const [refundReason, setRefundReason] = useState<string>('');
  const [refundTenderChoice, setRefundTenderChoice] = useState<'original_tender' | 'cash_drawer'>(
    'original_tender'
  );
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
    const saved = readSectorScopedHubState<SalonAppointmentRecord[] | null>(
      'hisba_salon_appointments_v2',
      businessType,
      null,
      salonGenderMode
    );
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(businessType, salonGenderMode)) return [];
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
    writeSectorScopedHubState(
      'hisba_salon_appointments_v2',
      businessType,
      next,
      salonGenderMode
    );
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
          'استبدال صنف مخبوزات أو فطائر بصنف آخر طازج',
          'تعديل وزن أو كمية العلبة / الطلب قبل التسليم',
          'ملاحظة جودة على التسوية أو التغليف',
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


  // Quick 86 Item / Temporary Out-of-Stock Toggle State (إيقاف صنف نفد اليوم مؤقتاً بضغطة واحدة)
  const [is86ManageMode, setIs86ManageMode] = useState<boolean>(false);
  const [outOfStock86Map, setOutOfStock86Map] = useState<Record<string, boolean>>(() => {
    const saved = readSectorScopedHubState<Record<string, boolean> | null>(
      'hisba_pos_86_items_v1',
      businessType,
      null,
      salonGenderMode
    );
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved;
    return {};
  });

  const toggleProduct86Status = (prod: Product) => {
    const nextVal = !(outOfStock86Map[prod.id] || prod.isOutOfStock86);
    setOutOfStock86Map((prev) => {
      const updated = { ...prev, [prod.id]: nextVal };
      writeSectorScopedHubState(
        'hisba_pos_86_items_v1',
        businessType,
        updated,
        salonGenderMode
      );
      return updated;
    });
    if (onEditProduct) {
      onEditProduct({ ...prod, isOutOfStock86: nextVal });
    }
  };

  useEffect(() => {
    const aptsKey = getSectorScopedHubStorageKey(
      'hisba_salon_appointments_v2',
      businessType,
      salonGenderMode
    );
    const items86Key = getSectorScopedHubStorageKey(
      'hisba_pos_86_items_v1',
      businessType,
      salonGenderMode
    );
    const loadScopedPosHubs = () => {
      const nextApts = readEncryptedOrPlainHubState<SalonAppointmentRecord[] | null>(
        aptsKey,
        null
      );
      if (Array.isArray(nextApts)) {
        setSalonAppointments(nextApts);
      } else if (isDemoTransactionsClearedFor(businessType, salonGenderMode)) {
        setSalonAppointments([]);
      }
      const next86 = readEncryptedOrPlainHubState<Record<string, boolean> | null>(
        items86Key,
        null
      );
      if (next86 && typeof next86 === 'object' && !Array.isArray(next86)) {
        setOutOfStock86Map(next86);
      } else {
        setOutOfStock86Map({});
      }
    };
    loadScopedPosHubs();
    window.addEventListener('hesba-hubs-updated', loadScopedPosHubs);
    return () => window.removeEventListener('hesba-hubs-updated', loadScopedPosHubs);
  }, [businessType, salonGenderMode]);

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

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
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
      setCustomerPhone(
        reopenedOrder.customerPhone || reopenedOrder.deliveryDetails?.customerPhone || ''
      );
      setCustomerAddress(reopenedOrder.deliveryDetails?.customerAddress || '');
      if (reopenedOrder.orderType === 'delivery' && reopenedOrder.deliveryDetails) {
        if (typeof reopenedOrder.deliveryDetails.deliveryFee === 'number') {
          setDeliveryFee(reopenedOrder.deliveryDetails.deliveryFee);
        }
        if (reopenedOrder.deliveryDetails.driverId) {
          setSelectedDriverId(reopenedOrder.deliveryDetails.driverId);
        }
        if (reopenedOrder.deliveryDetails.targetBranchName) {
          setDeliveryTargetBranch(reopenedOrder.deliveryDetails.targetBranchName);
        }
      }
      if (reopenedOrder.orderType === 'dine_in' && reopenedOrder.tableNumber) {
        const matchedTbl = tables.find((t) => t.tableNumber === reopenedOrder.tableNumber);
        if (matchedTbl) setSelectedTableId(matchedTbl.id);
        if (reopenedOrder.guestCount) setGuestCount(reopenedOrder.guestCount);
      }
      setPaymentMethod(reopenedOrder.paymentMethod);
      const computedPct =
        reopenedOrder.subtotal > 0 && (reopenedOrder.discountAmount || 0) > 0
          ? Math.min(100, Math.round((reopenedOrder.discountAmount / reopenedOrder.subtotal) * 100))
          : 0;
      setDiscountPercent(computedPct);
      if (computedPct > 0) {
        grantManagerDiscountUnlock();
      }
      setIsEditingPrintedOrder(true);
      setEditingOrderNumber(reopenedOrder.orderNumber);
      if (onClearReopenedOrder) onClearReopenedOrder();
    }
  }, [reopenedOrder, onClearReopenedOrder, tables]);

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
        setCart((prev) => {
          let next = [...prev];
          for (const item of customer.lastOrderItems || []) {
            const matchedProduct = products.find((p) => p.id === item.product.id) || item.product;
            next = addItemToCart(next, matchedProduct, item.quantity, {
              businessType,
              activeSalonStylist,
            });
          }
          return next;
        });
      }
      if (onClearPreselectedDeliveryCustomer) onClearPreselectedDeliveryCustomer();
    }
  }, [preselectedDeliveryCustomer, onClearPreselectedDeliveryCustomer, defaultDeliveryFee, products, businessType]);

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
      setCheckoutError(null);
      setCart((prev) =>
        addItemToCart(prev, scannedProduct, 1, {
          businessType,
          activeSalonStylist,
        })
      );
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
  const categoryLabels = React.useMemo(
    () => getSectorCategoryLabels(businessType, salonGenderMode),
    [businessType, salonGenderMode]
  );

  const allCategories = React.useMemo(
    () => resolveResolvedCategories(modeProducts, categoryLabels, customCategories),
    [modeProducts, categoryLabels, customCategories]
  );
  const categories = allCategories;

  const barcodeIndex = React.useMemo(() => createBarcodeIndex(products), [products]);

  const filteredProducts = React.useMemo(
    () => searchCatalogFast(modeProducts, searchQuery, selectedCategory, selectedVirtualBrandId),
    [modeProducts, searchQuery, selectedCategory, selectedVirtualBrandId]
  );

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

  const addToCart = (
    product: Product,
    customQty: number = 1,
    options?: { variant?: ProductVariant; modifiers?: CartItemSelectedModifier[] }
  ) => {
    if (product.stock <= 0) return;
    try {
      navigator.vibrate?.(12);
    } catch {}
    setCart((prev) =>
      addItemToCart(prev, product, customQty, {
        variant: options?.variant,
        modifiers: options?.modifiers,
        businessType,
        activeSalonStylist,
      })
    );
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
    setCart((prev) => updateCartLineQuantity(prev, lineKey, delta));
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
          setCart((prev) => setCartLineExactQuantity(prev, lineKey, exactQty));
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

    setCart((prev) => setCartLineExactQuantity(prev, lineKey, exactQty));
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
          setCart((prev) => removeCartLine(prev, lineKey));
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

    setCart((prev) => removeCartLine(prev, lineKey));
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

  const rawExchangeCreditAmount = Math.max(0, roundMoney(exchangeCredit?.amount || 0));
  const loyaltyOnlyFinancials = calculateCartFinancials({
    cart,
    discountPercent,
    redeemedCashbackEgp,
    taxRatePercent,
    taxPricingMode: receiptSettings?.taxPricingMode,
    serviceChargePercent: receiptSettings?.serviceChargePercent,
    enableServiceCharge: receiptSettings?.enableServiceCharge,
    orderType,
    deliveryFee,
  });
  const effectiveLoyaltyCashbackDiscount = loyaltyOnlyFinancials.cashbackDiscountAmount;
  // OWNER DECISION (switchable cap): off by default ("no limit"). When the owner switches
  // "store credit limit" on, the credit may only pay up to N% of the invoice subtotal. The cap is
  // applied to the amount handed to the cart maths, so a capped credit simply pays less.
  const storeCreditCapPercent = Number(permissions?.cashier?.maxStoreCreditPercent ?? 100);
  const isStoreCreditCapOn = permissions?.cashier?.enforceMaxStoreCredit === true;
  const cappedExchangeCreditAmount =
    isStoreCreditCapOn && storeCreditCapPercent < 100
      ? Math.min(
          rawExchangeCreditAmount,
          Math.max(0, roundMoney((loyaltyOnlyFinancials.subtotal * storeCreditCapPercent) / 100))
        )
      : rawExchangeCreditAmount;

  const cartFinancials = calculateCartFinancials({
    cart,
    discountPercent,
    redeemedCashbackEgp: addMoney(effectiveLoyaltyCashbackDiscount, cappedExchangeCreditAmount),
    taxRatePercent,
    taxPricingMode: receiptSettings?.taxPricingMode,
    serviceChargePercent: receiptSettings?.serviceChargePercent,
    enableServiceCharge: receiptSettings?.enableServiceCharge,
    orderType,
    deliveryFee,
  });
  const {
    subtotal,
    safeDiscountPercent,
    percentageDiscountAmount,
    cashbackDiscountAmount: combinedCreditDiscount,
    discountAmount,
    taxAmount,
    deliveryAmount,
    total,
  } = cartFinancials;
  const effectiveCashbackDiscount = effectiveLoyaltyCashbackDiscount;
  const effectiveExchangeCreditDiscount = Math.max(
    0,
    subtractMoney(combinedCreditDiscount, effectiveLoyaltyCashbackDiscount)
  );


  const matchedLoyaltyCustomer =
    loyaltyCustomers.find(
      (customer) => customerPhone.trim().length >= 6 && customer.phone.includes(customerPhone.trim())
    ) ||
    loyaltyCustomers.find(
      (customer) => customerName.trim().length >= 3 && customer.name === customerName.trim()
    );
  const availableCustomerCashbackEgp = matchedLoyaltyCustomer
    ? roundMoney(matchedLoyaltyCustomer.points / 10)
    : 0;
  const earnedPointsThisOrder = Math.max(0, Math.floor(total));

  let driverCommission = 0;
  if (orderType === 'delivery' && selectedDriver) {
    if (selectedDriver.commissionType === 'fixed_per_order') {
      driverCommission = selectedDriver.commissionValue;
    } else if (selectedDriver.commissionType === 'percent_of_fee') {
      driverCommission = percentOfMoney(deliveryFee, selectedDriver.commissionValue);
    }
  }
  const storeFeeShare = Math.max(0, subtractMoney(deliveryFee, driverCommission));

  const hasCashInput = cashTendered.trim() !== '';
  const parsedCashTendered = hasCashInput ? parseFloat(cashTendered) : total;
  const cashBreakdown = calculateCashChange(
    total,
    hasCashInput ? parseFloat(cashTendered) : null
  );
  const isCashUnderpaid = paymentMethod === 'cash' && hasCashInput && cashBreakdown.isUnderpaid;
  const cashShortfall = isCashUnderpaid ? cashBreakdown.shortfall : 0;
  const cashChange =
    paymentMethod === 'cash' && !isCashUnderpaid && hasCashInput ? cashBreakdown.change : 0;

  const splitBreakdown = calculateSplitPayment(total, parseFloat(splitCashInput) || 0);
  const parsedSplitCash = splitBreakdown.cashAmount;
  const isSplitValid = paymentMethod === 'split' && splitBreakdown.isValid;
  const calculatedSplitCard = isSplitValid ? splitBreakdown.cardAmount : 0;

  const creditBreakdown = calculateCreditDue(total, parseFloat(creditPaidNowInput) || 0);
  const parsedCreditPaidNow = creditBreakdown.paidNow;
  const isCreditAmountValid = paymentMethod === 'credit' && creditBreakdown.isValid;
  const creditRemainingDebt = isCreditAmountValid ? creditBreakdown.creditDue : 0;
  const isCreditCustomerValid =
    customerName.trim().length >= 2 && customerPhone.trim().length >= 8;

  const canProceedToCheckout =
    cart.length > 0 &&
    (total > 0 || (effectiveExchangeCreditDiscount > 0 && total === 0)) &&
    (paymentMethod === 'cash'
      ? !isCashUnderpaid
      : paymentMethod === 'split'
      ? isSplitValid
      : paymentMethod === 'credit'
      ? isCreditAmountValid && isCreditCustomerValid
      : true);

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
          grantManagerDiscountUnlock();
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
      customerPhone: customerPhone || undefined,
      customerAddress: customerAddress || undefined,
      discountPercent: discountPercent > 0 ? discountPercent : undefined,
      redeemedCashbackEgp: redeemedCashbackEgp > 0 ? redeemedCashbackEgp : undefined,
      activeComboBadge: activeComboBadge || undefined,
      paymentMethod,
      total,
    };
    setHeldOrders((prev) => [held, ...prev]);
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setDiscountPercent(0);
    setRedeemedCashbackEgp(0);
    setActiveComboBadge('');
    setDiscountUnlockExpiresAt(0);
    setCashTendered('');
  };

  const handleRestoreHeldOrder = (held: HeldCartOrder) => {
    setCart(held.items);
    setOrderType(held.orderType);
    setCustomerName(held.customerName || '');
    setCustomerPhone(held.customerPhone || '');
    setCustomerAddress(held.customerAddress || '');
    setDiscountPercent(held.discountPercent || 0);
    setDiscountUnlockExpiresAt(
      held.discountPercent && held.discountPercent > 0 ? Date.now() + DISCOUNT_UNLOCK_TTL_MS : 0
    );
    setRedeemedCashbackEgp(held.redeemedCashbackEgp || 0);
    setActiveComboBadge(held.activeComboBadge || '');
    if (held.paymentMethod) setPaymentMethod(held.paymentMethod);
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

  const isFinalizingOrderRef = useRef(false);

  const finalizeOrderCreation = (overridePaymentMethod?: Order['paymentMethod']) => {
    if (isFinalizingOrderRef.current || cart.length === 0) return;
    isFinalizingOrderRef.current = true;
    setCheckoutError(null);

    try {
      const effectivePaymentMethod = overridePaymentMethod || paymentMethod;
      const resolvedOrderBranch =
        orderType === 'delivery' && deliveryTargetBranch
          ? deliveryTargetBranch
          : currentBranch.name;
      const resolvedBranchObj =
        orderType === 'delivery' && deliveryTargetBranch
          ? branches.find((b) => b.name === deliveryTargetBranch) || currentBranch
          : currentBranch;

      // A manager-unlocked discount/price override pays for ONE invoice only (audit H-02).
      const managerUnlockTicket =
        userRole !== 'admin' && userRole !== 'manager' && isDiscountUnlockedByManager;
      const saleResult = executeAtomicSale({
        isLicenseActivated,
        products,
        existingInvoices: orders,
        editingOrderNumber,
        cart,
        branchName: resolvedOrderBranch,
        branchId: resolvedBranchObj.id,
        taxNumber: resolvedBranchObj.taxNumber || currentBranch.taxNumber,
        cashierName,
        orderType,
        paymentMethod: effectivePaymentMethod,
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
        discountPercent: safeDiscountPercent,
        cashbackDiscount: combinedCreditDiscount,
        exchangeCreditOffset: effectiveExchangeCreditDiscount,
        taxRatePercent,
        receiptSettings,
        cashTenderedRaw:
          effectivePaymentMethod === 'cash' && (!overridePaymentMethod || overridePaymentMethod === 'cash')
            ? cashTendered
            : '',
        splitCashRaw: splitCashInput,
        creditPaidNowRaw: creditPaidNowInput,
        aggregatorPlatform: orderType === 'delivery' ? selectedAggregator : undefined,
        aggregatorOrderReference:
          orderType === 'delivery' && aggregatorOrderRef ? aggregatorOrderRef.trim() : undefined,
        virtualBrandId: selectedVirtualBrandId !== 'all' ? selectedVirtualBrandId : undefined,
        userRole,
        maxDiscountPercent: maxDiscountAllowed,
        enforceMaxDiscount: permissions?.cashier?.enforceMaxDiscount,
        // A cashier only gets a discount when the owner switched it on for them (audit M-03).
        allowDiscount:
          userRole !== 'cashier' ||
          Boolean(permissions?.cashier?.allowDiscount) ||
          managerUnlockTicket,
        maxStoreCreditPercent: storeCreditCapPercent,
        enforceMaxStoreCredit: permissions?.cashier?.enforceMaxStoreCredit,
        allowSellBelowCost:
          userRole === 'admin' || userRole === 'manager' || managerUnlockTicket,
        recipes,
        businessType,
        salonGenderMode,
      });

      if (!saleResult.ok || !saleResult.invoice) {
        // ACCOUNTING (audit M-13): the in-memory re-entrancy lock only guards THIS tab. A second
        // tab (or a retry after a page reload) could re-ring the same cart, because the cart
        // count and stock were read before the previous write landed. A rung invoice id is now
        // claimed on disk before anything else happens — one payment, one document, forever.
        if (saleResult.busy) {
          setCheckoutError(
            'جاري اعتماد فاتورة أخرى على هذا الجهاز — انتظر ثانية واحدة ثم أعد المحاولة.'
          );
          return;
        }
        setCheckoutError(saleResult.errorMessage || 'تعذر إتمام عملية البيع. تحقق من البيانات والمخزون.');
        return;
      }

      const newOrder = saleResult.invoice;
      if (!claimFinalizedInvoiceId(newOrder.id)) {
        setCheckoutError(
          'هذه الفاتورة سُجّلت بالفعل على هذا الجهاز — تم إيقاف الاعتماد المكرر لحماية الحساب.'
        );
        return;
      }
      // CONSISTENCY (audit H-06): an invoice number used to be the only identity of an order, so
      // two terminals (or a re-opened invoice after a reinstall) could write over each other's
      // record when the cloud merged by identity. The sale already produced a unique invoice id;
      // editing an existing invoice must reuse the id of the record actually being edited.
      const editedSourceOrder = editingOrderNumber
        ? orders?.find((o) => o.orderNumber === editingOrderNumber)
        : undefined;
      const orderForCommit: typeof newOrder = editedSourceOrder
        ? { ...newOrder, id: editedSourceOrder.id }
        : newOrder;
      const parentCommitResult = onOrderCompleted(orderForCommit, saleResult.nextProducts);
      if (parentCommitResult && parentCommitResult.ok === false) {
        // The invoice never reached the ledger, so release the id and let the cashier retry.
        releaseFinalizedInvoiceIdClaim(newOrder.id);
        setCheckoutError(
          parentCommitResult.errorMessage || 'لم يتم اعتماد الفاتورة — تم الإبقاء على السلة كما هي.'
        );
        return;
      }

      if (activeQrOrderId) {
        updateQrSelfOrderStatus(activeQrOrderId, 'completed', {
          linkedOrderNumber: newOrder.orderNumber,
          businessType,
          salonGenderMode: propSalonGenderMode,
        });
        setActiveQrOrderId(null);
      }

      if (discountAmount > 0 && emitAuditLog) {
        emitAuditLog({
          actionType: 'discount_applied',
          title: `تطبيق خصم ${safeDiscountPercent}% على فاتورة ${newOrder.orderNumber}`,
          details: `قيمة الخصم: ${discountAmount.toFixed(2)} ج.م من أصل ${subtotal.toFixed(2)} ج.م`,
          reason: 'خصم معتمد على الفاتورة',
          cashierName,
          approvedBy: userRole === 'admin' ? 'المالك' : 'المدير (PIN)',
          orderNumber: newOrder.orderNumber,
          amountImpact: discountAmount,
        });
      }

      const pointsRedeemed = Math.round(effectiveLoyaltyCashbackDiscount * 10);
      if (matchedLoyaltyCustomer) {
        setLoyaltyCustomers((prev) =>
          prev.map((customer) => {
            if (customer.id !== matchedLoyaltyCustomer.id) return customer;
            const nextPoints = Math.max(0, customer.points - pointsRedeemed + earnedPointsThisOrder);
            const nextSpent = addMoney(customer.totalSpent, total);
            return {
              ...customer,
              points: nextPoints,
              totalSpent: nextSpent,
              visitsCount: customer.visitsCount + 1,
              tier: nextSpent >= 3500 ? 'platinum' : nextSpent >= 1500 ? 'gold' : 'silver',
            };
          })
        );
      } else if (customerName.trim() && customerPhone.trim().length >= 8) {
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

      setCart([]);
      setCashTendered('');
      setSplitCashInput('');
      setCreditPaidNowInput('0');
      setDiscountPercent(0);
      setRedeemedCashbackEgp(0);
      if (effectiveExchangeCreditDiscount > 0) {
        // The credit was really spent on this invoice: keep the ledger honest so the remaining
        // balance stays traceable to the invoices that released it.
        consumeExchangeCredit(effectiveExchangeCreditDiscount);
      }
      setActiveComboBadge('');
      setPromoCode('');
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      setExpandedItemProductId(null);
      setShowCustomerPanel(false);
      setShowDiscountPanel(false);
      setDiscountUnlockExpiresAt(0);
      setIsEditingPrintedOrder(false);
      setEditingOrderNumber(null);
      setMobilePosTab('catalog');
    } finally {
      // Release immediately: the guard only has to cover the synchronous commit, and the
      // artificial 400ms window used to reject a fast, legitimate next sale.
      isFinalizingOrderRef.current = false;
    }
  };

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
    setCheckoutError(null);
    const selectedTableObj = tables.find((table) => table.id === selectedTableId);
    // The manager ticket (if any) is spent on this split invoice as well (audit H-02).
    const managerUnlockTicket =
      userRole !== 'admin' && userRole !== 'manager' && isDiscountUnlockedByManager;
    const splitResult = executeSplitItemsSale({
      isLicenseActivated,
      products,
      existingInvoices: orders,
      paidItems,
      branchName: currentBranch.name,
      branchId: currentBranch.id,
      taxNumber: currentBranch.taxNumber,
      cashierName,
      orderType,
      paymentMethod: splitPayMethod,
      tableNumber: orderType === 'dine_in' ? selectedTableObj?.tableNumber || 'T1' : undefined,
      guestCount: orderType === 'dine_in' ? guestCount : undefined,
      customerName: customerName.trim()
        ? `${customerName.trim()} (تقسيم فاتورة)`
        : 'عميل (تقسيم فاتورة بالأصناف)',
      customerPhone: customerPhone.trim() || undefined,
      discountPercent,
      taxRatePercent,
      receiptSettings,
      paidAmount: splitPaidAmt,
      changeAmount: splitChangeAmt,
      recipes,
      businessType,
      salonGenderMode,
      userRole,
      maxDiscountPercent: maxDiscountAllowed,
      enforceMaxDiscount: permissions?.cashier?.enforceMaxDiscount,
      allowDiscount:
        userRole !== 'cashier' || Boolean(permissions?.cashier?.allowDiscount) || managerUnlockTicket,
    });

    if (!splitResult.ok || !splitResult.invoice) {
      setCheckoutError(splitResult.errorMessage || 'تعذر إتمام دفع الجزء المقسوم.');
      return;
    }

    const parentCommitResult = onOrderCompleted(splitResult.invoice, splitResult.nextProducts);
    if (parentCommitResult && parentCommitResult.ok === false) {
      setCheckoutError(parentCommitResult.errorMessage || 'لم يتم اعتماد الفاتورة المقسومة.');
      return;
    }

    setCart((prevCart) => {
      const updated: CartItem[] = [];
      for (const cartItem of prevCart) {
        const itemKey = getCartItemLineKey(cartItem);
        const paidMatch = paidItems.find((paidLine) => getCartItemLineKey(paidLine) === itemKey);
        if (!paidMatch) {
          updated.push(cartItem);
        } else {
          const remainingQty = roundQuantity(cartItem.quantity - paidMatch.quantity);
          if (remainingQty > 0) {
            updated.push({ ...cartItem, quantity: remainingQty });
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
    if (cart.length === 0 || (total <= 0 && effectiveExchangeCreditDiscount <= 0)) return;
    if (isCashUnderpaid) return;
    try {
      navigator.vibrate?.([20, 30]);
    } catch {}
    setPaymentMethod('cash');
    finalizeOrderCreation('cash');
  };

  // Instant Fast Card Payment (F4): One-Touch immediate card/bank checkout
  const handleFastCard = () => {
    if (cart.length === 0 || (total <= 0 && effectiveExchangeCreditDiscount <= 0)) return;
    try {
      navigator.vibrate?.([20, 30]);
    } catch {}
    setPaymentMethod('card');
    setCashTendered('');
    finalizeOrderCreation('card');
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && searchQuery.trim().length > 0) {
      const rawCode = searchQuery.trim();
      const scaleMatch = parseScaleBarcodeEan13Fast(rawCode, products, barcodeIndex);
      if (scaleMatch) {
        event.preventDefault();
        addToCart(scaleMatch.scaledProduct);
        showScanFeedback('success', `تمت إضافة: ${scaleMatch.scaledProduct.nameEg}`);
        setSearchQuery('');
        searchInputRef.current?.focus();
        return;
      }
      const exactProduct = findProductByBarcodeOrSku(rawCode, products, barcodeIndex);
      if (exactProduct) {
        event.preventDefault();
        handleProductTileActivate(exactProduct);
        showScanFeedback('success', `تمت إضافة: ${exactProduct.nameEg}`);
        setSearchQuery('');
        searchInputRef.current?.focus();
        return;
      }
      if (/^\d{4,}$/.test(rawCode)) {
        event.preventDefault();
        showScanFeedback('error', `صنف غير معرف — الباركود (${rawCode}) غير مسجل في قائمة الأصناف`);
        setSearchQuery('');
      }
    }
  };

  useBarcodeScanner({
    onScan: (scannedCode) => {
      const isFocusedInSearch =
        typeof document !== 'undefined' && document.activeElement === searchInputRef.current;

      const scaleMatch = parseScaleBarcodeEan13Fast(scannedCode, products, barcodeIndex);
      if (scaleMatch) {
        addToCart(scaleMatch.scaledProduct);
        showScanFeedback('success', `تم مسح الباركود: ${scaleMatch.scaledProduct.nameEg}`);
        if (isFocusedInSearch) setSearchQuery('');
        return;
      }
      const matched = findProductByBarcodeOrSku(scannedCode, products, barcodeIndex);
      if (matched) {
        handleProductTileActivate(matched);
        showScanFeedback('success', `تم مسح الباركود: ${matched.nameEg}`);
        if (isFocusedInSearch) setSearchQuery('');
        return;
      }
      showScanFeedback('error', `صنف غير معرف — الباركود (${scannedCode}) غير مسجل في قائمة الأصناف`);
      if (isFocusedInSearch) setSearchQuery('');
    },
  });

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

  const searchBarPlaceholder = isEn
    ? 'Search product, SKU, or scan barcode directly (F1)...'
    : businessType === 'gym_fitness'
    ? 'ابحث باسم الاشتراك أو المكمل الغذائي أو امسح الباركود (F1)...'
    : businessType === 'electrical_hardware'
    ? 'ابحث باسم الكابل أو الإضاءة أو الكود أو امسح الباركود (F1)...'
    : businessType === 'bookstore_stationary'
    ? 'ابحث باسم الكتاب أو الأدوات أو امسح الباركود (F1)...'
    : businessType === 'perfumery'
    ? 'ابحث باسم العطر أو الزيت أو كود التركيبة أو امسح الباركود (F1)...'
    : businessType === 'produce_market'
    ? 'ابحث باسم الخضار أو الفاكهة أو امسح باركود الميزان (F1)...'
    : businessType === 'patisserie_sweets'
    ? 'ابحث باسم الحلوى أو التورتة أو امسح باركود الميزان (F1)...'
    : businessType === 'beauty_salon'
    ? 'ابحث باسم الجلسة أو الباقة...'
    : 'ابحث بالاسم أو الكود أو امسح الباركود مباشرة بجهاز السكانر (F1)...';

  const hasSpecialSectorHub =
    businessType === 'patisserie_sweets' ||
    businessType === 'gym_fitness' ||
    businessType === 'electrical_hardware' ||
    businessType === 'bookstore_stationary' ||
    businessType === 'perfumery' ||
    businessType === 'general_commercial';

  const handleOpenRefundModal = () => {
    const visibleOrders = getVisibleInvoicesForRole(orders, userRole, cashierName);
    const openRefundModal = () => {
      setRefundQuantities({ 0: 1 });
      setRefundSuccessMsg('');
      setRefundOrderSearch('');
      setSelectedRefundOrderId(lastOrder?.id || visibleOrders[0]?.id || '');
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
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 min-w-0 gap-2 overflow-hidden">
      {/* Mobile-Only Segmented Top Switcher (Catalog vs Cart) */}
      <div className="lg:hidden shrink-0 md3-segmented w-full">
        <button
          type="button"
          onClick={() => setMobilePosTab('catalog')}
          className={`flex-1 h-9 ${mobilePosTab === 'catalog' ? 'is-active' : ''}`}
        >
          <LayoutGrid className="h-4 w-4" />
          <span>{isEn ? 'Products & Menu' : 'قائمة المنتجات'}</span>
        </button>
        <button
          type="button"
          onClick={() => setMobilePosTab('cart')}
          className={`flex-1 h-9 ${mobilePosTab === 'cart' ? 'is-active' : ''}`}
        >
          <ShoppingCart className="h-4 w-4" />
          <span>{isEn ? 'Order Cart' : 'سلة البيع'}</span>
          {cart.length > 0 && (
            <span className="rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] px-2 py-0.5 text-[11px] font-bold font-mono tabular-nums">
              {cart.reduce((s, i) => s + i.quantity, 0)}
            </span>
          )}
        </button>
      </div>

      {/* TOP FULL-WIDTH M3 SEARCH & QUICK COMMAND BAR */}
      <div
        className={`shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-2 space-y-2 shadow-xs ${
          mobilePosTab === 'cart' ? 'hidden lg:block' : ''
        }`}
      >
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={searchBarPlaceholder}
              className="w-full h-10 sm:h-11 rounded-full pr-10 pl-32 text-xs sm:text-sm font-bold focus:outline-none"
            />
            <div className="absolute left-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="h-8 w-8 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-error)] dark:hover:text-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error-container)]/50 cursor-pointer"
                  aria-label="مسح البحث"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              {businessType !== 'beauty_salon' && (
                <button
                  type="button"
                  onClick={onOpenBarcodeScanner}
                  title={isEn ? 'Scan barcode or scale item' : 'مسح باركود الصنف أو الميزان'}
                  className="h-8 sm:h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-xs font-bold text-[var(--md-sys-color-on-primary)] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Scan className="h-4 w-4" />
                  <span>{isEn ? 'Barcode' : 'باركود'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0 max-w-full">
            <button
              type="button"
              onClick={() => setIsQrOrdersModalOpen(true)}
              className={`h-10 sm:h-11 px-3.5 rounded-full border text-xs font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
                pendingQrCount > 0
                  ? 'bg-[var(--md-sys-color-primary)] text-white border-[var(--md-sys-color-primary)] shadow-sm animate-pulse'
                  : 'bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
              }`}
              title={isEn ? 'Live QR Self-Orders' : 'طلبات QR الذاتية من الطاولات'}
            >
              <QrCode className={`h-4 w-4 shrink-0 ${pendingQrCount > 0 ? 'text-white' : 'text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]'}`} />
              <span className="font-mono tabular-nums">
                {isEn ? `QR Orders (${activeQrQueue.length})` : `طلبات QR (${activeQrQueue.length})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowHeldOrdersModal(true)}
              className={`h-10 sm:h-11 px-3.5 rounded-full border text-xs font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
                heldOrders.length > 0
                  ? 'bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/40 border-[var(--md-sys-color-on-tertiary-container)] dark:border-[var(--md-sys-color-on-tertiary-container)]/60 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] hover:bg-[var(--md-sys-color-tertiary-container)] dark:hover:bg-[var(--md-sys-color-tertiary-container)]/50'
                  : 'bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              <PauseCircle className="h-4 w-4 shrink-0 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]" />
              <span className="font-mono tabular-nums">
                {isEn ? `Held (${heldOrders.length})` : `المعلقة (${heldOrders.length})`}
              </span>
            </button>

            {businessType !== 'beauty_salon' && (
              <button
                type="button"
                onClick={handleOpenRefundModal}
                className="h-10 sm:h-11 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold text-[var(--md-sys-color-on-surface)] whitespace-nowrap transition-colors cursor-pointer shrink-0 flex items-center gap-1.5"
                title={isEn ? 'Refund / Return' : 'استرجاع جزئي أو استبدال'}
              >
                <RotateCcw className="h-4 w-4 shrink-0 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]" />
                <span>{isEn ? 'Refund' : 'مرتجع'}</span>
              </button>
            )}

            {(userRole === 'admin' || userRole === 'manager') && (
              <button
                type="button"
                onClick={() => setIsLocalXReportOpen(true)}
                className="h-10 sm:h-11 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold text-[var(--md-sys-color-on-surface)] whitespace-nowrap transition-colors cursor-pointer shrink-0 flex items-center gap-1.5"
                title={isEn ? 'X-Report' : 'تقرير X للوردية'}
              >
                <Receipt className="h-4 w-4 shrink-0 text-[var(--md-sys-color-on-surface-variant)]" />
                <span>{isEn ? 'X-Report' : 'تقرير X'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                playCashDrawerKickSound();
                setDrawerKickToast('تم إرسال نبضة فتح درج النقدية بنجاح (F12)');
                setTimeout(() => setDrawerKickToast(''), 3500);
              }}
              className="h-10 sm:h-11 px-3.5 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold text-[var(--md-sys-color-on-surface)] whitespace-nowrap transition-colors cursor-pointer shrink-0 flex items-center gap-1.5"
              title={isEn ? 'Open Cash Drawer (F12)' : 'فتح درج النقدية (F12)'}
            >
              <Coins className="h-4 w-4 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] shrink-0" />
              <span>{isEn ? 'Drawer' : 'الدرج'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsMoreToolsOpen((prev) => !prev)}
              className={`h-10 sm:h-11 px-3.5 rounded-full border text-xs font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
                isMoreToolsOpen
                  ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                  : 'bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
              }`}
              title="أدوات وعمليات إضافية"
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              <span>{isEn ? 'More' : 'العمليات'}</span>
            </button>
          </div>
        </div>

        {/* Live Barcode Scan / Cash Drawer Feedback Banner */}
        {scanFeedback && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-between border ${
              scanFeedback.type === 'success'
                ? 'bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/40 border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)]'
                : 'bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/40 border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]'
            }`}
          >
            <div className="flex items-center gap-2">
              {scanFeedback.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] shrink-0" />
              )}
              <span>{scanFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setScanFeedback(null)}
              className="text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer p-1"
              aria-label="إغلاق التنبيه"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {checkoutError && (
          <div className="rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-between border bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/40 border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] shrink-0" />
              <span>{checkoutError}</span>
            </div>
            <button
              type="button"
              onClick={() => setCheckoutError(null)}
              className="text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] hover:text-[var(--md-sys-color-error)] cursor-pointer p-1"
              aria-label="إغلاق تنبيه الفاتورة"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {drawerKickToast && (
          <div className="rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] px-4 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Coins className="h-4 w-4" />
              <span>{drawerKickToast}</span>
            </div>
            <span className="text-xs bg-white/20 px-2.5 py-0.5 rounded-full font-bold">
              الدرج
            </span>
          </div>
        )}
      </div>

      {/* Operations & Quick Tools Modal */}
      {isMoreToolsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
          onClick={() => setIsMoreToolsOpen(false)}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="أدوات وعمليات الكاشير السريعة"
            className="w-full max-w-sm rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] p-4 shadow-2xl space-y-2.5 text-right"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--md-sys-color-outline-variant)] pb-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                <SlidersHorizontal className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
                <span>أدوات وعمليات الكاشير</span>
              </div>
              <button
                type="button"
                onClick={() => setIsMoreToolsOpen(false)}
                aria-label="إغلاق"
                className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-[70vh] overflow-y-auto">
              <button
                type="button"
                onClick={() => {
                  setIsMoreToolsOpen(false);
                  setIsTouchModeLarge((prev) => !prev);
                }}
                className={`w-full flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-xs font-bold transition cursor-pointer ${
                  isTouchModeLarge
                    ? 'bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/40 border-[var(--md-sys-color-on-tertiary-container)] dark:border-[var(--md-sys-color-on-tertiary-container)]/60 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]'
                    : 'bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <div className="h-9 w-9 rounded-xl bg-[var(--hesba-warn)] text-white flex items-center justify-center shrink-0">
                  <Monitor className="h-4 w-4" />
                </div>
                <div className="text-right">
                  <div className="font-bold">
                    {isTouchModeLarge ? 'إيقاف وضع اللمس الكبير' : 'تكبير بطاقات الأصناف للمس'}
                  </div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                    تكبير أزرار الأصناف للشاشات اللمسية
                  </div>
                </div>
              </button>

              {hasSpecialSectorHub && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreToolsOpen(false);
                    setIsSpecialHubOpen((prev) => !prev);
                  }}
                  className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
                >
                  <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center shrink-0">
                    <SlidersHorizontal className="h-4 w-4" />
                  </div>
                  <div className="text-right">
                    <div className="font-bold">
                      {isSpecialHubOpen ? 'إخفاء أدوات النشاط التخصصي' : 'عرض أدوات النشاط التخصصي'}
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                      الخدمات والأدوات المخصصة للنشاط الحالي
                    </div>
                  </div>
                </button>
              )}

              {businessType !== 'beauty_salon' && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreToolsOpen(false);
                    setComboLoyaltyInitialTab('combos');
                    setIsComboLoyaltyOpen(true);
                  }}
                  className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
                >
                  <div className="h-9 w-9 rounded-xl bg-[var(--hesba-warn)] text-white flex items-center justify-center shrink-0">
                    <Flame className="h-4 w-4" />
                  </div>
                  <div className="text-right">
                    <div className="font-bold">عروض الكومبو التلقائية</div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                      باقات وعروض الخصم التلقائي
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
                  className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
                >
                  <div className="h-9 w-9 rounded-xl bg-[var(--hesba-warn)] text-white flex items-center justify-center shrink-0 font-mono font-bold text-xs tabular-nums">
                    86
                  </div>
                  <div className="text-right">
                    <div className="font-bold">
                      {is86ManageMode ? 'إنهاء وضع إيقاف الأصناف' : 'إيقاف صنف نفد اليوم مؤقتاً'}
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                      تعطيل أو إعادة تفعيل بيع صنف مؤقتاً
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
                className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
              >
                <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/60 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] flex items-center justify-center shrink-0">
                  <Wallet className="h-4 w-4" />
                </div>
                <div className="text-right">
                  <div className="font-bold">صرف نثرية من الدرج</div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                    سحب مصروف نقدي أثناء الوردية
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
                className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
              >
                <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/60 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] flex items-center justify-center shrink-0">
                  <Coins className="h-4 w-4" />
                </div>
                <div className="text-right">
                  <div className="font-bold">محفظة نقاط الولاء</div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                    استعلام واستبدال نقاط العملاء
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsMoreToolsOpen(false);
                  setIsCdsOpen(true);
                }}
                className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
              >
                <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/60 text-[var(--md-sys-color-on-surface-variant)] dark:text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center shrink-0">
                  <Monitor className="h-4 w-4" />
                </div>
                <div className="text-right">
                  <div className="font-bold">شاشة عرض العميل (CDS)</div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                    عرض تفاصيل الطلب والـ QR للعميل
                  </div>
                </div>
              </button>

              {lastOrder && onPreviewLastOrder && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreToolsOpen(false);
                    onPreviewLastOrder(lastOrder);
                  }}
                  className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] dark:border-[var(--md-sys-color-outline-variant)]/60 bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/40 hover:bg-[var(--md-sys-color-secondary-container)] dark:hover:bg-[var(--md-sys-color-secondary-container)]/40 px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
                >
                  <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/60 text-[var(--md-sys-color-on-surface-variant)] dark:text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center shrink-0">
                    <Receipt className="h-4 w-4" />
                  </div>
                  <div className="text-right">
                    <div className="font-bold">
                      معاينة / واتساب آخر بون ({lastOrder.orderNumber})
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                      عرض تفاصيل البون أو إرساله واتساب للعميل
                    </div>
                  </div>
                </button>
              )}

              {lastOrder && onReprintOrder && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreToolsOpen(false);
                    onReprintOrder(lastOrder);
                  }}
                  className="w-full flex items-center gap-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition cursor-pointer"
                >
                  <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/60 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0">
                    <Printer className="h-4 w-4" />
                  </div>
                  <div className="text-right">
                    <div className="font-bold">
                      إعادة طباعة آخر بون ({lastOrder.orderNumber})
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                      طباعة نسخة مكررة بموافقة المدير
                    </div>
                  </div>
                </button>
              )}

              {canManageProducts && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreToolsOpen(false);
                    setEditingPosProduct(null);
                    setIsQuickAddOpen(true);
                  }}
                  className="w-full flex items-center gap-3 rounded-2xl bg-[var(--md-sys-color-primary-container)] hover:opacity-95 border border-[var(--md-sys-color-primary)]/30 px-3.5 py-3 text-xs font-bold text-[var(--md-sys-color-on-primary-container)] transition cursor-pointer"
                >
                  <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center shrink-0">
                    <Plus className="h-4 w-4 stroke-[2.5]" />
                  </div>
                  <div className="text-right">
                    <div className="font-bold">إضافة صنف جديد للمنيو</div>
                    <div className="text-[11px] opacity-85 font-medium">
                      إضافة صنف أو باركود جديد مباشرة
                    </div>
                  </div>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SPLIT POS WORKSPACE: Fixed Viewport Height Columns across all screen sizes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0 min-w-0 overflow-hidden">
      {/* LEFT SIDE (RTL الأخير): M3 Cart & Payment Ticket — العربة في أقصى اليسار حسب v2 */}
      <div
        id="pos-checkout-panel"
        className={`lg:order-2 lg:col-span-5 xl:col-span-4 md3-pos-cart-dock p-2.5 sm:p-3 flex flex-col gap-2 min-h-0 min-w-0 h-full overflow-hidden ${
          mobilePosTab === 'catalog' ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <Cart
          cart={cart}
          totalItemsCount={cart.reduce((sum, cartItem) => sum + cartItem.quantity, 0)}
          cashierName={cashierName}
          branchName={currentBranch.name}
          branches={branches}
          userRole={userRole}
          businessType={businessType}
          salonGenderMode={salonGenderMode}
          activeSalonStylist={activeSalonStylist}
          currency={currency}
          dialect={dialect}
          isEnglish={isEn}
          isEditingPrintedOrder={isEditingPrintedOrder}
          editingOrderNumber={editingOrderNumber}
          orderType={orderType}
          onChangeOrderType={setOrderType}
          paymentMethod={paymentMethod}
          tables={tables}
          selectedTableId={selectedTableId}
          selectedTable={selectedTable}
          onSelectTableId={setSelectedTableId}
          guestCount={guestCount}
          onChangeGuestCount={setGuestCount}
          drivers={drivers}
          selectedDriverId={selectedDriverId}
          onSelectDriverId={setSelectedDriverId}
          deliveryFee={deliveryFee}
          defaultDeliveryFee={defaultDeliveryFee}
          onChangeDeliveryFee={setDeliveryFee}
          deliveryCustomers={deliveryCustomers}
          matchedDeliveryCustomer={matchedDeliveryCustomer}
          deliveryCustomerSuggestions={deliveryCustomerSuggestions}
          onSelectDeliveryCustomer={handleSelectDeliveryCustomer}
          onOpenDeliveryCrm={onOpenDeliveryCrm}
          canCashierViewCustomerDb={canCashierViewCustomerDb}
          canCashierAccessCallCenter={canCashierAccessCallCenter}
          deliveryTargetBranch={deliveryTargetBranch}
          onChangeDeliveryTargetBranch={setDeliveryTargetBranch}
          customerPhone={customerPhone}
          onChangeCustomerPhone={setCustomerPhone}
          customerName={customerName}
          onChangeCustomerName={setCustomerName}
          customerAddress={customerAddress}
          onChangeCustomerAddress={setCustomerAddress}
          onRepeatCustomerOrder={(items) =>
            setCart((prev) => {
              let next = [...prev];
              for (const item of items) {
                const matchedProduct = products.find((p) => p.id === item.product.id) || item.product;
                next = addItemToCart(next, matchedProduct, item.quantity, {
                  businessType,
                  activeSalonStylist,
                });
              }
              return next;
            })
          }
          expandedItemProductId={expandedItemProductId}
          onToggleExpandItem={setExpandedItemProductId}
          onUpdateQuantity={updateQuantity}
          onSetExactQuantity={setExactQuantity}
          onRemoveItem={removeFromCart}
          onClearEntireCart={handleClearEntireCart}
          onUpdateItemDetails={updateItemDetails}
          onAppendNoteTag={appendNoteTag}
          onAdjustSalonLinePrice={(lineKey, extraAmount) => {
            const canEditSalonPrice =
              userRole === 'admin' ||
              userRole === 'manager' ||
              Boolean(permissions?.cashier?.canEditPrices);
            if (!canEditSalonPrice) {
              setCheckoutError('لا تملك صلاحية تعديل أسعار الخدمات — يتطلب صلاحية تعديل الأسعار أو اعتماد المدير.');
              return;
            }
            setCart((prev) =>
              prev.map((cartLine) =>
                getCartItemLineKey(cartLine) === lineKey
                  ? {
                      ...cartLine,
                      appliedUnitPrice: Math.max(
                        0,
                        addMoney(getCartItemUnitPrice(cartLine), extraAmount)
                      ),
                    }
                  : cartLine
              )
            );
          }}
          showCustomerPanel={showCustomerPanel}
          onToggleCustomerPanel={() => {
            setShowCustomerPanel((prev) => !prev);
            setShowDiscountPanel(false);
          }}
          showDiscountPanel={showDiscountPanel}
          onOpenDiscountPanel={handleOpenDiscountPanel}
          isDiscountUnlockedByManager={isDiscountUnlockedByManager}
          discountPercent={discountPercent}
          maxDiscountAllowed={maxDiscountAllowed}
          onChangeDiscountPercent={setDiscountPercent}
          promoCode={promoCode}
          onChangePromoCode={setPromoCode}
          onApplyPromoCode={handleApplyPromo}
          loyaltyCustomers={loyaltyCustomers}
          matchedLoyaltyCustomer={matchedLoyaltyCustomer}
          availableCustomerCashbackEgp={availableCustomerCashbackEgp}
          earnedPointsThisOrder={earnedPointsThisOrder}
          redeemedCashbackEgp={redeemedCashbackEgp}
          onToggleRedeemCashback={() =>
            setRedeemedCashbackEgp((prev) => (prev > 0 ? 0 : availableCustomerCashbackEgp))
          }
          onOpenAllLoyaltyCustomers={() => {
            setComboLoyaltyInitialTab('loyalty');
            setIsComboLoyaltyOpen(true);
          }}
          onOpenSplitBillModal={() => setIsSplitBillModalOpen(true)}
          onHoldCurrentOrder={handleHoldCurrentOrder}
          isMobileCartTab={mobilePosTab === 'cart'}
          onReturnToCatalogMobile={() => setMobilePosTab('catalog')}
        />

        <Payment
          hasCartItems={cart.length > 0}
          totalItemsCount={cart.reduce((sum, cartItem) => sum + cartItem.quantity, 0)}
          subtotal={subtotal}
          safeDiscountPercent={safeDiscountPercent}
          percentageDiscountAmount={percentageDiscountAmount}
          effectiveCashbackDiscount={effectiveCashbackDiscount}
          exchangeCreditDiscount={effectiveExchangeCreditDiscount || rawExchangeCreditAmount}
          exchangeCreditSourceOrder={exchangeCredit?.sourceOrderNumber}
          onClearExchangeCredit={() => setExchangeCredit(null)}
          taxRatePercent={taxRatePercent}
          taxAmount={taxAmount}
          orderType={orderType}
          deliveryFee={deliveryAmount}
          invoiceTotal={total}
          activeComboBadge={activeComboBadge}
          onDismissComboBadge={() => setActiveComboBadge('')}
          paymentMethod={paymentMethod}
          onChangePaymentMethod={setPaymentMethod}
          showMorePaymentMethods={showMorePaymentMethods}
          onToggleMorePaymentMethods={() => setShowMorePaymentMethods((prev) => !prev)}
          cashTendered={cashTendered}
          onChangeCashTendered={setCashTendered}
          hasCashInput={hasCashInput}
          parsedCashTendered={parsedCashTendered}
          isCashUnderpaid={isCashUnderpaid}
          cashShortfall={cashShortfall}
          cashChange={cashChange}
          splitCashInput={splitCashInput}
          onChangeSplitCashInput={setSplitCashInput}
          isSplitValid={isSplitValid}
          calculatedSplitCard={calculatedSplitCard}
          creditPaidNowInput={creditPaidNowInput}
          onChangeCreditPaidNowInput={setCreditPaidNowInput}
          creditRemainingDebt={creditRemainingDebt}
          isCreditCustomerValid={isCreditCustomerValid}
          userRole={userRole}
          currency={currency}
          dialect={dialect}
          isEnglish={isEn}
          onFastCash={handleFastCash}
          onFastCard={handleFastCard}
          onCheckout={handleCheckout}
        />
      </div>

      {/* LEFT SIDE (RTL Col 2): Products Catalog & Categories Workspace (7-8 cols) */}
      <div className={`lg:order-1 lg:col-span-7 xl:col-span-8 flex flex-col gap-2 min-h-0 min-w-0 h-full overflow-hidden ${mobilePosTab === 'cart' ? 'hidden lg:flex' : 'flex'}`}>
        {isSpecialHubOpen &&
          hasSpecialSectorHub && (
          <div className="shrink-0 max-h-[45%] overflow-y-auto">
            <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] text-xs font-bold border border-[var(--md-sys-color-outline-variant)] mb-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
                <span>لوحة خدمات وأدوات النشاط التخصصي</span>
              </div>
              <button
                type="button"
                onClick={() => setIsSpecialHubOpen(false)}
                className="text-xs font-bold text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] hover:opacity-90 px-3 py-1.5 rounded-full hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error-container)]/40 cursor-pointer flex items-center gap-1 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
                <span>إغلاق اللوحة</span>
              </button>
            </div>

            <div className="mt-2 space-y-3">
              {businessType === 'patisserie_sweets' && (
                <PatisserieStudioHub
                  storeName={currentBranch.name}
                  products={products}
                  businessType={businessType}
                  salonGenderMode={salonGenderMode}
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
                      cost: 0, // تكلفة غير محسوبة بعد — لا تخمين صامت
                      costEstimated: true,
                      costSource: 'quick_item',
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
                    grantManagerDiscountUnlock();
                    setActiveComboBadge(`خصم المخبوزات المسائي التلقائي (-${discPct}%)`);
                  }}
                />
              )}

              {(businessType === 'gym_fitness' ||
                businessType === 'electrical_hardware' ||
                businessType === 'bookstore_stationary' ||
                businessType === 'perfumery' ||
                businessType === 'general_commercial') && (
                <GeneralCommercialHub
                  storeName={currentBranch.name}
                  products={products}
                  businessType={businessType}
                  salonGenderMode={salonGenderMode}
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
                      cost: 0, // تكلفة غير محسوبة بعد — لا تخمين صامت
                      costEstimated: true,
                      costSource: 'quick_item',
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
          </div>
        )}

        {businessType === 'beauty_salon' && (() => {
          const isEffectiveWomen = salonGenderMode === 'women_salon';
          const chairsList = isEffectiveWomen ? womenStylistChairs : menBarberChairs;
          const pendingBookingsCount = salonAppointments.filter((b) => {
            if (b.status === 'completed') return false;
            return b.genderSection === salonGenderMode;
          }).length;

          return (
            <div className="shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-2.5 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] shrink-0 ml-1 flex items-center gap-1.5">
                    <Scissors className={`h-4 w-4 ${isEffectiveWomen ? 'text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]' : 'text-[var(--md-sys-color-primary)]'}`} />
                    <span>{isEffectiveWomen ? 'المختصة:' : 'الكرسي:'}</span>
                  </span>
                  {chairsList.map((chair) => {
                    const isSelected = activeSalonStylist === chair.id;
                    return (
                      <button
                        key={chair.id}
                        type="button"
                        onClick={() => setActiveSalonStylist(chair.id)}
                        className={`h-9 px-3.5 rounded-full text-xs font-bold transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer border whitespace-nowrap ${
                          isSelected
                            ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-[var(--md-sys-color-primary)]/40'
                            : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                        }`}
                      >
                        <span>{chair.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsSalonBookingsModalOpen(true)}
                    className="h-9 px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-95"
                  >
                    <Calendar className="h-4 w-4" />
                    <span>
                      {salonGenderMode === 'men_barber'
                        ? 'حجوزات العرسان والعربون'
                        : 'حجوزات العرايس والعربون'}
                    </span>
                    {pendingBookingsCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-mono tabular-nums font-bold">
                        {pendingBookingsCount}
                      </span>
                    )}
                  </button>

                  {userRole === 'admin' && (
                    <button
                      type="button"
                      onClick={() => setIsSalonCommissionModalOpen(true)}
                      className="h-9 px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] whitespace-nowrap"
                    >
                      <Coins className="h-4 w-4 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]" />
                      <span>عمولات الكراسي</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        <ProductGrid
          products={filteredProducts}
          modeProductsCount={modeProducts.length}
          categories={categories}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          layoutMode={layoutMode}
          onLayoutModeChange={setLayoutMode}
          isTouchModeLarge={isTouchModeLarge}
          cart={cart}
          outOfStock86Map={outOfStock86Map}
          is86ManageMode={is86ManageMode}
          onToggle86ManageMode={() => setIs86ManageMode((prev) => !prev)}
          onToggleProduct86={toggleProduct86Status}
          onActivateProduct={handleProductTileActivate}
          onEditProductRequest={(product) => {
            setEditingPosProduct(product);
            setIsQuickAddOpen(true);
          }}
          onRestoreDefaultProducts={onRestoreDefaultProducts}
          businessType={businessType}
          userRole={userRole}
          currency={currency}
          dialect={dialect}
          isEnglish={isEn}
          fallbackImageUrl={getOfflineFallbackImage()}
          canManageProducts={canManageProducts}
          canSeeStockAndProfits={canSeeStockAndProfits}
          selectedVirtualBrandId={selectedVirtualBrandId}
          onSelectVirtualBrand={setSelectedVirtualBrandId}
        />
      </div>
      </div>

      {/* Modal: Held / Parked Orders */}
      {showHeldOrdersModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
          onClick={() => setShowHeldOrdersModal(false)}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="الفواتير المعلقة مؤقتاً"
            className="w-full max-w-md rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] p-5 shadow-2xl text-xs space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
              <div className="flex items-center gap-2">
                <PauseCircle className="h-4 w-4 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]" />
                <h3 className="font-extrabold text-[var(--md-sys-color-on-surface)] text-sm tabular-nums">
                  الفواتير المعلقة مؤقتاً ({heldOrders.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHeldOrdersModal(false)}
                aria-label="إغلاق"
                className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {heldOrders.length === 0 ? (
              <div className="py-8 text-center text-[var(--md-sys-color-on-surface-variant)] font-bold">
                لا توجد فواتير معلقة حالياً. يمكنك تعليق أي فاتورة من زر «تعليق البون» بالأسفل.
              </div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {heldOrders.map((h) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-[var(--md-sys-color-on-surface)] text-xs">{h.label}</div>
                      <div className="text-[10px] font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                        {h.time} · {h.items.length} أصناف · {formatCurrency(h.total, currency, dialect)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreHeldOrder(h)}
                      className="flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[var(--hesba-warn)] hover:bg-[var(--hesba-warn)] text-white font-bold text-xs cursor-pointer"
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

      {/* Modal: Petty Cash / Drawer Payout + Live Expense Correction & Reversal */}
      {isPayoutModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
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
            className="w-full max-w-xl max-h-[92vh] flex flex-col rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-2xl text-xs overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 bg-[var(--md-sys-color-surface-container-low)] border-b border-[var(--md-sys-color-outline-variant)] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                  <Wallet className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-[var(--md-sys-color-on-surface)] text-sm">
                    مصروفات الدرج اليومية وتصحيح المبالغ المسجلة
                  </h3>
                  <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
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
                className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 overflow-y-auto flex-1">
              {payoutSuccessMsg && (
                <div className="p-3 rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/40 border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)] font-bold flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] shrink-0" />
                    <span>{payoutSuccessMsg}</span>
                  </div>
                  <button
                    type="button"
                    aria-label="إغلاق التنبيه"
                    onClick={() => setPayoutSuccessMsg('')}
                    className="text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] hover:opacity-80 p-1 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* 1. Form to Add New Drawer Expense */}
              <form
                onSubmit={handlePayoutSubmit}
                className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-[var(--md-sys-color-on-surface)] text-xs flex items-center gap-1.5">
                    <Plus className="h-4 w-4 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]" />
                    <span>تسجيل مصروف جديد خارج من الدرج الآن:</span>
                  </h4>
                  <span className="text-[10px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                    يُخصم آلياً من نقدية الدرج ويسمّع في الإدارة
                  </span>
                </div>

                <div>
                  <label htmlFor="pos-payout-title" className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                    بيان المصروف (صرفت في إيه؟):
                  </label>
                  <input
                    id="pos-payout-title"
                    type="text"
                    required
                    placeholder="مثال: شراء ثلج للبار / لبن طازج / أكياس سفري / صيانة"
                    value={payoutTitle}
                    onChange={(e) => setPayoutTitle(e.target.value)}
                    className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] font-bold focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="pos-payout-amount" className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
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
                      className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] font-mono font-bold tabular-nums text-sm focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="pos-payout-paid-to" className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                      المستلم / المورد (اختياري):
                    </label>
                    <input
                      id="pos-payout-paid-to"
                      type="text"
                      placeholder="اسم المستلم أو المورد"
                      value={payoutPaidTo}
                      onChange={(e) => setPayoutPaidTo(e.target.value)}
                      className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] font-bold focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                </div>

                {!canPayoutDirectly && (
                  <div>
                    <label htmlFor="pos-payout-pin" className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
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
                      className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-on-tertiary-container)]/70 px-3 py-2 text-center font-mono text-base tracking-widest text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                )}

                {payoutError && (
                  <div className="p-2.5 rounded-xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/40 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] font-bold">
                    {payoutError}
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold transition cursor-pointer"
                  >
                    + تأكيد الصرف وخصمه من الدرج
                  </button>
                </div>
              </form>

              {/* 2. Live Ledger of Today's Recorded Drawer Expenses with Edit/Correction & Reversal */}
              <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--md-sys-color-outline-variant)] pb-2.5">
                  <div>
                    <h4 className="font-bold text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm flex items-center gap-1.5 tabular-nums">
                      <span>سجل مصروفات الدرج المسجلة اليوم ({shiftDrawerExpenses.length})</span>
                    </h4>
                    <p className="text-[10px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                      لو غلطت في رقم بعد ما سمع في الإدارة، اضغط «تصحيح المبلغ» أو «إلغاء واسترداد للدرج» وهيعدّل الدرج والإدارة معاً فوراً
                    </p>
                  </div>
                  <div className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/40 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] font-bold font-mono tabular-nums text-xs">
                    الإجمالي: {formatCurrency(shiftDrawerExpenses.reduce((s, e) => s + e.amount, 0), currency, dialect)}
                  </div>
                </div>

                {shiftDrawerExpenses.length === 0 ? (
                  <div className="py-6 text-center text-[var(--md-sys-color-on-surface-variant)] font-bold text-xs bg-[var(--md-sys-color-surface-container-lowest)] rounded-xl border border-dashed border-[var(--md-sys-color-outline-variant)]">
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
                              ? 'border-[var(--md-sys-color-on-tertiary-container)] bg-[var(--md-sys-color-tertiary-container)]/40 dark:bg-[var(--md-sys-color-tertiary-container)]/30'
                              : 'border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)]'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="font-bold text-[var(--md-sys-color-on-surface)] text-xs flex items-center gap-1.5 flex-wrap">
                                <span>{exp.title}</span>
                                {exp.isEdited && exp.originalAmount !== undefined && (
                                  <span className="px-2 py-0.5 rounded-full bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/50 border border-[var(--md-sys-color-on-tertiary-container)] dark:border-[var(--md-sys-color-on-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] text-[10px] font-bold tabular-nums">
                                    تم تصحيحه (كان {exp.originalAmount} ج.م)
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                                {exp.paidTo ? `المستلم: ${exp.paidTo} · ` : ''}
                                الاعتماد: {exp.approvedBy}
                                {exp.lastEditedAt ? ` · آخر تعديل: ${exp.lastEditedAt}` : ''}
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                              <span className="font-mono font-bold tabular-nums text-sm text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] bg-[var(--md-sys-color-surface-container-low)] px-2.5 py-1 rounded-xl border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60">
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
                                className="px-2.5 py-1.5 rounded-full bg-[var(--hesba-warn)]/15 hover:bg-[var(--hesba-warn)] text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] hover:text-white border border-[var(--md-sys-color-on-tertiary-container)]/50 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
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
                                className="px-2.5 py-1.5 rounded-full bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/40 hover:bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] hover:text-white border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60 font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
                                title="إلغاء المصروف واسترداد قيمته لدرج الكاشير"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>إلغاء</span>
                              </button>
                            </div>
                          </div>

                          {/* Inline Correction / Cancellation Box */}
                          {isBeingEdited && (
                            <div className="mt-3 pt-3 border-t border-[var(--md-sys-color-on-tertiary-container)]/60 dark:border-[var(--md-sys-color-on-tertiary-container)]/60 space-y-2.5 bg-[var(--md-sys-color-surface-container-low)] rounded-xl p-3 border">
                              {editExpenseMode === 'edit' ? (
                                <>
                                  <div className="flex items-center justify-between text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] font-bold text-[11px]">
                                    <span className="tabular-nums">
                                      تصحيح مبلغ المصروف (المسجل حالياً: {exp.amount} ج.م)
                                    </span>
                                    <span className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
                                      سيتم تعديل الدرج وتقرير الإدارة تلقائياً
                                    </span>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div>
                                      <label htmlFor="pos-edit-expense-amount" className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                                        المبلغ الصحيح الفعلي (ج.م):
                                      </label>
                                      <input
                                        id="pos-edit-expense-amount"
                                        type="number"
                                        min="1"
                                        step="any"
                                        value={editExpenseAmount}
                                        onChange={(e) => setEditExpenseAmount(e.target.value)}
                                        className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border-2 border-[var(--md-sys-color-on-tertiary-container)] px-3 py-1.5 font-mono font-bold tabular-nums text-sm text-[var(--md-sys-color-on-surface)] focus:outline-none"
                                      />
                                    </div>
                                    <div>
                                      <label htmlFor="pos-edit-expense-title" className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                                        البيان الصحيح:
                                      </label>
                                      <input
                                        id="pos-edit-expense-title"
                                        type="text"
                                        value={editExpenseTitle}
                                        onChange={(e) => setEditExpenseTitle(e.target.value)}
                                        className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-1.5 font-bold text-xs text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                                      />
                                    </div>
                                  </div>

                                  <div>
                                    <label htmlFor="pos-edit-expense-reason" className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface)] mb-1">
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
                                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                                            editExpenseReason === rChip
                                              ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-transparent'
                                              : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-high)]'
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
                                      className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-1.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                                    />
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] font-bold text-[11px] tabular-nums">
                                    إلغاء هذا المصروف ({exp.amount} ج.م) واسترداد مبلغه لرصيد الدرج وإلغاؤه من الإدارة:
                                  </div>
                                  <div>
                                    <label htmlFor="pos-delete-expense-reason" className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface)] mb-1">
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
                                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                                            editExpenseReason === rChip
                                              ? 'bg-[var(--md-sys-color-error)] text-white border-[var(--md-sys-color-error)]'
                                              : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-high)]'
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
                                      className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-1.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                                    />
                                  </div>
                                </>
                              )}

                              {!canPayoutDirectly && (
                                <div>
                                  <label htmlFor="pos-edit-expense-pin" className="block text-[10px] font-bold text-[var(--md-sys-color-on-surface)] mb-1">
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
                                    className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-on-tertiary-container)]/70 px-3 py-1.5 text-center font-mono text-sm tracking-widest text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                                  />
                                </div>
                              )}

                              {editExpenseError && (
                                <div className="p-2 rounded-xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/40 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] font-bold text-[11px]">
                                  {editExpenseError}
                                </div>
                              )}

                              <div className="flex items-center justify-end gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingExpenseId(null)}
                                  className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] font-bold text-[11px] cursor-pointer"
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
                                  className={`px-4 py-1.5 rounded-full text-white font-bold text-[11px] cursor-pointer ${
                                    editExpenseMode === 'edit'
                                      ? 'bg-[var(--hesba-warn)] hover:bg-[var(--md-sys-color-tertiary-container)]'
                                      : 'bg-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error)]'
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
            <div className="px-5 py-3 bg-[var(--md-sys-color-surface-container-low)] border-t border-[var(--md-sys-color-outline-variant)] flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsPayoutModalOpen(false);
                  setEditingExpenseId(null);
                  setPayoutSuccessMsg('');
                }}
                className="px-5 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs cursor-pointer"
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
        salonGenderMode={salonGenderMode}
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
            const rawCashback = roundMoney(cust.points / 10);
            const maxRedeemableNow = Math.max(0, subtractMoney(subtotal, percentageDiscountAmount));
            const appliedCashback = Math.min(rawCashback, maxRedeemableNow);
            setRedeemedCashbackEgp(appliedCashback);
          }
        }}
        onApplyComboToCart={({ comboTitle, items, discountPercent: comboDisc }) => {
          setCart((prev) => {
            let updated = [...prev];
            for (const comboItem of items) {
              const matchedProduct =
                products.find((p) => p.id === comboItem.product.id) || comboItem.product;
              updated = addItemToCart(updated, matchedProduct, comboItem.quantity, {
                businessType,
                activeSalonStylist,
              });
              if (comboItem.notes) {
                updated = updated.map((line) =>
                  line.product.id === matchedProduct.id && !line.notes
                    ? { ...line, notes: comboItem.notes }
                    : line
                );
              }
            }
            return updated;
          });
          setDiscountPercent(comboDisc);
          grantManagerDiscountUnlock();
          setActiveComboBadge(comboTitle);
        }}
        onApplyTimedPromoDiscount={({ promoTitle, discountPercent: promoDisc }) => {
          setDiscountPercent(promoDisc);
          grantManagerDiscountUnlock();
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

      {/* Modal: Partial Refund & Instant Item Exchange */}
      {isPartialRefundOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-5"
          onClick={() => setIsPartialRefundOpen(false)}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="نظام المرتجع الجزئي والاستبدال الفوري"
            className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-2xl text-xs overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Pinned Top Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[var(--md-sys-color-surface-container-low)] border-b border-[var(--md-sys-color-outline-variant)] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-10 w-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                  <RotateCcw className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)] truncate">
                    نظام المرتجع الجزئي والاستبدال الفوري (F9)
                  </h3>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium truncate">
                    اختر الصنف والكمية المراد إرجاعها لاسترداد قيمتها نقداً أو استبدالها بصنف آخر
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setIsPartialRefundOpen(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] hover:text-white border border-[var(--md-sys-color-outline-variant)] font-bold text-xs transition cursor-pointer shrink-0"
              >
                <X className="h-4 w-4 stroke-[2.5]" />
                <span>إغلاق</span>
              </button>
            </div>

            {(() => {
              const allAvailableOrders = getVisibleInvoicesForRole(
                orders.length > 0 ? orders : lastOrder ? [lastOrder] : [],
                userRole,
                cashierName
              );
              const filteredRefundOrders = allAvailableOrders.filter((orderItem) => {
                if (refundPaymentFilter !== 'all' && orderItem.paymentMethod !== refundPaymentFilter) {
                  return false;
                }
                if (!refundOrderSearch.trim()) return true;
                const query = refundOrderSearch.trim().toLowerCase();
                return (
                  orderItem.orderNumber.toLowerCase().includes(query) ||
                  orderItem.timestamp.toLowerCase().includes(query) ||
                  (orderItem.customerName && orderItem.customerName.toLowerCase().includes(query)) ||
                  (orderItem.customerPhone && orderItem.customerPhone.includes(query)) ||
                  (orderItem.deliveryDetails?.customerPhone &&
                    orderItem.deliveryDetails.customerPhone.includes(query))
                );
              });
              const targetRefundOrder =
                allAvailableOrders.find((orderItem) => orderItem.id === selectedRefundOrderId) ||
                filteredRefundOrders[0] ||
                allAvailableOrders[0] ||
                null;

              if (!targetRefundOrder) {
                return (
                  <>
                    <div className="py-12 px-4 text-center text-[var(--md-sys-color-on-surface-variant)] font-bold flex-1">
                      لا توجد فواتير مسجلة حتى الآن لإجراء مرتجع أو استبدال عليها.
                    </div>
                    <div className="border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-5 py-3 flex justify-end shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsPartialRefundOpen(false)}
                        className="px-5 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs cursor-pointer"
                      >
                        إغلاق النافذة
                      </button>
                    </div>
                  </>
                );
              }

              const getMaxReturnableForLine = (idx: number) => {
                if (targetRefundOrder.status === 'refunded') return 0;
                const item = targetRefundOrder.items[idx];
                if (!item) return 0;
                const alreadyReturned = Math.max(
                  0,
                  targetRefundOrder.partialReturnedQuantities?.[String(idx)] || 0
                );
                return Math.max(0, roundQuantity(item.quantity - alreadyReturned));
              };
              const isOrderFullyReturned =
                targetRefundOrder.status === 'refunded' ||
                targetRefundOrder.items.every((_, idx) => getMaxReturnableForLine(idx) <= 0);

              const orderItemsRawSubtotal = sumMoney(
                targetRefundOrder.items.map((it) =>
                  multiplyMoney(getCartItemUnitPrice(it), it.quantity)
                )
              );
              const returnedRawVal = calculatePartialRefundTotals(
                targetRefundOrder.items.map((cartItem, idx) => ({
                  unitPrice: getCartItemUnitPrice(cartItem),
                  quantity: Math.min(getMaxReturnableForLine(idx), refundQuantities[idx] || 0),
                }))
              );
              // ACCOUNTING (audit M-14): every return on the same invoice shares out what is still
              // un-refunded, weighted by the raw value of the items that are STILL on the invoice.
              // Using the first-return formula again would have paid back more than was collected.
              const totalRefundVal = calculateRemainingRefundAmount({
                orderTotal: targetRefundOrder.total,
                deliveryFee: targetRefundOrder.deliveryDetails?.deliveryFee || 0,
                itemsRawSubtotal: orderItemsRawSubtotal,
                alreadyRefundedAmount: targetRefundOrder.partialRefundAmount || 0,
                returnedRawAmount: returnedRawVal,
                remainingRawAmount: calculatePartialRefundTotals(
                  targetRefundOrder.items.map((it, idx) => ({
                    unitPrice: getCartItemUnitPrice(it),
                    quantity: getMaxReturnableForLine(idx),
                  }))
                ),
              });

              const returnedLinesForPrint = targetRefundOrder.items
                .map((cartItem, idx) => ({
                  name: getCartItemDisplayTitle(cartItem),
                  qty: Math.min(getMaxReturnableForLine(idx), refundQuantities[idx] || 0),
                  price: getCartItemUnitPrice(cartItem),
                }))
                .filter((line) => line.qty > 0);

              return (
                <>
                  {/* Scrollable Modal Body */}
                  <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
                    {refundErrorMsg && (
                      <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/40 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] font-bold flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]" />
                        <span>{refundErrorMsg}</span>
                      </div>
                    )}
                    {refundSuccessMsg && (
                      <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/40 border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)] font-bold flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]" />
                        <span>{refundSuccessMsg}</span>
                      </div>
                    )}
                    {isOrderFullyReturned && (
                      <div className="p-3 rounded-2xl bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/40 border border-[var(--md-sys-color-on-tertiary-container)] dark:border-[var(--md-sys-color-on-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] font-bold text-xs">
                        تم استرجاع هذه الفاتورة بالكامل مسبقاً — لا توجد كميات متبقية للمرتجع أو الاستبدال.
                      </div>
                    )}

                    {/* Multi-Invoice Search & Payment Method Filter */}
                    <div className="bg-[var(--md-sys-color-surface-container-low)] p-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="relative sm:col-span-2">
                          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                          <input
                            type="text"
                            aria-label="بحث برقم البون أو الوقت أو العميل"
                            value={refundOrderSearch}
                            onChange={(e) => setRefundOrderSearch(e.target.value)}
                            placeholder="ابحث برقم البون (مثال: 104) أو الوقت أو اسم/هاتف العميل..."
                            className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] pr-8 pl-3 py-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] placeholder-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                          />
                        </div>
                        <select
                          aria-label="تصفية الفواتير حسب طريقة الدفع"
                          value={refundPaymentFilter}
                          onChange={(e) => setRefundPaymentFilter(e.target.value)}
                          className="rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
                            setRefundQuantities({});
                            setRefundTenderChoice('original_tender');
                            setRefundSuccessMsg('');
                            setRefundErrorMsg('');
                          }}
                          className="flex-1 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
                              ){ord.status === 'refunded' ? ' [مرتجع بالكامل]' : ''}
                              {ord.customerName ? ` - ${ord.customerName}` : ''}
                            </option>
                          ))}
                        </select>

                        {/* 1-Click Select Full Invoice for Complete Return */}
                        <button
                          type="button"
                          disabled={isOrderFullyReturned}
                          onClick={() => {
                            const allMap: Record<number, number> = {};
                            targetRefundOrder.items.forEach((_, idx) => {
                              const rem = getMaxReturnableForLine(idx);
                              if (rem > 0) allMap[idx] = rem;
                            });
                            setRefundQuantities(allMap);
                            setRefundErrorMsg('');
                          }}
                          className="px-4 py-2 rounded-full bg-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error)] disabled:opacity-40 text-white font-bold text-[11px] whitespace-nowrap transition cursor-pointer"
                        >
                          تحديد المتبقي بالكامل (مرتجع كلي)
                        </button>
                      </div>
                    </div>

                    {/* Invoice Header & Quick Payment Method Correction */}
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--md-sys-color-surface-container-low)] p-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
                      <div>
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">رقم الفاتورة المرجعية: </span>
                        <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)] text-sm">
                          {targetRefundOrder.orderNumber}
                        </strong>
                        <span className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] mr-2 tabular-nums">
                          ({targetRefundOrder.timestamp})
                        </span>
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                          إجمالي الفاتورة:{' '}
                          <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                            {formatCurrency(targetRefundOrder.total, currency, dialect)}
                          </strong>
                        </div>
                      </div>

                      {/* Modify Payment Method of Past Invoice */}
                      <div className="flex items-center gap-1.5 bg-[var(--md-sys-color-surface-container-lowest)] px-2.5 py-1.5 rounded-full border border-[var(--md-sys-color-outline-variant)]">
                        <span className="text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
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
                                const didUpdate = onUpdateOrderPaymentMethod
                                  ? onUpdateOrderPaymentMethod(targetRefundOrder.id, pm) !== false
                                  : false;
                                if (!didUpdate) {
                                  setRefundSuccessMsg(
                                    '⚠️ غير مصرح لك بتعديل طريقة دفع الفاتورة — يتطلب صلاحية مدير الفرع أو المالك.'
                                  );
                                  return;
                                }
                                if (emitAuditLog) {
                                  emitAuditLog({
                                    actionType: 'reprint_receipt',
                                    title: `تعديل طريقة دفع الفاتورة (${targetRefundOrder.orderNumber}) إلى ${pmLabel}`,
                                    details: `قيمة الفاتورة: ${targetRefundOrder.total.toFixed(2)} ج.م`,
                                    reason: 'تصحيح طريقة الدفع على الفاتورة',
                                    cashierName,
                                    approvedBy: userRole === 'admin' ? 'المالك' : 'مدير الفرع',
                                    orderNumber: targetRefundOrder.orderNumber,
                                  });
                                }
                                setRefundSuccessMsg(
                                  `تم تعديل طريقة دفع الفاتورة (${targetRefundOrder.orderNumber}) إلى (${pmLabel}) وتحديث تقارير الوردية!`
                                );
                              }}
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all cursor-pointer ${
                                isCurrentPm
                                  ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                                  : 'bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)]'
                              }`}
                            >
                              {pmLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Activity-Specific Return Reason Selector & Condition */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[var(--md-sys-color-surface-container-low)] p-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
                      <div>
                        <label htmlFor="pos-refund-reason-select" className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                          سبب المرتجع أو الاستبدال:
                        </label>
                        <select
                          id="pos-refund-reason-select"
                          value={refundReason || activityRefundReasons[0]}
                          onChange={(e) => setRefundReason(e.target.value)}
                          className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] p-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        >
                          {activityRefundReasons.map((rsn, idx) => (
                            <option key={idx} value={rsn}>
                              {rsn}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <span className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                          حالة الأصناف المرتجعة للمخزن:
                        </span>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setRefundCondition('restock')}
                            className={`py-2 px-2 rounded-full font-bold text-[11px] border cursor-pointer ${
                              refundCondition === 'restock'
                                ? 'bg-[var(--md-sys-color-primary)] text-white border-[var(--md-sys-color-primary)]'
                                : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                            }`}
                          >
                            إعادة للمخزن السليم
                          </button>
                          <button
                            type="button"
                            onClick={() => setRefundCondition('waste')}
                            className={`py-2 px-2 rounded-full font-bold text-[11px] border cursor-pointer ${
                              refundCondition === 'waste'
                                ? 'bg-[var(--md-sys-color-error)] text-white border-[var(--md-sys-color-error)]'
                                : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                            }`}
                          >
                            تسجيل كـ تالف / هالك
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Items Table */}
                    <div className="md3-table-wrap">
                      <table className="md3-table">
                        <thead>
                          <tr>
                            <th>الصنف في الفاتورة</th>
                            <th className="text-center">المباع</th>
                            <th className="text-center">السعر</th>
                            <th className="text-center">الكمية المرتجعة</th>
                            <th className="text-center">قيمة المرتجع</th>
                          </tr>
                        </thead>
                        <tbody>
                          {targetRefundOrder.items.map((item, idx) => {
                            const maxReturnable = getMaxReturnableForLine(idx);
                            const alreadyReturned = Math.max(
                              0,
                              targetRefundOrder.partialReturnedQuantities?.[String(idx)] || 0
                            );
                            const rQty = Math.min(maxReturnable, refundQuantities[idx] || 0);
                            const uPrice = getCartItemUnitPrice(item);
                            const dTitle = getCartItemDisplayTitle(item);
                            return (
                              <tr key={idx} className={rQty > 0 ? 'bg-[var(--md-sys-color-error-container)]/40 dark:bg-[var(--md-sys-color-error-container)]/30' : ''}>
                                <td className="p-2.5 font-bold text-[var(--md-sys-color-on-surface)]">
                                  <div>{dTitle}</div>
                                  {alreadyReturned > 0 && (
                                    <div className="text-[10px] font-semibold text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]">
                                      مسترجع سابقاً: {alreadyReturned} · المتبقي: {maxReturnable}
                                    </div>
                                  )}
                                </td>
                                <td className="p-2.5 text-center font-mono font-bold tabular-nums">
                                  {item.quantity}
                                </td>
                                <td className="p-2.5 text-center font-mono tabular-nums">
                                  {uPrice.toFixed(2)} ج.م
                                </td>
                                <td className="p-2.5 text-center">
                                  <div className="inline-flex items-center gap-1.5 bg-[var(--md-sys-color-surface-container)] rounded-full p-1 border border-[var(--md-sys-color-outline-variant)]">
                                    <button
                                      type="button"
                                      disabled={rQty <= 0}
                                      aria-label={`إنقاص الكمية المرتجعة لصنف ${dTitle}`}
                                      onClick={() =>
                                        setRefundQuantities((prev) => ({
                                          ...prev,
                                          [idx]: Math.max(0, (prev[idx] || 0) - 1),
                                        }))
                                      }
                                      className="h-6 w-6 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container-high)] disabled:opacity-40 text-[var(--md-sys-color-on-surface)] font-bold cursor-pointer"
                                    >
                                      -
                                    </button>
                                    <span className="w-8 text-center font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                                      {rQty}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={maxReturnable <= 0 || rQty >= maxReturnable}
                                      aria-label={`زيادة الكمية المرتجعة لصنف ${dTitle}`}
                                      onClick={() =>
                                        setRefundQuantities((prev) => ({
                                          ...prev,
                                          [idx]: Math.min(
                                            maxReturnable,
                                            (prev[idx] || 0) + 1
                                          ),
                                        }))
                                      }
                                      className="h-6 w-6 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] disabled:opacity-40 text-white font-bold cursor-pointer"
                                    >
                                      +
                                    </button>
                                  </div>
                                </td>
                                <td className="p-2.5 text-center font-mono font-bold tabular-nums text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]">
                                  {(rQty * uPrice).toFixed(2)} ج.م
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Direct 1-Step Item Swap / Exchange Calculator */}
                    <div className="rounded-2xl border border-[var(--md-sys-color-primary)]/70 dark:border-[var(--md-sys-color-primary)]/60 bg-[var(--md-sys-color-primary-container)]/40 dark:bg-[var(--md-sys-color-primary-container)]/25 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)] text-xs">
                          استبدال مباشر بصنف بديل (مع حساب فرق السعر تلقائياً):
                        </span>
                        <span className="text-[10px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                          اختر الصنف البديل لإتمام الاستبدال فوراً
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="sm:col-span-2">
                          <select
                            aria-label="اختيار الصنف البديل الجديد"
                            value={exchangeProductId}
                            onChange={(e) => setExchangeProductId(e.target.value)}
                            className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
                          <label htmlFor="pos-exchange-qty" className="text-[11px] font-bold text-[var(--md-sys-color-on-surface)] shrink-0">
                            الكمية:
                          </label>
                          <input
                            id="pos-exchange-qty"
                            type="number"
                            min="1"
                            value={exchangeQty}
                            onChange={(e) => setExchangeQty(Math.max(1, Number(e.target.value) || 1))}
                            className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 py-2 text-center font-mono font-bold tabular-nums text-xs text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                          />
                        </div>
                      </div>

                      {(() => {
                        const replacementProd = products.find((p) => p.id === exchangeProductId);
                        if (!replacementProd) return null;
                        const fallbackFirstItemVal = targetRefundOrder.items[0]
                          ? calculateProportionalRefundAmount({
                              orderTotal: targetRefundOrder.total,
                              deliveryFee: targetRefundOrder.deliveryDetails?.deliveryFee || 0,
                              itemsRawSubtotal: sumMoney(
                                targetRefundOrder.items.map((it) =>
                                  multiplyMoney(getCartItemUnitPrice(it), it.quantity)
                                )
                              ),
                              returnedRawAmount: multiplyMoney(
                                getCartItemUnitPrice(targetRefundOrder.items[0]),
                                1
                              ),
                            })
                          : 0;
                        const effectiveRefundVal =
                          totalRefundVal > 0 ? totalRefundVal : fallbackFirstItemVal;
                        const { replacementTotal, netDifference: netDiff } =
                          calculateInstantExchangeDiff(
                            replacementProd.price,
                            exchangeQty,
                            effectiveRefundVal
                          );

                        return (
                          <div className="p-3 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="space-y-0.5 text-[11px]">
                              <div>
                                قيمة المرتجع:{' '}
                                <strong className="font-mono tabular-nums text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]">
                                  {effectiveRefundVal.toFixed(2)} ج.م
                                </strong>{' '}
                                | قيمة البديل ({replacementProd.nameEg} ×{exchangeQty}):{' '}
                                <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                                  {replacementTotal.toFixed(2)} ج.م
                                </strong>
                              </div>
                              <div className="font-bold text-xs tabular-nums">
                                {netDiff > 0 ? (
                                  <span className="text-[var(--md-sys-color-on-surface)]">
                                    المطلوب تحصيله من العميل (فرق سعر): +{netDiff.toFixed(2)} ج.م
                                  </span>
                                ) : netDiff < 0 ? (
                                  <span className="text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]">
                                    المطلوب رده للعميل من الدرج: {Math.abs(netDiff).toFixed(2)} ج.م
                                  </span>
                                ) : (
                                  <span className="text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]">
                                    استبدال متكافئ (فرق السعر = 0.00 ج.م)
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={isOrderFullyReturned}
                              onClick={() => {
                                setRefundErrorMsg('');
                                const firstAvailableIdx = targetRefundOrder.items.findIndex(
                                  (_, i) => getMaxReturnableForLine(i) > 0
                                );
                                const returnedLines = targetRefundOrder.items
                                  .map((cartItem, idx) => {
                                    const maxRem = getMaxReturnableForLine(idx);
                                    const selectedQty = Math.min(
                                      maxRem,
                                      refundQuantities[idx] ||
                                        (idx === firstAvailableIdx && totalRefundVal <= 0 ? Math.min(1, maxRem) : 0)
                                    );
                                    return {
                                      product: cartItem.product,
                                      quantity: selectedQty,
                                      lineIndex: idx,
                                    };
                                  })
                                  .filter((line) => line.quantity > 0);
                                if (returnedLines.length === 0) {
                                  setRefundErrorMsg('لا توجد كمية متاحة للاستبدال في هذه الفاتورة.');
                                  return;
                                }
                                if (replacementProd.stock < exchangeQty) {
                                  setRefundErrorMsg(
                                    `الرصيد المتاح للصنف البديل "${replacementProd.nameEg}" (${replacementProd.stock}) لا يكفي الكمية المطلوبة (${exchangeQty}).`
                                  );
                                  return;
                                }
                                const exchangeResult = onApplyInstantExchangeStock?.({
                                  order: targetRefundOrder,
                                  returnedLines,
                                  restockReturned: refundCondition === 'restock',
                                  replacementProduct: replacementProd,
                                  replacementQty: exchangeQty,
                                  netPriceDiff: netDiff,
                                });
                                if (exchangeResult && exchangeResult.ok === false) {
                                  setRefundErrorMsg(
                                    exchangeResult.errorMessage || 'تعذر تنفيذ الاستبدال الفوري.'
                                  );
                                  return;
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
                              className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] disabled:opacity-40 text-white font-bold text-xs shrink-0 cursor-pointer"
                            >
                              إتمام الاستبدال الفوري
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center justify-between sm:block">
                      <span className="text-[var(--md-sys-color-on-surface-variant)] font-bold text-[11px] block">
                        إجمالي قيمة الأصناف المرتجعة:
                      </span>
                      <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]">
                        {formatCurrency(totalRefundVal, currency, dialect)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {targetRefundOrder.paymentMethod !== 'cash' &&
                        targetRefundOrder.paymentMethod !== 'credit' && (
                          <div className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-lowest)] p-1 rounded-full border border-[var(--md-sys-color-outline-variant)]">
                            <button
                              type="button"
                              onClick={() => setRefundTenderChoice('original_tender')}
                              className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold transition cursor-pointer ${
                                refundTenderChoice === 'original_tender'
                                  ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                              }`}
                            >
                              الاسترداد على وسيلة الدفع الأصلية
                            </button>
                            <button
                              type="button"
                              onClick={() => setRefundTenderChoice('cash_drawer')}
                              className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold transition cursor-pointer ${
                                refundTenderChoice === 'cash_drawer'
                                  ? 'bg-[var(--md-sys-color-error)] text-white'
                                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                              }`}
                            >
                              رد نقدي من درج الكاشير
                            </button>
                          </div>
                        )}
                      <button
                        type="button"
                        onClick={() => {
                          if (totalRefundVal <= 0) {
                            const firstAvail = targetRefundOrder.items.findIndex(
                              (_, i) => getMaxReturnableForLine(i) > 0
                            );
                            if (firstAvail >= 0) {
                              setRefundQuantities({
                                [firstAvail]: Math.min(1, getMaxReturnableForLine(firstAvail)),
                              });
                            } else {
                              setRefundErrorMsg('لا توجد أصناف متبقية متاحة للطباعة.');
                            }
                            return;
                          }
                          printReturnSlip80mm({
                            branchName: currentBranch.name,
                            originalOrderNumber: targetRefundOrder.orderNumber,
                            cashierName,
                            modeLabel: 'إشعار مرتجع رسمي للعميل',
                            reason: refundReason || activityRefundReasons[0],
                            returnedLines: returnedLinesForPrint.map((line) => ({
                              name: line.name,
                              quantity: line.qty,
                              unitPrice: line.price,
                            })),
                            totalReturned: totalRefundVal,
                          });
                        }}
                        className="px-3.5 py-2.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold text-xs flex items-center gap-1.5 border border-[var(--md-sys-color-outline-variant)] transition cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                        <span>طباعة إشعار مرتجع</span>
                      </button>

                      <button
                        type="button"
                        disabled={isOrderFullyReturned}
                        onClick={() => {
                          setRefundErrorMsg('');
                          if (totalRefundVal <= 0) {
                            const firstAvail = targetRefundOrder.items.findIndex(
                              (_, i) => getMaxReturnableForLine(i) > 0
                            );
                            if (firstAvail >= 0) {
                              setRefundQuantities({
                                [firstAvail]: Math.min(1, getMaxReturnableForLine(firstAvail)),
                              });
                            } else {
                              setRefundErrorMsg('لا توجد أصناف متبقية متاحة للاسترداد.');
                            }
                            return;
                          }
                          const returnedLines = targetRefundOrder.items
                            .map((cartItem, idx) => ({
                              product: cartItem.product,
                              quantity: Math.min(getMaxReturnableForLine(idx), refundQuantities[idx] || 0),
                              lineIndex: idx,
                            }))
                            .filter((line) => line.quantity > 0);
                          if (returnedLines.length === 0) {
                            setRefundErrorMsg('حدد كمية صالحة للإرجاع أولاً.');
                            return;
                          }
                          const refundResult = onApplyPartialRefundRestock?.({
                            order: targetRefundOrder,
                            returnedLines,
                            restock: refundCondition === 'restock',
                            refundReason: refundReason || activityRefundReasons[0],
                            totalRefundAmount: totalRefundVal,
                            refundMode: 'cash',
                            refundTender: refundTenderChoice,
                          });
                          if (refundResult && refundResult.ok === false) {
                            setRefundErrorMsg(
                              refundResult.errorMessage || 'تعذر تنفيذ الاسترداد.'
                            );
                            return;
                          }
                          if (emitAuditLog) {
                            emitAuditLog({
                              actionType: 'refund_order',
                              title: `مرتجع جزئي (${
                                targetRefundOrder.paymentMethod === 'cash' ||
                                refundTenderChoice === 'cash_drawer'
                                  ? 'نقدي من الدرج'
                                  : 'على وسيلة الدفع'
                              }) من فاتورة (${targetRefundOrder.orderNumber})`,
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
                        className="px-4 py-2.5 rounded-full bg-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error)] disabled:opacity-40 text-white font-bold text-xs transition cursor-pointer"
                      >
                        {targetRefundOrder.paymentMethod === 'cash' ||
                        targetRefundOrder.paymentMethod === 'credit' ||
                        refundTenderChoice === 'cash_drawer'
                          ? 'استرداد نقدي للعميل'
                          : 'استرداد على وسيلة الدفع'}
                      </button>

                      <button
                        type="button"
                        disabled={isOrderFullyReturned}
                        onClick={() => {
                          setRefundErrorMsg('');
                          if (totalRefundVal <= 0) {
                            const firstAvail = targetRefundOrder.items.findIndex(
                              (_, i) => getMaxReturnableForLine(i) > 0
                            );
                            if (firstAvail >= 0) {
                              setRefundQuantities({
                                [firstAvail]: Math.min(1, getMaxReturnableForLine(firstAvail)),
                              });
                            } else {
                              setRefundErrorMsg('لا توجد أصناف متبقية متاحة لتحويلها لرصيد استبدال.');
                            }
                            return;
                          }
                          const returnedLines = targetRefundOrder.items
                            .map((cartItem, idx) => ({
                              product: cartItem.product,
                              quantity: Math.min(getMaxReturnableForLine(idx), refundQuantities[idx] || 0),
                              lineIndex: idx,
                            }))
                            .filter((line) => line.quantity > 0);
                          if (returnedLines.length === 0) {
                            setRefundErrorMsg('حدد كمية صالحة للإرجاع أولاً.');
                            return;
                          }
                          const creditResult = onApplyPartialRefundRestock?.({
                            order: targetRefundOrder,
                            returnedLines,
                            restock: refundCondition === 'restock',
                            refundReason: refundReason || activityRefundReasons[0],
                            totalRefundAmount: totalRefundVal,
                            refundMode: 'store_credit',
                          });
                          if (creditResult && creditResult.ok === false) {
                            setRefundErrorMsg(
                              creditResult.errorMessage || 'تعذر تحويل المرتجع إلى رصيد استبدال.'
                            );
                            return;
                          }
                          // SECURITY (audit M-01): credit is opened against the refunded invoice
                          // (amount capped by what that invoice could still refund) instead of
                          // writing a bare number into localStorage.
                          const openedCredit = openExchangeCreditFromRefund({
                            order: targetRefundOrder,
                            amount: totalRefundVal,
                          });
                          if (!openedCredit.ok) {
                            setRefundErrorMsg(
                              openedCredit.errorMessage || 'تعذر فتح رصيد الاستبدال لهذه الفاتورة.'
                            );
                            return;
                          }
                          setActiveComboBadge(
                            `رصيد استبدال من فاتورة ${targetRefundOrder.orderNumber} (-${totalRefundVal.toFixed(
                              0
                            )} ج.م)`
                          );
                          setRefundQuantities({});
                          setIsPartialRefundOpen(false);
                        }}
                        className="px-4 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 disabled:opacity-40 text-[var(--md-sys-color-on-primary)] font-bold text-xs transition cursor-pointer"
                      >
                        تحويل لرصيد استبدال بالفاتورة
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsPartialRefundOpen(false)}
                        className="px-3.5 py-2.5 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] font-bold text-xs transition cursor-pointer"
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
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setIsSalonBookingsModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="دفتر حجوزات الصالون والعربون"
            className="bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] rounded-3xl border border-[var(--md-sys-color-outline-variant)] shadow-2xl w-full max-w-4xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  salonGenderMode === 'women_salon'
                    ? 'bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/50 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]'
                    : 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
                }`}>
                  <Calendar className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)]">
                    {salonGenderMode === 'men_barber'
                      ? 'دفتر حجوزات العرسان VIP واستلام العربون'
                      : salonGenderMode === 'women_salon'
                      ? 'دفتر حجوزات العرايس وجلسات البروتين والصبغة (العربون والمتبقي)'
                      : 'دفتر حجوزات الصالون والبيوتي سنتر (العربون وتحصيل المتبقي)'}
                  </h3>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                    استلم العربون في الكاشير، أو حصّل باقي الحساب يوم المناسبة، أو أرسل تأكيد واتساب
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setIsSalonBookingsModalOpen(false)}
                className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
              {/* Quick Add Booking Form */}
              <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3.5 space-y-3">
                <h4 className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                  <Plus className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]" />
                  <span>تسجيل حجز جديد (عريس / عروسة / بروتين / مناسبة)</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    aria-label="اسم العميل أو العروسة"
                    value={newBookingClient}
                    onChange={(e) => setNewBookingClient(e.target.value)}
                    placeholder="اسم العميل / العروسة..."
                    className="px-3 py-2 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                  <input
                    type="tel"
                    aria-label="رقم الواتساب"
                    value={newBookingPhone}
                    onChange={(e) => setNewBookingPhone(e.target.value)}
                    placeholder="رقم الواتساب (010...)"
                    className="px-3 py-2 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-mono font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
                    className="px-3 py-2 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                  <input
                    type="text"
                    aria-label="الموعد"
                    value={newBookingDate}
                    onChange={(e) => setNewBookingDate(e.target.value)}
                    placeholder="الموعد (مثال: الخميس 7 م)"
                    className="px-3 py-2 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                  <input
                    type="number"
                    aria-label="إجمالي الباكدج"
                    value={newBookingTotal}
                    onChange={(e) => setNewBookingTotal(e.target.value)}
                    placeholder="إجمالي الباكدج (ج.م)"
                    className="px-3 py-2 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      aria-label="العربون المدفوع"
                      value={newBookingDeposit}
                      onChange={(e) => setNewBookingDeposit(e.target.value)}
                      placeholder="العربون المدفوع"
                      className="w-full px-3 py-2 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
                      className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white text-xs font-bold shrink-0 cursor-pointer"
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
                            ? 'bg-[var(--md-sys-color-primary-container)]/40 dark:bg-[var(--md-sys-color-primary-container)]/30 border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)]/60'
                            : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)]'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                              {bk.clientName}
                            </span>
                            <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                              · {bk.appointmentDate} · {bk.stylist}
                            </span>
                            {bk.status === 'completed' ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/50 border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)] text-[10px] font-bold whitespace-nowrap shrink-0">
                                مكتمل وخالص الحساب
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/50 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] text-[10px] font-bold font-mono tabular-nums whitespace-nowrap shrink-0">
                                متبقي عند الحضور: {remainingAmount} ج.م
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                            {bk.serviceTitle} — الإجمالي:{' '}
                            <strong className="text-[var(--md-sys-color-on-surface)] font-mono tabular-nums">{bk.totalPrice} ج.م</strong> · العربون المدفوع:{' '}
                            <strong className="text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] font-mono tabular-nums">{bk.depositPaid} ج.م</strong>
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
                              className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] text-[11px] font-bold cursor-pointer flex items-center gap-1"
                            >
                              <Banknote className="h-3.5 w-3.5 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]" />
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
                              className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white text-[11px] font-bold cursor-pointer"
                            >
                              تحصيل المتبقي ({remainingAmount} ج)
                            </button>
                          )}

                          {/* Button 3: Direct WhatsApp Reminder */}
                          <a
                            href={`https://wa.me/${formatWhatsappPhoneIntl(bk.phone)}?text=${encodeURIComponent(
                              `أهلاً بك ${bk.clientName}\nتأكيد حجز (${bk.serviceTitle}) مع (${bk.stylist})\nالموعد: ${bk.appointmentDate}\nالإجمالي: ${bk.totalPrice} ج.م | العربون المدفوع: ${bk.depositPaid} ج.م | المتبقي: ${remainingAmount} ج.م\nفي انتظار تشريفكم!`
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-[11px] font-bold flex items-center gap-1"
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
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setIsSalonCommissionModalOpen(false)}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تصفية يومية وعمولات الكراسي والمختصين"
            className="bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] rounded-3xl border border-[var(--md-sys-color-outline-variant)] shadow-2xl w-full max-w-3xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[var(--md-sys-color-surface-container-low)] border-b border-[var(--md-sys-color-outline-variant)] px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center">
                  <Coins className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)]">
                    تصفية يومية وعمولات الكراسي والمختصين
                  </h3>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                    يحسب إيراد كل حلاق / مختصة اليوم ونسبة العمولة المستحقة له قبل تقفيل الشيفت
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setIsSalonCommissionModalOpen(false)}
                className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Commission Rate Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--md-sys-color-surface-container-low)] p-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
                <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                  نسبة عمولة الحلاق / المختصة من إيراد الكرسي:
                </span>
                <div className="flex items-center gap-1.5">
                  {[25, 30, 35, 40, 50].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setSalonCommissionPercent(pct)}
                      className={`px-3 py-1 rounded-full text-xs font-mono font-bold transition-colors cursor-pointer ${
                        salonCommissionPercent === pct
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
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
                        className="p-3.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                            <Scissors className="h-4 w-4" />
                          </span>
                          <div>
                            <h4 className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                              {chair.id}
                            </h4>
                            <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                              التخصص: {chair.role} · عدد الخدمات المنفذة: <span className="font-mono tabular-nums font-bold">{servicesCount}</span> خدمة
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 w-full sm:w-auto text-center">
                          <div className="px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)]">
                            <span className="text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)] block">
                              إجمالي الكرسي
                            </span>
                            <span className="text-xs font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                              {totalRevenue.toFixed(0)} ج.م
                            </span>
                          </div>
                          <div className="px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/40 border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)]/60">
                            <span className="text-[10px] font-bold text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] block">
                              عمولة المختص ({salonCommissionPercent}%)
                            </span>
                            <span className="text-xs font-mono tabular-nums font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)]">
                              {commissionAmount.toFixed(0)} ج.م
                            </span>
                          </div>
                          <div className="px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)]">
                            <span className="text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)] block">
                              صافي الصالون
                            </span>
                            <span className="text-xs font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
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
        const liveUnitTotal = addMoney(baseVarPrice, modsSum);

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-5"
            onClick={() => setVariantPickerProduct(null)}
            dir="rtl"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`اختيار حجم وإضافات ${variantPickerProduct.nameEg}`}
              className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)]">
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)] truncate">
                    {variantPickerProduct.nameEg}
                  </h3>
                  {variantPickerProduct.description && (
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 line-clamp-2">
                      {variantPickerProduct.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="إغلاق"
                  onClick={() => setVariantPickerProduct(null)}
                  className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error-container)]/50 border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-error)] dark:hover:text-[var(--md-sys-color-error)] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {variantPickerProduct.variants && variantPickerProduct.variants.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] block">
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
                            className={`p-2.5 rounded-2xl border text-right transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                                : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)]'
                            }`}
                          >
                            <div className="text-xs font-bold truncate">{vr.label}</div>
                            <div
                              className={`text-[11px] font-mono font-bold tabular-nums mt-1 ${
                                isSelected ? 'opacity-90' : 'text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]'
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
                            <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">{grp.name}</span>
                            {grp.required && (
                              <span className="text-[10px] font-bold text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/40 px-2 py-0.5 rounded-full border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)]/60">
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
                                  className={`px-3 py-1.5 rounded-full border text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                                    isPicked
                                      ? 'bg-[var(--md-sys-color-primary)] text-white border-[var(--md-sys-color-primary)]'
                                      : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)]'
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

              <div className="px-5 py-3.5 border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] flex items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] block">سعر الوحدة النهائي</span>
                  <strong className="text-base font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                    {formatCurrency(liveUnitTotal, currency, dialect)}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={handleConfirmVariantPicker}
                  className="px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-95 font-bold text-xs flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>إضافة للفاتورة</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Live QR Customer Self-Orders Inbox Modal */}
      {isQrOrdersModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-5"
          onClick={() => setIsQrOrdersModalOpen(false)}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="طلبات QR الذاتية الواردة من العملاء"
            className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/50 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] flex items-center justify-center">
                  <QrCode className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold">طلبات المنيو التفاعلي (QR) الواردة</h3>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                    اعتماد فوري لإرسال البون للمطبخ والطاولة أو تحميله للكاشير للتحصيل
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setIsQrOrdersModalOpen(false)}
                className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container)] flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {qrOrderAlertMessage && (
                <div className="rounded-2xl bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-2">
                  <span>{qrOrderAlertMessage}</span>
                  <button
                    type="button"
                    onClick={() => setQrOrderAlertMessage(null)}
                    className="underline cursor-pointer"
                  >
                    إخفاء
                  </button>
                </div>
              )}
              {activeQrQueue.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--md-sys-color-on-surface-variant)] font-semibold">
                  لا توجد طلبات QR جديدة أو قيد التحضير حالياً.
                </div>
              ) : (
                activeQrQueue.map((qr) => (
                  <div
                    key={qr.id}
                    className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-extrabold text-xs px-2.5 py-0.5 rounded-full bg-[#0F172A] text-white">
                          {qr.qrOrderNumber}
                        </span>
                        <span className="text-xs font-extrabold">
                          {qr.tableNumber ? qr.tableNumber : 'تيك أواي'}
                          {qr.customerName ? ` · ${qr.customerName}` : ''}
                        </span>
                        {qr.waiterCalled && (
                          <span className="px-2 py-0.5 rounded-full bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)] text-[10px] font-bold flex items-center gap-1">
                            <Bell className="h-3 w-3" />
                            نداء ويتر
                          </span>
                        )}
                        {qr.billRequested && (
                          <span className="px-2 py-0.5 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-surface-variant)] text-[10px] font-bold">
                            طلب الشيك
                          </span>
                        )}
                      </div>
                      <span className="font-mono font-extrabold text-sm text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]">
                        {formatCurrency(qr.total, currency, dialect)}
                      </span>
                    </div>

                    {qr.items.length > 0 && (
                      <div className="space-y-1 bg-[var(--md-sys-color-surface-container-lowest)] rounded-xl border border-[var(--md-sys-color-outline-variant)] p-2.5 text-xs">
                        {qr.items.map((it, idx) => (
                          <div key={idx} className="flex items-center justify-between">
                            <span className="font-semibold">
                              {it.quantity}× {getCartItemDisplayTitle(it)}
                            </span>
                            <span className="font-mono text-[var(--md-sys-color-on-surface-variant)]">
                              {formatCurrency(multiplyMoney(getCartItemUnitPrice(it), it.quantity), currency, dialect)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {qr.notes && (
                      <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]">
                        ملاحظات: {qr.notes}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {qr.items.length > 0 && qr.status === 'pending_cashier' && onHoldTableOrder && tables.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const repriced = validateAndRepriceQrOrderItems({
                              items: qr.items,
                              catalogProducts: products,
                              branchId: currentBranch?.id,
                            });
                            if (!repriced.ok) {
                              setQrOrderAlertMessage(repriced.errorMessage || 'تعذر التحقق من أسعار أو أصناف طلب QR.');
                              return;
                            }
                            const stockCheck = validateOrderStockAvailability({
                              products,
                              items: repriced.verifiedItems,
                              recipes,
                              branchId: currentBranch?.id,
                            });
                            if (!stockCheck.ok) {
                              setQrOrderAlertMessage(stockCheck.errorMessage || 'الرصيد غير كافٍ لاعتماد طلب QR.');
                              return;
                            }
                            const matchedTable =
                              tables.find(
                                (t) =>
                                  qr.tableNumber &&
                                  (qr.tableNumber.includes(t.tableNumber) ||
                                    t.tableNumber === qr.tableNumber)
                              ) ||
                              tables.find((t) => t.status === 'available') ||
                              tables[0];
                            if (matchedTable) {
                              onHoldTableOrder(
                                matchedTable.id,
                                repriced.verifiedItems,
                                2,
                                qr.customerName || qr.qrOrderNumber
                              );
                            }
                            updateQrSelfOrderStatus(qr.id, 'sent_to_kitchen', {
                              linkedOrderNumber:
                                matchedTable?.activeOrder?.orderNumber || qr.qrOrderNumber,
                              businessType,
                              salonGenderMode: propSalonGenderMode,
                            });
                          }}
                          className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <ChefHat className="h-3.5 w-3.5" />
                          <span>اعتماد وإرسال للمطبخ والطاولة</span>
                        </button>
                      )}

                      {qr.items.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const repriced = validateAndRepriceQrOrderItems({
                              items: qr.items,
                              catalogProducts: products,
                              branchId: currentBranch?.id,
                            });
                            if (!repriced.ok) {
                              setQrOrderAlertMessage(repriced.errorMessage || 'تعذر التحقق من أسعار أو أصناف طلب QR.');
                              return;
                            }
                            const stockCheck = validateOrderStockAvailability({
                              products,
                              items: repriced.verifiedItems,
                              recipes,
                              branchId: currentBranch?.id,
                            });
                            if (!stockCheck.ok) {
                              setQrOrderAlertMessage(stockCheck.errorMessage || 'الرصيد غير كافٍ لتحميل طلب QR في الكاشير.');
                              return;
                            }
                            setCart(repriced.verifiedItems);
                            setOrderType(qr.orderType);
                            setCustomerName(qr.customerName || '');
                            setCustomerPhone(qr.customerPhone || '');
                            setActiveQrOrderId(qr.id);
                            setIsQrOrdersModalOpen(false);
                            setMobilePosTab('cart');
                          }}
                          className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          <span>فتح في الكاشير للتحصيل</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          updateQrSelfOrderStatus(qr.id, qr.items.length === 0 ? 'completed' : 'cancelled', {
                            businessType,
                            salonGenderMode: propSalonGenderMode,
                          })
                        }
                        className="h-9 px-3 rounded-full border border-[var(--md-sys-color-outline-variant)] text-xs font-bold text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error-container)]/30 cursor-pointer"
                      >
                        {qr.items.length === 0 ? 'تمت الاستجابة' : 'إلغاء الطلب'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Shift X-Report Modal */}
      <ShiftXReportModal
        isOpen={isLocalXReportOpen}
        onClose={() => setIsLocalXReportOpen(false)}
        orders={orders.length > 0 ? orders : lastOrder ? [lastOrder] : []}
        zReports={zReports}
        openingFloat={openingFloat ?? (currentBranch as any).openingCash ?? 500}
        drawerPayoutsTotal={sumMoney(shiftDrawerExpenses.map((e) => e.amount || 0))}
        cashierName={cashierName}
        branchName={currentBranch.name}
        branchId={currentBranch.id}
        currency={currency}
        dialect={dialect}
        receiptSettings={receiptSettings}
      />

      {/* Floating Sticky Mobile Cart Bar when in catalog mode (clears h-14 mobile nav bar) */}
      {mobilePosTab === 'catalog' && cart.length > 0 && (
        <div className="fixed bottom-[64px] md:bottom-3 inset-x-3 z-30 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePosTab('cart')}
            className="w-full flex items-center justify-between p-2.5 rounded-2xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-lg border border-white/15 cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <ShoppingBag className="h-4 w-4" />
              </div>
              <div className="text-right min-w-0">
                <div className="text-[11px] font-bold truncate opacity-90">
                  {isEn
                    ? `${cart.reduce((s, i) => s + i.quantity, 0)} items in cart`
                    : `سلة البيع (${cart.reduce((s, i) => s + i.quantity, 0)} قطع)`}
                </div>
                <div className="text-sm font-mono tabular-nums font-extrabold">
                  {formatCurrency(total, currency, dialect)}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-white/20 font-bold text-xs shrink-0 whitespace-nowrap">
              <span>{isEn ? 'Pay Now' : 'عرض السلة والدفع'}</span>
              <span className="text-sm">←</span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
};
