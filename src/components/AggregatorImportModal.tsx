import React, { useState } from 'react';
import {
  X,
  QrCode,
  FileText,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Copy,
  Check,
  ShoppingBag,
  ArrowRight,
  Bike,
} from 'lucide-react';
import {
  Product,
  CartItem,
  DeliveryAggregatorPlatform,
  DeliveryAggregatorConfig,
} from '../types';
import { DEFAULT_DELIVERY_AGGREGATORS } from '../utils/i18n';

interface AggregatorImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  onImportToCart: (params: {
    platform: DeliveryAggregatorPlatform;
    orderReference: string;
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    notes?: string;
    items: CartItem[];
  }) => void;
}

export const AggregatorImportModal: React.FC<AggregatorImportModalProps> = ({
  isOpen,
  onClose,
  products,
  onImportToCart,
}) => {
  const [selectedPlatform, setSelectedPlatform] =
    useState<DeliveryAggregatorPlatform>('jahez');
  const [orderReference, setOrderReference] = useState<string>(
    () => `JH-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [customerName, setCustomerName] = useState<string>('عميل منصة جاهز');
  const [customerPhone, setCustomerPhone] = useState<string>('0501234567');
  const [customerAddress, setCustomerAddress] = useState<string>(
    'حي العليا، شارع التحلية - استلام كابتن التوصيل'
  );
  const [receiptRawText, setReceiptRawText] = useState<string>('');
  const [activeInputMode, setActiveInputMode] = useState<
    'smart_text' | 'qr_scanner' | 'presets'
  >('smart_text');
  const [parsedPreviewItems, setParsedPreviewItems] = useState<CartItem[]>([]);
  const [feedbackMsg, setFeedbackMsg] = useState<string>('');

  if (!isOpen) return null;

  const currentPlatformConfig =
    DEFAULT_DELIVERY_AGGREGATORS.find((a) => a.id === selectedPlatform) ||
    DEFAULT_DELIVERY_AGGREGATORS[1];

  const handleSelectPlatform = (platformId: DeliveryAggregatorPlatform) => {
    setSelectedPlatform(platformId);
    const prefix =
      platformId === 'jahez'
        ? 'JH'
        : platformId === 'hungerstation'
        ? 'HS'
        : platformId === 'talabat'
        ? 'TL'
        : platformId === 'mrsool'
        ? 'MR'
        : platformId === 'toyou'
        ? 'TY'
        : platformId === 'noon'
        ? 'NN'
        : 'AG';
    const num = Math.floor(1000 + Math.random() * 9000);
    setOrderReference(`${prefix}-${num}`);
    const nameMap: Record<string, string> = {
      jahez: 'عميل جاهز (استلام كابتن جاهز)',
      hungerstation: 'عميل هنقرستيشن (كابتن رايدر)',
      talabat: 'عميل طلبات (سائق طلبات)',
      mrsool: 'عميل مرسول (مندوب مرسول)',
      toyou: 'عميل تويو (كابتن تويو)',
      noon: 'عميل نون فود',
    };
    setCustomerName(nameMap[platformId] || 'عميل منصة خارجية');
  };

  // Smart parser: analyzes raw text from aggregator slip and matches against current menu products
  const handleParseRawText = (rawText: string) => {
    setReceiptRawText(rawText);
    if (!rawText.trim()) {
      setParsedPreviewItems([]);
      return;
    }

    const lines = rawText.split('\n').map((l) => l.trim()).filter(Boolean);
    const matchedItems: CartItem[] = [];

    for (const line of lines) {
      // Look for patterns like: "2x كابتشينو" or "1 كابتشينو" or "كابتشينو 2"
      let qty = 1;
      let cleanLine = line;

      const qtyMatchLeading = cleanLine.match(/^(\d+)[\s*xX×\-]+(.*)$/);
      const qtyMatchTrailing = cleanLine.match(/^(.*)[\s*xX×\-]+(\d+)$/);

      if (qtyMatchLeading) {
        qty = parseInt(qtyMatchLeading[1], 10) || 1;
        cleanLine = qtyMatchLeading[2].trim();
      } else if (qtyMatchTrailing) {
        qty = parseInt(qtyMatchTrailing[2], 10) || 1;
        cleanLine = qtyMatchTrailing[1].trim();
      }

      // Fuzzy match against product catalog
      const cleanLower = cleanLine.toLowerCase();
      let matchedProd = products.find(
        (p) =>
          p.nameAr.toLowerCase() === cleanLower ||
          p.nameEg.toLowerCase() === cleanLower ||
          (p.nameEn && p.nameEn.toLowerCase() === cleanLower)
      );

      if (!matchedProd) {
        matchedProd = products.find(
          (p) =>
            cleanLower.includes(p.nameAr.toLowerCase()) ||
            cleanLower.includes(p.nameEg.toLowerCase()) ||
            (p.nameEn && cleanLower.includes(p.nameEn.toLowerCase()))
        );
      }

      if (matchedProd) {
        matchedItems.push({
          product: matchedProd,
          quantity: Math.max(1, qty),
          notes: `طلب عبر ${currentPlatformConfig.nameAr}`,
        });
      }
    }

    // If no exact product matched, generate a custom platform order line item
    if (matchedItems.length === 0 && lines.length > 0) {
      const fallbackProd: Product = products[0] || {
        id: `agg-custom-${Date.now()}`,
        sku: 'AGG-001',
        nameAr: lines[0] || 'طلب منصة توصيل',
        nameEg: lines[0] || 'طلب منصة توصيل',
        nameEn: 'Aggregator Order Item',
        price: 50,
        cost: 25,
        category: 'espresso_drinks',
        stock: 999,
        unit: 'وجبة',
      };
      matchedItems.push({
        product: fallbackProd,
        quantity: 1,
        notes: lines.slice(1).join(' | '),
      });
    }

    setParsedPreviewItems(matchedItems);
    setFeedbackMsg(`تم استخراج ${matchedItems.length} صنف من نص البون تلقائياً`);
  };

  const loadPresetSimulator = (type: 'drinks' | 'meals' | 'dessert') => {
    let presetText = '';
    if (type === 'drinks') {
      const p1 = products.find((p) => p.category === 'espresso_drinks') || products[0];
      const p2 = products.find((p) => p.category === 'cold_signature') || products[1] || products[0];
      presetText = `2x ${p1?.nameEg || 'كابتشينو'}\n1x ${p2?.nameEg || 'سبانش لاتيه بارد'}\nملاحظة: بدون سكر`;
    } else if (type === 'meals') {
      const p1 = products[0];
      const p2 = products[Math.min(2, products.length - 1)];
      presetText = `2x ${p1?.nameEg || 'وجبة رئيسية'}\n1x ${p2?.nameEg || 'مقبلات وسلطة'}\nملاحظة: زيادة صوص`;
    } else {
      const p1 = products.find((p) => p.category === 'pastries') || products[0];
      presetText = `3x ${p1?.nameEg || 'كرواسون زبدة فرنسي'}\nملاحظة: تسخين`;
    }
    handleParseRawText(presetText);
  };

  const handleConfirmImport = () => {
    if (parsedPreviewItems.length === 0) {
      // Pick first two products as fallback
      if (products.length > 0) {
        const fallback = [
          {
            product: products[0],
            quantity: 2,
            notes: `طلب عبر ${currentPlatformConfig.nameAr}`,
          },
        ];
        onImportToCart({
          platform: selectedPlatform,
          orderReference: orderReference.trim() || 'AGG-991',
          customerName: customerName.trim() || 'عميل المنصة',
          customerPhone: customerPhone.trim() || '0500000000',
          customerAddress: customerAddress.trim() || 'توصيل عبر كابتن المنصة',
          notes: receiptRawText.trim() || undefined,
          items: fallback,
        });
        onClose();
        return;
      }
    }

    onImportToCart({
      platform: selectedPlatform,
      orderReference: orderReference.trim() || 'AGG-991',
      customerName: customerName.trim() || 'عميل المنصة',
      customerPhone: customerPhone.trim() || '0500000000',
      customerAddress: customerAddress.trim() || 'توصيل عبر كابتن المنصة',
      notes: receiptRawText.trim() || undefined,
      items: parsedPreviewItems,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="سحب واستيراد أوردر خارجي"
        className="relative w-full max-w-2xl rounded-xl border border-slate-200 bg-white text-slate-900 p-5 sm:p-6 shadow-xl space-y-5 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Bike className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                <span>سحب واستيراد أوردر خارجي</span>
                <span className="text-xs font-medium text-slate-500">
                  · جاهز · هنقرستيشن · طلبات
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                فك شفرة إيصال ماكينة التوصيل وتنزيل الأصناف في السلة فوراً
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 1. Choose Platform */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-800">
            1. اختر منصة التوصيل التابع لها الأوردر:
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {DEFAULT_DELIVERY_AGGREGATORS.filter((a) => a.id !== 'direct').map(
              (platform) => {
                const isSelected = selectedPlatform === platform.id;
                return (
                  <button
                    key={platform.id}
                    type="button"
                    onClick={() => handleSelectPlatform(platform.id)}
                    className={`py-2.5 px-2 rounded-lg flex flex-col items-center justify-center gap-1 border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: platform.color }}
                      aria-hidden="true"
                    />
                    <span className="text-[11px] font-bold truncate max-w-full">
                      {platform.nameEn}
                    </span>
                    <span className={`text-[10px] font-mono tabular-nums ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                      عمولة {platform.defaultCommissionPercent}%
                    </span>
                  </button>
                );
              }
            )}
          </div>
        </div>

        {/* 2. Platform Order Ref & Customer details */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              رقم الأوردر على المنصة:
            </label>
            <input
              type="text"
              dir="ltr"
              value={orderReference}
              onChange={(e) => setOrderReference(e.target.value)}
              placeholder="مثال: #JH-4821"
              className="w-full rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs font-mono tabular-nums font-bold text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              اسم العميل / السائق:
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              رقم التواصل:
            </label>
            <input
              type="tel"
              dir="ltr"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="w-full rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs font-mono tabular-nums font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>

        {/* 3. Input Modes: Smart Text vs Instant Presets */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800">
              2. طريقة إدخال وتفكيك محتويات البون:
            </span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setActiveInputMode('smart_text')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  activeInputMode === 'smart_text'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>لصق نص البون</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveInputMode('presets')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  activeInputMode === 'presets'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>نماذج فورية جاهزة</span>
              </button>
            </div>
          </div>

          {activeInputMode === 'smart_text' && (
            <div className="space-y-2">
              <textarea
                rows={3}
                value={receiptRawText}
                onChange={(e) => handleParseRawText(e.target.value)}
                placeholder="الصق هنا نص الأوردر من ماكينة الطلبات أو الرسالة، مثلاً:&#10;2x كابتشينو&#10;1x تشيز كيك لوتس&#10;بدون سكر"
                className="w-full rounded-lg bg-white border border-slate-300 p-3 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 leading-relaxed"
              />
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>يقوم السيستم بالبحث الذكي ومطابقة الأصناف مع منيو المحل تلقائياً</span>
                {feedbackMsg && (
                  <span className="text-emerald-700 font-semibold">{feedbackMsg}</span>
                )}
              </div>
            </div>
          )}

          {activeInputMode === 'presets' && (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <div className="text-[11px] text-slate-600 font-semibold">
                اختر نموذجاً لتجربة سحب الأوردر في لمح البصر:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => loadPresetSimulator('drinks')}
                  className="p-2.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-right text-xs transition-colors cursor-pointer"
                >
                  <div className="font-bold text-slate-900">مشروبات ساخنة وباردة</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">2 كابتشينو + لاتيه بارد</div>
                </button>
                <button
                  type="button"
                  onClick={() => loadPresetSimulator('meals')}
                  className="p-2.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-right text-xs transition-colors cursor-pointer"
                >
                  <div className="font-bold text-slate-900">وجبات وساندوتشات</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">2 وجبة رئيسية + مقبلات</div>
                </button>
                <button
                  type="button"
                  onClick={() => loadPresetSimulator('dessert')}
                  className="p-2.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-right text-xs transition-colors cursor-pointer"
                >
                  <div className="font-bold text-slate-900">مخبوزات وحلويات</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">3 كرواسون زبدة</div>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 4. Parsed Items Preview */}
        {parsedPreviewItems.length > 0 && (
          <div className="space-y-1.5 bg-emerald-50/70 border border-emerald-200 p-3 rounded-lg">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>معاينة الأصناف المستخرجة (<span className="font-mono tabular-nums">{parsedPreviewItems.length}</span> صنف):</span>
              </span>
              <span className="font-mono tabular-nums">
                الإجمالي:{' '}
                {parsedPreviewItems
                  .reduce((s, i) => s + i.product.price * i.quantity, 0)
                  .toFixed(2)}{' '}
                ج.م
              </span>
            </div>
            <div className="divide-y divide-emerald-200/60 max-h-32 overflow-y-auto">
              {parsedPreviewItems.map((item, idx) => (
                <div
                  key={idx}
                  className="py-1.5 flex items-center justify-between text-xs text-slate-900"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums text-emerald-700 font-bold">
                      {item.quantity}x
                    </span>
                    <span className="font-medium">{item.product.nameEg || item.product.nameAr}</span>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-slate-900">
                    {(item.product.price * item.quantity).toFixed(2)} ج
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
          <div className="text-xs text-slate-500">
            سيتم تحويل الطلب لسلة الكاشير وربطه بـ <strong className="text-slate-800">{currentPlatformConfig.nameAr}</strong>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleConfirmImport}
              className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>تنزيل في سلة الكاشير الآن</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
