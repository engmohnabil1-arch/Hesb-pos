import {
  Product,
  Order,
  RoastingBatch,
  Supplier,
  Expense,
  Employee,
  Branch,
  BOMRecipe,
  WholesaleCustomer,
  KdsTicket,
  CafeTable,
  DeliveryDriver,
  DeliveryCustomer,
  BusinessActivityMode,
  ShiftZReport,
  AuditLogEntry,
} from '../types';
import { hashCredential } from '../utils/securityEngine';
import { INITIAL_ELECTRICAL_PRODUCTS } from '../sectors/electrical_hardware/seedData';
import { INITIAL_PATISSERIE_PRODUCTS } from '../sectors/patisserie_sweets/seedData';
import { INITIAL_GYM_PRODUCTS } from '../sectors/gym_fitness/seedData';
import { INITIAL_SUPERMARKET_PRODUCTS } from '../sectors/supermarket/seedData';
import { INITIAL_PRODUCE_MARKET_PRODUCTS } from '../sectors/produce_market/seedData';
import { INITIAL_COFFEE_MILL_PRODUCTS } from '../sectors/coffee_mill_only/seedData';
import { INITIAL_RESTAURANT_PRODUCTS } from '../sectors/restaurant_cafe/seedData';
import { INITIAL_CAFE_PRODUCTS } from '../sectors/cafe_only/seedData';
import { INITIAL_FASHION_PRODUCTS } from '../sectors/retail_fashion/seedData';
import { INITIAL_PERFUMERY_PRODUCTS } from '../sectors/perfumery/seedData';
import { INITIAL_BOOKSTORE_PRODUCTS } from '../sectors/bookstore_stationary/seedData';
import {
  INITIAL_BEAUTY_SALON_MEN_PRODUCTS,
  INITIAL_BEAUTY_SALON_WOMEN_PRODUCTS,
  INITIAL_BEAUTY_SALON_PRODUCTS,
} from '../sectors/beauty_salon/seedData';
import { INITIAL_GENERAL_COMMERCIAL_PRODUCTS } from '../sectors/general_commercial/seedData';

export {
  INITIAL_ELECTRICAL_PRODUCTS,
  INITIAL_PATISSERIE_PRODUCTS,
  INITIAL_GYM_PRODUCTS,
  INITIAL_SUPERMARKET_PRODUCTS,
  INITIAL_PRODUCE_MARKET_PRODUCTS,
  INITIAL_COFFEE_MILL_PRODUCTS,
  INITIAL_RESTAURANT_PRODUCTS,
  INITIAL_CAFE_PRODUCTS,
  INITIAL_FASHION_PRODUCTS,
  INITIAL_PERFUMERY_PRODUCTS,
  INITIAL_BOOKSTORE_PRODUCTS,
  INITIAL_BEAUTY_SALON_MEN_PRODUCTS,
  INITIAL_BEAUTY_SALON_WOMEN_PRODUCTS,
  INITIAL_BEAUTY_SALON_PRODUCTS,
  INITIAL_GENERAL_COMMERCIAL_PRODUCTS,
};

declare const __HESBA_BUILD_SECTOR__: string | null | undefined;

export const INITIAL_BRANCHES: Branch[] = [
  {
    id: 'b1',
    name: 'الفرع الرئيسي',
    city: 'القاهرة',
    taxNumber: '300-847-921',
    phone: '+20 102 345 6789',
    isMainRoastery: true,
  },
];

export const INITIAL_PRODUCTS: Product[] = getInitialProductsForActivity();

function pickInitialSeedProduct(index: number): Product {
  return (
    INITIAL_PRODUCTS[index] ||
    INITIAL_PRODUCTS[0] || {
      id: `fallback-${index}`,
      sku: `FB-${index}`,
      barcode: '',
      nameAr: 'صنف افتراضي',
      nameEg: 'صنف افتراضي',
      nameEn: 'Default Item',
      price: 0,
      cost: 0,
      stock: 0,
      unit: 'قطعة',
      category: 'hot_drinks',
      imageUrl: '',
      lowStockThreshold: 1,
    }
  );
}
// Sector product arrays extracted to src/sectors/<sector_id>/seedData.ts and re-exported above.

export const INITIAL_BATCHES: RoastingBatch[] = [];

export const INITIAL_SUPPLIERS: Supplier[] = [
  {
    id: 'sup-1',
    name: 'الشركة الوطنية للحوم والدواجن الطازجة',
    contactPerson: 'أ/ إبراهيم منصور',
    phone: '+20 100 123 9988',
    email: 'orders@national-meats.eg',
    originCountries: ['بلدي طازج', 'مبرد معتمد'],
    rating: 4.9,
    balanceDue: 45000,
    totalPurchases: 620000,
    lastDelivery: '2026-09-18',
    status: 'active',
  },
  {
    id: 'sup-2',
    name: 'مجموعة جهينة للألبان والأجبان والعصائر',
    contactPerson: 'م/ عبد الله الشافعي',
    phone: '+20 111 987 6543',
    email: 'sales@dairy-supply.eg',
    originCountries: ['منتجات ألبان', 'أجبان طبيعية'],
    rating: 5.0,
    balanceDue: 0,
    totalPurchases: 480000,
    lastDelivery: '2026-09-12',
    status: 'active',
  },
  {
    id: 'sup-3',
    name: 'المتحدة للتوريدات الغذائية وعبوات التغليف',
    contactPerson: 'م/ مارك عادل',
    phone: '+20 122 456 7890',
    email: 'supply@united-foodservice.eg',
    originCountries: ['خامات غذائية', 'عبوات حرارية'],
    rating: 4.7,
    balanceDue: 18500,
    totalPurchases: 310000,
    lastDelivery: '2026-09-05',
    status: 'active',
  },
];

export const INITIAL_EXPENSES: Expense[] = [
  {
    id: 'exp-1',
    title: 'توريد لحوم ودواجن طازجة لقسم المشويات والمطبخ',
    category: 'raw_materials',
    amount: 32500,
    date: '2026-09-22',
    branch: 'الفرع الرئيسي - المعادي',
    paidTo: 'الشركة الوطنية للحوم والدواجن',
    receiptNumber: 'INV-SUP-9941',
    approvedBy: 'م/ سارة الجيار',
  },
  {
    id: 'exp-2',
    title: 'صيانة دورية لخط التبريد وثلاجات العرض',
    category: 'maintenance',
    amount: 4800,
    date: '2026-09-20',
    branch: 'الفرع الرئيسي - المعادي',
    paidTo: 'المركز الهندسي للتبريد التجاري',
    receiptNumber: 'SRV-8823',
    approvedBy: 'أحمد فؤاد',
  },
  {
    id: 'exp-3',
    title: 'عبوات حفظ حراري وأكياس مطبوعة لطلبات التوصيل',
    category: 'packaging',
    amount: 9200,
    date: '2026-09-15',
    branch: 'الفرع الرئيسي - المعادي',
    paidTo: 'المتحدة للتوريدات والتغليف',
    receiptNumber: 'PKG-3041',
    approvedBy: 'م/ سارة الجيار',
  },
  {
    id: 'exp-4',
    title: 'فاتورة الكهرباء والغاز الشهرية للفرع',
    category: 'utilities',
    amount: 11800,
    date: '2026-09-10',
    branch: 'الفرع الرئيسي - المعادي',
    paidTo: 'شركة توزيع الكهرباء والغاز',
    receiptNumber: 'ELEC-9281',
    approvedBy: 'محمود عبد الرحمن',
  },
];

export const INITIAL_EMPLOYEES: Employee[] = [
  {
    id: 'emp-1',
    name: 'الشيف أحمد فؤاد الشناوي',
    username: 'kitchen',
    password: hashCredential(String(0x4d2)),
    role: 'head_roaster',
    phone: '+20 101 234 5678',
    nationalId: '28910150102938',
    branch: 'الفرع الرئيسي - المعادي',
    baseSalary: 28000,
    joinDate: '2022-03-01',
    shift: 'صباحي (8 ص - 4 م)',
    attendanceStatus: 'present',
    checkInTime: '07:55 ص',
    photoUrl:
      '',
    monthlyOrdersHandled: 420,
  },
  {
    id: 'emp-2',
    name: 'م/ سارة الجيار',
    username: 'admin',
    password: hashCredential(String(0x4d2)),
    role: 'branch_manager',
    phone: '+20 102 987 6543',
    nationalId: '29204080104829',
    branch: 'الفرع الرئيسي - المعادي',
    baseSalary: 32000,
    joinDate: '2021-08-15',
    shift: 'إدارة وتشغيل',
    attendanceStatus: 'present',
    checkInTime: '08:45 ص',
    photoUrl:
      '',
    monthlyOrdersHandled: 890,
  },
  {
    id: 'emp-3',
    name: 'كريم عاشور',
    username: 'cashier',
    password: hashCredential(String(0).padStart(4, '0')),
    role: 'senior_barista',
    phone: '+20 114 887 7665',
    nationalId: '29705200109923',
    branch: 'الفرع الرئيسي - المعادي',
    baseSalary: 16500,
    joinDate: '2023-01-10',
    shift: 'مسائي (4 م - 12 ص)',
    attendanceStatus: 'present',
    checkInTime: '03:50 م',
    photoUrl:
      '',
    monthlyOrdersHandled: 1140,
  },
  {
    id: 'emp-4',
    name: 'محمود عبد الرحمن',
    username: 'accountant',
    password: hashCredential(String(0x4d2)),
    role: 'accountant',
    phone: '+20 120 443 3221',
    nationalId: '28807140103382',
    branch: 'الفرع الرئيسي - المعادي',
    baseSalary: 21000,
    joinDate: '2022-11-01',
    shift: 'صباحي (9 ص - 5 م)',
    attendanceStatus: 'present',
    checkInTime: '08:50 ص',
    photoUrl:
      '',
    monthlyOrdersHandled: 340,
  },
];

export const INITIAL_ORDERS: Order[] = [
  {
    id: 'ord-1',
    orderNumber: 'ORD-10491',
    timestamp: 'اليوم 01:15 م',
    branch: 'الفرع الرئيسي - المعادي',
    cashierName: 'كريم عاشور',
    orderType: 'dine_in',
    tableNumber: 'طاولة 3',
    guestCount: 4,
    customerName: 'د. طارق المنشاوي',
    customerPhone: '01002233445',
    items: [
      {
        product: pickInitialSeedProduct(0),
        quantity: 2,
        notes: 'مع أرز بسمتي وسلطات طازجة',
      },
      {
        product: pickInitialSeedProduct(5),
        quantity: 2,
        notes: 'بارد فريش',
      },
    ],
    subtotal: 850,
    taxAmount: 119,
    discountAmount: 0,
    total: 969,
    paymentMethod: 'card',
    status: 'completed',
    invoiceQrData: 'ROYAL-POS|EGY-VAT-300847921|2026-09-25T13:15:00Z|969.00|119.00',
  },
  {
    id: 'ord-2',
    orderNumber: 'ORD-10492',
    timestamp: 'اليوم 02:30 م',
    branch: 'الفرع الرئيسي - المعادي',
    cashierName: 'كريم عاشور',
    orderType: 'takeaway',
    customerName: 'أ/ نرمين سامي',
    customerPhone: '01115566778',
    items: [
      {
        product: pickInitialSeedProduct(2),
        quantity: 2,
        notes: 'إكسترا جبنة شيدر',
      },
      {
        product: pickInitialSeedProduct(8),
        quantity: 1,
      },
    ],
    subtotal: 445,
    taxAmount: 62.3,
    discountAmount: 0,
    total: 507.3,
    paymentMethod: 'instapay',
    status: 'completed',
    invoiceQrData: 'ROYAL-POS|EGY-VAT-300847921|2026-09-25T14:30:00Z|507.30|62.30',
  },
  {
    id: 'ord-3',
    orderNumber: 'ORD-10493',
    timestamp: 'اليوم 03:15 م',
    branch: 'الفرع الرئيسي - المعادي',
    cashierName: 'كريم عاشور',
    orderType: 'delivery',
    customerName: 'م/ شريف عثمان',
    customerPhone: '01224455667',
    deliveryDetails: {
      customerPhone: '01224455667',
      customerAddress: 'المعادي - دجلة شارع 206 عمارة 14 الدور 3 شقة 6',
      buildingFloor: 'الدور 3 - شقة 6',
      deliveryFee: 25,
      driverId: 'drv-1',
      driverName: 'كابتن أحمد سمير',
      driverCommission: 15,
      storeFeeShare: 10,
      status: 'out_for_delivery',
    },
    items: [
      {
        product: pickInitialSeedProduct(3),
        quantity: 2,
        notes: 'أطراف محشية جبنة',
      },
      {
        product: pickInitialSeedProduct(6),
        quantity: 2,
      },
    ],
    subtotal: 670,
    taxAmount: 93.8,
    discountAmount: 0,
    total: 788.8,
    paymentMethod: 'cash',
    status: 'completed',
    invoiceQrData: 'ROYAL-POS|EGY-VAT-300847921|2026-09-25T15:15:00Z|788.80|93.80',
  },
];

