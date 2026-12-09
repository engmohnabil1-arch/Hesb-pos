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
  SlidersHorizontal,
  Camera,
  CalendarClock,
} from 'lucide-react';
import {
  AuditLogEntry,
  Product,
  Currency,
  Dialect,
  Branch,
  BOMRecipe,
  BusinessActivityMode,
  DynamicMenuCategory,
  UserRole,
} from '../types';
import { formatCurrency } from '../utils/formatters';
import { addMoney, multiplyMoney, roundQuantity, subtractMoney, sumMoney } from '../utils/money';
import {
  downloadMenuCsvTemplate,
  exportProductsToCsv,
  parseProductsFromCsv,
  downloadFullSystemBackup,
} from '../utils/dataImportExport';
import { parsePlatformProductsCsv } from '../utils/platformImport';
import {
  HesbaMenuCatalogPackage,
  resolveResolvedCategories,
  getProductPriceSummary,
} from '../utils/menuCatalogPackage';
import { RecipesBomView } from './RecipesBomView';
import { ProductFormModal } from './ProductFormModal';
import { MenuPhotoImportModal } from './MenuPhotoImportModal';
import { BatchesAndBranchesPanel } from './BatchesAndBranchesPanel';
import { getSectorCategoryLabels } from '../data/sectorsCatalog';
import {
  isDemoTransactionsClearedFor,
  isResetInProgress,
  resolveSalonGenderFromStorage,
} from '../services/resetService';
import {
  getSectorScopedHubStorageKey,
  readEncryptedOrPlainHubState,
  readSectorScopedHubState,
  writeSectorScopedHubState,
} from '../utils/sectorHubSync';
import {
  PageHeader,
  Md3KpiGrid,
  Md3DataTableShell,
  SideDrawer,
  MetricCell,
  StatusIndicator,
  SearchToolbar,
  EmptyStateView,
  ModalShell,
} from './ui/SaasPrimitives';

