// Checkout finalization (atomic sale commit + cart reset cascade),
// extracted verbatim from PosView (Phase 7, step 46). PosView still owns
// every piece of cart/payment/customer state and every setter; they are
// injected under their original names so the function body is unchanged.
// The re-entrancy ref moves with the hook (it is only used here).
import { useRef } from 'react';
import { updateQrSelfOrderStatus } from '../../utils/qrOrderBridge';
import { executeAtomicSale, claimFinalizedInvoiceId, releaseFinalizedInvoiceIdClaim } from '../../services/posService';
import { addMoney } from '../../utils/money';
import type { Order } from '../../types';

export interface UsePosFinalizeDeps {
  cart: import('./posViewTypes').HeldCartOrder['items'];
  paymentMethod: Order['paymentMethod'];
  orderType: Order['orderType'];
  deliveryTargetBranch: string | null;
  currentBranch: import('../../types').Branch;
  branches: import('../../types').Branch[];
  userRole: import('../../types').UserRole;
  isDiscountUnlockedByManager: boolean;
  isLicenseActivated: boolean;
  products: import('../../types').Product[];
  orders: Order[];
  editingOrderNumber: string | null;
  cashierName: string;
  selectedTable: { tableNumber?: string } | null;
  guestCount: number;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  deliveryFee: number;
  selectedDriver: { id: string; name: string } | null;
  driverCommission: number;
  storeFeeShare: number;
  safeDiscountPercent: number;
  combinedCreditDiscount: number;
  effectiveExchangeCreditDiscount: number;
  taxRatePercent: number;
  receiptSettings: import('../../types').ReceiptSettings | undefined;
  cashTendered: string;
  splitCashInput: string;
  creditPaidNowInput: string;
  selectedAggregator: import('../../types').DeliveryAggregatorPlatform | undefined;
  aggregatorOrderRef: string;
  selectedVirtualBrandId: string;
  maxDiscountAllowed: number;
  permissions: { cashier?: { enforceMaxDiscount?: boolean; allowDiscount?: boolean; enforceMaxStoreCredit?: boolean } } | null | undefined;
  storeCreditCapPercent: number;
  recipes: import('../../types').BOMRecipe[];
  businessType: import('../../types').BusinessActivityMode;
  salonGenderMode: import('../../types').SalonGenderMode | undefined;
  propSalonGenderMode: import('../../types').SalonGenderMode | undefined;
  onOrderCompleted: (order: Order, nextProducts?: import('../../types').Product[]) => { ok: boolean; errorMessage?: string } | void;
  activeQrOrderId: string | null;
  emitAuditLog: ((entry: Omit<import('../../types').AuditLogEntry, 'id' | 'timestamp'>) => void) | undefined;
  discountAmount: number;
  subtotal: number;
  effectiveLoyaltyCashbackDiscount: number;
  matchedLoyaltyCustomer: { id: string; points: number; totalSpent: number; visitsCount: number } | null | undefined;
  earnedPointsThisOrder: number;
  total: number;
  consumeExchangeCredit: (amount: number) => boolean;
  setCheckoutError: (v: string | null) => void;
  setLoyaltyCustomers: (updater: (prev: any[]) => any[]) => void;
  setActiveQrOrderId: (v: string | null) => void;
  setCart: (v: never[]) => void;
  setCashTendered: (v: string) => void;
  setSplitCashInput: (v: string) => void;
  setCreditPaidNowInput: (v: string) => void;
  setDiscountPercent: (v: number) => void;
  setRedeemedCashbackEgp: (v: number) => void;
  setActiveComboBadge: (v: string) => void;
  setPromoCode: (v: string) => void;
  setCustomerName: (v: string) => void;
  setCustomerPhone: (v: string) => void;
  setCustomerAddress: (v: string) => void;
  setExpandedItemProductId: (v: string | null) => void;
  setShowCustomerPanel: (v: boolean) => void;
  setShowDiscountPanel: (v: boolean) => void;
  setDiscountUnlockExpiresAt: (v: number) => void;
  setIsEditingPrintedOrder: (v: boolean) => void;
  setEditingOrderNumber: (v: string | null) => void;
  setMobilePosTab: (v: 'catalog' | 'cart') => void;
}

export function usePosFinalize(deps: UsePosFinalizeDeps) {
  const isFinalizingOrderRef = useRef(false);
  const {
    cart, paymentMethod, orderType, deliveryTargetBranch, currentBranch, branches,
    userRole, isDiscountUnlockedByManager, isLicenseActivated, products, orders,
    editingOrderNumber, cashierName, selectedTable, guestCount, customerName,
    customerPhone, customerAddress, deliveryFee, selectedDriver, driverCommission,
    storeFeeShare, safeDiscountPercent, combinedCreditDiscount,
    effectiveExchangeCreditDiscount, taxRatePercent, receiptSettings, cashTendered,
    splitCashInput, creditPaidNowInput, selectedAggregator, aggregatorOrderRef,
    selectedVirtualBrandId, maxDiscountAllowed, permissions, storeCreditCapPercent,
    recipes, businessType, salonGenderMode, propSalonGenderMode, onOrderCompleted,
    activeQrOrderId, emitAuditLog, discountAmount, subtotal,
    effectiveLoyaltyCashbackDiscount, matchedLoyaltyCustomer, earnedPointsThisOrder,
    total, consumeExchangeCredit, setCheckoutError, setLoyaltyCustomers,
    setActiveQrOrderId, setCart, setCashTendered, setSplitCashInput,
    setCreditPaidNowInput, setDiscountPercent, setRedeemedCashbackEgp,
    setActiveComboBadge, setPromoCode, setCustomerName, setCustomerPhone,
    setCustomerAddress, setExpandedItemProductId, setShowCustomerPanel,
    setShowDiscountPanel, setDiscountUnlockExpiresAt, setIsEditingPrintedOrder,
    setEditingOrderNumber, setMobilePosTab,
  } = deps;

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
  return { finalizeOrderCreation };
}