export const INITIAL_TABLES: CafeTable[] = [
  {
    id: 'tbl-1',
    tableNumber: 'T1',
    section: 'الصالة الداخلية',
    capacity: 4,
    status: 'occupied',
    activeOrder: {
      orderNumber: 'ORD-10495',
      customerName: 'م/ رامي فهمي',
      guestCount: 2,
      openedAt: 'منذ 25 دقيقة',
      subtotal: 430,
      items: [
        {
          product: pickInitialSeedProduct(0),
          quantity: 1,
          notes: 'تسوية ويل دن',
        },
        {
          product: pickInitialSeedProduct(6),
          quantity: 1,
        },
      ],
    },
  },
  {
    id: 'tbl-2',
    tableNumber: 'T2',
    section: 'الصالة الداخلية',
    capacity: 2,
    status: 'available',
  },
  {
    id: 'tbl-3',
    tableNumber: 'T3',
    section: 'الصالة الداخلية',
    capacity: 6,
    status: 'available',
  },
  {
    id: 'tbl-4',
    tableNumber: 'T4',
    section: 'الصالة الداخلية',
    capacity: 4,
    status: 'available',
  },
  {
    id: 'tbl-5',
    tableNumber: 'T5',
    section: 'التراس الخارجي',
    capacity: 4,
    status: 'occupied',
    activeOrder: {
      orderNumber: 'ORD-10496',
      customerName: 'د. ياسمين خالد',
      guestCount: 3,
      openedAt: 'منذ 15 دقيقة',
      subtotal: 485,
      items: [
        { product: pickInitialSeedProduct(2), quantity: 2 },
        { product: pickInitialSeedProduct(7), quantity: 1 },
      ],
    },
  },
  {
    id: 'tbl-6',
    tableNumber: 'T6',
    section: 'التراس الخارجي',
    capacity: 2,
    status: 'available',
  },
  {
    id: 'tbl-7',
    tableNumber: 'T7',
    section: 'التراس الخارجي',
    capacity: 4,
    status: 'available',
  },
  {
    id: 'tbl-8',
    tableNumber: 'VIP 1',
    section: 'ركن العائلات VIP',
    capacity: 6,
    status: 'available',
  },
  {
    id: 'tbl-9',
    tableNumber: 'VIP 2',
    section: 'ركن العائلات VIP',
    capacity: 8,
    status: 'available',
  },
];

export const INITIAL_DRIVERS: DeliveryDriver[] = [
  {
    id: 'drv-1',
    name: 'كابتن أحمد سمير',
    phone: '01019283746',
    vehicle: 'موتوسيكل',
    licensePlate: 'س د ق 4921',
    commissionType: 'fixed_per_order',
    commissionValue: 15,
    status: 'on_delivery',
    activeDeliveriesCount: 1,
    completedOrdersToday: 6,
    totalCollectedCashToday: 2150,
    earnedCommissionToday: 90,
    storeDueAmountToday: 2060,
  },
  {
    id: 'drv-2',
    name: 'كابتن محمد صابر',
    phone: '01128374655',
    vehicle: 'سكوتر',
    licensePlate: 'ط ع ن 1083',
    commissionType: 'percent_of_fee',
    commissionValue: 75,
    status: 'available',
    activeDeliveriesCount: 0,
    completedOrdersToday: 8,
    totalCollectedCashToday: 2840,
    earnedCommissionToday: 150,
    storeDueAmountToday: 2690,
  },
  {
    id: 'drv-3',
    name: 'كابتن إسلام فوزي',
    phone: '01298473622',
    vehicle: 'موتوسيكل',
    licensePlate: 'ج هـ ر 8832',
    commissionType: 'fixed_salary',
    commissionValue: 0,
    status: 'available',
    activeDeliveriesCount: 0,
    completedOrdersToday: 5,
    totalCollectedCashToday: 1720,
    earnedCommissionToday: 0,
    storeDueAmountToday: 1720,
  },
];

export const INITIAL_RECIPES: BOMRecipe[] = [
  {
    id: 'rec-1',
    productName: 'ميكس جريل مشويات ملكي',
    category: 'المشويات والأطباق الرئيسية',
    ingredients: [
      { name: 'لحم كباب وكفتة بلدي صافي', amount: 250, unit: 'جرام', cost: 115 },
      { name: 'شيش طاووق متبل طازج', amount: 150, unit: 'جرام', cost: 45 },
      { name: 'أرز بسمتي بالخلطة وسلطات وطحينة', amount: 250, unit: 'جرام', cost: 35 },
    ],
    totalCost: 195,
    sellingPrice: 340,
    profitMargin: 42.6,
  },
  {
    id: 'rec-2',
    productName: 'دبل سماش برجر أنجوس شيدر',
    category: 'الساندوتشات والبرجر',
    ingredients: [
      { name: 'قطعتين برجر أنجوس بقري صافي', amount: 200, unit: 'جرام', cost: 62 },
      { name: 'جبنة شيدر طبيعي وصوص خاص وخبز بريوش', amount: 1, unit: 'حصة', cost: 21 },
      { name: 'بطاطس فرايز مقرمشة', amount: 120, unit: 'جرام', cost: 12 },
    ],
    totalCost: 95,
    sellingPrice: 185,
    profitMargin: 48.6,
  },
  {
    id: 'rec-3',
    productName: 'بيتزا تشيكن رانش إيطالي (كبير)',
    category: 'البيتزا والمخبوزات',
    ingredients: [
      { name: 'عجينة إيطالي طازجة وصوص رانش', amount: 320, unit: 'جرام', cost: 28 },
      { name: 'صدور دجاج مشوية ومشروم', amount: 160, unit: 'جرام', cost: 45 },
      { name: 'جبنة موتزاريلا طبيعية 100%', amount: 180, unit: 'جرام', cost: 42 },
    ],
    totalCost: 115,
    sellingPrice: 245,
    profitMargin: 53.1,
  },
];

export const INITIAL_WHOLESALE: WholesaleCustomer[] = [
  {
    id: 'ws-1',
    businessName: 'شركة النيل للاستشارات الهندسية (توريد وجبات يومية)',
    contactPerson: 'أ/ كريم المنصوري',
    phone: '+20 100 882 1199',
    address: 'القاهرة - المعادي شارع النصر',
    balanceDue: 14500,
    creditLimit: 50000,
    discountRate: 10,
    lastOrderDate: '2026-09-22',
  },
  {
    id: 'ws-2',
    businessName: 'مستشفى المعادي التخصصي (تعاقد كافيتريا وإعاشة)',
    contactPerson: 'م/ عادل عبد المجيد',
    phone: '+20 112 449 8833',
    address: 'القاهرة - كورنيش المعادي',
    balanceDue: 0,
    creditLimit: 80000,
    discountRate: 15,
    lastOrderDate: '2026-09-18',
  },
  {
    id: 'ws-3',
    businessName: 'أكاديمية المستقبل الدولية (توريد أغذية ومشروبات)',
    contactPerson: 'أ/ حسام السعيد',
    phone: '+20 120 771 2233',
    address: 'القاهرة الجديدة - التجمع الخامس',
    balanceDue: 28000,
    creditLimit: 100000,
    discountRate: 12,
    lastOrderDate: '2026-09-24',
  },
];

export const INITIAL_KDS_TICKETS: KdsTicket[] = [
  {
    id: 'kds-1',
    orderNumber: 'ORD-10493',
    customerName: 'طاولة 3 - صالة',
    timestamp: 'منذ 4 دقائق',
    elapsedMinutes: 4,
    status: 'preparing',
    items: [
      {
        name: 'ميكس جريل مشويات ملكي',
        quantity: 2,
        notes: 'سبايسي 🌶️ - مع أرز بسمتي وطحينة',
      },
      { name: 'بطاطس كريسبي بصوص الشيدر', quantity: 1, notes: 'بدون هالبينو' },
    ],
  },
  {
    id: 'kds-2',
    orderNumber: 'ORD-10494',
    customerName: 'دليفري - م/ شريف عثمان',
    timestamp: 'منذ دقيقة واحدة',
    elapsedMinutes: 1,
    status: 'new',
    items: [
      {
        name: 'بيتزا تشيكن رانش إيطالي (كبير)',
        quantity: 2,
        notes: 'أطراف محشية جبنة شيدر',
      },
      { name: 'دبل سماش برجر أنجوس شيدر', quantity: 2, notes: 'تسوية ويل دن' },
    ],
  },
  {
    id: 'kds-3',
    orderNumber: 'ORD-10491',
    customerName: 'تيك أواي - أ/ نرمين سامي',
    timestamp: 'منذ 9 دقائق',
    elapsedMinutes: 9,
    status: 'ready',
    items: [
      { name: 'فيتوتشيني ألفريدو بالدجاج والمشروم', quantity: 1 },
      { name: 'سموزي مانجو طبيعي فريش', quantity: 2 },
    ],
  },
];

export const INITIAL_DELIVERY_CUSTOMERS: DeliveryCustomer[] = [
  {
    id: 'dc-1',
    name: 'م/ شريف عثمان',
    phone: '01224455667',
    altPhone: '01009988771',
    zone: 'المعادي - دجلة',
    address: 'المعادي - دجلة شارع 206 عمارة 14 الدور 3 شقة 6',
    buildingFloor: 'عمارة 14 - الدور 3 - شقة 6',
    landmark: 'بجوار المدرسة الأمريكية',
    defaultDeliveryFee: 25,
    notes: 'يفضل الأكل ساخن جداً مع صوص رانش إضافي',
    ordersCount: 14,
    totalSpent: 4850,
    lastOrderDate: '2026-09-25',
    lastOrderItems: [
      {
        product: pickInitialSeedProduct(3),
        quantity: 2,
      },
      {
        product: pickInitialSeedProduct(6),
        quantity: 2,
      },
    ],
  },
  {
    id: 'dc-2',
    name: 'د. طارق المنشاوي',
    phone: '01002233445',
    zone: 'المعادي - شارع 9',
    address: 'المعادي - شارع 9 الرئيسي برج الأطباء الدور 5 عيادة 502',
    buildingFloor: 'برج الأطباء - الدور 5',
    landmark: 'أمام محطة مترو المعادي',
    defaultDeliveryFee: 15,
    notes: 'عميل مميز VIP - يفضل المشويات بدون شطة',
    ordersCount: 22,
    totalSpent: 8420,
    lastOrderDate: '2026-09-25',
    lastOrderItems: [
      {
        product: pickInitialSeedProduct(0),
        quantity: 2,
        notes: 'بدون شطة',
      },
      {
        product: pickInitialSeedProduct(5),
        quantity: 2,
      },
    ],
  },
  {
    id: 'dc-3',
    name: 'أ/ نرمين سامي',
    phone: '01115566778',
    zone: 'المعادي - سرايات',
    address: 'سرايات المعادي شارع 10 فيلا 8 البوابة الجانبية',
    buildingFloor: 'فيلا 8 - الدور الأرضي',
    landmark: 'بجوار نادي المعادي',
    defaultDeliveryFee: 25,
    notes: 'الاتصال عند الوصول للبوابة الخارجية',
    ordersCount: 9,
    totalSpent: 2790,
    lastOrderDate: '2026-09-24',
    lastOrderItems: [
      {
        product: pickInitialSeedProduct(2),
        quantity: 2,
      },
      {
        product: pickInitialSeedProduct(7),
        quantity: 2,
      },
    ],
  },
];

// Extracted coffee_mill_only, perfumery, produce_market, beauty_salon catalogs to src/sectors/<sector>/seedData.ts

export function resolveActiveSalonGenderMode(
  explicitGender?: 'men_barber' | 'women_salon' | 'both'
): 'men_barber' | 'women_salon' {
  if (explicitGender === 'women_salon') return 'women_salon';
  if (explicitGender === 'men_barber') return 'men_barber';
  try {
    const raw = localStorage.getItem('royal_system_setup');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.salonGenderMode === 'women_salon') return 'women_salon';
      if (parsed?.salonGenderMode === 'men_barber') return 'men_barber';
    }
    const savedPos = localStorage.getItem('hisba_salon_gender_mode_v1');
    if (savedPos === 'women_salon') return 'women_salon';
  } catch (_e) {}
  return 'men_barber';
}

export function getInitialProductsForActivity(
  mode?: BusinessActivityMode,
  salonGender?: 'men_barber' | 'women_salon' | 'both'
): Product[] {
  const buildPinned =
    typeof __HESBA_BUILD_SECTOR__ === 'string' && __HESBA_BUILD_SECTOR__.length > 0
      ? __HESBA_BUILD_SECTOR__
      : null;
  const effectiveMode = buildPinned || mode || 'restaurant_cafe';

  if (effectiveMode === 'patisserie_sweets') return INITIAL_PATISSERIE_PRODUCTS;
  if (effectiveMode === 'gym_fitness') return INITIAL_GYM_PRODUCTS;
  if (effectiveMode === 'electrical_hardware') return INITIAL_ELECTRICAL_PRODUCTS;

  if (effectiveMode === 'supermarket') return INITIAL_SUPERMARKET_PRODUCTS;
  if (effectiveMode === 'cafe_only') return INITIAL_CAFE_PRODUCTS;
  if (effectiveMode === 'coffee_mill_only') return INITIAL_COFFEE_MILL_PRODUCTS;
  if (effectiveMode === 'retail_fashion') return INITIAL_FASHION_PRODUCTS;
  if (effectiveMode === 'general_commercial') return INITIAL_GENERAL_COMMERCIAL_PRODUCTS;
  if (effectiveMode === 'bookstore_stationary') return INITIAL_BOOKSTORE_PRODUCTS;
  if (effectiveMode === 'perfumery') return INITIAL_PERFUMERY_PRODUCTS;
  if (effectiveMode === 'produce_market') return INITIAL_PRODUCE_MARKET_PRODUCTS;
  if (effectiveMode === 'beauty_salon') {
    const resolvedGender = resolveActiveSalonGenderMode(salonGender);
    return resolvedGender === 'women_salon'
      ? INITIAL_BEAUTY_SALON_WOMEN_PRODUCTS
      : INITIAL_BEAUTY_SALON_MEN_PRODUCTS;
  }
  return INITIAL_RESTAURANT_PRODUCTS;
}

