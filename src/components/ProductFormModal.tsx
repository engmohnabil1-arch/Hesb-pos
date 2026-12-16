import React, { useState, useRef, useEffect } from 'react';
import {
  Boxes,
  Upload,
  Image as ImageIcon,
  Plus,
  Minus,
  Check,
  RefreshCw,
  TrendingUp,
  Package,
  Store,
  Trash2,
} from 'lucide-react';
import { ModalShell, StatusIndicator } from './ui/SaasPrimitives';
import {
  Product,
  Currency,
  Dialect,
  BusinessActivityMode,
  DynamicMenuCategory,
  ProductVariant,
} from '../types';
import { formatCurrency } from '../utils/formatters';
import { isSafeImageUrl, sanitizeImageUrl } from '../utils/urlSecurity';
import posHeroBannerImg from '../assets/images/pos_hero_banner_1791029875685.jpg';
import restaurantShowcaseImg from '../assets/images/restaurant_showcase_1791029900156.jpg';
import cafeShowcaseImg from '../assets/images/cafe_pos_showcase_1791029889114.jpg';
import supermarketShowcaseImg from '../assets/images/supermarket_showcase_1791029910405.jpg';
import fashionShowcaseImg from '../assets/images/fashion_pos_showcase_1791124353411.jpg';
import hardwareSuiteImg from '../assets/images/hesba_hardware_suite_1791032220872.jpg';

export const PRESET_PRODUCT_IMAGES = [
  {
    label: 'ساندوتش برجر / كومبو',
    category: 'espresso_drinks',
    url: restaurantShowcaseImg,
  },
  {
    label: 'مشويات ووجبات رئيسية',
    category: 'specialty_beans',
    url: restaurantShowcaseImg,
  },
  {
    label: 'قهوة ساخنة / لاتيه',
    category: 'espresso_drinks',
    url: cafeShowcaseImg,
  },
  {
    label: 'عصائر ومشروبات باردة',
    category: 'cold_signature',
    url: cafeShowcaseImg,
  },
  {
    label: 'حلويات وتشيز كيك',
    category: 'pastries',
    url: cafeShowcaseImg,
  },
  {
    label: 'بقالة وسلع سوبر ماركت',
    category: 'specialty_beans',
    url: supermarketShowcaseImg,
  },
  {
    label: 'تيشيرت / قميص كاجوال',
    category: 'specialty_beans',
    url: fashionShowcaseImg,
  },
  {
    label: 'جاكيت / هودي شتوي',
    category: 'specialty_beans',
    url: fashionShowcaseImg,
  },
  {
    label: 'دريس وعبايات حريمي',
    category: 'espresso_drinks',
    url: fashionShowcaseImg,
  },
  {
    label: 'كوتشي وأحذية وحقائب',
    category: 'pastries',
    url: fashionShowcaseImg,
  },
  {
    label: 'خضروات طازجة وورقيات',
    category: 'specialty_beans',
    url: supermarketShowcaseImg,
  },
  {
    label: 'فواكه موسمية ومستوردة',
    category: 'espresso_drinks',
    url: supermarketShowcaseImg,
  },
  {
    label: 'خدمات كوافير وبيوتي سنتر',
    category: 'espresso_drinks',
    url: posHeroBannerImg,
  },
  {
    label: 'عطور وزيوت خام ومسك',
    category: 'specialty_beans',
    url: hardwareSuiteImg,
  },
];

