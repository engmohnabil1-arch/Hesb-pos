import React from 'react';
import {
  Plus,
  Minus,
  Trash2,
  Tag,
  Banknote,
  Check,
  CheckCircle2,
  ShoppingBag,
  Lock,
  Bike,
  PauseCircle,
  User,
  Receipt,
  SlidersHorizontal,
  Scale,
  RotateCcw,
  Coins,
  Award,
  Users,
  Scissors,
  ArrowRight,
  Split,
} from 'lucide-react';
import {
  Branch,
  BusinessActivityMode,
  CafeTable,
  CartItem,
  Currency,
  DeliveryCustomer,
  DeliveryDriver,
  Dialect,
  OrderType,
  PaymentMethod,
  UserRole,
  getCartItemDisplayTitle,
  getCartItemLineKey,
  getCartItemUnitPrice,
} from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { addMoney, multiplyMoney, roundMoney } from '../../utils/money';
import { DiningTableGraphic, RealTableIcon } from '../DiningTableGraphic';
import { LoyaltyCustomerAccount } from '../ComboDealsModal';

const DRINK_SUGAR_OPTIONS = ['سادة', 'على الريحة', 'مظبوط', 'زيادة', 'عسل نحل', 'سكر دايت'];
const DRINK_EXTRA_OPTIONS = [
  'حليب كامل',
  'حليب شوفان',
  'خالي الدسم',
  'دبل شوت إسبريسو',
  'ثلج خفيف',
  'بدون ثلج',
];
const PASTRY_SERVE_OPTIONS = [
  'تقديم في طبق بالصالة',
  'تغليف سفري',
  'تسخين قبل التقديم',
  'إضافة صوص نوتيلا/لوتس/بستاشيو',
];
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

export interface CartProps {
  cart: CartItem[];
  totalItemsCount: number;
  cashierName: string;
  branchName: string;
  branches: Branch[];
  userRole: UserRole;
  businessType: BusinessActivityMode;
  salonGenderMode: 'men_barber' | 'women_salon';
  activeSalonStylist: string;
  currency: Currency;
  dialect: Dialect;
  isEnglish: boolean;
  isEditingPrintedOrder: boolean;
  editingOrderNumber: string | null;
  orderType: OrderType;
  onChangeOrderType: (orderType: OrderType) => void;
  paymentMethod: PaymentMethod;
  tables: CafeTable[];
  selectedTableId: string;
  selectedTable?: CafeTable;
  onSelectTableId: (tableId: string) => void;
  guestCount: number;
  onChangeGuestCount: (updater: number | ((prev: number) => number)) => void;
  drivers: DeliveryDriver[];
  selectedDriverId: string;
  onSelectDriverId: (driverId: string) => void;
  deliveryFee: number;
  defaultDeliveryFee: number;
  onChangeDeliveryFee: (fee: number) => void;
  deliveryCustomers: DeliveryCustomer[];
  matchedDeliveryCustomer?: DeliveryCustomer;
  deliveryCustomerSuggestions: DeliveryCustomer[];
  onSelectDeliveryCustomer: (customer: DeliveryCustomer) => void;
  onOpenDeliveryCrm?: () => void;
  canCashierViewCustomerDb: boolean;
  canCashierAccessCallCenter: boolean;
  deliveryTargetBranch: string;
  onChangeDeliveryTargetBranch: (branchName: string) => void;
  customerPhone: string;
  onChangeCustomerPhone: (phone: string) => void;
  customerName: string;
  onChangeCustomerName: (name: string) => void;
  customerAddress: string;
  onChangeCustomerAddress: (address: string) => void;
  onRepeatCustomerOrder: (items: CartItem[]) => void;
  expandedItemProductId: string | null;
  onToggleExpandItem: (lineKey: string | null) => void;
  onUpdateQuantity: (lineKey: string, delta: number) => void;
  onSetExactQuantity: (lineKey: string, exactQuantity: number) => void;
  onRemoveItem: (lineKey: string) => void;
  onClearEntireCart: () => void;
  onUpdateItemDetails: (lineKey: string, updates: Partial<CartItem>) => void;
  onAppendNoteTag: (lineKey: string, tag: string) => void;
  onAdjustSalonLinePrice: (lineKey: string, extraAmount: number) => void;
  showCustomerPanel: boolean;
  onToggleCustomerPanel: () => void;
  showDiscountPanel: boolean;
  onOpenDiscountPanel: () => void;
  isDiscountUnlockedByManager: boolean;
  discountPercent: number;
  maxDiscountAllowed: number;
  onChangeDiscountPercent: (value: number) => void;
  promoCode: string;
  onChangePromoCode: (code: string) => void;
  onApplyPromoCode: () => void;
  loyaltyCustomers: LoyaltyCustomerAccount[];
  matchedLoyaltyCustomer?: LoyaltyCustomerAccount;
  availableCustomerCashbackEgp: number;
  earnedPointsThisOrder: number;
  redeemedCashbackEgp: number;
  onToggleRedeemCashback: () => void;
  onOpenAllLoyaltyCustomers: () => void;
  onOpenSplitBillModal: () => void;
  onHoldCurrentOrder: () => void;
  isMobileCartTab: boolean;
  onReturnToCatalogMobile: () => void;
}

