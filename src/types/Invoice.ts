import { CartItemSelectedModifier, Product } from './Product';
import { UserRole } from './User';

export type Currency = 'EGP' | 'SAR' | 'AED' | 'KWD';

export type DeliveryAggregatorPlatform =
  | 'direct'
  | 'talabat'
  | 'hungerstation'
  | 'jahez'
  | 'mrsool'
  | 'careem'
  | 'toyou'
  | 'noon';

export interface DeliveryAggregatorConfig {
  id: DeliveryAggregatorPlatform;
  nameAr: string;
  nameEn: string;
  icon: string;
  defaultCommissionPercent: number;
  color: string;
}

export interface VirtualBrand {
  id: string;
  nameAr: string;
  nameEn: string;
  logoEmoji: string;
  color: string;
  receiptHeader?: string;
  receiptFooter?: string;
}

export type AuditActionType =
  | 'void_item'
  | 'waste_item'
  | 'clear_cart'
  | 'discount_applied'
  | 'reprint_receipt'
  | 'refund_order'
  | 'post_print_edit'
  | 'drawer_payout'
  | 'credit_sale'
  | 'shift_closed'
  | 'stocktake_adjustment';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actionType: AuditActionType;
  title?: string;
  description?: string;
  details?: string;
  reason?: string;
  cashierName: string;
  approvedBy?: string;
  authorizedBy?: string;
  orderNumber?: string;
  amountImpact?: number;
  isWaste?: boolean;
  branch?: string;
  branchId?: string;
}

export type OrderType = 'takeaway' | 'dine_in' | 'delivery';

export type DriverCommissionType = 'fixed_per_order' | 'percent_of_fee' | 'fixed_salary';

export interface DeliveryDriver {
  id: string;
  name: string;
  phone: string;
  vehicle: 'موتوسيكل' | 'سكوتر' | 'عجلة' | 'سيارة';
  licensePlate?: string;
  commissionType: DriverCommissionType;
  commissionValue: number;
  status: 'available' | 'on_delivery' | 'off_duty';
  activeDeliveriesCount: number;
  completedOrdersToday: number;
  totalCollectedCashToday: number;
  earnedCommissionToday: number;
  storeDueAmountToday: number;
}

export interface DeliveryDetails {
  customerName?: string;
  customerPhone?: string;
  customerAddress: string;
  buildingFloor?: string;
  deliveryFee: number;
  driverId?: string;
  driverName?: string;
  driverCommission: number;
  storeFeeShare: number;
  targetBranchId?: string;
  targetBranchName?: string;
  status: 'assigned' | 'out_for_delivery' | 'delivered';
}

export interface CafeTable {
  id: string;
  tableNumber: string;
  section: 'صالة داخلية' | 'تراس خارجي' | 'بار الاسبريسو' | string;
  capacity: number;
  status: 'available' | 'occupied' | 'reserved';
  elapsedMinutes?: number;
  waiterName?: string;
  billRequested?: boolean;
  activeOrder?: {
    orderNumber: string;
    items: CartItem[];
    subtotal: number;
    openedAt: string;
    openedAtIso?: string;
    elapsedMinutes?: number;
    customerName?: string;
    waiterName?: string;
    billRequested?: boolean;
    guestCount: number;
  };
}

export interface ReceiptSettings {
  cafeName: string;
  cafeSubName: string;
  storeAddress?: string;
  storePhone?: string;
  taxNumber: string;
  commercialRecord: string;
  footerNote: string;
  logoUrl?: string;
  logoWidth: number;
  showLogo: boolean;
  monochromeFilter: boolean;
  taxPricingMode?: 'tax_inclusive' | 'tax_exclusive';
  taxRatePercent?: number;
  serviceChargePercent?: number;
  enableServiceCharge?: boolean;
  serviceChargeTaxable?: boolean;
  deliveryTaxable?: boolean;
  eInvoiceSystem?: 'eta_egypt' | 'zatca_sa' | 'standard';
  lockAfterPrint?: boolean;
  showHijriDate?: boolean;
  zatcaSellerName?: string;
  zatcaVatNumber?: string;
  etaTaxRegistrationNumber?: string;
  etaBranchCode?: string;
  etaPosDeviceSerialNumber?: string;
  etaActivityCode?: string;
  businessType?: string;
  enableVirtualBrands?: boolean;
  paperWidth?: '80mm' | '58mm';
  ownerWhatsappPhone?: string;
}