// PHASE 4 (seed tax truth): catalog list prices are tax-inclusive. The ledger reads
// order.taxAmount as-is (net = total - tax), so seed invoices must embed the 14% VAT
// instead of claiming taxAmount 0 on taxable goods (air fryers, clothes, perfume...).
const SEED_VAT_DIVISOR = 114;
function seedInclusiveTax(subtotal: number): number {
  return Math.round((Math.max(0, subtotal) * 14) / SEED_VAT_DIVISOR);
}

export function getInitialOrdersForActivity(
  mode?: BusinessActivityMode,
  salonGender?: 'men_barber' | 'women_salon' | 'both'
): Order[] {
  const prods = getInitialProductsForActivity(mode, salonGender);
  const p0 = prods[0] || pickInitialSeedProduct(0);
  const p1 = prods[1] || prods[0] || pickInitialSeedProduct(1);
  const p2 = prods[2] || prods[0] || pickInitialSeedProduct(2);
  const p3 = prods[3] || prods[1] || pickInitialSeedProduct(3);

  if (mode === 'general_commercial') {
    return [
      {
        id: 'ord-1',
        orderNumber: 'GCM-5041',
        timestamp: 'اليوم 11:30 ص',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'أ/ أحمد سامي عبد الرحمن',
        customerPhone: '01012345678',
        items: [
          { product: p0, quantity: 1, notes: 'جهاز منزلي — ضمان الوكيل سنة' },
          { product: prods[6] || p1, quantity: 2, notes: 'ترمس حراري ستانلس' },
        ],
        subtotal: p0.price + (prods[6]?.price || p1.price) * 2,
        taxAmount: seedInclusiveTax(p0.price + (prods[6]?.price || p1.price) * 2),
        discountAmount: 0,
        total: p0.price + (prods[6]?.price || p1.price) * 2,
        paymentMethod: 'instapay',
        status: 'completed',
      },
      {
        id: 'ord-2',
        orderNumber: 'GCM-5042',
        timestamp: 'اليوم 02:15 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'أ/ منى طارق مصطفى',
        customerPhone: '01098765432',
        items: [
          { product: p1, quantity: 1, notes: 'خلاط + مطحنة توابل' },
        ],
        subtotal: p1.price,
        taxAmount: seedInclusiveTax(p1.price),
        discountAmount: 0,
        total: p1.price,
        paymentMethod: 'card',
        status: 'completed',
      },
      {
        id: 'ord-3',
        orderNumber: 'GCM-5043',
        timestamp: 'اليوم 05:40 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'أ/ عمر خالد عبد العزيز',
        customerPhone: '01234567890',
        items: [
          { product: p3, quantity: 1, notes: 'مروحة ستاند 16 بوصة' },
        ],
        subtotal: p3.price,
        taxAmount: seedInclusiveTax(p3.price),
        discountAmount: 0,
        total: p3.price,
        paymentMethod: 'cash',
        status: 'completed',
      },
    ];
  }

  if (mode === 'gym_fitness') {
    return [
      {
        id: 'ord-1',
        orderNumber: 'GYM-2041',
        timestamp: 'اليوم 11:30 ص',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'كابتن أحمد طارق المنشاوي',
        customerPhone: '01012345678',
        items: [
          { product: p0, quantity: 1, notes: 'تجديد اشتراك شهري شامل — كارت GYM-101' },
          { product: prods[6] || p1, quantity: 2, notes: 'شيكر واي بروتين بعد التمرين' },
        ],
        subtotal: p0.price + (prods[6]?.price || p1.price) * 2,
        taxAmount: seedInclusiveTax(p0.price + (prods[6]?.price || p1.price) * 2),
        discountAmount: 0,
        total: p0.price + (prods[6]?.price || p1.price) * 2,
        paymentMethod: 'instapay',
        status: 'completed',
      },
      {
        id: 'ord-2',
        orderNumber: 'GYM-2042',
        timestamp: 'اليوم 02:15 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'كابتن كريم سامح الجندي',
        customerPhone: '01098765432',
        items: [
          { product: p1, quantity: 1, notes: 'اشتراك ربع سنوي 3 شهور + 2 InBody' },
        ],
        subtotal: p1.price,
        taxAmount: seedInclusiveTax(p1.price),
        discountAmount: 0,
        total: p1.price,
        paymentMethod: 'card',
        status: 'completed',
      },
      {
        id: 'ord-3',
        orderNumber: 'GYM-2043',
        timestamp: 'اليوم 05:40 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'كابتن عمر خالد عبد العزيز',
        customerPhone: '01234567890',
        items: [
          { product: p3, quantity: 1, notes: 'باقة 12 حصة Private PT مع كابتن اللياقة' },
        ],
        subtotal: p3.price,
        taxAmount: seedInclusiveTax(p3.price),
        discountAmount: 0,
        total: p3.price,
        paymentMethod: 'cash',
        status: 'completed',
      },
    ];
  }

  if (mode === 'electrical_hardware') {
    return [
      {
        id: 'ord-1',
        orderNumber: 'ELC-3011',
        timestamp: 'اليوم 12:10 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'م/ شريف عثمان (مقاولات وتشطيبات)',
        customerPhone: '01224455667',
        items: [
          { product: p0, quantity: 2, notes: 'شامل شهادة ضمان رسمية — سلك السويدي أصلي' },
          { product: p2, quantity: 6, notes: 'ضمان سنتين من تاريخ الفاتورة' },
        ],
        subtotal: p0.price * 2 + p2.price * 6,
        taxAmount: seedInclusiveTax(p0.price * 2 + p2.price * 6),
        discountAmount: 0,
        total: p0.price * 2 + p2.price * 6,
        paymentMethod: 'cash',
        status: 'completed',
      },
      {
        id: 'ord-2',
        orderNumber: 'ELC-3012',
        timestamp: 'اليوم 03:20 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'فني كهرباء / محمود عبد الفتاح',
        customerPhone: '01115566778',
        items: [
          { product: p3, quantity: 10, notes: 'خصم فني معتمد — ضمان سنة' },
          { product: prods[5] || p1, quantity: 4, notes: 'قاطع أوتوماتيك شنايدر أصلي' },
        ],
        subtotal: p3.price * 10 + (prods[5]?.price || p1.price) * 4,
        taxAmount: seedInclusiveTax(p3.price * 10 + (prods[5]?.price || p1.price) * 4),
        discountAmount: 0,
        total: p3.price * 10 + (prods[5]?.price || p1.price) * 4,
        paymentMethod: 'instapay',
        status: 'completed',
      },
    ];
  }

  if (mode === 'bookstore_stationary') {
    return [
      {
        id: 'ord-1',
        orderNumber: 'BKS-4011',
        timestamp: 'اليوم 11:00 ص',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'د. طارق المنشاوي',
        customerPhone: '01002233445',
        items: [
          { product: p0, quantity: 3, notes: 'رزم ورق A4 دبل إيه 80 جرام' },
          { product: p1, quantity: 4, notes: 'تصوير ليزر وتغليف سلك حلزوني للمذكرات' },
        ],
        subtotal: p0.price * 3 + p1.price * 4,
        taxAmount: seedInclusiveTax(p0.price * 3 + p1.price * 4),
        discountAmount: 0,
        total: p0.price * 3 + p1.price * 4,
        paymentMethod: 'cash',
        status: 'completed',
      },
      {
        id: 'ord-2',
        orderNumber: 'BKS-4012',
        timestamp: 'اليوم 02:45 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'أ/ نرمين سامي',
        customerPhone: '01115566778',
        items: [
          { product: p2, quantity: 3, notes: 'كشكول سلك جامعي 200 ورقة' },
          { product: prods[4] || p3, quantity: 2, notes: 'كتاب المعاصر طبعة حديثة' },
        ],
        subtotal: p2.price * 3 + (prods[4]?.price || p3.price) * 2,
        taxAmount: seedInclusiveTax(p2.price * 3),
        discountAmount: 0,
        total: p2.price * 3 + (prods[4]?.price || p3.price) * 2,
        paymentMethod: 'card',
        status: 'completed',
      },
    ];
  }

  if (mode === 'perfumery') {
    return [
      {
        id: 'ord-1',
        orderNumber: 'PRF-8011',
        timestamp: 'اليوم 12:15 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'أ/ طارق المنشاوي',
        customerPhone: '01002233445',
        items: [
          {
            product: p0,
            quantity: 1,
            notes: 'تركيبة PRF-101: سوفاج 50 مل (18 جرام زيت خام + مثبت فرنسي - تركيز 35%)',
          },
          { product: p3, quantity: 1, notes: 'تولة دهن عود كمبودي ملكي 12 مل' },
        ],
        subtotal: p0.price + p3.price,
        taxAmount: seedInclusiveTax(p0.price + p3.price),
        discountAmount: 0,
        total: p0.price + p3.price,
        paymentMethod: 'instapay',
        status: 'completed',
      },
      {
        id: 'ord-2',
        orderNumber: 'PRF-8012',
        timestamp: 'اليوم 04:30 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'أ/ نرمين سامي',
        customerPhone: '01115566778',
        items: [
          {
            product: p1,
            quantity: 1,
            notes: 'تركيبة PRF-102: بكرات روج 540 (50 مل + علبة هدايا قطيفة)',
          },
        ],
        subtotal: p1.price,
        taxAmount: seedInclusiveTax(p1.price),
        discountAmount: 0,
        total: p1.price,
        paymentMethod: 'card',
        status: 'completed',
      },
    ];
  }

  if (mode === 'produce_market') {
    return [
      {
        id: 'ord-1',
        orderNumber: 'VEG-9011',
        timestamp: 'اليوم 11:45 ص',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'أ/ نرمين سامي',
        customerPhone: '01115566778',
        items: [
          { product: p0, quantity: 2.5, notes: '2.5 كيلو طماطم بلدي فرز أول بالميزان' },
          { product: p1, quantity: 3, notes: '3 كيلو بطاطس تحمير رملية' },
          { product: p3, quantity: 2, notes: '2 كيلو مانجو عويس إسماعلاوي' },
        ],
        subtotal: Math.round(p0.price * 2.5 + p1.price * 3 + p3.price * 2),
        taxAmount: 0, // fresh produce is VAT-exempt by law (not missing data)
        discountAmount: 0,
        total: Math.round(p0.price * 2.5 + p1.price * 3 + p3.price * 2),
        paymentMethod: 'cash',
        status: 'completed',
      },
      {
        id: 'ord-2',
        orderNumber: 'VEG-9012',
        timestamp: 'اليوم 02:30 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'delivery',
        customerName: 'د. طارق المنشاوي',
        customerPhone: '01002233445',
        items: [
          { product: prods[6] || p2, quantity: 2, notes: 'طبق محشي متقور وجاهز عالحشو + خضرة مغسولة' },
        ],
        subtotal: (prods[6]?.price || p2.price) * 2,
        taxAmount: 0, // fresh produce is VAT-exempt by law (not missing data)
        discountAmount: 0,
        total: (prods[6]?.price || p2.price) * 2,
        paymentMethod: 'instapay',
        status: 'completed',
      },
    ];
  }

  if (mode === 'beauty_salon') {
    const resolvedGender = resolveActiveSalonGenderMode(salonGender);
    if (resolvedGender === 'women_salon') {
      return [
        {
          id: 'ord-1',
          orderNumber: 'SLN-9511',
          timestamp: 'اليوم 01:15 م',
          branch: 'الفرع الرئيسي - المعادي',
          cashierName: 'مدام سارة',
          orderType: 'takeaway',
          customerName: 'أ/ سارة المنشاوي',
          customerPhone: '01002233445',
          items: [
            {
              product: prods[4] || p1,
              quantity: 1,
              notes: 'تنفيذ: خبيرة الشعر ندى (عمولة 20% = 370 ج.م) — بروتين برازيلي أصلي',
            },
            {
              product: prods[2] || p2,
              quantity: 1,
              notes: 'تنفيذ: أخصائية البشرة مريم — تنظيف بشرة هيدرافيشال',
            },
          ],
          subtotal: (prods[4]?.price || p1.price) + (prods[2]?.price || p2.price),
          taxAmount: seedInclusiveTax((prods[4]?.price || p1.price) + (prods[2]?.price || p2.price)),
          discountAmount: 0,
          total: (prods[4]?.price || p1.price) + (prods[2]?.price || p2.price),
          paymentMethod: 'instapay',
          status: 'completed',
        },
        {
          id: 'ord-2',
          orderNumber: 'SLN-9512',
          timestamp: 'اليوم 04:40 م',
          branch: 'الفرع الرئيسي - المعادي',
          cashierName: 'مدام سارة',
          orderType: 'takeaway',
          customerName: 'آنسة مريم وائل',
          customerPhone: '01098765432',
          items: [
            {
              product: p0,
              quantity: 1,
              notes: 'تنفيذ: خبيرة الشعر ندى — غسيل وسشوار وبيبي ليس ويفي',
            },
          ],
          subtotal: p0.price,
          taxAmount: seedInclusiveTax(p0.price),
          discountAmount: 0,
          total: p0.price,
          paymentMethod: 'cash',
          status: 'completed',
        },
      ];
    }
    return [
      {
        id: 'ord-1',
        orderNumber: 'SLN-9511',
        timestamp: 'اليوم 01:15 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'أ/ كريم سامح',
        customerPhone: '01098765432',
        items: [
          {
            product: p0,
            quantity: 1,
            notes: 'تنفيذ: كرسي 1 (كابتن مازن) — قص وتدريج شعر وذقن كامل',
          },
          {
            product: prods[3] || p1,
            quantity: 1,
            notes: 'تنفيذ: كرسي 1 (كابتن مازن) — تنظيف بشرة رجالي بالبخار وماسك الفحم',
          },
        ],
        subtotal: p0.price + (prods[3]?.price || p1.price),
        taxAmount: seedInclusiveTax(p0.price + (prods[3]?.price || p1.price)),
        discountAmount: 0,
        total: p0.price + (prods[3]?.price || p1.price),
        paymentMethod: 'instapay',
        status: 'completed',
      },
      {
        id: 'ord-2',
        orderNumber: 'SLN-9512',
        timestamp: 'اليوم 04:40 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'كابتن طارق علام',
        customerPhone: '01002233445',
        items: [
          {
            product: p1,
            quantity: 1,
            notes: 'تنفيذ: كرسي 2 (كابتن مروان) — تحديد وتنعيم ذقن بالبخار والفوطة الساخنة',
          },
        ],
        subtotal: p1.price,
        taxAmount: seedInclusiveTax(p1.price),
        discountAmount: 0,
        total: p1.price,
        paymentMethod: 'cash',
        status: 'completed',
      },
    ];
  }

  if (mode === 'coffee_mill_only') {
    return [
      {
        id: 'ord-1',
        orderNumber: 'BAK-5011',
        timestamp: 'اليوم 11:20 ص',
        branch: 'الفرع الرئيسي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'أ/ طارق المنشاوي',
        customerPhone: '01002233445',
        items: [
          { product: p0, quantity: 3, notes: '3 كرواسون فرنسي بالزبدة والجبنة الرومي ساخن' },
          { product: p2, quantity: 1, notes: 'فطيرة مشلتت بالسمن البلدي وعسل وقشطة' },
        ],
        subtotal: Math.round(p0.price * 3 + p2.price),
        taxAmount: seedInclusiveTax(Math.round(p0.price * 3 + p2.price)),
        discountAmount: 0,
        total: Math.round(p0.price * 3 + p2.price),
        paymentMethod: 'cash',
        status: 'completed',
      },
      {
        id: 'ord-2',
        orderNumber: 'BAK-5012',
        timestamp: 'اليوم 02:10 م',
        branch: 'الفرع الرئيسي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'م/ شريف عثمان',
        customerPhone: '01224455667',
        items: [
          { product: prods[4] || p1, quantity: 1, notes: 'كيلو ساليزون وميني بيتزا وباتون ساليه مشكل' },
        ],
        subtotal: (prods[4] || p1).price,
        taxAmount: seedInclusiveTax((prods[4] || p1).price),
        discountAmount: 0,
        total: (prods[4] || p1).price,
        paymentMethod: 'instapay',
        status: 'completed',
      },
    ];
  }

  if (mode === 'supermarket') {
    return [
      {
        id: 'ord-1',
        orderNumber: 'MKT-6011',
        timestamp: 'اليوم 12:30 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'عميل كاشير #1',
        items: [
          { product: p0, quantity: 1, notes: 'أرز مصري الضحى 5 كجم' },
          { product: p1, quantity: 1, notes: 'زيت كريستال 2.2 لتر' },
          { product: p2, quantity: 2, notes: 'حليب جهينة 1.5 لتر' },
        ],
        subtotal: p0.price + p1.price + p2.price * 2,
        taxAmount: seedInclusiveTax(p1.price + p2.price * 2),
        discountAmount: 0,
        total: p0.price + p1.price + p2.price * 2,
        paymentMethod: 'card',
        status: 'completed',
      },
      {
        id: 'ord-2',
        orderNumber: 'MKT-6012',
        timestamp: 'اليوم 03:15 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'delivery',
        customerName: 'أ/ نرمين سامي',
        customerPhone: '01115566778',
        items: [
          { product: p3, quantity: 2, notes: 'جبنة رومي قديمة بالوزن' },
          { product: p0, quantity: 1 },
        ],
        subtotal: p3.price * 2 + p0.price,
        taxAmount: seedInclusiveTax(p3.price * 2),
        discountAmount: 0,
        total: p3.price * 2 + p0.price,
        paymentMethod: 'cash',
        status: 'completed',
      },
    ];
  }

  if (mode === 'retail_fashion') {
    return [
      {
        id: 'ord-1',
        orderNumber: 'FAS-7011',
        timestamp: 'اليوم 01:40 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'أ/ كريم سامح',
        customerPhone: '01098765432',
        items: [
          { product: p0, quantity: 1, notes: 'مقاس L — لون كحلي — شامل بون استبدال 14 يوم' },
          { product: p1, quantity: 1, notes: 'مقاس 34 — سليم فيت' },
        ],
        subtotal: p0.price + p1.price,
        taxAmount: seedInclusiveTax(p0.price + p1.price),
        discountAmount: 0,
        total: p0.price + p1.price,
        paymentMethod: 'card',
        status: 'completed',
      },
      {
        id: 'ord-2',
        orderNumber: 'FAS-7012',
        timestamp: 'اليوم 04:20 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'أ/ نرمين سامي',
        customerPhone: '01115566778',
        items: [
          { product: p2, quantity: 1, notes: 'مقاس M — شامل كارت هدايا' },
        ],
        subtotal: p2.price,
        taxAmount: seedInclusiveTax(p2.price),
        discountAmount: 0,
        total: p2.price,
        paymentMethod: 'instapay',
        status: 'completed',
      },
    ];
  }

  if (mode === 'patisserie_sweets') {
    return [
      {
        id: 'ord-1',
        orderNumber: 'SWT-8811',
        timestamp: 'اليوم 12:20 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'takeaway',
        customerName: 'أ/ طارق المنشاوي',
        customerPhone: '01002233445',
        items: [
          {
            product: prods[3] || p0,
            quantity: 1,
            notes: 'تورتة فورسيزون مقاس 24 — كتابة: Happy Birthday Karma 🎂 + شمعة شرار',
          },
          {
            product: p0,
            quantity: 1.5,
            notes: '1.5 كيلو صافي بسبوسة سمن بلدي بالبندق (تم خصم وزن العلبة الفارغة 110 جم تلقائياً)',
          },
        ],
        subtotal: Math.round((prods[3]?.price || p0.price) + p0.price * 1.5),
        taxAmount: seedInclusiveTax(Math.round((prods[3]?.price || p0.price) + p0.price * 1.5)),
        discountAmount: 0,
        total: Math.round((prods[3]?.price || p0.price) + p0.price * 1.5),
        paymentMethod: 'instapay',
        status: 'completed',
      },
      {
        id: 'ord-2',
        orderNumber: 'SWT-8812',
        timestamp: 'اليوم 03:45 م',
        branch: 'الفرع الرئيسي - المعادي',
        cashierName: 'كريم عاشور',
        orderType: 'delivery',
        customerName: 'د. نرمين سامي',
        customerPhone: '01115566778',
        items: [
          {
            product: prods[6] || p1,
            quantity: 1,
            notes: 'علبة مشكل شرقي لوكس هدايا 1.5 كجم صافي (فستق وبندق وسمن بلدي)',
          },
          {
            product: prods[4] || p2,
            quantity: 1,
            notes: 'دستة جاتوه فرنساوي مشكل فاخر (12 قطعة)',
          },
        ],
        subtotal: (prods[6]?.price || p1.price) + (prods[4]?.price || p2.price),
        taxAmount: seedInclusiveTax((prods[6]?.price || p1.price) + (prods[4]?.price || p2.price)),
        discountAmount: 0,
        total: (prods[6]?.price || p1.price) + (prods[4]?.price || p2.price),
        paymentMethod: 'card',
        status: 'completed',
      },
    ];
  }

  return INITIAL_ORDERS;
}

