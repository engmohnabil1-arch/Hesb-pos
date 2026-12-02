import React, { useState } from 'react';
import {
  FileText,
  CheckCircle2,
  Check,
  Bike,
} from 'lucide-react';
import {
  Product,
  CartItem,
  DeliveryAggregatorPlatform,
} from '../types';
import { DEFAULT_DELIVERY_AGGREGATORS } from '../utils/i18n';
import { ModalShell } from './ui/SaasPrimitives';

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
  const [customerAddress] = useState<string>(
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
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="سحب واستيراد أوردر خارجي"
      subtitle="جاهز · هنقرستيشن · طلبات — فك شفرة إيصال ماكينة التوصيل وتنزيل الأصناف في السلة فوراً"
      icon={<Bike className="h-4 w-4" />}
      maxWidthClass="max-w-2xl"
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
            سيتم تحويل الطلب لسلة الكاشير وربطه بـ <strong className="text-[var(--md-sys-color-on-surface)]">{currentPlatformConfig.nameAr}</strong>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleConfirmImport}
              className="px-5 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-1.5 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>تنزيل في سلة الكاشير الآن</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {/* 1. Choose Platform */}
        <div className="space-y-2.5">
          <label className="block text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
            1. اختر منصة التوصيل التابع لها الأوردر:
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {DEFAULT_DELIVERY_AGGREGATORS.filter((a) => a.id !== 'direct').map(
              (platform) => {
                const isSelected = selectedPlatform === platform.id;
                return (
                  <button
                    key={platform.id}
                    type="button"
                    onClick={() => handleSelectPlatform(platform.id)}
                    className={`py-3 px-3 rounded-2xl flex flex-col items-center justify-center gap-1 border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm'
                        : 'md3-card-interactive bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)]'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: platform.color }}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-bold leading-snug text-center">
                      {platform.nameEn}
                    </span>
                    <span className={`text-[10px] font-mono tabular-nums ${isSelected ? 'opacity-85' : 'text-[var(--md-sys-color-on-surface-variant)]'}`}>
                      عمولة {platform.defaultCommissionPercent}%
                    </span>
                  </button>
                );
              }
            )}
          </div>
        </div>

        {/* 2. Platform Order Ref & Customer details */}
        <div className="md3-card bg-[var(--md-sys-color-surface-container-low)] p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
              رقم الأوردر على المنصة:
            </label>
            <input
              type="text"
              dir="ltr"
              value={orderReference}
              onChange={(e) => setOrderReference(e.target.value)}
              placeholder="مثال: #JH-4821"
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
              اسم العميل / السائق:
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
              رقم التواصل:
            </label>
            <input
              type="tel"
              dir="ltr"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>
        </div>

        {/* 3. Input Modes: Smart Text vs Instant Presets */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
              2. طريقة إدخال وتفكيك محتويات البون:
            </span>
            <div className="md3-segmented">
              <button
                type="button"
                onClick={() => setActiveInputMode('smart_text')}
                className={`text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  activeInputMode === 'smart_text' ? 'is-active' : ''
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>لصق نص البون</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveInputMode('presets')}
                className={`text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  activeInputMode === 'presets' ? 'is-active' : ''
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
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3 text-xs font-mono text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60 focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)] leading-relaxed"
              />
              <div className="flex items-center justify-between text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                <span>يقوم السيستم بالبحث الذكي ومطابقة الأصناف مع منيو المحل تلقائياً</span>
                {feedbackMsg && (
                  <span className="text-emerald-700 dark:text-emerald-400 font-bold">{feedbackMsg}</span>
                )}
              </div>
            </div>
          )}

          {activeInputMode === 'presets' && (
            <div className="md3-card bg-[var(--md-sys-color-surface-container-low)] p-3.5 space-y-2.5">
              <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-bold">
                اختر نموذجاً لتجربة سحب الأوردر في لمح البصر:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => loadPresetSimulator('drinks')}
                  className="md3-card-interactive p-3 text-right text-xs cursor-pointer"
                >
                  <div className="font-bold text-[var(--md-sys-color-on-surface)]">مشروبات ساخنة وباردة</div>
                  <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">2 كابتشينو + لاتيه بارد</div>
                </button>
                <button
                  type="button"
                  onClick={() => loadPresetSimulator('meals')}
                  className="md3-card-interactive p-3 text-right text-xs cursor-pointer"
                >
                  <div className="font-bold text-[var(--md-sys-color-on-surface)]">وجبات وساندوتشات</div>
                  <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">2 وجبة رئيسية + مقبلات</div>
                </button>
                <button
                  type="button"
                  onClick={() => loadPresetSimulator('dessert')}
                  className="md3-card-interactive p-3 text-right text-xs cursor-pointer"
                >
                  <div className="font-bold text-[var(--md-sys-color-on-surface)]">مخبوزات وحلويات</div>
                  <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">3 كرواسون زبدة</div>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 4. Parsed Items Preview */}
        {parsedPreviewItems.length > 0 && (
          <div className="rounded-2xl border bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-900 dark:text-emerald-200">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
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
            <div className="divide-y divide-emerald-200/60 dark:divide-emerald-800/40 max-h-32 overflow-y-auto">
              {parsedPreviewItems.map((item, idx) => (
                <div
                  key={idx}
                  className="py-1.5 flex items-center justify-between text-xs text-[var(--md-sys-color-on-surface)]"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-bold">
                      {item.quantity}x
                    </span>
                    <span className="font-medium">{item.product.nameEg || item.product.nameAr}</span>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                    {(item.product.price * item.quantity).toFixed(2)} ج
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};
