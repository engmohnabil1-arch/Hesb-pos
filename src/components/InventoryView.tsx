import React, { useState, useRef } from 'react';
import {
  Plus,
  Minus,
  Search,
  Boxes,
  AlertTriangle,
  ArrowUpDown,
  Check,
  Send,
  Scale,
  Upload,
  Edit3,
  Package,
  X,
  ClipboardCheck,
  RotateCcw,
  FileSpreadsheet,
  Barcode,
  Printer,
  Download,
  Database,
  Layers,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Product,
  Currency,
  Dialect,
  Branch,
  BOMRecipe,
  BusinessActivityMode,
  DynamicMenuCategory,
} from '../types';
import { formatCurrency } from '../utils/formatters';
import {
  downloadMenuCsvTemplate,
  exportProductsToCsv,
  parseProductsFromCsv,
  downloadFullSystemBackup,
} from '../utils/dataImportExport';
import {
  HesbaMenuCatalogPackage,
  parseHesbaMenuPackage,
  resolveResolvedCategories,
  getProductPriceSummary,
} from '../utils/menuCatalogPackage';
import { RecipesBomView } from './RecipesBomView';
import { ProductFormModal } from './ProductFormModal';

interface InventoryViewProps {
  products: Product[];
  customCategories?: DynamicMenuCategory[];
  recipes: BOMRecipe[];
  branches: Branch[];
  currentBranch: Branch;
  currency: Currency;
  dialect: Dialect;
  businessType?: BusinessActivityMode;
  onUpdateProductStock: (productId: string, newStock: number) => void;
  onAddProduct: (product: Product) => void;
  onEditProduct?: (product: Product) => void;
  onBulkUpdateProducts?: (updatedProducts: Product[]) => void;
  onImportMenuPackage?: (pkg: HesbaMenuCatalogPackage, mode: 'replace' | 'merge') => void;
  onAddRecipe: (recipe: BOMRecipe) => void;
  onDeleteRecipe?: (recipeId: string) => void;
  onSyncRecipeCostToProduct?: (
    productId: string,
    newCost: number,
    newPrice?: number
  ) => void;
  onOpenCloudModal?: () => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  products,
  customCategories = [],
  recipes,
  branches,
  currentBranch,
  currency,
  dialect,
  businessType = 'restaurant_cafe',
  onUpdateProductStock,
  onAddProduct,
  onEditProduct,
  onBulkUpdateProducts,
  onImportMenuPackage,
  onAddRecipe,
  onDeleteRecipe,
  onSyncRecipeCostToProduct,
  onOpenCloudModal,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<
    'products' | 'stocktake' | 'recipes' | 'transfer' | 'wastage'
  >('products');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [imgErrorIds, setImgErrorIds] = useState<Record<string, boolean>>({});

  // Daily Wastage & Spoilage Log State (إذن الهالك والتالف اليومي)
  const [wasteProductId, setWasteProductId] = useState<string>(products[0]?.id || '');
  const [wasteQty, setWasteQty] = useState<number>(1);
  const [wasteReason, setWasteReason] = useState<string>('انتهاء صلاحية / تلف طبيعي');
  const [wasteReportedBy, setWasteReportedBy] = useState<string>('مسؤول الوردية / الشيف');
  const [wasteNotes, setWasteNotes] = useState<string>('');
  const [wasteSavedBanner, setWasteSavedBanner] = useState<string | null>(null);
  const [wastageHistory, setWastageHistory] = useState<
    {
      id: string;
      voucherNo: string;
      date: string;
      productName: string;
      sku: string;
      quantity: number;
      unit: string;
      unitCost: number;
      totalLoss: number;
      reason: string;
      reportedBy: string;
      notes: string;
    }[]
  >(() => {
    try {
      const saved = localStorage.getItem(`hisba_inventory_wastage_v2_${businessType}`);
      if (saved) return JSON.parse(saved);
    } catch (_e) {}
    return [
      {
        id: 'wst-101',
        voucherNo: 'WST-2026-01',
        date: new Date().toLocaleDateString('ar-EG'),
        productName: products[0]?.nameEg || 'صنف أساسي',
        sku: products[0]?.sku || 'SKU-101',
        quantity: 2,
        unit: products[0]?.unit || 'قطعة',
        unitCost: products[0]?.cost || 45,
        totalLoss: (products[0]?.cost || 45) * 2,
        reason:
          businessType === 'produce_market'
            ? 'فرز يومي واستبعاد ثمار تالفة'
            : businessType === 'beauty_salon'
            ? 'استهلاك داخلي بالمغسلة والصبغة'
            : 'تلف أثناء التشغيل اليومي',
        reportedBy: 'مسؤول الفرع والمخزن',
        notes: 'تم استبعاده من البيع وخصمه من الرصيد الفعلي',
      },
    ];
  });

  const handleRecordWastageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetProd = products.find((p) => p.id === wasteProductId) || products[0];
    if (!targetProd || wasteQty <= 0) return;

    const newStock = Math.max(0, Number((targetProd.stock - wasteQty).toFixed(2)));
    onUpdateProductStock(targetProd.id, newStock);

    const lossAmount = Number((wasteQty * targetProd.cost).toFixed(2));
    const entry = {
      id: `wst-${Date.now()}`,
      voucherNo: `WST-2026-${Math.floor(100 + Math.random() * 900)}`,
      date:
        new Date().toLocaleDateString('ar-EG') +
        ' · ' +
        new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      productName: targetProd.nameEg,
      sku: targetProd.sku,
      quantity: wasteQty,
      unit: targetProd.unit,
      unitCost: targetProd.cost,
      totalLoss: lossAmount,
      reason: wasteReason,
      reportedBy: wasteReportedBy || 'مسؤول الفرع',
      notes: wasteNotes || 'إذن إعدام هالك معتمد',
    };

    const nextHistory = [entry, ...wastageHistory];
    setWastageHistory(nextHistory);
    try {
      localStorage.setItem(`hisba_inventory_wastage_v2_${businessType}`, JSON.stringify(nextHistory));
    } catch (_e) {}

