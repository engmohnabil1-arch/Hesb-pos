export type Dialect = 'ar' | 'en' | 'egyptian' | 'english';
export type AppLanguage = 'ar' | 'en';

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

export type Currency = 'EGP' | 'SAR' | 'AED' | 'KWD';
export type ViewMode = 'tablet' | 'phone' | 'fullscreen' | 'code' | 'mobile';
export type ActiveTab =
  | 'dashboard'
  | 'pos'
  | 'tables'
  | 'delivery'
  | 'aggregators'
  | 'kds'
  | 'inventory'
  | 'wholesale'
  | 'suppliers'
  | 'expenses'
  | 'staff'
  | 'reports'
  | 'permissions'
  | 'code'
  | 'about';
export type UserRole = 'cashier' | 'manager' | 'accountant' | 'admin';

export type AppThemeId =
  | 'royal_gold'
  | 'morning_latte'
  | 'turquoise_copper'
  | 'roastery_emerald'
  | 'warm_mocha';

export type KitchenWorkflowMode =
  | 'dual_printers'
  | 'printer_plus_kds'
  | 'hybrid_printers_kds'
  | 'single_customer_print';

export type DeviceTargetEdition =
  | 'cashier_edition'
  | 'owner_edition'
  | 'barista_kds';

export type BusinessActivityMode =
  | 'restaurant_cafe'
  | 'cafe_only'
  | 'patisserie_sweets'
  | 'coffee_mill_only'
  | 'supermarket'
  | 'retail_fashion'
  | 'gym_fitness'
  | 'electrical_hardware'
  | 'bookstore_stationary'
  | 'perfumery'
  | 'produce_market'
  | 'beauty_salon'
  | 'general_commercial'
  | 'both';

export type GeneralSubActivityType =
  | 'gym_fitness'
  | 'hardware_electrical'
  | 'bookstore_stationary'
  | 'perfumery'
  | 'produce_market'
  | 'beauty_salon'
  | 'patisserie_sweets';

export interface CustomPerfumeFormula {
  id: string;
  formulaCode: string; // e.g., PRF-401
  customerName: string;
  customerPhone: string;
  primaryOilName: string;
  secondaryOilName?: string;
  oilRatioPct?: number; // e.g., 70 (70% primary / 30% secondary)
  bottleSizeMl: number; // 12 (Tola) | 20 | 30 | 50 | 100 | 250
  bottleTypeLabel?: string; // 'إعادة ملء زجاجة العميل (Refill)' | 'زجاجة كبس عادية' | 'زجاجة كريستال لوكس' | 'علبة هدايا قطيفة VIP'
  isRefillOnly?: boolean;
  concentrationPct: number; // 20 | 25 | 30 | 35 | 40 | 50
  oilGrams: number;
  primaryOilGrams?: number;
  secondaryOilGrams?: number;
  alcoholMl?: number;
  fixativeDrops: number;
  macerationNote?: string; // e.g., 'يُفضل التعتيق بالتبريد 48 ساعة لأعلى ثبات'
  oilOriginHouse?: string; // e.g., 'Givaudan سويسري بيور' | 'Luzi سويسري' | 'Argeville فرنسي'
  pricePaid: number;
  createdAt: string;
  notes?: string;
}

export interface GymMemberSubscription {
  id: string;
  memberCode: string; // e.g., GYM-1042
  biometricDeviceId?: string; // رقم البصمة على جهاز ZKTeco / البوابة (مثلاً 101)
  rfidCardCode?: string; // رقم كارت الـ RFID الممغنط
  name: string;
  phone: string;
  planName: string; // e.g., 'اشتراك شهري شامل (حديد + كارديو)'
  firstJoinDate?: string; // تاريخ أول اشتراك من ساعة ما اشترك
  startDate: string; // YYYY-MM-DD (بداية الباقة الحالية)
  endDate: string; // YYYY-MM-DD (نهاية الباقة الحالية)
  pricePaid: number;
  renewalsCountThisYear?: number; // جدد كام مرة في السنة
  monthlyAttendanceCount?: number; // عداد الحضور كام يوم في الشهر
  totalAttendanceDays?: number; // إجمالي أيام الحضور منذ الاشتراك
  attendanceDates?: string[]; // سجل تواريخ وأوقات الحضور
  reminderDaysBeforeExpiry?: number; // رسالة قبل انتهاء الاشتراك بكام يوم
  remainingPtSessions: number;
  remainingInbodyCount: number;
  invitationsRemaining?: number;
  assignedPtCaptain?: string;
  lastPtSessionIso?: string;
  isFrozen: boolean;
  frozenAtDate?: string;
  frozenDaysRemaining?: number;
  lastWhatsappReminderSentIso?: string;
  lastCheckInIso?: string;
  notes?: string;
}

export type SalonGenderMode = 'men_barber' | 'women_salon' | 'both';

export type SoftwareBrandId =
  | 'bunni_pro'
  | 'tahna_fengan'
  | 'barista_mill'
  | 'royal_bunn';

