import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Loader2,
  Paperclip,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ALL_12_SECTORS_CATALOG } from '../data/sectorsCatalog';
import {
  BusinessActivityMode,
  Currency,
  Dialect,
  DynamicMenuCategory,
  Product,
  ProductVariant,
} from '../types';
import {
  buildHesbaMenuPackage,
  downloadHesbaMenuPackage,
  HesbaMenuCatalogPackage,
  isStandaloneOfflineFileShell,
  optimizeMenuFileForVision,
  parseHesbaMenuPackage,
  parseMenuImagesDirect,
  slugifyCategoryId,
} from '../utils/menuCatalogPackage';
import { formatCurrency } from '../utils/formatters';
import { MetricCell, StatusIndicator } from './ui/SaasPrimitives';

interface UploadedMenuPage {
  id: string;
  slot: 'front' | 'back' | 'extra';
  label: string;
  fileName: string;
  mimeType: string;
  dataUrl: string;
  base64Data: string;
  sizeKb: number;
}

interface MenuPhotoImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessType: BusinessActivityMode;
  defaultStoreName?: string;
  currency: Currency;
  dialect: Dialect;
  existingProductsCount: number;
  onConfirmImport: (pkg: HesbaMenuCatalogPackage, mode: 'replace' | 'merge') => void;
  onConfirmAndOpenPos?: (pkg: HesbaMenuCatalogPackage, mode: 'replace' | 'merge') => void;
}