export const Cart: React.FC<CartProps> = ({
  cart,
  totalItemsCount,
  cashierName,
  branchName,
  branches,
  userRole,
  businessType,
  salonGenderMode,
  activeSalonStylist,
  currency,
  dialect,
  isEnglish,
  isEditingPrintedOrder,
  editingOrderNumber,
  orderType,
  onChangeOrderType,
  paymentMethod,
  tables,
  selectedTableId,
  selectedTable,
  onSelectTableId,
  guestCount,
  onChangeGuestCount,
  drivers,
  selectedDriverId,
  onSelectDriverId,
  deliveryFee,
  defaultDeliveryFee,
  onChangeDeliveryFee,
  deliveryCustomers,
  matchedDeliveryCustomer,
  deliveryCustomerSuggestions,
  onSelectDeliveryCustomer,
  onOpenDeliveryCrm,
  canCashierViewCustomerDb,
  canCashierAccessCallCenter,
  deliveryTargetBranch,
  onChangeDeliveryTargetBranch,
  customerPhone,
  onChangeCustomerPhone,
  customerName,
  onChangeCustomerName,
  customerAddress,
  onChangeCustomerAddress,
  onRepeatCustomerOrder,
  expandedItemProductId,
  onToggleExpandItem,
  onUpdateQuantity,
  onSetExactQuantity,
  onRemoveItem,
  onClearEntireCart,
  onUpdateItemDetails,
  onAppendNoteTag,
  onAdjustSalonLinePrice,
  showCustomerPanel,
  onToggleCustomerPanel,
  showDiscountPanel,
  onOpenDiscountPanel,
  isDiscountUnlockedByManager,
  discountPercent,
  maxDiscountAllowed,
  onChangeDiscountPercent,
  promoCode,
  onChangePromoCode,
  onApplyPromoCode,
  loyaltyCustomers,
  matchedLoyaltyCustomer,
  availableCustomerCashbackEgp,
  earnedPointsThisOrder,
  redeemedCashbackEgp,
  onToggleRedeemCashback,
  onOpenAllLoyaltyCustomers,
  onOpenSplitBillModal,
  onHoldCurrentOrder,
  isMobileCartTab,
  onReturnToCatalogMobile,
}) => {
  const isDirectTwoChannelBusiness =
    businessType === 'retail_fashion' ||
    businessType === 'supermarket' ||
    businessType === 'electrical_hardware' ||
    businessType === 'bookstore_stationary' ||
    businessType === 'perfumery' ||
    businessType === 'produce_market' ||
    businessType === 'patisserie_sweets' ||
    businessType === 'coffee_mill_only' ||
    businessType === 'general_commercial';

  // Keep the newest line in view: a long order used to grow below the fold with no sign of it.
  const cartListRef = React.useRef<HTMLDivElement | null>(null);
  const previousCartLength = React.useRef(cart.length);
  React.useEffect(() => {
    const list = cartListRef.current;
    if (list && cart.length > previousCartLength.current) {
      list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
    }
    previousCartLength.current = cart.length;
  }, [cart.length]);

  return (
    <>
      {isMobileCartTab && (
        <button
          type="button"
          onClick={onReturnToCatalogMobile}
          className="lg:hidden flex items-center justify-center gap-2 w-full h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-bold transition-colors cursor-pointer"
        >
          <ArrowRight className="h-4 w-4 rotate-180 rtl:rotate-0 text-[var(--md-sys-color-on-surface-variant)]" />
          <span>
            {isEnglish ? 'Back to Products & Add Items' : 'العودة لقائمة الأصناف (إضافة المزيد)'}
          </span>
        </button>
      )}

      <div className="flex flex-col flex-1 min-h-[300px] gap-2">
        {/* Clean M3 Ticket Header */}
        <div className="shrink-0 pb-2.5 border-b border-[var(--md-sys-color-outline-variant)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
              <Receipt className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] truncate">
                  {isEnglish ? 'Current Order' : 'فاتورة البيع الحالية'}
                </span>
              </div>
              <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium truncate">
                {cashierName} · {branchName}
                {cart.length > 0 ? ` · ${totalItemsCount} ${isEnglish ? 'items' : 'قطعة'}` : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {cart.length > 0 && (
              <button
                type="button"
                onClick={onClearEntireCart}
                className="h-8 px-3 rounded-full bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/50 hover:bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] hover:text-white border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                title={userRole === 'cashier' ? 'يتطلب باسورد المدير لإلغاء الفاتورة' : 'تفريغ السلة'}
              >
                {userRole === 'cashier' && <Lock className="h-3 w-3" />}
                <RotateCcw className="h-3 w-3" />
                <span>{isEnglish ? 'Clear' : 'إلغاء'}</span>
              </button>
            )}
          </div>
        </div>

        {isEditingPrintedOrder && (
          <div className="shrink-0 p-2.5 rounded-xl bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/40 border border-[var(--md-sys-color-on-tertiary-container)] dark:border-[var(--md-sys-color-on-tertiary-container)]/60 flex items-center justify-between text-xs text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] font-bold">
            <span>تعديل فاتورة مطبوعة ({editingOrderNumber}) بموافقة المدير</span>
            <span className="text-[11px] font-mono text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]">تحت المراجعة</span>
          </div>
        )}

        {/* Order Type Selector (MD3 Segmented) */}
        {businessType === 'gym_fitness' ? (
          <div className="p-3 bg-[var(--md-sys-color-surface-container-low)] rounded-2xl border border-[var(--md-sys-color-outline-variant)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="h-4 w-4 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] shrink-0" />
              <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                كاشير الجيم المباشر (تفعيل اشتراكات · PT · البروتين بار)
              </span>
            </div>
            <span className="text-[11px] font-bold text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] whitespace-nowrap shrink-0">
              استقبال النادي
            </span>
          </div>
        ) : businessType === 'beauty_salon' ? (
          <div className="p-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Scissors
                className={`h-4 w-4 shrink-0 ${
                  salonGenderMode === 'women_salon' ? 'text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]' : 'text-[var(--md-sys-color-primary)]'
                }`}
              />
              <span className="text-xs font-bold truncate">الكرسي / المختص: {activeSalonStylist}</span>
            </div>
            <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] whitespace-nowrap shrink-0">
              خدمة بالصالون
            </span>
          </div>
        ) : isDirectTwoChannelBusiness ? (
          <div className="grid grid-cols-2 gap-1 p-1 bg-[var(--md-sys-color-surface-container)] rounded-full border border-[var(--md-sys-color-outline-variant)]">
            <button
              type="button"
              onClick={() => onChangeOrderType('takeaway')}
              className={`h-9 flex items-center justify-center gap-2 px-3 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                orderType === 'takeaway'
                  ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] shadow-xs'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              <ShoppingBag className="h-4 w-4 shrink-0" />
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
                  ? 'بيع ووزن مباشر'
                  : businessType === 'patisserie_sweets'
                  ? 'بيع مباشر بالحلواني'
                  : businessType === 'coffee_mill_only'
                  ? 'بيع مباشر بالمخبز والفرن'
                  : 'بيع مباشر بالكاشير'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onChangeOrderType('delivery')}
              className={`h-9 flex items-center justify-center gap-2 px-3 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                orderType === 'delivery'
                  ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] shadow-xs'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              <Bike className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {businessType === 'retail_fashion'
                  ? 'شحن وتوصيل'
                  : businessType === 'electrical_hardware'
                  ? 'توريد للموقع'
                  : 'توصيل دليفري'}
              </span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1 p-1 bg-[var(--md-sys-color-surface-container)] rounded-full border border-[var(--md-sys-color-outline-variant)]">
            <button
              type="button"
              onClick={() => onChangeOrderType('takeaway')}
              className={`h-9 flex items-center justify-center gap-1.5 px-2 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                orderType === 'takeaway'
                  ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] shadow-xs'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              <ShoppingBag className="h-4 w-4 shrink-0" />
              <span>{isEnglish ? 'Takeaway' : 'سفري'}</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeOrderType('dine_in')}
              className={`h-9 flex items-center justify-center gap-1.5 px-2 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                orderType === 'dine_in'
                  ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] shadow-xs'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              <RealTableIcon className="h-4 w-4 shrink-0" />
              <span>{isEnglish ? 'Dine-In' : 'صالة'}</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeOrderType('delivery')}
              className={`h-9 flex items-center justify-center gap-1.5 px-2 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                orderType === 'delivery'
                  ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] shadow-xs'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              <Bike className="h-4 w-4 shrink-0" />
              <span>{isEnglish ? 'Delivery' : 'دليفري'}</span>
            </button>
          </div>
        )}

        {orderType === 'dine_in' && (
          <div className="shrink-0 max-h-[140px] overflow-y-auto p-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-2 text-xs">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start bg-[var(--md-sys-color-surface-container-lowest)] rounded-xl border border-[var(--md-sys-color-outline-variant)] px-3 py-2">
                <DiningTableGraphic
                  tableNumber={selectedTable?.tableNumber || 'T1'}
                  guestCount={guestCount}
                  capacity={selectedTable?.capacity || 4}
                  status={selectedTable?.status === 'occupied' ? 'occupied' : 'available'}
                  size="sm"
                />
                <div className="space-y-1 text-right">
                  <label htmlFor="pos-table-select" className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                    اختيار الطاولة:
                  </label>
                  <select
                    id="pos-table-select"
                    value={selectedTableId}
                    onChange={(event) => {
                      const nextId = event.target.value;
                      onSelectTableId(nextId);
                      const foundTable = tables.find((table) => table.id === nextId);
                      if (foundTable?.activeOrder?.guestCount) {
                        onChangeGuestCount(foundTable.activeOrder.guestCount);
                      }
                    }}
                    className="rounded-xl px-2.5 py-1.5 text-xs font-bold focus:outline-none cursor-pointer"
                  >
                    {tables.map((table) => (
                      <option key={table.id} value={table.id}>
                        طاولة {table.tableNumber} — {table.section} (
                        {table.status === 'occupied' ? 'مشغولة' : `سعة ${table.capacity}`})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="w-full sm:w-auto flex flex-col items-stretch sm:items-end gap-1.5">
                <div className="flex items-center justify-between sm:justify-end gap-2">
                  <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)]" />
                    <span>الضيوف:</span>
                  </span>

                  <div className="inline-flex items-center gap-1.5 bg-[var(--md-sys-color-surface-container-lowest)] rounded-full border border-[var(--md-sys-color-outline-variant)] p-1">
                    <button
                      type="button"
                      aria-label="تقليل عدد الأفراد"
                      onClick={() => onChangeGuestCount((prev) => Math.max(1, prev - 1))}
                      disabled={guestCount <= 1}
                      className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error-container)]/50 hover:text-[var(--md-sys-color-error)] dark:hover:text-[var(--md-sys-color-error)] disabled:opacity-40 text-[var(--md-sys-color-on-surface)] flex items-center justify-center font-bold transition cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5 stroke-[2.5]" />
                    </button>

                    <div className="min-w-[44px] text-center px-1">
                      <span className="font-mono text-sm font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                        {guestCount}
                      </span>
                    </div>

                    <button
                      type="button"
                      aria-label="زيادة عدد الأفراد"
                      onClick={() => onChangeGuestCount((prev) => Math.min(12, prev + 1))}
                      className="h-8 w-8 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center font-bold transition cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {orderType === 'delivery' && (
          <div className="shrink-0 max-h-[155px] overflow-y-auto p-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-2 text-xs">
            {canCashierViewCustomerDb && (
              <div className="flex items-center justify-between gap-1.5 pb-2 border-b border-[var(--md-sys-color-outline-variant)]">
                <select
                  aria-label="اختيار عميل دليفري محفوظ"
                  value={matchedDeliveryCustomer?.id || ''}
                  onChange={(event) => {
                    const found = deliveryCustomers.find((cust) => cust.id === event.target.value);
                    if (found) onSelectDeliveryCustomer(found);
                  }}
                  className="flex-1 rounded-xl px-2.5 py-2 font-bold text-xs focus:outline-none"
                >
                  <option value="">
                    اختر عميل دليفري محفوظ ({deliveryCustomers.length} عميل)...
                  </option>
                  {deliveryCustomers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name} — {customer.phone} (
                      {customer.zone || customer.address.slice(0, 20)})
                    </option>
                  ))}
                </select>

                {onOpenDeliveryCrm && (
                  <button
                    type="button"
                    onClick={onOpenDeliveryCrm}
                    className="shrink-0 h-9 px-3 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-secondary-container)] hover:text-[var(--md-sys-color-on-secondary-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-bold text-xs transition-all cursor-pointer whitespace-nowrap"
                  >
                    سجل العملاء
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <input
                type="tel"
                aria-label="موبايل العميل"
                placeholder="موبايل العميل..."
                value={customerPhone}
                onChange={(event) => {
                  const phoneVal = event.target.value;
                  onChangeCustomerPhone(phoneVal);
                  const exactMatch = deliveryCustomers.find(
                    (cust) => cust.phone === phoneVal.trim() || cust.altPhone === phoneVal.trim()
                  );
                  if (exactMatch) {
                    onChangeCustomerName(exactMatch.name);
                    onChangeCustomerAddress(exactMatch.address);
                    onChangeDeliveryFee(exactMatch.defaultDeliveryFee || defaultDeliveryFee);
                  }
                }}
                className="w-full rounded-xl px-3 py-2 font-mono tabular-nums text-xs focus:outline-none"
              />
              <input
                type="text"
                aria-label="اسم العميل"
                placeholder="اسم العميل..."
                value={customerName}
                onChange={(event) => onChangeCustomerName(event.target.value)}
                className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
              />
            </div>

            {deliveryCustomerSuggestions.length > 0 && (
              <div className="rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] p-2 space-y-1">
                <div className="text-[11px] text-[var(--md-sys-color-primary)] font-bold px-1">
                  عملاء مسجلين (اضغط للتعبئة):
                </div>
                {deliveryCustomerSuggestions.map((customer) => (
                  <button
                    key={customer.id}
                    type="button"
                    onClick={() => onSelectDeliveryCustomer(customer)}
                    className="w-full text-right p-2 rounded-xl hover:bg-[var(--md-sys-color-surface-container-low)] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[var(--md-sys-color-on-surface)] text-xs truncate">
                        {customer.name}{' '}
                        <span className="font-mono tabular-nums text-[var(--md-sys-color-primary)]">
                          ({customer.phone})
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">{customer.address}</div>
                    </div>
                    <span className="shrink-0 px-2.5 py-1 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] text-[11px] font-bold">
                      اختر
                    </span>
                  </button>
                ))}
              </div>
            )}

            {matchedDeliveryCustomer && (
              <div className="p-2.5 rounded-xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/40 border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)]/60 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)] flex items-center gap-1">
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      عميل مسجل (<span className="tabular-nums">{matchedDeliveryCustomer.ordersCount}</span>{' '}
                      طلبات سابقة)
                    </span>
                  </div>
                  {matchedDeliveryCustomer.notes && (
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                      ملاحظة: {matchedDeliveryCustomer.notes}
                    </div>
                  )}
                </div>
                {matchedDeliveryCustomer.lastOrderItems &&
                  matchedDeliveryCustomer.lastOrderItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onRepeatCustomerOrder(matchedDeliveryCustomer.lastOrderItems || [])
                      }
                      className="shrink-0 px-2.5 py-1.5 rounded-full bg-[var(--hesba-warn)] hover:bg-[var(--hesba-warn)] text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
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
              onChange={(event) => onChangeCustomerAddress(event.target.value)}
              className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
            />

            {canCashierAccessCallCenter && branches.length > 0 && (
              <div className="flex items-center justify-between gap-2 bg-[var(--md-sys-color-surface-container-lowest)] px-2.5 py-1.5 rounded-xl border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)]/60">
                <label htmlFor="pos-delivery-branch" className="text-xs font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)] shrink-0">
                  فرع التنفيذ:
                </label>
                <select
                  id="pos-delivery-branch"
                  value={deliveryTargetBranch}
                  onChange={(event) => onChangeDeliveryTargetBranch(event.target.value)}
                  className="flex-1 rounded-xl px-2 py-1 font-bold text-xs focus:outline-none"
                >
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.name}>
                      {branch.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <select
                aria-label="اختيار المندوب"
                value={selectedDriverId}
                onChange={(event) => onSelectDriverId(event.target.value)}
                className="flex-1 rounded-xl px-2.5 py-2 text-xs focus:outline-none"
              >
                {drivers.map((driver) => (
                  <option key={driver.id} value={driver.id}>
                    {driver.name}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-1">
                {[15, 25, 35].map((feeOption) => (
                  <button
                    key={feeOption}
                    type="button"
                    onClick={() => onChangeDeliveryFee(feeOption)}
                    className={`h-9 px-2.5 rounded-full text-xs font-mono font-bold tabular-nums cursor-pointer ${
                      deliveryFee === feeOption
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                        : 'bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                    }`}
                  >
                    {feeOption}ج
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Cart Items List — Flex-1 so it ALWAYS scrolls independently without pushing Pay buttons off screen */}
        <div ref={cartListRef} className="flex-1 min-h-[150px] overflow-y-auto overscroll-contain divide-y divide-[var(--md-sys-color-outline-variant)]/70 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-1.5">
          {cart.length === 0 ? (
            <div className="py-8 text-center text-[var(--md-sys-color-on-surface-variant)]">
              <div className="mx-auto h-10 w-11 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center text-[var(--md-sys-color-primary)] mb-2">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <p className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                {isEnglish ? 'Cart is empty' : 'السلة فارغة حالياً'}
              </p>
              <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                {isEnglish
                  ? 'Tap any product on the left or scan a barcode'
                  : 'اضغط على أي صنف من القائمة أو امسح الباركود مباشرة'}
              </p>
            </div>
          ) : (
            cart.map((cartItem, lineIndex) => {
              const lineKey = getCartItemLineKey(cartItem);
              const unitPrice = getCartItemUnitPrice(cartItem);
              const lineTotal = multiplyMoney(unitPrice, cartItem.quantity);
              const displayTitle = getCartItemDisplayTitle(cartItem);
              const isExpanded = expandedItemProductId === lineKey;
              const isDrink =
                cartItem.product.category === 'espresso_drinks' ||
                cartItem.product.category === 'cold_signature';
              const isBeans = cartItem.product.category === 'specialty_beans';
              const isPastry = cartItem.product.category === 'pastries';

              return (
                <div key={lineKey} className="py-2 px-1.5 space-y-1.5 hover:bg-[var(--md-sys-color-surface-container-lowest)] rounded-xl transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-start gap-2 flex-1 min-w-0">
                      <span className="h-6 w-6 rounded-lg bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {lineIndex + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h5 className="font-extrabold text-sm text-[var(--md-sys-color-on-surface)] truncate">{displayTitle}</h5>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                          <span className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                            {unitPrice} ج
                          </span>
                          {cartItem.selectedModifiers && cartItem.selectedModifiers.length > 0 && (
                            <span className="text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] font-semibold">
                              · +{cartItem.selectedModifiers.map((mod) => mod.optionName).join('، ')}
                            </span>
                          )}
                          {cartItem.selectedSize && (
                            <span className="text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] font-semibold">
                              · مقاس: {cartItem.selectedSize}
                            </span>
                          )}
                          {cartItem.selectedColor && (
                            <span className="text-[var(--md-sys-color-on-surface-variant)] dark:text-[var(--md-sys-color-on-surface-variant)] font-semibold">
                              · لون: {cartItem.selectedColor}
                            </span>
                          )}
                          {cartItem.notes && (
                            <span className="text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] font-semibold">· {cartItem.notes}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Touch Quantity Stepper (>=40px touch buttons) */}
                    <div className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-lowest)] rounded-xl border border-[var(--md-sys-color-outline-variant)] p-0.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`تقليل كمية ${displayTitle}`}
                        onClick={() => onUpdateQuantity(lineKey, -1)}
                        title={
                          userRole === 'cashier' ? 'تقليل الكمية يتطلب باسورد المدير' : 'تقليل الكمية'
                        }
                        className="h-9 w-10 flex items-center justify-center rounded-lg text-[var(--md-sys-color-on-surface-variant)] bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error-container)]/50 hover:text-[var(--md-sys-color-error)] dark:hover:text-[var(--md-sys-color-error)] transition cursor-pointer"
                      >
                        <Minus className="h-4 w-4 stroke-[2.5]" />
                      </button>
                      <span className="min-w-[28px] text-center font-mono font-extrabold text-[var(--md-sys-color-on-surface)] text-sm tabular-nums">
                        {cartItem.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`زيادة كمية ${displayTitle}`}
                        onClick={() => onUpdateQuantity(lineKey, 1)}
                        className="h-9 w-10 flex items-center justify-center rounded-lg text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] transition cursor-pointer"
                      >
                        <Plus className="h-4 w-4 stroke-[2.5]" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className="font-mono font-extrabold text-sm text-[var(--md-sys-color-on-surface)] min-w-[58px] text-left tabular-nums">
                        {lineTotal.toFixed(2)} ج
                      </span>

                      {businessType !== 'produce_market' && businessType !== 'beauty_salon' && (
                        <button
                          type="button"
                          aria-label="تخصيص الصنف"
                          onClick={() => onToggleExpandItem(isExpanded ? null : lineKey)}
                          className={`h-9 w-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                            isExpanded
                              ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                              : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-surface)]'
                          }`}
                          title="تخصيص الصنف"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        aria-label={`حذف ${displayTitle}`}
                        onClick={() => onRemoveItem(lineKey)}
                        title={
                          userRole === 'cashier'
                            ? 'حذف الصنف يتطلب باسورد المدير وتحديد السبب'
                            : 'حذف الصنف'
                        }
                        className="h-9 w-9 rounded-xl text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-error)] dark:hover:text-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error-container)]/50 flex items-center justify-center transition cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {businessType === 'produce_market' && (
                    <div className="space-y-1.5 bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] p-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)] ml-1 flex items-center gap-1">
                          <Scale className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]" />
                          <span>الوزن:</span>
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
                        ].map((weightOpt) => {
                          const isCurrentWeight = Math.abs(cartItem.quantity - weightOpt.q) < 0.01;
                          return (
                            <button
                              key={weightOpt.lbl}
                              type="button"
                              onClick={() => onSetExactQuantity(lineKey, weightOpt.q)}
                              className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                isCurrentWeight
                                  ? 'bg-[var(--md-sys-color-primary)] text-white'
                                  : 'bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:border-[var(--md-sys-color-primary)]'
                              }`}
                            >
                              {weightOpt.lbl}
                            </button>
                          );
                        })}
                      </div>

                      {unitPrice > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[var(--md-sys-color-outline-variant)]">
                          <span className="text-xs font-bold text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] ml-1 flex items-center gap-1">
                            <Banknote className="h-3.5 w-3.5 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]" />
                            <span>بالمبلغ:</span>
                          </span>
                          {[10, 15, 20, 25, 30, 50, 100].map((egpAmt) => {
                            const targetQty = Number((egpAmt / unitPrice).toFixed(3));
                            const currentLineTotal = Math.round(multiplyMoney(unitPrice, cartItem.quantity));
                            const isCurrentAmt = currentLineTotal === egpAmt;
                            return (
                              <button
                                key={egpAmt}
                                type="button"
                                onClick={() => onSetExactQuantity(lineKey, targetQty)}
                                className={`h-8 px-2.5 rounded-full text-xs font-bold tabular-nums transition-all cursor-pointer ${
                                  isCurrentAmt
                                    ? 'bg-[var(--hesba-warn)] text-white'
                                    : 'bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-on-tertiary-container)]/70 dark:border-[var(--md-sys-color-on-tertiary-container)]/60 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] hover:bg-[var(--md-sys-color-tertiary-container)] dark:hover:bg-[var(--md-sys-color-tertiary-container)]/40'
                                }`}
                              >
                                {egpAmt} ج
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {businessType === 'patisserie_sweets' && (
                    <div className="space-y-1.5 bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] p-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
                      {cartItem.product.unit.includes('كيلو') ? (
                        <>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] ml-1 flex items-center gap-1">
                              <Scale className="h-3.5 w-3.5 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]" />
                              <span>الوزن:</span>
                            </span>
                            {[
                              { q: 0.25, lbl: 'ربع كيلو' },
                              { q: 0.35, lbl: '350 جم' },
                              { q: 0.5, lbl: 'نصف كيلو' },
                              { q: 0.75, lbl: 'كيلو إلا ربع' },
                              { q: 1, lbl: '1 كيلو' },
                              { q: 1.5, lbl: '1.5 ك' },
                              { q: 2, lbl: '2 كيلو' },
                            ].map((weightOpt) => {
                              const isCurrentWeight =
                                Math.abs(cartItem.quantity - weightOpt.q) < 0.01;
                              return (
                                <button
                                  key={weightOpt.lbl}
                                  type="button"
                                  onClick={() => onSetExactQuantity(lineKey, weightOpt.q)}
                                  className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                    isCurrentWeight
                                      ? 'bg-[var(--hesba-warn)] text-white'
                                      : 'bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:border-[var(--md-sys-color-on-tertiary-container)]'
                                  }`}
                                >
                                  {weightOpt.lbl}
                                </button>
                              );
                            })}
                          </div>

                          {unitPrice > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[var(--md-sys-color-outline-variant)]">
                              <span className="text-xs font-bold text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] ml-1 flex items-center gap-1">
                                <Banknote className="h-3.5 w-3.5 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]" />
                                <span>بالمبلغ:</span>
                              </span>
                              {[50, 75, 100, 150, 200, 300].map((egpAmt) => {
                                const targetQty = Number((egpAmt / unitPrice).toFixed(3));
                                const currentLineTotal = Math.round(
                                  multiplyMoney(unitPrice, cartItem.quantity)
                                );
                                const isCurrentAmt = currentLineTotal === egpAmt;
                                return (
                                  <button
                                    key={egpAmt}
                                    type="button"
                                    onClick={() => onSetExactQuantity(lineKey, targetQty)}
                                    className={`h-8 px-2.5 rounded-full text-xs font-bold tabular-nums transition-all cursor-pointer ${
                                      isCurrentAmt
                                        ? 'bg-[var(--md-sys-color-error)] text-white'
                                        : 'bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error-container)]/40'
                                    }`}
                                  >
                                    {egpAmt} ج
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] ml-1">تجهيز سريع:</span>
                          {[
                            'كتابة إهداء بالشيكولاتة',
                            'شامل شموع مجانية',
                            'علبة هدايا بشريط ستان',
                            'حفظ مبرد للطريق',
                          ].map((tag) => {
                            const active = cartItem.notes?.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => onAppendNoteTag(lineKey, tag)}
                                className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                  active
                                    ? 'bg-[var(--md-sys-color-error)] text-white'
                                    : 'bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:border-[var(--md-sys-color-error)]'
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

                  {businessType === 'beauty_salon' &&
                    (() => {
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
                          className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-2xl border border-[var(--md-sys-color-outline-variant)] text-xs bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)]"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-[var(--md-sys-color-on-surface-variant)]">
                              {isMenService ? 'المنفذ:' : 'المختصة:'}
                            </span>
                            <select
                              aria-label="اختيار المختص"
                              value={
                                staffList.find((staff) => cartItem.notes?.includes(staff)) ||
                                activeSalonStylist
                              }
                              onChange={(event) => {
                                onUpdateItemDetails(lineKey, { notes: event.target.value });
                              }}
                              className="rounded-xl px-2 py-1 font-bold text-xs focus:outline-none cursor-pointer"
                            >
                              {staffList.map((staff) => (
                                <option key={staff} value={staff}>
                                  {staff}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-center gap-1">
                            <span className="font-bold text-[var(--md-sys-color-on-surface-variant)]">إضافي:</span>
                            {[50, 100, 200].map((extraEgp) => (
                              <button
                                key={extraEgp}
                                type="button"
                                onClick={() => onAdjustSalonLinePrice(lineKey, extraEgp)}
                                title={`إضافة ${extraEgp} ج.م فرق طول أو كثافة شعر`}
                                className={`h-8 px-2.5 rounded-full font-mono font-bold tabular-nums transition cursor-pointer ${
                                  isMenService
                                    ? 'bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                                    : 'bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/40 hover:bg-[var(--md-sys-color-error)] hover:text-white text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60'
                                }`}
                              >
                                +{extraEgp}ج
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                  {isExpanded && (
                    <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] space-y-2.5 text-xs">
                      {businessType === 'retail_fashion' ? (
                        <>
                          <div>
                            <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                              1. اختر المقاس (Size):
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {(cartItem.product.availableSizes &&
                              cartItem.product.availableSizes.length > 0
                                ? cartItem.product.availableSizes
                                : FASHION_DEFAULT_SIZES
                              ).map((sizeOption) => {
                                const active = cartItem.selectedSize === sizeOption;
                                return (
                                  <button
                                    key={sizeOption}
                                    type="button"
                                    onClick={() =>
                                      onUpdateItemDetails(lineKey, { selectedSize: sizeOption })
                                    }
                                    className={`h-8 px-3 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                      active
                                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)]'
                                    }`}
                                  >
                                    {sizeOption}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div>
                            <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                              2. اختر اللون (Color):
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {(cartItem.product.availableColors &&
                              cartItem.product.availableColors.length > 0
                                ? cartItem.product.availableColors
                                : FASHION_DEFAULT_COLORS
                              ).map((colorOption) => {
                                const active = cartItem.selectedColor === colorOption;
                                return (
                                  <button
                                    key={colorOption}
                                    type="button"
                                    onClick={() =>
                                      onUpdateItemDetails(lineKey, { selectedColor: colorOption })
                                    }
                                    className={`h-8 px-3 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                      active
                                        ? 'bg-[var(--md-sys-color-primary)] text-white'
                                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)]'
                                    }`}
                                  >
                                    {colorOption}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div>
                            <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-bold block mb-1.5">
                              3. التغليف والاستبدال:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {FASHION_TAG_OPTIONS.map((tag) => {
                                const active = cartItem.notes?.includes(tag);
                                return (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => onAppendNoteTag(lineKey, tag)}
                                    className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                      active
                                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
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
                        <>
                          <div>
                            <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                              تحديد سريع للكمية أو الوزن:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {SUPERMARKET_QTY_OPTIONS.map((opt) => {
                                const active = Math.abs(cartItem.quantity - opt.qty) < 0.01;
                                return (
                                  <button
                                    key={opt.label}
                                    type="button"
                                    onClick={() => onSetExactQuantity(lineKey, opt.qty)}
                                    className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                      active
                                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div>
                            <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-bold block mb-1.5">
                              ملاحظات التعبئة والتسليم:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                'تغليف مبرد منفصل',
                                'كرتونة مقفولة',
                                'تقطيع شرائح (تلاجة/جبن)',
                                'توصيل منزلي مستعجل',
                              ].map((tag) => {
                                const active = cartItem.notes?.includes(tag);
                                return (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => onAppendNoteTag(lineKey, tag)}
                                    className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                      active
                                        ? 'bg-[var(--md-sys-color-primary)] text-white'
                                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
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
                        <div>
                          <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                            شهادة الضمان وطريقة التسليم:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              'شامل شهادة ضمان 12 شهر',
                              'شامل شهادة ضمان 24 شهر',
                              'تم الفحص والتجربة أمام العميل',
                              'بيع باللفة / الكرتونة المقفولة',
                              'قص بالمتر حسب الطلب',
                              'توريد موقع مقاولات',
                            ].map((tag) => {
                              const active = cartItem.notes?.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => onAppendNoteTag(lineKey, tag)}
                                  className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                    active
                                      ? 'bg-[var(--md-sys-color-primary)] text-white'
                                      : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                                  }`}
                                >
                                  {tag}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : businessType === 'bookstore_stationary' ? (
                        <div>
                          <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                            خيارات الطباعة والتغليف والقرطاسية:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              'تغليف سلك حلزوني فاخر',
                              'تغليف حراري شفاف',
                              'طباعة وجهين (Duplex)',
                              'طباعة ألوان ليزر',
                              'تجهيز شنطة مدرسية كاملة',
                            ].map((tag) => {
                              const active = cartItem.notes?.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => onAppendNoteTag(lineKey, tag)}
                                  className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                    active
                                      ? 'bg-[var(--md-sys-color-primary)] text-white'
                                      : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                                  }`}
                                >
                                  {tag}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : businessType === 'perfumery' ? (
                        <div>
                          <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                            تخصيص التركيز والزجاجة والتغليف العطري:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              'تركيز إكسترا 35% ثابت',
                              'إضافة مثبت فرنسي بيور',
                              'تعتيق وتبريد خاص',
                              'علبة هدايا قطيفة فاخرة',
                              'زجاجة كريستال كبس ذهبي',
                            ].map((tag) => {
                              const active = cartItem.notes?.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => onAppendNoteTag(lineKey, tag)}
                                  className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                    active
                                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                                      : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                                  }`}
                                >
                                  {tag}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : businessType === 'produce_market' ? (
                        <>
                          <div>
                            <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                              1. تحديد سريع للوزن:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {PRODUCE_WEIGHT_OPTIONS.map((opt) => {
                                const active = Math.abs(cartItem.quantity - opt.qty) < 0.01;
                                return (
                                  <button
                                    key={opt.label}
                                    type="button"
                                    onClick={() => onSetExactQuantity(lineKey, opt.qty)}
                                    className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                      active
                                        ? 'bg-[var(--md-sys-color-primary)] text-white'
                                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)]'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div>
                            <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-bold block mb-1.5">
                              2. درجة الفرز والتجهيز والتعبئة:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                'فرز أول فاخر',
                                'جامدة للسلطة',
                                'مستوية للطبخ والصلصة',
                                'تنظيف وتقوير جاهز للحشو',
                                'مغسول ومغلف بأطباق فوم',
                                'تقطيع وتكييس للتفريز',
                                'تعبئة في شنطة/كرتونة محكمة',
                              ].map((tag) => {
                                const active = cartItem.notes?.includes(tag);
                                return (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => onAppendNoteTag(lineKey, tag)}
                                    className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                      active
                                        ? 'bg-[var(--md-sys-color-primary)] text-white'
                                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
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
                        <>
                          <div>
                            <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                              1. تحديد المختص بالجلسة:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                'كابتن حلاقة وتدريج VIP',
                                'كوافيرة تصفيف واستشوار',
                                'أخصائية بروتين وكيرياتين',
                                'أخصائية بشرة وهيدرافيشل',
                                'خبيرة ميكب آرتست وعرائس',
                              ].map((specialist) => {
                                const active = cartItem.notes?.includes(specialist);
                                return (
                                  <button
                                    key={specialist}
                                    type="button"
                                    onClick={() => onAppendNoteTag(lineKey, specialist)}
                                    className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                      active
                                        ? 'bg-[var(--md-sys-color-error)] text-white'
                                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-error)]'
                                    }`}
                                  >
                                    {specialist}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div>
                            <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-bold block mb-1.5">
                              2. تفضيلات الجلسة والعناية:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                'منتجات خالية من الفورمالين والسلفات',
                                'بشرة حساسة (عناية لطيفة)',
                                'شامل غسيل وحمام كريم أرجان',
                                'حجز VIP خاص',
                                'خدمة خارجية / فندقية',
                              ].map((tag) => {
                                const active = cartItem.notes?.includes(tag);
                                return (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => onAppendNoteTag(lineKey, tag)}
                                    className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                      active
                                        ? 'bg-[var(--md-sys-color-error)] text-white'
                                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                                    }`}
                                  >
                                    {tag}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </>
                      ) : businessType === 'general_commercial' ? (
                        <div>
                          <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                            تفاصيل التجزئة والضمان:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              'شامل ضمان الوكيل سنة',
                              'معاينة واستلام بالمحل',
                              'توصيل للمنزل بعد التأكيد',
                              'فاتورة ضريبية مطبوعة',

                            ].map((tag) => {
                              const active = cartItem.notes?.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => onAppendNoteTag(lineKey, tag)}
                                  className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                    active
                                      ? 'bg-[var(--md-sys-color-primary)] text-white'
                                      : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                                  }`}
                                >
                                  {tag}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : businessType === 'gym_fitness' ? (
                        <div>
                          <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                            تفاصيل العضوية / المكملات الرياضية:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              'شامل قياس InBody مجاني',
                              'شامل حصة مدرب خاص (PT)',
                              'تفعيل فوري للبوابة الذكية',
                              'مسموح تجميد الاشتراك (Freeze)',
                              'تحضير سكوب بروتين بالبار',
                            ].map((tag) => {
                              const active = cartItem.notes?.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => onAppendNoteTag(lineKey, tag)}
                                  className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                    active
                                      ? 'bg-[var(--md-sys-color-primary)] text-white'
                                      : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                                  }`}
                                >
                                  {tag}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : businessType === 'coffee_mill_only' ? (
                        <>
                          <div>
                            <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                              1. تحديد سريع للوزن (للمعجنات والساليزون):
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                { label: 'ربع كيلو (250 جم)', qty: 0.25 },
                                { label: 'نصف كيلو (500 جم)', qty: 0.5 },
                                { label: '1 كيلو صافي', qty: 1 },
                                { label: '2 كيلو عائلي', qty: 2 },
                              ].map((opt) => {
                                const active = Math.abs(cartItem.quantity - opt.qty) < 0.01;
                                return (
                                  <button
                                    key={opt.label}
                                    type="button"
                                    onClick={() => onSetExactQuantity(lineKey, opt.qty)}
                                    className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                      active
                                        ? 'bg-[var(--hesba-warn)] text-white'
                                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-on-tertiary-container)]'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          <div>
                            <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                              2. تجهيز الفرن والتقطيع والتغليف:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                'تسخين بالفرن قبل التسليم',
                                'تقطيع شرائح (توست / فطير)',
                                'تغليف ساخن بورق زبدة',
                                'إضافة سمسم / حبة البركة',
                                'بدون سمسم / سادة',
                                'علبة هدايا / مشكل عائلي',
                                'إكسترا شوكولاتة / عسل وقشطة',
                              ].map((modTag) => {
                                const active = cartItem.notes?.includes(modTag);
                                return (
                                  <button
                                    key={modTag}
                                    type="button"
                                    onClick={() => onAppendNoteTag(lineKey, modTag)}
                                    className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                      active
                                        ? 'bg-[var(--hesba-warn)] text-white'
                                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                                    }`}
                                  >
                                    {modTag}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </>
                      ) : businessType === 'patisserie_sweets' ? (
                        <>
                          <div>
                            <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                              1. تحديد سريع لوزن العلبة:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                { label: 'ربع كيلو', qty: 0.25 },
                                { label: 'نصف كيلو', qty: 0.5 },
                                { label: 'كيلو إلا ربع', qty: 0.75 },
                                { label: '1 كيلو صافي', qty: 1 },
                                { label: '1.5 كيلو', qty: 1.5 },
                                { label: '2 كيلو عائلي', qty: 2 },
                              ].map((opt) => {
                                const active = Math.abs(cartItem.quantity - opt.qty) < 0.01;
                                return (
                                  <button
                                    key={opt.label}
                                    type="button"
                                    onClick={() => onSetExactQuantity(lineKey, opt.qty)}
                                    className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                      active
                                        ? 'bg-[var(--md-sys-color-error)] text-white'
                                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-error)]'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div>
                            <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-bold block mb-1.5">
                              2. التغليف والملاحظات:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                'كتابة تهنئة بالشيكولاتة على التورتة',
                                'علبة هدايا قطيفة بشريط ستان',
                                'تم خصم وزن العلبة الفارغة (صافي)',
                                'شربات خفيف / سمن بلدي',
                                'إكسترا فستق ومكسرات',
                                'حفظ مبرد للسفر والطريق',
                                'شامل شموع وألعاب نارية',
                              ].map((tag) => {
                                const active = cartItem.notes?.includes(tag);
                                return (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => onAppendNoteTag(lineKey, tag)}
                                    className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                      active
                                        ? 'bg-[var(--md-sys-color-error)] text-white'
                                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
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
                        <>
                          {isDrink && (
                            <>
                              <div>
                                <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                                  درجة السكر المطلوبة:
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {DRINK_SUGAR_OPTIONS.map((sugar) => {
                                    const active = cartItem.notes?.includes(sugar);
                                    return (
                                      <button
                                        key={sugar}
                                        type="button"
                                        onClick={() => {
                                          const otherNotes = (cartItem.notes || '')
                                            .split(' • ')
                                            .filter(
                                              (notePart) =>
                                                notePart &&
                                                !DRINK_SUGAR_OPTIONS.includes(notePart) &&
                                                !notePart.startsWith('سكر ')
                                            );
                                          const updated = [`سكر ${sugar}`, ...otherNotes].join(
                                            ' • '
                                          );
                                          onUpdateItemDetails(lineKey, { notes: updated });
                                        }}
                                        className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                          active
                                            ? 'bg-[var(--hesba-warn)] text-white'
                                            : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-on-tertiary-container)]'
                                        }`}
                                      >
                                        {sugar}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              <div>
                                <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-bold block mb-1.5">
                                  الإضافات والتسوية / الحليب:
                                </span>
                                <div className="flex flex-wrap gap-1.5">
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
                                    const active = cartItem.notes?.includes(extra);
                                    return (
                                      <button
                                        key={extra}
                                        type="button"
                                        onClick={() => onAppendNoteTag(lineKey, extra)}
                                        className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                          active
                                            ? 'bg-[var(--md-sys-color-primary)] text-white'
                                            : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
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
                            <div>
                              <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                                ملاحظات التحضير للمطبخ والشيف:
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {[
                                  'عادي (بدون شطة)',
                                  'سبايسي',
                                  'تسوية زيادة (Well Done)',
                                  'بدون بصل',
                                  'إكسترا جبنة شيدر',
                                  'إكسترا ثومية وطحينة',
                                  'كومبو بطاطس ومشروب',
                                ].map((modTag) => {
                                  const active = cartItem.notes?.includes(modTag);
                                  return (
                                    <button
                                      key={modTag}
                                      type="button"
                                      onClick={() => onAppendNoteTag(lineKey, modTag)}
                                      className={`h-8 px-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                        active
                                          ? 'bg-[var(--hesba-warn)] text-white'
                                          : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                                      }`}
                                    >
                                      {modTag}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {isPastry && (
                            <div>
                              <span className="text-xs text-[var(--md-sys-color-on-surface)] font-bold block mb-1.5">
                                طريقة تقديم الحلو / المخبوزات:
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {PASTRY_SERVE_OPTIONS.map((opt) => {
                                  const active = cartItem.notes?.includes(opt);
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() => onAppendNoteTag(lineKey, opt)}
                                      className={`h-8 px-2.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                                        active
                                          ? 'bg-[var(--hesba-warn)] text-white border-transparent'
                                          : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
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

                      <div className="flex items-center gap-2 pt-1">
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
                              : businessType === 'general_commercial'
                              ? 'ملاحظة على الضمان أو الاستلام أو التوصيل...'
                              : businessType === 'gym_fitness'
                              ? 'ملاحظة على العضوية أو المدرب أو المكمل...'
                              : businessType === 'coffee_mill_only'
                              ? 'ملاحظة على التسخين بالفرن أو التقطيع أو التغليف...'
                              : 'اكتب ملاحظة خاصة للتحضير...'
                          }
                          value={cartItem.notes || ''}
                          onChange={(event) =>
                            onUpdateItemDetails(lineKey, { notes: event.target.value })
                          }
                          className="flex-1 rounded-xl px-3 py-2 text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => onToggleExpandItem(null)}
                          className="h-9 px-4 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-xs cursor-pointer"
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

        {/* Quick Actions Row */}
        <div
          className={`shrink-0 grid gap-1.5 text-xs ${
            businessType === 'beauty_salon' ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          <button
            type="button"
            onClick={onToggleCustomerPanel}
            className={`h-9 flex items-center justify-center gap-1.5 px-2.5 rounded-xl font-bold border transition-colors cursor-pointer whitespace-nowrap ${
              showCustomerPanel || customerName || customerPhone
                ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                : 'bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
            }`}
          >
            <User className="h-4 w-4 shrink-0" />
            <span className="truncate">{customerName || (isEnglish ? 'Customer' : 'العميل')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenDiscountPanel}
            className={`h-9 flex items-center justify-center gap-1.5 px-3 rounded-xl font-bold border transition-colors cursor-pointer whitespace-nowrap ${
              showDiscountPanel || discountPercent > 0
                ? 'bg-[var(--md-sys-color-secondary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-secondary-container)]'
                : 'bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
            }`}
          >
            {userRole === 'cashier' && !isDiscountUnlockedByManager ? (
              <Lock className="h-3.5 w-3.5 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] shrink-0" />
            ) : (
              <Tag className="h-4 w-4 shrink-0" />
            )}
            <span>
              {discountPercent > 0
                ? `${isEnglish ? 'Disc' : 'خصم'} ${discountPercent}%`
                : isEnglish
                ? 'Discount'
                : 'خصم'}
            </span>
          </button>

          {businessType !== 'beauty_salon' && (
            <button
              type="button"
              onClick={onOpenSplitBillModal}
              disabled={cart.length === 0}
              className="h-9 flex items-center justify-center gap-1.5 px-3 rounded-xl font-bold bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
              title="تقسيم الفاتورة"
            >
              <Split className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
              <span>{isEnglish ? 'Split' : 'تقسيم'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onHoldCurrentOrder}
            disabled={cart.length === 0}
            className="h-9 flex items-center justify-center gap-1.5 px-3 rounded-xl font-bold bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
            title="تعليق الفاتورة"
          >
            <PauseCircle className="h-4 w-4 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] shrink-0" />
            <span>{isEnglish ? 'Hold' : 'تعليق'}</span>
          </button>
        </div>

        {(showCustomerPanel || paymentMethod === 'credit' || matchedLoyaltyCustomer) && (
          <div className="shrink-0 max-h-[140px] overflow-y-auto p-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-2 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                aria-label="اسم العميل"
                placeholder="اسم العميل..."
                value={customerName}
                onChange={(event) => onChangeCustomerName(event.target.value)}
                className="rounded-xl px-3 py-2 font-semibold text-xs focus:outline-none"
              />
              <input
                type="tel"
                aria-label="موبايل العميل"
                placeholder="موبايل العميل (النقاط)..."
                value={customerPhone}
                onChange={(event) => onChangeCustomerPhone(event.target.value)}
                className="rounded-xl px-3 py-2 font-mono font-bold tabular-nums text-xs focus:outline-none"
              />
            </div>

            {!matchedLoyaltyCustomer && canCashierViewCustomerDb && (
              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] whitespace-nowrap">
                    عملاء الولاء:
                  </span>
                  {loyaltyCustomers.slice(0, 2).map((loyaltyCustomer) => (
                    <button
                      key={loyaltyCustomer.id}
                      type="button"
                      onClick={() => {
                        onChangeCustomerName(loyaltyCustomer.name);
                        onChangeCustomerPhone(loyaltyCustomer.phone);
                      }}
                      className="px-2.5 py-1 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-secondary-container)] border border-[var(--md-sys-color-outline-variant)] text-[11px] font-bold text-[var(--md-sys-color-on-surface)] whitespace-nowrap cursor-pointer tabular-nums"
                    >
                      {loyaltyCustomer.name} ({roundMoney(loyaltyCustomer.points / 10).toFixed(0)}ج)
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={onOpenAllLoyaltyCustomers}
                  className="text-xs font-bold text-[var(--md-sys-color-primary)] hover:underline whitespace-nowrap cursor-pointer"
                >
                  كل العملاء ←
                </button>
              </div>
            )}

            {matchedLoyaltyCustomer && (
              <div className="p-2.5 rounded-xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/40 border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)]/60 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Award className="h-4 w-4 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]" />
                    <span className="font-bold text-[var(--md-sys-color-on-surface)] text-xs">
                      {matchedLoyaltyCustomer.name}
                    </span>
                    <span className="text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] font-bold text-[11px] whitespace-nowrap shrink-0">
                      ·{' '}
                      {matchedLoyaltyCustomer.tier === 'platinum'
                        ? 'VIP'
                        : matchedLoyaltyCustomer.tier === 'gold'
                        ? 'ذهبي'
                        : 'فضي'}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)] mt-0.5">
                    رصيد النقاط:{' '}
                    <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                      {matchedLoyaltyCustomer.points} نقطة
                    </strong>{' '}
                    (={' '}
                    <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                      {formatCurrency(availableCustomerCashbackEgp, currency, dialect)}
                    </strong>{' '}
                    كاش باك) · سيكتسب{' '}
                    <strong className="font-mono tabular-nums text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]">
                      +{earnedPointsThisOrder} نقطة
                    </strong>
                  </div>
                </div>

                {availableCustomerCashbackEgp > 0 && (
                  <button
                    type="button"
                    onClick={onToggleRedeemCashback}
                    className={`h-9 px-3 rounded-full font-bold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                      redeemedCashbackEgp > 0
                        ? 'bg-[var(--md-sys-color-error)] text-white'
                        : 'bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white'
                    }`}
                  >
                    <Coins className="h-3.5 w-3.5" />
                    <span>
                      {redeemedCashbackEgp > 0
                        ? 'إلغاء الكاش باك'
                        : `خصم الكاش باك (-${availableCustomerCashbackEgp} ج)`}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {showDiscountPanel && (
          <div className="shrink-0 max-h-[140px] overflow-y-auto p-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-primary)]/40 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label htmlFor="pos-discount-pct-input" className="text-xs text-[var(--md-sys-color-primary)] font-bold">
                نسبة الخصم %:
              </label>
              <div className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-lowest)] rounded-full border border-[var(--md-sys-color-outline-variant)] p-1">
                <button
                  type="button"
                  aria-label="تقليل الخصم"
                  onClick={() => onChangeDiscountPercent(Math.max(0, discountPercent - 1))}
                  className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold flex items-center justify-center cursor-pointer"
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
                  onChange={(event) =>
                    onChangeDiscountPercent(
                      Math.min(maxDiscountAllowed, Math.max(0, parseFloat(event.target.value) || 0))
                    )
                  }
                  className="w-12 text-center bg-transparent font-mono font-bold tabular-nums text-[var(--md-sys-color-primary)] text-sm focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="زيادة الخصم"
                  onClick={() =>
                    onChangeDiscountPercent(Math.min(maxDiscountAllowed, addMoney(discountPercent, 1)))
                  }
                  className="h-8 w-8 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold flex items-center justify-center cursor-pointer"
                >
                  +
                </button>
              </div>
              {[0, 10, 15, 20].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => onChangeDiscountPercent(Math.min(pct, maxDiscountAllowed))}
                  className={`h-8 px-2.5 rounded-full font-mono font-bold tabular-nums text-xs cursor-pointer ${
                    discountPercent === pct
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                  }`}
                >
                  {pct === 0 ? 'إلغاء' : `${pct}%`}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                aria-label="كود الخصم"
                placeholder="أو كود خصم (ROYAL10)..."
                value={promoCode}
                onChange={(event) => onChangePromoCode(event.target.value)}
                className="flex-1 rounded-xl px-3 py-2 text-xs uppercase focus:outline-none"
              />
              <button
                type="button"
                onClick={onApplyPromoCode}
                className="h-9 px-4 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                تطبيق
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