interface InventoryViewProps {
  products: Product[];
  customCategories?: DynamicMenuCategory[];
  recipes: BOMRecipe[];
  branches: Branch[];
  currentBranch: Branch;
  currency: Currency;
  dialect: Dialect;
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
  storeName?: string;
  userRole?: UserRole;
  onRecordAuditLog?: (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => void;
  onUpdateProductStock: (productId: string, newStock: number) => boolean | void;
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
  onNavigateToPos?: () => void;
  onTransferStockBetweenBranches?: (params: {
    productId: string;
    sourceBranchId: string;
    sourceBranchName: string;
    targetBranchId: string;
    targetBranchName: string;
    quantity: number;
    isExternalCentralSupply?: boolean;
  }) => { ok: boolean; errorMessage?: string };
  onAddBatchLot?: (params: {
    productId: string;
    branchId: string;
    branchName: string;
    batchNumber: string;
    quantity: number;
    unitCost: number;
    expiryDate?: string;
    supplierName?: string;
  }) => void;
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
  salonGenderMode,
  storeName = '',
  userRole = 'admin',
  onRecordAuditLog,
  onUpdateProductStock,
  onAddProduct,
  onEditProduct,
  onBulkUpdateProducts,
  onImportMenuPackage,
  onAddRecipe,
  onDeleteRecipe,
  onSyncRecipeCostToProduct,
  onOpenCloudModal,
  onNavigateToPos,
  onTransferStockBetweenBranches,
  onAddBatchLot,
}) => {
  const isCashierRestricted = userRole === 'cashier';
  const [activeSubTab, setActiveSubTab] = useState<
    'products' | 'stocktake' | 'recipes' | 'transfer' | 'batches' | 'wastage'
  >('products');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [tableDensity, setTableDensity] = useState<'standard' | 'compact'>('standard');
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
  const buildInitialWastageHistory = (
    targetBusinessType: BusinessActivityMode,
    targetSalonGender?: string
  ) => {
    const saved = readSectorScopedHubState<
      | {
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
      | null
    >('hisba_inventory_wastage_v2', targetBusinessType, null, targetSalonGender);
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(targetBusinessType, targetSalonGender)) return [];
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
          targetBusinessType === 'produce_market'
            ? 'فرز يومي واستبعاد ثمار تالفة'
            : targetBusinessType === 'beauty_salon'
            ? 'استهلاك داخلي بالمغسلة والصبغة'
            : 'تلف أثناء التشغيل اليومي',
        reportedBy: 'مسؤول الفرع والمخزن',
        notes: 'تم استبعاده من البيع وخصمه من الرصيد الفعلي',
      },
    ];
  };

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
  >(() => buildInitialWastageHistory(businessType, salonGenderMode));

  const handleRecordWastageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetProd = products.find((p) => p.id === wasteProductId) || products[0];
    if (!targetProd || wasteQty <= 0) return;

    const newStock = Math.max(0, subtractMoney(targetProd.stock, wasteQty));
    const stockUpdated = onUpdateProductStock(targetProd.id, newStock);
    if (stockUpdated === false) return;

    const lossAmount = multiplyMoney(wasteQty, targetProd.cost);
    const entry = {
      id: `wst-${Date.now()}`,
      voucherNo: `WST-${new Date().getFullYear()}-${String(wastageHistory.length + 1).padStart(4, '0')}`,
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
    if (!isResetInProgress()) {
      writeSectorScopedHubState(
        'hisba_inventory_wastage_v2',
        businessType,
        nextHistory,
        salonGenderMode
      );
    }
    if (onRecordAuditLog) {
      onRecordAuditLog({
        actionType: 'stocktake_adjustment',
        title: `إذن إعدام هالك وتالف (${entry.voucherNo}) — ${targetProd.nameEg}`,
        description: `خصم ${wasteQty} ${targetProd.unit} (${wasteReason})`,
        cashierName: wasteReportedBy || 'مسؤول المخزن',
        approvedBy: userRole === 'admin' ? 'المالك' : 'مدير الفرع',
        amountImpact: lossAmount,
        isWaste: false,
      });
    }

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
  const [labelRoastLevel, setLabelRoastLevel] = useState<string>('إنتاج اليوم — طازج من الفرن');
  const [labelProduceGrade, setLabelProduceGrade] = useState<string>('فرز أول طازج — إنتاج اليوم');
  const [labelSalonSpecialist, setLabelSalonSpecialist] = useState<string>('عناية احترافية — أصلي');
  const [labelPerfumeConc, setLabelPerfumeConc] = useState<string>('Extrait 35% — ثبات عالي');
  const [excelImportBanner, setExcelImportBanner] = useState<string | null>(null);
  const directCsvInputRef = useRef<HTMLInputElement | null>(null);
  const [isMenuPhotoModalOpen, setIsMenuPhotoModalOpen] = useState<boolean>(false);
  const [isPriceMatrixOpen, setIsPriceMatrixOpen] = useState<boolean>(false);
  const [matrixDraftProducts, setMatrixDraftProducts] = useState<Product[]>([]);
  const [matrixSearch, setMatrixSearch] = useState<string>('');
  const [matrixCategory, setMatrixCategory] = useState<string>('all');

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
      const platformResult = parsePlatformProductsCsv(text, products);
      const usePlatform = platformResult.addedCount + platformResult.updatedCount > 0;
      const { importedProducts, addedCount, updatedCount } = usePlatform
        ? platformResult
        : parseProductsFromCsv(text, products);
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
        `تم استيراد ملف الإكسل بنجاح: إضافة (${addedCount}) صنف جديد وتحديث (${updatedCount}) صنف` +
          (usePlatform && platformResult.ignoredColumns.length > 0
            ? ` — تم تجاهل أعمدة المنصة: ${platformResult.ignoredColumns.join('، ')}`
            : '')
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

  const buildInitialTransferHistory = (
    targetBusinessType: BusinessActivityMode,
    targetSalonGender?: string
  ) => {
    const parsed = readSectorScopedHubState<
      | {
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
      | null
    >('hisba_stock_transfers_v2', targetBusinessType, null, targetSalonGender);
    if (Array.isArray(parsed)) return parsed;
    if (isDemoTransactionsClearedFor(targetBusinessType, targetSalonGender)) return [];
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
  };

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
  >(() => buildInitialTransferHistory(businessType, salonGenderMode));

  const legacyCategoryLabelsMap: Record<string, string> = React.useMemo(
    () => getSectorCategoryLabels(businessType, salonGenderMode || resolveSalonGenderFromStorage()),
    [businessType, salonGenderMode]
  );

  const dynamicFilterCategories = React.useMemo(
    () => resolveResolvedCategories(products, legacyCategoryLabelsMap, customCategories),
    [products, legacyCategoryLabelsMap, customCategories]
  );

  const filteredProducts = React.useMemo(() => products.filter((product) => {
    const matchesSearch =
      product.nameEg.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.nameAr.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.barcode.includes(searchQuery) ||
      (product.serialNumbers || []).some((sn) =>
        sn.toLowerCase().includes(searchQuery.toLowerCase())
      );

    if (categoryFilter === 'all') return matchesSearch;
    return matchesSearch && product.category === categoryFilter;
  }), [products, searchQuery, categoryFilter]);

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
    if (!prod || transferQty <= 0) {
      setTransferError('يرجى اختيار صنف وإدخال كمية صالحة أكبر من صفر');
      return;
    }

    const isInboundFromCentral = transferSourceWarehouse === 'المخزن الرئيسي المركزي';
    const isInboundToCurrentBranch =
      isInboundFromCentral && transferTargetBranch === currentBranch.name;

    if (
      transferSourceWarehouse === `مخزن ${currentBranch.name}` &&
      transferTargetBranch === currentBranch.name
    ) {
      setTransferError('لا يمكن التحويل من نفس الفرع إلى نفسه — اختر فرعاً أو مخزناً مختلفاً');
      return;
    }

    if (!isInboundFromCentral && prod.stock + 0.0001 < transferQty) {
      setTransferError('الكمية المطلوبة غير متوفرة بالكامل في مخزن هذا الفرع حالياً');
      return;
    }

    if (onTransferStockBetweenBranches) {
      const targetBrObj = branches.find((b) => b.name === transferTargetBranch);
      const transferOutcome = onTransferStockBetweenBranches({
        productId: prod.id,
        sourceBranchId: isInboundFromCentral ? 'external_central' : currentBranch.id,
        sourceBranchName: transferSourceWarehouse,
        targetBranchId: isInboundFromCentral
          ? currentBranch.id
          : targetBrObj?.id || 'external_transit',
        targetBranchName: transferTargetBranch,
        quantity: transferQty,
        isExternalCentralSupply: isInboundFromCentral,
      });
      if (!transferOutcome.ok) {
        setTransferError(transferOutcome.errorMessage || 'تعذر تنفيذ التحويل المخزني');
        return;
      }
    } else {
      let stockOk: boolean | void = true;
      if (isInboundToCurrentBranch) {
        stockOk = onUpdateProductStock(prod.id, roundQuantity(addMoney(prod.stock, transferQty)));
      } else if (!isInboundFromCentral) {
        stockOk = onUpdateProductStock(
          prod.id,
          Math.max(0, roundQuantity(subtractMoney(prod.stock, transferQty)))
        );
      }
      if (stockOk === false) return;
    }

    const newSlip = {
      id: `trf-${Date.now()}`,
      slipNumber: `TRF-${new Date().getFullYear()}-${String(transferHistory.length + 1).padStart(4, '0')}`,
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
    if (!isResetInProgress()) {
      writeSectorScopedHubState(
        'hisba_stock_transfers_v2',
        businessType,
        updated,
        salonGenderMode
      );
    }
    if (onRecordAuditLog) {
      onRecordAuditLog({
        actionType: 'stocktake_adjustment',
        title: `إذن تحويل مخزني (${newSlip.slipNumber}) — ${prod.nameEg}`,
        description: `تحويل ${transferQty} ${prod.unit} من (${transferSourceWarehouse}) إلى (${transferTargetBranch})`,
        cashierName: transferDriverName || 'مسؤول المخزن',
        approvedBy: userRole === 'admin' ? 'المالك' : 'مدير الفرع',
        amountImpact: multiplyMoney(transferQty, prod.cost),
      });
    }
    setTransferSuccess(true);
    setPrintableTransferSlip(newSlip);
    setTimeout(() => setTransferSuccess(false), 3000);
  };

  React.useEffect(() => {
    setWastageHistory(buildInitialWastageHistory(businessType, salonGenderMode));
    setTransferHistory(buildInitialTransferHistory(businessType, salonGenderMode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessType, salonGenderMode]);

  React.useEffect(() => {
    const wastageScopedKey = getSectorScopedHubStorageKey(
      'hisba_inventory_wastage_v2',
      businessType,
      salonGenderMode
    );
    const transfersScopedKey = getSectorScopedHubStorageKey(
      'hisba_stock_transfers_v2',
      businessType,
      salonGenderMode
    );
    const onHubsUpdated = () => {
      const nextWastage = readEncryptedOrPlainHubState<typeof wastageHistory | null>(
        wastageScopedKey,
        null
      );
      if (Array.isArray(nextWastage)) setWastageHistory(nextWastage);
      const nextTransfers = readEncryptedOrPlainHubState<typeof transferHistory | null>(
        transfersScopedKey,
        null
      );
      if (Array.isArray(nextTransfers)) setTransferHistory(nextTransfers);
    };
    window.addEventListener('hesba-hubs-updated', onHubsUpdated);
    return () => window.removeEventListener('hesba-hubs-updated', onHubsUpdated);
  }, [businessType, salonGenderMode]);

  return (
    <div className="space-y-5">
      {/* Header & Sub-Tabs Bar */}
      <PageHeader
        title={
          isPatisserie
            ? 'إدارة أصناف الحلواني والتورت والمخزون'
            : isProduce
            ? 'إدارة الخضار والفاكهة والأقفاص والميزان'
            : isSalon
            ? 'إدارة خدمات الصالون والصبغات والعناية'
            : isGym
            ? 'إدارة باقات الجيم والمكملات والمخزون'
            : isElectrical
            ? 'إدارة الكابلات والإضاءة والعدد والمخزن'
            : isBookstore
            ? 'إدارة الكتب والقرطاسية والمخزون'
            : isPerfumery
            ? 'إدارة الزيوت الخام والزجاجات والعطور'
            : isCoffeeMill
            ? 'إدارة المخبوزات والفطائر والفرن والمخزن'
            : isFashion
            ? 'إدارة الموديلات والمقاسات والألوان والمخزن'
            : isSupermarket
            ? 'إدارة السلع والباركود والمخزون'
            : 'إدارة الأصناف والمنيو والمخزون'
        }
        subtitle={`الفرع النشط: ${currentBranch.name} · تحكم كامل بالأصناف، الجرد الفعلي، الريسبي، التحويلات، والهالك`}
        icon={<Boxes className="h-5 w-5" />}
        meta={`${products.length} صنف مسجل`}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {!isCashierRestricted && (
              <>
                <button
                  type="button"
                  onClick={() => downloadMenuCsvTemplate(businessType)}
                  className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  title="تحميل نموذج إكسل فارغ مخصص لنشاطك لملء الأصناف والأسعار"
                >
                  <Download className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>قالب إكسل</span>
                </button>

                <button
                  type="button"
                  onClick={() => directCsvInputRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  title="رفع ملف إكسل لإضافة أو تحديث الأصناف دفعة واحدة"
                >
                  <Upload className="h-3.5 w-3.5 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
                  <span>استيراد Excel / سلة / زد</span>
                </button>
                <input
                  ref={directCsvInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleDirectCsvImport}
                  className="hidden"
                />

                {onImportMenuPackage && (
                  <button
                    type="button"
                    onClick={() => setIsMenuPhotoModalOpen(true)}
                    className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-secondary-container)] hover:opacity-90 px-4 py-2 text-xs font-bold text-[var(--md-sys-color-on-secondary-container)] whitespace-nowrap shrink-0 transition-opacity cursor-pointer"
                    title="ارفع صور منيو العميل (وش وظهر) لتحويله تلقائياً إلى أقسام وأصناف وأسعار في شاشة الكاشير"
                  >
                    <Camera className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)]" />
                    <span>إدخال منيو من صور</span>
                  </button>
                )}
              </>
            )}

            {activeSubTab === 'products' && (
              <button
                type="button"
                onClick={openBulkPriceMatrix}
                disabled={products.length === 0}
                className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                title="تعديل أسعار البيع والتكلفة والأرصدة والأحجام جماعياً بدون إنترنت"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                <span>محرر الأسعار السريع</span>
              </button>
            )}

            {!isCashierRestricted && (
              <>
                <button
                  type="button"
                  onClick={() => exportProductsToCsv(products, businessType)}
                  className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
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
                  className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  title="حفظ نسخة احتياطية كاملة لجميع بيانات النظام في ملف واحد"
                >
                  <Database className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>نسخة احتياطية</span>
                </button>

                {onOpenCloudModal && (
                  <button
                    type="button"
                    onClick={onOpenCloudModal}
                    className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-surface-container-highest)] px-3.5 py-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)]" />
                    <span>المزامنة والاستعادة</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => {
                if (products[0]) {
                  setBarcodeLabelProduct(products[0]);
                }
              }}
              disabled={products.length === 0}
              className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              title="فتح استوديو طباعة ملصقات الباركود والتسعير الحراري (40×25 مم)"
            >
              <Barcode className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
              <span>ستيكر باركود</span>
            </button>

            {activeSubTab === 'products' && !isCashierRestricted && (
              <button
                type="button"
                onClick={openNewProductModal}
                className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 px-4 py-2 text-xs font-bold text-[var(--md-sys-color-on-primary)] whitespace-nowrap shrink-0 transition-opacity cursor-pointer shadow-xs"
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
                    : 'إضافة صنف جديد'}
                </span>
              </button>
            )}
          </div>
        }
      />

      {/* Segmented Navigation Strip */}
      <div className="md3-segmented overflow-x-auto no-scrollbar scroll-smooth flex-nowrap md:flex-wrap">
        <button
          type="button"
          onClick={() => setActiveSubTab('products')}
          className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'products' ? 'is-active' : ''
          }`}
        >
          <Boxes className="h-3.5 w-3.5" />
          <span className="tabular-nums">
            {isPatisserie
              ? `الأصناف والصواني والتورت (${products.length})`
              : isProduce
              ? `الخضار والفاكهة والأقفاص (${products.length})`
              : isSalon
              ? `الخدمات والصبغات والعناية (${products.length})`
              : isGym
              ? `الباقات والمكملات (${products.length})`
              : isElectrical
              ? `الكابلات والإضاءة والعدد (${products.length})`
              : isBookstore
              ? `الكتب والقرطاسية (${products.length})`
              : isPerfumery
              ? `الزيوت الخام والعطور (${products.length})`
              : isCoffeeMill
              ? `المخبوزات والفرن (${products.length})`
              : isFashion
              ? `الموديلات والمقاسات (${products.length})`
              : isSupermarket
              ? `السلع والباركود (${products.length})`
              : `الأصناف والمنيو (${products.length})`}
          </span>
        </button>

        {!isCashierRestricted && (
          <>
            <button
              type="button"
              onClick={() => setActiveSubTab('stocktake')}
              className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeSubTab === 'stocktake' ? 'is-active' : ''
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              <span>الجرد الفعلي وكشف الفروقات</span>
            </button>

            {showRecipesTab && (
              <button
                type="button"
                onClick={() => setActiveSubTab('recipes')}
                className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeSubTab === 'recipes' ? 'is-active' : ''
                }`}
              >
                <Scale className="h-3.5 w-3.5" />
                <span className="tabular-nums">
                  {isPatisserie
                    ? `الريسبي وعيارات الصواني (${recipes.length})`
                    : `الريسبي وتكلفة الوجبات (${recipes.length})`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveSubTab('transfer')}
              className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeSubTab === 'transfer' ? 'is-active' : ''
              }`}
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              <span>تحويل بضاعة بين الفروع</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('batches')}
              className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeSubTab === 'batches' ? 'is-active' : ''
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              <span>الدفعات والصلاحية والفروع</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('wastage')}
              className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeSubTab === 'wastage'
                  ? '!bg-[var(--md-sys-color-error)] !text-white'
                  : '!text-[var(--md-sys-color-on-error-container)] dark:!text-[var(--md-sys-color-on-error-container)] hover:!bg-[var(--md-sys-color-error-container)] dark:hover:!bg-[var(--md-sys-color-error)]/40'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span className="tabular-nums">إذن الهالك والتالف ({wastageHistory.length})</span>
            </button>
          </>
        )}
      </div>

      {excelImportBanner && (
        <div className="rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 px-4 py-3 text-xs font-semibold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Check className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] shrink-0" />
            <span>{excelImportBanner}</span>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {onNavigateToPos && (
              <button
                type="button"
                onClick={onNavigateToPos}
                className="px-3.5 py-1 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-[11px] cursor-pointer"
              >
                فتح شاشة الكاشير الآن
              </button>
            )}
            <button
              type="button"
              onClick={() => setExcelImportBanner(null)}
              aria-label="إغلاق التنبيه"
              className="text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] hover:opacity-80 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Tab 1: Products and Stock List */}
      {activeSubTab === 'products' && (
        <div className="space-y-4">
          {/* Search & Main Category Filter Bar */}
          <SearchToolbar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="ابحث بالاسم أو الباركود..."
            rightSlot={
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap md:flex-wrap pb-0.5 md:pb-0">
                {dynamicFilterCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer ${
                      categoryFilter === cat.id
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)]'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`font-mono tabular-nums text-[11px] ${
                        categoryFilter === cat.id
                          ? 'text-[var(--md-sys-color-on-primary)] opacity-85'
                          : 'text-[var(--md-sys-color-on-surface-variant)]'
                      }`}
                    >
                      ({cat.count})
                    </span>
                  </button>
                ))}
              </div>
            }
          />

          {/* Inventory Ledger Table */}
          {filteredProducts.length === 0 ? (
            <EmptyStateView
              icon={<Package className="h-5 w-5" />}
              title="لا توجد أصناف مطابقة للبحث أو التصنيف"
              description="جرّب مسح نص البحث أو اختيار قسم آخر، أو أضف صنفاً جديداً للمخزون."
              action={
                <button
                  type="button"
                  onClick={openNewProductModal}
                  className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>إضافة صنف جديد</span>
                </button>
              }
            />
          ) : (
            <Md3DataTableShell
              title="دفتر الأصناف والأرصدة المخزنية"
              meta={`${filteredProducts.length} صنف`}
              density={tableDensity}
              onToggleDensity={() =>
                setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
              }
              footer={
                filteredProducts.length > visibleProductCount ? (
                  <div className="flex items-center justify-between w-full gap-3">
                    <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                      معروض {Math.min(visibleProductCount, filteredProducts.length)} من {filteredProducts.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setVisibleProductCount((c) => c + 200)}
                      className="px-4 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-xs hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      عرض المزيد ({filteredProducts.length - visibleProductCount} صنف متبقٍ)
                    </button>
                  </div>
                ) : undefined
              }
            >
              <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}>
                <thead>
                  <tr>
                    <th>الصورة واسم الصنف</th>
                    <th>القسم والوحدة</th>
                    <th>سعر البيع</th>
                    <th>التكلفة</th>
                    <th>حالة المخزون</th>
                    <th className="text-center">تعديل الرصيد</th>
                    <th className="text-center">إجراءات الصنف</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.slice(0, visibleProductCount).map((p) => {
                    const isLow = p.stock <= p.lowStockThreshold;
                    const showImgFallback = !p.imageUrl || imgErrorIds[p.id];
                    const categoryBadge =
                      legacyCategoryLabelsMap[p.category] || p.category;

                    const resolvedCategoryLabel =
                      p.categoryNameAr ||
                      customCategories.find((c) => c.id === p.category)?.nameAr ||
                      categoryBadge;
                    const priceInfo = getProductPriceSummary(p);

                    return (
                      <tr key={p.id}>
                        <td>
                          <div className="flex items-center gap-3">
                            {showImgFallback ? (
                              <div className="h-10 w-10 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center shrink-0 text-[var(--md-sys-color-on-surface-variant)]">
                                <Package className="h-4 w-4" />
                              </div>
                            ) : (
                              <img
                                src={p.imageUrl}
                                alt={p.nameEg}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setImgErrorIds((prev) => ({ ...prev, [p.id]: true }))
                                }
                                className="h-10 w-10 rounded-xl object-cover bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] shrink-0"
                              />
                            )}
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm">
                                  {p.nameEg}
                                </span>
                                {p.needsPriceReview && (
                                  <StatusIndicator
                                    label="مراجعة السعر"
                                    tone="warning"
                                  />
                                )}
                              </div>
                              <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums mt-0.5">
                                {p.sku} · {p.barcode}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface)]">
                            {resolvedCategoryLabel}
                          </div>
                          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                            الوحدة: <span className="font-semibold text-[var(--md-sys-color-on-surface)]">{p.unit}</span>
                            {priceInfo.hasVariants && (
                              <span className="mr-1.5 text-[var(--md-sys-color-primary)] font-bold">
                                · {p.variants?.length} أحجام
                              </span>
                            )}
                          </div>
                          {p.availableSizes && p.availableSizes.length > 0 && (
                            <div className="text-[10px] text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] font-medium mt-0.5">
                              المقاسات: {p.availableSizes.join(' · ')}
                            </div>
                          )}
                          {p.availableColors && p.availableColors.length > 0 && (
                            <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
                              الألوان: {p.availableColors.join('، ')}
                            </div>
                          )}
                        </td>
                        <td className="font-extrabold font-mono tabular-nums text-[var(--md-sys-color-on-surface)] text-sm">
                          {priceInfo.hasVariants ? (
                            <div>
                              <div>
                                {priceInfo.minPrice === priceInfo.maxPrice
                                  ? formatCurrency(priceInfo.minPrice, currency, dialect)
                                  : `${formatCurrency(priceInfo.minPrice, currency, dialect)} – ${formatCurrency(priceInfo.maxPrice, currency, dialect)}`}
                              </div>
                              <div className="text-[10px] font-normal text-[var(--md-sys-color-on-surface-variant)] truncate max-w-[140px]">
                                {p.variants?.map((v) => `${v.label}: ${v.price}`).join(' | ')}
                              </div>
                            </div>
                          ) : (
                            formatCurrency(p.price, currency, dialect)
                          )}
                        </td>
                        <td className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                          {formatCurrency(p.cost, currency, dialect)}
                        </td>
                        <td>
                          <StatusIndicator
                            label={`${isLow ? 'منخفض' : 'متوفر'} (${p.stock})`}
                            tone={isLow ? 'danger' : 'success'}
                          />
                        </td>
                        <td className="text-center">
                          <div className="inline-flex items-center gap-1 bg-[var(--md-sys-color-surface-container-low)] rounded-full border border-[var(--md-sys-color-outline-variant)] p-0.5">
                            <button
                              type="button"
                              onClick={() => onUpdateProductStock(p.id, Math.max(0, p.stock - 1))}
                              className="h-7 w-7 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error)]/50 hover:text-[var(--md-sys-color-on-error-container)] dark:hover:text-[var(--md-sys-color-on-error-container)] hover:border-[var(--md-sys-color-error-container)] dark:hover:border-[var(--md-sys-color-error)] flex items-center justify-center transition-colors cursor-pointer"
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
                              className="w-16 text-center bg-transparent font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] text-xs focus:outline-none rounded py-1"
                              aria-label={`الكمية المتاحة من ${p.nameAr || p.sku}`}
                              title="اكتب أي كمية مباشرة"
                            />

                            <button
                              type="button"
                              onClick={() => onUpdateProductStock(p.id, p.stock + 1)}
                              className="h-7 w-7 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-primary-container)] dark:hover:bg-[var(--md-sys-color-primary)]/50 hover:text-[var(--md-sys-color-on-primary-container)] dark:hover:text-[var(--md-sys-color-on-primary-container)] hover:border-[var(--md-sys-color-primary-container)] dark:hover:border-[var(--md-sys-color-primary)] flex items-center justify-center transition-colors cursor-pointer"
                              title="زود 1"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="text-center">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setBinCardProduct(p)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold text-[11px] whitespace-nowrap cursor-pointer transition-colors"
                              title="كارت حركة الصنف التفصيلي (وارد / منصرف / رصيد)"
                            >
                              <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                              <span>كارت الصنف</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setBarcodeLabelProduct(p)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold text-[11px] whitespace-nowrap cursor-pointer transition-colors"
                              title="طباعة ملصقات باركود وتسعير حراري"
                            >
                              <Barcode className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                              <span>باركود</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditProductModal(p)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold text-[11px] whitespace-nowrap cursor-pointer transition-colors"
                            >
                              <Edit3 className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                              <span>تعديل</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Md3DataTableShell>
          )}
        </div>
      )}

      {/* Tab 1.5: Physical Stocktake & Variance Audit Report (الجرد الفعلي وكشف العجز والزيادة) */}
      {activeSubTab === 'stocktake' && (() => {
        const rows = products.map((p) => {
          const actual =
            physicalCounts[p.id] !== undefined ? physicalCounts[p.id] : p.stock;
          const diffQty = roundQuantity(actual - p.stock);
          const diffValue = multiplyMoney(p.cost, diffQty);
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
          sumMoney(shortageRows.map((r) => r.diffValue))
        );
        const totalSurplusValue = sumMoney(surplusRows.map((r) => r.diffValue));
        const netVarianceValue = subtractMoney(totalSurplusValue, totalShortageValue);

        const handleCommitStocktake = () => {
          const changedRows = rows.filter((r) => r.diffQty !== 0);
          if (changedRows.length === 0) return;
          for (const r of changedRows) {
            const ok = onUpdateProductStock(r.product.id, Math.max(0, r.actualStock));
            if (ok === false) return;
          }
          if (onRecordAuditLog) {
            onRecordAuditLog({
              actionType: 'stocktake_adjustment',
              title: `اعتماد تسوية جرد فعلي (${changedRows.length} صنف)`,
              description: `قيمة العجز: ${totalShortageValue.toFixed(2)} ج.م · قيمة الزيادة: ${totalSurplusValue.toFixed(2)} ج.م · صافي الفرق: ${netVarianceValue.toFixed(2)} ج.م`,
              cashierName: 'أمين المخزن / الجرد',
              approvedBy: userRole === 'admin' ? 'المالك' : 'مدير الفرع',
              amountImpact: Math.abs(netVarianceValue),
            });
          }
          setPhysicalCounts({});
          setStocktakeSavedBanner(true);
          setTimeout(() => setStocktakeSavedBanner(false), 4000);
        };

        return (
          <div className="space-y-4">
            {/* Top Summary & Action Bar */}
            <Md3KpiGrid columnsClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCell
                label="إجمالي الأصناف الخاضعة للجرد"
                value={`${rows.length} صنف`}
                footnote={`مطابق حالياً: ${rows.length - shortageRows.length - surplusRows.length} صنف`}
                icon={<Boxes className="h-4 w-4" />}
              />

              <MetricCell
                label="إجمالي العجز المكتشف (نواقص جرد)"
                value={`-${formatCurrency(totalShortageValue, currency, dialect)}`}
                footnote={`أصناف بها عجز: ${shortageRows.length} أصناف`}
                tone="danger"
                icon={<AlertTriangle className="h-4 w-4" />}
              />

              <MetricCell
                label="إجمالي الزيادة الفائضة بالجرد"
                value={`+${formatCurrency(totalSurplusValue, currency, dialect)}`}
                footnote={`أصناف بها فائض: ${surplusRows.length} أصناف`}
                tone="success"
                icon={<Check className="h-4 w-4" />}
              />

              <div className="bg-[#0F172A] dark:bg-[#0D131D] text-white p-4 sm:p-5 flex flex-col justify-between gap-2.5">
                <div>
                  <div className="text-xs font-semibold text-slate-300">صافي الانحراف المالي للجرد</div>
                  <div
                    className={`text-xl sm:text-2xl font-extrabold font-mono tabular-nums mt-1 ${
                      netVarianceValue < 0
                        ? 'text-[var(--md-sys-color-on-error-container)]'
                        : netVarianceValue > 0
                        ? 'text-[var(--md-sys-color-on-primary-container)]'
                        : 'text-white'
                    }`}
                  >
                    {netVarianceValue >= 0 ? '+' : ''}
                    {formatCurrency(netVarianceValue, currency, dialect)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setPhysicalCounts({})}
                    className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 text-slate-200 font-semibold text-[11px] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>إعادة ضبط</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCommitStocktake}
                    className="flex-1 py-1.5 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-[11px] flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-opacity"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>اعتماد وتحديث المخزن</span>
                  </button>
                </div>
              </div>
            </Md3KpiGrid>

            {stocktakeSavedBanner && (
              <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] text-xs font-semibold flex items-center gap-2">
                <Check className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] shrink-0" />
                <span>
                  تم اعتماد محضر الجرد الفعلي وتحديث كافة أرصدة الأصناف في المخزن بنجاح!
                </span>
              </div>
            )}

            {/* Stocktake Audit Table */}
            <Md3DataTableShell
              title="جدول الجرد الفعلي ومقارنة الأرصدة الدفترية"
              meta={`${rows.length} صنف`}
              density={tableDensity}
              onToggleDensity={() =>
                setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
              }
            >
              <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}>
                <thead>
                  <tr>
                    <th>الصنف والكود</th>
                    <th>تكلفة الوحدة</th>
                    <th className="text-center">الرصيد الدفتري</th>
                    <th className="text-center">الجرد الفعلي</th>
                    <th className="text-center">كمية الفرق</th>
                    <th className="text-center">التكلفة المالية للفرق</th>
                    <th>سبب الفروقات والتسوية</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const isShortage = r.diffQty < 0;
                    const isSurplus = r.diffQty > 0;
                    return (
                      <tr
                        key={r.product.id}
                        className={
                          isShortage
                            ? '!bg-[var(--md-sys-color-error-container)]/50 dark:!bg-[var(--md-sys-color-error)]/25'
                            : isSurplus
                            ? '!bg-[var(--md-sys-color-primary-container)]/50 dark:!bg-[var(--md-sys-color-primary)]/25'
                            : ''
                        }
                      >
                        <td>
                          <div className="font-bold text-[var(--md-sys-color-on-surface)]">{r.product.nameEg}</div>
                          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums mt-0.5">
                            {r.product.sku} · الوحدة: {r.product.unit}
                          </div>
                        </td>
                        <td className="font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                          {formatCurrency(r.product.cost, currency, dialect)}
                        </td>
                        <td className="text-center font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)] text-sm">
                          {r.bookStock}
                        </td>
                        <td className="text-center">
                          <div className="inline-flex items-center gap-1 bg-[var(--md-sys-color-surface-container-low)] rounded-full border border-[var(--md-sys-color-outline-variant)] p-1">
                            <button
                              type="button"
                              onClick={() =>
                                setPhysicalCounts((prev) => ({
                                  ...prev,
                                  [r.product.id]: Math.max(0, r.actualStock - 1),
                                }))
                              }
                              className="h-7 w-7 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error)]/50 hover:text-[var(--md-sys-color-on-error-container)] dark:hover:text-[var(--md-sys-color-on-error-container)] font-semibold flex items-center justify-center cursor-pointer transition-colors"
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
                              className="w-16 text-center bg-[var(--md-sys-color-surface-container-lowest)] rounded-full border border-[var(--md-sys-color-outline-variant)] py-1 font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setPhysicalCounts((prev) => ({
                                  ...prev,
                                  [r.product.id]: r.actualStock + 1,
                                }))
                              }
                              className="h-7 w-7 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-primary-container)] dark:hover:bg-[var(--md-sys-color-primary)]/50 hover:text-[var(--md-sys-color-on-primary-container)] dark:hover:text-[var(--md-sys-color-on-primary-container)] font-semibold flex items-center justify-center cursor-pointer transition-colors"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="text-center">
                          {r.diffQty === 0 ? (
                            <StatusIndicator label="مطابق (0)" tone="neutral" />
                          ) : isShortage ? (
                            <StatusIndicator label={`عجز ${r.diffQty}`} tone="danger" />
                          ) : (
                            <StatusIndicator label={`زيادة +${r.diffQty}`} tone="success" />
                          )}
                        </td>
                        <td className="text-center font-mono tabular-nums font-bold">
                          {r.diffValue === 0 ? (
                            <span className="text-[var(--md-sys-color-on-surface-variant)]">0.00</span>
                          ) : (
                            <span className={isShortage ? 'text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]' : 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'}>
                              {r.diffValue > 0 ? '+' : ''}
                              {formatCurrency(r.diffValue, currency, dialect)}
                            </span>
                          )}
                        </td>
                        <td>
                          <select
                            value={r.reason}
                            onChange={(e) =>
                              setVarianceReasons((prev) => ({
                                ...prev,
                                [r.product.id]: e.target.value,
                              }))
                            }
                            className="h-9 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-[11px] font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
            </Md3DataTableShell>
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
          {/* Multi-Warehouse Overview Strip */}
          <Md3KpiGrid columnsClass="grid-cols-1 sm:grid-cols-3">
            <MetricCell
              label="المخزن الرئيسي المركزي (التموين)"
              value="الإمداد والتوريدات"
              footnote="متصل وجاهز للتحويل المباشر"
              tone="success"
              icon={<Boxes className="h-4 w-4" />}
            />

            <MetricCell
              label="مخزن الفرع النشط حالياً"
              value={currentBranch.name}
              footnote={`إجمالي الأصناف المسجلة: ${products.length} صنف`}
              icon={<Package className="h-4 w-4" />}
            />

            <MetricCell
              label="إجمالي أذون التحويل المخزني"
              value={`${transferHistory.length} إذن تحويل`}
              footnote="موثقة بالسيريال وتوقيع المستلم"
              tone="obsidian"
              icon={<ArrowUpDown className="h-4 w-4" />}
            />
          </Md3KpiGrid>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Transfer Form (5 Cols) */}
            <div className="lg:col-span-5 md3-card p-5">
              <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
                <div className="h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center shrink-0">
                  <ArrowUpDown className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                    إصدار إذن تحويل وصرف مخزني
                  </h3>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                    تحويل الرصيد بين الفروع والمخازن الرئيسية وتوثيق مستلم الشحنة
                  </p>
                </div>
              </div>

              {transferSuccess && (
                <div className="mb-4 p-3 rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] text-xs flex items-center gap-2 font-semibold">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>تم اعتماد إذن التحويل المخزني وخصم الكمية بنجاح!</span>
                </div>
              )}

              {transferError && (
                <div className="mb-4 p-3 rounded-2xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] text-xs flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{transferError}</span>
                </div>
              )}

              <form onSubmit={handleTransfer} className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-bold">
                      من مخزن / فرع (المصدر):
                    </label>
                    <select
                      value={transferSourceWarehouse}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTransferSourceWarehouse(val);
                        if (val === 'المخزن الرئيسي المركزي') {
                          setTransferTargetBranch(currentBranch.name);
                        } else {
                          const firstOther = branches.find((b) => b.id !== currentBranch.id);
                          setTransferTargetBranch(
                            firstOther ? firstOther.name : 'المخزن الرئيسي المركزي (العبور)'
                          );
                        }
                      }}
                      className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    >
                      <option value={`مخزن ${currentBranch.name}`}>
                        مخزن {currentBranch.name} (صرف صادر)
                      </option>
                      <option value="المخزن الرئيسي المركزي">
                        المخزن الرئيسي المركزي (توريد وارد للفرع)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-bold">
                      إلى مخزن / فرع (المستلم):
                    </label>
                    <select
                      value={transferTargetBranch}
                      onChange={(e) => setTransferTargetBranch(e.target.value)}
                      className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    >
                      {transferSourceWarehouse === 'المخزن الرئيسي المركزي' && (
                        <option value={currentBranch.name}>
                          {currentBranch.name} (استلام بالفرع الحالي — زيادة الرصيد)
                        </option>
                      )}
                      {branches
                        .filter((b) => b.id !== currentBranch.id)
                        .map((b) => (
                          <option key={b.id} value={b.name}>
                            {b.name} ({b.city})
                          </option>
                        ))}
                      <option value="المخزن الرئيسي المركزي (العبور)">
                        المخزن الرئيسي المركزي (العبور)
                      </option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-bold">
                    الصنف المراد تحويله:
                  </label>
                  <select
                    value={transferProductId}
                    onChange={(e) => setTransferProductId(e.target.value)}
                    className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-bold">
                      الكمية المحولة:
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={transferQty}
                      onChange={(e) => setTransferQty(Number(e.target.value))}
                      className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums font-bold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-bold">
                      المندوب / مسؤول النقل:
                    </label>
                    <input
                      type="text"
                      value={transferDriverName}
                      onChange={(e) => setTransferDriverName(e.target.value)}
                      className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[var(--md-sys-color-on-surface-variant)] mb-1 font-bold">
                    ملاحظات إذن التحويل:
                  </label>
                  <input
                    type="text"
                    value={transferNotes}
                    onChange={(e) => setTransferNotes(e.target.value)}
                    className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full mt-2 flex items-center justify-center gap-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 py-3 text-xs font-bold text-[var(--md-sys-color-on-primary)] transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="h-4 w-4" />
                  <span>اعتماد إذن التحويل وطباعة المستند المخزني</span>
                </button>
              </form>
            </div>

            {/* Transfer Ledger Table (7 Cols) */}
            <div className="lg:col-span-7">
              {transferHistory.length === 0 ? (
                <EmptyStateView
                  icon={<ArrowUpDown className="h-5 w-5" />}
                  title="لا توجد أذون تحويل مسجلة بعد"
                  description="استخدم نموذج التحويل لإصدار أول إذن صرف وتحويل بضاعة بين الفروع."
                />
              ) : (
                <Md3DataTableShell
                  title="سجل أذون التحويل والصرف المخزني بين الفروع"
                  meta={`${transferHistory.length} إذن`}
                  density={tableDensity}
                  onToggleDensity={() =>
                    setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
                  }
                >
                  <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}>
                    <thead>
                      <tr>
                        <th>رقم الإذن</th>
                        <th>من / إلى</th>
                        <th>الصنف والكمية</th>
                        <th>قيمة البضاعة</th>
                        <th>التاريخ</th>
                        <th>طباعة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transferHistory.map((slip) => (
                        <tr key={slip.id}>
                          <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                            {slip.slipNumber}
                          </td>
                          <td>
                            <div className="font-bold text-[var(--md-sys-color-on-surface)]">{slip.sourceWarehouse}</div>
                            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium mt-0.5">
                              إلى: {slip.targetWarehouse}
                            </div>
                          </td>
                          <td>
                            <div className="font-bold text-[var(--md-sys-color-on-surface)]">{slip.productName}</div>
                            <div className="font-mono tabular-nums text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                              الكمية: {slip.quantity} {slip.unit}
                            </div>
                          </td>
                          <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                            {formatCurrency(slip.quantity * slip.unitCost, currency, dialect)}
                          </td>
                          <td className="font-mono tabular-nums text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                            {slip.date}
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => setPrintableTransferSlip(slip)}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              <span>طباعة</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Md3DataTableShell>
              )}
            </div>
          </div>

          {/* Printable Stock Transfer Slip Modal */}
          <ModalShell
            isOpen={Boolean(printableTransferSlip)}
            onClose={() => setPrintableTransferSlip(null)}
            title="إذن تحويل وصرف مخزني بين الفروع"
            subtitle={
              printableTransferSlip
                ? `رقم الإذن: ${printableTransferSlip.slipNumber} · ${printableTransferSlip.date}`
                : ''
            }
            icon={<ArrowUpDown className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)]" />}
            maxWidthClass="max-w-md"
          >
            {printableTransferSlip && (
              <div className="space-y-4 text-xs">
                <div className="divide-y divide-[var(--md-sys-color-outline-variant)] rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-4 text-xs">
                  <div className="flex justify-between py-2.5">
                    <span className="text-[var(--md-sys-color-on-surface-variant)] font-medium">من مخزن (المصدر):</span>
                    <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                      {printableTransferSlip.sourceWarehouse}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span className="text-[var(--md-sys-color-on-surface-variant)] font-medium">إلى مخزن (المستلم):</span>
                    <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                      {printableTransferSlip.targetWarehouse}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span className="text-[var(--md-sys-color-on-surface-variant)] font-medium">الصنف المحول:</span>
                    <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                      {printableTransferSlip.productName} ({printableTransferSlip.sku})
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span className="text-[var(--md-sys-color-on-surface-variant)] font-medium">الكمية المحولة:</span>
                    <span className="font-mono tabular-nums font-extrabold text-base text-[var(--md-sys-color-on-surface)]">
                      {printableTransferSlip.quantity} {printableTransferSlip.unit}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span className="text-[var(--md-sys-color-on-surface-variant)] font-medium">مسؤول النقل:</span>
                    <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                      {printableTransferSlip.driverName}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 text-center text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  <div className="border-t border-[var(--md-sys-color-outline-variant)] pt-1.5 font-semibold">أمين مخزن الصرف</div>
                  <div className="border-t border-[var(--md-sys-color-outline-variant)] pt-1.5 font-semibold">مندوب النقل</div>
                  <div className="border-t border-[var(--md-sys-color-outline-variant)] pt-1.5 font-semibold">أمين مخزن الاستلام</div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
                  <button
                    type="button"
                    onClick={() => setPrintableTransferSlip(null)}
                    className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    إغلاق
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-all"
                  >
                    <Printer className="h-4 w-4" />
                    <span>طباعة إذن التحويل</span>
                  </button>
                </div>
              </div>
            )}
          </ModalShell>
        </div>
      )}

      {/* Tab 6: Daily Wastage & Spoilage Log (إذن الهالك والتالف اليومي) */}
      {activeSubTab === 'wastage' && (
        <div className="space-y-4">
          {wasteSavedBanner && (
            <div className="rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 px-4 py-3 text-xs font-semibold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] shrink-0" />
                <span>{wasteSavedBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setWasteSavedBanner(null)}
                className="text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] hover:text-[var(--md-sys-color-on-primary-container)] dark:hover:text-[var(--md-sys-color-on-primary-container)] p-1 rounded-full cursor-pointer"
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
              className="lg:col-span-5 md3-card p-5 space-y-3.5 text-xs"
            >
              <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
                <div className="h-9 w-9 rounded-full bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 flex items-center justify-center shrink-0">
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                    تسجيل إذن هالك / تالف مخزني جديد
                  </h3>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                    يتم خصم الكمية التالفة فوراً من الرصيد الفعلي وتوثيق قيمتها المالية بالتكلفة
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                  1. اختر الصنف التالف / الهالك:
                </label>
                <select
                  value={wasteProductId}
                  onChange={(e) => setWasteProductId(e.target.value)}
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-medium focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
                  <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                    2. الكمية الهالكة:
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="any"
                    value={wasteQty}
                    onChange={(e) => setWasteQty(Math.max(0.1, Number(e.target.value) || 0))}
                    className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                    قيمة الخسارة بالتكلفة:
                  </label>
                  <div className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 px-3 flex items-center text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-mono tabular-nums font-bold">
                    {formatCurrency(
                      (products.find((p) => p.id === wasteProductId)?.cost || 0) * wasteQty,
                      currency,
                      dialect
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                  3. سبب الهالك / الإعدام:
                </label>
                <select
                  value={wasteReason}
                  onChange={(e) => setWasteReason(e.target.value)}
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-medium focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
                  <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                    المسؤول المبلغ:
                  </label>
                  <input
                    type="text"
                    value={wasteReportedBy}
                    onChange={(e) => setWasteReportedBy(e.target.value)}
                    placeholder="اسم الشيف أو مسؤول المخزن..."
                    className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-medium focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                    ملاحظات إضافية:
                  </label>
                  <input
                    type="text"
                    value={wasteNotes}
                    onChange={(e) => setWasteNotes(e.target.value)}
                    placeholder="تفاصيل محضر الإعدام..."
                    className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error)] text-white font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                اعتماد إذن الهالك وخصم الرصيد الآن
              </button>
            </form>

            {/* Right Table: Wastage History Ledger */}
            <div className="lg:col-span-7 space-y-3">
              {wastageHistory.length === 0 ? (
                <EmptyStateView
                  icon={<AlertTriangle className="h-5 w-5" />}
                  title="لا توجد أذونات هالك أو تالف مسجلة"
                  description="عند تسجيل أي إذن هالك سيتم خصم الكمية من المخزون وتوثيق الخسارة هنا."
                />
              ) : (
                <Md3DataTableShell
                  title="سجل أذونات الهالك والتالف المعتمدة"
                  meta={`${wastageHistory.length} إذن · إجمالي الخسارة ${formatCurrency(
                    wastageHistory.reduce((s, w) => s + w.totalLoss, 0),
                    currency,
                    dialect
                  )}`}
                  density={tableDensity}
                  onToggleDensity={() =>
                    setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
                  }
                >
                  <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}>
                    <thead>
                      <tr>
                        <th>رقم الإذن</th>
                        <th>الصنف والكمية</th>
                        <th>سبب الهالك</th>
                        <th>قيمة الخسارة</th>
                        <th>التاريخ والمسؤول</th>
                      </tr>
                    </thead>
                    <tbody>
                      {wastageHistory.map((w) => (
                        <tr key={w.id}>
                          <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                            {w.voucherNo}
                          </td>
                          <td>
                            <div className="font-bold text-[var(--md-sys-color-on-surface)]">{w.productName}</div>
                            <div className="text-[11px] font-mono tabular-nums text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-semibold">
                              -{w.quantity} {w.unit}
                            </div>
                          </td>
                          <td>
                            <div className="font-medium text-[var(--md-sys-color-on-surface-variant)]">{w.reason}</div>
                            {w.notes && (
                              <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">{w.notes}</div>
                            )}
                          </td>
                          <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">
                            {formatCurrency(w.totalLoss, currency, dialect)}
                          </td>
                          <td className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                            <div className="font-semibold text-[var(--md-sys-color-on-surface)]">{w.reportedBy}</div>
                            <div className="font-mono tabular-nums text-[10px] text-[var(--md-sys-color-on-surface-variant)]">{w.date}</div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Md3DataTableShell>
              )}
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'batches' && (
        <BatchesAndBranchesPanel
          products={products}
          branches={branches}
          currentBranch={currentBranch}
          currency={currency}
          dialect={dialect}
          onAddBatchLot={onAddBatchLot}
        />
      )}

      {/* SideDrawer: Stock Bin Card Ledger (كارت حركة الصنف التفصيلي) */}
      <SideDrawer
        isOpen={Boolean(binCardProduct)}
        onClose={() => setBinCardProduct(null)}
        title={
          binCardProduct
            ? `كارت حركة الصنف التفصيلي — ${binCardProduct.nameEg}`
            : 'كارت حركة الصنف التفصيلي'
        }
        subtitle={
          binCardProduct
            ? `كود: ${binCardProduct.sku} · الباركود: ${binCardProduct.barcode} · الوحدة: ${binCardProduct.unit}`
            : undefined
        }
        icon={<FileSpreadsheet className="h-4 w-4" />}
        widthClass="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setBinCardProduct(null)}
              className="h-9 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors text-xs"
            >
              إغلاق
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-all text-xs"
            >
              <Printer className="h-4 w-4" />
              <span>طباعة كارت الصنف</span>
            </button>
          </>
        }
      >
        {binCardProduct && (
          <div className="space-y-4 text-xs">
            {/* Bin Card Summary KPIs */}
            <Md3KpiGrid columnsClass="grid-cols-2 sm:grid-cols-4">
              <MetricCell
                label="الرصيد الدفتري الحالي"
                value={`${binCardProduct.stock} ${binCardProduct.unit}`}
                tone="obsidian"
              />
              <MetricCell
                label="متوسط التكلفة المرجح"
                value={formatCurrency(binCardProduct.cost, currency, dialect)}
              />
              <MetricCell
                label="سعر البيع الحالي"
                value={formatCurrency(binCardProduct.price, currency, dialect)}
                tone="success"
              />
              <MetricCell
                label="تاريخ انتهاء الصلاحية"
                value="2027-03-30"
                footnote="صالحة للتداول"
                tone="success"
              />
            </Md3KpiGrid>

            {/* Chronological Ledger Table */}
            <div className="md3-table-wrap bg-[var(--md-sys-color-surface-container-lowest)]">
              <table className="md3-table is-compact">
                <thead>
                  <tr>
                    <th>التاريخ والوقت</th>
                    <th>نوع الحركة</th>
                    <th>رقم المستند</th>
                    <th className="text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">وارد (+)</th>
                    <th className="text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">منصرف (-)</th>
                    <th>الرصيد بعد الحركة</th>
                    <th>المسؤول / البيان</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">2026-09-01 09:00</td>
                    <td className="font-semibold text-[var(--md-sys-color-on-surface)]">رصيد أول المدة</td>
                    <td className="font-mono tabular-nums">OPEN-2026</td>
                    <td className="font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                      +{Math.max(10, binCardProduct.stock - 5)}
                    </td>
                    <td className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">0</td>
                    <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                      {Math.max(10, binCardProduct.stock - 5)}
                    </td>
                    <td className="text-[var(--md-sys-color-on-surface-variant)]">جرد افتتاحي معتمد</td>
                  </tr>
                  <tr>
                    <td className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">2026-09-18 14:20</td>
                    <td className="font-semibold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">إذن إضافة مشتريات</td>
                    <td className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)] font-semibold">GRN-2026-089</td>
                    <td className="font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">+15</td>
                    <td className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">0</td>
                    <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                      {Math.max(10, binCardProduct.stock - 5) + 15}
                    </td>
                    <td className="text-[var(--md-sys-color-on-surface-variant)]">توريد بضاعة من المورد المعتمد</td>
                  </tr>
                  <tr>
                    <td className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">2026-09-28 11:45</td>
                    <td className="font-semibold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">منصرف مبيعات الكاشير</td>
                    <td className="font-mono tabular-nums">POS-DAILY</td>
                    <td className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">0</td>
                    <td className="font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">-10</td>
                    <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                      {binCardProduct.stock}
                    </td>
                    <td className="text-[var(--md-sys-color-on-surface-variant)]">خصم آلي من فواتير نقطة البيع</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </SideDrawer>

      {/* Modal: Thermal Barcode Sticker Studio (طباعة ملصقات الباركود والتسعير حسب النشاط) */}
      <ModalShell
        isOpen={Boolean(barcodeLabelProduct)}
        onClose={() => setBarcodeLabelProduct(null)}
        title="استوديو طباعة ستيكرات الباركود والتسعير الحراري (40×25 / 50×30 مم)"
        subtitle="مخصص لنشاط المنشأة ومتوافق مع طابعات الباركود الحرارية Xprinter / Zebra"
        icon={<Barcode className="h-4 w-4" />}
        maxWidthClass="max-w-lg"
        footer={
          barcodeLabelProduct && (
            <>
              <button
                type="button"
                onClick={() => setBarcodeLabelProduct(null)}
                className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors text-xs"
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
                className="px-5 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-all text-xs"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة ({labelCopies}) ملصق باركود حراري الآن</span>
              </button>
            </>
          )
        }
      >
        {barcodeLabelProduct && (
          <div className="space-y-4 text-xs">
            {/* Product Selector inside Barcode Studio */}
            <div>
              <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                اختر الصنف المراد طباعة ستيكر الباركود له:
              </label>
              <select
                value={barcodeLabelProduct.id}
                onChange={(e) => {
                  const found = products.find((p) => p.id === e.target.value);
                  if (found) setBarcodeLabelProduct(found);
                }}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
                <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                  مقاس الاستيكر:
                </label>
                <select
                  value={labelSize}
                  onChange={(e) => setLabelSize(e.target.value as any)}
                  className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 font-medium text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                >
                  <option value="38x25">40 × 25 مم (قياسي)</option>
                  <option value="50x30">50 × 30 مم (كبير)</option>
                </select>
              </div>
              <div>
                <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                  عدد الملصقات:
                </label>
                <input
                  type="number"
                  min="1"
                  max="200"
                  value={labelCopies}
                  onChange={(e) => setLabelCopies(Math.max(1, Number(e.target.value)))}
                  className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 font-mono tabular-nums font-semibold text-center text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
              </div>
              <div>
                {isFashion ? (
                  <>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                      المقاس واللون:
                    </label>
                    <div className="flex gap-1">
                      <select
                        value={labelFashionSize}
                        onChange={(e) => setLabelFashionSize(e.target.value)}
                        className="w-16 h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2 font-mono tabular-nums font-semibold text-center text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
                        className="flex-1 min-w-0 h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 font-medium text-[11px] text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                      />
                    </div>
                  </>
                ) : isElectrical ? (
                  <>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                      بيان الضمان / الماركة:
                    </label>
                    <input
                      type="text"
                      value={labelElectricalWarranty}
                      onChange={(e) => setLabelElectricalWarranty(e.target.value)}
                      className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 font-medium text-[11px] text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </>
                ) : isBookstore ? (
                  <>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                      الطبعة / المرحلة الدراسية:
                    </label>
                    <input
                      type="text"
                      value={labelBookPublisher}
                      onChange={(e) => setLabelBookPublisher(e.target.value)}
                      className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 font-medium text-[11px] text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </>
                ) : isGym ? (
                  <>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                      صلاحية العضوية / الباقة:
                    </label>
                    <input
                      type="text"
                      value={labelGymDuration}
                      onChange={(e) => setLabelGymDuration(e.target.value)}
                      className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 font-medium text-[11px] text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </>
                ) : isCoffeeMill ? (
                  <>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                      حالة الإنتاج / نوع التغليف:
                    </label>
                    <input
                      type="text"
                      value={labelRoastLevel}
                      onChange={(e) => setLabelRoastLevel(e.target.value)}
                      className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 font-medium text-[11px] text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </>
                ) : isProduce ? (
                  <>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                      درجة الفرز / تاريخ القطف:
                    </label>
                    <input
                      type="text"
                      value={labelProduceGrade}
                      onChange={(e) => setLabelProduceGrade(e.target.value)}
                      className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 font-medium text-[11px] text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </>
                ) : isSalon ? (
                  <>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                      القسم / بيان الخدمة أو المنتج:
                    </label>
                    <input
                      type="text"
                      value={labelSalonSpecialist}
                      onChange={(e) => setLabelSalonSpecialist(e.target.value)}
                      className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 font-medium text-[11px] text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </>
                ) : isPerfumery ? (
                  <>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                      نسبة التركيز / الثبات:
                    </label>
                    <input
                      type="text"
                      value={labelPerfumeConc}
                      onChange={(e) => setLabelPerfumeConc(e.target.value)}
                      className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 font-medium text-[11px] text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </>
                ) : (
                  <>
                    <label className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">
                      تاريخ الصلاحية (EXP):
                    </label>
                    <input
                      type="date"
                      value={labelExpiryDate}
                      onChange={(e) => setLabelExpiryDate(e.target.value)}
                      className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 font-mono tabular-nums text-[11px] text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </>
                )}
              </div>
            </div>

            {/* Live Thermal Sticker Preview (Paper-white preserved for physical label accuracy) */}
            <div className="bg-[var(--md-sys-color-surface-container-low)] p-5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] flex flex-col items-center justify-center">
              <div
                className={`bg-white border border-dashed border-[#94A3B8] rounded-xl p-4 ${
                  labelSize === '50x30' ? 'w-80' : 'w-72'
                } text-center space-y-1.5`}
              >
                <div className="flex items-center justify-between text-[10px] font-bold text-[#334155] border-b border-[#E5E7EB] pb-1">
                  <span>{currentBranch.name}</span>
                  <span className="font-mono tabular-nums">{barcodeLabelProduct.sku}</span>
                </div>
                <div className="font-extrabold text-[#0F172A] text-sm truncate">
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
                <div className="font-mono tabular-nums font-semibold text-[11px] tracking-widest text-[#0F172A]">
                  {barcodeLabelProduct.barcode}
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-[#E5E7EB]">
                  <span className="text-[10px] text-[#475569] font-semibold truncate max-w-[140px]">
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
                  <span className="font-mono tabular-nums font-extrabold text-base text-[#0F172A]">
                    {barcodeLabelProduct.price.toFixed(2)} ج.م
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </ModalShell>

      {/* Modal: Direct Menu Photo Scanner & Importer */}
      {onImportMenuPackage && (
        <MenuPhotoImportModal
          isOpen={isMenuPhotoModalOpen}
          onClose={() => setIsMenuPhotoModalOpen(false)}
          businessType={businessType}
          defaultStoreName={storeName}
          currency={currency}
          dialect={dialect}
          existingProductsCount={products.length}
          onConfirmImport={(pkg, mode) => {
            onImportMenuPackage(pkg, mode);
            setCategoryFilter('all');
            setExcelImportBanner(
              mode === 'replace'
                ? `تم تنزيل منيو «${pkg.storeName || 'العميل'}» (${pkg.products.length} صنف / ${pkg.categories.length} أقسام) في شاشة الكاشير والمخزون بنجاح`
                : `تم دمج (${pkg.products.length}) صنف من الصور مع المنيو الحالي بنجاح`
            );
            setTimeout(() => setExcelImportBanner(null), 6500);
          }}
          onConfirmAndOpenPos={
            onNavigateToPos
              ? (pkg, mode) => {
                  onImportMenuPackage(pkg, mode);
                  setCategoryFilter('all');
                  onNavigateToPos();
                }
              : undefined
          }
        />
      )}

      {/* Modal: Offline Bulk Quick Price & Stock Matrix Editor */}
      <ModalShell
        isOpen={isPriceMatrixOpen}
        onClose={() => setIsPriceMatrixOpen(false)}
        title="محرر الأسعار والأرصدة السريع (تعديل جماعي فوري بدون إنترنت)"
        subtitle="عدّل سعر البيع والتكلفة والرصيد وأسعار الأحجام لأي صنف ثم اضغط حفظ التغييرات دفعة واحدة"
        icon={<SlidersHorizontal className="h-4 w-4" />}
        maxWidthClass="max-w-5xl"
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
              يتم الحفظ محلياً في قاعدة بيانات الجهاز المشفرة ويعمل فوراً في الكاشير
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPriceMatrixOpen(false)}
                className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSaveBulkPriceMatrix}
                className="px-5 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Check className="h-4 w-4" />
                <span>حفظ جميع الأسعار</span>
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
              <input
                type="text"
                value={matrixSearch}
                onChange={(e) => setMatrixSearch(e.target.value)}
                placeholder="ابحث بالاسم أو الكود داخل المحرر..."
                className="w-full h-10 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] pr-10 pl-4 text-xs text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <select
              aria-label="تصفية الأقسام في محرر الأسعار"
              value={matrixCategory}
              onChange={(e) => setMatrixCategory(e.target.value)}
              className="h-10 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-4 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            >
              {dynamicFilterCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} ({c.count})
                </option>
              ))}
            </select>
          </div>

          <div className="md3-table-wrap">
            <table className="md3-table is-compact">
              <thead>
                <tr>
                  <th>الصنف والقسم</th>
                  <th className="text-center w-28">سعر البيع</th>
                  <th className="text-center w-28">التكلفة</th>
                  <th className="text-center w-24">الرصيد</th>
                  <th>أسعار الأحجام / الأوزان</th>
                </tr>
              </thead>
              <tbody>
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
                    <tr key={item.id}>
                      <td>
                        <div className="font-bold text-[var(--md-sys-color-on-surface)]">{item.nameEg}</div>
                        <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
                          {item.categoryNameAr || item.category}
                        </div>
                      </td>
                      <td>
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
                          className="w-full rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-2 py-1.5 text-center font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </td>
                      <td>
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
                          className="w-full rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-2 py-1.5 text-center font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </td>
                      <td>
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
                          className="w-full rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-2 py-1.5 text-center font-mono tabular-nums text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-bold focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </td>
                      <td>
                        {item.variants && item.variants.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {item.variants.map((v, vIdx) => (
                              <label
                                key={v.id || vIdx}
                                className="inline-flex items-center gap-1 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-2.5 py-1"
                              >
                                <span className="text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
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
                                  className="w-16 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] px-1.5 py-0.5 text-center font-mono font-bold tabular-nums text-[11px]"
                                />
                              </label>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">سعر موحد</span>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </ModalShell>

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
