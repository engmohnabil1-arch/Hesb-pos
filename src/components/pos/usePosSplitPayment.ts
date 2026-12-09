// Split-by-items payment confirmation, extracted verbatim from PosView
// (Phase 7, step 47). PosView still owns the cart and every setter; they
// are injected under their original names so the body is unchanged.
import { executeSplitItemsSale } from '../../services/posService';
import { getCartItemLineKey } from '../../types/Invoice';
import { roundQuantity } from '../../utils/money';
import type { CartItem, Order } from '../../types';

export interface UsePosSplitPaymentDeps {
  tables: import('../../types').CafeTable[];
  selectedTableId: string | null;
  userRole: import('../../types').UserRole;
  isDiscountUnlockedByManager: boolean;
  isLicenseActivated: boolean;
  products: import('../../types').Product[];
  orders: Order[];
  currentBranch: import('../../types').Branch;
  cashierName: string;
  orderType: Order['orderType'];
  guestCount: number;
  customerName: string;
  customerPhone: string;
  discountPercent: number;
  taxRatePercent: number;
  receiptSettings: import('../../types').ReceiptSettings | undefined;
  recipes: import('../../types').BOMRecipe[];
  businessType: import('../../types').BusinessActivityMode;
  salonGenderMode: import('../../types').SalonGenderMode | undefined;
  maxDiscountAllowed: number;
  permissions: { cashier?: { enforceMaxDiscount?: boolean; allowDiscount?: boolean } } | null | undefined;
  onOrderCompleted: (order: Order, nextProducts?: import('../../types').Product[]) => { ok: boolean; errorMessage?: string } | void;
  setCheckoutError: (v: string | null) => void;
  setCart: (updater: (prev: CartItem[]) => CartItem[]) => void;
}

export function usePosSplitPayment(deps: UsePosSplitPaymentDeps) {
  const {
    tables, selectedTableId, userRole, isDiscountUnlockedByManager, isLicenseActivated,
    products, orders, currentBranch, cashierName, orderType, guestCount, customerName,
    customerPhone, discountPercent, taxRatePercent, receiptSettings, recipes,
    businessType, salonGenderMode, maxDiscountAllowed, permissions, onOrderCompleted,
    setCheckoutError, setCart,
  } = deps;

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
  return { handleConfirmSplitByItemsPayment };
}
