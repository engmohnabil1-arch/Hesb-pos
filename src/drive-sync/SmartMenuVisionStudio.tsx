import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Eye,
  FileUp,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Loader2,
  Paperclip,
  Plus,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ALL_12_SECTORS_CATALOG } from '../data/sectorsCatalog';
import { resolveApiUrl } from '../utils/lanClient';
import {
  DynamicMenuCategory,
  Product,
  ProductVariant,
} from '../types';
import {
  buildHesbaMenuPackage,
  downloadHesbaMenuPackage,
  HesbaMenuCatalogPackage,
  normalizeArabicDigits,
  parseHesbaMenuPackage,
  slugifyCategoryId,
} from '../utils/menuCatalogPackage';
import {
  MenuVisionPagePayload,
  parseMenuPagesViaOwnerVault,
} from '../utils/standaloneKeygenBuilder';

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

export interface SmartMenuVisionStudioProps {
  idToken?: string | null;
  getOwnerIdToken?: () => Promise<string | null>;
  activePreloadedMenu: HesbaMenuCatalogPackage | null;
  onAttachPreloadedMenu: (pkg: HesbaMenuCatalogPackage | null) => void;
  onShowToast?: (type: 'ok' | 'err', text: string) => void;
}

function compressImageFileToJpegPayload(
  file: File,
  slot: 'front' | 'back' | 'extra',
  label: string
): Promise<UploadedMenuPage> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1400;
        let targetW = img.naturalWidth || img.width || 1200;
        let targetH = img.naturalHeight || img.height || 1200;
        if (targetW > maxDim || targetH > maxDim) {
          const scale = maxDim / Math.max(targetW, targetH);
          targetW = Math.max(1, Math.round(targetW * scale));
          targetH = Math.max(1, Math.round(targetH * scale));
        }
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('تعذر تجهيز سياق ضغط الصورة في المتصفح.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const qualities = [0.82, 0.70, 0.58];
        let bestDataUrl = '';
        let bestBase64 = '';
        for (const q of qualities) {
          const candidate = canvas.toDataURL('image/jpeg', q);
          const cIdx = candidate.indexOf(',');
          const b64 = cIdx >= 0 ? candidate.slice(cIdx + 1) : '';
          if (!b64) continue;
          bestDataUrl = candidate;
          bestBase64 = b64;
          const kb = Math.round(((b64.length * 3) / 4) / 1024);
          if (kb <= 700) break;
        }

        URL.revokeObjectURL(objectUrl);
        if (!bestBase64) {
          reject(new Error(`تعذر ضغط الصورة: ${file.name}`));
          return;
        }
        const approxBytes = Math.round((bestBase64.length * 3) / 4);
        resolve({
          id: `page-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          slot,
          label,
          fileName: file.name,
          mimeType: 'image/jpeg',
          dataUrl: bestDataUrl,
          base64Data: bestBase64,
          sizeKb: Math.max(1, Math.round(approxBytes / 1024)),
        });
      } catch {
        URL.revokeObjectURL(objectUrl);
        reject(new Error(`فشل ضغط الصورة: ${file.name}`));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`تعذر قراءة ملف الصورة: ${file.name}`));
    };
    img.src = objectUrl;
  });
}

function readFileAsPagePayload(
  file: File,
  slot: 'front' | 'back' | 'extra',
  label: string
): Promise<UploadedMenuPage> {
  if (file.type.startsWith('image/')) {
    return compressImageFileToJpegPayload(file, slot, label);
  }
  if (file.type !== 'application/pdf') {
    return Promise.reject(
      new Error(`صيغة الملف غير مدعومة (${file.name}). اختر صورة أو ملف PDF فقط.`)
    );
  }
  if (file.size > 8 * 1024 * 1024) {
    return Promise.reject(
      new Error(`حجم ملف PDF (${file.name}) يتجاوز ٨ ميجابايت — يرجى ضغطه أو تقسيمه قبل الرفع.`)
    );
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      if (!dataUrl || commaIdx === -1) {
        reject(new Error(`تعذر قراءة الملف: ${file.name}`));
        return;
      }
      const mimeMatch = dataUrl.slice(0, commaIdx).match(/^data:([^;]+);base64$/i);
      const mimeType = mimeMatch?.[1] || file.type || 'application/pdf';
      const base64Data = dataUrl.slice(commaIdx + 1);
      resolve({
        id: `page-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        slot,
        label,
        fileName: file.name,
        mimeType,
        dataUrl,
        base64Data,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
      });
    };
    reader.onerror = () => reject(new Error(`فشل تحميل الملف: ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export const SmartMenuVisionStudio: React.FC<SmartMenuVisionStudioProps> = ({
  idToken,
  getOwnerIdToken,
  activePreloadedMenu,
  onAttachPreloadedMenu,
  onShowToast,
}) => {
  const [storeName, setStoreName] = useState<string>(
    activePreloadedMenu?.storeName || ''
  );
  const [businessType, setBusinessType] = useState<string>(
    activePreloadedMenu?.businessType || 'restaurant_cafe'
  );
  const [defaultCostPercent, setDefaultCostPercent] = useState<number>(45);

  const [frontPage, setFrontPage] = useState<UploadedMenuPage | null>(null);
  const [backPage, setBackPage] = useState<UploadedMenuPage | null>(null);
  const [extraPages, setExtraPages] = useState<UploadedMenuPage[]>([]);

  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [analyzeError, setAnalyzeError] = useState<string>('');
  const [geminiHealthStatus, setGeminiHealthStatus] = useState<
    'checking' | 'ready' | 'missing' | 'unreachable'
  >('checking');
  const analyzeAbortRef = useRef<AbortController | null>(null);

  const checkVisionHealth = () => {
    setGeminiHealthStatus('checking');
    const ctrl = new AbortController();
    const t = window.setTimeout(() => ctrl.abort(), 5000);
    fetch(resolveApiUrl('/api/menu/health'), { cache: 'no-store', signal: ctrl.signal })
      .then((r) => r.json())
      .then((d: { ok?: boolean; geminiConfigured?: boolean }) => {
        if (d?.ok && d.geminiConfigured) {
          setGeminiHealthStatus('ready');
        } else if (d?.ok) {
          setGeminiHealthStatus('missing');
        } else {
          setGeminiHealthStatus('unreachable');
        }
      })
      .catch(() => {
        setGeminiHealthStatus('unreachable');
      })
      .finally(() => {
        window.clearTimeout(t);
      });
  };

  useEffect(() => {
    checkVisionHealth();
  }, []);

  useEffect(() => {
    if (!isAnalyzing) {
      setElapsedSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isAnalyzing]);

  const [categories, setCategories] = useState<DynamicMenuCategory[]>(
    activePreloadedMenu?.categories || []
  );
  const [products, setProducts] = useState<Product[]>(
    activePreloadedMenu?.products || []
  );

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [newCategoryName, setNewCategoryName] = useState<string>('');
  const [expandedVariantsProductId, setExpandedVariantsProductId] = useState<
    string | null
  >(null);

  const [previewPageId, setPreviewPageId] = useState<string | null>(null);
  const [previewZoom, setPreviewZoom] = useState<number>(1);

  const frontInputRef = useRef<HTMLInputElement | null>(null);
  const backInputRef = useRef<HTMLInputElement | null>(null);
  const extraInputRef = useRef<HTMLInputElement | null>(null);
  const importMenuFileRef = useRef<HTMLInputElement | null>(null);

  const allUploadedPages = useMemo(() => {
    const list: UploadedMenuPage[] = [];
    if (frontPage) list.push(frontPage);
    if (backPage) list.push(backPage);
    list.push(...extraPages);
    return list;
  }, [frontPage, backPage, extraPages]);

  const activePreviewPage = useMemo(() => {
    if (allUploadedPages.length === 0) return null;
    return (
      allUploadedPages.find((p) => p.id === previewPageId) ||
      allUploadedPages[0]
    );
  }, [allUploadedPages, previewPageId]);

  const stats = useMemo(() => {
    let totalVariants = 0;
    let needsReviewCount = 0;
    for (const p of products) {
      totalVariants += p.variants?.length || 0;
      if (p.needsPriceReview) needsReviewCount += 1;
    }
    return {
      categories: categories.length,
      products: products.length,
      variants: totalVariants,
      needsReview: needsReviewCount,
    };
  }, [categories, products]);

  const filteredProducts = useMemo(() => {
    if (selectedCategoryId === 'all') return products;
    return products.filter((p) => p.category === selectedCategoryId);
  }, [products, selectedCategoryId]);

  const selectedCategoryObj = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) || null,
    [categories, selectedCategoryId]
  );

  const handleSingleSlotUpload = async (
    slot: 'front' | 'back',
    file: File | undefined
  ) => {
    if (!file) return;
    setAnalyzeError('');
    try {
      const label = slot === 'front' ? 'صورة الوجه (الأمامي)' : 'صورة الظهر (الخلفي)';
      const page = await readFileAsPagePayload(file, slot, label);
      if (slot === 'front') {
        setFrontPage(page);
      } else {
        setBackPage(page);
      }
      setPreviewPageId(page.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحميل الصفحة';
      setAnalyzeError(msg);
      onShowToast?.('err', msg);
    }
  };

  const handleExtraPagesUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setAnalyzeError('');
    const currentCount =
      (frontPage ? 1 : 0) + (backPage ? 1 : 0) + extraPages.length;
    const remainingSlots = Math.max(0, 6 - currentCount);
    if (remainingSlots === 0) {
      const msg = 'الحد الأقصى هو ٦ صفحات للمنيو في الجلسة الواحدة.';
      setAnalyzeError(msg);
      onShowToast?.('err', msg);
      return;
    }

    const picked = Array.from(files).slice(0, remainingSlots);
    try {
      const loaded = await Promise.all(
        picked.map((f, idx) =>
          readFileAsPagePayload(
            f,
            'extra',
            `صفحة إضافية (${extraPages.length + idx + 1})`
          )
        )
      );
      setExtraPages((prev) => [...prev, ...loaded]);
      if (loaded[0]) setPreviewPageId(loaded[0].id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر قراءة الصفحات الإضافية';
      setAnalyzeError(msg);
      onShowToast?.('err', msg);
    }
  };

  const handleCancelAnalyze = () => {
    try {
      analyzeAbortRef.current?.abort();
    } catch {}
    analyzeAbortRef.current = null;
    setIsAnalyzing(false);
    setAnalyzeError('تم إلغاء تحليل صور المنيو.');
  };

  const handleAnalyzeMenu = async () => {
    if (allUploadedPages.length === 0) {
      setAnalyzeError('ارفع صورة الوجه أو الظهر للمنيو أولاً.');
      return;
    }

    const totalSizeKb = allUploadedPages.reduce((sum, p) => sum + (p.sizeKb || 0), 0);
    if (totalSizeKb > 18 * 1024) {
      const msg =
        'إجمالي حجم الصفحات المرفوعة يتجاوز ١٨ ميجابايت — يرجى تقليل عدد الصور والمحاولة مجدداً.';
      setAnalyzeError(msg);
      onShowToast?.('err', msg);
      return;
    }

    try {
      analyzeAbortRef.current?.abort();
    } catch {}
    const controller = new AbortController();
    analyzeAbortRef.current = controller;

    setAnalyzeError('');
    setElapsedSeconds(0);
    setIsAnalyzing(true);
    try {
      let resolvedToken: string | undefined;
      try {
        resolvedToken = getOwnerIdToken
          ? (await getOwnerIdToken()) || idToken || undefined
          : idToken || undefined;
      } catch {
        throw new Error(
          'انتهت صلاحية جلسة المالك — أعد تسجيل الدخول بحساب المالك ثم حاول مجدداً.'
        );
      }

      if (!resolvedToken) {
        throw new Error(
          'جلسة المالك غير نشطة أو انتهت صلاحيتها — يرجى إعادة تسجيل الدخول بحساب المالك.'
        );
      }

      const pagesPayload: MenuVisionPagePayload[] = allUploadedPages.map((p) => ({
        label: p.label,
        mimeType: p.mimeType,
        base64Data: p.base64Data,
      }));

      const res = await parseMenuPagesViaOwnerVault(
        {
          pages: pagesPayload,
          businessType,
          storeName: storeName.trim() || undefined,
          defaultCostPct: defaultCostPercent,
        },
        resolvedToken,
        controller.signal
      );

      setCategories(res.categories);
      setProducts(res.products);
      setSelectedCategoryId('all');
      if (res.storeName && !storeName.trim()) {
        setStoreName(res.storeName);
      }
      onShowToast?.(
        'ok',
        `تم استخراج ${res.categories.length} أقسام و ${res.products.length} صنفاً بنجاح.`
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'تعذر تحليل صور المنيو حالياً.';
      setAnalyzeError(msg);
      onShowToast?.('err', msg);
    } finally {
      analyzeAbortRef.current = null;
      setIsAnalyzing(false);
    }
  };

  const handleImportExistingHesbaMenu = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const txt = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseHesbaMenuPackage(txt);
      if (parsed.ok === false) {
        onShowToast?.('err', parsed.error);
        setAnalyzeError(parsed.error);
        return;
      }
      setCategories(parsed.pkg.categories);
      setProducts(parsed.pkg.products);
      if (parsed.pkg.storeName) setStoreName(parsed.pkg.storeName);
      if (parsed.pkg.businessType) setBusinessType(parsed.pkg.businessType);
      setSelectedCategoryId('all');
      onShowToast?.(
        'ok',
        `تم تحميل باقة المنيو (${parsed.pkg.products.length} صنف) للمراجعة والتعديل.`
      );
    };
    reader.readAsText(f, 'UTF-8');
  };

  const handleAddCategory = () => {
    const clean = newCategoryName.trim();
    if (!clean) return;
    const newId = slugifyCategoryId(clean, categories.length);
    const nextCat: DynamicMenuCategory = {
      id: newId,
      nameAr: clean,
      sortOrder: categories.length,
      sourcePage: 'manual',
    };
    setCategories((prev) => [...prev, nextCat]);
    setNewCategoryName('');
    setSelectedCategoryId(newId);
  };

  const handleRenameCategory = (catId: string, nextName: string) => {
    setCategories((prev) =>
      prev.map((c) => (c.id === catId ? { ...c, nameAr: nextName } : c))
    );
    setProducts((prev) =>
      prev.map((p) =>
        p.category === catId ? { ...p, categoryNameAr: nextName } : p
      )
    );
  };

  const handleDeleteCategory = (catId: string) => {
    if (categories.length <= 1) {
      onShowToast?.('err', 'يجب الإبقاء على قسم واحد على الأقل داخل المنيو.');
      return;
    }
    const remaining = categories.filter((c) => c.id !== catId);
    const fallback = remaining[0];
    setCategories(remaining);
    setProducts((prev) =>
      prev.map((p) =>
        p.category === catId
          ? {
              ...p,
              category: fallback.id,
              categoryNameAr: fallback.nameAr,
            }
          : p
      )
    );
    if (selectedCategoryId === catId) setSelectedCategoryId('all');
  };

  const handleAddProduct = () => {
    const targetCat =
      selectedCategoryObj ||
      categories[0] || {
        id: slugifyCategoryId('أصناف عامة', 0),
        nameAr: 'أصناف عامة',
        sortOrder: 0,
        sourcePage: 'manual' as const,
      };
    if (categories.length === 0) {
      setCategories([targetCat]);
    }
    const idx = products.length + 1;
    const newProd: Product = {
      id: `prod-menu-${Date.now()}-${idx}`,
      sku: `MNU-${String(idx).padStart(3, '0')}`,
      barcode: `6229${String(100000 + idx)}`,
      nameAr: 'صنف جديد',
      nameEg: 'صنف جديد',
      nameEn: 'New Item',
      category: targetCat.id,
      categoryNameAr: targetCat.nameAr,
      price: 0,
      cost: 0,
      stock: 100,
      unit: 'طلب',
      imageUrl: '',
      lowStockThreshold: 5,
      needsPriceReview: true,
    };
    setProducts((prev) => [newProd, ...prev]);
  };

  const updateProductField = (
    prodId: string,
    patch: Partial<Product>
  ) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === prodId ? { ...p, ...patch } : p))
    );
  };

  const handleProductCategoryChange = (prodId: string, nextCatId: string) => {
    const cat = categories.find((c) => c.id === nextCatId);
    updateProductField(prodId, {
      category: nextCatId,
      categoryNameAr: cat?.nameAr || nextCatId,
      categoryNameEn: cat?.nameEn,
    });
  };

  const handleAddVariant = (prodId: string) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== prodId) return p;
        const existing = p.variants || [];
        let maxIdx = existing.length;
        for (const v of existing) {
          const m = String(v.sku || '').match(/-V(\d+)$/i);
          if (m) {
            const n = parseInt(m[1], 10);
            if (Number.isFinite(n) && n > maxIdx) maxIdx = n;
          }
        }
        const nextNum = maxIdx + 1;
        const basePrice = existing[existing.length - 1]?.price || p.price || 50;
        const nextVar: ProductVariant = {
          id: `var_${Date.now()}_${nextNum}`,
          label: existing.length === 0 ? 'وسط' : `حجم ${nextNum}`,
          price: basePrice,
          cost: Number((basePrice * (defaultCostPercent / 100)).toFixed(2)),
          sku: `${p.sku}-V${nextNum}`,
        };
        const updatedVars = [...existing, nextVar];
        return {
          ...p,
          variants: updatedVars,
          availableSizes: updatedVars.map((v) => v.label),
          price: p.price > 0 ? p.price : nextVar.price,
        };
      })
    );
    setExpandedVariantsProductId(prodId);
  };

  const handleUpdateVariant = (
    prodId: string,
    variantId: string,
    patch: Partial<ProductVariant>
  ) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== prodId) return p;
        const prevNonZero = (p.variants || [])
          .map((v) => Number(v.price) || 0)
          .filter((n) => n > 0);
        const prevMinPrice = prevNonZero.length ? Math.min(...prevNonZero) : 0;

        const nextVars = (p.variants || []).map((v) =>
          v.id === variantId ? { ...v, ...patch } : v
        );
        const nextNonZero = nextVars
          .map((v) => Number(v.price) || 0)
          .filter((n) => n > 0);
        const nextMinPrice = nextNonZero.length ? Math.min(...nextNonZero) : 0;

        const shouldSyncBasePrice =
          p.price === 0 || (prevMinPrice > 0 && p.price === prevMinPrice);

        return {
          ...p,
          variants: nextVars,
          availableSizes: nextVars.map((v) => v.label),
          price:
            shouldSyncBasePrice && nextMinPrice > 0 ? nextMinPrice : p.price,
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
          availableSizes: nextVars.length
            ? nextVars.map((v) => v.label)
            : undefined,
        };
      })
    );
  };

  const handleRemoveModifierGroup = (prodId: string, groupId: string) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== prodId) return p;
        const nextMods = (p.modifiers || []).filter((g) => g.id !== groupId);
        return {
          ...p,
          modifiers: nextMods.length > 0 ? nextMods : undefined,
        };
      })
    );
  };

  const handleConfirmAllReviews = () => {
    setProducts((prev) =>
      prev.map((p) =>
        p.needsPriceReview
          ? { ...p, needsPriceReview: false, reviewNote: undefined }
          : p
      )
    );
    onShowToast?.('ok', 'تم تأكيد واعتماد مراجعة جميع أسعار الأصناف.');
  };

  const buildCurrentPackage = (): HesbaMenuCatalogPackage | null => {
    if (products.length === 0) {
      onShowToast?.('err', 'لا توجد أصناف لتصديرها — حلّل المنيو أو أضف صنفاً أولاً.');
      return null;
    }
    return buildHesbaMenuPackage({
      storeName: storeName.trim() || undefined,
      businessType,
      categories,
      products,
      replaceDefaultCatalog: true,
    });
  };

  const handleDownloadPackage = () => {
    const pkg = buildCurrentPackage();
    if (!pkg) return;
    const fileName = downloadHesbaMenuPackage(pkg);
    onShowToast?.('ok', `تم تحميل ملف المنيو الجاهز للعميل: ${fileName}`);
  };

  const handleAttachToBundles = () => {
    const pkg = buildCurrentPackage();
    if (!pkg) return;
    onAttachPreloadedMenu(pkg);
    onShowToast?.(
      'ok',
      `تم تثبيت منيو «${pkg.storeName || 'العميل'}» (${pkg.products.length} صنف) — سيُدمج تلقائياً في حزم التشغيل الأوفلاين و Google Drive.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Section 1: Menu Upload & Extraction Configuration */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              استوديو تحويل المنيو الورقي بالذكاء الاصطناعي إلى كتالوج حِسبة
            </h2>
            <p className="text-xs text-slate-600 mt-1 leading-5">
              ارفع صورة وجه المنيو وصورة الظهر (أو ملف PDF) ليستخرج الخادم الأقسام والأصناف والأحجام والأسعار تلقائياً، ثم راجعها وصدّرها كملف منيو جاهز أو أدمجها في نسخة العميل الأوفلاين.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => importMenuFileRef.current?.click()}
              className="h-9 px-3.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>فتح ملف منيو جاهز</span>
            </button>
            <input
              ref={importMenuFileRef}
              type="file"
              accept=".hesbamenu,.json"
              onChange={handleImportExistingHesbaMenu}
              className="hidden"
            />
          </div>
        </div>

        {geminiHealthStatus === 'missing' && (
          <div className="rounded-lg bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-xs font-bold text-amber-950 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
              <span>
                خدمة التحليل البصري الذكي غير مفعّلة على الخادم حالياً.
              </span>
            </div>
            <button
              type="button"
              onClick={checkVisionHealth}
              className="px-2.5 py-1 rounded border border-amber-400 bg-white hover:bg-amber-100 text-[11px] font-bold cursor-pointer"
            >
              إعادة الفحص
            </button>
          </div>
        )}

        {geminiHealthStatus === 'unreachable' && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-900 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>
                تعذر الوصول إلى خادم التحليل البصري على المنفذ المحلي — تأكد من استقرار الاتصال أو أعد المحاولة.
              </span>
            </div>
            <button
              type="button"
              onClick={checkVisionHealth}
              className="px-2.5 py-1 rounded border border-rose-300 bg-white hover:bg-rose-100 text-[11px] font-bold cursor-pointer"
            >
              إعادة الفحص
            </button>
          </div>
        )}

        {/* Store Meta Grid */}
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="vision-store-name"
              className="block text-xs font-bold text-slate-800"
            >
              اسم مطعم أو محل العميل (اختياري):
            </label>
            <input
              id="vision-store-name"
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder="مثال: مشويات وكبابجي البركة"
              className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="vision-sector"
              className="block text-xs font-bold text-slate-800"
            >
              القطاع النشاطي المستهدف:
            </label>
            <select
              id="vision-sector"
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              {ALL_12_SECTORS_CATALOG.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.labelAr} ({sec.code})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="vision-cost-pct"
              className="block text-xs font-bold text-slate-800"
            >
              نسبة التكلفة التقديرية الافتراضية (%):
            </label>
            <input
              id="vision-cost-pct"
              type="number"
              min={5}
              max={95}
              value={defaultCostPercent}
              onChange={(e) =>
                setDefaultCostPercent(
                  Math.max(5, Math.min(95, Number(e.target.value) || 45))
                )
              }
              className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 font-mono tabular-nums text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Front / Back / Extra Upload Dropboxes */}
        <div className="grid md:grid-cols-3 gap-4">
          {/* Front Page */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-900">
                ١. صورة الوجه (الأمامي)
              </span>
              {frontPage && (
                <button
                  type="button"
                  onClick={() => setFrontPage(null)}
                  className="text-rose-600 hover:text-rose-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>حذف</span>
                </button>
              )}
            </div>
            {frontPage ? (
              <div className="space-y-2">
                {frontPage.mimeType.startsWith('image/') ? (
                  <img
                    src={frontPage.dataUrl}
                    alt="صورة وجه المنيو"
                    referrerPolicy="no-referrer"
                    onClick={() => setPreviewPageId(frontPage.id)}
                    className="w-full h-36 object-contain rounded border border-slate-200 bg-white cursor-pointer"
                  />
                ) : (
                  <div className="h-36 rounded border border-slate-200 bg-white flex flex-col items-center justify-center text-xs text-slate-700 gap-1">
                    <FileUp className="h-6 w-6 text-emerald-600" />
                    <span className="font-mono truncate max-w-[200px]">
                      {frontPage.fileName}
                    </span>
                  </div>
                )}
                <div className="text-[11px] text-slate-600 font-mono tabular-nums truncate">
                  {frontPage.fileName} · {frontPage.sizeKb} ك.ب
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => frontInputRef.current?.click()}
                className="h-36 rounded border border-dashed border-slate-300 hover:border-emerald-600 bg-white flex flex-col items-center justify-center gap-2 text-xs font-bold text-slate-600 hover:text-emerald-700 transition-colors cursor-pointer"
              >
                <ImageIcon className="h-6 w-6 text-slate-400" />
                <span>اختر صورة الوجه أو PDF</span>
              </button>
            )}
            <input
              ref={frontInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => {
                handleSingleSlotUpload('front', e.target.files?.[0]);
                e.target.value = '';
              }}
              className="hidden"
            />
          </div>

          {/* Back Page */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-900">
                ٢. صورة الظهر (الخلفي)
              </span>
              {backPage && (
                <button
                  type="button"
                  onClick={() => setBackPage(null)}
                  className="text-rose-600 hover:text-rose-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>حذف</span>
                </button>
              )}
            </div>
            {backPage ? (
              <div className="space-y-2">
                {backPage.mimeType.startsWith('image/') ? (
                  <img
                    src={backPage.dataUrl}
                    alt="صورة ظهر المنيو"
                    referrerPolicy="no-referrer"
                    onClick={() => setPreviewPageId(backPage.id)}
                    className="w-full h-36 object-contain rounded border border-slate-200 bg-white cursor-pointer"
                  />
                ) : (
                  <div className="h-36 rounded border border-slate-200 bg-white flex flex-col items-center justify-center text-xs text-slate-700 gap-1">
                    <FileUp className="h-6 w-6 text-emerald-600" />
                    <span className="font-mono truncate max-w-[200px]">
                      {backPage.fileName}
                    </span>
                  </div>
                )}
                <div className="text-[11px] text-slate-600 font-mono tabular-nums truncate">
                  {backPage.fileName} · {backPage.sizeKb} ك.ب
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => backInputRef.current?.click()}
                className="h-36 rounded border border-dashed border-slate-300 hover:border-emerald-600 bg-white flex flex-col items-center justify-center gap-2 text-xs font-bold text-slate-600 hover:text-emerald-700 transition-colors cursor-pointer"
              >
                <ImageIcon className="h-6 w-6 text-slate-400" />
                <span>اختر صورة الظهر أو PDF</span>
              </button>
            )}
            <input
              ref={backInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => {
                handleSingleSlotUpload('back', e.target.files?.[0]);
                e.target.value = '';
              }}
              className="hidden"
            />
          </div>

          {/* Extra Pages */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-900">
                ٣. صفحات إضافية (اختياري)
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                {allUploadedPages.length}/6
              </span>
            </div>
            <div className="h-36 overflow-y-auto rounded border border-slate-200 bg-white p-2 space-y-1.5">
              {extraPages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-[11.5px] text-slate-500 text-center px-2">
                  <span>للمنيوهات الكتيب من ٣ إلى ٦ صفحات</span>
                </div>
              ) : (
                extraPages.map((pg) => (
                  <div
                    key={pg.id}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-slate-50 border border-slate-200 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewPageId(pg.id)}
                      className="font-bold text-slate-800 hover:text-emerald-700 truncate cursor-pointer flex items-center gap-1"
                    >
                      <Eye className="h-3 w-3 shrink-0" />
                      <span className="truncate">{pg.fileName}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setExtraPages((prev) =>
                          prev.filter((item) => item.id !== pg.id)
                        )
                      }
                      className="text-rose-600 hover:text-rose-800 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
            <button
              type="button"
              disabled={allUploadedPages.length >= 6}
              onClick={() => extraInputRef.current?.click()}
              className="h-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-50 text-xs font-bold text-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
                handleExtraPagesUpload(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
          </div>
        </div>

        {analyzeError && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-800 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{analyzeError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-slate-600">
            يتم تحليل الوجه والظهر في طلب واحد لدمج الأقسام المتكررة وتوحيد الأصناف والأحجام بدقة عالية.
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAddProduct}
              className="h-10 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>إضافة صنف يدوي</span>
            </button>
            {isAnalyzing && (
              <button
                type="button"
                onClick={handleCancelAnalyze}
                className="h-10 px-4 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <X className="h-4 w-4" />
                <span>إلغاء التحليل</span>
              </button>
            )}
            <button
              type="button"
              disabled={isAnalyzing || allUploadedPages.length === 0}
              onClick={handleAnalyzeMenu}
              className="h-10 px-5 rounded-lg bg-[#050C0A] hover:bg-slate-900 disabled:bg-slate-300 text-white text-xs font-extrabold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                  <span>
                    جاري قراءة وتصنيف المنيو... ({elapsedSeconds} ثانية)
                  </span>
                </>
              ) : (
                <>
                  <Layers className="h-4 w-4 text-emerald-400" />
                  <span>تحليل المنيو واستخراج الأقسام والأصناف</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Section 2: Interactive Menu Tree + Side Reference Preview */}
      {(products.length > 0 || categories.length > 0 || allUploadedPages.length > 0) && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
          {/* Summary & Export Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-slate-900">
                مراجعة شجرة المنيو والأسعار قبل الاعتماد
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-mono tabular-nums">
                <span>{stats.categories} أقسام</span>
                <span aria-hidden="true">·</span>
                <span>{stats.products} صنف</span>
                <span aria-hidden="true">·</span>
                <span>{stats.variants} مقاس/سعر فرعي</span>
                {stats.needsReview > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-700 font-bold">
                      {stats.needsReview} بحاجة لمراجعة السعر
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {stats.needsReview > 0 && (
                <button
                  type="button"
                  onClick={handleConfirmAllReviews}
                  className="h-9 px-3 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>تأكيد ومراجعة الكل ({stats.needsReview})</span>
                </button>
              )}

              <button
                type="button"
                disabled={products.length === 0}
                onClick={handleDownloadPackage}
                className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-900 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-slate-700" />
                <span>تحميل ملف المنيو الجاهز</span>
              </button>

              {activePreloadedMenu ? (
                <button
                  type="button"
                  onClick={() => onAttachPreloadedMenu(null)}
                  className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>مثبّت مع التصدير ({activePreloadedMenu.products.length}) · فصل</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={products.length === 0}
                  onClick={handleAttachToBundles}
                  className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  <span>تثبيت المنيو مع حزم التصدير</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid lg:grid-cols-[1.35fr_0.65fr] gap-5 items-start">
            {/* Left / Main Pane: Categories & Products Editor */}
            <div className="space-y-4 min-w-0">
              {/* Dynamic Category Strip + Quick Add Category */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selectedCategoryId === 'all'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    كل الأقسام ({products.length})
                  </button>
                  {categories.map((cat) => {
                    const count = products.filter(
                      (p) => p.category === cat.id
                    ).length;
                    const active = selectedCategoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategoryId(cat.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {cat.nameAr}{' '}
                        <span className="font-mono tabular-nums opacity-75">
                          ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Inline Selected Category Rename/Delete + New Category Creator */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                  {selectedCategoryObj ? (
                    <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                      <span className="text-[11px] font-bold text-slate-600 shrink-0">
                        تعديل اسم القسم:
                      </span>
                      <input
                        type="text"
                        value={selectedCategoryObj.nameAr}
                        onChange={(e) =>
                          handleRenameCategory(
                            selectedCategoryObj.id,
                            e.target.value
                          )
                        }
                        className="h-8 px-2.5 rounded border border-slate-300 bg-white text-xs font-bold text-slate-900 flex-1 min-w-[120px]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteCategory(selectedCategoryObj.id)
                        }
                        className="h-8 px-2.5 rounded border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>حذف القسم</span>
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11.5px] font-semibold text-slate-600">
                      اضغط على أي قسم بالأعلى لتعديل اسمه أو تنظيم أصنافه
                    </span>
                  )}

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCategory();
                        }
                      }}
                      placeholder="اسم قسم جديد..."
                      className="h-8 w-40 px-2.5 rounded border border-slate-300 bg-white text-xs text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={handleAddCategory}
                      className="h-8 px-2.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                      <span>إضافة قسم</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Editable Products Ledger */}
              {filteredProducts.length === 0 ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-8 text-center space-y-2">
                  <p className="text-xs font-bold text-slate-700">
                    لا توجد أصناف معروضة في هذا القسم بعد
                  </p>
                  <button
                    type="button"
                    onClick={handleAddProduct}
                    className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>إضافة صنف الآن</span>
                  </button>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                  {filteredProducts.map((p) => {
                    const variantsOpen =
                      expandedVariantsProductId === p.id ||
                      Boolean(p.variants && p.variants.length > 0);
                    return (
                      <div
                        key={p.id}
                        className={`p-3 space-y-2.5 ${
                          p.needsPriceReview ? 'bg-amber-50/60' : 'bg-white'
                        }`}
                      >
                        <div className="grid sm:grid-cols-[1.6fr_1fr_0.75fr_0.75fr_0.7fr_auto] gap-2 items-center">
                          <div className="space-y-1">
                            <input
                              type="text"
                              value={p.nameEg}
                              onChange={(e) =>
                                updateProductField(p.id, {
                                  nameEg: e.target.value,
                                  nameAr: e.target.value,
                                })
                              }
                              aria-label="اسم الصنف"
                              className="w-full h-8 px-2.5 rounded border border-slate-300 bg-white text-xs font-bold text-slate-900"
                            />
                            <input
                              type="text"
                              value={p.description || ''}
                              onChange={(e) =>
                                updateProductField(p.id, {
                                  description: e.target.value || undefined,
                                })
                              }
                              placeholder="وصف / مكونات الصنف (اختياري)..."
                              className="w-full h-7 px-2 rounded border border-slate-200 bg-slate-50 text-[11px] text-slate-700"
                            />
                          </div>

                          <select
                            value={p.category}
                            onChange={(e) =>
                              handleProductCategoryChange(p.id, e.target.value)
                            }
                            aria-label="القسم"
                            className="h-8 px-2 rounded border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                          >
                            {categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.nameAr}
                              </option>
                            ))}
                          </select>

                          <div>
                            <label className="block text-[10px] text-slate-500 font-semibold">
                              السعر الأساسي
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              value={String(p.price)}
                              onChange={(e) => {
                                const val = Number(
                                  normalizeArabicDigits(e.target.value)
                                );
                                if (Number.isFinite(val) && val >= 0) {
                                  updateProductField(p.id, { price: val });
                                }
                              }}
                              className="w-full h-8 px-2 rounded border border-slate-300 bg-white font-mono tabular-nums text-xs font-bold text-slate-900"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] text-slate-500 font-semibold">
                              التكلفة
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              value={String(p.cost)}
                              onChange={(e) => {
                                const val = Number(
                                  normalizeArabicDigits(e.target.value)
                                );
                                if (Number.isFinite(val) && val >= 0) {
                                  updateProductField(p.id, { cost: val });
                                }
                              }}
                              className="w-full h-8 px-2 rounded border border-slate-300 bg-white font-mono tabular-nums text-xs font-semibold text-slate-700"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] text-slate-500 font-semibold">
                              الوحدة
                            </label>
                            <input
                              type="text"
                              value={p.unit}
                              onChange={(e) =>
                                updateProductField(p.id, {
                                  unit: e.target.value,
                                })
                              }
                              className="w-full h-8 px-2 rounded border border-slate-300 bg-white text-xs text-slate-800"
                            />
                          </div>

                          <div className="flex items-center gap-1 justify-end">
                            <button
                              type="button"
                              onClick={() => handleAddVariant(p.id)}
                              title="إضافة مقاس أو وزن فرعي بسعر خاص"
                              className="h-8 px-2 rounded border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              + مقاس/حجم
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setProducts((prev) =>
                                  prev.filter((item) => item.id !== p.id)
                                )
                              }
                              title="حذف الصنف"
                              className="h-8 w-8 rounded border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Review warning row if flagged by Vision */}
                        {p.needsPriceReview && (
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-800 bg-amber-100/70 border border-amber-200 rounded px-2.5 py-1.5">
                            <span className="font-bold">
                              تنبيه مراجعة: {p.reviewNote || 'السعر أو الحجم غير واضح تماماً في الصورة — يرجى التأكد.'}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateProductField(p.id, {
                                  needsPriceReview: false,
                                  reviewNote: undefined,
                                })
                              }
                              className="px-2 py-0.5 rounded bg-amber-700 hover:bg-amber-800 text-white font-bold cursor-pointer"
                            >
                              تأكيد السعر
                            </button>
                          </div>
                        )}

                        {/* Multi-Size / Weight Variants Sub-Editor */}
                        {variantsOpen && p.variants && p.variants.length > 0 && (
                          <div className="bg-slate-50 border border-slate-200 rounded p-2.5 space-y-1.5">
                            <div className="text-[11px] font-bold text-slate-700">
                              الأحجام / الأوزان المتعددة للصنف ({p.variants.length}):
                            </div>
                            <div className="grid sm:grid-cols-2 gap-1.5">
                              {p.variants.map((v) => (
                                <div
                                  key={v.id}
                                  className="flex items-center gap-1.5 bg-white border border-slate-200 rounded p-1.5"
                                >
                                  <input
                                    type="text"
                                    value={v.label}
                                    onChange={(e) =>
                                      handleUpdateVariant(p.id, v.id, {
                                        label: e.target.value,
                                      })
                                    }
                                    placeholder="الحجم/الوزن"
                                    className="h-7 px-2 rounded border border-slate-200 text-[11px] font-bold text-slate-900 flex-1 min-w-[70px]"
                                  />
                                  <input
                                    type="text"
                                    dir="ltr"
                                    value={String(v.price)}
                                    onChange={(e) => {
                                      const val = Number(
                                        normalizeArabicDigits(e.target.value)
                                      );
                                      if (Number.isFinite(val) && val >= 0) {
                                        handleUpdateVariant(p.id, v.id, {
                                          price: val,
                                        });
                                      }
                                    }}
                                    aria-label="سعر الحجم"
                                    className="h-7 w-16 px-1.5 rounded border border-slate-200 font-mono tabular-nums text-[11px] font-bold text-emerald-700"
                                  />
                                  <input
                                    type="text"
                                    dir="ltr"
                                    value={String(v.cost ?? 0)}
                                    onChange={(e) => {
                                      const val = Number(
                                        normalizeArabicDigits(e.target.value)
                                      );
                                      if (Number.isFinite(val) && val >= 0) {
                                        handleUpdateVariant(p.id, v.id, {
                                          cost: val,
                                        });
                                      }
                                    }}
                                    aria-label="تكلفة الحجم"
                                    title="التكلفة"
                                    className="h-7 w-14 px-1.5 rounded border border-slate-200 font-mono tabular-nums text-[11px] text-slate-600"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveVariant(p.id, v.id)
                                    }
                                    className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Modifiers Groups Read/Delete Summary */}
                        {p.modifiers && p.modifiers.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 pt-0.5">
                            <span className="font-bold text-slate-700">
                              الإضافات المستخرجة:
                            </span>
                            {p.modifiers.map((grp) => (
                              <span
                                key={grp.id}
                                className="inline-flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded px-2 py-0.5"
                              >
                                <span>
                                  {grp.name} ({grp.options.map((o) => `${o.name}${o.priceDelta > 0 ? ` +${o.priceDelta}` : ''}`).join(' · ')})
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRemoveModifierGroup(p.id, grp.id)
                                  }
                                  className="text-rose-600 hover:text-rose-800 cursor-pointer"
                                  title="إزالة مجموعة الإضافات"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right / Reference Pane: Uploaded Image/PDF Cross-Check Viewer */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-3 lg:sticky lg:top-24">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <span className="text-xs font-extrabold text-slate-900">
                  معاينة المنيو الأصلي للمقارنة
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))
                    }
                    className="h-7 w-7 rounded border border-slate-300 bg-white hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                    title="تصغير"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="text-[11px] font-mono tabular-nums px-1 text-slate-700">
                    {Math.round(previewZoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))
                    }
                    className="h-7 w-7 rounded border border-slate-300 bg-white hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                    title="تكبير"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {allUploadedPages.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {allUploadedPages.map((pg) => (
                    <button
                      key={pg.id}
                      type="button"
                      onClick={() => setPreviewPageId(pg.id)}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                        activePreviewPage?.id === pg.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {pg.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="h-[460px] overflow-auto rounded border border-slate-200 bg-white flex items-start justify-center p-2">
                {activePreviewPage ? (
                  activePreviewPage.mimeType.startsWith('image/') ? (
                    <img
                      src={activePreviewPage.dataUrl}
                      alt={activePreviewPage.label}
                      referrerPolicy="no-referrer"
                      style={{
                        transform: `scale(${previewZoom})`,
                        transformOrigin: 'top center',
                      }}
                      className="max-w-full transition-transform"
                    />
                  ) : (
                    <iframe
                      src={activePreviewPage.dataUrl}
                      title={activePreviewPage.fileName}
                      className="w-full h-full border-0 rounded bg-white"
                    />
                  )
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400 text-center px-4">
                    ارفع صورة الوجه أو الظهر لعرضها هنا أثناء مراجعة الأسعار.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