export const MenuPhotoImportModal: React.FC<MenuPhotoImportModalProps> = ({
  isOpen,
  onClose,
  businessType: initialBusinessType,
  defaultStoreName = '',
  currency,
  dialect,
  existingProductsCount,
  onConfirmImport,
  onConfirmAndOpenPos,
}) => {
  const [step, setStep] = useState<'upload' | 'review'>('upload');
  const [storeName, setStoreName] = useState<string>(defaultStoreName);
  const [targetBusinessType, setTargetBusinessType] = useState<string>(initialBusinessType);
  const [defaultCostPct, setDefaultCostPct] = useState<number>(45);

  const [frontPage, setFrontPage] = useState<UploadedMenuPage | null>(null);
  const [backPage, setBackPage] = useState<UploadedMenuPage | null>(null);
  const [extraPages, setExtraPages] = useState<UploadedMenuPage[]>([]);

  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const [categories, setCategories] = useState<DynamicMenuCategory[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [newCategoryName, setNewCategoryName] = useState<string>('');
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [exportedMenuFile, setExportedMenuFile] = useState<string>('');
  const isLocalOfflineShell = isStandaloneOfflineFileShell();

  const frontInputRef = useRef<HTMLInputElement | null>(null);
  const backInputRef = useRef<HTMLInputElement | null>(null);
  const extraInputRef = useRef<HTMLInputElement | null>(null);
  const hesbaPackageInputRef = useRef<HTMLInputElement | null>(null);

  const allPages = useMemo(() => {
    const list: UploadedMenuPage[] = [];
    if (frontPage) list.push(frontPage);
    if (backPage) list.push(backPage);
    list.push(...extraPages);
    return list;
  }, [frontPage, backPage, extraPages]);

  const stats = useMemo(() => {
    let variantsCount = 0;
    let needsReviewCount = 0;
    for (const p of products) {
      variantsCount += p.variants?.length || 0;
      if (p.needsPriceReview) needsReviewCount += 1;
    }
    return {
      categories: categories.length,
      products: products.length,
      variants: variantsCount,
      needsReview: needsReviewCount,
    };
  }, [categories, products]);

  const filteredProducts = useMemo(() => {
    if (selectedCategoryId === 'all') return products;
    return products.filter((p) => p.category === selectedCategoryId);
  }, [products, selectedCategoryId]);

  if (!isOpen) return null;

  const handleSlotUpload = async (slot: 'front' | 'back', file: File | undefined) => {
    if (!file) return;
    setErrorMsg('');
    try {
      const optimized = await optimizeMenuFileForVision(file);
      const page: UploadedMenuPage = {
        id: `page-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        slot,
        label: slot === 'front' ? 'صورة وش المنيو (Front)' : 'صورة ظهر المنيو (Back)',
        ...optimized,
      };
      if (slot === 'front') setFrontPage(page);
      else setBackPage(page);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر قراءة الصورة المحددة.');
    }
  };

  const handleExtraUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg('');
    const currentCount = (frontPage ? 1 : 0) + (backPage ? 1 : 0) + extraPages.length;
    const remaining = Math.max(0, 6 - currentCount);
    if (remaining === 0) {
      setErrorMsg('الحد الأقصى للتحليل في المرة الواحدة هو ٦ صفحات.');
      return;
    }
    const chosen = Array.from(files).slice(0, remaining);
    try {
      const loaded = await Promise.all(
        chosen.map(async (f, idx) => {
          const optimized = await optimizeMenuFileForVision(f);
          return {
            id: `page-extra-${Date.now()}-${idx}`,
            slot: 'extra' as const,
            label: `صفحة إضافية (${extraPages.length + idx + 1})`,
            ...optimized,
          };
        })
      );
      setExtraPages((prev) => [...prev, ...loaded]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تحميل الصفحات الإضافية.');
    }
  };

  const handleAnalyzePhotos = async () => {
    if (allPages.length === 0) {
      setErrorMsg('ارفع صورة وش المنيو أو الظهر أولاً.');
      return;
    }
    setErrorMsg('');
    setIsAnalyzing(true);
    try {
      const res = await parseMenuImagesDirect({
        pages: allPages.map((p) => ({
          label: p.label,
          mimeType: p.mimeType,
          base64Data: p.base64Data,
        })),
        businessType: targetBusinessType,
        storeName: storeName.trim() || undefined,
        defaultCostPct,
      });

      if (!res.products || res.products.length === 0) {
        setErrorMsg('لم يتم العثور على أصناف واضحة في الصور — تأكد من وضوح الصورة وجودة الإضاءة.');
        return;
      }

      setCategories(res.categories);
      setProducts(res.products);
      if (res.storeName && !storeName.trim()) {
        setStoreName(res.storeName);
      }
      setSelectedCategoryId('all');
      setStep('review');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر تحليل صور المنيو حالياً.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleImportHesbaFileFallback = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    const reader = new FileReader();
    reader.onload = () => {
      const txt = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseHesbaMenuPackage(txt);
      if (parsed.ok === false) {
        setErrorMsg(parsed.error);
        return;
      }
      setCategories(parsed.pkg.categories);
      setProducts(parsed.pkg.products);
      if (parsed.pkg.storeName) setStoreName(parsed.pkg.storeName);
      if (parsed.pkg.businessType) setTargetBusinessType(parsed.pkg.businessType);
      setSelectedCategoryId('all');
      setStep('review');
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleAddCategory = () => {
    const clean = newCategoryName.trim();
    if (!clean) return;
    const id = slugifyCategoryId(clean, categories.length);
    setCategories((prev) => [
      ...prev,
      { id, nameAr: clean, sortOrder: prev.length, sourcePage: 'manual' },
    ]);
    setNewCategoryName('');
    setSelectedCategoryId(id);
  };

  const handleAddManualItem = () => {
    const activeCat =
      categories.find((c) => c.id === selectedCategoryId) ||
      categories[0] || {
        id: slugifyCategoryId('أصناف عامة', 0),
        nameAr: 'أصناف عامة',
        sortOrder: 0,
        sourcePage: 'manual' as const,
      };
    if (categories.length === 0) {
      setCategories([activeCat]);
    }
    const idx = products.length + 1;
    const newItem: Product = {
      id: `prod-menu-${Date.now()}-${idx}`,
      sku: `MNU-${String(idx).padStart(3, '0')}`,
      barcode: `6229${String(100000 + idx)}`,
      nameAr: 'صنف جديد',
      nameEg: 'صنف جديد',
      nameEn: 'New Item',
      category: activeCat.id,
      categoryNameAr: activeCat.nameAr,
      price: 0,
      cost: 0,
      stock: 100,
      unit: 'طلب',
      imageUrl: '',
      lowStockThreshold: 5,
      needsPriceReview: true,
    };
    setProducts((prev) => [newItem, ...prev]);
  };

  const updateProduct = (prodId: string, patch: Partial<Product>) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === prodId ? { ...p, ...patch } : p))
    );
  };

  const handleCategoryChange = (prodId: string, catId: string) => {
    const cat = categories.find((c) => c.id === catId);
    updateProduct(prodId, {
      category: catId,
      categoryNameAr: cat?.nameAr || catId,
      categoryNameEn: cat?.nameEn,
    });
  };

  const handleAddVariant = (prodId: string) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== prodId) return p;
        const existing = p.variants || [];
        const basePrice = existing[existing.length - 1]?.price || p.price || 50;
        const nextVar: ProductVariant = {
          id: `var_${Date.now()}_${existing.length + 1}`,
          label: existing.length === 0 ? 'وسط' : `حجم ${existing.length + 1}`,
          price: basePrice,
          cost: Number((basePrice * (defaultCostPct / 100)).toFixed(2)),
          sku: `${p.sku}-V${existing.length + 1}`,
        };
        const updated = [...existing, nextVar];
        return {
          ...p,
          variants: updated,
          availableSizes: updated.map((v) => v.label),
          price: p.price > 0 ? p.price : nextVar.price,
        };
      })
    );
    setExpandedItemId(prodId);
  };

  const handleUpdateVariant = (
    prodId: string,
    variantId: string,
    patch: Partial<ProductVariant>
  ) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== prodId) return p;
        const nextVars = (p.variants || []).map((v) =>
          v.id === variantId ? { ...v, ...patch } : v
        );
        const minPrice = nextVars.length
          ? Math.min(...nextVars.map((v) => v.price || 0))
          : p.price;
        return {
          ...p,
          variants: nextVars,
          availableSizes: nextVars.map((v) => v.label),
          price: p.price === 0 ? minPrice : p.price,
        };
      })
    );
  };

  const handleRemoveVariant = (prodId: string, variantId: string) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== prodId) return p;
        const nextVars = (p.variants || []).filter((v) => v.id !== variantId);
        return {
          ...p,
          variants: nextVars.length > 0 ? nextVars : undefined,
          availableSizes: nextVars.length > 0 ? nextVars.map((v) => v.label) : undefined,
        };
      })
    );
  };

  const buildFinalPackage = (): HesbaMenuCatalogPackage => {
    const cleanProducts = products.map((p) => ({
      ...p,
      needsPriceReview: false,
      reviewNote: undefined,
    }));
    return buildHesbaMenuPackage({
      storeName: storeName.trim() || undefined,
      businessType: targetBusinessType,
      categories,
      products: cleanProducts,
      replaceDefaultCatalog: importMode === 'replace',
    });
  };

  const handleCommit = (openPosImmediately: boolean) => {
    if (products.length === 0) return;
    const pkg = buildFinalPackage();
    if (openPosImmediately && onConfirmAndOpenPos) {
      onConfirmAndOpenPos(pkg, importMode);
    } else {
      onConfirmImport(pkg, importMode);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-sm p-2.5 sm:p-5"
      onClick={onClose}
      dir="rtl"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="إدخال المنيو من صور وش وظهر إلى الكاشير"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-2xl border border-[#E5E7EB] bg-[#F6F7F9] shadow-2xl overflow-hidden text-xs"
      >
        {/* Obsidian Carbon Header */}
        <div className="bg-[#0F172A] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-[#162032] border border-white/10 text-emerald-400 flex items-center justify-center shrink-0">
              <Camera className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-white truncate">
                تحويل صور المنيو (وش وظهر) إلى منيو كاشير جاهز
              </h3>
              <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                ارفع صور منيو العميل — يستخرج النظام الأقسام والأصناف والأحجام والأسعار وينزلها في شاشة الكاشير فوراً
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => hesbaPackageInputRef.current?.click()}
              className="h-9 px-3 rounded-xl bg-[#162032] hover:bg-[#1E293B] border border-white/10 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              title="فتح باقة منيو جاهزة بصيغة .hesbamenu إذا كانت لديك مسبقاً"
            >
              <Upload className="h-3.5 w-3.5 text-emerald-400" />
              <span>ملف (.hesbamenu) جاهز</span>
            </button>
            <input
              ref={hesbaPackageInputRef}
              type="file"
              accept=".hesbamenu,.json"
              onChange={handleImportHesbaFileFallback}
              className="hidden"
            />
            <button
              type="button"
              aria-label="إغلاق"
              onClick={onClose}
              className="h-9 w-9 rounded-xl bg-[#162032] hover:bg-[#1E293B] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Step Indicator Strip */}
        <div className="bg-white border-b border-[#E5E7EB] px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="md3-segmented">
            <button
              type="button"
              onClick={() => setStep('upload')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                step === 'upload'
                  ? 'bg-[#0F172A] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <span className="font-mono tabular-nums">1.</span>
              <span>رفع صور المنيو (وش وظهر)</span>
            </button>
            <button
              type="button"
              disabled={products.length === 0}
              onClick={() => products.length > 0 && setStep('review')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                step === 'review'
                  ? 'bg-[#0F172A] text-white shadow-xs cursor-pointer'
                  : products.length > 0
                  ? 'text-[#475569] hover:text-[#0F172A] cursor-pointer'
                  : 'text-slate-400 cursor-not-allowed'
              }`}
            >
              <span className="font-mono tabular-nums">2.</span>
              <span>مراجعة الأقسام والأسعار والتنزيل في الكاشير</span>
            </button>
          </div>

          {allPages.length > 0 && (
            <StatusIndicator
              tone="info"
              label={`الصور المرفوعة: ${allPages.length} / 6`}
            />
          )}
        </div>

        {/* Error Banner */}
        {errorMsg && (
          <div className="mx-5 mt-3 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <span className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {(errorMsg.includes('.hesbamenu') || errorMsg.includes('file://')) && (
                <button
                  type="button"
                  onClick={() => hesbaPackageInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-[#0F172A] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Upload className="h-3 w-3 text-emerald-400" />
                  <span>رفع ملف (.hesbamenu)</span>
                </button>
              )}
              <button
                type="button"
                aria-label="إغلاق التنبيه"
                onClick={() => setErrorMsg('')}
                className="p-1 rounded-lg text-rose-700 hover:text-rose-950 hover:bg-rose-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {step === 'upload' ? (
            <>
              {isLocalOfflineShell && (
                <div className="md3-card border-amber-200 bg-amber-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-amber-950 leading-relaxed">
                    <span className="font-bold">وضع الملف المحلي المستقل (Offline HTML): </span>
                    إذا كان الجهاز غير متصل بخادم حِسبة السحابي، يمكنك تحليل صور المنيو من نسخة الويب المباشرة ثم تنزيله بصيغة <span className="font-mono font-bold">.hesbamenu</span> ورفعه هنا فوراً.
                  </div>
                  <button
                    type="button"
                    onClick={() => hesbaPackageInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5 text-emerald-400" />
                    <span>استيراد ملف (.hesbamenu)</span>
                  </button>
                </div>
              )}
              {/* Front & Back Drop Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Front Slot */}
                <div className="md3-card p-4 flex flex-col justify-between space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                        <ImageIcon className="h-4 w-4 text-emerald-600" />
                        <span>1. صورة وش المنيو (Front)</span>
                      </h4>
                      <p className="text-[11px] text-[#475569] mt-0.5">
                        ارفع الصورة الأولى أو الوجه الأول للمنيو المطبوع
                      </p>
                    </div>
                    {frontPage && (
                      <button
                        type="button"
                        onClick={() => setFrontPage(null)}
                        className="p-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 cursor-pointer transition-colors"
                        title="إزالة صورة الوجه"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {frontPage ? (
                    <div className="relative rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] overflow-hidden">
                      {frontPage.mimeType.startsWith('image/') ? (
                        <img
                          src={frontPage.dataUrl}
                          alt="وش المنيو"
                          referrerPolicy="no-referrer"
                          className="w-full h-56 object-contain bg-[#F8FAFC]"
                        />
                      ) : (
                        <div className="h-56 flex flex-col items-center justify-center text-[#475569] gap-2">
                          <Paperclip className="h-8 w-8 text-emerald-600" />
                          <span className="font-bold text-xs">{frontPage.fileName}</span>
                        </div>
                      )}
                      <div className="px-3 py-2 bg-white border-t border-[#E5E7EB] flex items-center justify-between text-[11px]">
                        <span className="truncate font-semibold text-[#0F172A]">
                          {frontPage.fileName}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono tabular-nums text-[#475569]">
                            {frontPage.sizeKb} KB
                          </span>
                          <button
                            type="button"
                            onClick={() => frontInputRef.current?.click()}
                            className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] hover:bg-[#E2E8F0] font-bold text-[#0F172A] cursor-pointer"
                          >
                            تغيير
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => frontInputRef.current?.click()}
                      className="h-56 rounded-xl border-2 border-dashed border-[#CBD5E1] hover:border-[#0F172A] bg-[#F8FAFC] hover:bg-white transition-colors flex flex-col items-center justify-center gap-2.5 cursor-pointer p-4 text-center"
                    >
                      <div className="h-12 w-12 rounded-2xl bg-[#0F172A] text-emerald-400 flex items-center justify-center">
                        <Camera className="h-6 w-6" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-[#0F172A]">
                          اضغط لاختيار صورة وش المنيو (أو تصوير بالكاميرا)
                        </div>
                        <div className="text-[11px] text-[#475569] mt-0.5">
                          يدعم JPG / PNG / WEBP / PDF
                        </div>
                      </div>
                    </button>
                  )}
                  <input
                    ref={frontInputRef}
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => {
                      void handleSlotUpload('front', e.target.files?.[0]);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </div>

                {/* Back Slot */}
                <div className="md3-card p-4 flex flex-col justify-between space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                        <Layers className="h-4 w-4 text-emerald-600" />
                        <span>2. صورة ظهر المنيو (Back)</span>
                      </h4>
                      <p className="text-[11px] text-[#475569] mt-0.5">
                        ارفع الوجه الخلفي للمنيو لدمج باقي الأقسام تلقائياً
                      </p>
                    </div>
                    {backPage && (
                      <button
                        type="button"
                        onClick={() => setBackPage(null)}
                        className="p-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 cursor-pointer transition-colors"
                        title="إزالة صورة الظهر"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {backPage ? (
                    <div className="relative rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] overflow-hidden">
                      {backPage.mimeType.startsWith('image/') ? (
                        <img
                          src={backPage.dataUrl}
                          alt="ظهر المنيو"
                          referrerPolicy="no-referrer"
                          className="w-full h-56 object-contain bg-[#F8FAFC]"
                        />
                      ) : (
                        <div className="h-56 flex flex-col items-center justify-center text-[#475569] gap-2">
                          <Paperclip className="h-8 w-8 text-emerald-600" />
                          <span className="font-bold text-xs">{backPage.fileName}</span>
                        </div>
                      )}
                      <div className="px-3 py-2 bg-white border-t border-[#E5E7EB] flex items-center justify-between text-[11px]">
                        <span className="truncate font-semibold text-[#0F172A]">
                          {backPage.fileName}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono tabular-nums text-[#475569]">
                            {backPage.sizeKb} KB
                          </span>
                          <button
                            type="button"
                            onClick={() => backInputRef.current?.click()}
                            className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] hover:bg-[#E2E8F0] font-bold text-[#0F172A] cursor-pointer"
                          >
                            تغيير
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => backInputRef.current?.click()}
                      className="h-56 rounded-xl border-2 border-dashed border-[#CBD5E1] hover:border-[#0F172A] bg-[#F8FAFC] hover:bg-white transition-colors flex flex-col items-center justify-center gap-2.5 cursor-pointer p-4 text-center"
                    >
                      <div className="h-12 w-12 rounded-2xl bg-[#F1F5F9] border border-[#E5E7EB] text-[#0F172A] flex items-center justify-center">
                        <Upload className="h-6 w-6" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-[#0F172A]">
                          اضغط لاختيار صورة ظهر المنيو (اختياري لو صفحة واحدة)
                        </div>
                        <div className="text-[11px] text-[#475569] mt-0.5">
                          يدمج الأقسام الممتدة من الوجه للظهر بدون تكرار
                        </div>
                      </div>
                    </button>
                  )}
                  <input
                    ref={backInputRef}
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => {
                      void handleSlotUpload('back', e.target.files?.[0]);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Extra Pages Strip */}
              <div className="md3-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#0F172A]">
                    هل المنيو أكثر من صفحتين؟
                  </div>
                  <div className="text-[11px] text-[#475569]">
                    يمكنك إرفاق حتى ٤ صفحات إضافية أخرى (إجمالي ٦ صفحات في الجلسة الواحدة)
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {extraPages.map((pg, idx) => (
                    <div
                      key={pg.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-[11px] font-semibold text-[#0F172A]"
                    >
                      <span>صفحة {idx + 3}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setExtraPages((prev) => prev.filter((x) => x.id !== pg.id))
                        }
                        className="text-rose-600 hover:text-rose-800 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => extraInputRef.current?.click()}
                    className="h-9 px-3.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E5E7EB] text-xs font-bold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>إضافة صفحات أخرى</span>
                  </button>
                  <input
                    ref={extraInputRef}
                    type="file"
                    multiple
                    accept="image/*,application/pdf"
                    onChange={(e) => {
                      void handleExtraUpload(e.target.files);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Extraction Meta Options */}
              <div className="md3-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-[#0F172A] mb-1.5">
                    اسم المطعم / المحل (اختياري)
                  </label>
                  <input
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="يُقرأ تلقائياً من المنيو أو اكتب الاسم..."
                    className="w-full h-10 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] px-3 text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#0F172A] mb-1.5">
                    القطاع النشاطي
                  </label>
                  <select
                    value={targetBusinessType}
                    onChange={(e) => setTargetBusinessType(e.target.value)}
                    className="w-full h-10 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] px-3 text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                  >
                    {ALL_12_SECTORS_CATALOG.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.labelAr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#0F172A] mb-1.5">
                    نسبة التكلفة الافتراضية (%) لحساب الربح
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={95}
                    value={defaultCostPct}
                    onChange={(e) => setDefaultCostPct(Number(e.target.value) || 45)}
                    className="w-full h-10 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] px-3 text-xs font-mono tabular-nums font-bold text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                  />
                </div>
              </div>
            </>
          ) : (
            /* STEP 2: REVIEW & EDIT EXTRACTED MENU BEFORE PUSHING TO POS */
            <div className="space-y-4">
              {/* Extraction KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <MetricCell
                  label="الأقسام المستخرجة"
                  value={`${stats.categories} قسم`}
                  icon={<Layers className="h-4 w-4" />}
                />
                <MetricCell
                  label="إجمالي الأصناف"
                  value={`${stats.products} صنف`}
                  tone="obsidian"
                  icon={<Sparkles className="h-4 w-4" />}
                />
                <MetricCell
                  label="الأحجام والأوزان"
                  value={`${stats.variants} خيار`}
                />
                <div className="md3-card p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold text-[#64748B]">تحتاج مراجعة سعر</div>
                    <div
                      className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                        stats.needsReview > 0 ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {stats.needsReview} صنف
                    </div>
                  </div>
                  {stats.needsReview > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setProducts((prev) =>
                          prev.map((p) => ({
                            ...p,
                            needsPriceReview: false,
                            reviewNote: undefined,
                          }))
                        )
                      }
                      className="px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold text-[10px] hover:bg-amber-100 cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      اعتماد الكل
                    </button>
                  )}
                </div>
              </div>

              {/* Categories & Add Category/Item Bar */}
              <div className="md3-card p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 flex-nowrap md:flex-wrap flex-1">
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryId('all')}
                      className={`h-8 px-3 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        selectedCategoryId === 'all'
                          ? 'bg-[#0F172A] text-white'
                          : 'bg-[#F8FAFC] border border-[#E5E7EB] text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      الكل ({products.length})
                    </button>
                    {categories.map((c) => {
                      const cnt = products.filter((p) => p.category === c.id).length;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCategoryId(c.id)}
                          className={`h-8 px-3 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors ${
                            selectedCategoryId === c.id
                              ? 'bg-[#0F172A] text-white'
                              : 'bg-[#F8FAFC] border border-[#E5E7EB] text-[#475569] hover:text-[#0F172A]'
                          }`}
                        >
                          <span>{c.nameAr}</span>
                          <span
                            className={`font-mono tabular-nums text-[11px] ${
                              selectedCategoryId === c.id ? 'text-emerald-400' : 'text-[#64748B]'
                            }`}
                          >
                            ({cnt})
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="اسم قسم جديد..."
                      className="w-36 h-9 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] px-2.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                    />
                    <button
                      type="button"
                      onClick={handleAddCategory}
                      className="h-9 px-3 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E5E7EB] text-[#0F172A] font-bold text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                      <span>إضافة قسم</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAddManualItem}
                      className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>صنف يدوي</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Editable Extracted Products Ledger */}
              <div className="md3-table-wrap">
                <div className="overflow-x-auto">
                  <table className="md3-table">
                    <thead>
                      <tr>
                        <th>اسم الصنف والوصف</th>
                        <th>القسم</th>
                        <th className="w-28">السعر الأساسي</th>
                        <th className="w-24">الوحدة</th>
                        <th>الأحجام والتفاصيل</th>
                        <th className="w-14 text-center">حذف</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProducts.map((p) => {
                        const isExpanded = expandedItemId === p.id;
                        const hasDetails =
                          (p.variants && p.variants.length > 0) ||
                          (p.modifiers && p.modifiers.length > 0);
                        return (
                          <React.Fragment key={p.id}>
                            <tr className={p.needsPriceReview ? 'bg-amber-50/40' : ''}>
                              <td className="space-y-1.5">
                                <input
                                  type="text"
                                  value={p.nameAr}
                                  onChange={(e) =>
                                    updateProduct(p.id, {
                                      nameAr: e.target.value,
                                      nameEg: e.target.value,
                                    })
                                  }
                                  className="w-full h-9 rounded-xl bg-white border border-[#E5E7EB] px-2.5 font-bold text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                                />
                                <input
                                  type="text"
                                  value={p.description || ''}
                                  onChange={(e) =>
                                    updateProduct(p.id, { description: e.target.value })
                                  }
                                  placeholder="تفاصيل / مكونات الصنف (اختياري)..."
                                  className="w-full h-8 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] px-2.5 text-[11px] text-[#475569] focus:outline-none focus:border-[#0F172A]"
                                />
                                {p.needsPriceReview && (
                                  <div className="text-[10px] font-bold text-amber-800">
                                    تنبيه: {p.reviewNote || 'راجع السعر قبل الاعتماد'}
                                  </div>
                                )}
                              </td>
                              <td className="align-top">
                                <select
                                  value={p.category}
                                  onChange={(e) =>
                                    handleCategoryChange(p.id, e.target.value)
                                  }
                                  className="w-full h-9 rounded-xl bg-white border border-[#E5E7EB] px-2 text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                                >
                                  {categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.nameAr}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="align-top">
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={p.price}
                                  onChange={(e) => {
                                    const nextPrice = Math.max(0, Number(e.target.value) || 0);
                                    updateProduct(p.id, {
                                      price: nextPrice,
                                      cost: Number(
                                        (nextPrice * (defaultCostPct / 100)).toFixed(2)
                                      ),
                                      needsPriceReview: nextPrice <= 0,
                                    });
                                  }}
                                  className="w-24 h-9 rounded-xl bg-white border border-[#E5E7EB] px-2 font-mono tabular-nums font-bold text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                                />
                              </td>
                              <td className="align-top">
                                <input
                                  type="text"
                                  value={p.unit}
                                  onChange={(e) =>
                                    updateProduct(p.id, { unit: e.target.value })
                                  }
                                  className="w-20 h-9 rounded-xl bg-white border border-[#E5E7EB] px-2 text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                                />
                              </td>
                              <td className="align-top">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedItemId(isExpanded ? null : p.id)
                                    }
                                    className={`h-9 px-2.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                                      hasDetails
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                        : 'bg-[#F8FAFC] border-[#E5E7EB] text-[#475569]'
                                    }`}
                                  >
                                    {isExpanded ? (
                                      <ChevronUp className="h-3.5 w-3.5" />
                                    ) : (
                                      <ChevronDown className="h-3.5 w-3.5" />
                                    )}
                                    <span className="font-mono tabular-nums">
                                      {p.variants?.length
                                        ? `${p.variants.length} أحجام`
                                        : 'بدون أحجام'}
                                      {p.modifiers?.length
                                        ? ` · ${p.modifiers.length} إضافات`
                                        : ''}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleAddVariant(p.id)}
                                    className="h-9 px-2.5 rounded-xl bg-white border border-[#E5E7EB] hover:bg-[#F8FAFC] text-[11px] font-bold text-[#0F172A] cursor-pointer whitespace-nowrap"
                                  >
                                    + حجم
                                  </button>
                                </div>
                              </td>
                              <td className="align-top text-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setProducts((prev) =>
                                      prev.filter((x) => x.id !== p.id)
                                    )
                                  }
                                  className="h-9 w-9 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 inline-flex items-center justify-center cursor-pointer"
                                  title="حذف الصنف"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>

                            {isExpanded && (
                              <tr className="bg-[#F8FAFC]">
                                <td colSpan={6} className="p-3.5 border-t border-[#E5E7EB]">
                                  <div className="space-y-3">
                                    <div>
                                      <div className="flex items-center justify-between mb-2">
                                        <span className="text-[11px] font-bold text-[#0F172A]">
                                          الأحجام / الأوزان المتاحة داخل الكاشير:
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => handleAddVariant(p.id)}
                                          className="px-2.5 py-1 rounded-xl bg-[#0F172A] text-white text-[11px] font-bold cursor-pointer"
                                        >
                                          + إضافة حجم جديد
                                        </button>
                                      </div>
                                      {p.variants && p.variants.length > 0 ? (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                          {p.variants.map((v) => (
                                            <div
                                              key={v.id}
                                              className="flex items-center gap-1.5 bg-white border border-[#E5E7EB] rounded-xl p-2"
                                            >
                                              <input
                                                type="text"
                                                value={v.label}
                                                onChange={(e) =>
                                                  handleUpdateVariant(p.id, v.id, {
                                                    label: e.target.value,
                                                  })
                                                }
                                                placeholder="الحجم"
                                                className="flex-1 min-w-0 h-8 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] px-2 text-xs font-bold text-[#0F172A]"
                                              />
                                              <input
                                                type="number"
                                                min="0"
                                                step="any"
                                                value={v.price}
                                                onChange={(e) => {
                                                  const vp = Math.max(
                                                    0,
                                                    Number(e.target.value) || 0
                                                  );
                                                  handleUpdateVariant(p.id, v.id, {
                                                    price: vp,
                                                    cost: Number(
                                                      (vp * (defaultCostPct / 100)).toFixed(2)
                                                    ),
                                                  });
                                                }}
                                                className="w-20 h-8 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] px-2 text-xs font-mono tabular-nums font-bold text-[#0F172A]"
                                              />
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  handleRemoveVariant(p.id, v.id)
                                                }
                                                className="p-1 text-rose-600 hover:text-rose-800 cursor-pointer"
                                              >
                                                <X className="h-3.5 w-3.5" />
                                              </button>
                                            </div>
                                          ))}
                                        </div>
                                      ) : (
                                        <div className="text-[11px] text-[#475569]">
                                          صنف بسعر واحد ({formatCurrency(p.price, currency, dialect)}) — يمكنك إضافة أحجام من الزر أعلاه.
                                        </div>
                                      )}
                                    </div>

                                    {p.modifiers && p.modifiers.length > 0 && (
                                      <div className="pt-2 border-t border-[#E5E7EB]">
                                        <div className="text-[11px] font-bold text-[#0F172A] mb-1.5">
                                          الإضافات والاختيارات المستخرجة:
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                          {p.modifiers.map((mg) => (
                                            <div
                                              key={mg.id}
                                              className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E5E7EB] text-[11px]"
                                            >
                                              <span className="font-bold text-[#0F172A]">
                                                {mg.name}:
                                              </span>{' '}
                                              <span className="text-[#475569]">
                                                {mg.options
                                                  .map((o) =>
                                                    o.priceDelta > 0
                                                      ? `${o.name} (+${o.priceDelta})`
                                                      : o.name
                                                  )
                                                  .join(' · ')}
                                              </span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Action Dock */}
        <div className="bg-white border-t border-[#E5E7EB] px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
          {step === 'upload' ? (
            <>
              <div className="text-[11px] text-[#475569] font-medium">
                يدعم القراءة المزدوجة (وش + ظهر) ويدمج الأقسام والأسعار والأحجام تلقائياً في شاشة الكاشير
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 px-4 rounded-xl bg-white border border-[#E5E7EB] text-[#475569] hover:text-[#0F172A] font-bold text-xs cursor-pointer transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={isAnalyzing || allPages.length === 0}
                  onClick={() => void handleAnalyzePhotos()}
                  className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:text-slate-500 text-white font-bold text-xs inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>جاري قراءة الصور واستخراج الأقسام والأصناف...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>تحليل صور المنيو الآن ({allPages.length} صفحة)</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Replace vs Merge Switcher */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-[#475569]">
                  طريقة التطبيق على الكاشير:
                </span>
                <div className="md3-segmented">
                  <button
                    type="button"
                    onClick={() => setImportMode('replace')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                      importMode === 'replace'
                        ? 'bg-[#0F172A] text-white shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    استبدال الكتالوج ({existingProductsCount}) بالكامل
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode('merge')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                      importMode === 'merge'
                        ? 'bg-[#0F172A] text-white shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    دمج مع الأصناف الحالية
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setStep('upload')}
                  className="h-10 px-3.5 rounded-xl bg-white border border-[#E5E7EB] text-[#0F172A] hover:bg-[#F8FAFC] font-bold text-xs cursor-pointer whitespace-nowrap transition-colors"
                >
                  رجوع للصور
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const savedName = downloadHesbaMenuPackage(buildFinalPackage());
                    setExportedMenuFile(savedName);
                  }}
                  className="h-10 px-3.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E5E7EB] text-[#0F172A] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                  title="تنزيل المنيو كملف (.hesbamenu) لنقله لأي نسخة أوفلاين على جهاز العميل"
                >
                  <Download className="h-4 w-4 text-emerald-600" />
                  <span>{exportedMenuFile ? 'تم حفظ (.hesbamenu)' : 'حفظ ملف (.hesbamenu)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCommit(false)}
                  className="h-10 px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Check className="h-4 w-4 text-emerald-400" />
                  <span>اعتماد في المخزون</span>
                </button>
                {onConfirmAndOpenPos && (
                  <button
                    type="button"
                    onClick={() => handleCommit(true)}
                    className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap transition-colors"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>اعتماد وفتح شاشة الكاشير فوراً</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