export function getInitialExpensesForActivity(mode?: BusinessActivityMode): Expense[] {
  if (mode === 'patisserie_sweets') {
    return [
      {
        id: 'exp-1',
        title: 'توريد سمن بلدي طبيعي وفستق حلبي وبندق وشوكولاتة بلجيكي خام للمعمل',
        category: 'raw_materials',
        amount: 46500,
        date: '2026-09-22',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'الشركة الدولية لخامات الحلواني والمكسرات',
        receiptNumber: 'SWT-SUP-701',
        approvedBy: 'م/ سارة الجيار',
      },
      {
        id: 'exp-2',
        title: 'توريد علب كرتون مضلعة للشرقي والتورت وقواعد ذهبية وشرائط ستان',
        category: 'packaging',
        amount: 8900,
        date: '2026-09-19',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'مصنع الأهرام لعبوات الحلواني الفاخرة',
        receiptNumber: 'SWT-PKG-304',
        approvedBy: 'محمود عبد الرحمن',
      },
      {
        id: 'exp-3',
        title: 'صيانة دورية لثلاجات عرض التورت والجاتوه وأفران الكونفكشن بالمعمل',
        category: 'maintenance',
        amount: 3800,
        date: '2026-09-15',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'المركز الهندسي لمعدات الحلواني والتبريد',
        receiptNumber: 'SWT-MNT-118',
        approvedBy: 'الشيف أحمد فؤاد',
      },
    ];
  }

    if (mode === 'general_commercial') {
    return [
      {
        id: 'exp-1',
        title: 'بضاعة تجزئة عامة: أجهزة منزلية وأدوات مطبخ للمعرض',
        category: 'raw_materials',
        amount: 48500,
        date: '2026-09-22',
        paidTo: 'شركة المستقبل للتجارة العامة والتوزيع',
        receiptNumber: 'GCM-SUP-401',
        approvedBy: 'أ/ سارة الجيار',
        branch: 'الفرع الرئيسي - المعادي',
      },
      {
        id: 'exp-2',
        title: 'صيانة أرفف المعرض وصيانة ثلاجات العرض',
        category: 'maintenance',
        amount: 3800,
        date: '2026-09-20',
        paidTo: 'المركز الفني لصيانة التجزئة والتكييف',
        receiptNumber: 'GCM-MNT-118',
        approvedBy: 'أ/ سارة الجيار',
        branch: 'الفرع الرئيسي - المعادي',
      },
    ];
  }

if (mode === 'gym_fitness') {
    return [
      {
        id: 'exp-1',
        title: 'توريد عبوات واي بروتين وكرياتين ومشروبات طاقة لبار الجيم',
        category: 'raw_materials',
        amount: 18500,
        date: '2026-09-22',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'الشركة الدولية للمكملات الرياضية',
        receiptNumber: 'GYM-SUP-401',
        approvedBy: 'م/ سارة الجيار',
      },
      {
        id: 'exp-2',
        title: 'صيانة دورية لمشايات الكارديو وأجهزة الكابل كروس',
        category: 'maintenance',
        amount: 4200,
        date: '2026-09-20',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'المركز الهندسي لمعدات الجيم واللياقة',
        receiptNumber: 'GYM-MNT-209',
        approvedBy: 'كابتن أحمد فؤاد',
      },
      {
        id: 'exp-3',
        title: 'مطبوعات كروت عضوية بلاستيكية PVC ومستلزمات تعقيم',
        category: 'packaging',
        amount: 2800,
        date: '2026-09-15',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'المتحدة للطباعة والتوريدات',
        receiptNumber: 'GYM-CRD-118',
        approvedBy: 'م/ سارة الجيار',
      },
      {
        id: 'exp-4',
        title: 'فاتورة الكهرباء والتكييف المركزي الشهرية لصالة الجيم',
        category: 'utilities',
        amount: 12400,
        date: '2026-09-10',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'شركة توزيع الكهرباء',
        receiptNumber: 'ELEC-9281',
        approvedBy: 'محمود عبد الرحمن',
      },
    ];
  }

  if (mode === 'electrical_hardware') {
    return [
      {
        id: 'exp-1',
        title: 'دفعة توريد لفات سلك السويدي نحاس أصلي ومفاتيح شنايدر',
        category: 'raw_materials',
        amount: 48000,
        date: '2026-09-22',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'توكيل السويدي وشنايدر المعتمد',
        receiptNumber: 'ELC-SUP-701',
        approvedBy: 'م/ سارة الجيار',
      },
      {
        id: 'exp-2',
        title: 'صيانة استاندات عرض الإضاءة والليد بالمعرض',
        category: 'maintenance',
        amount: 3100,
        date: '2026-09-18',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'الورشة الهندسية للتجهيزات',
        receiptNumber: 'ELC-MNT-104',
        approvedBy: 'محمود عبد الرحمن',
      },
      {
        id: 'exp-3',
        title: 'فاتورة الكهرباء الشهرية للمعرض والمخزن',
        category: 'utilities',
        amount: 6400,
        date: '2026-09-10',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'شركة توزيع الكهرباء',
        receiptNumber: 'ELEC-9281',
        approvedBy: 'محمود عبد الرحمن',
      },
    ];
  }

  if (mode === 'bookstore_stationary') {
    return [
      {
        id: 'exp-1',
        title: 'توريد كراتين ورق تصوير A4 دبل إيه وأحبار ليزر أصلية',
        category: 'raw_materials',
        amount: 24500,
        date: '2026-09-22',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'الشركة المصرية لتجارة الورق والأحبار',
        receiptNumber: 'BKS-SUP-501',
        approvedBy: 'م/ سارة الجيار',
      },
      {
        id: 'exp-2',
        title: 'صيانة دورية وتغيير درام لماكينات التصوير الليزر ريكو',
        category: 'maintenance',
        amount: 3600,
        date: '2026-09-19',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'المركز المتخصص لماكينات التصوير والطباعة',
        receiptNumber: 'BKS-MNT-302',
        approvedBy: 'أحمد فؤاد',
      },
      {
        id: 'exp-3',
        title: 'سلك حلزوني وأغلفة بلاستيك شفافة لماكينة التكعيب والتغليف',
        category: 'packaging',
        amount: 4100,
        date: '2026-09-14',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'المتحدة لمستلزمات المكتبات',
        receiptNumber: 'BKS-PKG-210',
        approvedBy: 'م/ سارة الجيار',
      },
    ];
  }

  if (mode === 'perfumery') {
    return [
      {
        id: 'exp-1',
        title: 'توريد عبوات زيوت عطرية خام سويسرية وفرنسية (جيفودان وأروما)',
        category: 'raw_materials',
        amount: 38000,
        date: '2026-09-22',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'الوكالة السويسرية للزيوت العطرية الخام',
        receiptNumber: 'PRF-SUP-401',
        approvedBy: 'م/ سارة الجيار',
      },
      {
        id: 'exp-2',
        title: 'توريد زجاجات كريستال 30/50/100 مل وبخاخات كبس ذهبي وعلب قطيفة',
        category: 'packaging',
        amount: 9500,
        date: '2026-09-18',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'مصنع الكريستال لزجاجات العطور والتغليف',
        receiptNumber: 'PRF-PKG-208',
        approvedBy: 'محمود عبد الرحمن',
      },
      {
        id: 'exp-3',
        title: 'كحول طبي نقي 96% ومثبتات عطرية فرنسية وماء مقطر للمعمل',
        category: 'raw_materials',
        amount: 4200,
        date: '2026-09-14',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'الشركة الدولية للكيماويات العطرية',
        receiptNumber: 'PRF-LAB-112',
        approvedBy: 'م/ سارة الجيار',
      },
    ];
  }

  if (mode === 'produce_market') {
    return [
      {
        id: 'exp-1',
        title: 'توريد أقفاص خضار وفاكهة طازجة يومية من سوق العبور للجملة',
        category: 'raw_materials',
        amount: 28500,
        date: '2026-09-22',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'وكالة الحاج منصور بسوق العبور',
        receiptNumber: 'VEG-SUP-101',
        approvedBy: 'م/ سارة الجيار',
      },
      {
        id: 'exp-2',
        title: 'أطباق فوم واسترتش غذائي وأكياس مطبوعة لتجهيز وتغليف الخضار',
        category: 'packaging',
        amount: 3200,
        date: '2026-09-18',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'المتحدة للتغليف والبلاستيك',
        receiptNumber: 'VEG-PKG-204',
        approvedBy: 'محمود عبد الرحمن',
      },
    ];
  }

  if (mode === 'beauty_salon') {
    const resolvedGender = resolveActiveSalonGenderMode();
    if (resolvedGender === 'women_salon') {
      return [
        {
          id: 'exp-1',
          title: 'توريد عبوات بروتين برازيلي أصلي وصبغات لوريال وسيروم أرجان للبيوتي سنتر',
          category: 'raw_materials',
          amount: 24000,
          date: '2026-09-22',
          branch: 'الفرع الرئيسي - المعادي',
          paidTo: 'التوكيل الدولي لمستحضرات التجميل والبيوتي سنتر',
          receiptNumber: 'SLN-SUP-301',
          approvedBy: 'م/ سارة الجيار',
        },
        {
          id: 'exp-2',
          title: 'مستلزمات هارد جل وأظافر وماسك كولاجين وهيدرافيشال للسيدات',
          category: 'packaging',
          amount: 4600,
          date: '2026-09-17',
          branch: 'الفرع الرئيسي - المعادي',
          paidTo: 'الشركة الطبية لمستلزمات البيوتي سنتر',
          receiptNumber: 'SLN-PKG-114',
          approvedBy: 'م/ سارة الجيار',
        },
      ];
    }
    return [
      {
        id: 'exp-1',
        title: 'توريد شفرات حلاقة وفوط قطنية وكولونيا وواكس وزيت ذقن للصالون الرجالي',
        category: 'raw_materials',
        amount: 6800,
        date: '2026-09-22',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'شركة باربر برو لمستلزمات الصالونات الرجالي',
        receiptNumber: 'SLN-SUP-301',
        approvedBy: 'كابتن أحمد فؤاد',
      },
      {
        id: 'exp-2',
        title: 'فوط استخدام مرة واحدة ومستلزمات تعقيم وماسك الفحم للصالون الرجالي',
        category: 'packaging',
        amount: 2400,
        date: '2026-09-17',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'مؤسسة النقاء لتجهيزات الحلاقة الرجالي',
        receiptNumber: 'SLN-PKG-114',
        approvedBy: 'محمود عبد الرحمن',
      },
    ];
  }

  if (mode === 'coffee_mill_only') {
    return [
      {
        id: 'exp-1',
        title: 'توريد دقيق مخبوزات فاخر وزبدة نيوزيلندي وخميرة ومحسنات فرن',
        category: 'raw_materials',
        amount: 36000,
        date: '2026-09-22',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'مطاحن وشركة التوريدات الذهبية للمخابز والبيكري',
        receiptNumber: 'MIL-SUP-801',
        approvedBy: 'م/ سارة الجيار',
      },
      {
        id: 'exp-2',
        title: 'علب كرتون بيكري وأكياس ورق زبدة حرارية لحفظ طزاجة المخبوزات',
        category: 'packaging',
        amount: 5400,
        date: '2026-09-18',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'المتحدة لعبوات المخابز والبيكري',
        receiptNumber: 'MIL-PKG-204',
        approvedBy: 'محمود عبد الرحمن',
      },
    ];
  }

  if (mode === 'supermarket') {
    return [
      {
        id: 'exp-1',
        title: 'توريد سلع غذائية وألبان ومجمدات لثلاجات السوبر ماركت',
        category: 'raw_materials',
        amount: 42000,
        date: '2026-09-22',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'مجموعة جهينة والضحى للتوزيع',
        receiptNumber: 'MKT-SUP-901',
        approvedBy: 'م/ سارة الجيار',
      },
      {
        id: 'exp-2',
        title: 'بكر استيكر ميزان باركود حراري وأكياس تعبئة مطبوعة',
        category: 'packaging',
        amount: 3800,
        date: '2026-09-17',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'المتحدة للتوريدات',
        receiptNumber: 'MKT-PKG-112',
        approvedBy: 'محمود عبد الرحمن',
      },
    ];
  }

  if (mode === 'retail_fashion') {
    return [
      {
        id: 'exp-1',
        title: 'توريد تشكيلة موديلات الموسم الجديد (قمصان وبناطيل وأحذية)',
        category: 'raw_materials',
        amount: 54000,
        date: '2026-09-22',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'مصنع وتوكيل براند للملابس الجاهزة',
        receiptNumber: 'FAS-SUP-601',
        approvedBy: 'م/ سارة الجيار',
      },
      {
        id: 'exp-2',
        title: 'شنط هدايا مطبوعة وشماعات واستيكرات باركود للموديلات',
        category: 'packaging',
        amount: 4600,
        date: '2026-09-16',
        branch: 'الفرع الرئيسي - المعادي',
        paidTo: 'المتحدة للتغليف والباركود',
        receiptNumber: 'FAS-PKG-309',
        approvedBy: 'محمود عبد الرحمن',
      },
    ];
  }

  return INITIAL_EXPENSES;
}

