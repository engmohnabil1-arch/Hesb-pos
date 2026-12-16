import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChefHat,
  Clock,
  Minus,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import {
  BusinessActivityMode,
  CartItem,
  CartItemSelectedModifier,
  Currency,
  DynamicMenuCategory,
  Product,
  ProductVariant,
  SalonGenderMode,
  getCartItemDisplayTitle,
  getCartItemUnitPrice,
} from '../types';
import { getActivityThemeConfig } from './AppLogo';
import { getSectorCategoryLabels } from '../data/sectorsCatalog';
import { sanitizeImageUrl } from '../utils/urlSecurity';
import { formatCurrency } from '../utils/formatters';
import { resolveResolvedCategories } from '../utils/menuCatalogPackage';
import { addMoney, multiplyMoney, sumMoney } from '../utils/money';
import { readEncryptedOrPlainHubState } from '../utils/sectorHubSync';
import { resolveApiUrl } from '../utils/lanClient';
import {
  getBaseCatalogForMode,
  getModeStorageKeySuffix,
  isProductMatchingMode,
} from '../services/activityCatalog';
import {
  QrSelfOrderRequest,
  pushQrSelfOrderRemote,
  readQrSelfOrders,
  requestQrTableBillOrWaiter,
  submitQrSelfOrder,
  subscribeToQrOrders,
  updateQrSelfOrderStatus,
} from '../utils/qrOrderBridge';