export interface SystemSetupConfig {
  deviceEdition: DeviceTargetEdition;
  kitchenWorkflow: KitchenWorkflowMode;
  themeId: AppThemeId;
  autoPrintOnCheckout: boolean;
  allowCashierThemeSwitch: boolean;
  taxRatePercent?: number;
  taxPricingMode?: 'tax_inclusive' | 'tax_exclusive';
  serviceChargePercent?: number;
  enableServiceCharge?: boolean;
  eInvoiceSystem?: 'eta_egypt' | 'zatca_sa' | 'standard';
  lockAfterPrint?: boolean;
  showHijriDate?: boolean;
  language?: 'ar' | 'en';
  defaultDeliveryFee?: number;
  defaultOpeningFloat?: number;
  /** ساعة فتح المحل بنظام 24 ساعة (0-23) — تُستخدم في توقع إقفال اليوم */
  shiftOpenHour?: number;
  /** ساعة إقفال المحل بنظام 24 ساعة (1-24) — لازم تكون بعد ساعة الفتح */
  shiftCloseHour?: number;
  blindShiftClosing?: boolean;
  businessType?: BusinessActivityMode;
  salonGenderMode?: SalonGenderMode;
  softwareBrandId?: SoftwareBrandId;
  ownerAlertEmail?: string;
  maxDailyVoidsThreshold?: number;
  maxDiscountPercentThreshold?: number;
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
  | 'shift_closed';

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
  eInvoiceSystem?: 'eta_egypt' | 'zatca_sa' | 'standard';
  lockAfterPrint?: boolean;
  showHijriDate?: boolean;
  zatcaSellerName?: string;
  zatcaVatNumber?: string;
  etaTaxRegistrationNumber?: string;
  etaBranchCode?: string;
  etaPosDeviceSerialNumber?: string;
  enableVirtualBrands?: boolean;
  paperWidth?: '80mm' | '58mm';
  ownerWhatsappPhone?: string;
}

export interface AppPermissions {
  cashier: {
    allowDiscount: boolean;
    maxDiscountPercent: number;
    allowVoid: boolean;
    allowManualDrawerOpen: boolean;
    canViewProfits: boolean;
    canEditPrices: boolean;
    canViewCustomerDatabase?: boolean;
    canAccessCallCenter?: boolean;
  };
  barista: {
    canPrepareOrders: boolean;
    canEditRecipes: boolean;
    canRecordRoastBatches: boolean;
  };
  manager: {
    canCloseShiftZReport: boolean;
    canReceiveSupplies: boolean;
    canApproveExpenses: boolean;
    canVoidAndRefund?: boolean;
    canEditMenu?: boolean;
    canViewNetProfits?: boolean;
  };
}

export interface ProductVariant {
  id: string;
  label: string;
  price: number;
  cost?: number;
  sku?: string;
  barcode?: string;
}

export interface ProductModifierOption {
  id: string;
  name: string;
  priceDelta: number;
}

export interface ProductModifierGroup {
  id: string;
  name: string;
  required?: boolean;
  maxSelect?: number;
  options: ProductModifierOption[];
}

export interface DynamicMenuCategory {
  id: string;
  nameAr: string;
  nameEn?: string;
  color?: string;
  sortOrder?: number;
  sourcePage?: 'front' | 'back' | 'both' | 'manual';
}

export interface CartItemSelectedModifier {
  groupName: string;
  optionName: string;
  priceDelta: number;
}

export interface Product {
  id: string;
  sku: string;
  barcode: string;
  nameAr: string;
  nameEg: string;
  nameEn: string;
  category:
    | 'specialty_beans'
    | 'espresso_drinks'
    | 'cold_signature'
    | 'pastries'
    | 'gear'
    | (string & {});
  categoryNameAr?: string;
  categoryNameEn?: string;
  description?: string;
  price: number;
  cost: number;
  stock: number;
  unit: string;
  variants?: ProductVariant[];
  modifiers?: ProductModifierGroup[];
  needsPriceReview?: boolean;
  reviewNote?: string;
  roastDegree?: 'فاتح (Light)' | 'وسط (Medium)' | 'سيتي بلس (City+)' | 'غامق (Dark)' | 'اسبريسو كلاسيك';
  origin?: string;
  flavorNotes?: string[];
  availableSizes?: string[];
  availableColors?: string[];
  imageUrl: string;
  lowStockThreshold: number;
  expiryDate?: string;
  isOutOfStock86?: boolean;
  isTaxExempt?: boolean;
  virtualBrandId?: string;
  wholesalePrice?: number;
  semiWholesalePrice?: number;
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
}

export function getCartItemUnitPrice(item: CartItem): number {
  if (typeof item.appliedUnitPrice === 'number' && Number.isFinite(item.appliedUnitPrice)) {
    return item.appliedUnitPrice;
  }
  return item.product.price;
}