export interface CartItemBomComponent {
  productId: string;
  /** Quantity consumed per 1 unit of this cart line in the component's stock unit. */
  quantity: number;
  unitCost?: number;
  label?: string;
}

export interface CartItem {
  cartLineId?: string;
  product: Product;
  quantity: number;
  selectedVariantId?: string;
  selectedVariantLabel?: string;
  selectedModifiers?: CartItemSelectedModifier[];
  selectedRoast?: string;
  selectedGrind?: string;
  selectedSize?: string;
  selectedColor?: string;
  notes?: string;
  pricingTier?: 'retail' | 'semi_wholesale' | 'wholesale';
  appliedUnitPrice?: number;
  /** Explicit service/manufactured line: no inventory movement, no product COGS. */
  isService?: boolean;
  /** Optional sold unit serial number consumed from product.serialNumbers upon commit. */
  serialNumber?: string;
  /** Per-line composite BOM breakdown (e.g., custom assorted sweets boxes). */
  bomComponents?: CartItemBomComponent[];
}

export function getCartItemUnitPrice(cartItem: CartItem): number {
  if (typeof cartItem.appliedUnitPrice === 'number' && Number.isFinite(cartItem.appliedUnitPrice)) {
    return cartItem.appliedUnitPrice;
  }
  return cartItem.product.price;
}

export function getCartItemLineKey(cartItem: CartItem): string {
  if (cartItem.cartLineId) return cartItem.cartLineId;
  const variantPart = cartItem.selectedVariantId || cartItem.selectedVariantLabel || '';
  const modifierPart = (cartItem.selectedModifiers || [])
    .map((modifier) => `${modifier.groupName}:${modifier.optionName}`)
    .sort()
    .join('|');
  const bomPart = (cartItem.bomComponents || [])
    .map((comp) => `${comp.productId}:${comp.quantity}`)
    .sort()
    .join('+');
  const attrPart = [
    cartItem.selectedSize || '',
    cartItem.selectedColor || '',
    cartItem.serialNumber || '',
    bomPart,
    cartItem.notes || '',
    typeof cartItem.appliedUnitPrice === 'number' ? String(cartItem.appliedUnitPrice) : '',
  ]
    .filter(Boolean)
    .join('|');
  if (!variantPart && !modifierPart && !attrPart) return cartItem.product.id;
  return `${cartItem.product.id}__${variantPart}__${modifierPart}__${attrPart}`;
}

export function getCartItemDisplayTitle(cartItem: CartItem): string {
  const baseName = cartItem.product.nameEg || cartItem.product.nameAr;
  return cartItem.selectedVariantLabel
    ? `${baseName} (${cartItem.selectedVariantLabel})`
    : baseName;
}

export type PaymentMethod =
  | 'cash'
  | 'card'
  | 'fawry'
  | 'instapay'
  | 'vodafone_cash'
  | 'apple_pay'
  | 'split'
  | 'credit'
  | 'mobile_wallet'
  | 'mada'
  | 'stc_pay'
  | 'tabby'
  | 'tamara'
  | 'aman';