export function getInitialSuppliersForActivity(mode?: BusinessActivityMode): Supplier[] {
    if (mode === 'general_commercial') {
    return [
      {
        id: 'sup-1',
        name: 'شركة المستقبل للتجارة العامة والتوزيع (أجهزة ومستلزمات منزلية)',
        contactPerson: 'الحاج عبد الرحمن السيد',
        phone: '+20 100 123 9988',
        email: 'orders@future-trading.eg',
        originCountries: ['مستورد أصلي', 'محلي معتمد'],
        rating: 4.8,
        balanceDue: 28500,
        totalPurchases: 520000,
        lastDelivery: '2026-09-18',
        status: 'active',
      },
      {
        id: 'sup-2',
        name: 'مجموعة النيل للأدوات المنزلية وأدوات المطبخ بالجملة',
        contactPerson: 'أ/ هاني عثمان',
        phone: '+20 112 441 5533',
        email: 'wholesale@nile-houseware.eg',
        originCountries: ['محلي', 'تركي'],
        rating: 4.7,
        balanceDue: 12400,
        totalPurchases: 310000,
        lastDelivery: '2026-09-15',
        status: 'active',
      },
    ];
  }

if (mode === 'gym_fitness') {
    return [
      {
        id: 'sup-1',
        name: 'الشركة الدولية للمكملات الغذائية والواي بروتين الأصلي',
        contactPerson: 'كابتن تامر المنيري',
        phone: '+20 100 123 9988',
        email: 'orders@pro-supplements.eg',
        originCountries: ['مستورد أصلي', 'مرخص وزارة الصحة'],
        rating: 4.9,
        balanceDue: 18500,
        totalPurchases: 340000,
        lastDelivery: '2026-09-18',
        status: 'active',
      },
      {
        id: 'sup-2',
        name: 'المركز الهندسي لتجهيزات ومعدات الجيم والكارديو',
        contactPerson: 'م/ عبد الله الشافعي',
        phone: '+20 111 987 6543',
        email: 'sales@gym-equip.eg',
        originCountries: ['أجهزة كارديو', 'قطع غيار أصلية'],
        rating: 5.0,
        balanceDue: 0,
        totalPurchases: 520000,
        lastDelivery: '2026-09-12',
        status: 'active',
      },
    ];
  }

  if (mode === 'electrical_hardware') {
    return [
      {
        id: 'sup-1',
        name: 'التوكيل المعتمد لكابلات السويدي إليكتريك الأصلية',
        contactPerson: 'م/ إبراهيم منصور',
        phone: '+20 100 123 9988',
        email: 'sales@elswedy-dist.eg',
        originCountries: ['نحاس معتمد', 'ضمان المصنع'],
        rating: 5.0,
        balanceDue: 42000,
        totalPurchases: 890000,
        lastDelivery: '2026-09-18',
        status: 'active',
      },
      {
        id: 'sup-2',
        name: 'شركة فينوس وشنايدر للإضاءة الليد والقواطع الأوتوماتيك',
        contactPerson: 'م/ عبد الله الشافعي',
        phone: '+20 111 987 6543',
        email: 'orders@venus-lighting.eg',
        originCountries: ['إضاءة ليد بالضمان', 'قواطع شنايدر'],
        rating: 4.9,
        balanceDue: 12000,
        totalPurchases: 460000,
        lastDelivery: '2026-09-14',
        status: 'active',
      },
    ];
  }

  if (mode === 'bookstore_stationary') {
    return [
      {
        id: 'sup-1',
        name: 'الشركة المصرية لتجارة ورق التصوير A4 والأحبار الليزر',
        contactPerson: 'أ/ إبراهيم منصور',
        phone: '+20 100 123 9988',
        email: 'sales@paper-egypt.eg',
        originCountries: ['ورق دبل إيه', 'أحبار أصلية'],
        rating: 4.9,
        balanceDue: 15000,
        totalPurchases: 410000,
        lastDelivery: '2026-09-18',
        status: 'active',
      },
      {
        id: 'sup-2',
        name: 'مؤسسة التوزيع للكتب الخارجية والأدوات المكتبية والهندسية',
        contactPerson: 'أ/ مارك عادل',
        phone: '+20 122 456 7890',
        email: 'supply@books-stationary.eg',
        originCountries: ['كتب دراسية', 'أدوات فابركاستل وكاسيو'],
        rating: 5.0,
        balanceDue: 0,
        totalPurchases: 380000,
        lastDelivery: '2026-09-12',
        status: 'active',
      },
    ];
  }

  if (mode === 'perfumery') {
    return [
      {
        id: 'sup-1',
        name: 'الوكالة السويسرية والفرنسية للزيوت العطرية الخام (Givaudan & Luzi)',
        contactPerson: 'أ/ شريف العطار',
        phone: '+20 100 123 9988',
        email: 'orders@swiss-oils.eg',
        originCountries: ['زيوت سويسرية خام', 'زيوت فرنسية وشرقية'],
        rating: 5.0,
        balanceDue: 22000,
        totalPurchases: 640000,
        lastDelivery: '2026-09-19',
        status: 'active',
      },
      {
        id: 'sup-2',
        name: 'مصنع رويال جلاس لزجاجات الكريستال والبخاخات وعلب القطيفة',
        contactPerson: 'م/ عبد الله الشافعي',
        phone: '+20 111 987 6543',
        email: 'sales@royal-bottles.eg',
        originCountries: ['زجاجات 30/50/100 مل', 'بخور وعود كمبودي'],
        rating: 4.9,
        balanceDue: 6500,
        totalPurchases: 290000,
        lastDelivery: '2026-09-14',
        status: 'active',
      },
    ];
  }

  if (mode === 'produce_market') {
    return [
      {
        id: 'sup-1',
        name: 'وكالة البركة لتجارة الخضروات والفاكهة بسوق العبور للجملة',
        contactPerson: 'الحاج إبراهيم منصور',
        phone: '+20 100 123 9988',
        email: 'orders@obour-produce.eg',
        originCountries: ['خضار طازج يومي', 'فاكهة موسمية ومستوردة'],
        rating: 5.0,
        balanceDue: 14500,
        totalPurchases: 520000,
        lastDelivery: '2026-09-22',
        status: 'active',
      },
      {
        id: 'sup-2',
        name: 'مزارع الوادي الأخضر للفواكه التصديرية والتمور الفاخرة',
        contactPerson: 'م/ عبد الله الشافعي',
        phone: '+20 111 987 6543',
        email: 'sales@greenvalley-farms.eg',
        originCountries: ['مانجو إسماعلاوي', 'تفاح وموز وتمور'],
        rating: 4.9,
        balanceDue: 0,
        totalPurchases: 310000,
        lastDelivery: '2026-09-19',
        status: 'active',
      },
    ];
  }

  if (mode === 'beauty_salon') {
    const resolvedGender = resolveActiveSalonGenderMode();
    if (resolvedGender === 'women_salon') {
      return [
        {
          id: 'sup-1',
          name: 'التوكيل الرسمي لمستحضرات لوريال وويلا والبروتين البرازيلي للسيدات',
          contactPerson: 'أ/ شريف الجمال',
          phone: '+20 100 123 9988',
          email: 'orders@beauty-pro.eg',
          originCountries: ['بروتين برازيلي أصلي', 'صبغات خالية من الأمونيا وسيروم أرجان'],
          rating: 5.0,
          balanceDue: 16000,
          totalPurchases: 480000,
          lastDelivery: '2026-09-20',
          status: 'active',
        },
        {
          id: 'sup-2',
          name: 'الشركة الدولية لتجهيزات البيوتي سنتر وأجهزة الهيدرافيشال والأظافر',
          contactPerson: 'م/ داليا الشافعي',
          phone: '+20 111 987 6543',
          email: 'sales@salon-equip.eg',
          originCountries: ['أجهزة عناية بالبشرة', 'هارد جل وميك آب سواريه'],
          rating: 4.9,
          balanceDue: 4000,
          totalPurchases: 260000,
          lastDelivery: '2026-09-15',
          status: 'active',
        },
      ];
    }
    return [
      {
        id: 'sup-1',
        name: 'شركة باربر برو (Barber Pro) لمعدات ومستحضرات الحلاقة الرجالي',
        contactPerson: 'أ/ تامر المنسي',
        phone: '+20 100 123 9988',
        email: 'orders@barber-pro.eg',
        originCountries: ['ماكينات Wahl وشفرات', 'واكس وزيت ذقن وبروتين رجالي'],
        rating: 5.0,
        balanceDue: 6500,
        totalPurchases: 195000,
        lastDelivery: '2026-09-20',
        status: 'active',
      },
      {
        id: 'sup-2',
        name: 'مؤسسة النقاء لتجهيزات الصالونات الرجالي وأجهزة البخار والفوط',
        contactPerson: 'م/ عبد الله الشافعي',
        phone: '+20 111 987 6543',
        email: 'sales@men-salon.eg',
        originCountries: ['أجهزة بخار رجالي', 'فوط استخدام واحد وتعقيم'],
        rating: 4.9,
        balanceDue: 1800,
        totalPurchases: 110000,
        lastDelivery: '2026-09-15',
        status: 'active',
      },
    ];
  }

  if (mode === 'coffee_mill_only') {
    return [
      {
        id: 'sup-1',
        name: 'الشركة الدولية لمطاحن الدقيق الفاخر والزبدة الطبيعية وخامات المخابز',
        contactPerson: 'الحاج إبراهيم منصور',
        phone: '+20 100 123 9988',
        email: 'orders@bakery-mills.eg',
        originCountries: ['دقيق استخراج 72% فاخر', 'زبدة طبيعي وخميرة فرنسية'],
        rating: 5.0,
        balanceDue: 24000,
        totalPurchases: 610000,
        lastDelivery: '2026-09-18',
        status: 'active',
      },
    ];
  }

  if (mode === 'retail_fashion') {
    return [
      {
        id: 'sup-1',
        name: 'مجموعة مصانع وتوكيلات الأزياء والملابس الجاهزة',
        contactPerson: 'أ/ إبراهيم منصور',
        phone: '+20 100 123 9988',
        email: 'sales@fashion-factory.eg',
        originCountries: ['قطن مصري فاخر', 'مستورد تركي'],
        rating: 4.9,
        balanceDue: 35000,
        totalPurchases: 740000,
        lastDelivery: '2026-09-18',
        status: 'active',
      },
    ];
  }

  if (mode === 'patisserie_sweets') {
    return [
      {
        id: 'sup-1',
        name: 'الشركة الدولية لخامات الحلواني والمكسرات والشوكولاتة البلجيكي (Puratos & Callebaut)',
        contactPerson: 'الحاج إبراهيم الحلواني',
        phone: '+20 100 123 9988',
        email: 'orders@patisserie-ingredients.eg',
        originCountries: ['فستق حلبي وبندق تركي', 'شوكولاتة بلجيكي وسمن بلدي'],
        rating: 5.0,
        balanceDue: 28000,
        totalPurchases: 780000,
        lastDelivery: '2026-09-21',
        status: 'active',
      },
      {
        id: 'sup-2',
        name: 'مصنع الأهرام لعبوات وعلب الحلواني الفاخرة وقواعد التورت واستاندات الأفراح',
        contactPerson: 'م/ عبد الله الشافعي',
        phone: '+20 111 987 6543',
        email: 'sales@sweets-packaging.eg',
        originCountries: ['علب شرقي وتورت مضلعة', 'بونبونيرات سبوع وأكريليك'],
        rating: 4.9,
        balanceDue: 6500,
        totalPurchases: 320000,
        lastDelivery: '2026-09-16',
        status: 'active',
      },
    ];
  }

  return INITIAL_SUPPLIERS;
}

