import { Dialect, DeliveryAggregatorConfig, VirtualBrand } from '../types';

export type AppLang = 'ar' | 'en';

export function normalizeLang(dialect?: Dialect | string): AppLang {
  if (dialect === 'en' || dialect === 'english') return 'en';
  return 'ar';
}

export const DEFAULT_DELIVERY_AGGREGATORS: DeliveryAggregatorConfig[] = [
  {
    id: 'direct',
    nameAr: 'توصيل مباشر (طيار المحل)',
    nameEn: 'Direct In-House',
    icon: '🛵',
    defaultCommissionPercent: 0,
    color: '#0F172A',
  },
  {
    id: 'talabat',
    nameAr: 'طلبات (Talabat)',
    nameEn: 'Talabat',
    icon: '🟠',
    defaultCommissionPercent: 15,
    color: '#ff5a00',
  },
  {
    id: 'hungerstation',
    nameAr: 'هنقرستيشن (HungerStation)',
    nameEn: 'HungerStation',
    icon: '🟡',
    defaultCommissionPercent: 18,
    color: '#f59e0b',
  },
  {
    id: 'jahez',
    nameAr: 'جاهز (Jahez)',
    nameEn: 'Jahez',
    icon: '🔴',
    defaultCommissionPercent: 16,
    color: '#e11d48',
  },
  {
    id: 'mrsool',
    nameAr: 'مرسول (Mrsool)',
    nameEn: 'Mrsool',
    icon: '🟢',
    defaultCommissionPercent: 14,
    color: '#10b981',
  },
  {
    id: 'careem',
    nameAr: 'كريم (Careem)',
    nameEn: 'Careem',
    icon: '🟢',
    defaultCommissionPercent: 15,
    color: '#059669',
  },
  {
    id: 'toyou',
    nameAr: 'تويو (ToYou)',
    nameEn: 'ToYou',
    icon: '🔵',
    defaultCommissionPercent: 16,
    color: '#2563eb',
  },
  {
    id: 'noon',
    nameAr: 'نون فود (Noon Food)',
    nameEn: 'Noon Food',
    icon: '🟡',
    defaultCommissionPercent: 15,
    color: '#eab308',
  },
];

export const DEFAULT_VIRTUAL_BRANDS: VirtualBrand[] = [
  {
    id: 'all',
    nameAr: 'جميع الماركات والبراندات',
    nameEn: 'All Virtual Brands',
    logoEmoji: '🏷️',
    color: '#0F172A',
  },
  {
    id: 'brand_main',
    nameAr: 'العلامة التجارية الرئيسية',
    nameEn: 'Main Store Brand',
    logoEmoji: '👑',
    color: '#0F172A',
    receiptHeader: 'الفرع والمطبخ الرئيسي',
  },
  {
    id: 'brand_burger',
    nameAr: 'برجر ستيشن آند سموك',
    nameEn: 'Burger Station & Smoke',
    logoEmoji: '🍔',
    color: '#d97706',
    receiptHeader: 'برجر ستيشن — مطبخ سحابي معتمد',
    receiptFooter: 'شكراً لاختياركم برجر ستيشن! نتمنى لكم وجبة شهية 🍔',
  },
  {
    id: 'brand_crispy',
    nameAr: 'كرسبي تشيكن كينج',
    nameEn: 'Crispy Chicken King',
    logoEmoji: '🍗',
    color: '#ea580c',
    receiptHeader: 'كرسبي تشيكن كينج — مطبخ سحابي',
    receiptFooter: 'أشهى دجاج مقرمش طازج يومياً 🍗',
  },
  {
    id: 'brand_patisserie',
    nameAr: 'سويت كريب آند وافل بار',
    nameEn: 'Sweet Crepe & Waffle Bar',
    logoEmoji: '🧁',
    color: '#e11d48',
    receiptHeader: 'سويت كريب — حلويات وباتيسري سحابي',
    receiptFooter: 'حلي يومك مع ألذ كريب ووافل طازج 🧁',
  },
];