export interface Invoice {
  id: string;
  orderNumber: string;
  timestamp: string;
  createdAtIso?: string;
  branch: string;
  branchId?: string;
  cashierName: string;
  orderType: OrderType;
  tableNumber?: string;
  guestCount?: number;
  customerName?: string;
  customerPhone?: string;
  deliveryDetails?: DeliveryDetails;
  items: CartItem[];
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  total: number;
  paidAmount?: number;
  changeAmount?: number;
  splitCashAmount?: number;
  splitCardAmount?: number;
  creditDueAmount?: number;
  printCount?: number;
  isEditedAfterPrint?: boolean;
  paymentMethod: PaymentMethod;
  status: 'completed' | 'refunded' | 'pending';
  invoiceQrData?: string;
  refundReason?: string;
  refundedBy?: string;
  refundedAtIso?: string;
  isWasteRefund?: boolean;
  isRefundCreditNote?: boolean;
  loyaltyPointsEarned?: number;
  loyaltyPointsUsed?: number;
  eInvoiceUuid?: string;
  eInvoiceHash?: string;
  zatcaTlvBase64?: string;
  etaReceiptJson?: string;
  etaStatus?: 'draft' | 'submitted' | 'valid' | 'rejected';
  isLocked?: boolean;
  isTaxInclusive?: boolean;
  serviceChargeAmount?: number;
  taxExemptAmount?: number;
  taxableAmount?: number;
  creditNoteNumber?: string;
  originalInvoiceNumber?: string;
  originalInvoiceUuid?: string;
  hijriDateString?: string;
  aggregatorPlatform?: DeliveryAggregatorPlatform;
  aggregatorCommissionPercent?: number;
  aggregatorCommissionAmount?: number;
  netAfterAggregatorCommission?: number;
  aggregatorOrderReference?: string;
  virtualBrandId?: string;
  virtualBrandName?: string;
  pricingTier?: 'retail' | 'semi_wholesale' | 'wholesale';
  pricingTierLabel?: string;
  partialRefundAmount?: number;
  partialRefundTaxAmount?: number;
  partialRefundCogsReversed?: number;
  partialRefundCashOutflow?: number;
  partialRefundAtIso?: string;
  // OWNER DECISION (store_credit): a return taken as store credit is a liability, not cash. These
  // two fields are the store's own ledger for it — the credit was OPENED on a return and is
  // redeemed (partly or fully) on a later invoice. Summing them is the exact outstanding balance.
  storeCreditOpenedAmount?: number;
  // OWNER DECISION (switchable validity): when the owner switches store-credit expiry ON, every
  // opened credit carries the last day it can be spent (ISO); absent = never expires.
  storeCreditOpenedExpiresAtIso?: string;
  storeCreditRedeemedAmount?: number;
  partialReturnedQuantities?: Record<string, number>;
  exchangeAdditionalCash?: number;
  exchangeAdditionalTax?: number;
  exchangeAdditionalCogs?: number;
}

export type Order = Invoice;

export interface ShiftSession {
  id: string;
  shiftNumber: string;
  cashierName: string;
  role: UserRole;
  branchName: string;
  openedAtIso: string;
  openedAtMs: number;
  openingCash: number;
  status: 'open' | 'closed';
  closedAtIso?: string;
}

export interface Supplier {
  id: string;
  name: string;
  companyName?: string;
  contactPerson: string;
  phone: string;
  email: string;
  originCountries: string[];
  rating: number;
  balanceDue: number;
  totalPurchases: number;
  lastDelivery: string;
  status: 'active' | 'inactive';
}

export interface Expense {
  id: string;
  title: string;
  category:
    | 'green_beans'
    | 'packaging'
    | 'maintenance'
    | 'rent'
    | 'salaries'
    | 'utilities'
    | 'marketing'
    | string;
  amount: number;
  date: string;
  createdAtIso?: string;
  branch: string;
  branchId?: string;
  paidTo?: string;
  paymentMethod?: string;
  vaultId?: 'cashier_drawer' | 'main_safe' | 'bank_account' | 'digital_wallet';
  receiptNumber?: string;
  approvedBy: string;
  isEdited?: boolean;
  originalAmount?: number;
  editReason?: string;
  lastEditedAt?: string;
}

