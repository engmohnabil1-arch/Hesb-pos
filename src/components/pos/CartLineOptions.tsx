import React from 'react';
import { CartItem, BusinessActivityMode } from '../../types';

/**
 * The attribute panel of one cart line.
 *
 * It used to live inline inside the 2 000-line Cart component. Extracting it
 * keeps the cart readable and lets the line re-render on its own when only
 * its own attributes change.
 */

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

export interface CartLineOptionsProps {
  cartItem: CartItem;
  lineKey: string;
  businessType: BusinessActivityMode;
  isDrink: boolean;
  isBeans: boolean;
  isPastry: boolean;
  onSetExactQuantity: (lineKey: string, exactQuantity: number) => void;
  onUpdateItemDetails: (lineKey: string, updates: Partial<CartItem>) => void;
  onAppendNoteTag: (lineKey: string, tag: string) => void;
  onToggleExpandItem: (lineKey: string | null) => void;
}

const CartLineOptionsImpl: React.FC<CartLineOptionsProps> = ({
  cartItem,
  lineKey,
  businessType,
  isDrink,
  isBeans,
  isPastry,
  onSetExactQuantity,
  onUpdateItemDetails,
  onAppendNoteTag,
  onToggleExpandItem,
}) => {
  return (

<div className="p-3 rounded-xl bg-white border border-slate-300 space-y-2.5 text-xs">
  {businessType === 'retail_fashion' ? (
    <>
      <div>
        <span className="text-xs text-slate-900 font-bold block mb-1.5">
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
                className={`h-11 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-slate-400'
                }`}
              >
                {sizeOption}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="text-xs text-slate-900 font-bold block mb-1.5">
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
                className={`h-11 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-emerald-400'
                }`}
              >
                {colorOption}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="text-xs text-slate-600 font-bold block mb-1.5">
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
                className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-50 text-slate-800 border border-slate-200'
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
        <span className="text-xs text-slate-900 font-bold block mb-1.5">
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
                className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-50 text-slate-800 border border-slate-200'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="text-xs text-slate-600 font-bold block mb-1.5">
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
                className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-50 text-slate-800 border border-slate-200'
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
      <span className="text-xs text-slate-900 font-bold block mb-1.5">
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
              className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-50 text-slate-800 border border-slate-200'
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
      <span className="text-xs text-slate-900 font-bold block mb-1.5">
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
              className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-50 text-slate-800 border border-slate-200'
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
      <span className="text-xs text-slate-900 font-bold block mb-1.5">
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
              className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-50 text-slate-800 border border-slate-200'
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
        <span className="text-xs text-slate-900 font-bold block mb-1.5">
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
                className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-emerald-400'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="text-xs text-slate-700 font-bold block mb-1.5">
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
                className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-50 text-slate-800 border border-slate-200'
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
        <span className="text-xs text-slate-900 font-bold block mb-1.5">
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
                className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-rose-700 text-white'
                    : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-rose-400'
                }`}
              >
                {specialist}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="text-xs text-slate-700 font-bold block mb-1.5">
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
                className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-rose-700 text-white'
                    : 'bg-slate-50 text-slate-800 border border-slate-200'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>
    </>
  ) : businessType === 'gym_fitness' || businessType === 'general_commercial' ? (
    <div>
      <span className="text-xs text-slate-900 font-bold block mb-1.5">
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
              className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-50 text-slate-800 border border-slate-200'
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
        <span className="text-xs text-slate-900 font-bold block mb-1.5">
          1. تحديد سريع لوزن البن:
        </span>
        <div className="flex flex-wrap gap-1.5">
          {[
            { label: 'تمن كيلو (125 جم)', qty: 0.125 },
            { label: 'ربع كيلو (250 جم)', qty: 0.25 },
            { label: 'نصف كيلو (500 جم)', qty: 0.5 },
            { label: '1 كيلو صافي', qty: 1 },
          ].map((opt) => {
            const active = Math.abs(cartItem.quantity - opt.qty) < 0.01;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => onSetExactQuantity(lineKey, opt.qty)}
                className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-amber-400'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <span className="text-xs text-slate-900 font-bold block mb-1.5">
          2. درجة التحميص والتحويج والطحن:
        </span>
        <div className="flex flex-wrap gap-1.5">
          {[
            'محوج مخصوص بالحبهان والمستكة',
            'سادة بدون تحويج',
            'تحميص فاتح (Light)',
            'تحميص وسط (Medium)',
            'تحميص غامق (Dark)',
            'طحنة ناعمة للتركي',
            'طحنة إسبريسو',
            'حبوب كاملة (Whole Beans)',
          ].map((modTag) => {
            const active = cartItem.notes?.includes(modTag);
            return (
              <button
                key={modTag}
                type="button"
                onClick={() => onAppendNoteTag(lineKey, modTag)}
                className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-50 text-slate-800 border border-slate-200'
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
        <span className="text-xs text-slate-900 font-bold block mb-1.5">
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
                className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-rose-700 text-white'
                    : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-rose-400'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="text-xs text-slate-700 font-bold block mb-1.5">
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
                className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-rose-700 text-white'
                    : 'bg-slate-50 text-slate-800 border border-slate-200'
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
            <span className="text-xs text-slate-900 font-bold block mb-1.5">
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
                    className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-50 text-slate-800 border border-slate-200 hover:border-amber-400'
                    }`}
                  >
                    {sugar}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="text-xs text-slate-600 font-bold block mb-1.5">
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
                    className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-50 text-slate-800 border border-slate-200'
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
          <span className="text-xs text-slate-900 font-bold block mb-1.5">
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
                  className={`h-11 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-50 text-slate-800 border border-slate-200'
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
          <span className="text-xs text-slate-900 font-bold block mb-1.5">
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
                  className={`h-11 px-2.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? 'bg-amber-600 text-white border-transparent'
                      : 'bg-slate-50 text-slate-800 border border-slate-200'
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
          : businessType === 'gym_fitness' || businessType === 'general_commercial'
          ? 'ملاحظة على العضوية أو المدرب أو المكمل...'
          : businessType === 'coffee_mill_only'
          ? 'ملاحظة على درجة الطحن أو التحويجة...'
          : 'اكتب ملاحظة خاصة للتحضير...'
      }
      value={cartItem.notes || ''}
      onChange={(event) =>
        onUpdateItemDetails(lineKey, { notes: event.target.value })
      }
      className="flex-1 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
    />
    <button
      type="button"
      onClick={() => onToggleExpandItem(null)}
      className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer"
    >
      تم
    </button>
  </div>
</div>

  );
};

/**
 * Memoised: a line only re-renders when one of its own attributes changes,
 * not every time the cart is touched.
 */
export const CartLineOptions = React.memo(CartLineOptionsImpl);
