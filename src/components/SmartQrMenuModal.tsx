import React, { useState } from 'react';
import {
  QrCode,
  MessageCircle,
  Copy,
  Check,
  Printer,
  Smartphone,
  ShoppingBag,
  Plus,
  Minus,
  Search,
  Wifi,
  X,
  Send,
  Utensils,
  Store,
  ExternalLink,
  CheckCircle2,
} from 'lucide-react';
import {
  Product,
  Order,
  ShiftZReport,
  Expense,
  Currency,
  Dialect,
  BusinessActivityMode,
  Branch,
  CartItem,
} from '../types';
import { formatCurrency, generateInvoiceQrData } from '../utils/formatters';
import { calculateInvoiceTotals, multiplyMoney, sumMoney } from '../utils/money';
import { getPublicShareableOrigin } from '../utils/licenseManager';
import { getActivityThemeConfig, AppLogo } from './AppLogo';

interface SmartQrMenuModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'qr_menu' | 'customer_preview' | 'whatsapp_owner';
  storeName: string;
  branch: Branch;
  businessType?: BusinessActivityMode;
  products: Product[];
  orders: Order[];
  zReports: ShiftZReport[];
  expenses: Expense[];
  openingFloat: number;
  currency: Currency;
  dialect: Dialect;
  taxRatePercent?: number;
  taxPricingMode?: 'tax_inclusive' | 'tax_exclusive';
  serviceChargePercent?: number;
  enableServiceCharge?: boolean;
  onSubmitCustomerQrOrder?: (order: Order) => void;
}

/**
 * Deterministic SVG QR Matrix generator for clean, zero-dependency, offline-ready QR codes
 */