export interface ShiftZReport {
  id: string;
  shiftNumber: string;
  date: string;
  createdAtIso?: string;
  openedAtIso?: string;
  shiftDurationHours?: number;
  isShortShift?: boolean;
  branch: string;
  branchId?: string;
  cashierName: string;
  openingCash: number;
  drawerPayouts?: number;
  extraExpensesTitle?: string;
  expectedCash: number;
  actualCashCounted: number;
  difference: number;
  visaTotal: number;
  actualVisaCounted?: number;
  visaDifference?: number;
  instapayTotal: number;
  actualInstapayCounted?: number;
  instapayDifference?: number;
  totalExpectedAllMethods?: number;
  totalActualAllMethods?: number;
  totalDifferenceAllMethods?: number;
  ordersCount: number;
  totalShiftSales: number;
  notes: string;
  madaTotal?: number;
  stcPayTotal?: number;
  applePayTotal?: number;
  vodafoneCashTotal?: number;
  fawryTotal?: number;
  amanTotal?: number;
  tabbyTotal?: number;
  tamaraTotal?: number;
  creditSalesTotal?: number;
  taxTotalCollected?: number;
  serviceChargeCollected?: number;
  taxExemptSalesTotal?: number;
  refundsTotal?: number;
  refundsCount?: number;
  creditNotesCount?: number;
  // OWNER DECISION (store_credit): credit opened and redeemed during this shift.
  storeCreditOpenedTotal?: number;
  storeCreditRedeemedTotal?: number;
  aggregatorSalesTotal?: number;
  aggregatorCommissionTotal?: number;
  aggregatorNetTotal?: number;
  aggregatorOrdersCount?: number;
  isXReport?: boolean;
  hijriDate?: string;
}

export interface WholesaleCustomer {
  id: string;
  businessName: string;
  contactPerson: string;
  phone: string;
  address: string;
  balanceDue: number;
  creditLimit: number;
  totalPurchased?: number;
  discountRate: number;
  lastOrderDate: string;
}

export interface DeliveryCustomer {
  id: string;
  name: string;
  phone: string;
  altPhone?: string;
  address: string;
  zone?: string;
  buildingFloor?: string;
  landmark?: string;
  defaultDeliveryFee: number;
  preferredBranch?: string;
  notes?: string;
  ordersCount: number;
  totalSpent: number;
  lastOrderDate: string;
  lastOrderItems?: CartItem[];
}

export interface KdsTicket {
  id: string;
  orderNumber: string;
  branch?: string;
  customerName?: string;
  timestamp: string;
  createdAtIso?: string;
  elapsedMinutes: number;
  status: 'new' | 'preparing' | 'ready' | 'delivered';
  items: {
    name: string;
    quantity: number;
    category?: string;
    grind?: string;
    modifiersText?: string;
    notes?: string;
  }[];
}

export interface StoreDailySummary {
  ownerId: string;
  storeId: string;
  dateKey: string;
  branchName: string;
  totalSales: number;
  cashSales: number;
  cardSales: number;
  walletSales: number;
  creditSales: number;
  expensesTotal: number;
  refundsTotal: number;
  ordersCount: number;
  refundsCount: number;
  lastOrderNumber: string;
  lastEventAtIso: string;
}

export interface StoreDeviceHeartbeat {
  ownerId: string;
  storeId: string;
  deviceId: string;
  deviceName: string;
  deviceRole: 'pos' | 'admin' | 'kds' | 'full';
  platform: 'electron' | 'pwa' | 'android' | 'web';
  branchName: string;
  activeCashierName: string;
  isOnline: boolean;
  pendingOutboxCount: number;
  lastHeartbeatIso: string;
}

/** Cloud feeds that are showing only their newest page on this device. */
export type StoreFeedTruncationKey =
  | 'dailySummaries'
  | 'orders'
  | 'zReports'
  | 'expenses'
  | 'auditLogs';

export interface StoreRealtimeFeedState {
  storeId: string;
  dailySummaries: StoreDailySummary[];
  recentOrders: Invoice[];
  recentZReports: ShiftZReport[];
  recentExpenses: Expense[];
  recentAuditLogs: AuditLogEntry[];
  connectedDevices: StoreDeviceHeartbeat[];
  /** Orders whose cloud document was deleted — other terminals must drop them locally too. */
  deletedOrderIds?: string[];
  lastEventAtIso: string | null;
  /** Set when a feed came back at its maximum size, so older events are not on this device. */
  feedTruncation?: Partial<Record<StoreFeedTruncationKey, boolean>>;
}