export function getCartItemLineKey(item: CartItem): string {
  if (item.cartLineId) return item.cartLineId;
  const variantPart = item.selectedVariantId || item.selectedVariantLabel || '';
  const modPart = (item.selectedModifiers || [])
    .map((m) => `${m.groupName}:${m.optionName}`)
    .sort()
    .join('|');
  if (!variantPart && !modPart) return item.product.id;
  return `${item.product.id}__${variantPart}__${modPart}`;
}

export function getCartItemDisplayTitle(item: CartItem): string {
  const base = item.product.nameEg || item.product.nameAr;
  return item.selectedVariantLabel ? `${base} (${item.selectedVariantLabel})` : base;
}

export interface Order {
  id: string;
  orderNumber: string;
  timestamp: string;
  createdAtIso?: string;
  branch: string;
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
  paymentMethod:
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
  status: 'completed' | 'refunded' | 'pending';
  invoiceQrData?: string;
  refundReason?: string;
  refundedBy?: string;
  isWasteRefund?: boolean;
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
  // Delivery Aggregators
  aggregatorPlatform?: DeliveryAggregatorPlatform;
  aggregatorCommissionPercent?: number;
  aggregatorCommissionAmount?: number;
  netAfterAggregatorCommission?: number;
  aggregatorOrderReference?: string;
  // Cloud Kitchen Multi-Brand
  virtualBrandId?: string;
  virtualBrandName?: string;
  // Commercial Pricing Tier
  pricingTier?: 'retail' | 'semi_wholesale' | 'wholesale';
  pricingTierLabel?: string;
}

export interface RoastingBatch {
  id: string;
  batchNumber: string;
  beanName: string;
  origin: string;
  greenWeightKg: number;
  roastedWeightKg: number;
  lossPercentage: number;
  roastDegree: string;
  roasterName: string;
  machineId: string;
  date: string;
  cuppingScore: number;
  notes: string;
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
  category: 'green_beans' | 'packaging' | 'maintenance' | 'rent' | 'salaries' | 'utilities' | 'marketing' | string;
  amount: number;
  date: string;
  branch: string;
  paidTo?: string;
  paymentMethod?: string;
  receiptNumber?: string;
  approvedBy: string;
  isEdited?: boolean;
  originalAmount?: number;
  editReason?: string;
  lastEditedAt?: string;
}

export interface Employee {
  id: string;
  biometricDeviceId?: string; // كود الموظف على جهاز البصمة ZKTeco / Hikvision (مثل 101، 102)
  name: string;
  username?: string;
  password?: string;
  role: 'head_roaster' | 'branch_manager' | 'senior_barista' | 'cashier' | 'accountant';
  phone: string;
  nationalId: string;
  branch: string;
  baseSalary: number;
  joinDate: string;
  shift: 'صباحي (7 ص - 3 م)' | 'مسائي (3 م - 11 م)' | 'مرن' | string;
  attendanceStatus: 'present' | 'absent' | 'leave';
  checkInTime?: string;
  checkOutTime?: string;
  lateMinutesToday?: number;
  overtimeHoursThisMonth?: number;
  lastShiftHours?: number;
  totalHoursThisMonth?: number;
  photoUrl: string;
  monthlyOrdersHandled: number;
}

export interface Branch {
  id: string;
  name: string;
  city: string;
  taxNumber: string;
  phone: string;
  isMainRoastery: boolean;
}

export interface ShiftZReport {
  id: string;
  shiftNumber: string;
  date: string;
  branch: string;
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
  aggregatorSalesTotal?: number;
  aggregatorCommissionTotal?: number;
  aggregatorNetTotal?: number;
  aggregatorOrdersCount?: number;
  isXReport?: boolean;
  hijriDate?: string;
}

export interface RecipeIngredient {
  name: string;
  amount: number;
  unit: 'جرام' | 'مل' | 'حبة' | 'قطعة' | string;
  cost: number;
}

export interface BOMRecipe {
  id: string;
  productName: string;
  category: string;
  ingredients: RecipeIngredient[];
  totalCost: number;
  sellingPrice: number;
  profitMargin: number;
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
  elapsedMinutes: number;
  status: 'new' | 'preparing' | 'ready' | 'delivered';
  items: {
    name: string;
    quantity: number;
    grind?: string;
    notes?: string;
  }[];
}

export type AppDedicatedMode = 'pos' | 'admin' | 'kds';

export interface PairedPosDevice {
  id: string;
  name: string;
  deviceType: 'cashier_pos' | 'admin_console' | 'kitchen_kds';
  branchId: string;
  branchName: string;
  activationCode: string; // 5-digit Foodics/Square style code e.g. '84920'
  status: 'active' | 'deactivated'; // Green 🟢 vs Red 🔴
  isOnline: boolean;
  lastSyncIso: string;
  activeCashierName?: string;
  pendingOfflineOrders?: number;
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

export interface StoreRealtimeFeedState {
  storeId: string;
  dailySummaries: StoreDailySummary[];
  recentOrders: Order[];
  recentZReports: ShiftZReport[];
  recentExpenses: Expense[];
  recentAuditLogs: AuditLogEntry[];
  connectedDevices: StoreDeviceHeartbeat[];
  lastEventAtIso: string | null;
}