export const CustomerSelfOrderView: React.FC = () => {
  const params = useMemo(
    () =>
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams(),
    []
  );

  const initialAct = (params.get('act') || 'restaurant_cafe') as BusinessActivityMode;
  const rawGender = params.get('gender');
  const initialGender: SalonGenderMode | undefined =
    rawGender === 'women_salon' || rawGender === 'men_barber' || rawGender === 'both'
      ? rawGender
      : undefined;
  const initialTable = params.get('table') || 'طاولة 1';
  const initialBranch = params.get('branch') || 'الفرع الرئيسي';
  const storeCode = params.get('storeCode') || undefined;
  const urlStoreName = params.get('storeName') || '';

  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const isEn = lang === 'en';
  const [businessType, setBusinessType] = useState<BusinessActivityMode>(initialAct);
  const [storeName, setStoreName] = useState<string>(urlStoreName || 'منيو الطلب الذاتي');
  const [products, setProducts] = useState<Product[]>([]);
  const [customCategories, setCustomCategories] = useState<DynamicMenuCategory[]>([]);
  const [loadingMenu, setLoadingMenu] = useState<boolean>(true);
  const [currency] = useState<Currency>('EGP');

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [tableNumber, setTableNumber] = useState<string>(initialTable);
  const [orderType, setOrderType] = useState<'dine_in' | 'takeaway'>(
    initialTable === 'سفري' ? 'takeaway' : 'dine_in'
  );
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [orderNotes, setOrderNotes] = useState<string>('');
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string>('');
  const [activeTrackedOrder, setActiveTrackedOrder] = useState<QrSelfOrderRequest | null>(null);
  const [actionToast, setActionToast] = useState<string>('');

  // Variant & Modifier picker
  const [pickerProduct, setPickerProduct] = useState<Product | null>(null);
  const [pickedVariantId, setPickedVariantId] = useState<string>('');
  const [pickedMods, setPickedMods] = useState<Record<string, string[]>>({});

  // Load menu catalog from local browser storage OR remote store-sync public endpoint
  useEffect(() => {
    let cancelled = false;
    const loadCatalog = async () => {
      setLoadingMenu(true);
      try {
        const suffix = getModeStorageKeySuffix(initialAct, initialGender);
        const savedReceipt = readEncryptedOrPlainHubState<{ cafeName?: string } | null>(
          'royal_receipt_settings',
          null
        );
        if (savedReceipt?.cafeName && !urlStoreName) {
          setStoreName(savedReceipt.cafeName);
        }

        const storedCats = readEncryptedOrPlainHubState<DynamicMenuCategory[]>(
          `hesba_custom_categories_v1_${suffix}`,
          []
        );
        if (Array.isArray(storedCats) && storedCats.length > 0) {
          setCustomCategories(storedCats);
        }

        const storedProds = readEncryptedOrPlainHubState<Product[]>(
          `hesba_products_v5_${suffix}`,
          []
        );
        if (Array.isArray(storedProds) && storedProds.length > 0) {
          const matching = storedProds.filter((p) =>
            isProductMatchingMode(p, initialAct, initialGender)
          );
          if (matching.length > 0 && !cancelled) {
            setProducts(matching);
            setLoadingMenu(false);
            return;
          }
        }

        // If storeCode provided (guest scanning from phone on different device), load live public menu
        if (storeCode) {
          const resp = await fetch(
            resolveApiUrl(`/api/store-sync/public-menu?storeCode=${encodeURIComponent(storeCode)}&sectorKey=${encodeURIComponent(suffix)}`)
          );
          if (resp.ok) {
            const payload = await resp.json();
            if (payload?.ok && Array.isArray(payload.products) && !cancelled) {
              if (payload.storeName) setStoreName(payload.storeName);
              if (payload.businessType) setBusinessType(payload.businessType);
              if (Array.isArray(payload.customCategories)) {
                setCustomCategories(payload.customCategories);
              }
              setProducts(payload.products);
              setLoadingMenu(false);
              return;
            }
          }
        }

        // Fallback to built-in catalog for the activity
        if (!cancelled) {
          setProducts(getBaseCatalogForMode(initialAct, initialGender));
        }
      } finally {
        if (!cancelled) setLoadingMenu(false);
      }
    };
    loadCatalog();
    return () => {
      cancelled = true;
    };
  }, [initialAct, initialGender, storeCode, urlStoreName]);

  // Restore last submitted order on this table & track live status updates
  useEffect(() => {
    const refreshStatus = async () => {
      const localList = readQrSelfOrders(businessType, initialGender);
      if (activeTrackedOrder) {
        const localMatch = localList.find((o) => o.id === activeTrackedOrder.id);
        if (localMatch) {
          setActiveTrackedOrder(localMatch);
        } else if (storeCode) {
          try {
            const suffix = getModeStorageKeySuffix(businessType, initialGender);
            // AUDIT 2.5: the tracking token proves this browser created the order.
            const trackingToken = String(activeTrackedOrder.trackingToken || '');
            if (!trackingToken) return;
            const resp = await fetch(
              resolveApiUrl(`/api/store-sync/qr-order-status?storeCode=${encodeURIComponent(storeCode)}&sectorKey=${encodeURIComponent(suffix)}&orderId=${encodeURIComponent(activeTrackedOrder.id)}&trackingToken=${encodeURIComponent(trackingToken)}`)
            );
            if (resp.ok) {
              const data = await resp.json();
              if (data?.ok && data.order) {
                setActiveTrackedOrder(data.order);
              }
            }
          } catch (_e) {}
        }
      }
    };
    const unsub = subscribeToQrOrders(() => {
      refreshStatus();
    });
    const timer = activeTrackedOrder ? setInterval(refreshStatus, 5000) : null;
    return () => {
      unsub();
      if (timer) clearInterval(timer);
    };
  }, [activeTrackedOrder?.id, businessType, initialGender, storeCode]);

  const theme = getActivityThemeConfig(businessType);
  const categories = useMemo(
    () =>
      resolveResolvedCategories(
        products,
        getSectorCategoryLabels(businessType, initialGender === 'women_salon' ? 'women_salon' : 'men_barber'),
        customCategories
      ),
    [products, businessType, initialGender, customCategories]
  );

  const visibleProducts = useMemo(() => {
    return products.filter((p) => {
      // SECURITY (audit C-03): the public menu no longer ships stock counts, so an item is
      // hidden only when the store itself marks it as sold out / out of stock.
      if (p.isOutOfStock86) return false;
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      return (
        p.nameEg.toLowerCase().includes(q) ||
        p.nameAr.toLowerCase().includes(q) ||
        (p.nameEn || '').toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, searchQuery]);

  const handleProductClick = (product: Product) => {
    const hasChoices =
      (product.variants && product.variants.length > 0) ||
      (product.modifiers && product.modifiers.length > 0);
    if (!hasChoices) {
      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.product.id === product.id && !i.selectedVariantId && !i.selectedModifiers?.length
        );
        if (idx > -1) {
          return prev.map((it, i) => (i === idx ? { ...it, quantity: it.quantity + 1 } : it));
        }
        return [...prev, { product, quantity: 1 }];
      });
      return;
    }

    setPickerProduct(product);
    setPickedVariantId(product.variants?.[0]?.id || '');
    const initMods: Record<string, string[]> = {};
    (product.modifiers || []).forEach((grp) => {
      if (grp.required && grp.options[0]) initMods[grp.id] = [grp.options[0].id];
    });
    setPickedMods(initMods);
  };

  const confirmVariantChoice = () => {
    if (!pickerProduct) return;
    const chosenVar: ProductVariant | undefined =
      pickerProduct.variants?.find((v) => v.id === pickedVariantId) ||
      pickerProduct.variants?.[0];
    const chosenMods: CartItemSelectedModifier[] = [];
    (pickerProduct.modifiers || []).forEach((grp) => {
      const ids = pickedMods[grp.id] || [];
      grp.options.forEach((opt) => {
        if (ids.includes(opt.id)) {
          chosenMods.push({
            groupName: grp.name,
            optionName: opt.name,
            priceDelta: opt.priceDelta,
          });
        }
      });
    });

    const modDeltaSum = chosenMods.reduce((s, m) => s + (m.priceDelta || 0), 0);
    const basePrice = chosenVar?.price ?? pickerProduct.price;

    setCart((prev) => [
      ...prev,
      {
        product: pickerProduct,
        quantity: 1,
        selectedVariantId: chosenVar?.id,
        selectedVariantLabel: chosenVar?.label,
        appliedUnitPrice: addMoney(basePrice, modDeltaSum),
        selectedModifiers: chosenMods.length > 0 ? chosenMods : undefined,
      },
    ]);
    setPickerProduct(null);
  };

  const cartSubtotal = sumMoney(
    cart.map((it) => multiplyMoney(getCartItemUnitPrice(it), it.quantity))
  );
  const cartCount = cart.reduce((s, it) => s + it.quantity, 0);

  const handleSubmitOrder = async () => {
    if (cart.length === 0 || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError('');
    try {
      const record = submitQrSelfOrder({
        storeName,
        storeCode,
        branchName: initialBranch,
        tableNumber: orderType === 'dine_in' ? tableNumber : 'سفري',
        customerName,
        customerPhone,
        orderType,
        items: cart,
        catalogProducts: products,
        notes: orderNotes,
        businessType,
        salonGenderMode: initialGender,
      });

      let finalOrder = record;
      if (storeCode) {
        const suffix = getModeStorageKeySuffix(businessType, initialGender);
        const remoteRes = await pushQrSelfOrderRemote(record, suffix);
        if (!remoteRes.ok) {
          if (remoteRes.isTransient) {
            // The store server was unreachable / crashed. Cancelling here destroyed a valid order
            // the customer had already placed; keep it 'pending' locally so the cashier console
            // can still pick it up on the next sync, and let the customer retry.
            setSubmitError(
              'تعذر الوصول لخادم المتجر حالياً. طلبك محفوظ على جهازك وسيظهر للكاشير عند عودة الاتصال، ويمكنك إعادة المحاولة.'
            );
            setActiveTrackedOrder(record);
            setCart([]);
            setIsCartOpen(false);
            return;
          }
          updateQrSelfOrderStatus(record.id, 'cancelled', {
            businessType,
            salonGenderMode: initialGender,
          });
          setSubmitError(remoteRes.error || 'تعذر تأكيد توفر الأصناف عبر خادم المتجر.');
          return;
        }
        if (remoteRes.order) {
          finalOrder = remoteRes.order;
        }
      }

      setActiveTrackedOrder(finalOrder);
      setCart([]);
      setIsCartOpen(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'تعذر إرسال الطلب حالياً. يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickServiceCall = (action: 'waiter' | 'bill') => {
    if (!activeTrackedOrder) {
      // Create a lightweight service request
      const rec = submitQrSelfOrder({
        storeName,
        storeCode,
        branchName: initialBranch,
        tableNumber: orderType === 'dine_in' ? tableNumber : 'سفري',
        orderType: 'dine_in',
        items: [],
        allowEmptyServiceCall: true,
        notes: action === 'bill' ? 'طلب الفاتورة والشيك' : 'استدعاء الويتر للطاولة',
        businessType,
        salonGenderMode: initialGender,
      });
      const updated = requestQrTableBillOrWaiter(rec.id, action, {
        businessType,
        salonGenderMode: initialGender,
      });
      if (updated) {
        setActiveTrackedOrder(updated);
        if (storeCode) {
          const suffix = getModeStorageKeySuffix(businessType, initialGender);
          void pushQrSelfOrderRemote(updated, suffix);
        }
      }
    } else {
      const updated = requestQrTableBillOrWaiter(activeTrackedOrder.id, action, {
        businessType,
        salonGenderMode: initialGender,
      });
      if (updated) {
        setActiveTrackedOrder(updated);
        if (storeCode) {
          const suffix = getModeStorageKeySuffix(businessType, initialGender);
          void pushQrSelfOrderRemote(updated, suffix);
        }
      }
    }
    setActionToast(
      action === 'bill'
        ? isEn
          ? 'Bill request sent to Cashier!'
          : 'تم إرسال طلب الشيك والفاتورة للكاشير!'
        : isEn
        ? 'Waiter has been notified!'
        : 'تم استدعاء الويتر إلى طاولتك فوراً!'
    );
    setTimeout(() => setActionToast(''), 4000);
  };

  const statusSteps: { key: QrSelfOrderRequest['status']; labelAr: string; labelEn: string }[] = [
    { key: 'pending_cashier', labelAr: 'وصل للكاشير', labelEn: 'Received at POS' },
    { key: 'sent_to_kitchen', labelAr: 'تم تحويله للمطبخ', labelEn: 'Sent to Kitchen' },
    { key: 'preparing', labelAr: 'جاري التحضير', labelEn: 'Preparing' },
    { key: 'ready', labelAr: 'جاهز للتقديم!', labelEn: 'Ready to Serve!' },
  ];

  const currentStepIdx = activeTrackedOrder
    ? Math.max(
        0,
        statusSteps.findIndex((s) => s.key === activeTrackedOrder.status)
      )
    : -1;

  return (
    <div
      dir={isEn ? 'ltr' : 'rtl'}
      className="min-h-screen bg-[var(--md-sys-color-background)] text-[var(--md-sys-color-on-background)] pb-28"
    >
      {/* Top Restaurant Brand Banner */}
      <header className="sticky top-0 z-30 bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-b border-[var(--md-sys-color-outline-variant)] shadow-md">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
              <Utensils className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold truncate">{storeName}</h1>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold truncate">
                {orderType === 'dine_in' ? `${tableNumber} · ${initialBranch}` : `${initialBranch} · سفري`}
                {' · '}
                {theme.shortTitleAr}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleQuickServiceCall('waiter')}
              className="h-8 px-3 rounded-full bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Bell className="h-3.5 w-3.5 text-amber-300" />
              <span>{isEn ? 'Waiter' : 'ويتر'}</span>
            </button>
            <button
              type="button"
              onClick={() => setLang((p) => (p === 'ar' ? 'en' : 'ar'))}
              className="h-8 px-3 rounded-full bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold cursor-pointer"
            >
              {isEn ? 'عربي' : 'EN'}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
        {actionToast && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 px-4 py-3 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{actionToast}</span>
          </div>
        )}

        {/* Live Customer Order Status Tracker */}
        {activeTrackedOrder && (
          <div className="md3-card p-4 space-y-3 border border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ChefHat className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <div className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                    {isEn ? 'Live Order Tracker' : 'متابعة طلبك لحظياً'} ({activeTrackedOrder.qrOrderNumber})
                  </div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                    {activeTrackedOrder.tableNumber || 'سفري'} ·{' '}
                    {formatCurrency(activeTrackedOrder.total, currency, 'egyptian')}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleQuickServiceCall('bill')}
                className="h-8 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Receipt className="h-3.5 w-3.5" />
                <span>{isEn ? 'Request Bill' : 'طلب الشيك'}</span>
              </button>
            </div>

            {activeTrackedOrder.status === 'cancelled' ? (
              <div className="text-xs font-bold text-rose-700 dark:text-rose-300">
                {isEn ? 'Order was cancelled by cashier.' : 'تم إلغاء الطلب من الكاشير.'}
              </div>
            ) : activeTrackedOrder.status === 'completed' ? (
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                <span>{isEn ? 'Order completed! Enjoy your meal.' : 'تم تسليم وإغلاق الطلب بنجاح — بالهناء والشفاء!'}</span>
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-2 pt-1">
                {statusSteps.map((st, idx) => {
                  const done = idx <= currentStepIdx;
                  return (
                    <div
                      key={st.key}
                      className={`rounded-xl p-2 text-center border text-[10px] sm:text-[11px] font-bold transition-colors ${
                        done
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)]'
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5 mx-auto mb-1" />
                      <div>{isEn ? st.labelEn : st.labelAr}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Dine-in / Takeaway Bar + Search */}
        <div className="md3-card p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="md3-segmented">
              <button
                type="button"
                onClick={() => setOrderType('dine_in')}
                className={`h-8 px-3 text-xs ${orderType === 'dine_in' ? 'is-active' : ''}`}
              >
                {isEn ? 'Dine-In Table' : 'صالة / طاولة'}
              </button>
              <button
                type="button"
                onClick={() => setOrderType('takeaway')}
                className={`h-8 px-3 text-xs ${orderType === 'takeaway' ? 'is-active' : ''}`}
              >
                {isEn ? 'Takeaway' : 'تيك أواي'}
              </button>
            </div>

            {orderType === 'dine_in' && (
              <input
                type="text"
                aria-label="رقم الطاولة"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                placeholder={isEn ? 'Table #' : 'رقم الطاولة...'}
                className="h-8 w-28 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3 text-xs font-bold focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            )}

            <div className="relative flex-1 min-w-[160px]">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isEn ? 'Search menu items...' : 'ابحث في المنيو...'}
                className="w-full h-8 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] pr-8 pl-3 text-xs font-semibold focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
          </div>

          {/* Categories Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`h-8 px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border ${
                selectedCategory === 'all'
                  ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                  : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)]'
              }`}
            >
              {isEn ? 'All Items' : 'كل الأصناف'}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`h-8 px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border ${
                  selectedCategory === cat.id
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                    : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Menu Grid */}
        {loadingMenu ? (
          <div className="md3-card p-8 text-center text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
            {isEn ? 'Loading interactive menu...' : 'جاري تحميل المنيو التفاعلي...'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visibleProducts.map((prod) => {
              const inCartCount = cart
                .filter((i) => i.product.id === prod.id)
                .reduce((s, i) => s + i.quantity, 0);
              return (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => handleProductClick(prod)}
                  className="md3-card p-3 flex items-center justify-between gap-3 text-right hover:border-[var(--md-sys-color-primary)] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-14 w-14 rounded-2xl bg-[var(--md-sys-color-surface-container)] overflow-hidden shrink-0 flex items-center justify-center">
                      {sanitizeImageUrl(prod.imageUrl) ? (
                        <img
                          src={sanitizeImageUrl(prod.imageUrl)}
                          alt={prod.nameEg}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Sparkles className="h-5 w-5 text-[var(--md-sys-color-on-surface-variant)]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)] truncate">
                        {isEn ? prod.nameEn || prod.nameEg : prod.nameEg}
                      </div>
                      {prod.description && (
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] line-clamp-1 mt-0.5">
                          {prod.description}
                        </div>
                      )}
                      <div className="text-xs font-mono font-extrabold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                        {formatCurrency(prod.price, currency, 'egyptian')}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`h-8 px-3 rounded-full text-xs font-bold flex items-center gap-1 shrink-0 ${
                      inCartCount > 0
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]'
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{inCartCount > 0 ? `${inCartCount}×` : isEn ? 'Add' : 'أضف'}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </main>

      {/* Floating Cart Button */}
      {cartCount > 0 && (
        <div className="fixed bottom-4 inset-x-4 max-w-2xl mx-auto z-40">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="w-full h-14 px-5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-2xl border border-[var(--md-sys-color-primary)] flex items-center justify-between cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-full bg-emerald-500 text-white font-mono font-extrabold text-xs flex items-center justify-center">
                {cartCount}
              </span>
              <span className="text-xs sm:text-sm font-extrabold">
                {isEn ? 'Review & Send Order' : 'مراجعة السلة وإرسال الطلب للمطبخ'}
              </span>
            </div>
            <span className="font-mono font-extrabold text-sm text-emerald-300 tabular-nums">
              {formatCurrency(cartSubtotal, currency, 'egyptian')}
            </span>
          </button>
        </div>
      )}

      {/* Cart Checkout Bottom Drawer */}
      {isCartOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setIsCartOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[var(--md-sys-color-outline-variant)] flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-sm">
                <ShoppingBag className="h-4 w-4 text-emerald-600" />
                <span>{isEn ? 'Your Order' : 'تأكيد الطلب الذاتي'}</span>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container)] flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {cart.map((it, idx) => (
                <div
                  key={`${it.product.id}-${idx}`}
                  className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold truncate">
                      {getCartItemDisplayTitle(it)}
                    </div>
                    <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(multiplyMoney(getCartItemUnitPrice(it), it.quantity), currency, 'egyptian')}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setCart((prev) =>
                          prev
                            .map((line, i) =>
                              i === idx ? { ...line, quantity: line.quantity - 1 } : line
                            )
                            .filter((l) => l.quantity > 0)
                        )
                      }
                      className="h-7 w-7 rounded-full bg-[var(--md-sys-color-surface-container)] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-6 text-center font-mono text-xs font-bold">{it.quantity}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCart((prev) =>
                          prev.map((line, i) =>
                            i === idx ? { ...line, quantity: line.quantity + 1 } : line
                          )
                        )
                      }
                      className="h-7 w-7 rounded-full bg-[var(--md-sys-color-surface-container)] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                      className="h-7 w-7 rounded-full text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <div className="grid grid-cols-2 gap-2 pt-2">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={isEn ? 'Your Name (Optional)' : 'اسمك (اختياري)...'}
                  className="h-10 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3 text-xs font-semibold"
                />
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={isEn ? 'Mobile (Optional)' : 'رقم الموبايل (اختياري)...'}
                  className="h-10 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3 text-xs font-mono font-semibold"
                />
              </div>
              <textarea
                rows={2}
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder={isEn ? 'Kitchen notes (e.g. no sugar, extra spicy)...' : 'ملاحظات للمطبخ (مثال: بدون بصل / سكر زيادة)...'}
                className="w-full rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-3 text-xs font-semibold resize-none"
              />

              {submitError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-xs font-bold text-rose-800">
                  {submitError}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] space-y-2.5">
              <div className="flex items-center justify-between text-sm font-extrabold">
                <span>{isEn ? 'Subtotal' : 'إجمالي الطلب'}</span>
                <span className="font-mono text-emerald-700 dark:text-emerald-400">
                  {formatCurrency(cartSubtotal, currency, 'egyptian')}
                </span>
              </div>
              <button
                type="button"
                disabled={isSubmitting || cart.length === 0}
                onClick={handleSubmitOrder}
                className="w-full h-11 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Utensils className="h-4 w-4" />
                <span>
                  {isSubmitting
                    ? isEn
                      ? 'Sending...'
                      : 'جاري الإرسال...'
                    : isEn
                    ? 'Confirm & Send to Kitchen'
                    : 'تأكيد وإرسال الطلب للكاشير والمطبخ'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Variant & Modifiers Picker */}
      {pickerProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPickerProduct(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">{pickerProduct.nameEg}</h3>
              <button
                type="button"
                onClick={() => setPickerProduct(null)}
                className="h-7 w-7 rounded-full bg-[var(--md-sys-color-surface-container)] flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {pickerProduct.variants && pickerProduct.variants.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold">{isEn ? 'Select Option' : 'اختر الحجم / النوع'}</div>
                <div className="grid grid-cols-2 gap-2">
                  {pickerProduct.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setPickedVariantId(v.id)}
                      className={`p-2.5 rounded-xl border text-xs font-bold text-right cursor-pointer ${
                        pickedVariantId === v.id
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)]'
                      }`}
                    >
                      <div>{v.label}</div>
                      <div className="font-mono text-[11px] opacity-85">
                        {formatCurrency(v.price, currency, 'egyptian')}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {pickerProduct.modifiers &&
              pickerProduct.modifiers.map((grp) => (
                <div key={grp.id} className="space-y-1.5">
                  <div className="text-xs font-bold">{grp.name}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {grp.options.map((opt) => {
                      const active = (pickedMods[grp.id] || []).includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setPickedMods((prev) => {
                              const cur = prev[grp.id] || [];
                              if (grp.maxSelect === 1 || grp.required) {
                                return { ...prev, [grp.id]: [opt.id] };
                              }
                              return {
                                ...prev,
                                [grp.id]: cur.includes(opt.id)
                                  ? cur.filter((x) => x !== opt.id)
                                  : [...cur, opt.id],
                              };
                            })
                          }
                          className={`px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer ${
                            active
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)]'
                          }`}
                        >
                          {opt.name} {opt.priceDelta > 0 ? `+${opt.priceDelta}` : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

            <button
              type="button"
              onClick={confirmVariantChoice}
              className="w-full h-10 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-xs cursor-pointer"
            >
              {isEn ? 'Add to Order' : 'إضافة للطلب'} (
              {formatCurrency(
                addMoney(
                  pickerProduct.variants?.find((v) => v.id === pickedVariantId)?.price ||
                    pickerProduct.price,
                  0
                ),
                currency,
                'egyptian'
              )}
              )
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