export function getInitialEmployeesForActivity(mode?: BusinessActivityMode): Employee[] {
  const isWomenSalon =
    mode === 'beauty_salon' && resolveActiveSalonGenderMode() === 'women_salon';

  const firstRoleName =
    mode === 'general_commercial'
      ? 'أ/ أحمد فؤاد الشناوي (مسؤول مبيعات التجزئة العامة)'
      : mode === 'gym_fitness'
      ? 'كابتن أحمد فؤاد الشناوي (مدرب شخصي PT)'
      : mode === 'patisserie_sweets'
      ? 'الشيف أحمد فؤاد الشناوي (ماستر شيف حلواني شرقي وغربي)'
      : mode === 'electrical_hardware'
      ? 'م/ أحمد فؤاد الشناوي (مسؤول مبيعات وضمان)'
      : mode === 'bookstore_stationary'
      ? 'أ/ أحمد فؤاد الشناوي (مسؤول الطباعة والتصوير)'
      : mode === 'perfumery'
      ? 'أ/ أحمد فؤاد الشناوي (خبير تركيب العطور والزيوت)'
      : mode === 'produce_market'
      ? 'المعلم أحمد فؤاد الشناوي (مشرف استلام وفرز الخضار والفاكهة)'
      : mode === 'beauty_salon'
      ? isWomenSalon
        ? 'خبيرة التجميل ندى (ماستر هير استايلست وميكب ارتست)'
        : 'كابتن مازن الشناوي (ماستر باربر واستايلست رجالي)'
      : mode === 'coffee_mill_only'
      ? 'الشيف أحمد فؤاد الشناوي (شيف مخبوزات وفرن ومعجنات)'
      : mode === 'supermarket'
      ? 'أ/ أحمد فؤاد الشناوي (مشرف السوبر ماركت)'
      : mode === 'retail_fashion'
      ? 'أ/ أحمد فؤاد الشناوي (مسؤول الموديلات والباركود)'
      : 'الشيف أحمد فؤاد الشناوي';

  const cashierDisplay =
    mode === 'general_commercial'
      ? 'كريم عاشور (كاشير التجزئة العامة)'
      : mode === 'gym_fitness'
      ? 'كريم عاشور (استقبال الجيم)'
      : mode === 'patisserie_sweets'
      ? 'كريم عاشور (كاشير وميزان الحلواني)'
      : mode === 'electrical_hardware'
      ? 'كريم عاشور (كاشير المعرض الكهربائي)'
      : mode === 'bookstore_stationary'
      ? 'كريم عاشور (كاشير المكتبة)'
      : mode === 'perfumery'
      ? 'كريم عاشور (كاشير العطور والتركيب)'
      : mode === 'produce_market'
      ? 'كريم عاشور (كاشير وميزان الخضار والفاكهة)'
      : mode === 'beauty_salon'
      ? isWomenSalon
        ? 'مدام سارة (ريسبشن وكاشير البيوتي سنتر الحريمي)'
        : 'كريم عاشور (ريسبشن وكاشير الصالون الرجالي)'
      : mode === 'coffee_mill_only'
      ? 'كريم عاشور (كاشير المخبز والفرن)'
      : 'كريم عاشور';

  return INITIAL_EMPLOYEES.map((emp) => {
    if (emp.id === 'emp-1') {
      return { ...emp, name: firstRoleName };
    }
    if (emp.id === 'emp-3') {
      return { ...emp, name: cashierDisplay };
    }
    return emp;
  });
}