    setWasteSavedBanner(
      `تم تسجيل إذن هالك (${entry.voucherNo}) لصنف (${targetProd.nameEg}) وخصم (${wasteQty} ${targetProd.unit}) من الرصيد الفعلي`
    );
    setWasteQty(1);
    setWasteNotes('');
    setTimeout(() => setWasteSavedBanner(null), 4000);
  };

  // Physical Stocktake & Variance Audit State (الجرد الفعلي وكشف العجز والزيادة)
  const [physicalCounts, setPhysicalCounts] = useState<Record<string, number>>({});
  const [varianceReasons, setVarianceReasons] = useState<Record<string, string>>({});
  const [stocktakeSavedBanner, setStocktakeSavedBanner] = useState(false);

  // Stock Bin Card (كارت حركة الصنف التفصيلي) & Barcode Label Printer State
  const [binCardProduct, setBinCardProduct] = useState<Product | null>(null);
  const [barcodeLabelProduct, setBarcodeLabelProduct] = useState<Product | null>(null);
  const [labelSize, setLabelSize] = useState<'38x25' | '50x30'>('38x25');
  const [labelCopies, setLabelCopies] = useState<number>(10);
  const [labelExpiryDate, setLabelExpiryDate] = useState<string>('2027-03-30');
  const [labelFashionSize, setLabelFashionSize] = useState<string>('XL');
  const [labelFashionColor, setLabelFashionColor] = useState<string>('أسود ملكي');
  const [labelElectricalWarranty, setLabelElectricalWarranty] = useState<string>('ضمان 3 سنوات — أصلي');
  const [labelBookPublisher, setLabelBookPublisher] = useState<string>('طبعة 2026 المعتمدة');
  const [labelGymDuration, setLabelGymDuration] = useState<string>('عضوية صالحة 90 يوم');
  const [labelRoastLevel, setLabelRoastLevel] = useState<string>('تحميص وسط — محوج');
  const [labelProduceGrade, setLabelProduceGrade] = useState<string>('فرز أول طازج — إنتاج اليوم');
  const [labelSalonSpecialist, setLabelSalonSpecialist] = useState<string>('عناية احترافية — أصلي');
  const [labelPerfumeConc, setLabelPerfumeConc] = useState<string>('Extrait 35% — ثبات عالي');
  const [excelImportBanner, setExcelImportBanner] = useState<string | null>(null);
  const directCsvInputRef = useRef<HTMLInputElement | null>(null);
  const hesbaMenuInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingMenuImportPkg, setPendingMenuImportPkg] = useState<HesbaMenuCatalogPackage | null>(null);
  const [isPriceMatrixOpen, setIsPriceMatrixOpen] = useState<boolean>(false);
  const [matrixDraftProducts, setMatrixDraftProducts] = useState<Product[]>([]);
  const [matrixSearch, setMatrixSearch] = useState<string>('');
  const [matrixCategory, setMatrixCategory] = useState<string>('all');

  const handleHesbaMenuFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const rawText = String(ev.target?.result || '');
        const parsedRes = parseHesbaMenuPackage(rawText);
        if (parsedRes.ok === false || parsedRes.pkg.products.length === 0) {
          setExcelImportBanner(
            parsedRes.ok === false
              ? parsedRes.error
              : 'الملف المختار لا يحتوي على أصناف صالحة'
          );
          setTimeout(() => setExcelImportBanner(null), 4500);
          return;
        }
        setPendingMenuImportPkg(parsedRes.pkg);
      } catch (_err) {
        setExcelImportBanner('تعذر قراءة ملف المنيو (.hesbamenu) — تأكد من سلامة الملف');
        setTimeout(() => setExcelImportBanner(null), 4500);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const openBulkPriceMatrix = () => {
    setMatrixDraftProducts(products.map((p) => ({
      ...p,
      variants: p.variants ? p.variants.map((v) => ({ ...v })) : undefined,
    })));
    setMatrixSearch('');
    setMatrixCategory('all');
    setIsPriceMatrixOpen(true);
  };

  const handleSaveBulkPriceMatrix = () => {
    if (onBulkUpdateProducts) {
      onBulkUpdateProducts(
        matrixDraftProducts.map((p) => ({
          ...p,
          needsPriceReview: false,
        }))
      );
    } else if (onEditProduct) {
      matrixDraftProducts.forEach((p) => onEditProduct({ ...p, needsPriceReview: false }));
    }
    setIsPriceMatrixOpen(false);
    setExcelImportBanner(`تم حفظ تحديثات الأسعار والأرصدة الجماعية (${matrixDraftProducts.length} صنف) بنجاح`);
    setTimeout(() => setExcelImportBanner(null), 4000);
  };

  const handleDirectCsvImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || '');
      const { importedProducts, addedCount, updatedCount } = parseProductsFromCsv(
        text,
        products
      );
      if (addedCount === 0 && updatedCount === 0) {
        setExcelImportBanner('لم يتم العثور على أصناف صالحة بالملف — استخدم قالب إكسل النشاط');
        setTimeout(() => setExcelImportBanner(null), 4000);
        return;
      }
      const existingIds = new Set(products.map((p) => p.id));
      importedProducts.forEach((prod) => {
        if (existingIds.has(prod.id)) {
          if (onEditProduct) onEditProduct(prod);
        } else {
          onAddProduct(prod);
        }
      });
      setExcelImportBanner(
        `تم استيراد ملف الإكسل بنجاح: إضافة (${addedCount}) صنف جديد وتحديث (${updatedCount}) صنف`
      );
      setTimeout(() => setExcelImportBanner(null), 5000);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const isFashion = businessType === 'retail_fashion';
  const isSupermarket = businessType === 'supermarket';
  const isProduce = businessType === 'produce_market';
  const isSalon = businessType === 'beauty_salon';
  const isGym = businessType === 'gym_fitness';
  const isElectrical = businessType === 'electrical_hardware';
  const isBookstore = businessType === 'bookstore_stationary';
  const isPerfumery = businessType === 'perfumery';
  const isCoffeeMill = businessType === 'coffee_mill_only';
  const isCafe = businessType === 'cafe_only';
  const isPatisserie = businessType === 'patisserie_sweets';
  const showRecipesTab =
    businessType === 'restaurant_cafe' ||
    businessType === 'cafe_only' ||
    businessType === 'patisserie_sweets' ||
    businessType === 'both' ||
    businessType === 'coffee_mill_only';

  // Transfer state & Multi-Warehouse Transfer Vouchers Ledger
  const [transferSourceWarehouse, setTransferSourceWarehouse] = useState<string>(
    `مخزن ${currentBranch.name}`
  );
  const [transferTargetBranch, setTransferTargetBranch] = useState(
    branches[1]?.name || 'المخزن الرئيسي المركزي (العبور)'
  );
  const [transferProductId, setTransferProductId] = useState(products[0]?.id || '');
  const [transferQty, setTransferQty] = useState<number>(5);
  const [transferDriverName, setTransferDriverName] = useState<string>('كابتن محمود عبد الفتاح');
  const [transferNotes, setTransferNotes] = useState<string>('تغذية رصيد صالة العرض من المخزن');
  const [transferSuccess, setTransferSuccess] = useState(false);
  const [transferError, setTransferError] = useState<string>('');
  const [printableTransferSlip, setPrintableTransferSlip] = useState<{
    id: string;
    slipNumber: string;
    sourceWarehouse: string;
    targetWarehouse: string;
    productName: string;
    sku: string;
    quantity: number;
    unit: string;
    unitCost: number;
    driverName: string;
    notes: string;
    date: string;
  } | null>(null);

  const [transferHistory, setTransferHistory] = useState<
    {
      id: string;
      slipNumber: string;
      sourceWarehouse: string;
      targetWarehouse: string;
      productName: string;
      sku: string;
      quantity: number;
      unit: string;
      unitCost: number;
      driverName: string;
      notes: string;
      date: string;
    }[]
  >(() => {
    try {
      const raw = localStorage.getItem(`hisba_stock_transfers_v2_${businessType}`);
      if (raw) return JSON.parse(raw);
    } catch (_e) {}
    return [
      {
        id: 'trf-101',
        slipNumber: 'TRF-2026-301',
        sourceWarehouse: 'المخزن الرئيسي المركزي',
        targetWarehouse: currentBranch.name,
        productName: products[0]?.nameEg || 'صنف أساسي',
        sku: products[0]?.sku || 'SKU-101',
        quantity: 12,
        unit: products[0]?.unit || 'قطعة',
        unitCost: products[0]?.cost || 65,
        driverName: 'كابتن محمود عبد الفتاح',
        notes: 'توريد أسبوعي لصالة البيع',
        date: '2026-09-27 · 01:15 م',
      },
    ];
  });

  const legacyCategoryLabelsMap: Record<string, string> = React.useMemo(
    () => ({
      specialty_beans: isPatisserie
        ? 'شرقي بالوزن وسمن بلدي'
        : isProduce
        ? 'خضروات يومية طازجة'
        : isSalon
        ? 'قص وتصفيف واستشوار'
        : isGym
        ? 'باقات واشتراكات العضوية'
        : isElectrical
        ? 'أسلاك وكابلات'
        : isBookstore
        ? 'كتب ومناهج'
        : isPerfumery
        ? 'عطور تركيب'
        : isCoffeeMill
        ? 'بن محمص وتوليفات'
        : isFashion
        ? 'رجالي وكاجوال'
        : isSupermarket
        ? 'بقالة وسلع أساسية'
        : isCafe
        ? 'مخبوزات وكرواسون'
        : 'مشويات وأطباق رئيسية',
      espresso_drinks: isPatisserie
        ? 'تورت وجاتوهات وغربي'
        : isProduce
        ? 'فواكه الموسم والمانجو'
        : isSalon
        ? 'تنظيف بشرة وبروتين وصبغات'
        : isGym
        ? 'تدريب PT ومكملات'
        : isElectrical
        ? 'إضاءة ليد وكشافات'
        : isBookstore
        ? 'تصوير وطباعة'
        : isPerfumery
        ? 'دهن عود ومسك أصلي'
        : isCoffeeMill
        ? 'مشروبات تذوق'
        : isFashion
        ? 'حريمي وفساتين'
        : isSupermarket
        ? 'ألبان ومجمدات'
        : isCafe
        ? 'قهوة ومشروبات ساخنة'
        : 'برجر وساندوتشات',
      cold_signature: isPatisserie
        ? 'كحك وبسكويت وعلب مواسم'
        : isProduce
        ? 'خضار مجهز ومقور'
        : isSalon
        ? 'صبغات وبروتين وعناية'
        : isGym
        ? 'مشروبات طاقة ومكملات'
        : isElectrical
        ? 'شفاطات وتركيبات'
        : isBookstore
        ? 'أدوات هندسية وفنية'
        : isPerfumery
        ? 'زيوت عطرية خام'
        : isCoffeeMill
        ? 'حبهان وتوابل'
        : isFashion
        ? 'بناطيل وجينز'
        : isSupermarket
        ? 'عصائر ومشروبات'
        : isCafe
        ? 'آيس كوفي وبارد'
        : 'عصائر ومشروبات باردة',
      pastries: isPatisserie
        ? 'كرواسون ومخبوزات وساليزون'
        : isProduce
        ? 'ورقيات وخضرة محشي وسلطة'
        : isSalon
        ? 'باقات العريس والعروسة والميكب'
        : isGym
        ? 'حصص يومية وInBody'
        : isElectrical
        ? 'مفاتيح وبرايز'
        : isBookstore
        ? 'كشاكيل وأقلام'
        : isPerfumery
        ? 'بخور ومعطرات'
        : isCoffeeMill
        ? 'تمور ومكسرات وضيافة'
        : isFashion
        ? 'أحذية وشنط'
        : isSupermarket
        ? 'سناكس وحلويات ومخبوزات'
        : isCafe
        ? 'وافل وتشيز كيك'
        : 'حلويات شرقية وغربية',
      gear: isPatisserie
        ? 'بولات جيلاتو وإضافات وحفلات'
        : isProduce
        ? 'تمور وبوكسات وشنط التوفير'
        : isSalon
        ? 'سيروم وواكس وعناية منزلية'
        : isGym
        ? 'إكسسوارات ومستلزمات رياضية'
        : isElectrical
        ? 'عدد ومعدات كهربائية'
        : isBookstore
        ? 'شنط وآلات حاسبة'
        : isPerfumery
        ? 'زجاجات وعلب هدايا'
        : isCoffeeMill
        ? 'كنك ومطاحن وفلاتر'
        : isFashion
        ? 'إكسسوارات وأحزمة'
        : isSupermarket
        ? 'منظفات وعناية منزلية'
        : isCafe
        ? 'إضافات باريستا ومياه'
        : 'مقبلات وإضافات',
    }),
    [
      isPatisserie,
      isProduce,
      isSalon,
      isGym,
      isElectrical,
      isBookstore,
      isPerfumery,
      isCoffeeMill,
      isFashion,
      isSupermarket,
      isCafe,
    ]
  );

  const dynamicFilterCategories = React.useMemo(
    () => resolveResolvedCategories(products, legacyCategoryLabelsMap, customCategories),
    [products, legacyCategoryLabelsMap, customCategories]
  );

  // [P1] Memoized: was re-filtering every product on each render.
  const filteredProducts = React.useMemo(() => products.filter((p) => {
    const matchesSearch =
      p.nameEg.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.nameAr.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.barcode.includes(searchQuery);

    if (categoryFilter === 'all') return matchesSearch;
    return matchesSearch && p.category === categoryFilter;
  }), [products, searchQuery, categoryFilter]);

  // [P1] Bounded render window (analogue of limit(): 10k products used to be
  // mounted in full, 4 separate tables per render -> multi-second inventory page).
  const [visibleProductCount, setVisibleProductCount] = useState(100);
  React.useEffect(() => {
    setVisibleProductCount(100);
  }, [searchQuery, categoryFilter]);

  const openNewProductModal = () => {
    setEditingProductId(null);
    setShowAddProductModal(true);
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProductId(prod.id);
    setShowAddProductModal(true);
  };

  const handleTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    setTransferError('');
    const prod = products.find((p) => p.id === transferProductId);
    if (!prod || prod.stock < transferQty) {
      setTransferError('الكمية المطلوبة غير متوفرة بالكامل في مخزن هذا الفرع حالياً');
      return;
    }
    onUpdateProductStock(prod.id, prod.stock - transferQty);
    const newSlip = {
      id: `trf-${Date.now()}`,
      slipNumber: `TRF-2026-${Math.floor(100 + Math.random() * 900)}`,
      sourceWarehouse: transferSourceWarehouse,
      targetWarehouse: transferTargetBranch,
      productName: prod.nameEg,
      sku: prod.sku,
      quantity: Number(transferQty),
      unit: prod.unit,
      unitCost: prod.cost,
      driverName: transferDriverName || 'مسؤول الحركة المخزنية',
      notes: transferNotes || 'تحويل بضاعة معتمد بين المخازن',
      date:
        new Date().toLocaleDateString('ar-EG') +
        ' · ' +
        new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
    };
    const updated = [newSlip, ...transferHistory];
    setTransferHistory(updated);
    try {
      localStorage.setItem(`hisba_stock_transfers_v2_${businessType}`, JSON.stringify(updated));
    } catch (_e) {}
    setTransferSuccess(true);
    setPrintableTransferSlip(newSlip);
    setTimeout(() => setTransferSuccess(false), 3000);
  };

  return (
    <div className="space-y-5">
      {/* Sub Tabs & Action Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 gap-1 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap md:flex-wrap">
          <button
            onClick={() => setActiveSubTab('products')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeSubTab === 'products'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Boxes className="h-3.5 w-3.5" />
            <span className="tabular-nums">
              {isPatisserie
                ? `الأصناف والصواني والتورت والمخزن (${products.length})`
                : isProduce
                ? `الخضار والفاكهة والأقفاص والمخزن (${products.length})`
                : isSalon
                ? `خدمات الكوافير والصبغات والعناية (${products.length})`
                : isGym
                ? `باقات الاشتراكات والمكملات والمخزن (${products.length})`
                : isElectrical
                ? `الكابلات والإضاءة والعدد والمخزن (${products.length})`
                : isBookstore
                ? `الكتب والقرطاسية والورق والمخزن (${products.length})`
                : isPerfumery
                ? `الزيوت الخام والزجاجات والعطور (${products.length})`
                : isCoffeeMill
                ? `البن والتوليفات والتوابل والمخزن (${products.length})`
                : isFashion
                ? `الموديلات والمقاسات والمخزن (${products.length})`
                : isSupermarket
                ? `السلع والباركود والمخزن (${products.length})`
                : `الأصناف والمنيو والمخزن (${products.length})`}
            </span>
          </button>

          <button
            onClick={() => setActiveSubTab('stocktake')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeSubTab === 'stocktake'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span>الجرد الفعلي وكشف العجز والزيادة</span>
          </button>

          {showRecipesTab && (
            <button
              onClick={() => setActiveSubTab('recipes')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeSubTab === 'recipes'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Scale className="h-3.5 w-3.5" />
              <span className="tabular-nums">
                {isPatisserie
                  ? `الريسبي وعيارات الصواني والتورت (${recipes.length})`
                  : `الريسبي وتكلفة الوجبات والمشروبات (${recipes.length})`}
              </span>
            </button>
          )}

          <button
            onClick={() => setActiveSubTab('transfer')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeSubTab === 'transfer'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            <span>تحويل بضاعة بين الفروع</span>
          </button>

          <button
            onClick={() => setActiveSubTab('wastage')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeSubTab === 'wastage'
                ? 'bg-rose-600 text-white'
                : 'text-rose-700 hover:bg-rose-50'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span className="tabular-nums">إذن الهالك والتالف اليومي ({wastageHistory.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => downloadMenuCsvTemplate(businessType)}
            className="flex items-center gap-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            title="تحميل نموذج إكسل فارغ مخصص لنشاطك لملء الأصناف والأسعار"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            <span>قالب إكسل</span>
          </button>

          <button
            type="button"
            onClick={() => directCsvInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            title="رفع ملف إكسل (CSV) لإضافة أو تحديث الأصناف دفعة واحدة"
          >
            <Upload className="h-3.5 w-3.5 text-emerald-600" />
            <span>استيراد Excel</span>
          </button>
          <input
            ref={directCsvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleDirectCsvImport}
            className="hidden"
          />

          {onImportMenuPackage && (
            <>
              <button
                type="button"
                onClick={() => hesbaMenuInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-lg bg-white hover:bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                title="استيراد ملف باقة منيو جاهز (.hesbamenu) مع الأقسام والأحجام والأسعار"
              >
                <Layers className="h-3.5 w-3.5 text-emerald-600" />
                <span>استيراد منيو (.hesbamenu)</span>
              </button>
              <input
                ref={hesbaMenuInputRef}
                type="file"
                accept=".hesbamenu,.json"
                onChange={handleHesbaMenuFileSelect}
                className="hidden"
              />
            </>
          )}

          {activeSubTab === 'products' && (
            <button
              type="button"
              onClick={openBulkPriceMatrix}
              disabled={products.length === 0}
              className="flex items-center gap-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 px-3 py-2 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              title="تعديل أسعار البيع والتكلفة والأرصدة والأحجام جماعياً بدون إنترنت"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-700" />
              <span>محرر الأسعار السريع</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => exportProductsToCsv(products, businessType)}
            className="flex items-center gap-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-slate-500" />
            <span>تصدير جرد</span>
          </button>

          <button
            type="button"
            onClick={() => {
              downloadFullSystemBackup({
                businessType,
                branch: currentBranch.name,
              });
              setExcelImportBanner('تم تحميل ملف النسخة الاحتياطية الشاملة للنظام (.json) بنجاح');
              setTimeout(() => setExcelImportBanner(null), 4000);
            }}
            className="flex items-center gap-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            title="حفظ نسخة احتياطية كاملة لجميع بيانات النظام في ملف واحد"
          >
            <Database className="h-3.5 w-3.5 text-slate-500" />
            <span>نسخة احتياطية</span>
          </button>

          {onOpenCloudModal && (
            <button
              type="button"
              onClick={onOpenCloudModal}
              className="flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
              <span>المزامنة والاستعادة</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (products[0]) {
                setBarcodeLabelProduct(products[0]);
              }
            }}
            disabled={products.length === 0}
            className="flex items-center gap-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            title="فتح استوديو طباعة ملصقات الباركود والتسعير الحراري (40×25 مم)"
          >
            <Barcode className="h-3.5 w-3.5 text-slate-600" />
            <span>طباعة ستيكر باركود</span>
          </button>

          {activeSubTab === 'products' && (
            <button
              onClick={openNewProductModal}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>
                {isPatisserie
                  ? 'إضافة صنف حلواني أو تورتة'
                  : isProduce
                  ? 'إضافة صنف خضار أو فاكهة'
                  : isSalon
                  ? 'إضافة خدمة تجميل أو منتج'
                  : isPerfumery
                  ? 'إضافة عطر أو زيت خام'
                  : isGym
                  ? 'إضافة باقة اشتراك أو مكمل'
                  : isElectrical
                  ? 'إضافة صنف كابلات أو عدد'
                  : isBookstore
                  ? 'إضافة كتاب أو صنف مكتبي'
                  : isFashion
                  ? 'إضافة موديل أو قطعة جديدة'
                  : 'إضافة صنف جديد للمخزون'}
              </span>
            </button>
          )}
        </div>
      </div>

      {excelImportBanner && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{excelImportBanner}</span>
          </span>
          <button
            type="button"
            onClick={() => setExcelImportBanner(null)}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Tab 1: Products and Stock List */}
      {activeSubTab === 'products' && (
        <div className="space-y-4">
          {/* Search & Main Category Filter Bar */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap md:flex-wrap pb-1 md:pb-0">
              {dynamicFilterCategories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer ${
                    categoryFilter === cat.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      categoryFilter === cat.id ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    ({cat.count})
                  </span>
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72 shrink-0">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث بالاسم أو الباركود..."
                className="w-full rounded-lg bg-white border border-slate-200 pr-9 pl-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-slate-400"
              />
            </div>
          </div>

          {/* Inventory Ledger Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 bg-slate-50 font-semibold">
                  <th className="p-3.5">الصورة واسم الصنف</th>
                  <th className="p-3.5">القسم والوحدة</th>
                  <th className="p-3.5">سعر البيع</th>
                  <th className="p-3.5">التكلفة</th>
                  <th className="p-3.5">حالة المخزون</th>
                  <th className="p-3.5 text-center">تعديل الرصيد</th>
                  <th className="p-3.5 text-center">بيانات الصنف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800">
                {filteredProducts.slice(0, visibleProductCount).map((p) => {
                  const isLow = p.stock <= p.lowStockThreshold;
                  const showImgFallback = !p.imageUrl || imgErrorIds[p.id];
                  const categoryBadge = isPatisserie
                    ? p.category === 'specialty_beans'
                      ? 'شرقي بالوزن وسمن بلدي'
                      : p.category === 'espresso_drinks'
                      ? 'تورت وجاتوهات وغربي'
                      : p.category === 'cold_signature'
                      ? 'كحك وبسكويت وعلب مواسم'
                      : p.category === 'pastries'
                      ? 'كرواسون ومخبوزات وساليزون'
                      : 'بولات جيلاتو وإضافات وحفلات'
                    : isProduce
                    ? p.category === 'specialty_beans'
                      ? 'خضروات يومية طازجة'
                      : p.category === 'espresso_drinks'
                      ? 'فواكه الموسم والمانجو'
                      : p.category === 'cold_signature'
                      ? 'خضار مجهز ومقور للطبخ'
                      : p.category === 'pastries'
                      ? 'ورقيات وخضرة طازجة'
                      : 'تمور وبوكسات التوفير'
                    : isSalon
                    ? p.category === 'specialty_beans'
                      ? 'قص وتصفيف واستشوار'
                      : p.category === 'espresso_drinks'
                      ? 'عناية بالبشرة والأظافر'
                      : p.category === 'cold_signature'
                      ? 'بروتين وفيلر وصبغات'
                      : p.category === 'pastries'
                      ? 'باقات العريس والعروسة'
                      : 'سيروم ومنتجات عناية'
                    : isPerfumery
                    ? p.category === 'specialty_beans'
                      ? 'عطور تركيب فاخرة'
                      : p.category === 'espresso_drinks'
                      ? 'دهن عود ومسك أصلي'
                      : p.category === 'cold_signature'
                      ? 'زيوت عطرية خام'
                      : p.category === 'pastries'
                      ? 'بخور ومعطرات'
                      : 'زجاجات وعلب هدايا'
                    : isGym
                    ? p.category === 'specialty_beans'
                      ? 'باقات العضوية'
                      : p.category === 'espresso_drinks'
                      ? 'تدريب شخصي PT'
                      : p.category === 'cold_signature'
                      ? 'مكملات وبروتين'
                      : p.category === 'pastries'
                      ? 'حصص وInBody'
                      : 'إكسسوارات رياضية'
                    : isElectrical
                    ? p.category === 'specialty_beans'
                      ? 'أسلاك وكابلات'
                      : p.category === 'espresso_drinks'
                      ? 'إضاءة ليد وكشافات'
                      : p.category === 'cold_signature'
                      ? 'شفاطات وتركيبات'
                      : p.category === 'pastries'
                      ? 'مفاتيح وبرايز'
                      : 'عدد ومعدات'
                    : isBookstore
                    ? p.category === 'specialty_beans'
                      ? 'كتب ومناهج'
                      : p.category === 'espresso_drinks'
                      ? 'تصوير وطباعة'
                      : p.category === 'cold_signature'
                      ? 'أدوات هندسية وفنية'
                      : p.category === 'pastries'
                      ? 'كشاكيل وأقلام'
                      : 'شنط وآلات حاسبة'
                    : isCoffeeMill
                    ? p.category === 'specialty_beans'
                      ? 'بن محمص وتوليفات'
                      : p.category === 'espresso_drinks'
                      ? 'مشروبات تذوق'
                      : p.category === 'cold_signature'
                      ? 'حبهان وتوابل'
                      : p.category === 'pastries'
                      ? 'تمور ومكسرات'
                      : 'معدات وكنك'
                    : isFashion
                    ? p.category === 'specialty_beans'
                      ? 'رجالي وكاجوال'
                      : p.category === 'espresso_drinks'
                      ? 'حريمي وفساتين'
                      : p.category === 'cold_signature'
                      ? 'بناطيل وجينز'
                      : p.category === 'pastries'
                      ? 'أحذية وشنط'
                      : 'إكسسوارات'
                    : isSupermarket
                    ? p.category === 'specialty_beans'
                      ? 'بقالة وتموين'
                      : p.category === 'espresso_drinks'
                      ? 'ألبان ومجمدات'
                      : p.category === 'cold_signature'
                      ? 'عصائر ومشروبات'
                      : p.category === 'pastries'
                      ? 'سناكس ومخبوزات'
                      : 'منظفات وعناية'
                    : isCafe
                    ? p.category === 'specialty_beans'
                      ? 'مخبوزات وفطار'
                      : p.category === 'espresso_drinks'
                      ? 'قهوة ومشروبات ساخنة'
                      : p.category === 'cold_signature'
                      ? 'آيس كوفي وسموزي'
                      : p.category === 'pastries'
                      ? 'وافل وتشيز كيك'
                      : 'آيس كريم وإضافات'
                    : p.category === 'specialty_beans'
                    ? 'مشويات وأطباق رئيسية'
                    : p.category === 'espresso_drinks'
                    ? 'برجر وساندوتشات'
                    : p.category === 'cold_signature'
                    ? 'عصائر ومشروبات'
                    : p.category === 'pastries'
                    ? 'حلويات'
                    : 'مقبلات وإضافات';

                  const resolvedCategoryLabel =
                    p.categoryNameAr ||
                    customCategories.find((c) => c.id === p.category)?.nameAr ||
                    categoryBadge;
                  const priceInfo = getProductPriceSummary(p);

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-3.5">
                        <div className="flex items-center gap-3">
                          {showImgFallback ? (
                            <div className="h-11 w-11 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 text-slate-400">
                              <Package className="h-5 w-5" />
                            </div>
                          ) : (
                            <img
                              src={p.imageUrl}
                              alt={p.nameEg}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setImgErrorIds((prev) => ({ ...prev, [p.id]: true }))
                              }
                              className="h-11 w-11 rounded-lg object-cover bg-slate-100 border border-slate-200 shrink-0"
                            />
                          )}
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-slate-900 text-xs sm:text-sm">
                                {p.nameEg}
                              </span>
                              {p.needsPriceReview && (
                                <span
                                  className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold"
                                  title={p.reviewNote || 'السعر مستخرج آلياً ويُنصح بمراجعته'}
                                >
                                  مراجعة السعر
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                              {p.sku} · {p.barcode}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5">
                        <div className="text-[11px] font-semibold text-slate-800">
                          {resolvedCategoryLabel}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          الوحدة: <span className="font-semibold text-slate-700">{p.unit}</span>
                          {priceInfo.hasVariants && (
                            <span className="mr-1.5 text-emerald-700 font-bold">
                              · {p.variants?.length} أحجام
                            </span>
                          )}
                        </div>
                        {p.availableSizes && p.availableSizes.length > 0 && (
                          <div className="text-[10px] text-amber-700 font-medium mt-0.5">
                            المقاسات: {p.availableSizes.join(' · ')}
                          </div>
                        )}
                        {p.availableColors && p.availableColors.length > 0 && (
                          <div className="text-[10px] text-slate-500">
                            الألوان: {p.availableColors.join('، ')}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5 font-bold font-mono tabular-nums text-slate-900 text-sm">
                        {priceInfo.hasVariants ? (
                          <div>
                            <div>
                              {priceInfo.minPrice === priceInfo.maxPrice
                                ? formatCurrency(priceInfo.minPrice, currency, dialect)
                                : `${formatCurrency(priceInfo.minPrice, currency, dialect)} – ${formatCurrency(priceInfo.maxPrice, currency, dialect)}`}
                            </div>
                            <div className="text-[10px] font-normal text-slate-500 truncate max-w-[140px]">
                              {p.variants?.map((v) => `${v.label}: ${v.price}`).join(' | ')}
                            </div>
                          </div>
                        ) : (
                          formatCurrency(p.price, currency, dialect)
                        )}
                      </td>
                      <td className="p-3.5 font-mono tabular-nums text-slate-600">
                        {formatCurrency(p.cost, currency, dialect)}
                      </td>
                      <td className="p-3.5">
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 border border-rose-200 whitespace-nowrap font-mono tabular-nums">
                            <AlertTriangle className="h-3 w-3" />
                            <span>منخفض ({p.stock})</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200 whitespace-nowrap font-mono tabular-nums">
                            <Check className="h-3 w-3" />
                            <span>متوفر ({p.stock})</span>
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-center">
                        <div className="inline-flex items-center gap-1 bg-slate-50 rounded-lg border border-slate-200 p-1">
                          <button
                            type="button"
                            onClick={() => onUpdateProductStock(p.id, Math.max(0, p.stock - 1))}
                            className="h-7 w-7 rounded-md bg-white border border-slate-200 text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 flex items-center justify-center transition-colors cursor-pointer"
                            title="نقص 1"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>

                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={p.stock}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              onUpdateProductStock(p.id, isNaN(val) ? 0 : Math.max(0, val));
                            }}
                            className="w-16 text-center bg-transparent font-mono tabular-nums font-bold text-slate-900 text-xs focus:outline-none rounded py-1"
                            title="اكتب أي كمية مباشرة"
                          />

                          <button
                            type="button"
                            onClick={() => onUpdateProductStock(p.id, p.stock + 1)}
                            className="h-7 w-7 rounded-md bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 flex items-center justify-center transition-colors cursor-pointer"
                            title="زود 1"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="p-3.5 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setBinCardProduct(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-[11px] whitespace-nowrap cursor-pointer transition-colors"
                            title="كارت حركة الصنف التفصيلي (وارد / منصرف / رصيد)"
                          >
                            <FileSpreadsheet className="h-3.5 w-3.5 text-slate-500" />
                            <span>كارت الصنف</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setBarcodeLabelProduct(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-[11px] whitespace-nowrap cursor-pointer transition-colors"
                            title="طباعة ملصقات باركود وتسعير حراري"
                          >
                            <Barcode className="h-3.5 w-3.5 text-slate-500" />
                            <span>باركود</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditProductModal(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-[11px] whitespace-nowrap cursor-pointer transition-colors"
                          >
                            <Edit3 className="h-3.5 w-3.5 text-slate-500" />
                            <span>تعديل</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filteredProducts.length > visibleProductCount && (
              <div className="flex items-center justify-center gap-3 p-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setVisibleProductCount((c) => c + 200)}
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold text-xs hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  عرض المزيد ({filteredProducts.length - visibleProductCount} صنف متبقٍ)
                </button>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  معروض {Math.min(visibleProductCount, filteredProducts.length)} من {filteredProducts.length}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 1.5: Physical Stocktake & Variance Audit Report (الجرد الفعلي وكشف العجز والزيادة) */}
      {activeSubTab === 'stocktake' && (() => {
        const rows = products.map((p) => {
          const actual =
            physicalCounts[p.id] !== undefined ? physicalCounts[p.id] : p.stock;
          const diffQty = Number((actual - p.stock).toFixed(2));
          const diffValue = Number((diffQty * p.cost).toFixed(2));
          return {
            product: p,
            bookStock: p.stock,
            actualStock: actual,
            diffQty,
            diffValue,
            reason: varianceReasons[p.id] || 'هدر تشغيل طبيعي',
          };
        });

        const shortageRows = rows.filter((r) => r.diffQty < 0);
        const surplusRows = rows.filter((r) => r.diffQty > 0);
        const totalShortageValue = Math.abs(
          shortageRows.reduce((s, r) => s + r.diffValue, 0)
        );
        const totalSurplusValue = surplusRows.reduce((s, r) => s + r.diffValue, 0);
        const netVarianceValue = Number(
          (totalSurplusValue - totalShortageValue).toFixed(2)
        );

        const handleCommitStocktake = () => {
          rows.forEach((r) => {
            if (r.diffQty !== 0) {
              onUpdateProductStock(r.product.id, Math.max(0, r.actualStock));
            }
          });
          setPhysicalCounts({});
          setStocktakeSavedBanner(true);
          setTimeout(() => setStocktakeSavedBanner(false), 4000);
        };

        return (
          <div className="space-y-4">
            {/* Top Summary & Action Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl bg-white border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">إجمالي الأصناف الخاضعة للجرد</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {rows.length} صنف
                </div>
                <div className="text-[11px] font-medium text-slate-500 mt-0.5 tabular-nums">
                  مطابق حالياً: {rows.length - shortageRows.length - surplusRows.length} صنف
                </div>
              </div>

              <div className="rounded-xl bg-white border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">إجمالي العجز المكتشف (نواقص جرد)</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1">
                  -{formatCurrency(totalShortageValue, currency, dialect)}
                </div>
                <div className="text-[11px] font-semibold text-rose-700 mt-0.5 tabular-nums">
                  عدد الأصناف التي بها عجز: {shortageRows.length} أصناف
                </div>
              </div>

              <div className="rounded-xl bg-white border border-slate-200 p-4">
                <div className="text-xs font-semibold text-slate-500">إجمالي الزيادة الفائضة بالجرد</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                  +{formatCurrency(totalSurplusValue, currency, dialect)}
                </div>
                <div className="text-[11px] font-semibold text-emerald-700 mt-0.5 tabular-nums">
                  عدد الأصناف التي بها فائض: {surplusRows.length} أصناف
                </div>
              </div>

              <div className="rounded-xl bg-white border border-slate-200 p-4 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-500">صافي الانحراف المالي للجرد</div>
                  <div
                    className={`text-xl font-bold font-mono tabular-nums mt-1 ${
                      netVarianceValue < 0
                        ? 'text-rose-700'
                        : netVarianceValue > 0
                        ? 'text-emerald-700'
                        : 'text-slate-900'
                    }`}
                  >
                    {netVarianceValue >= 0 ? '+' : ''}
                    {formatCurrency(netVarianceValue, currency, dialect)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setPhysicalCounts({})}
                    className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-[11px] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>إعادة ضبط</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCommitStocktake}
                    className="flex-1 py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>اعتماد الجرد وتحديث المخزن</span>
                  </button>
                </div>
              </div>
            </div>

            {stocktakeSavedBanner && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-700 shrink-0" />
                <span>
                  تم اعتماد محضر الجرد الفعلي وتحديث كافة أرصدة الأصناف في المخزن بنجاح!
                </span>
              </div>
            )}

            {/* Stocktake Audit Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600 bg-slate-50 font-semibold">
                    <th className="p-3.5">الصنف والكود</th>
                    <th className="p-3.5">تكلفة الوحدة</th>
                    <th className="p-3.5 text-center">الرصيد الدفتري (بالنظام)</th>
                    <th className="p-3.5 text-center">الجرد الفعلي (على الرف)</th>
                    <th className="p-3.5 text-center">كمية الفرق (عجز / زيادة)</th>
                    <th className="p-3.5 text-center">التكلفة المالية للفرق</th>
                    <th className="p-3.5">سبب الفروقات والتسوية</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-800">
                  {rows.map((r) => {
                    const isShortage = r.diffQty < 0;
                    const isSurplus = r.diffQty > 0;
                    return (
                      <tr
                        key={r.product.id}
                        className={
                          isShortage
                            ? 'bg-rose-50/40'
                            : isSurplus
                            ? 'bg-emerald-50/40'
                            : 'hover:bg-slate-50/80'
                        }
                      >
                        <td className="p-3.5">
                          <div className="font-semibold text-slate-900">{r.product.nameEg}</div>
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                            {r.product.sku} · الوحدة: {r.product.unit}
                          </div>
                        </td>
                        <td className="p-3.5 font-mono tabular-nums font-semibold text-slate-700">
                          {formatCurrency(r.product.cost, currency, dialect)}
                        </td>
                        <td className="p-3.5 text-center font-mono tabular-nums font-bold text-slate-900 text-sm">
                          {r.bookStock}
                        </td>
                        <td className="p-3.5 text-center">
                          <div className="inline-flex items-center gap-1 bg-slate-100 rounded-lg border border-slate-200 p-1">
                            <button
                              type="button"
                              onClick={() =>
                                setPhysicalCounts((prev) => ({
                                  ...prev,
                                  [r.product.id]: Math.max(0, r.actualStock - 1),
                                }))
                              }
                              className="h-7 w-7 rounded-md bg-white text-slate-700 hover:bg-rose-50 hover:text-rose-700 font-semibold flex items-center justify-center cursor-pointer transition-colors"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={r.actualStock}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                setPhysicalCounts((prev) => ({
                                  ...prev,
                                  [r.product.id]: isNaN(val) ? 0 : Math.max(0, val),
                                }));
                              }}
                              className="w-16 text-center bg-white rounded-md border border-slate-200 py-1 font-mono tabular-nums font-semibold text-slate-900 focus:outline-none focus:border-slate-400"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setPhysicalCounts((prev) => ({
                                  ...prev,
                                  [r.product.id]: r.actualStock + 1,
                                }))
                              }
                              className="h-7 w-7 rounded-md bg-white text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 font-semibold flex items-center justify-center cursor-pointer transition-colors"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="p-3.5 text-center">
                          {r.diffQty === 0 ? (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[11px] font-mono tabular-nums">
                              مطابق (0)
                            </span>
                          ) : isShortage ? (
                            <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 font-mono tabular-nums font-semibold text-xs">
                              عجز {r.diffQty}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 font-mono tabular-nums font-semibold text-xs">
                              زيادة +{r.diffQty}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 text-center font-mono tabular-nums font-semibold">
                          {r.diffValue === 0 ? (
                            <span className="text-slate-400">0.00</span>
                          ) : (
                            <span className={isShortage ? 'text-rose-700' : 'text-emerald-700'}>
                              {r.diffValue > 0 ? '+' : ''}
                              {formatCurrency(r.diffValue, currency, dialect)}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5">
                          <select
                            value={r.reason}
                            onChange={(e) =>
                              setVarianceReasons((prev) => ({
                                ...prev,
                                [r.product.id]: e.target.value,
                              }))
                            }
                            className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-800 focus:outline-none focus:border-slate-400"
                          >
                            <option value="هدر تشغيل طبيعي">هدر تشغيل طبيعي</option>
                            <option value="تلف أثناء التحضير أو التخزين">تلف أثناء التحضير أو التخزين</option>
                            <option value="خطأ في استلام فاتورة مورد">خطأ في استلام فاتورة مورد</option>
                            <option value="عجز غير مبرر (يُحمّل على الوردية)">عجز غير مبرر (يُحمّل على الوردية)</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* Tab 3: Recipes and BOM Costing */}
      {activeSubTab === 'recipes' && (
        <RecipesBomView
          recipes={recipes}
          products={products}
          currency={currency}
          dialect={dialect}
          onAddRecipe={onAddRecipe}
          onDeleteRecipe={onDeleteRecipe}
          onSyncRecipeCostToProduct={onSyncRecipeCostToProduct}
        />
      )}

      {/* Tab 4: Multi-Warehouse & Branch Stock Transfer System */}
      {activeSubTab === 'transfer' && (
        <div className="space-y-5">
          {/* Multi-Warehouse Overview Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <span className="text-[11px] font-semibold text-slate-500 block">
                المخزن الرئيسي المركزي (التموين)
              </span>
              <div className="text-base font-bold text-slate-900 mt-1">
                مخزن الإمداد والتوريدات العامة
              </div>
              <div className="text-xs text-emerald-700 font-semibold mt-1">
                متصل وجاهز للتحويل المباشر
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <span className="text-[11px] font-semibold text-slate-500 block">
                مخزن الفرع النشط حالياً
              </span>
              <div className="text-base font-bold text-slate-900 mt-1">
                {currentBranch.name}
              </div>
              <div className="text-xs text-slate-600 font-medium mt-1 tabular-nums">
                إجمالي الأصناف المسجلة: {products.length} صنف
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <span className="text-[11px] font-semibold text-slate-500 block">
                إجمالي أذون التحويل المخزني
              </span>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {transferHistory.length} إذن تحويل
              </div>
              <div className="text-xs text-slate-500 font-medium mt-1">
                موثقة بالسيريال وتوقيع المستلم
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Transfer Form (5 Cols) */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-200">
                <ArrowUpDown className="h-5 w-5 text-slate-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  إصدار إذن تحويل وصرف مخزني بين الفروع والمخازن
                </h3>
              </div>

              {transferSuccess && (
                <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-semibold">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>تم اعتماد إذن التحويل المخزني وخصم الكمية بنجاح!</span>
                </div>
              )}

              {transferError && (
                <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{transferError}</span>
                </div>
              )}

              <form onSubmit={handleTransfer} className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">
                      من مخزن / فرع (المصدر):
                    </label>
                    <select
                      value={transferSourceWarehouse}
                      onChange={(e) => setTransferSourceWarehouse(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-medium focus:outline-none focus:border-slate-400"
                    >
                      <option value={`مخزن ${currentBranch.name}`}>
                        مخزن {currentBranch.name}
                      </option>
                      <option value="المخزن الرئيسي المركزي">
                        المخزن الرئيسي المركزي
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">
                      إلى مخزن / فرع (المستلم):
                    </label>
                    <select
                      value={transferTargetBranch}
                      onChange={(e) => setTransferTargetBranch(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-medium focus:outline-none focus:border-slate-400"
                    >
                      {branches
                        .filter((b) => b.id !== currentBranch.id)
                        .map((b) => (
                          <option key={b.id} value={b.name}>
                            {b.name} ({b.city})
                          </option>
                        ))}
                      <option value="صالة العرض الرئيسية — الفرع الأول">
                        صالة العرض الرئيسية — الفرع الأول
                      </option>
                      <option value="المخزن الرئيسي المركزي (العبور)">
                        المخزن الرئيسي المركزي (العبور)
                      </option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">
                    الصنف المراد تحويله:
                  </label>
                  <select
                    value={transferProductId}
                    onChange={(e) => setTransferProductId(e.target.value)}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-medium focus:outline-none focus:border-slate-400"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nameEg} (الرصيد المتاح: {p.stock} {p.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">
                      الكمية المحولة:
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={transferQty}
                      onChange={(e) => setTransferQty(Number(e.target.value))}
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono tabular-nums font-semibold focus:outline-none focus:border-slate-400"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">
                      المندوب / مسؤول النقل:
                    </label>
                    <input
                      type="text"
                      value={transferDriverName}
                      onChange={(e) => setTransferDriverName(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">
                    ملاحظات إذن التحويل:
                  </label>
                  <input
                    type="text"
                    value={transferNotes}
                    onChange={(e) => setTransferNotes(e.target.value)}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-400"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full mt-2 flex items-center justify-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-800 py-3 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="h-4 w-4" />
                  <span>اعتماد إذن التحويل وطباعة المستند المخزني</span>
                </button>
              </form>
            </div>

            {/* Transfer Ledger Table (7 Cols) */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
              <div className="p-4 sm:p-5 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  سجل أذون التحويل والصرف المخزني بين الفروع ({transferHistory.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  جميع التحركات المخزنية الصادرة والواردة موثقة بالتاريخ والتكلفة
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                      <th className="p-3">رقم الإذن</th>
                      <th className="p-3">من / إلى</th>
                      <th className="p-3">الصنف والكمية</th>
                      <th className="p-3">قيمة البضاعة</th>
                      <th className="p-3">التاريخ</th>
                      <th className="p-3">طباعة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-800">
                    {transferHistory.map((slip) => (
                      <tr key={slip.id} className="hover:bg-slate-50/80">
                        <td className="p-3 font-mono tabular-nums font-semibold text-slate-900">
                          {slip.slipNumber}
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-slate-900">{slip.sourceWarehouse}</div>
                          <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                            إلى: {slip.targetWarehouse}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-slate-900">{slip.productName}</div>
                          <div className="font-mono tabular-nums text-[11px] text-slate-500">
                            الكمية: {slip.quantity} {slip.unit}
                          </div>
                        </td>
                        <td className="p-3 font-mono tabular-nums font-semibold text-slate-900">
                          {formatCurrency(slip.quantity * slip.unitCost, currency, dialect)}
                        </td>
                        <td className="p-3 font-mono tabular-nums text-[11px] text-slate-500">
                          {slip.date}
                        </td>
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => setPrintableTransferSlip(slip)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>طباعة</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Printable Stock Transfer Slip Modal */}
          {printableTransferSlip && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
              onClick={() => setPrintableTransferSlip(null)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="إذن تحويل مخزني"
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl text-xs space-y-4 max-h-[90vh] overflow-y-auto"
              >
                <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-1">
                  <div className="text-xs font-semibold text-slate-600">
                    إدارة المخازن والإمداد · حِسبة ERP
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    إذن تحويل وصرف مخزني بين الفروع
                  </h3>
                  <div className="font-mono tabular-nums text-slate-500">
                    رقم الإذن: {printableTransferSlip.slipNumber} · {printableTransferSlip.date}
                  </div>
                </div>

                <div className="divide-y divide-slate-100 border-y border-slate-200 text-xs">
                  <div className="flex justify-between py-2.5">
                    <span className="text-slate-600 font-medium">من مخزن (المصدر):</span>
                    <span className="font-semibold text-slate-900">
                      {printableTransferSlip.sourceWarehouse}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span className="text-slate-600 font-medium">إلى مخزن (المستلم):</span>
                    <span className="font-semibold text-slate-900">
                      {printableTransferSlip.targetWarehouse}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span className="text-slate-600 font-medium">الصنف المحول:</span>
                    <span className="font-semibold text-slate-900">
                      {printableTransferSlip.productName} ({printableTransferSlip.sku})
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span className="text-slate-600 font-medium">الكمية المحولة:</span>
                    <span className="font-mono tabular-nums font-bold text-base text-slate-900">
                      {printableTransferSlip.quantity} {printableTransferSlip.unit}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span className="text-slate-600 font-medium">مسؤول النقل:</span>
                    <span className="font-semibold text-slate-800">
                      {printableTransferSlip.driverName}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 text-center text-[11px] text-slate-600">
                  <div className="border-t border-slate-300 pt-1.5 font-semibold">أمين مخزن الصرف</div>
                  <div className="border-t border-slate-300 pt-1.5 font-semibold">مندوب النقل</div>
                  <div className="border-t border-slate-300 pt-1.5 font-semibold">أمين مخزن الاستلام</div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setPrintableTransferSlip(null)}
                    className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    إغلاق
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Printer className="h-4 w-4" />
                    <span>طباعة إذن التحويل</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 6: Daily Wastage & Spoilage Log (إذن الهالك والتالف اليومي) */}
      {activeSubTab === 'wastage' && (
        <div className="space-y-4">
          {wasteSavedBanner && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-900 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-700 shrink-0" />
                <span>{wasteSavedBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setWasteSavedBanner(null)}
                className="text-emerald-800 hover:text-emerald-950 p-1 rounded-md cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left Form: Record New Wastage Voucher */}
            <form
              onSubmit={handleRecordWastageSubmit}
              className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-3.5 text-xs"
            >
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200">
                <div className="h-9 w-9 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center shrink-0">
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    تسجيل إذن هالك / تالف مخزني جديد
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    يتم خصم الكمية التالفة فوراً من الرصيد الفعلي وتوثيق قيمتها المالية بالتكلفة
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  1. اختر الصنف التالف / الهالك:
                </label>
                <select
                  value={wasteProductId}
                  onChange={(e) => setWasteProductId(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-medium focus:outline-none focus:border-slate-400"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nameEg} — (المتاح: {p.stock} {p.unit} | التكلفة: {p.cost} ج.م)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    2. الكمية الهالكة:
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="any"
                    value={wasteQty}
                    onChange={(e) => setWasteQty(Math.max(0.1, Number(e.target.value) || 0))}
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono tabular-nums font-semibold focus:outline-none focus:border-slate-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    قيمة الخسارة بالتكلفة:
                  </label>
                  <div className="w-full rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-rose-700 font-mono tabular-nums font-bold">
                    {formatCurrency(
                      (products.find((p) => p.id === wasteProductId)?.cost || 0) * wasteQty,
                      currency,
                      dialect
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  3. سبب الهالك / الإعدام:
                </label>
                <select
                  value={wasteReason}
                  onChange={(e) => setWasteReason(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-medium focus:outline-none focus:border-slate-400"
                >
                  {isProduce ? (
                    <>
                      <option value="فرز يومي / ذبول طبيعي للخضار والفاكهة">
                        فرز يومي / ذبول طبيعي للخضار والفاكهة
                      </option>
                      <option value="تلف كراتين أو أقفاص أثناء النقل من الشادر">
                        تلف كراتين أو أقفاص أثناء النقل من الشادر
                      </option>
                      <option value="عجز ميزان وتصفية آخر القفص">
                        عجز ميزان وتصفية آخر القفص
                      </option>
                      <option value="تلف بسبب الحرارة أو التبريد">
                        تلف بسبب الحرارة أو التبريد
                      </option>
                    </>
                  ) : isSalon ? (
                    <>
                      <option value="استهلاك داخلي بالمغسلة والصبغة والبروتين">
                        استهلاك داخلي بالمغسلة والصبغة والبروتين
                      </option>
                      <option value="انتهاء صلاحية عبوة عناية أو أمبول">
                        انتهاء صلاحية عبوة عناية أو أمبول
                      </option>
                      <option value="كسر أو انسكاب عبوة صبغة / سيروم">
                        كسر أو انسكاب عبوة صبغة / سيروم
                      </option>
                    </>
                  ) : isPerfumery ? (
                    <>
                      <option value="كسر زجاجة عطر أو انسكاب زيت خام">
                        كسر زجاجة عطر أو انسكاب زيت خام
                      </option>
                      <option value="استهلاك عينات تجربة وتسترات للعملاء (Testers)">
                        استهلاك عينات تجربة وتسترات للعملاء (Testers)
                      </option>
                      <option value="تطاير أو تلف مضخة الاسبراي (البمب)">
                        تطاير أو تلف مضخة الاسبراي (البمب)
                      </option>
                    </>
                  ) : (
                    <>
                      <option value="انتهاء صلاحية / تلف طبيعي">انتهاء صلاحية / تلف طبيعي</option>
                      <option value="تلف أثناء التحضير في المطبخ أو البار">
                        تلف أثناء التحضير في المطبخ أو البار
                      </option>
                      <option value="كسر أو انسكاب عبوة">كسر أو انسكاب عبوة</option>
                      <option value="عيوب تخزين أو رطوبة">عيوب تخزين أو رطوبة</option>
                      <option value="مرتجع عميل غير صالح لإعادة البيع">
                        مرتجع عميل غير صالح لإعادة البيع
                      </option>
                    </>
                  )}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    المسؤول المبلغ:
                  </label>
                  <input
                    type="text"
                    value={wasteReportedBy}
                    onChange={(e) => setWasteReportedBy(e.target.value)}
                    placeholder="اسم الشيف أو مسؤول المخزن..."
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-medium focus:outline-none focus:border-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    ملاحظات إضافية:
                  </label>
                  <input
                    type="text"
                    value={wasteNotes}
                    onChange={(e) => setWasteNotes(e.target.value)}
                    placeholder="تفاصيل محضر الإعدام..."
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:border-slate-400"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                اعتماد إذن الهالك وخصم الرصيد الآن
              </button>
            </form>

            {/* Right Table: Wastage History Ledger */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 p-4 sm:p-5 border-b border-slate-200">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    سجل أذونات الهالك والتالف المعتمدة
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                    إجمالي تكلفة الهالك المسجل:{' '}
                    <strong className="font-mono tabular-nums text-rose-700">
                      {formatCurrency(
                        wastageHistory.reduce((s, w) => s + w.totalLoss, 0),
                        currency,
                        dialect
                      )}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="p-3">رقم الإذن</th>
                      <th className="p-3">الصنف والكمية</th>
                      <th className="p-3">سبب الهالك</th>
                      <th className="p-3">قيمة الخسارة</th>
                      <th className="p-3">التاريخ والمسؤول</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {wastageHistory.map((w) => (
                      <tr key={w.id} className="hover:bg-slate-50/80">
                        <td className="p-3 font-mono tabular-nums font-semibold text-slate-900">
                          {w.voucherNo}
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-slate-900">{w.productName}</div>
                          <div className="text-[11px] font-mono tabular-nums text-rose-700 font-semibold">
                            -{w.quantity} {w.unit}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="font-medium text-slate-800">{w.reason}</div>
                          {w.notes && (
                            <div className="text-[10px] text-slate-500">{w.notes}</div>
                          )}
                        </td>
                        <td className="p-3 font-mono tabular-nums font-semibold text-rose-700">
                          {formatCurrency(w.totalLoss, currency, dialect)}
                        </td>
                        <td className="p-3 text-[11px] text-slate-600">
                          <div className="font-semibold text-slate-800">{w.reportedBy}</div>
                          <div className="font-mono tabular-nums text-[10px] text-slate-500">{w.date}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Stock Bin Card Ledger (كارت حركة الصنف التفصيلي) */}
      {binCardProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
          onClick={() => setBinCardProduct(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="كارت حركة الصنف التفصيلي"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl text-xs space-y-4 my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    كارت حركة الصنف التفصيلي (Stock Bin Card) — {binCardProduct.nameEg}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium font-mono tabular-nums">
                    كود الصنف: {binCardProduct.sku} · الباركود: {binCardProduct.barcode} · وحدة القياس: {binCardProduct.unit}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBinCardProduct(null)}
                className="p-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 cursor-pointer transition-colors"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Bin Card Summary KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-white border border-slate-200 p-3">
                <span className="text-[11px] text-slate-500 font-semibold block">
                  الرصيد الدفتري الحالي
                </span>
                <span className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5 block">
                  {binCardProduct.stock} {binCardProduct.unit}
                </span>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-3">
                <span className="text-[11px] text-slate-500 font-semibold block">
                  متوسط التكلفة المرجح (WAC)
                </span>
                <span className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5 block">
                  {formatCurrency(binCardProduct.cost, currency, dialect)}
                </span>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-3">
                <span className="text-[11px] text-slate-500 font-semibold block">
                  سعر البيع الحالي
                </span>
                <span className="text-lg font-bold text-emerald-700 font-mono tabular-nums mt-0.5 block">
                  {formatCurrency(binCardProduct.price, currency, dialect)}
                </span>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-3">
                <span className="text-[11px] text-slate-500 font-semibold block">
                  تاريخ صلاحية الدفعة (FEFO)
                </span>
                <span className="text-sm font-bold text-emerald-700 font-mono tabular-nums mt-1 block">
                  2027-03-30 (صالحة)
                </span>
              </div>
            </div>

            {/* Chronological Ledger Table */}
            <div className="rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="p-2.5">التاريخ والوقت</th>
                    <th className="p-2.5">نوع الحركة</th>
                    <th className="p-2.5">رقم المستند</th>
                    <th className="p-2.5 text-emerald-700">وارد (+)</th>
                    <th className="p-2.5 text-rose-700">منصرف (-)</th>
                    <th className="p-2.5">الرصيد بعد الحركة</th>
                    <th className="p-2.5">المسؤول / البيان</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  <tr className="hover:bg-slate-50/80">
                    <td className="p-2.5 font-mono tabular-nums text-slate-600">2026-09-01 09:00</td>
                    <td className="p-2.5 font-semibold text-slate-800">رصيد أول المدة</td>
                    <td className="p-2.5 font-mono tabular-nums">OPEN-2026</td>
                    <td className="p-2.5 font-mono tabular-nums font-semibold text-emerald-700">
                      +{Math.max(10, binCardProduct.stock - 5)}
                    </td>
                    <td className="p-2.5 font-mono tabular-nums text-slate-400">0</td>
                    <td className="p-2.5 font-mono tabular-nums font-bold text-slate-900">
                      {Math.max(10, binCardProduct.stock - 5)}
                    </td>
                    <td className="p-2.5 text-slate-600">جرد افتتاحي معتمد</td>
                  </tr>
                  <tr className="hover:bg-slate-50/80">
                    <td className="p-2.5 font-mono tabular-nums text-slate-600">2026-09-18 14:20</td>
                    <td className="p-2.5 font-semibold text-emerald-700">إذن إضافة مشتريات (GRN)</td>
                    <td className="p-2.5 font-mono tabular-nums text-slate-900 font-semibold">GRN-2026-089</td>
                    <td className="p-2.5 font-mono tabular-nums font-semibold text-emerald-700">+15</td>
                    <td className="p-2.5 font-mono tabular-nums text-slate-400">0</td>
                    <td className="p-2.5 font-mono tabular-nums font-bold text-slate-900">
                      {Math.max(10, binCardProduct.stock - 5) + 15}
                    </td>
                    <td className="p-2.5 text-slate-600">توريد بضاعة من المورد المعتمد</td>
                  </tr>
                  <tr className="hover:bg-slate-50/80">
                    <td className="p-2.5 font-mono tabular-nums text-slate-600">2026-09-28 11:45</td>
                    <td className="p-2.5 font-semibold text-rose-700">منصرف مبيعات الكاشير</td>
                    <td className="p-2.5 font-mono tabular-nums">POS-DAILY</td>
                    <td className="p-2.5 font-mono tabular-nums text-slate-400">0</td>
                    <td className="p-2.5 font-mono tabular-nums font-semibold text-rose-700">-10</td>
                    <td className="p-2.5 font-mono tabular-nums font-bold text-slate-900">
                      {binCardProduct.stock}
                    </td>
                    <td className="p-2.5 text-slate-600">خصم آلي من فواتير نقطة البيع</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBinCardProduct(null)}
                className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة كارت الصنف</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Thermal Barcode Sticker Studio (طباعة ملصقات الباركود والتسعير حسب النشاط) */}
      {barcodeLabelProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
          onClick={() => setBarcodeLabelProduct(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="استوديو طباعة ستيكرات الباركود والتسعير الحراري"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl text-xs space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <Barcode className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    استوديو طباعة ستيكرات الباركود والتسعير الحراري (40×25 / 50×30 مم)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    مخصص لنشاط المنشأة ومتوافق مع طابعات الباركود الحرارية Xprinter / Zebra
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBarcodeLabelProduct(null)}
                className="p-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 cursor-pointer transition-colors"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Product Selector inside Barcode Studio */}
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                اختر الصنف المراد طباعة ستيكر الباركود له:
              </label>
              <select
                value={barcodeLabelProduct.id}
                onChange={(e) => {
                  const found = products.find((p) => p.id === e.target.value);
                  if (found) setBarcodeLabelProduct(found);
                }}
                className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 font-semibold text-slate-900 focus:outline-none focus:border-slate-400"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nameEg} — ({p.barcode}) — {p.price} ج.م
                  </option>
                ))}
              </select>
            </div>

            {/* Activity-Adapted Settings */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  مقاس الاستيكر:
                </label>
                <select
                  value={labelSize}
                  onChange={(e) => setLabelSize(e.target.value as any)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 font-medium focus:outline-none focus:border-slate-400"
                >
                  <option value="38x25">40 × 25 مم (قياسي)</option>
                  <option value="50x30">50 × 30 مم (كبير)</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  عدد الملصقات:
                </label>
                <input
                  type="number"
                  min="1"
                  max="200"
                  value={labelCopies}
                  onChange={(e) => setLabelCopies(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 font-mono tabular-nums font-semibold text-center focus:outline-none focus:border-slate-400"
                />
              </div>
              <div>
                {isFashion ? (
                  <>
                    <label className="block text-slate-700 font-semibold mb-1">
                      المقاس واللون:
                    </label>
                    <div className="flex gap-1">
                      <select
                        value={labelFashionSize}
                        onChange={(e) => setLabelFashionSize(e.target.value)}
                        className="w-16 rounded-lg bg-slate-50 border border-slate-200 p-2 font-mono tabular-nums font-semibold text-center focus:outline-none focus:border-slate-400"
                      >
                        {['S', 'M', 'L', 'XL', '2XL', '3XL', '40', '42', '44'].map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={labelFashionColor}
                        onChange={(e) => setLabelFashionColor(e.target.value)}
                        placeholder="اللون"
                        className="flex-1 min-w-0 rounded-lg bg-slate-50 border border-slate-200 p-2 font-medium text-[11px] focus:outline-none focus:border-slate-400"
                      />
                    </div>
                  </>
                ) : isElectrical ? (
                  <>
                    <label className="block text-slate-700 font-semibold mb-1">
                      بيان الضمان / الماركة:
                    </label>
                    <input
                      type="text"
                      value={labelElectricalWarranty}
                      onChange={(e) => setLabelElectricalWarranty(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 font-medium text-[11px] focus:outline-none focus:border-slate-400"
                    />
                  </>
                ) : isBookstore ? (
                  <>
                    <label className="block text-slate-700 font-semibold mb-1">
                      الطبعة / المرحلة الدراسية:
                    </label>
                    <input
                      type="text"
                      value={labelBookPublisher}
                      onChange={(e) => setLabelBookPublisher(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 font-medium text-[11px] focus:outline-none focus:border-slate-400"
                    />
                  </>
                ) : isGym ? (
                  <>
                    <label className="block text-slate-700 font-semibold mb-1">
                      صلاحية العضوية / الباقة:
                    </label>
                    <input
                      type="text"
                      value={labelGymDuration}
                      onChange={(e) => setLabelGymDuration(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 font-medium text-[11px] focus:outline-none focus:border-slate-400"
                    />
                  </>
                ) : isCoffeeMill ? (
                  <>
                    <label className="block text-slate-700 font-semibold mb-1">
                      درجة التحميص والطحن:
                    </label>
                    <input
                      type="text"
                      value={labelRoastLevel}
                      onChange={(e) => setLabelRoastLevel(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 font-medium text-[11px] focus:outline-none focus:border-slate-400"
                    />
                  </>
                ) : isProduce ? (
                  <>
                    <label className="block text-slate-700 font-semibold mb-1">
                      درجة الفرز / تاريخ القطف:
                    </label>
                    <input
                      type="text"
                      value={labelProduceGrade}
                      onChange={(e) => setLabelProduceGrade(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 font-medium text-[11px] focus:outline-none focus:border-slate-400"
                    />
                  </>
                ) : isSalon ? (
                  <>
                    <label className="block text-slate-700 font-semibold mb-1">
                      القسم / بيان الخدمة أو المنتج:
                    </label>
                    <input
                      type="text"
                      value={labelSalonSpecialist}
                      onChange={(e) => setLabelSalonSpecialist(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 font-medium text-[11px] focus:outline-none focus:border-slate-400"
                    />
                  </>
                ) : isPerfumery ? (
                  <>
                    <label className="block text-slate-700 font-semibold mb-1">
                      نسبة التركيز / الثبات:
                    </label>
                    <input
                      type="text"
                      value={labelPerfumeConc}
                      onChange={(e) => setLabelPerfumeConc(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 font-medium text-[11px] focus:outline-none focus:border-slate-400"
                    />
                  </>
                ) : (
                  <>
                    <label className="block text-slate-700 font-semibold mb-1">
                      تاريخ الصلاحية (EXP):
                    </label>
                    <input
                      type="date"
                      value={labelExpiryDate}
                      onChange={(e) => setLabelExpiryDate(e.target.value)}
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 font-mono tabular-nums text-[11px] focus:outline-none focus:border-slate-400"
                    />
                  </>
                )}
              </div>
            </div>

            {/* Live Thermal Sticker Preview */}
            <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 flex flex-col items-center justify-center">
              <div
                className={`bg-white border border-dashed border-slate-400 rounded-lg p-4 ${
                  labelSize === '50x30' ? 'w-80' : 'w-72'
                } text-center space-y-1.5`}
              >
                <div className="flex items-center justify-between text-[10px] font-bold text-slate-700 border-b border-slate-200 pb-1">
                  <span>{currentBranch.name}</span>
                  <span className="font-mono tabular-nums">{barcodeLabelProduct.sku}</span>
                </div>
                <div className="font-bold text-slate-900 text-sm truncate">
                  {barcodeLabelProduct.nameEg}
                </div>
                {/* Simulated Crisp Barcode Bars */}
                <div className="py-1 flex items-center justify-center gap-[2px] h-12 overflow-hidden">
                  {[2, 1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2].map(
                    (w, idx) => (
                      <div
                        key={idx}
                        className="bg-black h-full"
                        style={{ width: `${w * 2}px` }}
                      />
                    )
                  )}
                </div>
                <div className="font-mono tabular-nums font-semibold text-[11px] tracking-widest text-slate-800">
                  {barcodeLabelProduct.barcode}
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                  <span className="text-[10px] text-slate-700 font-semibold truncate max-w-[140px]">
                    {isFashion
                      ? `مقاس: ${labelFashionSize} · ${labelFashionColor}`
                      : isElectrical
                      ? labelElectricalWarranty
                      : isBookstore
                      ? labelBookPublisher
                      : isGym
                      ? labelGymDuration
                      : isCoffeeMill
                      ? labelRoastLevel
                      : isProduce
                      ? labelProduceGrade
                      : isSalon
                      ? labelSalonSpecialist
                      : isPerfumery
                      ? labelPerfumeConc
                      : `EXP: ${labelExpiryDate}`}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-base text-slate-900">
                    {barcodeLabelProduct.price.toFixed(2)} ج.م
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBarcodeLabelProduct(null)}
                className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => {
                  const extraMeta = isFashion
                    ? `مقاس: ${labelFashionSize} · ${labelFashionColor}`
                    : isElectrical
                    ? labelElectricalWarranty
                    : isBookstore
                    ? labelBookPublisher
                    : isGym
                    ? labelGymDuration
                    : isCoffeeMill
                    ? labelRoastLevel
                    : isProduce
                    ? labelProduceGrade
                    : isSalon
                    ? labelSalonSpecialist
                    : isPerfumery
                    ? labelPerfumeConc
                    : `EXP: ${labelExpiryDate}`;
                  const copiesCount = Math.max(1, Math.min(100, labelCopies || 1));
                  const widthMm = labelSize === '50x30' ? 50 : 38;
                  const heightMm = labelSize === '50x30' ? 30 : 25;

                  const barsHtml = [
                    2, 1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2,
                  ]
                    .map(
                      (w) =>
                        `<span style="display:inline-block;background:#000;height:28px;width:${
                          w * 1.6
                        }px;margin:0 0.8px;"></span>`
                    )
                    .join('');

                  const singleStickerHtml = `
                    <div class="sticker">
                      <div class="top-row">
                        <span>${currentBranch.name}</span>
                        <span class="mono">${barcodeLabelProduct.sku}</span>
                      </div>
                      <div class="prod-name">${barcodeLabelProduct.nameEg}</div>
                      <div class="bars">${barsHtml}</div>
                      <div class="barcode-num">${barcodeLabelProduct.barcode}</div>
                      <div class="bottom-row">
                        <span class="meta">${extraMeta}</span>
                        <span class="price">${barcodeLabelProduct.price.toFixed(2)} ج.م</span>
                      </div>
                    </div>
                  `;

                  const allStickersHtml = Array.from({ length: copiesCount })
                    .map(() => singleStickerHtml)
                    .join('');

                  const printDoc = `<!DOCTYPE html>
                    <html dir="rtl" lang="ar">
                    <head>
                      <meta charset="UTF-8" />
                      <style>
                        @page { size: ${widthMm}mm ${heightMm}mm; margin: 0; }
                        * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Cairo', Tahoma, sans-serif; }
                        body { background: #fff; }
                        .sticker {
                          width: ${widthMm}mm;
                          height: ${heightMm}mm;
                          padding: 1.5mm 2mm;
                          page-break-after: always;
                          display: flex;
                          flex-direction: column;
                          justify-content: space-between;
                          text-align: center;
                          overflow: hidden;
                        }
                        .top-row {
                          display: flex;
                          justify-content: space-between;
                          font-size: 7pt;
                          font-weight: 800;
                          border-bottom: 0.3mm solid #000;
                          padding-bottom: 0.5mm;
                        }
                        .prod-name {
                          font-size: 8.5pt;
                          font-weight: 900;
                          white-space: nowrap;
                          overflow: hidden;
                          text-overflow: ellipsis;
                        }
                        .bars {
                          display: flex;
                          justify-content: center;
                          align-items: center;
                          height: 8mm;
                          overflow: hidden;
                        }
                        .barcode-num {
                          font-family: monospace;
                          font-size: 7.5pt;
                          font-weight: 800;
                          letter-spacing: 1.5px;
                        }
                        .bottom-row {
                          display: flex;
                          justify-content: space-between;
                          align-items: center;
                          border-top: 0.3mm solid #000;
                          padding-top: 0.5mm;
                        }
                        .meta {
                          font-size: 6.5pt;
                          font-weight: 700;
                          max-width: 60%;
                          white-space: nowrap;
                          overflow: hidden;
                          text-overflow: ellipsis;
                        }
                        .price {
                          font-family: monospace;
                          font-size: 9pt;
                          font-weight: 900;
                        }
                      </style>
                    </head>
                    <body>${allStickersHtml}</body>
                    </html>`;

                  const iframe = document.createElement('iframe');
                  iframe.style.position = 'fixed';
                  iframe.style.right = '0';
                  iframe.style.bottom = '0';
                  iframe.style.width = '0';
                  iframe.style.height = '0';
                  iframe.style.border = '0';
                  document.body.appendChild(iframe);
                  const doc = iframe.contentWindow?.document;
                  if (doc) {
                    doc.open();
                    doc.write(printDoc);
                    doc.close();
                    setTimeout(() => {
                      iframe.contentWindow?.focus();
                      iframe.contentWindow?.print();
                      setTimeout(() => {
                        document.body.removeChild(iframe);
                      }, 1500);
                    }, 250);
                  }
                }}
                className="px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة ({labelCopies}) ملصق باركود حراري الآن</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Replace or Merge Confirmation for Imported .hesbamenu Package */}
      {pendingMenuImportPkg && onImportMenuPackage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setPendingMenuImportPkg(null)}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تأكيد استيراد باقة المنيو"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden text-xs"
          >
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  استيراد باقة المنيو ({pendingMenuImportPkg.storeName || 'منيو النشاط'})
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  تحتوي الباقة على{' '}
                  <strong className="font-mono">{pendingMenuImportPkg.categories.length}</strong> أقسام و{' '}
                  <strong className="font-mono">{pendingMenuImportPkg.products.length}</strong> صنف
                </p>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setPendingMenuImportPkg(null)}
                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-slate-700 leading-relaxed">
              <p>كيف تريد تطبيق هذا المنيو على الكاشير والمخزن؟</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onImportMenuPackage(pendingMenuImportPkg, 'replace');
                    setCategoryFilter('all');
                    setExcelImportBanner(
                      `تم استبدال الكتالوج بمنيو «${pendingMenuImportPkg.storeName || 'العميل'}» (${pendingMenuImportPkg.products.length} صنف / ${pendingMenuImportPkg.categories.length} أقسام)`
                    );
                    setPendingMenuImportPkg(null);
                    setTimeout(() => setExcelImportBanner(null), 5000);
                  }}
                  className="p-3.5 rounded-xl border border-slate-900 bg-slate-900 hover:bg-slate-800 text-white text-right space-y-1 cursor-pointer transition-colors"
                >
                  <div className="font-bold text-xs">استبدال المنيو بالكامل (موصى به للعميل الجديد)</div>
                  <div className="text-[11px] text-slate-300">
                    يمسح الأصناف الافتراضية ويعتمد أقسام وأصناف الباقة فقط
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onImportMenuPackage(pendingMenuImportPkg, 'merge');
                    setCategoryFilter('all');
                    setExcelImportBanner(
                      `تم دمج «${pendingMenuImportPkg.products.length}» صنف مع الكتالوج الحالي بنجاح`
                    );
                    setPendingMenuImportPkg(null);
                    setTimeout(() => setExcelImportBanner(null), 5000);
                  }}
                  className="p-3.5 rounded-xl border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 text-right space-y-1 cursor-pointer transition-colors"
                >
                  <div className="font-bold text-xs">دمج وتحديث الأصناف الحالية</div>
                  <div className="text-[11px] text-emerald-800">
                    يحافظ على الأصناف الموجودة ويضيف/يحدث أصناف الباقة
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Offline Bulk Quick Price & Stock Matrix Editor */}
      {isPriceMatrixOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-5"
          onClick={() => setIsPriceMatrixOpen(false)}
          dir="rtl"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="محرر الأسعار السريع"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden text-xs"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  محرر الأسعار والأرصدة السريع (تعديل جماعي فوري بدون إنترنت)
                </h3>
                <p className="text-[11px] text-slate-500">
                  عدّل سعر البيع والتكلفة والرصيد وأسعار الأحجام لأي صنف ثم اضغط حفظ التغييرات دفعة واحدة
                </p>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setIsPriceMatrixOpen(false)}
                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-slate-200 bg-white flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={matrixSearch}
                  onChange={(e) => setMatrixSearch(e.target.value)}
                  placeholder="ابحث بالاسم أو الكود داخل المحرر..."
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 pr-9 pl-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
              <select
                aria-label="تصفية الأقسام في محرر الأسعار"
                value={matrixCategory}
                onChange={(e) => setMatrixCategory(e.target.value)}
                className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
              >
                {dynamicFilterCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label} ({c.count})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              <table className="w-full text-right text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-100 text-slate-700 font-bold z-10">
                  <tr>
                    <th className="p-2.5 border-b border-slate-200">الصنف والقسم</th>
                    <th className="p-2.5 border-b border-slate-200 text-center w-28">سعر البيع</th>
                    <th className="p-2.5 border-b border-slate-200 text-center w-28">التكلفة</th>
                    <th className="p-2.5 border-b border-slate-200 text-center w-24">الرصيد</th>
                    <th className="p-2.5 border-b border-slate-200">أسعار الأحجام / الأوزان</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {matrixDraftProducts
                    .filter((p) => {
                      const q = matrixSearch.trim().toLowerCase();
                      const matchText =
                        !q ||
                        p.nameEg.toLowerCase().includes(q) ||
                        p.nameAr.toLowerCase().includes(q) ||
                        p.sku.toLowerCase().includes(q);
                      const matchCat =
                        matrixCategory === 'all' || p.category === matrixCategory;
                      return matchText && matchCat;
                    })
                    .slice(0, 200)
                    .map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="p-2.5">
                          <div className="font-bold text-slate-900">{item.nameEg}</div>
                          <div className="text-[10px] text-slate-500">
                            {item.categoryNameAr || item.category}
                          </div>
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            aria-label={`سعر ${item.nameEg}`}
                            value={item.price}
                            onChange={(e) => {
                              const nextPrice = Math.max(0, parseFloat(e.target.value) || 0);
                              setMatrixDraftProducts((prev) =>
                                prev.map((row) =>
                                  row.id === item.id ? { ...row, price: nextPrice } : row
                                )
                              );
                            }}
                            className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-center font-mono font-bold tabular-nums text-slate-900 focus:outline-none focus:border-slate-900"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            aria-label={`تكلفة ${item.nameEg}`}
                            value={item.cost}
                            onChange={(e) => {
                              const nextCost = Math.max(0, parseFloat(e.target.value) || 0);
                              setMatrixDraftProducts((prev) =>
                                prev.map((row) =>
                                  row.id === item.id ? { ...row, cost: nextCost } : row
                                )
                              );
                            }}
                            className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-center font-mono tabular-nums text-slate-700 focus:outline-none focus:border-slate-900"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            aria-label={`رصيد ${item.nameEg}`}
                            value={item.stock}
                            onChange={(e) => {
                              const nextStock = Math.max(0, parseFloat(e.target.value) || 0);
                              setMatrixDraftProducts((prev) =>
                                prev.map((row) =>
                                  row.id === item.id ? { ...row, stock: nextStock } : row
                                )
                              );
                            }}
                            className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-center font-mono tabular-nums text-emerald-700 font-bold focus:outline-none focus:border-slate-900"
                          />
                        </td>
                        <td className="p-2.5">
                          {item.variants && item.variants.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {item.variants.map((v, vIdx) => (
                                <label
                                  key={v.id || vIdx}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1"
                                >
                                  <span className="text-[10px] font-bold text-slate-700">
                                    {v.label}:
                                  </span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="any"
                                    value={v.price}
                                    onChange={(e) => {
                                      const nextVPrice = Math.max(0, parseFloat(e.target.value) || 0);
                                      setMatrixDraftProducts((prev) =>
                                        prev.map((row) => {
                                          if (row.id !== item.id || !row.variants) return row;
                                          const nextVars = row.variants.map((vr, idx) =>
                                            idx === vIdx ? { ...vr, price: nextVPrice } : vr
                                          );
                                          return {
                                            ...row,
                                            variants: nextVars,
                                            price: Math.min(...nextVars.map((vr) => vr.price)),
                                          };
                                        })
                                      );
                                    }}
                                    className="w-16 rounded border border-slate-300 bg-white px-1 py-0.5 text-center font-mono font-bold tabular-nums text-[11px]"
                                  />
                                </label>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">سعر موحد</span>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <span className="text-[11px] text-slate-600">
                يتم الحفظ محلياً في قاعدة بيانات الجهاز المشفرة ويعمل فوراً في الكاشير
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPriceMatrixOpen(false)}
                  className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleSaveBulkPriceMatrix}
                  className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  <span>حفظ جميع الأسعار</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Unified Add / Edit Product with Image Upload & Free Increment */}
      <ProductFormModal
        isOpen={showAddProductModal}
        onClose={() => {
          setShowAddProductModal(false);
          setEditingProductId(null);
        }}
        editingProduct={
          editingProductId ? products.find((p) => p.id === editingProductId) || null : null
        }
        currency={currency}
        dialect={dialect}
        businessType={businessType}
        customCategories={customCategories}
        onSaveProduct={(prod, isEdit) => {
          if (isEdit && onEditProduct) {
            onEditProduct(prod);
          } else {
            onAddProduct(prod);
          }
          setShowAddProductModal(false);
          setEditingProductId(null);
        }}
      />
    </div>
  );
};