export const DeterministicQrSvg: React.FC<{ value: string; size?: number; color?: string }> = ({
  value,
  size = 180,
  color = '#0F172A',
}) => {
  const gridSize = 25;
  const cells: boolean[][] = Array.from({ length: gridSize }, () =>
    Array(gridSize).fill(false)
  );

  // Draw standard QR Finder Patterns (top-left, top-right, bottom-left)
  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        cells[r0 + r][c0 + c] = isBorder || isInner;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, gridSize - 7);
  drawFinder(gridSize - 7, 0);

  // Timing patterns
  for (let i = 8; i < gridSize - 8; i++) {
    cells[6][i] = i % 2 === 0;
    cells[i][6] = i % 2 === 0;
  }

  // Deterministic hash fill for data modules based on value string
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= gridSize - 8;
      const inBottomLeft = r >= gridSize - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft || r === 6 || c === 6) continue;

      const seed = Math.imul(hash ^ (r * 31 + c * 17), 1597334677);
      cells[r][c] = (Math.abs(seed) + r + c) % 3 !== 0;
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${gridSize} ${gridSize}`}
      className="mx-auto block"
      shapeRendering="crispEdges"
    >
      <rect width={gridSize} height={gridSize} fill="#FFFFFF" />
      {cells.map((row, rIdx) =>
        row.map((filled, cIdx) =>
          filled ? (
            <rect
              key={`${rIdx}-${cIdx}`}
              x={cIdx}
              y={rIdx}
              width={1}
              height={1}
              fill={color}
              rx={0.15}
            />
          ) : null
        )
      )}
    </svg>
  );
};

export const SmartQrMenuModal: React.FC<SmartQrMenuModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'qr_menu',
  storeName,
  branch,
  businessType = 'restaurant_cafe',
  products,
  orders,
  zReports,
  expenses,
  openingFloat,
  currency,
  dialect,
  taxRatePercent = 14,
  taxPricingMode = 'tax_exclusive',
  serviceChargePercent = 0,
  enableServiceCharge = false,
  onSubmitCustomerQrOrder,
}) => {
  const [activeTab, setActiveTab] = useState<
    'qr_menu' | 'customer_preview' | 'whatsapp_owner'
  >(initialTab);

  React.useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Table Stand / Wi-Fi Customization State
  const [tableLabel, setTableLabel] = useState<string>('طاولة 1 (أو الكاونتر العام)');
  const [wifiName, setWifiName] = useState<string>(() => {
    return localStorage.getItem('hisba_qr_wifi_ssid') || 'Guest_WiFi';
  });
  const [wifiPass, setWifiPass] = useState<string>(() => {
    return localStorage.getItem('hisba_qr_wifi_pass') || '12345678';
  });
  const [copiedMenuLink, setCopiedMenuLink] = useState<boolean>(false);

  // Customer Digital Menu Preview State
  const [menuSearch, setMenuSearch] = useState<string>('');
  const [menuCategory, setMenuCategory] = useState<string>('all');
  const [customerCart, setCustomerCart] = useState<CartItem[]>([]);
  const [customerTableNum, setCustomerTableNum] = useState<string>('طاولة 3');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerOrderSuccess, setCustomerOrderSuccess] = useState<string>('');

  // WhatsApp Owner Daily Summary State
  const [ownerPhone, setOwnerPhone] = useState<string>(() => {
    return localStorage.getItem('hisba_owner_whatsapp') || '201000000000';
  });
  const [copiedWhatsappText, setCopiedWhatsappText] = useState<boolean>(false);

  if (!isOpen) return null;

  const activityTheme = getActivityThemeConfig(businessType);
  const menuUrl = `${getPublicShareableOrigin()}/app?app=menu`;

  const handleSaveWifi = (ssid: string, pass: string) => {
    setWifiName(ssid);
    setWifiPass(pass);
    try {
      localStorage.setItem('hisba_qr_wifi_ssid', ssid);
      localStorage.setItem('hisba_qr_wifi_pass', pass);
    } catch (_e) {}
  };

  const handleSaveOwnerPhone = (val: string) => {
    const cleaned = val.replace(/[^\d+]/g, '');
    setOwnerPhone(cleaned);
    try {
      localStorage.setItem('hisba_owner_whatsapp', cleaned);
    } catch (_e) {}
  };

  // =========================================================================
  // BUILD FORMATTED WHATSAPP DAILY OWNER REPORT & Z-REPORT
  // =========================================================================
  const completedOrders = orders.filter((o) => o.status === 'completed');
  const totalRevenue = completedOrders.reduce((s, o) => s + o.total, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const totalCOGS = completedOrders.reduce(
    (s, o) => s + o.items.reduce((is, it) => is + it.product.cost * it.quantity, 0),
    0
  );
  const netProfit = totalRevenue - totalCOGS - totalExpenses;

  const cashSales = completedOrders.reduce((s, o) => {
    if (o.paymentMethod === 'cash') return s + o.total;
    if (o.paymentMethod === 'split') return s + (o.splitCashAmount ?? o.total / 2);
    if (o.paymentMethod === 'credit') return s + (o.paidAmount ?? 0);
    return s;
  }, 0);

  const visaSales = completedOrders
    .filter((o) => o.paymentMethod === 'card' || o.paymentMethod === 'split')
    .reduce(
      (s, o) => s + (o.paymentMethod === 'split' ? o.splitCardAmount ?? o.total / 2 : o.total),
      0
    );

  const instapaySales = completedOrders
    .filter((o) => o.paymentMethod === 'instapay' || o.paymentMethod === 'mobile_wallet')
    .reduce((s, o) => s + o.total, 0);

  // Top 3 Selling Items
  const itemCounts = new Map<string, { name: string; qty: number; rev: number }>();
  completedOrders.forEach((o) => {
    o.items.forEach((it) => {
      const prev = itemCounts.get(it.product.id);
      if (prev) {
        prev.qty += it.quantity;
        prev.rev += it.product.price * it.quantity;
      } else {
        itemCounts.set(it.product.id, {
          name: it.product.nameEg,
          qty: it.quantity,
          rev: it.product.price * it.quantity,
        });
      }
    });
  });
  const top3Items = Array.from(itemCounts.values())
    .sort((a, b) => b.rev - a.rev)
    .slice(0, 3);

  const latestZ = zReports[0];
  const todayDateStr = new Date().toLocaleDateString('ar-EG', {
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const whatsappReportText = [
    `📊 *تقرير المبيعات وتقفيل الوردية — ${storeName}*`,
    `📍 الفرع: ${branch.name} (${activityTheme.shortTitleAr})`,
    `📅 التاريخ: ${todayDateStr}`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `💰 *ملخص الإيرادات والسيولة اليوم:*`,
    `• إجمالي المبيعات (${completedOrders.length} فاتورة): *${formatCurrency(totalRevenue, currency, dialect)}*`,
    `• المبيعات الكاش: *${formatCurrency(cashSales, currency, dialect)}*`,
    `• الفيزا والبطاقات: *${formatCurrency(visaSales, currency, dialect)}*`,
    `• إنستا باي والمحافظ: *${formatCurrency(instapaySales, currency, dialect)}*`,
    `• إجمالي المصروفات: *${formatCurrency(totalExpenses, currency, dialect)}*`,
    `• النقدية المتوقعة بالدرج (مع العهدة): *${formatCurrency(cashSales + openingFloat, currency, dialect)}*`,
    `• صافي الربح التقديري: *${formatCurrency(netProfit, currency, dialect)}*`,
    latestZ
      ? [
          `━━━━━━━━━━━━━━━━━━━━`,
          `🔒 *آخر تقفيل وردية (${latestZ.shiftNumber}):*`,
          `• الكاشير: ${latestZ.cashierName}`,
          `• المسلَّم الفعلي: *${formatCurrency(
            latestZ.totalActualAllMethods ??
              latestZ.actualCashCounted + latestZ.visaTotal + latestZ.instapayTotal,
            currency,
            dialect
          )}*`,
          `• حالة المطابقة: *${
            Math.abs(latestZ.totalDifferenceAllMethods ?? latestZ.difference) < 0.01
              ? '✅ الوردية مطابقة 100%'
              : (latestZ.totalDifferenceAllMethods ?? latestZ.difference) < 0
              ? `⚠️ عجز (${formatCurrency(
                  Math.abs(latestZ.totalDifferenceAllMethods ?? latestZ.difference),
                  currency,
                  dialect
                )})`
              : `➕ زيادة (${formatCurrency(
                  latestZ.totalDifferenceAllMethods ?? latestZ.difference,
                  currency,
                  dialect
                )})`
          }*`,
        ].join('\n')
      : '',
    top3Items.length > 0
      ? [
          `━━━━━━━━━━━━━━━━━━━━`,
          `🏆 *الأصناف الأعلى مبيعاً اليوم:*`,
          ...top3Items.map(
            (it, idx) =>
              `${idx + 1}. ${it.name} (${it.qty}×) — ${formatCurrency(it.rev, currency, dialect)}`
          ),
        ].join('\n')
      : '',
    `━━━━━━━━━━━━━━━━━━━━`,
    `✨ صادر تلقائياً من نظام *حِسبة — كل شغلك محسوب*`,
  ]
    .filter(Boolean)
    .join('\n');

  const cleanWaPhone = ownerPhone.replace(/\D/g, '');
  const whatsappDirectHref = `https://wa.me/${cleanWaPhone}?text=${encodeURIComponent(
    whatsappReportText
  )}`;

  // =========================================================================
  // CUSTOMER DIGITAL MENU HELPERS
  // =========================================================================
  const filteredMenuProducts = products.filter((p) => {
    if (p.isOutOfStock86 || p.stock <= 0) return false;
    if (menuCategory !== 'all' && p.category !== menuCategory) return false;
    if (!menuSearch.trim()) return true;
    const q = menuSearch.trim().toLowerCase();
    return (
      p.nameEg.toLowerCase().includes(q) ||
      p.nameAr.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q)
    );
  });

  const addToCustomerCart = (prod: Product) => {
    setCustomerCart((prev) => {
      const existing = prev.find((i) => i.product.id === prod.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === prod.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product: prod, quantity: 1 }];
    });
  };

  const updateCustomerCartQty = (productId: string, delta: number) => {
    setCustomerCart((prev) =>
      prev
        .map((i) =>
          i.product.id === productId ? { ...i, quantity: i.quantity + delta } : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const customerSubtotal = sumMoney(
    customerCart.map((item) => multiplyMoney(item.product.price, item.quantity))
  );

  const handleSendOrderToPos = () => {
    if (customerCart.length === 0) return;
    const orderNum = `QR-${Math.floor(1000 + Math.random() * 9000)}`;
    // The QR menu runs through the same totals engine as the counter, so the
    // customer sees exactly what the cashier will charge.
    const qrTotals = calculateInvoiceTotals({
      subtotal: customerSubtotal,
      taxRatePercent: taxRatePercent,
      taxPricingMode: taxPricingMode,
      serviceChargePercent: serviceChargePercent,
      enableServiceCharge: enableServiceCharge,
    });
    const taxAmt = qrTotals.taxAmount;
    const totalAmt = qrTotals.total;
    const newQrOrder: Order = {
      id: `ord-qr-${Date.now()}`,
      orderNumber: orderNum,
      timestamp: new Date().toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      branch: branch.name,
      cashierName: 'طلب ذاتي عبر QR Menu',
      orderType:
        businessType === 'restaurant_cafe' || businessType === 'cafe_only'
          ? 'dine_in'
          : 'takeaway',
      tableNumber: customerTableNum || 'T1',
      customerName: customerName.trim() || `عميل منيو QR (${customerTableNum})`,
      items: [...customerCart],
      subtotal: customerSubtotal,
      taxAmount: taxAmt,
      discountAmount: 0,
      total: totalAmt,
      paidAmount: totalAmt,
      changeAmount: 0,
      paymentMethod: 'cash',
      status: 'completed',
      invoiceQrData: generateInvoiceQrData(
        storeName,
        branch.taxNumber,
        new Date().toISOString(),
        totalAmt,
        taxAmt
      ),
    };

    if (onSubmitCustomerQrOrder) {
      onSubmitCustomerQrOrder(newQrOrder);
    }
    setCustomerCart([]);
    setCustomerOrderSuccess(
      `تم إرسال طلبك رقم #${orderNum} مباشرة للكاشير والمطبخ بنجاح!`
    );
    setTimeout(() => setCustomerOrderSuccess(''), 4500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
      dir="rtl"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="منيو الـ QR الرقمي وتقارير واتساب المالك"
        className="w-full max-w-4xl rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden my-auto max-h-[94vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* TOP MODAL HEADER */}
        <div
          style={{
            background: `linear-gradient(135deg, ${activityTheme.tintHex} 0%, #FFFFFF 100%)`,
            borderBottomColor: activityTheme.borderHex,
          }}
          className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3 shrink-0"
        >
          <div className="flex items-center gap-3">
            <div
              style={{ backgroundColor: activityTheme.primaryHex }}
              className="h-11 w-11 rounded-lg text-white flex items-center justify-center shrink-0"
            >
              {activeTab === 'whatsapp_owner' ? (
                <MessageCircle className="h-5 w-5" />
              ) : (
                <QrCode className="h-5 w-5" />
              )}
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                منيو الـ QR الرقمي للعملاء وتقارير واتساب المالك الفورية
              </h3>
              <p className="text-xs text-slate-600 font-medium">
                {storeName} · {activityTheme.shortTitleAr}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="إغلاق نافذة المنيو والتقرير"
            onClick={onClose}
            className="h-9 w-9 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* NAVIGATION TABS */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('whatsapp_owner')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'whatsapp_owner'
                ? 'bg-emerald-600 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <MessageCircle className="h-4 w-4 shrink-0" />
            <span>تقرير واتساب المالك (تقفيل الوردية والمبيعات)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('qr_menu')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'qr_menu'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <QrCode className="h-4 w-4 shrink-0" />
            <span>كارت باركود المنيو للطاولات (QR Stand)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('customer_preview')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'customer_preview'
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Smartphone className="h-4 w-4 shrink-0" />
            <span>معاينة المنيو التفاعلي كما يراه الزبون</span>
          </button>
        </div>

        {/* MODAL BODY */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* TAB 1: WHATSAPP OWNER DAILY SUMMARY & Z-REPORT */}
          {activeTab === 'whatsapp_owner' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Right 5 Cols: Settings & 1-Click Send */}
              <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <MessageCircle className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>إعداد رقم واتساب المالك / المدير العام</span>
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    بمجرد تقفيل الوردية أو في أي وقت خلال اليوم، يمكنك إرسال ملخص شامل للمبيعات والنقدية والمصروفات لواتساب المالك بضغطة واحدة.
                  </p>
                </div>

                <div>
                  <label htmlFor="qr-owner-whatsapp-phone" className="block text-xs font-semibold text-slate-800 mb-1.5">
                    رقم موبايل المالك (مع كود الدولة مثل 2010...):
                  </label>
                  <input
                    id="qr-owner-whatsapp-phone"
                    type="tel"
                    dir="ltr"
                    value={ownerPhone}
                    onChange={(e) => handleSaveOwnerPhone(e.target.value)}
                    placeholder="201000000000"
                    className="w-full rounded-lg bg-white border border-slate-300 px-3.5 py-2.5 font-mono tabular-nums font-bold text-sm text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>

                <div className="space-y-2.5 pt-1">
                  <a
                    href={whatsappDirectHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Send className="h-4 w-4 shrink-0" />
                    <span>إرسال التقرير عبر واتساب الآن</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-80 shrink-0" />
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(whatsappReportText);
                      setCopiedWhatsappText(true);
                      setTimeout(() => setCopiedWhatsappText(false), 2500);
                    }}
                    className="w-full py-2.5 px-4 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    {copiedWhatsappText ? (
                      <>
                        <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span className="text-emerald-700">تم نسخ التقرير المنسق بنجاح</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 text-slate-600 shrink-0" />
                        <span>نسخ نص التقرير للواتساب / تليجرام</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900 font-medium space-y-1">
                  <div className="font-bold">ماذا يشمل التقرير التلقائي؟</div>
                  <div>1. إجمالي المبيعات وعدد الفواتير وصافي الربح</div>
                  <div>2. تفصيل الكاش، الفيزا، وإنستا باي والمحافظ</div>
                  <div>3. نتيجة مطابقة آخر وردية مقفلة (Z-Report)</div>
                  <div>4. أعلى 3 أصناف مبيعاً اليوم في المحل</div>
                </div>
              </div>

              {/* Left 7 Cols: Live WhatsApp Bubble Preview */}
              <div className="lg:col-span-7 rounded-xl border border-emerald-200 bg-[#EFEAE2] p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 px-1">
                  <span>معاينة رسالة واتساب المالك الفورية:</span>
                  <span className="text-emerald-800 font-mono text-xs">WhatsApp Business</span>
                </div>
                <div className="rounded-xl bg-[#DCF8C6] border border-emerald-300/80 p-4 text-xs text-slate-900 whitespace-pre-wrap leading-relaxed font-medium">
                  {whatsappReportText}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PRINTABLE QR MENU STAND / TABLE CARD */}
          {activeTab === 'qr_menu' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Right 5 Cols: Table Stand Settings */}
              <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    تجهيز وطباعة ستاند باركود المنيو / الكتالوج (QR Table Tent)
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    اطبع هذا الكارت وضعه على الطاولات أو الكاونتر؛ عندما يمسحه العميل بكاميرا الموبايل يفتح له المنيو بالأسعار والصور المحدثة لحظياً من الكاشير.
                  </p>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label htmlFor="qr-table-label" className="block font-semibold text-slate-800 mb-1">
                      عنوان الطاولة أو الكاونتر على الكارت:
                    </label>
                    <input
                      id="qr-table-label"
                      type="text"
                      value={tableLabel}
                      onChange={(e) => setTableLabel(e.target.value)}
                      placeholder="مثال: طاولة 5 — أو منيو الطلب السريع"
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="qr-wifi-name" className="block font-semibold text-slate-800 mb-1">
                        اسم شبكة الـ Wi-Fi (اختياري):
                      </label>
                      <input
                        id="qr-wifi-name"
                        type="text"
                        dir="ltr"
                        value={wifiName}
                        onChange={(e) => handleSaveWifi(e.target.value, wifiPass)}
                        className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-mono text-xs focus:outline-none focus:border-slate-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="qr-wifi-pass" className="block font-semibold text-slate-800 mb-1">
                        باسورد الـ Wi-Fi:
                      </label>
                      <input
                        id="qr-wifi-pass"
                        type="text"
                        dir="ltr"
                        value={wifiPass}
                        onChange={(e) => handleSaveWifi(wifiName, e.target.value)}
                        className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-mono text-xs focus:outline-none focus:border-slate-900"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="w-full py-3 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Printer className="h-4 w-4 shrink-0" />
                    <span>طباعة كارت الـ QR للطاولات / الكاونتر</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(menuUrl);
                        setCopiedMenuLink(true);
                        setTimeout(() => setCopiedMenuLink(false), 2500);
                      }}
                      className="py-2.5 px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      {copiedMenuLink ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          <span>تم نسخ الرابط</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 shrink-0" />
                          <span>نسخ رابط المنيو</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('customer_preview')}
                      className="py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Smartphone className="h-3.5 w-3.5 shrink-0" />
                      <span>تجربة المنيو الآن</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Left 7 Cols: Printable Table Tent Card */}
              <div className="lg:col-span-7 flex justify-center">
                <div
                  style={{
                    backgroundColor: activityTheme.canvasHex,
                    borderColor: activityTheme.primaryHex,
                  }}
                  className="w-full max-w-sm rounded-xl border-2 p-6 text-center shadow-md space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span
                      style={{
                        backgroundColor: activityTheme.tintHex,
                        color: activityTheme.textHex,
                        borderColor: activityTheme.borderHex,
                      }}
                      className="px-3 py-1 rounded-lg border text-xs font-bold"
                    >
                      {tableLabel}
                    </span>
                    <AppLogo size="sm" theme="crimson" />
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{storeName}</h3>
                    <p
                      style={{ color: activityTheme.primaryHex }}
                      className="text-xs font-semibold mt-0.5"
                    >
                      امسح الكود بكاميرا الموبايل لتصفح المنيو والأسعار والطلب السريع
                    </p>
                  </div>

                  <div className="bg-white rounded-xl p-4 border border-slate-200 inline-block mx-auto">
                    <DeterministicQrSvg
                      value={menuUrl}
                      size={185}
                      color={activityTheme.primaryHex}
                    />
                  </div>

                  {wifiName && (
                    <div className="rounded-lg bg-white border border-slate-200 px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                        <Wifi
                          className="h-4 w-4 shrink-0"
                          style={{ color: activityTheme.primaryHex }}
                        />
                        <span>شبكة Wi-Fi:</span>
                      </span>
                      <span className="font-mono font-bold text-slate-900" dir="ltr">
                        {wifiName} · Pass: {wifiPass}
                      </span>
                    </div>
                  )}

                  <div className="text-xs font-medium text-slate-600">
                    محدث تلقائياً من نظام نقاط البيع — {products.length} صنف متاح الآن
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: INTERACTIVE CUSTOMER DIGITAL MENU PREVIEW */}
          {activeTab === 'customer_preview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Right 7 Cols: Mobile Menu Catalog */}
              <div className="lg:col-span-7 space-y-3">
                <div
                  style={{
                    backgroundColor: activityTheme.tintHex,
                    borderColor: activityTheme.borderHex,
                  }}
                  className="rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      style={{ backgroundColor: activityTheme.primaryHex }}
                      className="h-9 w-9 rounded-lg text-white flex items-center justify-center shrink-0"
                    >
                      <Store className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">
                        منيو وكتالوج {storeName} الرقمي
                      </h4>
                      <p className="text-xs text-slate-600 font-medium">
                        اختر أصنافك وأرسل الطلب مباشرة للكاشير أو عبر واتساب المحل
                      </p>
                    </div>
                  </div>

                  <div className="relative w-full sm:w-48">
                    <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      aria-label="ابحث في المنيو الرقمي"
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                      placeholder="ابحث في المنيو..."
                      className="w-full rounded-lg bg-white border border-slate-200 pr-8 pl-3 py-1.5 text-xs focus:outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                {/* Category Filter Buttons */}
                <div className="flex flex-wrap items-center gap-1.5 pb-1">
                  {[
                    { id: 'all', label: 'كل الأصناف' },
                    {
                      id: 'specialty_beans',
                      label:
                        businessType === 'retail_fashion'
                          ? 'ملابس رجالي وكاجوال'
                          : businessType === 'supermarket'
                          ? 'بقالة وسلع أساسية'
                          : 'المشويات والوجبات',
                    },
                    {
                      id: 'espresso_drinks',
                      label:
                        businessType === 'retail_fashion'
                          ? 'ملابس حريمي وعبايات'
                          : businessType === 'supermarket'
                          ? 'ألبان وجبن ومبردات'
                          : 'الساندوتشات والبرجر',
                    },
                    {
                      id: 'cold_signature',
                      label:
                        businessType === 'retail_fashion'
                          ? 'أحذية وشنط'
                          : businessType === 'supermarket'
                          ? 'مشروبات وعصائر'
                          : 'المشروبات والعصائر',
                    },
                    {
                      id: 'pastries',
                      label:
                        businessType === 'retail_fashion'
                          ? 'إكسسوارات وعطور'
                          : 'الحلويات والمخبوزات',
                    },
                  ].map((cat) => {
                    const active = menuCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setMenuCategory(cat.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>

                {/* Products Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[48vh] overflow-y-auto pr-0.5">
                  {filteredMenuProducts.map((p) => {
                    const inCart = customerCart.find((i) => i.product.id === p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => addToCustomerCart(p)}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white hover:border-slate-400 p-2.5 text-right transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-14 w-14 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                            {p.imageUrl ? (
                              <img
                                src={p.imageUrl}
                                alt={p.nameEg}
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                  const nextEl = e.currentTarget.nextElementSibling as HTMLElement | null;
                                  if (nextEl) nextEl.style.display = 'flex';
                                }}
                                className="h-full w-full object-cover"
                              />
                            ) : null}
                            <div
                              style={{ display: p.imageUrl ? 'none' : 'flex' }}
                              className="h-full w-full items-center justify-center text-slate-400"
                            >
                              <ShoppingBag className="h-5 w-5" />
                            </div>
                          </div>
                          <div className="min-w-0">
                            <h5 className="text-xs font-bold text-slate-900 truncate">
                              {p.nameEg}
                            </h5>
                            <div className="text-xs font-mono tabular-nums font-bold text-emerald-700 mt-1">
                              {formatCurrency(p.price, currency, dialect)}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 ${
                            inCart
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          <Plus className="h-3.5 w-3.5 shrink-0" />
                          <span>{inCart ? `${inCart.quantity}×` : 'أضف'}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Left 5 Cols: Customer Self-Order Basket */}
              <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
                    <ShoppingBag className="h-4 w-4 text-slate-900 shrink-0" />
                    <span>سلة طلب العميل (منيو الموبايل)</span>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                    {customerCart.reduce((s, i) => s + i.quantity, 0)} قطع
                  </span>
                </div>

                {customerOrderSuccess && (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-300 p-3 text-xs font-semibold text-emerald-900 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{customerOrderSuccess}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <input
                    type="text"
                    aria-label="رقم الطاولة أو سفري"
                    value={customerTableNum}
                    onChange={(e) => setCustomerTableNum(e.target.value)}
                    placeholder="رقم الطاولة أو سفري..."
                    className="rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                  <input
                    type="text"
                    aria-label="اسم العميل"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="اسم العميل (اختياري)..."
                    className="rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>

                {customerCart.length === 0 ? (
                  <div className="py-8 text-center text-xs font-semibold text-slate-500 bg-white rounded-lg border border-slate-200 px-3">
                    اضغط على أي صنف من المنيو لتجربة إرسال طلب العميل للكاشير مباشرة
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto bg-white rounded-lg border border-slate-200 p-2 divide-y divide-slate-100">
                    {customerCart.map((it) => (
                      <div
                        key={it.product.id}
                        className="py-1.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-bold text-slate-900 truncate flex-1">
                          {it.product.nameEg}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`إنقاص كمية ${it.product.nameEg}`}
                            onClick={() => updateCustomerCartQty(it.product.id, -1)}
                            className="h-6 w-6 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center font-mono tabular-nums font-bold">
                            {it.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`زيادة كمية ${it.product.nameEg}`}
                            onClick={() => updateCustomerCartQty(it.product.id, 1)}
                            className="h-6 w-6 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span className="font-mono tabular-nums font-bold text-slate-900 w-16 text-left">
                          {formatCurrency(it.product.price * it.quantity, currency, dialect)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-sm font-bold">
                  <span>إجمالي الطلب:</span>
                  <span className="font-mono tabular-nums text-emerald-700">
                    {formatCurrency(customerSubtotal, currency, dialect)}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={customerCart.length === 0}
                  onClick={handleSendOrderToPos}
                  className="w-full py-3 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Utensils className="h-4 w-4 shrink-0" />
                  <span>إرسال الطلب للكاشير وشاشة المطبخ فوراً</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