export function getInitialWholesaleForActivity(mode?: BusinessActivityMode): WholesaleCustomer[] {
  if (mode === 'patisserie_sweets') {
    return [
      {
        id: 'ws-1',
        businessName: 'قاعة أفراح وفندق رويال بالاس (توريد تورت أفراح وبوفيه حلويات شرقية وغربية)',
        contactPerson: 'أ/ كريم المنصوري',
        phone: '+20 100 882 1199',
        address: 'القاهرة - كورنيش المعادي',
        balanceDue: 16500,
        creditLimit: 80000,
        discountRate: 15,
        lastOrderDate: '2026-09-22',
      },
      {
        id: 'ws-2',
        businessName: 'مجموعة شركات النيل (طلبيات علب حلاوة المولد وكحك العيد السنوية للموظفين)',
        contactPerson: 'م/ عادل عبد المجيد',
        phone: '+20 112 449 8833',
        address: 'القاهرة الجديدة - التجمع الخامس',
        balanceDue: 0,
        creditLimit: 120000,
        discountRate: 12,
        lastOrderDate: '2026-09-18',
      },
    ];
  }

  if (mode === 'electrical_hardware') {
    return [
      {
        id: 'ws-1',
        businessName: 'شركة المعمار للمقاولات والتشطيبات الهندسية',
        contactPerson: 'م/ كريم المنصوري',
        phone: '+20 100 882 1199',
        address: 'القاهرة - المعادي شارع النصر',
        balanceDue: 14500,
        creditLimit: 50000,
        discountRate: 10,
        lastOrderDate: '2026-09-22',
      },
      {
        id: 'ws-2',
        businessName: 'مكتب النور للتوريدات الكهربائية والمشروعات',
        contactPerson: 'م/ عادل عبد المجيد',
        phone: '+20 112 449 8833',
        address: 'القاهرة - مدينة نصر',
        balanceDue: 0,
        creditLimit: 80000,
        discountRate: 15,
        lastOrderDate: '2026-09-18',
      },
      {
        id: 'ws-3',
        businessName: 'مؤسسة الصفا للمقاولات وتأسيس الكهرباء',
        contactPerson: 'م/ حسام السعيد',
        phone: '+20 120 771 2233',
        address: 'القاهرة الجديدة - التجمع الخامس',
        balanceDue: 28000,
        creditLimit: 100000,
        discountRate: 12,
        lastOrderDate: '2026-09-24',
      },
    ];
  }

  if (mode === 'bookstore_stationary') {
    return [
      {
        id: 'ws-1',
        businessName: 'مدارس المستقبل الدولية (توريد قرطاسية ومطبوعات)',
        contactPerson: 'أ/ كريم المنصوري',
        phone: '+20 100 882 1199',
        address: 'القاهرة - المعادي شارع النصر',
        balanceDue: 14500,
        creditLimit: 50000,
        discountRate: 10,
        lastOrderDate: '2026-09-22',
      },
      {
        id: 'ws-2',
        businessName: 'أكاديمية النيل التعليمية (مذكرات وورق تصوير A4)',
        contactPerson: 'د/ عادل عبد المجيد',
        phone: '+20 112 449 8833',
        address: 'القاهرة - كورنيش المعادي',
        balanceDue: 0,
        creditLimit: 80000,
        discountRate: 15,
        lastOrderDate: '2026-09-18',
      },
      {
        id: 'ws-3',
        businessName: 'المكتب الاستشاري الهندسي (أدوات مكتبية وطباعة)',
        contactPerson: 'م/ حسام السعيد',
        phone: '+20 120 771 2233',
        address: 'القاهرة الجديدة - التجمع الخامس',
        balanceDue: 28000,
        creditLimit: 100000,
        discountRate: 12,
        lastOrderDate: '2026-09-24',
      },
    ];
  }

    if (mode === 'general_commercial') {
    return [
      {
        id: 'ws-1',
        businessName: 'مطعم دار الشرف للمأكولات الشرقية (توريد أدوات مطبخ وأجهزة)',
        contactPerson: 'أ/ كريم المنصوري',
        phone: '+20 100 882 1199',
        address: 'القاهرة - المعادي',
        balanceDue: 9500,
        creditLimit: 40000,
        discountRate: 10,
        lastOrderDate: '2026-09-24',
      },
      {
        id: 'ws-2',
        businessName: 'فندق ليالي الشرق للأفراح (تجهيز أطقم ضيافة وحمام)',
        contactPerson: 'أ/ رانيا حسن',
        phone: '+20 112 449 8833',
        address: 'القاهرة - الزمالك',
        balanceDue: 0,
        creditLimit: 60000,
        discountRate: 5,
        lastOrderDate: '2026-09-18',
      },
    ];
  }

if (mode === 'gym_fitness') {
    return [
      {
        id: 'ws-1',
        businessName: 'شركة فودافون مصر (تعاقد اشتراكات جيم للموظفين)',
        contactPerson: 'أ/ كريم المنصوري',
        phone: '+20 100 882 1199',
        address: 'القاهرة - المعادي التكنولوجية',
        balanceDue: 14500,
        creditLimit: 50000,
        discountRate: 15,
        lastOrderDate: '2026-09-22',
      },
      {
        id: 'ws-2',
        businessName: 'نادي المعادي الرياضي (توريد مكملات وأغذية صحية)',
        contactPerson: 'كابتن عادل عبد المجيد',
        phone: '+20 112 449 8833',
        address: 'القاهرة - المعادي',
        balanceDue: 0,
        creditLimit: 80000,
        discountRate: 15,
        lastOrderDate: '2026-09-18',
      },
      {
        id: 'ws-3',
        businessName: 'البنك التجاري الدولي CIB (تعاقد باقات لياقة للشركات)',
        contactPerson: 'أ/ حسام السعيد',
        phone: '+20 120 771 2233',
        address: 'القاهرة الجديدة - التجمع الخامس',
        balanceDue: 28000,
        creditLimit: 100000,
        discountRate: 20,
        lastOrderDate: '2026-09-24',
      },
    ];
  }

  if (mode === 'retail_fashion') {
    return [
      {
        id: 'ws-1',
        businessName: 'بوتيك إيليت للأزياء (توريد جملة موديلات الموسم)',
        contactPerson: 'أ/ كريم المنصوري',
        phone: '+20 100 882 1199',
        address: 'القاهرة - الزمالك',
        balanceDue: 14500,
        creditLimit: 50000,
        discountRate: 15,
        lastOrderDate: '2026-09-22',
      },
      {
        id: 'ws-2',
        businessName: 'فندق نايل بالاس (توريد يونيفورم وملابس رسمية)',
        contactPerson: 'أ/ عادل عبد المجيد',
        phone: '+20 112 449 8833',
        address: 'القاهرة - كورنيش النيل',
        balanceDue: 0,
        creditLimit: 80000,
        discountRate: 15,
        lastOrderDate: '2026-09-18',
      },
      {
        id: 'ws-3',
        businessName: 'معرض ستايل للملابس الجاهزة (توريد جملة)',
        contactPerson: 'أ/ حسام السعيد',
        phone: '+20 120 771 2233',
        address: 'القاهرة الجديدة - التجمع الخامس',
        balanceDue: 28000,
        creditLimit: 100000,
        discountRate: 18,
        lastOrderDate: '2026-09-24',
      },
    ];
  }

  if (mode === 'supermarket') {
    return [
      {
        id: 'ws-1',
        businessName: 'مجموعة مطاعم الذواقة (توريد سلع غذائية جملة)',
        contactPerson: 'أ/ كريم المنصوري',
        phone: '+20 100 882 1199',
        address: 'القاهرة - المعادي',
        balanceDue: 14500,
        creditLimit: 50000,
        discountRate: 8,
        lastOrderDate: '2026-09-22',
      },
      {
        id: 'ws-2',
        businessName: 'دار الضيافة والفندقة (توريدات تموينية شهرية)',
        contactPerson: 'أ/ عادل عبد المجيد',
        phone: '+20 112 449 8833',
        address: 'القاهرة - مدينة نصر',
        balanceDue: 0,
        creditLimit: 80000,
        discountRate: 10,
        lastOrderDate: '2026-09-18',
      },
      {
        id: 'ws-3',
        businessName: 'شركة الإمداد والتوريدات الغذائية',
        contactPerson: 'أ/ حسام السعيد',
        phone: '+20 120 771 2233',
        address: 'القاهرة الجديدة - التجمع الخامس',
        balanceDue: 28000,
        creditLimit: 100000,
        discountRate: 10,
        lastOrderDate: '2026-09-24',
      },
    ];
  }

  if (mode === 'coffee_mill_only') {
    return [
      {
        id: 'ws-1',
        businessName: 'سلسلة كافيهات أروما (توريد كرواسون وباتيه وميني ساندوتش يومي)',
        contactPerson: 'أ/ كريم المنصوري',
        phone: '+20 100 882 1199',
        address: 'القاهرة - المعادي',
        balanceDue: 14500,
        creditLimit: 50000,
        discountRate: 12,
        lastOrderDate: '2026-09-22',
      },
      {
        id: 'ws-2',
        businessName: 'فندق جراند بلازا (توريد خبز توست وبريوش وفينو للبوفيه الصباحي)',
        contactPerson: 'أ/ عادل عبد المجيد',
        phone: '+20 112 449 8833',
        address: 'القاهرة - وسط البلد',
        balanceDue: 0,
        creditLimit: 80000,
        discountRate: 15,
        lastOrderDate: '2026-09-18',
      },
      {
        id: 'ws-3',
        businessName: 'سلسلة مطاعم برجر لاونج (توريد خبز بريوش وعيش برجر طازج)',
        contactPerson: 'أ/ حسام السعيد',
        phone: '+20 120 771 2233',
        address: 'القاهرة الجديدة - التجمع الخامس',
        balanceDue: 28000,
        creditLimit: 100000,
        discountRate: 12,
        lastOrderDate: '2026-09-24',
      },
    ];
  }

  if (mode === 'beauty_salon') {
    const resolvedGender = resolveActiveSalonGenderMode();
    if (resolvedGender === 'women_salon') {
      return [
        {
          id: 'ws-1',
          businessName: 'باكدج العروسة الملكي VIP — مدام سارة المنشاوي',
          contactPerson: 'أ/ سارة المنشاوي',
          phone: '+20 100 223 3445',
          address: 'القاهرة - المعادي شارع 9',
          balanceDue: 1500,
          creditLimit: 20000,
          discountRate: 10,
          lastOrderDate: '2026-09-22',
        },
        {
          id: 'ws-2',
          businessName: 'عضوية عناية سنوية VIP — د/ نهى الكيلاني',
          contactPerson: 'د/ نهى الكيلاني',
          phone: '+20 112 449 8833',
          address: 'القاهرة الجديدة - التجمع الخامس',
          balanceDue: 0,
          creditLimit: 15000,
          discountRate: 15,
          lastOrderDate: '2026-09-18',
        },
      ];
    }
    return [
      {
        id: 'ws-1',
        businessName: 'باكدج العريس الملكي VIP — كابتن كريم سامح',
        contactPerson: 'أ/ كريم سامح',
        phone: '+20 109 876 5432',
        address: 'القاهرة - المعادي دجلة',
        balanceDue: 500,
        creditLimit: 10000,
        discountRate: 10,
        lastOrderDate: '2026-09-22',
      },
      {
        id: 'ws-2',
        businessName: 'باقة عناية VIP للشخصيات الهامة — م/ طارق علام',
        contactPerson: 'م/ طارق علام',
        phone: '+20 112 449 8833',
        address: 'القاهرة - المهندسين',
        balanceDue: 0,
        creditLimit: 10000,
        discountRate: 12,
        lastOrderDate: '2026-09-18',
      },
    ];
  }

  if (mode === 'produce_market') {
    return [
      {
        id: 'ws-1',
        businessName: 'فندق نايل بلازا (توريد خضروات وفواكه طازجة يومياً)',
        contactPerson: 'الشيف حسن القبطان',
        phone: '+20 100 882 1199',
        address: 'القاهرة - كورنيش النيل',
        balanceDue: 8500,
        creditLimit: 50000,
        discountRate: 10,
        lastOrderDate: '2026-09-22',
      },
      {
        id: 'ws-2',
        businessName: 'مطعم المشويات الدمشقية (توريد طماطم وبصل وورقيات)',
        contactPerson: 'أ/ عادل عبد المجيد',
        phone: '+20 112 449 8833',
        address: 'القاهرة - مدينة نصر',
        balanceDue: 0,
        creditLimit: 40000,
        discountRate: 8,
        lastOrderDate: '2026-09-18',
      },
    ];
  }

  return INITIAL_WHOLESALE;
}

export function getInitialRecipesForActivity(mode?: BusinessActivityMode): BOMRecipe[] {
  if (!mode || mode === 'restaurant_cafe') {
    return INITIAL_RECIPES;
  }
  if (mode === 'cafe_only') {
    return [
      {
        id: 'rec-cafe-1',
        productName: 'سبانش لاتيه مثلج سبيشيال (Ice Spanish Latte)',
        category: 'مشروبات باردة',
        ingredients: [
          { name: 'بن إسبريسو سبيشيال دبل شوت', amount: 18, unit: 'جرام', cost: 14 },
          { name: 'حليب طازج كامل الدسم', amount: 180, unit: 'مل', cost: 10 },
          { name: 'حليب مكثف محلى وثلج', amount: 40, unit: 'جرام', cost: 8 },
        ],
        totalCost: 32,
        sellingPrice: 85,
        profitMargin: 62.4,
      },
      {
        id: 'rec-cafe-2',
        productName: 'كابتشينو أرابيكا كريمي (Cappuccino)',
        category: 'مشروبات ساخنة',
        ingredients: [
          { name: 'بن إسبريسو محمص متوسط', amount: 18, unit: 'جرام', cost: 14 },
          { name: 'حليب مبخر وفوم ناعم', amount: 160, unit: 'مل', cost: 9 },
        ],
        totalCost: 23,
        sellingPrice: 70,
        profitMargin: 67.1,
      },
    ];
  }
  if (mode === 'patisserie_sweets') {
    return [
      {
        id: 'rec-swt-1',
        productName: 'كنافة بالمانجو والقشطة الفلاحي (صينية كيلو)',
        category: 'حلويات شرقية',
        ingredients: [
          { name: 'كنافة شعر طازجة بالسمن البلدي', amount: 450, unit: 'جرام', cost: 95 },
          { name: 'مانجو فص طبيعي وكريمة لباني', amount: 400, unit: 'جرام', cost: 110 },
          { name: 'شربات فانيليا وتغليف فاخر', amount: 150, unit: 'جرام', cost: 25 },
        ],
        totalCost: 230,
        sellingPrice: 380,
        profitMargin: 39.5,
      },
      {
        id: 'rec-swt-2',
        productName: 'تورتة لوتس ونوتيلا سبيشيال مقاس 26',
        category: 'تورت وجاتوهات',
        ingredients: [
          { name: 'كيك إسفنجي شوكولاتة وفانيليا', amount: 600, unit: 'جرام', cost: 75 },
          { name: 'سبريد لوتس ونوتيلا وكريمة شانتيه', amount: 500, unit: 'جرام', cost: 165 },
        ],
        totalCost: 240,
        sellingPrice: 460,
        profitMargin: 47.8,
      },
    ];
  }
  if (mode === 'coffee_mill_only') {
    return [
      {
        id: 'rec-mill-1',
        productName: 'كرواسون فرنسي بالزبدة الطبيعية (باتش 12 قطعة)',
        category: 'المخبوزات الصباحية',
        ingredients: [
          { name: 'دقيق مخبوزات فاخر وزبدة نيوزيلندي', amount: 750, unit: 'جرام', cost: 140 },
          { name: 'خميرة وسكر وبيض وتوريق', amount: 180, unit: 'جرام', cost: 40 },
        ],
        totalCost: 180,
        sellingPrice: 420,
        profitMargin: 57.1,
      },
    ];
  }
  if (mode === 'perfumery') {
    return [
      {
        id: 'rec-prf-1',
        productName: 'تركيبة عطر عود رويال سويسري (زجاجة 100 مل)',
        category: 'عطور مركبة',
        ingredients: [
          { name: 'زيت خام عود رويال سويسري مركز', amount: 28, unit: 'مل', cost: 145 },
          { name: 'كحول طبي نقي 99% ومثبت فرنسي', amount: 72, unit: 'مل', cost: 22 },
          { name: 'زجاجة كريستال 100 مل + أتوميزر ذهبي', amount: 1, unit: 'قطعة', cost: 33 },
        ],
        totalCost: 200,
        sellingPrice: 450,
        profitMargin: 55.6,
      },
    ];
  }
  // All non-F&B/non-formula sectors (Gym, Electrical, Supermarket, Fashion, Bookstore, Produce, Salon)
  return [];
}

export function getInitialKdsTicketsForActivity(mode?: BusinessActivityMode): KdsTicket[] {
  if (!mode || mode === 'restaurant_cafe') {
    return INITIAL_KDS_TICKETS;
  }
  if (mode === 'cafe_only') {
    return [
      {
        id: 'kds-cafe-1',
        orderNumber: 'ORD-2011',
        customerName: 'طاولة 2 - ركن الإسبريسو',
        timestamp: 'منذ دقيقتين',
        elapsedMinutes: 2,
        status: 'preparing',
        items: [
          { name: 'سبانش لاتيه مثلج (Ice Spanish Latte)', quantity: 2, notes: 'حليب شوفان — ثلج متوسط' },
          { name: 'فلات وايت مزدوج (Double Shot)', quantity: 1, notes: 'تحميص إثيوبي متوسط' },
        ],
      },
      {
        id: 'kds-cafe-2',
        orderNumber: 'ORD-2012',
        customerName: 'تيك أواي - أ/ سيف الدين',
        timestamp: 'الآن',
        elapsedMinutes: 0,
        status: 'new',
        items: [
          { name: 'فرابتشينو كراميل بارد', quantity: 2, notes: 'إكسترا ويبنج كريم' },
        ],
      },
    ];
  }
  if (mode === 'patisserie_sweets') {
    return [
      {
        id: 'kds-swt-1',
        orderNumber: 'ORD-3014',
        customerName: 'استلام صالة — م/ ندى محمود',
        timestamp: 'منذ 3 دقائق',
        elapsedMinutes: 3,
        status: 'preparing',
        items: [
          { name: 'تورتة شوكولاتة وبندق مقاس 26', quantity: 1, notes: 'كتابة: عيد ميلاد سعيد على الشوكولاتة' },
          { name: 'علبة كنافة بالمانجو (كيلو)', quantity: 1 },
        ],
      },
    ];
  }
  if (mode === 'coffee_mill_only') {
    return [
      {
        id: 'kds-mill-1',
        orderNumber: 'ORD-4010',
        customerName: 'تجهيز طلب فرن الصباح',
        timestamp: 'منذ دقيقتين',
        elapsedMinutes: 2,
        status: 'preparing',
        items: [
          { name: 'كرواسون فرنسي بالزبدة الطبيعية', quantity: 4, notes: 'تسخين سريع قبل التغليف' },
          { name: 'باتيه جبنة رومي وزيتون ساخن', quantity: 3 },
        ],
      },
    ];
  }
  // Gym, Electrical, Supermarket, Fashion, Bookstore, Perfumery, Produce, Salon do NOT have kitchen KDS food tickets
  return [];
}

