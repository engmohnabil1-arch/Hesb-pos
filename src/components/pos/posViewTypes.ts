// POS view shared types + discount-unlock TTL. Extracted verbatim from PosView.tsx
// (Phase 7, step 11) — type-only move plus the one shared constant; no behaviour change.
import type {
  AppPermissions,
  BOMRecipe,
  Branch,
  CafeTable,
  CartItem,
  Currency,
  DeliveryDriver,
  Dialect,
  KdsTicket,
  Order,
  OrderType,
  PaymentMethod,
  Product,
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
} from '../../types';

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

const DISCOUNT_UNLOCK_TTL_MS = 3 * 60 * 1000;

export type { HeldCartOrder, PosViewProps };
export { DISCOUNT_UNLOCK_TTL_MS };