const UNIT_OPTIONS_BY_CATEGORY: Record<string, string[]> = {
  espresso_drinks: ['وجبة / ساندوتش', 'كوب', 'قطعة', 'عبوة', 'طبق كبير'],
  cold_signature: ['كوب بارد', 'زجاجة / كانز', 'قطعة', 'لتر'],
  specialty_beans: [
    'وجبة كاملة',
    'قطعة',
    'عبوة / كيس',
    'كيلو (1000 جم)',
    'نصف كيلو (500 جم)',
    'طقم كامل',
  ],
  pastries: ['قطعة', 'زوج (أحذية)', 'طبق حلو', 'علبة'],
  gear: ['قطعة', 'باكت كبير', 'عبوة توفير', 'كرتونة'],
};

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveProduct: (product: Product, isEdit: boolean) => void;
  editingProduct?: Product | null;
  currency?: Currency;
  dialect?: Dialect;
  defaultCategory?: Product['category'];
  businessType?: BusinessActivityMode;
  customCategories?: DynamicMenuCategory[];
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  onSaveProduct,
  editingProduct = null,
  currency = 'EGP',
  dialect = 'ar',
  defaultCategory = 'espresso_drinks',
  businessType = 'restaurant_cafe',
  customCategories = [],
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isFashion = businessType === 'retail_fashion';
  const isSupermarket = businessType === 'supermarket';
  const isProduce = businessType === 'produce_market';
  const isSalon = businessType === 'beauty_salon';
  const isPerfumery = businessType === 'perfumery';
  const isCafe = businessType === 'cafe_only';
  const isBakery = businessType === 'coffee_mill_only';
  const isPatisserie = businessType === 'patisserie_sweets';

  const activityPresets = isPatisserie
    ? [
        {
          label: 'كنافة وبقلاوة وبسبوسة شرقي',
          category: 'specialty_beans',
          url: cafeShowcaseImg,
        },
        {
          label: 'تورت وجاتوهات وتشيز كيك',
          category: 'espresso_drinks',
          url: cafeShowcaseImg,
        },
        {
          label: 'كرواسون زبدة ومخبوزات وساليزون',
          category: 'pastries',
          url: restaurantShowcaseImg,
        },
        {
          label: 'كحك وبسكويت وبيتي فور',
          category: 'cold_signature',
          url: cafeShowcaseImg,
        },
        {
          label: 'آيس كريم وجيلاتو وكاسات',
          category: 'gear',
          url: cafeShowcaseImg,
        },
        {
          label: 'علب حلويات مشكل فاخرة',
          category: 'specialty_beans',
          url: posHeroBannerImg,
        },
      ]
    : isProduce
    ? [
        {
          label: 'خضروات طازجة يومية',
          category: 'specialty_beans',
          url: supermarketShowcaseImg,
        },
        {
          label: 'فواكه موسمية ومستوردة',
          category: 'espresso_drinks',
          url: supermarketShowcaseImg,
        },
        {
          label: 'مانجو وفواكه استوائية',
          category: 'espresso_drinks',
          url: supermarketShowcaseImg,
        },
        {
          label: 'ورقيات وخضرة طازجة',
          category: 'pastries',
          url: supermarketShowcaseImg,
        },
        {
          label: 'بطاطس وبصل وتوم',
          category: 'specialty_beans',
          url: supermarketShowcaseImg,
        },
        {
          label: 'تمور مجدول وفواكه مجففة',
          category: 'gear',
          url: posHeroBannerImg,
        },
      ]
    : isSalon
    ? [
        {
          label: 'حلاقة رجالي وتدريج',
          category: 'specialty_beans',
          url: fashionShowcaseImg,
        },
        {
          label: 'كوافير وتصفيف حريمي',
          category: 'specialty_beans',
          url: posHeroBannerImg,
        },
        {
          label: 'تنظيف بشرة هيدرافيشال',
          category: 'espresso_drinks',
          url: posHeroBannerImg,
        },
        {
          label: 'بروتين وفيلر وصبغة',
          category: 'cold_signature',
          url: fashionShowcaseImg,
        },
        {
          label: 'باقة عروسة وميك آب',
          category: 'pastries',
          url: fashionShowcaseImg,
        },
        {
          label: 'سيروم وشامبو عناية',
          category: 'gear',
          url: hardwareSuiteImg,
        },
      ]
    : PRESET_PRODUCT_IMAGES;

  const [name, setName] = useState('');
  const [category, setCategory] = useState<Product['category']>(defaultCategory);
  const [price, setPrice] = useState<number>(85);
  const [cost, setCost] = useState<number>(30);
  const [stock, setStock] = useState<number>(25);
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(8);
  const [unit, setUnit] = useState<string>(
    isPatisserie
      ? 'كجم (1000 جم)'
      : isProduce
      ? 'كجم'
      : isSalon
      ? 'جلسة / خدمة'
      : isPerfumery
      ? 'زجاجة 50 مل'
      : isFashion
      ? 'قطعة'
      : isSupermarket
      ? 'عبوة'
      : 'وجبة'
  );
  const [availableSizesText, setAvailableSizesText] = useState<string>('M, L, XL, XXL');
  const [availableColorsText, setAvailableColorsText] = useState<string>('أسود, أبيض, كحلي, بيج');
  const [imageUrl, setImageUrl] = useState<string>(activityPresets[0].url);
  const [previewImgError, setPreviewImgError] = useState<boolean>(false);
  const [sku, setSku] = useState<string>('');
  const [barcode, setBarcode] = useState<string>('');
  const [serialText, setSerialText] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [customCategoryLabel, setCustomCategoryLabel] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [isTaxExempt, setIsTaxExempt] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    if (editingProduct) {
      setName(editingProduct.nameEg || editingProduct.nameAr);
      setCategory(editingProduct.category);
      setCustomCategoryLabel(editingProduct.categoryNameAr || '');
      setDescription(editingProduct.description || '');
      setIsTaxExempt(editingProduct.isTaxExempt === true);
      setVariants(Array.isArray(editingProduct.variants) ? editingProduct.variants : []);
      setPrice(editingProduct.price);
      setCost(editingProduct.cost);
      setStock(editingProduct.stock);
      setLowStockThreshold(editingProduct.lowStockThreshold || 8);
      setUnit(editingProduct.unit);
      setAvailableSizesText(
        editingProduct.availableSizes && editingProduct.availableSizes.length > 0
          ? editingProduct.availableSizes.join(', ')
          : 'M, L, XL, XXL'
      );
      setAvailableColorsText(
        editingProduct.availableColors && editingProduct.availableColors.length > 0
          ? editingProduct.availableColors.join(', ')
          : 'أسود, أبيض, كحلي, بيج'
      );
      setImageUrl(sanitizeImageUrl(editingProduct.imageUrl) || activityPresets[0].url);
      setPreviewImgError(false);
      setSku(editingProduct.sku);
      setBarcode(editingProduct.barcode);
      setSerialText((editingProduct.serialNumbers || []).join(", "));
    } else {
      const initCat =
        defaultCategory ||
        (isProduce || isPatisserie ? 'specialty_beans' : 'espresso_drinks');
      setName('');
      setCategory(initCat);
      const matchedCatObj = customCategories.find((c) => c.id === initCat);
      setCustomCategoryLabel(matchedCatObj?.nameAr || '');
      setDescription('');
      setIsTaxExempt(false);
      setVariants([]);
      setPrice(
        isPatisserie
          ? 260
          : isProduce
          ? 25
          : isSalon
          ? 200
          : isFashion
          ? 650
          : initCat === 'specialty_beans'
          ? 240
          : initCat === 'pastries'
          ? 95
          : 85
      );
      setCost(
        isPatisserie
          ? 145
          : isProduce
          ? 16
          : isSalon
          ? 45
          : isFashion
          ? 380
          : initCat === 'specialty_beans'
          ? 145
          : initCat === 'pastries'
          ? 40
          : 28
      );
      setStock(isProduce ? 100 : isPatisserie ? 40 : 25);
      setLowStockThreshold(isProduce ? 15 : 8);
      setUnit(
        isPatisserie
          ? 'كجم (1000 جم)'
          : isProduce
          ? 'كجم'
          : isSalon
          ? 'جلسة / خدمة'
          : isPerfumery
          ? 'زجاجة 50 مل'
          : isFashion
          ? 'قطعة'
          : isSupermarket
          ? 'عبوة'
          : UNIT_OPTIONS_BY_CATEGORY[initCat]?.[0] || 'وجبة'
      );
      setAvailableSizesText('M, L, XL, XXL');
      setAvailableColorsText('أسود, أبيض, كحلي, بيج');
      const matchingPreset =
        activityPresets.find((p) => p.category === initCat) || activityPresets[0];
      setImageUrl(matchingPreset.url);
      const skuPrefix = isPatisserie
        ? 'SWT'
        : isProduce
        ? 'VEG'
        : isSalon
        ? 'SLN'
        : isPerfumery
        ? 'PRF'
        : isFashion
        ? 'FASH'
        : isSupermarket
        ? 'MKT'
        : 'SKU';
      setSerialText('');
      setSku(`${skuPrefix}-${Math.floor(1000 + Math.random() * 9000)}`);
      setBarcode(`622108${Math.floor(100000 + Math.random() * 900000)}`);
    }
  }, [isOpen, editingProduct, defaultCategory, isFashion, isSupermarket, isProduce, isSalon, isPerfumery, isPatisserie]);

  if (!isOpen) return null;

  const handleCategoryChange = (newCat: Product['category'], customLabel?: string) => {
    setCategory(newCat);
    if (customLabel !== undefined) {
      setCustomCategoryLabel(customLabel);
    } else {
      const matched = customCategories.find((c) => c.id === newCat);
      setCustomCategoryLabel(matched?.nameAr || '');
    }
    if (isPatisserie) {
      setUnit(
        newCat === 'espresso_drinks'
          ? 'تورتة مقاس 24'
          : newCat === 'pastries'
          ? 'قطعة طازجة'
          : newCat === 'gear'
          ? 'بولة / عبوة'
          : 'كجم (1000 جم)'
      );
    } else if (isProduce) {
      setUnit(newCat === 'pastries' ? 'ربطة / حزمة' : newCat === 'gear' ? 'شنطة / علبة' : 'كجم');
    } else if (isSalon) {
      setUnit(newCat === 'gear' ? 'عبوة' : 'جلسة / خدمة');
    } else {
      const defaultUnits = UNIT_OPTIONS_BY_CATEGORY[newCat];
      if (defaultUnits && defaultUnits.length > 0) {
        setUnit(defaultUnits[0]);
      }
    }
    // Update preset image automatically only if user hasn't uploaded a custom base64 image
    if (!editingProduct && !imageUrl.startsWith('data:image')) {
      const matchingPreset = activityPresets.find((p) => p.category === newCat) || activityPresets[0];
      if (matchingPreset) {
        setImageUrl(matchingPreset.url);
      }
    }
  };

  const processFile = (file: File) => {
    const allowedRaster = new Set([
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
      'image/gif',
    ]);
    if (!allowedRaster.has(file.type.toLowerCase())) {
      setFormError('صيغة الصورة غير مدعومة: يُسمح فقط بملفات PNG أو JPG أو WebP أو GIF.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const rawDataUrl = event.target?.result as string;
      if (!rawDataUrl) return;

      // Compress and resize image via Canvas so it always saves cleanly in localStorage (<25KB)
      const img = new window.Image();
      img.onload = () => {
        try {
          const MAX_DIM = 360;
          let width = img.width;
          let height = img.height;
          if (width > height && width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          } else if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.75);
            setImageUrl(compressedDataUrl);
            return;
          }
        } catch (_err) {
          // fallback
        }
        setImageUrl(rawDataUrl);
      };
      img.onerror = () => {
        setImageUrl(rawDataUrl);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handleRegenerateCodes = () => {
    setSku(`ROYAL-${Math.floor(1000 + Math.random() * 9000)}`);
    setBarcode(`622108${Math.floor(100000 + Math.random() * 900000)}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const parsedSizes = isFashion
      ? availableSizesText
          .split(/[،,]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : editingProduct?.availableSizes;

    const parsedColors = isFashion
      ? availableColorsText
          .split(/[،,]/)
          .map((c) => c.trim())
          .filter(Boolean)
      : editingProduct?.availableColors;

    const cleanedVariants: ProductVariant[] = variants
      .filter((v) => v.label.trim().length > 0)
      .map((v, idx) => ({
        id: v.id || `var-${Date.now()}-${idx}`,
        label: v.label.trim(),
        price: Math.max(0, Number(v.price) || 0),
        cost: Math.max(0, Number(v.cost) || 0),
      }));

    const basePrice = Math.max(0, Number(price) || 0);
    const resolvedBasePrice =
      cleanedVariants.length > 0 && basePrice === 0
        ? Math.min(...cleanedVariants.map((v) => v.price))
        : basePrice;
    const resolvedCost = Math.max(0, Number(cost) || 0);

    if (resolvedBasePrice > 0 && resolvedCost > resolvedBasePrice) {
      setFormError(
        `لا يمكن حفظ الصنف: التكلفة (${resolvedCost.toFixed(2)}) أعلى من سعر البيع (${resolvedBasePrice.toFixed(2)}). راجع التسعير لتجنب البيع بالخسارة.`
      );
      return;
    }

    const losingVariant = cleanedVariants.find((v) => v.price > 0 && (v.cost ?? 0) > v.price);
    if (losingVariant) {
      setFormError(
        `الحجم "${losingVariant.label}" تكلفته (${(losingVariant.cost ?? 0).toFixed(2)}) أعلى من سعر بيعه (${losingVariant.price.toFixed(2)}).`
      );
      return;
    }
    const trimmedRawUrl = imageUrl.trim();
    if (trimmedRawUrl && !isSafeImageUrl(trimmedRawUrl)) {
      setFormError(
        'رابط الصورة غير مسموح: يُسمح فقط بروابط https/http أو المسارات المحلية / أو رفع صورة نقطية من الجهاز.'
      );
      return;
    }
    const safeSavedImageUrl =
      sanitizeImageUrl(trimmedRawUrl) || PRESET_PRODUCT_IMAGES[0].url;
    setFormError('');

    const payload: Product = {
      ...(editingProduct || {}),
      id: editingProduct ? editingProduct.id : `prod-${Date.now()}`,
      sku: sku.trim() || `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
      barcode: barcode.trim() || `622108${Math.floor(100000 + Math.random() * 900000)}`,
      serialNumbers: (() => {
        const seen = new Set<string>();
        return serialText
          .split(/[,\n]/)
          .map((x) => x.trim())
          .filter((x) => {
            if (!x) return false;
            const k = x.toLowerCase();
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
          });
      })(),
      nameAr: name.trim(),
      nameEg: name.trim(),
      nameEn: editingProduct?.nameEn || name.trim(),
      category,
      categoryNameAr: customCategoryLabel.trim() || undefined,
      description: description.trim() || undefined,
      price: resolvedBasePrice,
      cost: resolvedCost,
      stock: Math.max(0, Number(stock) || 0),
      unit: unit.trim() || (isFashion ? 'قطعة' : 'وجبة'),
      variants: cleanedVariants.length > 0 ? cleanedVariants : undefined,
      availableSizes: parsedSizes,
      availableColors: parsedColors,
      imageUrl: safeSavedImageUrl,
      lowStockThreshold: Math.max(0, Number(lowStockThreshold) || 0),
      isTaxExempt,
      needsPriceReview: false,
      reviewNote: undefined,
    };

    onSaveProduct(payload, Boolean(editingProduct));
    onClose();
  };

  const netProfitPerUnit = Number((price - cost).toFixed(2));
  const profitMarginPct = price > 0 ? Math.round(((price - cost) / price) * 100) : 0;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={
        editingProduct
          ? `تعديل بيانات وصورة الصنف: ${editingProduct.nameEg}`
          : 'إضافة صنف جديد للمنيو والمخزن'
      }
      subtitle="ارفع صورة المنتج من جهازك أو اختر صورة جاهزة، وحدد السعر والكمية والوحدات"
      icon={<Boxes className="h-5 w-5" />}
      maxWidthClass="max-w-3xl"
      footer={
        <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
            يظهر الصنف بصورته فوراً في شاشة الكاشير وجدول المخزون بمجرد الحفظ.
          </span>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-initial h-10 px-5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              form="product-form-element"
              className="flex-1 sm:flex-initial h-10 px-6 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center justify-center gap-1.5 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Check className="h-4 w-4 shrink-0" />
              <span>
                {editingProduct ? 'حفظ التعديلات والصورة' : 'إضافة الصنف للمنيو والمخزن'}
              </span>
            </button>
          </div>
        </div>
      }
    >
      <form
        id="product-form-element"
        onSubmit={handleSubmit}
        className="space-y-5 text-xs"
      >
        {formError && (
          <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/60 text-rose-800 dark:text-rose-200 font-bold text-xs">
            {formError}
          </div>
        )}
        {/* SECTION 1: PRODUCT IMAGE UPLOAD & LIVE POS CARD PREVIEW */}
        <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[var(--md-sys-color-on-surface)] font-extrabold text-xs sm:text-sm flex items-center gap-2">
              <ImageIcon className="h-4 w-4 shrink-0" />
              <span>1. صورة المنتج (رفع من الموبايل / الكمبيوتر أو اختيار سريع)</span>
            </label>
            {imageUrl.startsWith('data:image') && (
              <StatusIndicator tone="success" label="تم رفع صورة خاصة من جهازك" />
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            {/* Upload & URL Controls (8 cols) */}
            <div className="md:col-span-8 space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                aria-label="رفع صورة الصنف"
                onChange={handleFileChange}
                className="hidden"
              />

              {/* Drag & Drop or Click Upload Area */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`cursor-pointer rounded-2xl border-2 border-dashed p-3.5 transition-colors flex flex-col sm:flex-row items-center justify-between gap-3 ${
                  isDragging
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                    : 'border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] hover:border-[var(--md-sys-color-primary)]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                    <Upload className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-bold text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm">
                      اضغط هنا لرفع صورة المنتج من جهازك أو الموبايل
                    </div>
                    <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                      أو اسحب الصورة وأفلتها هنا مباشرة (يدعم JPG, PNG, WEBP)
                    </div>
                  </div>
                </div>

                <span className="h-9 inline-flex items-center px-4 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-bold text-xs whitespace-nowrap shrink-0">
                  اختيار صورة...
                </span>
              </div>

              {/* Direct Image URL Input */}
              <div className="space-y-1">
                <input
                  type="text"
                  dir="ltr"
                  aria-label="رابط صورة مباشر"
                  placeholder="أو الصق رابط صورة مباشر (https://...)"
                  value={imageUrl.startsWith('data:image') ? '' : imageUrl}
                  onChange={(e) => {
                    setImageUrl(e.target.value);
                    setPreviewImgError(false);
                    if (formError) setFormError('');
                  }}
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-xs font-semibold text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60 focus:outline-none focus:border-[var(--md-sys-color-primary)] text-start"
                />
                {imageUrl.trim() &&
                  (imageUrl.includes(':') || imageUrl.trim().startsWith('//')) &&
                  !isSafeImageUrl(imageUrl) && (
                    <p className="text-[11px] font-bold text-rose-700 dark:text-rose-400">
                      تنبيه أمان: هذا البروتوكول غير مسموح — استخدم فقط https:// أو http:// أو مساراً محلياً يبدأ بـ /
                    </p>
                  )}
              </div>

              {/* Ready-Made Gallery */}
              <div>
                <span className="block text-xs text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1.5">
                  أو اختر صورة جاهزة عالية الجودة بضغطة واحدة:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-1.5">
                    {activityPresets.map((preset, idx) => {
                      const isSelected = imageUrl === preset.url;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setImageUrl(preset.url);
                            setPreviewImgError(false);
                          }}
                          title={preset.label}
                          className={`group relative rounded-2xl overflow-hidden border transition-colors p-1 bg-[var(--md-sys-color-surface-container-lowest)] flex flex-col items-center cursor-pointer ${
                            isSelected
                              ? 'border-[var(--md-sys-color-primary)] ring-1 ring-[var(--md-sys-color-primary)]'
                              : 'border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-outline)]'
                          }`}
                        >
                          <img
                            src={preset.url}
                            alt={preset.label}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="h-11 w-full object-cover rounded-xl"
                          />
                          <span className="text-[10px] text-[var(--md-sys-color-on-surface)] font-semibold leading-snug w-full text-center mt-1 px-0.5">
                            {preset.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Live POS Card Preview (4 cols) */}
              <div className="md:col-span-4 flex flex-col items-center">
                <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                  معاينة ظهور الصنف في الكاشير:
                </span>
                <div className="w-full max-w-[200px] rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] overflow-hidden shadow-sm">
                  <div className="relative h-28 w-full bg-[var(--md-sys-color-surface-container)] flex items-center justify-center">
                    {!previewImgError && (sanitizeImageUrl(imageUrl) || activityPresets[0].url) ? (
                      <img
                        src={sanitizeImageUrl(imageUrl) || activityPresets[0].url}
                        alt={name || 'معاينة الصنف'}
                        referrerPolicy="no-referrer"
                        onError={() => setPreviewImgError(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Package className="h-8 w-8 text-[var(--md-sys-color-on-surface-variant)]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/50 via-transparent to-transparent pointer-events-none" />
                  </div>
                  <div className="p-3">
                    <div className="font-bold text-[var(--md-sys-color-on-surface)] text-xs truncate">
                      {name.trim() || 'اسم الصنف الجديد'}
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 truncate">
                      {unit || 'الوحدة / الوزن'}
                    </div>
                    <div className="mt-2 pt-2 border-t border-[var(--md-sys-color-outline-variant)] flex items-center justify-between">
                      <span className="font-bold text-xs font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                        {formatCurrency(price || 0, currency, dialect)}
                      </span>
                      <span className="h-6 w-6 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center">
                        <Plus className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 2: CATEGORY, NAME & UNIT/WEIGHT */}
          <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-4">
            <label className="text-[var(--md-sys-color-on-surface)] font-bold text-xs sm:text-sm flex items-center gap-2">
              <Store className="h-4 w-4 shrink-0" />
              <span>2. قسم الصنف، الاسم، والوحدة أو الوزن</span>
            </label>

            {/* Category Cards */}
            <div>
              <span className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1.5 text-xs">
                اختر القسم الرئيسي للصنف:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {(isPatisserie
                  ? [
                      { id: 'specialty_beans', label: 'حلويات شرقية بالوزن', sub: 'كنافة وبقلاوة وبسبوسة وبلح شام' },
                      { id: 'espresso_drinks', label: 'تورت وجاتوهات وغربي', sub: 'تورت مناسبات وجاتوه وتشيز كيك' },
                      { id: 'pastries', label: 'كرواسون ومخبوزات وساليزون', sub: 'باتيه ودانيش وميني بيتزا وفينو' },
                      { id: 'cold_signature', label: 'كحك وبسكويت وعلب مواسم', sub: 'كحك العيد وبيتي فور وغريبة' },
                      { id: 'gear', label: 'جيلاتو وإضافات وحفلات', sub: 'آيس كريم وشمع واستاندات' },
                    ]
                  : isProduce
                  ? [
                      { id: 'specialty_beans', label: 'خضروات طازجة', sub: 'طماطم وبطاطس وخيار' },
                      { id: 'espresso_drinks', label: 'فواكه موسمية', sub: 'تفاح وموز ومانجو وبرتقال' },
                      { id: 'cold_signature', label: 'ورقيات وأعشاب', sub: 'جرجير وبقدونس وخس ونعناع' },
                      { id: 'pastries', label: 'تمور وفواكه مجففة', sub: 'تمر مجدول وقراصيا وتين' },
                      { id: 'gear', label: 'بوكسات وشنط جاهزة', sub: 'شنطة الأسبوع وقفص وسلة' },
                    ]
                  : isSalon
                  ? [
                      { id: 'espresso_drinks', label: 'قص وتصفيف واستشوار', sub: 'قص وويفي وصبغة وحلاقة' },
                      { id: 'specialty_beans', label: 'بروتين ومعالجة شعر', sub: 'فيلر وكافيار وبروتين برازيلي' },
                      { id: 'cold_signature', label: 'عناية بالبشرة وسبا', sub: 'هيدرافيشل وتنظيف بشرة' },
                      { id: 'pastries', label: 'باقات عروسة وعريس VIP', sub: 'باكدج الزفاف والخطوبة' },
                      { id: 'gear', label: 'منتجات عناية للبيع', sub: 'شامبو وسيروم ومستحضرات' },
                    ]
                  : isPerfumery
                  ? [
                      { id: 'specialty_beans', label: 'زيوت عطرية خام (بالجرام)', sub: 'زيوت فرنسية وسويسرية' },
                      { id: 'espresso_drinks', label: 'عطور مركبة جاهزة', sub: '30 مل، 50 مل، 100 مل' },
                      { id: 'cold_signature', label: 'عود ومسك وعطور شرقية', sub: 'دهن عود ومسك طهارة وبخور' },
                      { id: 'pastries', label: 'مجموعات وبوكسات هدايا', sub: 'طقم عروسة وبوكس VIP' },
                      { id: 'gear', label: 'زجاجات فارغة ومثبتات', sub: 'زجاجات كريستال وكحول طبي' },
                    ]
                  : isFashion
                  ? [
                      { id: 'specialty_beans', label: 'رجالي وكاجوال', sub: 'تيشيرت وقميص وجاكيت' },
                      { id: 'espresso_drinks', label: 'حريمي وعبايات', sub: 'دريس وبلوزة وعباية' },
                      { id: 'cold_signature', label: 'جينز وبناطيل', sub: 'جبردين وكارجو وترينج' },
                      { id: 'pastries', label: 'أحذية وشنط', sub: 'كوتشي وجزم وحقائب' },
                      { id: 'gear', label: 'إكسسوارات', sub: 'أحزمة وساعات وشرابات' },
                    ]
                  : isSupermarket
                  ? [
                      { id: 'specialty_beans', label: 'بقالة جافة', sub: 'أرز وزيت ومكرونة' },
                      { id: 'espresso_drinks', label: 'ألبان وثلاجة', sub: 'جبن وحليب ومجمدات' },
                      { id: 'cold_signature', label: 'مشروبات وعصائر', sub: 'مياه غازية وعصائر' },
                      { id: 'pastries', label: 'حلويات وسناكس', sub: 'شيبسي وبسكويت وشوكولاتة' },
                      { id: 'gear', label: 'منظفات ومنزلية', sub: 'مساحيق وورقيات وعناية' },
                    ]
                  : isBakery
                  ? [
                      { id: 'specialty_beans', label: 'مخبوزات طازجة وعيش وفينو', sub: 'فينو وتوست وعيش السن وباجيت' },
                      { id: 'pastries', label: 'كرواسون وباتيه ودانش فرنسي', sub: 'كرواسون زبدة وباتيه بالجبنة ودانش' },
                      { id: 'espresso_drinks', label: 'فطائر شرقي وبيتزا وساليزون', sub: 'فطير مشلتت وميني بيتزا وسمبوسك' },
                      { id: 'cold_signature', label: 'بقسماط وكعب غزال ونواشف', sub: 'بقسماط بالسمسم ومنين وباتون ساليه' },
                      { id: 'gear', label: 'بوكسات مخبوزات وإضافات إفطار', sub: 'بوكس فطار العيلة ومربى وجبن' },
                    ]
                  : isCafe
                  ? [
                      { id: 'espresso_drinks', label: 'قهوة وإسبريسو ساخن', sub: 'إسبريسو ولاتيه وقهوة تركي' },
                      { id: 'cold_signature', label: 'آيس كوفي وفرابيه وبارد', sub: 'سبانش لاتيه وفرابيه وموهيتو' },
                      { id: 'specialty_beans', label: 'محمصة البن وخلطات القهوة', sub: 'بن تركي محوج وإسبريسو بالوزن' },
                      { id: 'pastries', label: 'وافل وديسباسيتو وحلو الكافيه', sub: 'وافل نوتيلا ومولتن وتشيز كيك' },
                      { id: 'gear', label: 'إضافات باريستا وكبسولات ومياه', sub: 'حليب شوفان وكبسولات ومياه' },
                    ]
                  : [
                      { id: 'specialty_beans', label: 'وجبات ومشويات', sub: 'مشويات وأطباق رئيسية' },
                      { id: 'espresso_drinks', label: 'ساندوتشات وبيتزا', sub: 'برجر وشاورما وبيتزا' },
                      { id: 'cold_signature', label: 'مشروبات وعصائر', sub: 'ساخن وبارد وكانز' },
                      { id: 'pastries', label: 'حلويات وسناكس', sub: 'شرقي وغربي ومخبوزات' },
                      { id: 'gear', label: 'مقبلات وإضافات', sub: 'بطاطس وسلطات وصوصات' },
                    ]
                ).map((cat) => {
                  const isSelected = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategoryChange(cat.id as Product['category'])}
                      className={`p-2.5 rounded-2xl text-right transition-colors border flex flex-col justify-between cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)] font-semibold'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                      }`}
                    >
                      <span className="text-xs font-bold">{cat.label}</span>
                      <span
                        className={`text-[11px] mt-0.5 ${
                          isSelected ? 'opacity-85 font-medium' : 'text-[var(--md-sys-color-on-surface-variant)]'
                        }`}
                      >
                        {cat.sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              {customCategories.length > 0 && (
                <div className="mt-2.5 pt-2.5 border-t border-[var(--md-sys-color-outline-variant)] space-y-1.5">
                  <span className="block text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                    أقسام المنيو المستوردة والمخصصة:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {customCategories.map((cc) => {
                      const isSelected = category === cc.id;
                      return (
                        <button
                          key={cc.id}
                          type="button"
                          onClick={() => handleCategoryChange(cc.id, cc.nameAr)}
                          className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                              : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)]'
                          }`}
                        >
                          {cc.nameAr}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Name and Unit Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="product-form-name" className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
                  اسم الصنف (كما يظهر في الكاشير والفاتورة):
                </label>
                <input
                  id="product-form-name"
                  type="text"
                  required
                  placeholder={
                    isPatisserie
                      ? 'مثال: كنافة نابلسية بالجبنة، بقلاوة بالفستق العنتابي، تورتة فادج مقاس 24...'
                      : isProduce
                      ? 'مثال: طماطم بلدي فرز أول، تفاح سكري، مانجو عويس، ربطة جرجير...'
                      : isSalon
                      ? 'مثال: جلسة بروتين برازيلي، قص واستشوار ويفي، تنظيف بشرة هيدرافيشل...'
                      : isPerfumery
                      ? 'مثال: عطر سوفاج 100 مل، دهن عود كمبودي، مسك الرمان...'
                      : isFashion
                      ? 'مثال: تيشيرت بولو قطن بيما، بنطلون جينز سليم، هودي شتوي مبطن...'
                      : isSupermarket
                      ? 'مثال: أرز الضحى 5 كجم، زيت عافية ذرة، جبنة رومي بطارخ...'
                      : isBakery
                      ? 'مثال: كرواسون زبدة فرنسي، باتيه بالجبنة الرومي، فطير مشلتت فلاحي، بقسماط بالسمسم...'
                      : isCafe
                      ? 'مثال: بن تركي محوج بالحبهان (250 جم)، آيس سبانش لاتيه، وافل نوتيلا...'
                      : 'مثال: ميكس جريل مشويات، دبل سماش برجر، بيتزا تشيكن رانش...'
                  }
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5 text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm font-semibold focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
              </div>

              <div>
                <label htmlFor="product-form-unit" className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
                  الوحدة أو الوزن (كتابة حرة أو اختيار):
                </label>
                <input
                  id="product-form-unit"
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="قطعة / وجبة / عبوة / كجم..."
                  className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2.5 text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm font-semibold focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
              </div>
            </div>

            {/* Clothing Sizes & Colors (Shown specifically in Fashion Mode) */}
            {isFashion && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label htmlFor="product-form-sizes" className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1 text-xs">
                    المقاسات المتاحة للموديل (افصل بفاصلة):
                  </label>
                  <input
                    id="product-form-sizes"
                    type="text"
                    value={availableSizesText}
                    onChange={(e) => setAvailableSizesText(e.target.value)}
                    placeholder="S, M, L, XL, XXL أو 40, 41, 42, 43"
                    className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] text-xs font-semibold focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>
                <div>
                  <label htmlFor="product-form-colors" className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1 text-xs">
                    الألوان المتاحة للموديل (افصل بفاصلة):
                  </label>
                  <input
                    id="product-form-colors"
                    type="text"
                    value={availableColorsText}
                    onChange={(e) => setAvailableColorsText(e.target.value)}
                    placeholder="أسود, أبيض, كحلي, بيج, زيتي"
                    className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] text-xs font-semibold focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>
              </div>
            )}

            {/* Quick Unit / Weight Suggestion Buttons */}
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-semibold">
                اختيار سريع للوحدة / الوزن:
              </span>
              {(isPatisserie
                ? [
                    'كجم (1000 جم)',
                    'نصف كيلو (500 جم)',
                    'ربع كيلو (250 جم)',
                    'علبة مشكل فاخرة',
                    'تورتة مقاس 24',
                    'دستة جاتوه (12 ق)',
                    'قطعة طازجة',
                    'صينية فورمة',
                  ]
                : isProduce
                ? ['كجم', 'نصف كيلو', 'ربطة / حزمة', 'قفص / كرتونة', 'طبق مغلف', 'شنطة توفير']
                : isSalon
                ? ['جلسة / خدمة', 'باقة VIP', 'عبوة / زجاجة', 'شعر متوسط', 'شعر طويل']
                : isPerfumery
                ? ['زجاجة 50 مل', 'زجاجة 100 مل', 'زجاجة 30 مل', 'تولة (12 جم)', '10 جرام زيت خام', 'بوكس هدية']
                : UNIT_OPTIONS_BY_CATEGORY[category] || []
              ).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors border whitespace-nowrap cursor-pointer ${
                    unit === u
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {/* SECTION 3: FREE PRICE, COST, STOCK & LOW-STOCK THRESHOLD */}
          <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-[var(--md-sys-color-on-surface)] font-bold text-xs sm:text-sm flex items-center gap-2">
                <TrendingUp className="h-4 w-4 shrink-0" />
                <span>3. السعر والتكلفة والرصيد (تعديل حر بالـ 1 أو اكتب أي رقم مباشرة)</span>
              </label>

              {/* Live Profit Margin Indicator */}
              <div className="flex items-center gap-2 bg-[var(--md-sys-color-surface-container-lowest)] px-3 py-1 rounded-full border border-[var(--md-sys-color-outline-variant)] whitespace-nowrap">
                <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">صافي ربح القطعة:</span>
                <span
                  className={`font-mono tabular-nums font-bold text-xs ${
                    netProfitPerUnit < 0 ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {netProfitPerUnit >= 0 ? '+' : ''}
                  {formatCurrency(netProfitPerUnit, currency, dialect)} ({profitMarginPct}%)
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* 1. Selling Price */}
              <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] space-y-1.5">
                <label htmlFor="product-form-price" className="block text-[var(--md-sys-color-on-surface)] font-semibold text-xs">
                  سعر البيع للعميل:
                </label>
                <div className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-low)] rounded-2xl border border-[var(--md-sys-color-outline-variant)] p-1">
                  <button
                    type="button"
                    aria-label="نقص 1 من السعر"
                    onClick={() => setPrice((p) => Math.max(0, Number((p - 1).toFixed(2))))}
                    className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold flex items-center justify-center shrink-0 cursor-pointer"
                    title="نقص 1"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    id="product-form-price"
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={price}
                    onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
                    className="w-full text-center bg-transparent text-[var(--md-sys-color-on-surface)] font-mono tabular-nums font-bold text-sm focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="زود 1 للسعر"
                    onClick={() => setPrice((p) => Number((p + 1).toFixed(2)))}
                    className="h-8 w-8 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] border border-[var(--md-sys-color-primary)] font-bold flex items-center justify-center shrink-0 cursor-pointer"
                    title="زود 1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* 2. Cost Price */}
              <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] space-y-1.5">
                <label htmlFor="product-form-cost" className="block text-[var(--md-sys-color-on-surface)] font-semibold text-xs">
                  التكلفة الفعلية علينا:
                </label>
                <div className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-low)] rounded-2xl border border-[var(--md-sys-color-outline-variant)] p-1">
                  <button
                    type="button"
                    aria-label="نقص 1 من التكلفة"
                    onClick={() => setCost((c) => Math.max(0, Number((c - 1).toFixed(2))))}
                    className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold flex items-center justify-center shrink-0 cursor-pointer"
                    title="نقص 1"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    id="product-form-cost"
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={cost}
                    onChange={(e) => setCost(parseFloat(e.target.value) || 0)}
                    className="w-full text-center bg-transparent text-[var(--md-sys-color-on-surface)] font-mono tabular-nums font-bold text-sm focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="زود 1 للتكلفة"
                    onClick={() => setCost((c) => Number((c + 1).toFixed(2)))}
                    className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold flex items-center justify-center shrink-0 cursor-pointer"
                    title="زود 1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* 3. Available Stock (Free +1 / -1 or Direct Input) */}
              <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-emerald-300 dark:border-emerald-800/60 space-y-1.5">
                <label htmlFor="product-form-stock" className="block text-emerald-800 dark:text-emerald-300 font-semibold text-xs">
                  الرصيد المتاح بالمخزن (بالـ 1):
                </label>
                <div className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-low)] rounded-2xl border border-[var(--md-sys-color-outline-variant)] p-1">
                  <button
                    type="button"
                    aria-label="نقص قطعة من الرصيد"
                    onClick={() => setStock((s) => Math.max(0, Number((s - 1).toFixed(2))))}
                    className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-400 text-[var(--md-sys-color-on-surface-variant)] font-bold flex items-center justify-center shrink-0 cursor-pointer"
                    title="نقص قطعة واحدة (-1)"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    id="product-form-stock"
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={stock}
                    onChange={(e) => setStock(parseFloat(e.target.value) || 0)}
                    className="w-full text-center bg-transparent text-emerald-800 dark:text-emerald-300 font-mono tabular-nums font-bold text-sm focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="زود قطعة للرصيد"
                    onClick={() => setStock((s) => Number((s + 1).toFixed(2)))}
                    className="h-8 w-8 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold flex items-center justify-center shrink-0 cursor-pointer"
                    title="زود قطعة واحدة (+1)"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* 4. Low Stock Alert Threshold */}
              <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] space-y-1.5">
                <label htmlFor="product-form-threshold" className="block text-[var(--md-sys-color-on-surface)] font-semibold text-xs">
                  تنبيه النواقص عند رصيد:
                </label>
                <div className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-low)] rounded-2xl border border-[var(--md-sys-color-outline-variant)] p-1">
                  <button
                    type="button"
                    aria-label="نقص حد التنبيه"
                    onClick={() => setLowStockThreshold((t) => Math.max(0, t - 1))}
                    className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    id="product-form-threshold"
                    type="number"
                    min="0"
                    step="1"
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(parseInt(e.target.value) || 0)}
                    className="w-full text-center bg-transparent text-[var(--md-sys-color-on-surface)] font-mono tabular-nums font-bold text-sm focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="زود حد التنبيه"
                    onClick={() => setLowStockThreshold((t) => t + 1)}
                    className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <label className="flex items-center gap-2.5 pt-1 text-xs font-bold text-[var(--md-sys-color-on-surface)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isTaxExempt}
                onChange={(e) => setIsTaxExempt(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--md-sys-color-primary)]"
              />
              <span>
                صنف معفى من ضريبة القيمة المضافة (0% VAT) — يُحتسب ضمن المبيعات المعفاة في الفواتير والتقارير الضريبية
              </span>
            </label>

            {/* Optional Multi-Size / Variant Pricing Section */}
            <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] block">
                    الأحجام / الأوزان المتعددة للصنف (اختياري):
                  </span>
                  <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                    مثل: صغير / وسط / كبير، أو ربع كيلو / نصف كيلو / كيلو بسعر مختلف لكل حجم
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setVariants((prev) => [
                      ...prev,
                      {
                        id: `var-${Date.now()}-${prev.length}`,
                        label: prev.length === 0 ? 'وسط' : prev.length === 1 ? 'كبير' : 'عائلي',
                        price: price || 0,
                        cost: cost || 0,
                      },
                    ])
                  }
                  className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] border border-[var(--md-sys-color-primary)] text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 transition-opacity"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>إضافة حجم / سعر</span>
                </button>
              </div>

              {variants.length > 0 && (
                <div className="space-y-1.5">
                  {variants.map((v, vIdx) => (
                    <div
                      key={v.id || vIdx}
                      className="grid grid-cols-12 gap-2 items-center bg-[var(--md-sys-color-surface-container-lowest)] p-2 rounded-2xl border border-[var(--md-sys-color-outline-variant)]"
                    >
                      <div className="col-span-5">
                        <input
                          type="text"
                          value={v.label}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((row, idx) =>
                                idx === vIdx ? { ...row, label: e.target.value } : row
                              )
                            )
                          }
                          placeholder="اسم الحجم (مثال: وسط / ربع كيلو)"
                          className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 py-1.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </div>
                      <div className="col-span-3">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={v.price}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((row, idx) =>
                                idx === vIdx
                                  ? { ...row, price: parseFloat(e.target.value) || 0 }
                                  : row
                              )
                            )
                          }
                          placeholder="السعر"
                          className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2 py-1.5 text-center font-mono font-bold tabular-nums text-xs text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </div>
                      <div className="col-span-3">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={v.cost ?? 0}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((row, idx) =>
                                idx === vIdx
                                  ? { ...row, cost: parseFloat(e.target.value) || 0 }
                                  : row
                              )
                            )
                          }
                          placeholder="التكلفة"
                          className="w-full rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2 py-1.5 text-center font-mono tabular-nums text-xs text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <button
                          type="button"
                          aria-label="حذف الحجم"
                          onClick={() =>
                            setVariants((prev) => prev.filter((_, idx) => idx !== vIdx))
                          }
                          className="p-1.5 rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label htmlFor="product-form-desc" className="block text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                  وصف مختصر / مكونات الصنف (اختياري):
                </label>
                <input
                  id="product-form-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="مثال: يشمل أرز بسمتي + سلطات + عيش..."
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
              </div>
            </div>
          </div>

          {/* SECTION 4: BARCODE & SKU */}
          <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="product-form-barcode" className="block text-[var(--md-sys-color-on-surface-variant)] text-xs font-bold mb-1">
                  رقم الباركود (Barcode):
                </label>
                <input
                  id="product-form-barcode"
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums text-xs focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
              </div>
              <div>
                <label htmlFor="product-form-sku" className="block text-[var(--md-sys-color-on-surface-variant)] text-xs font-bold mb-1">
                  كود الصنف بالمخزن (SKU):
                </label>
                <input
                  id="product-form-sku"
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums text-xs focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="product-form-serials" className="block text-[var(--md-sys-color-on-surface-variant)] text-xs font-bold mb-1">
                أرقام السيريال لكل قطعة (للكهرباء والأجهزة — كل سيريال في سطر أو بفاصلة):
              </label>
              <textarea
                id="product-form-serials"
                value={serialText}
                onChange={(e) => setSerialText(e.target.value)}
                rows={3}
                placeholder="SN2026-001, SN2026-002"
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums text-xs focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <button
              type="button"
              onClick={handleRegenerateCodes}
              className="self-end sm:self-center h-10 flex items-center gap-1.5 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface)] shrink-0" />
              <span>توليد باركود تلقائي</span>
            </button>
          </div>
      </form>
    </ModalShell>
  );
};