export function getInitialTablesForActivity(
  mode?: BusinessActivityMode,
  salonGender?: 'men_barber' | 'women_salon' | 'both'
): CafeTable[] {
  if (!mode || mode === 'restaurant_cafe') {
    return INITIAL_TABLES;
  }
  if (mode === 'cafe_only') {
    const cafeProds = getInitialProductsForActivity('cafe_only');
    return [
      {
        id: 'tbl-c1',
        tableNumber: 'C1',
        section: 'ركن الإسبريسو الداخلي',
        capacity: 4,
        status: 'occupied',
        activeOrder: cafeProds[0]
          ? {
              orderNumber: 'CAF-2041',
              customerName: 'د/ كريم عبد الحميد',
              guestCount: 2,
              openedAt: 'منذ 15 دقيقة',
              subtotal: cafeProds[0].price * 2,
              items: [{ product: cafeProds[0], quantity: 2 }],
            }
          : undefined,
      },
      { id: 'tbl-c2', tableNumber: 'C2', section: 'ركن الإسبريسو الداخلي', capacity: 2, status: 'available' },
      { id: 'tbl-c3', tableNumber: 'T1', section: 'التراس الخارجي', capacity: 4, status: 'available' },
      { id: 'tbl-c4', tableNumber: 'T2', section: 'التراس الخارجي', capacity: 6, status: 'available' },
      { id: 'tbl-c5', tableNumber: 'VIP 1', section: 'صالة العمل والاجتماعات', capacity: 6, status: 'available' },
    ];
  }
  if (mode === 'patisserie_sweets') {
    return [
      { id: 'tbl-s1', tableNumber: 'P1', section: 'طاولات الضيافة والقهوة', capacity: 4, status: 'available' },
      { id: 'tbl-s2', tableNumber: 'P2', section: 'طاولات الضيافة والقهوة', capacity: 4, status: 'available' },
      { id: 'tbl-s3', tableNumber: 'P3', section: 'ركن العائلات', capacity: 6, status: 'available' },
    ];
  }
  if (mode === 'beauty_salon') {
    const isWomen =
      salonGender === 'women_salon' || resolveActiveSalonGenderMode() === 'women_salon';
    if (isWomen) {
      return [
        { id: 'tbl-sw1', tableNumber: 'كابينة 1', section: 'قسم الشعر والبروتين', capacity: 1, status: 'available' },
        { id: 'tbl-sw2', tableNumber: 'كابينة 2', section: 'قسم الميكب والأظافر', capacity: 1, status: 'available' },
        { id: 'tbl-sw3', tableNumber: 'VIP العرائس', section: 'غرفة تجهيز العروسة VIP', capacity: 2, status: 'available' },
      ];
    }
    return [
      { id: 'tbl-sm1', tableNumber: 'كرسي 1', section: 'الصالة الرئيسية', capacity: 1, status: 'available' },
      { id: 'tbl-sm2', tableNumber: 'كرسي 2', section: 'الصالة الرئيسية', capacity: 1, status: 'available' },
      { id: 'tbl-sm3', tableNumber: 'غرفة VIP', section: 'تجهيز العرسان VIP', capacity: 1, status: 'available' },
    ];
  }
  // Retail, Gym, Electrical, Supermarket, etc. do not have dining tables
  return [];
}

export function getInitialDriversForActivity(mode?: BusinessActivityMode): DeliveryDriver[] {
  if (mode === 'gym_fitness' || mode === 'beauty_salon') {
    return [];
  }
  if (!mode || mode === 'restaurant_cafe') {
    return INITIAL_DRIVERS;
  }
  return INITIAL_DRIVERS.map((d) => ({
    ...d,
    status: 'available',
    activeDeliveriesCount: 0,
    completedOrdersToday: 0,
    totalCollectedCashToday: 0,
    earnedCommissionToday: 0,
    storeDueAmountToday: 0,
  }));
}

export function getInitialDeliveryCustomersForActivity(
  mode?: BusinessActivityMode,
  salonGender?: 'men_barber' | 'women_salon' | 'both'
): DeliveryCustomer[] {
  if (!mode || mode === 'restaurant_cafe') {
    return INITIAL_DELIVERY_CUSTOMERS;
  }
  if (mode === 'gym_fitness') {
    return [];
  }
  const prods = getInitialProductsForActivity(mode, salonGender);
  const p0 = prods[0];
  const p1 = prods[1] || prods[0];
  const sectorNote =
    mode === 'electrical_hardware'
      ? 'عميل مقاولات كهربائية — يفضل التواصل قبل إرسال المندوب'
      : mode === 'supermarket'
      ? 'عميل طلبات منزلية يومية — توصيل أمام الباب'
      : mode === 'bookstore_stationary'
      ? 'عميل أدوات مكتبية وطباعة — التوصيل للمكتب'
      : mode === 'perfumery'
      ? 'عميل عطور خاصة — محتفظ بتركيبته المعتمدة'
      : mode === 'produce_market'
      ? 'عميل فرز طازج يومي — تغليف محكم'
      : mode === 'patisserie_sweets'
      ? 'عميل تورت وحلويات — توصيل مبرد'
      : mode === 'retail_fashion'
      ? 'عميل ملابس — إمكانية المعاينة قبل الاستلام'
      : 'عميل مميز — التوصيل السريع للفرع الرئيسي';

  return [
    {
      id: `dc-${mode}-1`,
      name: 'م/ شريف عثمان',
      phone: '01224455667',
      altPhone: '01009988771',
      zone: 'المعادي - دجلة',
      address: 'المعادي - دجلة شارع 206 عمارة 14 الدور 3',
      buildingFloor: 'عمارة 14 - الدور 3',
      landmark: 'بجوار المدرسة الأمريكية',
      defaultDeliveryFee: 25,
      notes: sectorNote,
      ordersCount: 6,
      totalSpent: p0 ? Number((p0.price * 2).toFixed(2)) : 500,
      lastOrderDate: new Date().toISOString().split('T')[0],
      lastOrderItems: p0 ? [{ product: p0, quantity: 1 }] : [],
    },
    {
      id: `dc-${mode}-2`,
      name: 'أ/ نرمين سامي',
      phone: '01115566778',
      zone: 'المعادي - شارع 9',
      address: 'المعادي - شارع 9 الرئيسي برج الأطباء',
      buildingFloor: 'الدور 2',
      landmark: 'أمام محطة المترو',
      defaultDeliveryFee: 20,
      notes: sectorNote,
      ordersCount: 4,
      totalSpent: p1 ? Number((p1.price * 2).toFixed(2)) : 350,
      lastOrderDate: new Date().toISOString().split('T')[0],
      lastOrderItems: p1 ? [{ product: p1, quantity: 1 }] : [],
    },
  ];
}

export function getInitialZReportsForActivity(
  mode?: BusinessActivityMode,
  branchName: string = INITIAL_BRANCHES[0].name
): ShiftZReport[] {
  const sampleOrders = getInitialOrdersForActivity(mode);
  const sampleTotal = Number(
    sampleOrders.reduce((s, o) => s + (o.status === 'completed' ? o.total : 0), 0).toFixed(2)
  );
  const memoBySector: Record<string, string> = {
    gym_fitness: 'مصاريف مياه معدنية ومناديل تعقيم وأدوات نظافة للاستقبال',
    general_commercial: 'مصاريف أكياس تغليف وبكر ريسيت وصيانة أرفف المعرض',
    electrical_hardware: 'مصاريف أكياس تغليف وشريط لحام وتوصيل طلبية سريعة',
    supermarket: 'مصاريف أكياس كاشير وبكر ريسيت ومستلزمات نظافة',
    retail_fashion: 'مصاريف أكياس براند و شماعات ومستلزمات تغليف',
    bookstore_stationary: 'مصاريف دبابيس وتغليف حلزوني وبكر ريسيت',
    perfumery: 'مصاريف زجاجات اختبار وسرنغات سحب وعلب هدايا',
    produce_market: 'مصاريف أكياس تعبئة وبكر ميزان إلكتروني وتلج حفظ',
    beauty_salon: 'مصاريف فوط استخدام مرة واحدة ومطهرات تعقيم',
    patisserie_sweets: 'مصاريف علب كرتون للتورت وأكياس تغليف وبكر ريسيت',
    cafe_only: 'مصاريف ثلج وفلاتر ورقية وأكواب تيك أواي',
    coffee_mill_only: 'مصاريف ورق زبدة وأكياس تغليف مخبوزات ساخنة وبكر ريسيت',
    restaurant_cafe: 'توريد خبز طازج ومستلزمات تشغيل',
  };
  const activeKey = mode || 'restaurant_cafe';
  const memo = memoBySector[activeKey] || 'مستلزمات تشغيل الفرع اليومية';

  return [
    {
      id: `z-sample-${activeKey}`,
      shiftNumber: 'SH-4820',
      date: new Date().toLocaleDateString('ar-EG') + ' · 03:00 م',
      branch: branchName,
      cashierName: 'كريم عاشور',
      openingCash: 1500,
      drawerPayouts: 150,
      extraExpensesTitle: memo,
      expectedCash: Number((1500 - 150 + sampleTotal * 0.5).toFixed(2)),
      actualCashCounted: Number((1500 - 150 + sampleTotal * 0.5).toFixed(2)),
      difference: 0,
      visaTotal: Number((sampleTotal * 0.3).toFixed(2)),
      actualVisaCounted: Number((sampleTotal * 0.3).toFixed(2)),
      visaDifference: 0,
      instapayTotal: Number((sampleTotal * 0.2).toFixed(2)),
      actualInstapayCounted: Number((sampleTotal * 0.2).toFixed(2)),
      instapayDifference: 0,
      totalExpectedAllMethods: Number((1500 - 150 + sampleTotal).toFixed(2)),
      totalActualAllMethods: Number((1500 - 150 + sampleTotal).toFixed(2)),
      totalDifferenceAllMethods: 0,
      ordersCount: sampleOrders.length,
      totalShiftSales: sampleTotal,
      notes: `إغلاق الوردية الصباحية — جميع الإيصالات والتحويلات مطابقة (${memo})`,
    },
  ];
}

export function getInitialAuditLogsForActivity(
  mode?: BusinessActivityMode,
  salonGender?: 'men_barber' | 'women_salon' | 'both'
): AuditLogEntry[] {
  const prods = getInitialProductsForActivity(mode, salonGender);
  const firstProd = prods[0];
  const itemTitle = firstProd?.nameAr || 'صنف بالنشاط';
  const itemPrice = firstProd?.price || 150;

  const expenseMemoBySector: Record<string, string> = {
    gym_fitness: 'شراء عبوات مطهر ومناديل تعقيم وأكواب مياه للاشتراكات',
    general_commercial: 'شراء بكر ريسيت حراري وأكياس تغليف المبيعات',
    electrical_hardware: 'شراء بكر شريط لحام ومستلزمات تغليف شحنات المقاولين',
    supermarket: 'شراء بكر ريسيت حراري وأكياس كاشير سريعة',
    retail_fashion: 'شراء أكياس تغليف مطبوعة واستيكرات باركود',
    bookstore_stationary: 'شراء عبوة أحبار طابعة وبكر ريسيت للمكتبة',
    perfumery: 'شراء زجاجات تستر وعلب هدايا عاجلة',
    produce_market: 'شراء أكياس تغليف طازجة وثلج لحفظ الخضار',
    beauty_salon: 'شراء شفرات وأدوات تعقيم واستخدام فردي',
    patisserie_sweets: 'شراء شرائط ستان وعلب تورت سريعة',
    cafe_only: 'شراء ثلج مكعبات وفلاتر قهوة إضافية',
    coffee_mill_only: 'شراء أكياس ورق زبدة وعلب تغليف مخبوزات وملصقات أوزان',
    restaurant_cafe: 'توريد خبز طازج ومستلزمات تشغيل',
  };
  const memo =
    expenseMemoBySector[mode || 'restaurant_cafe'] || 'مستلزمات تشغيل سريعة من الدرج';

  return [
    {
      id: `aud-init-${mode || 'rest'}-1`,
      timestamp: '10:45 ص',
      actionType: 'void_item',
      title: `تعديل/إلغاء (${itemTitle}) قبل الإغلاق النهائي`,
      description: `تعديل/إلغاء (${itemTitle}) قبل الإغلاق النهائي`,
      details: `قيمة الصنف: ${itemPrice.toFixed(2)} ج.م`,
      cashierName: 'كريم عاشور',
      approvedBy: 'المدير المناوب (PIN)',
      authorizedBy: 'المدير المناوب (PIN)',
      reason: 'العميل غير رأيه قبل الدفع النهائي',
      orderNumber: 'ORD-10241',
      amountImpact: itemPrice,
      isWaste: false,
    },
    {
      id: `aud-init-${mode || 'rest'}-2`,
      timestamp: '12:20 م',
      actionType: 'drawer_payout',
      title: 'صرف نثرية ومشتريات طارئة من درج النقدية',
      description: 'صرف نثرية ومشتريات طارئة من درج النقدية',
      details: memo,
      cashierName: 'كريم عاشور',
      approvedBy: 'المدير المناوب (PIN)',
      authorizedBy: 'المدير المناوب (PIN)',
      reason: memo,
      amountImpact: 120,
      isWaste: false,
    },
  ];
}
