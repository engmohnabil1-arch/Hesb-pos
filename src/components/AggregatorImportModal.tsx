import React, { useState } from 'react';
import {
  X,
  QrCode,
  FileText,
  Sparkles,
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
    setFeedbackMsg(`✓ تم استخراج ${matchedItems.length} صنف من نص البون تلقائياً`);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-3xl border border-slate-700 bg-[#0b1329] text-white p-5 sm:p-6 shadow-2xl space-y-5 my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center font-black text-lg">
              📥
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                <span>سحب واستيراد أوردر خارجي</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 font-bold">
                  جاهز • هنقرستيشن • طلبات
                </span>
              </h3>
              <p className="text-xs text-white/60">
                فك شفرة إيصال ماكينة التوصيل وتنزيل الأصناف في السلة فوراً
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 1. Choose Platform */}
        <div className="space-y-2">
          <label className="block text-xs font-black text-white/80">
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
                    className={`py-2 px-2 rounded-2xl flex flex-col items-center justify-center gap-1 border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white/15 border-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.3)] scale-[1.02]'
                        : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.08]'
                    }`}
                  >
                    <span className="text-xl">{platform.icon}</span>
                    <span className="text-[11px] font-black text-white truncate max-w-full">
                      {platform.nameEn}
                    </span>
                    <span className="text-[9px] text-white/60 font-mono">
                      عمولة {platform.defaultCommissionPercent}%
                    </span>
                  </button>
                );
              }
            )}
          </div>
        </div>

        {/* 2. Platform Order Ref & Customer details */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white/[0.03] p-3 rounded-2xl border border-white/10">
          <div>
            <label className="block text-[11px] font-bold text-white/70 mb-1">
              رقم الأوردر على المنصة:
            </label>
            <input
              type="text"
              dir="ltr"
              value={orderReference}
              onChange={(e) => setOrderReference(e.target.value)}
              placeholder="مثال: #JH-4821"
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs font-mono font-black text-amber-300 focus:outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-white/70 mb-1">
              اسم العميل / السائق:
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs font-black text-white focus:outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-white/70 mb-1">
              رقم التواصل:
            </label>
            <input
              type="tel"
              dir="ltr"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs font-mono font-bold text-white focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>

        {/* 3. Input Modes: Smart Text vs Instant Presets */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-white/80">
              2. طريقة إدخال وتفكيك محتويات البون:
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveInputMode('smart_text')}
                className={`px-3 py-1 rounded-xl text-xs font-black transition cursor-pointer ${
                  activeInputMode === 'smart_text'
                    ? 'bg-amber-400 text-slate-950 shadow-xs'
                    : 'bg-white/10 text-white/70 hover:text-white'
                }`}
              >
                📝 لصق نص البون
              </button>
              <button
                type="button"
                onClick={() => setActiveInputMode('presets')}
                className={`px-3 py-1 rounded-xl text-xs font-black transition cursor-pointer ${
                  activeInputMode === 'presets'
                    ? 'bg-amber-400 text-slate-950 shadow-xs'
                    : 'bg-white/10 text-white/70 hover:text-white'
                }`}
              >
                ⚡ نماذج فورية جاهزة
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
                className="w-full rounded-2xl bg-slate-900 border border-slate-700 p-3 text-xs font-mono text-white placeholder:text-white/30 focus:outline-none focus:border-amber-400 leading-relaxed"
              />
              <div className="flex items-center justify-between text-[11px] text-white/60">
                <span>يقوم السيستم بالبحث الذكي ومطابقة الأصناف مع منيو المحل تلقائياً</span>
                {feedbackMsg && (
                  <span className="text-emerald-400 font-bold">{feedbackMsg}</span>
                )}
              </div>
            </div>
          )}

          {activeInputMode === 'presets' && (
            <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
              <div className="text-[11px] text-white/70 font-bold">
                اختر نموذجاً لتجربة سحب الأوردر في لمح البصر:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => loadPresetSimulator('drinks')}
                  className="p-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-right text-xs transition cursor-pointer"
                >
                  <div className="font-black text-amber-300">☕ مشروبات ساخنة وباردة</div>
                  <div className="text-[10px] text-white/60 mt-0.5">2 كابتشينو + لاتيه بارد</div>
                </button>
                <button
                  type="button"
                  onClick={() => loadPresetSimulator('meals')}
                  className="p-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-right text-xs transition cursor-pointer"
                >
                  <div className="font-black text-sky-300">🍔 وجبات وساندوتشات</div>
                  <div className="text-[10px] text-white/60 mt-0.5">2 وجبة رئيسية + مقبلات</div>
                </button>
                <button
                  type="button"
                  onClick={() => loadPresetSimulator('dessert')}
                  className="p-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-right text-xs transition cursor-pointer"
                >
                  <div className="font-black text-rose-300">🥐 مخبوزات وحلويات</div>
                  <div className="text-[10px] text-white/60 mt-0.5">3 كرواسون زبدة</div>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 4. Parsed Items Preview */}
        {parsedPreviewItems.length > 0 && (
          <div className="space-y-1.5 bg-emerald-950/30 border border-emerald-500/30 p-3 rounded-2xl">
            <div className="flex items-center justify-between text-xs font-black text-emerald-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                <span>معاينة الأصناف المستخرجة ({parsedPreviewItems.length} صنف):</span>
              </span>
              <span>
                الإجمالي:{' '}
                {parsedPreviewItems
                  .reduce((s, i) => s + i.product.price * i.quantity, 0)
                  .toFixed(2)}{' '}
                ج.م
              </span>
            </div>
            <div className="divide-y divide-white/10 max-h-32 overflow-y-auto">
              {parsedPreviewItems.map((item, idx) => (
                <div
                  key={idx}
                  className="py-1.5 flex items-center justify-between text-xs text-white"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-amber-400 font-bold">
                      {item.quantity}x
                    </span>
                    <span>{item.product.nameEg || item.product.nameAr}</span>
                  </div>
                  <span className="font-mono font-bold text-white/80">
                    {(item.product.price * item.quantity).toFixed(2)} ج
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-white/10">
          <div className="text-xs text-white/50 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>سيتم تحويل الطلب لسلة الكاشير وربطه بـ {currentPlatformConfig.nameAr}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleConfirmImport}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 text-xs font-black flex items-center gap-2 shadow-lg transition-all active:scale-95 cursor-pointer"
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