export const I18N_DICTIONARY = {
  ar: {
    // Navigation
    pos: 'نقطة البيع',
    dashboard: 'الرئيسية',
    tables: 'الطاولات والصالة',
    delivery: 'طلبات التوصيل',
    kds: 'شاشة المطبخ والبار',
    inventory: 'الأصناف والمخزون',
    suppliers: 'الموردين والمشتريات',
    wholesale: 'العملاء والآجل',
    expenses: 'المصروفات والخزينة',
    staff: 'شؤون الموظفين',
    reports: 'التقارير المالية والضرائب',
    permissions: 'الإعدادات والصلاحيات',
    about: 'عن المنظومة',

    // Header & Global
    notifications: 'الإشعارات',
    shiftClosing: 'تقفيل الوردية',
    receiptSettings: 'إعدادات الفاتورة',
    devices: 'الأجهزة والشبكة',
    cloud: 'السحابة',
    cashier: 'الكاشير',
    breakLock: 'قفل مؤقت',
    logout: 'تسجيل خروج',
    language: 'اللغة',
    arabic: 'العربية (AR)',
    english: 'English (EN)',

    // POS Command Bar
    searchPlaceholder: 'ابحث عن صنف، كود، أو امسح الباركود...',
    barcodeBtn: 'باركود',
    heldOrders: 'المعلقة',
    refund: 'مرتجع',
    offers: 'العروض',
    drawerExpenses: 'مصروفات الدرج',
    xReport: 'تقرير X',
    cashDrawer: 'درج النقدية',
    touchMode: 'شاشات اللمس 15"',
    touchModeActive: 'وضع اللمس: كبير 15"',
    operations: 'العمليات',
    customerDisplay: 'شاشة العميل CDS',

    // Cart & Checkout
    invoiceTitle: 'فاتورة مبيعات',
    tableOrder: 'طلب صالة',
    takeawayOrder: 'تيك أواي / سفري',
    deliveryOrder: 'توصيل دليفري',
    clearCart: 'مسح السلة',
    holdOrder: 'تعليق الفاتورة',
    subtotal: 'المجموع الفرعي',
    discount: 'الخصم',
    tax: 'ضريبة القيمة المضافة',
    deliveryFee: 'خدمة التوصيل',
    serviceCharge: 'خدمة الصالة',
    total: 'الإجمالي المطلوب',
    checkoutBtn: 'إتمام الفاتورة والطباعة',
    customerPanel: 'العميل وبرنامج الولاء',

    // Payment Methods
    pmCash: 'كاش',
    pmCard: 'فيزا/شبكة',
    pmInstapay: 'انستاباي',
    pmSplit: 'مختلط',
    pmCredit: 'آجل/ذمم',
    pmMada: 'مدى (Mada)',
    pmStcPay: 'STC Pay',
    pmApplePay: 'Apple Pay',
    pmTabby: 'تابي (Tabby)',
    pmTamara: 'تمارا (Tamara)',
    pmVodafone: 'فودافون كاش',
    pmFawry: 'فوري (Fawry)',
    pmAman: 'أمان (Aman)',

    // Cloud Kitchen & Aggregators
    virtualBrand: 'العلامة التجارية',
    aggregatorPlatform: 'منصة التوصيل',
    aggregatorCommission: 'عمولة المنصة',
    netAfterCommission: 'الصافي بعد العمولة',
    platformOrderNum: 'رقم طلب المنصة',

    // Advisor
    businessAdvisor: 'المستشار التجاري الذكي',
    dailyBurnRate: 'معدل السحب اليومي',
    daysLeft: 'أيام متبقية',
    deadStock: 'أصناف راكدة',
    stockoutRisk: 'خطر نفاد المخزون',
    smartRecommendations: 'توصيات ذكية',
  },
  en: {
    // Navigation
    pos: 'Point of Sale',
    dashboard: 'Dashboard',
    tables: 'Dining Tables',
    delivery: 'Delivery Orders',
    kds: 'Kitchen Display',
    inventory: 'Inventory & Stock',
    suppliers: 'Suppliers & Purchases',
    wholesale: 'Customers & Credit',
    expenses: 'Expenses & Treasury',
    staff: 'Staff & Payroll',
    reports: 'Financial & Tax Reports',
    permissions: 'Settings & Permissions',
    about: 'About System',

    // Header & Global
    notifications: 'Notifications',
    shiftClosing: 'Shift Closing',
    receiptSettings: 'Receipt Settings',
    devices: 'Devices & Connections',
    cloud: 'Cloud Sync',
    cashier: 'Cashier',
    breakLock: 'Lock Screen',
    logout: 'Logout',
    language: 'Language',
    arabic: 'العربية (AR)',
    english: 'English (EN)',

    // POS Command Bar
    searchPlaceholder: 'Search item, SKU, or scan barcode...',
    barcodeBtn: 'Barcode',
    heldOrders: 'Held Orders',
    refund: 'Refund (F9)',
    offers: 'Offers',
    drawerExpenses: 'Petty Cash',
    xReport: 'X-Report',
    cashDrawer: 'Drawer (F12)',
    touchMode: '15" Touch Mode',
    touchModeActive: 'Touch: 15" Active',
    operations: 'Operations',
    customerDisplay: 'Customer Display CDS',

    // Cart & Checkout
    invoiceTitle: 'Sales Invoice',
    tableOrder: 'Dine-In',
    takeawayOrder: 'Takeaway',
    deliveryOrder: 'Delivery',
    clearCart: 'Clear Cart',
    holdOrder: 'Hold Order (F8)',
    subtotal: 'Subtotal',
    discount: 'Discount',
    tax: 'VAT Tax',
    deliveryFee: 'Delivery Fee',
    serviceCharge: 'Service Charge',
    total: 'Final Total',
    checkoutBtn: 'Checkout & Print (F2)',
    customerPanel: 'Customer & Loyalty Points',

    // Payment Methods
    pmCash: 'Cash (F2)',
    pmCard: 'Card/Mada (F4)',
    pmInstapay: 'InstaPay',
    pmSplit: 'Split Pay',
    pmCredit: 'Credit/Debt',
    pmMada: 'MADA',
    pmStcPay: 'STC Pay',
    pmApplePay: 'Apple Pay',
    pmTabby: 'Tabby',
    pmTamara: 'Tamara',
    pmVodafone: 'Vodafone Cash',
    pmFawry: 'Fawry',
    pmAman: 'Aman',

    // Cloud Kitchen & Aggregators
    virtualBrand: 'Virtual Brand',
    aggregatorPlatform: 'Delivery Platform',
    aggregatorCommission: 'Platform Commission',
    netAfterCommission: 'Net After Commission',
    platformOrderNum: 'Platform Order #',

    // Advisor
    businessAdvisor: 'Smart Business Advisor',
    dailyBurnRate: 'Daily Burn Rate',
    daysLeft: 'Days Until Stockout',
    deadStock: 'Dead Stock / Zero Sales',
    stockoutRisk: 'Stockout Risk Alert',
    smartRecommendations: 'Actionable Insights',
  },
};

export function t(key: keyof typeof I18N_DICTIONARY.ar, dialect?: Dialect | string): string {
  const lang = normalizeLang(dialect);
  return I18N_DICTIONARY[lang]?.[key] || I18N_DICTIONARY.ar[key] || key;
}
