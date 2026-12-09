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
import posHeroBannerImg from '../assets/images/pos_hero_banner_1791029875685.jpg';
import restaurantShowcaseImg from '../assets/images/restaurant_showcase_1791029900156.jpg';
import cafeShowcaseImg from '../assets/images/cafe_pos_showcase_1791029889114.jpg';
import supermarketShowcaseImg from '../assets/images/supermarket_showcase_1791029910405.jpg';
import fashionShowcaseImg from '../assets/images/fashion_pos_showcase_1791124353411.jpg';
import hardwareSuiteImg from '../assets/images/hesba_hardware_suite_1791032220872.jpg';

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

export const INITIAL_RESTAURANT_PRODUCTS: Product[] = [
  {
    id: 'rest-1',
    sku: 'REST-MIX-GRILL',
    barcode: '622300100101',
    nameAr: 'ميكس جريل مشويات ملكي',
    nameEg: 'ميكس جريل مشويات ملكي',
    nameEn: 'Royal Mixed Grill Platter',
    category: 'specialty_beans',
    price: 340,
    cost: 195,
    stock: 60,
    unit: 'وجبة متكاملة',
    imageUrl:
      restaurantShowcaseImg,
    lowStockThreshold: 10,
  },
  {
    id: 'rest-2',
    sku: 'REST-CHICK-HALF',
    barcode: '622300100102',
    nameAr: 'نصف دجاجة مشوية على الفحم',
    nameEg: 'نصف دجاجة مشوية على الفحم',
    nameEn: 'Half Charcoal Grilled Chicken Meal',
    category: 'specialty_beans',
    price: 210,
    cost: 120,
    stock: 85,
    unit: 'وجبة متكاملة',
    imageUrl:
      restaurantShowcaseImg,
    lowStockThreshold: 12,
  },
  {
    id: 'rest-3',
    sku: 'REST-BURG-DBL',
    barcode: '622300100103',
    nameAr: 'دبل سماش برجر أنجوس شيدر',
    nameEg: 'دبل سماش برجر أنجوس شيدر',
    nameEn: 'Double Smash Cheeseburger Combo',
    category: 'espresso_drinks',
    price: 185,
    cost: 95,
    stock: 110,
    unit: 'وجبة كومبو',
    imageUrl:
      restaurantShowcaseImg,
    lowStockThreshold: 15,
  },
  {
    id: 'rest-4',
    sku: 'REST-PIZZA-RANCH',
    barcode: '622300100104',
    nameAr: 'بيتزا تشيكن رانش إيطالي (كبير)',
    nameEg: 'بيتزا تشيكن رانش إيطالي (كبير)',
    nameEn: 'Large Chicken Ranch Pizza',
    category: 'espresso_drinks',
    price: 245,
    cost: 115,
    stock: 70,
    unit: 'حجم كبير',
    imageUrl:
      restaurantShowcaseImg,
    lowStockThreshold: 10,
  },
  {
    id: 'rest-5',
    sku: 'REST-PASTA-ALF',
    barcode: '622300100105',
    nameAr: 'فيتوتشيني ألفريدو بالدجاج والمشروم',
    nameEg: 'فيتوتشيني ألفريدو بالدجاج والمشروم',
    nameEn: 'Chicken Mushroom Fettuccine Alfredo',
    category: 'espresso_drinks',
    price: 165,
    cost: 75,
    stock: 90,
    unit: 'طبق رئيسي',
    imageUrl:
      restaurantShowcaseImg,
    lowStockThreshold: 12,
  },
  {
    id: 'rest-6',
    sku: 'REST-MANGO-FRESH',
    barcode: '622300100106',
    nameAr: 'سموزي مانجو طبيعي فريش',
    nameEg: 'سموزي مانجو طبيعي فريش',
    nameEn: 'Fresh Mango Smoothie',
    category: 'cold_signature',
    price: 85,
    cost: 30,
    stock: 150,
    unit: 'كوب كبير',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 20,
  },
  {
    id: 'rest-7',
    sku: 'REST-MOJITO-BLU',
    barcode: '622300100107',
    nameAr: 'موهيتو توت أزرق وليمون ونعناع',
    nameEg: 'موهيتو توت أزرق وليمون ونعناع',
    nameEn: 'Blueberry Mint Mojito',
    category: 'cold_signature',
    price: 90,
    cost: 28,
    stock: 140,
    unit: 'كوب كبير',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 15,
  },
  {
    id: 'rest-8',
    sku: 'REST-MOLTEN-CAKE',
    barcode: '622300100108',
    nameAr: 'مولتن كيك شوكولاتة مع آيس كريم',
    nameEg: 'مولتن كيك شوكولاتة مع آيس كريم',
    nameEn: 'Hot Chocolate Molten Lava Cake',
    category: 'pastries',
    price: 115,
    cost: 42,
    stock: 45,
    unit: 'قطعة فاخرة',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 8,
  },
  {
    id: 'rest-9',
    sku: 'REST-FRIES-CHEESE',
    barcode: '622300100109',
    nameAr: 'بطاطس كريسبي بصوص الشيدر والهالبينو',
    nameEg: 'بطاطس كريسبي بصوص الشيدر والهالبينو',
    nameEn: 'Loaded Cheddar Jalapeno Fries',
    category: 'gear',
    price: 75,
    cost: 28,
    stock: 200,
    unit: 'باكت كبير',
    imageUrl:
      restaurantShowcaseImg,
    lowStockThreshold: 20,
  },
];

export const INITIAL_PRODUCTS: Product[] = INITIAL_RESTAURANT_PRODUCTS;

export const INITIAL_SUPERMARKET_PRODUCTS: Product[] = [
  {
    id: 'mkt-1',
    sku: 'MKT-RICE-5KG',
    barcode: '622400200201',
    nameAr: 'أرز مصري الضحى فاخر (5 كجم)',
    nameEg: 'أرز مصري الضحى فاخر (5 كجم)',
    nameEn: 'El Doha Premium Egyptian Rice 5Kg',
    category: 'specialty_beans',
    price: 195,
    cost: 162,
    stock: 120,
    unit: 'عبوة 5 كجم',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 15,
    expiryDate: '2027-06-30',
  },
  {
    id: 'mkt-2',
    sku: 'MKT-OIL-CRYSTAL-2L',
    barcode: '622400200202',
    nameAr: 'زيت عباد الشمس كريستال (2.2 لتر)',
    nameEg: 'زيت عباد الشمس كريستال (2.2 لتر)',
    nameEn: 'Crystal Pure Sunflower Oil 2.2L',
    category: 'specialty_beans',
    price: 235,
    cost: 198,
    stock: 85,
    unit: 'زجاجة 2.2 لتر',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 12,
    expiryDate: '2027-04-15',
  },
  {
    id: 'mkt-3',
    sku: 'MKT-MILK-JUHAYNA-15L',
    barcode: '622400200203',
    nameAr: 'حليب جهينة كامل الدسم (1.5 لتر)',
    nameEg: 'حليب جهينة كامل الدسم (1.5 لتر)',
    nameEn: 'Juhayna Full Cream Milk 1.5L',
    category: 'espresso_drinks',
    price: 68,
    cost: 56,
    stock: 150,
    unit: 'عبوة 1.5 لتر',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 20,
    expiryDate: '2026-12-10',
  },
  {
    id: 'mkt-4',
    sku: 'MKT-CHEESE-ROUMY-KG',
    barcode: '622400200204',
    nameAr: 'جبنة رومي قديمة فاخرة (250 جم)',
    nameEg: 'جبنة رومي قديمة فاخرة (250 جم)',
    nameEn: 'Aged Roumy Cheese 250g',
    category: 'espresso_drinks',
    price: 92,
    cost: 72,
    stock: 95,
    unit: 'عبوة 250 جم',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 15,
    expiryDate: '2026-11-25',
  },
  {
    id: 'mkt-5',
    sku: 'MKT-PEPSI-PACK6',
    barcode: '622400200205',
    nameAr: 'باكت مياه غازية (6 عبوات × 330 مل)',
    nameEg: 'باكت مياه غازية (6 عبوات × 330 مل)',
    nameEn: 'Soft Drinks 6-Pack Cans',
    category: 'cold_signature',
    price: 110,
    cost: 88,
    stock: 140,
    unit: 'باكت 6 عبوات',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 18,
    expiryDate: '2027-03-01',
  },
  {
    id: 'mkt-6',
    sku: 'MKT-CHOC-GALAXY',
    barcode: '622400200206',
    nameAr: 'شوكولاتة بالحليب والبندق (150 جم)',
    nameEg: 'شوكولاتة بالحليب والبندق (150 جم)',
    nameEn: 'Hazelnut Milk Chocolate Bar 150g',
    category: 'pastries',
    price: 75,
    cost: 55,
    stock: 180,
    unit: 'قطعة 150 جم',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 20,
    expiryDate: '2027-02-20',
  },
  {
    id: 'mkt-7',
    sku: 'MKT-ARIEL-AUTO-4KG',
    barcode: '622400200207',
    nameAr: 'مسحوق غسيل أوتوماتيك إريال (4 كجم)',
    nameEg: 'مسحوق غسيل أوتوماتيك إريال (4 كجم)',
    nameEn: 'Ariel Automatic Laundry Detergent 4Kg',
    category: 'gear',
    price: 310,
    cost: 260,
    stock: 50,
    unit: 'عبوة 4 كجم',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 8,
  },
];

export const INITIAL_CAFE_PRODUCTS: Product[] = [
  {
    id: 'cafe-1',
    sku: 'CAFE-TURK-ROYAL-KG',
    barcode: '622500300101',
    nameAr: 'بن تركي محوج ملكي بالحبهان والمستكة (كيلو بالوزن)',
    nameEg: 'بن تركي محوج ملكي بالحبهان والمستكة (كيلو بالوزن)',
    nameEn: 'Royal Cardamom Turkish Coffee Beans 1Kg',
    category: 'specialty_beans',
    price: 680,
    cost: 480,
    stock: 65,
    unit: 'كيلو (يباع بالوزن)',
    roastDegree: 'وسط (Medium)',
    origin: 'توليفة برازيلي وكولومبي',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 10,
  },
  {
    id: 'cafe-2',
    sku: 'CAFE-ESPRESSO-BLD-KG',
    barcode: '622500300102',
    nameAr: 'بن إسبريسو إيطالي وكولومبي مختص (كيلو بالوزن)',
    nameEg: 'بن إسبريسو إيطالي وكولومبي مختص (كيلو بالوزن)',
    nameEn: 'Specialty Colombian & Italian Espresso Beans 1Kg',
    category: 'specialty_beans',
    price: 760,
    cost: 540,
    stock: 50,
    unit: 'كيلو (يباع بالوزن)',
    roastDegree: 'اسبريسو كلاسيك',
    origin: 'كولومبي وإثيوبي مختص',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 8,
  },
  {
    id: 'cafe-3',
    sku: 'CAFE-CAPPUCCINO-LG',
    barcode: '622500300103',
    nameAr: 'كابتشينو إيطالي فوم كريمي (Large)',
    nameEg: 'كابتشينو إيطالي فوم كريمي (Large)',
    nameEn: 'Large Italian Cappuccino',
    category: 'espresso_drinks',
    price: 75,
    cost: 22,
    stock: 200,
    unit: 'كوب كبير',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 25,
  },
  {
    id: 'cafe-4',
    sku: 'CAFE-HOT-CHOC',
    barcode: '622500300104',
    nameAr: 'هوت شوكليت بلجيكي بالمارشميلو',
    nameEg: 'هوت شوكليت بلجيكي بالمارشميلو',
    nameEn: 'Belgian Marshmallow Hot Chocolate',
    category: 'espresso_drinks',
    price: 85,
    cost: 28,
    stock: 160,
    unit: 'كوب ساخن',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 20,
  },
  {
    id: 'cafe-5',
    sku: 'CAFE-SPANISH-ICED',
    barcode: '622500300105',
    nameAr: 'آيس سبانش لاتيه بالحليب المكثف',
    nameEg: 'آيس سبانش لاتيه بالحليب المكثف',
    nameEn: 'Iced Spanish Latte',
    category: 'cold_signature',
    price: 95,
    cost: 30,
    stock: 180,
    unit: 'كوب بارد',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 20,
  },
  {
    id: 'cafe-6',
    sku: 'CAFE-FRAPPE-CARAMEL',
    barcode: '622500300106',
    nameAr: 'فرابيه كراميل بالكريمة المخفوقة',
    nameEg: 'فرابيه كراميل بالكريمة المخفوقة',
    nameEn: 'Caramel Whipped Frappe',
    category: 'cold_signature',
    price: 105,
    cost: 34,
    stock: 140,
    unit: 'كوب كبير',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 15,
  },
  {
    id: 'cafe-7',
    sku: 'CAFE-WAFFLE-NUTELLA',
    barcode: '622500300107',
    nameAr: 'وافل بلجيكي غرقان نوتيلا ومكسرات وفراولة',
    nameEg: 'وافل بلجيكي غرقان نوتيلا ومكسرات وفراولة',
    nameEn: 'Belgian Nutella & Strawberry Waffle',
    category: 'pastries',
    price: 125,
    cost: 45,
    stock: 75,
    unit: 'طبق حلو',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 10,
  },
  {
    id: 'cafe-8',
    sku: 'CAFE-CHEESECAKE-LOTUS',
    barcode: '622500300108',
    nameAr: 'تشيز كيك لوتس بيسكوف كراميل',
    nameEg: 'تشيز كيك لوتس بيسكوف كراميل',
    nameEn: 'Lotus Biscoff Cheesecake',
    category: 'pastries',
    price: 110,
    cost: 40,
    stock: 55,
    unit: 'قطعة فاخرة',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 8,
  },
  {
    id: 'cafe-9',
    sku: 'CAFE-EXTRA-SAUCE',
    barcode: '622500300109',
    nameAr: 'إكسترا بولة آيس كريم فانيليا وصوص بستاشيو',
    nameEg: 'إكسترا بولة آيس كريم فانيليا وصوص بستاشيو',
    nameEn: 'Extra Vanilla Ice Cream & Pistachio Sauce',
    category: 'gear',
    price: 45,
    cost: 16,
    stock: 150,
    unit: 'إضافة',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 15,
  },
];

export const INITIAL_FASHION_PRODUCTS: Product[] = [
  {
    id: 'fash-1',
    sku: 'FASH-SHIRT-OXFORD',
    barcode: '622600400101',
    nameAr: 'قميص أوكسفورد قطن مصري سليم فيت (رجالي)',
    nameEg: 'قميص أوكسفورد قطن مصري سليم فيت (رجالي)',
    nameEn: 'Men Egyptian Cotton Oxford Shirt',
    category: 'specialty_beans',
    price: 650,
    cost: 390,
    stock: 42,
    unit: 'قطعة (S - XXL)',
    availableSizes: ['S', 'M', 'L', 'XL', 'XXL'],
    availableColors: ['أبيض', 'كحلي', 'لبني', 'أسود'],
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 6,
  },
  {
    id: 'fash-2',
    sku: 'FASH-JEANS-SLIM',
    barcode: '622600400102',
    nameAr: 'بنطلون جينز ليكرا كاجوال (رجالي)',
    nameEg: 'بنطلون جينز ليكرا كاجوال (رجالي)',
    nameEn: 'Men Stretch Slim Fit Jeans',
    category: 'specialty_beans',
    price: 790,
    cost: 480,
    stock: 55,
    unit: 'قطعة (مقاس 30 - 40)',
    availableSizes: ['30', '32', '34', '36', '38', '40'],
    availableColors: ['أزرق داكن', 'أسود فحمي', 'ثلجي'],
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 8,
  },
  {
    id: 'fash-3',
    sku: 'FASH-POLO-PIQUE',
    barcode: '622600400103',
    nameAr: 'تيشيرت بولو بيكيه مطرز صيفي',
    nameEg: 'تيشيرت بولو بيكيه مطرز صيفي',
    nameEn: 'Classic Pique Polo T-Shirt',
    category: 'specialty_beans',
    price: 450,
    cost: 260,
    stock: 70,
    unit: 'قطعة (M - 3XL)',
    availableSizes: ['M', 'L', 'XL', 'XXL', '3XL'],
    availableColors: ['كحلي', 'زيتي', 'نبيتي', 'أبيض'],
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 10,
  },
  {
    id: 'fash-4',
    sku: 'FASH-DRESS-LINEN',
    barcode: '622600400104',
    nameAr: 'فستان كتان كاجوال صيفي طويل (حريمي)',
    nameEg: 'فستان كتان كاجوال صيفي طويل (حريمي)',
    nameEn: 'Women Modest Linen Maxi Dress',
    category: 'espresso_drinks',
    price: 980,
    cost: 590,
    stock: 30,
    unit: 'قطعة (S - XXL)',
    availableSizes: ['S', 'M', 'L', 'XL', 'XXL'],
    availableColors: ['بيج', 'أوف وايت', 'زيتي', 'أسود'],
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'fash-5',
    sku: 'FASH-BLAZER-WOM',
    barcode: '622600400105',
    nameAr: 'بليزر فورمال كريب مبطن (حريمي)',
    nameEg: 'بليزر فورمال كريب مبطن (حريمي)',
    nameEn: 'Women Formal Tailored Blazer',
    category: 'espresso_drinks',
    price: 1150,
    cost: 680,
    stock: 25,
    unit: 'قطعة (M - XXL)',
    availableSizes: ['M', 'L', 'XL', 'XXL'],
    availableColors: ['أسود', 'جملي', 'كحلي', 'أبيض'],
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'fash-6',
    sku: 'FASH-KIDS-SET',
    barcode: '622600400106',
    nameAr: 'طقم أطفال قطن 2 قطعة (تيشيرت وشورت جبردين)',
    nameEg: 'طقم أطفال قطن 2 قطعة (تيشيرت وشورت جبردين)',
    nameEn: 'Kids 2-Piece Cotton Casual Set',
    category: 'cold_signature',
    price: 580,
    cost: 340,
    stock: 48,
    unit: 'طقم (4 - 12 سنة)',
    availableSizes: ['4 سنوات', '6 سنوات', '8 سنوات', '10 سنوات', '12 سنة'],
    availableColors: ['كحلي × بيج', 'أبيض × جينز', 'أصفر × كحلي'],
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 6,
  },
  {
    id: 'fash-7',
    sku: 'FASH-SNEAKER-RUN',
    barcode: '622600400107',
    nameAr: 'سنيكرز رياضي طبي خفيف (أحذية)',
    nameEg: 'سنيكرز رياضي طبي خفيف (أحذية)',
    nameEn: 'Comfort Sport Running Sneakers',
    category: 'pastries',
    price: 1090,
    cost: 650,
    stock: 35,
    unit: 'زوج (مقاس 40 - 45)',
    availableSizes: ['40', '41', '42', '43', '44', '45'],
    availableColors: ['أبيض × رمادي', 'أسود كامل', 'كحلي'],
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'fash-8',
    sku: 'FASH-BAG-LEATHER',
    barcode: '622600400108',
    nameAr: 'شنطة كروس جلد طبيعي وحزام كلاسيك',
    nameEg: 'شنطة كروس جلد طبيعي وحزام كلاسيك',
    nameEn: 'Genuine Leather Crossbody Bag & Belt',
    category: 'gear',
    price: 680,
    cost: 390,
    stock: 38,
    unit: 'قطعة فاخرة',
    availableSizes: ['مقاس موحد (One Size)'],
    availableColors: ['هافان جملي', 'أسود', 'بني داكن'],
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
];

export const INITIAL_GYM_PRODUCTS: Product[] = [
  // 1. Gym Subscriptions & Memberships (specialty_beans)
  {
    id: 'gym-1',
    sku: 'GYM-MEM-1M',
    barcode: '622700500101',
    nameAr: 'اشتراك جيم شهري شامل (حديد + كارديو + لياقة)',
    nameEg: 'اشتراك جيم شهري شامل (حديد + كارديو + لياقة)',
    nameEn: '1-Month Full Gym & Cardio Membership',
    category: 'specialty_beans',
    price: 600,
    cost: 0,
    stock: 999,
    unit: 'اشتراك 30 يوم',
    imageUrl:
      posHeroBannerImg,
    lowStockThreshold: 5,
  },
  {
    id: 'gym-2',
    sku: 'GYM-MEM-3M',
    barcode: '622700500102',
    nameAr: 'اشتراك جيم ربع سنوي 3 شهور + 2 قياس InBody مجاناً',
    nameEg: 'اشتراك جيم ربع سنوي 3 شهور + 2 قياس InBody مجاناً',
    nameEn: '3-Months VIP Gym Membership + 2 InBody',
    category: 'specialty_beans',
    price: 1500,
    cost: 0,
    stock: 999,
    unit: 'اشتراك 90 يوم',
    imageUrl:
      posHeroBannerImg,
    lowStockThreshold: 5,
  },
  {
    id: 'gym-3',
    sku: 'GYM-MEM-1Y',
    barcode: '622700500103',
    nameAr: 'اشتراك جيم سنوي VIP شامل الساونا والجاكوزي (12 شهر)',
    nameEg: 'اشتراك جيم سنوي VIP شامل الساونا والجاكوزي (12 شهر)',
    nameEn: '1-Year VIP Gym & Spa Membership',
    category: 'specialty_beans',
    price: 4800,
    cost: 0,
    stock: 999,
    unit: 'اشتراك 365 يوم',
    imageUrl:
      posHeroBannerImg,
    lowStockThreshold: 5,
  },
  // 2. Private Training PT, InBody & Day-Use Sessions (espresso_drinks)
  {
    id: 'gym-4',
    sku: 'GYM-PT-12',
    barcode: '622700500104',
    nameAr: 'باقة تدريب خاص (12 حصة Private PT + برنامج غذائي)',
    nameEg: 'باقة تدريب خاص (12 حصة Private PT + برنامج غذائي)',
    nameEn: '12 Private Training (PT) Sessions Package',
    category: 'espresso_drinks',
    price: 2200,
    cost: 800,
    stock: 999,
    unit: 'باقة 12 حصة',
    imageUrl:
      posHeroBannerImg,
    lowStockThreshold: 5,
  },
  {
    id: 'gym-5',
    sku: 'GYM-INBODY-770',
    barcode: '622700500105',
    nameAr: 'جلسة قياس وتحليل تكوين الجسم والعضلات InBody 770',
    nameEg: 'جلسة قياس وتحليل تكوين الجسم والعضلات InBody 770',
    nameEn: 'InBody 770 Body Composition Analysis',
    category: 'espresso_drinks',
    price: 150,
    cost: 15,
    stock: 999,
    unit: 'جلسة وتقرير مطبوع',
    imageUrl:
      posHeroBannerImg,
    lowStockThreshold: 5,
  },
  {
    id: 'gym-6',
    sku: 'GYM-DAY-PASS',
    barcode: '622700500106',
    nameAr: 'تذكرة تمرين يوم واحد شامل (Day Use / حصة منفردة)',
    nameEg: 'تذكرة تمرين يوم واحد شامل (Day Use / حصة منفردة)',
    nameEn: 'Single Day-Use Workout Pass',
    category: 'espresso_drinks',
    price: 100,
    cost: 0,
    stock: 999,
    unit: 'تذكرة يومية',
    imageUrl:
      posHeroBannerImg,
    lowStockThreshold: 5,
  },
  // 3. Protein Bar & Energy Drinks (cold_signature)
  {
    id: 'gym-7',
    sku: 'GYM-WHEY-SCOOP',
    barcode: '622700500107',
    nameAr: 'سكوب واي بروتين أيزوليت جولد ستاندرد (شيكر جاهز)',
    nameEg: 'سكوب واي بروتين أيزوليت جولد ستاندرد (شيكر جاهز)',
    nameEn: 'Gold Standard Whey Isolate Protein Shake',
    category: 'cold_signature',
    price: 95,
    cost: 52,
    stock: 140,
    unit: 'شيكر 30 جم بروتين',
    imageUrl:
      posHeroBannerImg,
    lowStockThreshold: 15,
  },
  {
    id: 'gym-8',
    sku: 'GYM-PRE-WORKOUT',
    barcode: '622700500108',
    nameAr: 'مشروب طاقة قبل التمرين (Pre-Workout C4) + مياه معدنية',
    nameEg: 'مشروب طاقة قبل التمرين (Pre-Workout C4) + مياه معدنية',
    nameEn: 'C4 Pre-Workout Energy Shot + Water',
    category: 'cold_signature',
    price: 75,
    cost: 38,
    stock: 160,
    unit: 'مشروب طاقة',
    imageUrl:
      posHeroBannerImg,
    lowStockThreshold: 20,
  },
  // 4. Supplement Tubs & Nutrition (pastries)
  {
    id: 'gym-9',
    sku: 'GYM-CREATINE-300G',
    barcode: '622700500109',
    nameAr: 'عبوة كرياتين مونوهيدرات ميكرونايزد أصلي (300 جرام)',
    nameEg: 'عبوة كرياتين مونوهيدرات ميكرونايزد أصلي (300 جرام)',
    nameEn: 'Micronized Creatine Monohydrate Tub 300g',
    category: 'pastries',
    price: 950,
    cost: 680,
    stock: 35,
    unit: 'عبوة 60 حصة',
    imageUrl:
      posHeroBannerImg,
    lowStockThreshold: 6,
  },
  // 5. Gym Gear & Accessories (gear)
  {
    id: 'gym-10',
    sku: 'GYM-BELT-GLOVES',
    barcode: '622700500110',
    nameAr: 'حزام ظهر جلدي لرفع الأثقال + قفازات تمرين رياضية',
    nameEg: 'حزام ظهر جلدي لرفع الأثقال + قفازات تمرين رياضية',
    nameEn: 'Leather Lifting Belt & Pro Gym Gloves',
    category: 'gear',
    price: 450,
    cost: 270,
    stock: 42,
    unit: 'طقم رياضي',
    imageUrl:
      posHeroBannerImg,
    lowStockThreshold: 8,
  },
];

export const INITIAL_ELECTRICAL_PRODUCTS: Product[] = [
  // 1. Wires, Cables & Conduits (specialty_beans)
  {
    id: 'elec-1',
    sku: 'ELEC-WIRE-SWEDY-2MM',
    barcode: '622700500201',
    nameAr: 'لفة سلك السويدي نحاس أصلي معتمد (2 ملم — 100 متر)',
    nameEg: 'لفة سلك السويدي نحاس أصلي معتمد (2 ملم — 100 متر)',
    nameEn: 'El Swedy Original Copper Wire Roll 2mm (100m)',
    category: 'specialty_beans',
    price: 1650,
    cost: 1420,
    stock: 45,
    unit: 'لفة 100 متر',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 8,
  },
  {
    id: 'elec-2',
    sku: 'ELEC-WIRE-SWEDY-4MM',
    barcode: '622700500202',
    nameAr: 'لفة سلك السويدي نحاس أصلي للتكييفات (4 ملم — 100 متر)',
    nameEg: 'لفة سلك السويدي نحاس أصلي للتكييفات (4 ملم — 100 متر)',
    nameEn: 'El Swedy Heavy Duty Copper Wire 4mm (100m)',
    category: 'specialty_beans',
    price: 2950,
    cost: 2580,
    stock: 30,
    unit: 'لفة 100 متر',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 6,
  },
  // 2. LED Lighting, Spotlights & Chandeliers (espresso_drinks)
  {
    id: 'elec-3',
    sku: 'ELEC-LED-PANEL-18W',
    barcode: '622700500203',
    nameAr: 'كشاف سبوت ليد دافن فينوس 18 وات (ضمان سنتين)',
    nameEg: 'كشاف سبوت ليد دافن فينوس 18 وات (ضمان سنتين)',
    nameEn: 'Venus 18W LED Ceiling Spotlight (2Y Warranty)',
    category: 'espresso_drinks',
    price: 145,
    cost: 105,
    stock: 160,
    unit: 'قطعة بالضمان',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 20,
  },
  {
    id: 'elec-4',
    sku: 'ELEC-BULB-VENUS-12W',
    barcode: '622700500204',
    nameAr: 'لمبة ليد فينوس موفرة 12 وات أبيض / وورم (ضمان سنة)',
    nameEg: 'لمبة ليد فينوس موفرة 12 وات أبيض / وورم (ضمان سنة)',
    nameEn: 'Venus 12W LED Energy Saving Bulb (1Y Warranty)',
    category: 'espresso_drinks',
    price: 75,
    cost: 52,
    stock: 240,
    unit: 'لمبة بالضمان',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 30,
  },
  {
    id: 'elec-5',
    sku: 'ELEC-STRIP-LED-5M',
    barcode: '622700500205',
    nameAr: 'بكرة شريط ليد مخفي ديكوري 5 متر بالترانس (وورم)',
    nameEg: 'بكرة شريط ليد مخفي ديكوري 5 متر بالترانس (وورم)',
    nameEn: '5M Warm LED Strip Light Roll with Driver',
    category: 'espresso_drinks',
    price: 260,
    cost: 185,
    stock: 75,
    unit: 'بكرة 5 متر',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 12,
  },
  // 3. Breakers, Panels & Switches (cold_signature)
  {
    id: 'elec-6',
    sku: 'ELEC-BREAKER-SCHNEIDER',
    barcode: '622700500206',
    nameAr: 'مفتاح قاطع أوتوماتيك شنايدر 32 أمبير أصلي',
    nameEg: 'مفتاح قاطع أوتوماتيك شنايدر 32 أمبير أصلي',
    nameEn: 'Schneider 32A Circuit Breaker Switch',
    category: 'cold_signature',
    price: 210,
    cost: 165,
    stock: 80,
    unit: 'قاطع أصلي',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 10,
  },
  {
    id: 'elec-7',
    sku: 'ELEC-SWITCH-SANCHI',
    barcode: '622700500207',
    nameAr: 'طقم شاسيه ولقمة مفتاح وبريزة سانشي أوتوماتيك (ضمان 5 سنوات)',
    nameEg: 'طقم شاسيه ولقمة مفتاح وبريزة سانشي أوتوماتيك (ضمان 5 سنوات)',
    nameEn: 'Sanchi Wall Switch & Socket Frame Set (5Y Warranty)',
    category: 'cold_signature',
    price: 65,
    cost: 44,
    stock: 300,
    unit: 'طقم كامل',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 35,
  },
  // 4. Power Tools & Motors (pastries)
  {
    id: 'elec-8',
    sku: 'ELEC-DRILL-BOSCH-650',
    barcode: '622700500208',
    nameAr: 'شنيور دقاق بوش ألماني أصلي 650 وات بالشنطة والضمان',
    nameEg: 'شنيور دقاق بوش ألماني أصلي 650 وات بالشنطة والضمان',
    nameEn: 'Bosch 650W Professional Impact Drill Kit',
    category: 'pastries',
    price: 2450,
    cost: 1980,
    stock: 18,
    unit: 'جهاز بالضمان',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 4,
  },
  // 5. Hand Tools & Installation Hardware (gear)
  {
    id: 'elec-9',
    sku: 'ELEC-TOOLS-SET-1000V',
    barcode: '622700500209',
    nameAr: 'طقم مفكات وزرادية معزولة للكهرباء 1000 فولت + بنسة أمبير',
    nameEg: 'طقم مفكات وزرادية معزولة للكهرباء 1000 فولت + بنسة أمبير',
    nameEn: '1000V Insulated Electrician Tool Set & Clamp Meter',
    category: 'gear',
    price: 680,
    cost: 490,
    stock: 32,
    unit: 'طقم فني متكامل',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 6,
  },
];

export const INITIAL_BOOKSTORE_PRODUCTS: Product[] = [
  // 1. Copy Paper, Laser Printing & Spiral Binding Services (specialty_beans)
  {
    id: 'book-1',
    sku: 'BOOK-A4-REAM-80G',
    barcode: '622700500301',
    nameAr: 'رزمة ورق تصوير A4 دبل إيه فاخر (80 جرام — 500 ورقة)',
    nameEg: 'رزمة ورق تصوير A4 دبل إيه فاخر (80 جرام — 500 ورقة)',
    nameEn: 'Double A Premium A4 Paper Ream (500 Sheets)',
    category: 'specialty_beans',
    price: 225,
    cost: 185,
    stock: 90,
    unit: 'رزمة 500 ورقة',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 12,
  },
  {
    id: 'book-2',
    sku: 'BOOK-COPY-SERVICE',
    barcode: '622700500302',
    nameAr: 'خدمة تصوير وطباعة ليزر وتغليف حلزوني للمذكرات والأبحاث',
    nameEg: 'خدمة تصوير وطباعة ليزر وتغليف حلزوني للمذكرات والأبحاث',
    nameEn: 'Laser Printing, Photocopy & Spiral Binding Service',
    category: 'specialty_beans',
    price: 35,
    cost: 10,
    stock: 999,
    unit: 'خدمة فورية',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 5,
  },
  // 2. College Notebooks & Copybooks (espresso_drinks)
  {
    id: 'book-3',
    sku: 'BOOK-NOTE-SPIRAL',
    barcode: '622700500303',
    nameAr: 'كشكول سلك جامعي مقسم 5 فصول (200 ورقة غلاف بلاستيك)',
    nameEg: 'كشكول سلك جامعي مقسم 5 فصول (200 ورقة غلاف بلاستيك)',
    nameEn: '5-Subject College Spiral Notebook 200 Sheets',
    category: 'espresso_drinks',
    price: 120,
    cost: 82,
    stock: 150,
    unit: 'كشكول سلك',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 20,
  },
  {
    id: 'book-4',
    sku: 'BOOK-PACK-10-NOTE',
    barcode: '622700500304',
    nameAr: 'باكت 10 كراسات مدرسية فاخرة 60 ورقة (مسطر / مربعات)',
    nameEg: 'باكت 10 كراسات مدرسية فاخرة 60 ورقة (مسطر / مربعات)',
    nameEn: 'Pack of 10 Premium School Exercise Books 60 Sheets',
    category: 'espresso_drinks',
    price: 110,
    cost: 78,
    stock: 130,
    unit: 'باكت 10 كراسات',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 15,
  },
  // 3. Study Guides, External Books & Novels (cold_signature)
  {
    id: 'book-5',
    sku: 'BOOK-MOASSER-SEC',
    barcode: '622700500305',
    nameAr: 'كتاب خارجي ومراجعة نهائية (المعاصر / الامتحان — طبعة حديثة)',
    nameEg: 'كتاب خارجي ومراجعة نهائية (المعاصر / الامتحان — طبعة حديثة)',
    nameEn: 'El-Moasser / El-Emtahan Official Study Guide',
    category: 'cold_signature',
    price: 195,
    cost: 155,
    stock: 110,
    unit: 'نسخة أصلية',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 15,
  },
  {
    id: 'book-6',
    sku: 'BOOK-DICT-OXFORD',
    barcode: '622700500306',
    nameAr: 'قاموس أوكسفورد وموسوعة القراءة والثقافة العامة',
    nameEg: 'قاموس أوكسفورد وموسوعة القراءة والثقافة العامة',
    nameEn: 'Oxford Bilingual Dictionary & Cultural Edition',
    category: 'cold_signature',
    price: 260,
    cost: 190,
    stock: 45,
    unit: 'مجلد فاخر',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 8,
  },
  // 4. Pens, Calculators & Engineering Tools (pastries)
  {
    id: 'book-7',
    sku: 'BOOK-PENS-ROTO-12',
    barcode: '622700500307',
    nameAr: 'علبة أقلام جاف روتو سائل أزرق/أسود (دستة 12 قلم)',
    nameEg: 'علبة أقلام جاف روتو سائل أزرق/أسود (دستة 12 قلم)',
    nameEn: 'Roto Liquid Ballpoint Pens Box (12 Pens)',
    category: 'pastries',
    price: 90,
    cost: 64,
    stock: 180,
    unit: 'علبة 12 قلم',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 20,
  },
  {
    id: 'book-8',
    sku: 'BOOK-CALC-CASIO-991',
    barcode: '622700500308',
    nameAr: 'آلة حاسبة علمية كاسيو FX-991ES Plus أصلية بالضمان',
    nameEg: 'آلة حاسبة علمية كاسيو FX-991ES Plus أصلية بالضمان',
    nameEn: 'Casio FX-991ES Plus Scientific Calculator',
    category: 'pastries',
    price: 890,
    cost: 710,
    stock: 28,
    unit: 'آلة أصلية',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 5,
  },
  // 5. Art Supplies, Folders & Backpacks (gear)
  {
    id: 'book-9',
    sku: 'BOOK-ART-FABER-24',
    barcode: '622700500309',
    nameAr: 'طقم ألوان فابركاستل خشب 24 لون + اسكتش رسم كانسون',
    nameEg: 'طقم ألوان فابركاستل خشب 24 لون + اسكتش رسم كانسون',
    nameEn: 'Faber-Castell 24 Color Pencils & Canson Sketchpad',
    category: 'gear',
    price: 215,
    cost: 150,
    stock: 65,
    unit: 'طقم فني',
    imageUrl:
      hardwareSuiteImg,
    lowStockThreshold: 10,
  },
];

/**
 * General commercial & retail (تجاري عام / تجزئة عامة) seed catalog.
 * This sector used to alias the gym catalog (`= INITIAL_GYM_PRODUCTS`), so a
 * brand-new general-retail shop opened on membership cards and protein rounds.
 * It now has its own mixed general-store catalog: home appliances, kitchenware,
 * tools & hardware sundries, and everyday household goods — every item with a
 * real cost so margins and COGS are honest from day one.
 */
export const INITIAL_GENERAL_COMMERCIAL_PRODUCTS: Product[] = [
  // 1. Home appliances (specialty_beans)
  {
    id: 'gcm-1',
    sku: 'GCM-AIRFRYER-5L',
    barcode: '622800700101',
    nameAr: 'مقلاة هوائية ديجيتال 5 لتر بشاشة لمس',
    nameEg: 'مقلاة هوائية ديجيتال 5 لتر بشاشة لمس',
    nameEn: 'Digital Air Fryer 5L Touch Screen',
    category: 'specialty_beans',
    price: 3250,
    cost: 2450,
    stock: 18,
    unit: 'جهاز',
    imageUrl:
      posHeroBannerImg,
    lowStockThreshold: 4,
  },
  {
    id: 'gcm-2',
    sku: 'GCM-BLENDER-600W',
    barcode: '622800700102',
    nameAr: 'خلاط كهربائي 600 وات مع مطحنة توابل',
    nameEg: 'خلاط كهربائي 600 وات مع مطحنة توابل',
    nameEn: 'Electric Blender 600W with Spice Grinder',
    category: 'specialty_beans',
    price: 890,
    cost: 620,
    stock: 35,
    unit: 'جهاز',
    lowStockThreshold: 6,
    imageUrl: posHeroBannerImg,
  },
  {
    id: 'gcm-3',
    sku: 'GCM-IRON-2200W',
    barcode: '622800700103',
    nameAr: 'مكواة بخار 2200 وات بقاعدة سيراميك',
    nameEg: 'مكواة بخار 2200 وات بقاعدة سيراميك',
    nameEn: 'Steam Iron 2200W Ceramic Soleplate',
    category: 'specialty_beans',
    price: 720,
    cost: 495,
    stock: 28,
    unit: 'جهاز',
    lowStockThreshold: 5,
    imageUrl: posHeroBannerImg,
  },
  {
    id: 'gcm-4',
    sku: 'GCM-FAN-16IN',
    barcode: '622800700104',
    nameAr: 'مروحة ستاند 16 بوصة بـ 3 سرعات وريموت',
    nameEg: 'مروحة ستاند 16 بوصة بـ 3 سرعات وريموت',
    nameEn: 'Stand Fan 16 inch 3 Speeds with Remote',
    category: 'specialty_beans',
    price: 1350,
    cost: 980,
    stock: 22,
    unit: 'جهاز',
    lowStockThreshold: 4,
    imageUrl: posHeroBannerImg,
  },
  // 2. Kitchenware & cookware (espresso_drinks)
  {
    id: 'gcm-5',
    sku: 'GCM-COOKSET-9PC',
    barcode: '622800700105',
    nameAr: 'طقم حلل جرانيت 9 قطع بأغطية زجاج',
    nameEg: 'طقم حلل جرانيت 9 قطع بأغطية زجاج',
    nameEn: 'Granite Cookware Set 9 Pieces',
    category: 'espresso_drinks',
    price: 2980,
    cost: 2150,
    stock: 15,
    unit: 'طقم',
    lowStockThreshold: 3,
    imageUrl: posHeroBannerImg,
  },
  {
    id: 'gcm-6',
    sku: 'GCM-KNIFESET-6PC',
    barcode: '622800700106',
    nameAr: 'طقم سكاكين ستانلس 6 قطع بحامل خشبي',
    nameEg: 'طقم سكاكين ستانلس 6 قطع بحامل خشبي',
    nameEn: 'Stainless Knife Set 6 Pieces with Wooden Block',
    category: 'espresso_drinks',
    price: 540,
    cost: 340,
    stock: 40,
    unit: 'طقم',
    lowStockThreshold: 8,
    imageUrl: posHeroBannerImg,
  },
  {
    id: 'gcm-7',
    sku: 'GCM-THERMOS-1L',
    barcode: '622800700107',
    nameAr: 'ترمس ستانلس حراري 1 لتر يحفظ 24 ساعة',
    nameEg: 'ترمس ستانلس حراري 1 لتر يحفظ 24 ساعة',
    nameEn: 'Stainless Vacuum Thermos 1L',
    category: 'espresso_drinks',
    price: 385,
    cost: 240,
    stock: 55,
    unit: 'قطعة',
    lowStockThreshold: 10,
    imageUrl: posHeroBannerImg,
  },
  {
    id: 'gcm-8',
    sku: 'GCM-KETTLE-1_8L',
    barcode: '622800700108',
    nameAr: 'غلاية ماء كهربائية ستانلس 1.8 لتر',
    nameEg: 'غلاية ماء كهربائية ستانلس 1.8 لتر',
    nameEn: 'Electric Kettle Stainless 1.8L',
    category: 'espresso_drinks',
    price: 460,
    cost: 295,
    stock: 48,
    unit: 'قطعة',
    lowStockThreshold: 8,
    imageUrl: posHeroBannerImg,
  },
  // 3. Tools & hardware sundries (pastries slot reused as tools/hardware label)
  {
    id: 'gcm-9',
    sku: 'GCM-DRILL-12V',
    barcode: '622800700109',
    nameAr: 'مثقاب لاسلكي 12 فولت مع شنطة عدّة وبطارية',
    nameEg: 'مثقاب لاسلكي 12 فولت مع شنطة عدّة وبطارية',
    nameEn: 'Cordless Drill 12V with Tool Case & Battery',
    category: 'pastries',
    price: 1650,
    cost: 1180,
    stock: 20,
    unit: 'جهاز',
    lowStockThreshold: 4,
    imageUrl: posHeroBannerImg,
  },
  {
    id: 'gcm-10',
    sku: 'GCM-TOOLKIT-128PC',
    barcode: '622800700110',
    nameAr: 'شنطة عدة متكاملة 128 قطعة كروم فاناديوم',
    nameEg: 'شنطة عدة متكاملة 128 قطعة كروم فاناديوم',
    nameEn: '128-Piece Chrome Vanadium Tool Kit',
    category: 'pastries',
    price: 1150,
    cost: 780,
    stock: 26,
    unit: 'شنطة',
    lowStockThreshold: 5,
    imageUrl: posHeroBannerImg,
  },
  {
    id: 'gcm-11',
    sku: 'GCM-LADDER-3STEPS',
    barcode: '622800700111',
    nameAr: 'سلم ألومنيوم قابل للطي 3 درجات',
    nameEg: 'سلم ألومنيوم قابل للطي 3 درجات',
    nameEn: 'Aluminum Folding Ladder 3 Steps',
    category: 'pastries',
    price: 890,
    cost: 610,
    stock: 30,
    unit: 'قطعة',
    lowStockThreshold: 6,
    imageUrl: posHeroBannerImg,
  },
  // 4. Household & personal care (cold_signature)
  {
    id: 'gcm-12',
    sku: 'GCM-BATHSET-6PC',
    barcode: '622800700112',
    nameAr: 'طقم حمام سيراميك 6 قطع (فرش + صابون + كوب)',
    nameEg: 'طقم حمام سيراميك 6 قطع (فرش + صابون + كوب)',
    nameEn: 'Ceramic Bathroom Set 6 Pieces',
    category: 'cold_signature',
    price: 620,
    cost: 390,
    stock: 38,
    unit: 'طقم',
    lowStockThreshold: 7,
    imageUrl: posHeroBannerImg,
  },
  {
    id: 'gcm-13',
    sku: 'GCM-CUTLERY-24PC',
    barcode: '622800700113',
    nameAr: 'طقم معالق وشوك ستانلس 24 قطعة لـ 6 أفراد',
    nameEg: 'طقم معالق وشوك ستانلس 24 قطعة لـ 6 أفراد',
    nameEn: 'Stainless Cutlery Set 24 Pieces for 6',
    category: 'cold_signature',
    price: 450,
    cost: 280,
    stock: 60,
    unit: 'طقم',
    lowStockThreshold: 10,
    imageUrl: posHeroBannerImg,
  },
  {
    id: 'gcm-14',
    sku: 'GCM-ORGANIZER-4DR',
    barcode: '622800700114',
    nameAr: 'منظم أدراج بلاستيك 4 أدوار للمنزل والمكتب',
    nameEg: 'منظم أدراج بلاستيك 4 أدوار للمنزل والمكتب',
    nameEn: '4-Tier Plastic Drawer Organizer',
    category: 'cold_signature',
    price: 310,
    cost: 185,
    stock: 75,
    unit: 'قطعة',
    lowStockThreshold: 12,
    imageUrl: posHeroBannerImg,
  },
  // 5. Small electrics & lighting sundries (gear)
  {
    id: 'gcm-15',
    sku: 'GCM-LED-DESKLAMP',
    barcode: '622800700115',
    nameAr: 'أباجورة مكتب ليد قابلة للتعديل بذراع معدني',
    nameEg: 'أباجورة مكتب ليد قابلة للتعديل بذراع معدني',
    nameEn: 'Adjustable LED Desk Lamp Metal Arm',
    category: 'gear',
    price: 480,
    cost: 295,
    stock: 44,
    unit: 'قطعة',
    lowStockThreshold: 8,
    imageUrl: posHeroBannerImg,
  },
  {
    id: 'gcm-16',
    sku: 'GCM-POWERSTRIP-5OUT',
    barcode: '622800700116',
    nameAr: 'مشترك كهرباء 5 مخارج بكابل 3 متر ومفتاح أمان',
    nameEg: 'مشترك كهرباء 5 مخارج بكابل 3 متر ومفتاح أمان',
    nameEn: 'Power Strip 5 Outlets 3m Cable with Switch',
    category: 'gear',
    price: 210,
    cost: 125,
    stock: 90,
    unit: 'قطعة',
    lowStockThreshold: 15,
    imageUrl: posHeroBannerImg,
  },
];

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
        product: INITIAL_RESTAURANT_PRODUCTS[0],
        quantity: 2,
        notes: 'مع أرز بسمتي وسلطات طازجة',
      },
      {
        product: INITIAL_RESTAURANT_PRODUCTS[5],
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
        product: INITIAL_RESTAURANT_PRODUCTS[2],
        quantity: 2,
        notes: 'إكسترا جبنة شيدر',
      },
      {
        product: INITIAL_RESTAURANT_PRODUCTS[8],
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
        product: INITIAL_RESTAURANT_PRODUCTS[3],
        quantity: 2,
        notes: 'أطراف محشية جبنة',
      },
      {
        product: INITIAL_RESTAURANT_PRODUCTS[6],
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
          product: INITIAL_RESTAURANT_PRODUCTS[0],
          quantity: 1,
          notes: 'تسوية ويل دن',
        },
        {
          product: INITIAL_RESTAURANT_PRODUCTS[6],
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
        { product: INITIAL_RESTAURANT_PRODUCTS[2], quantity: 2 },
        { product: INITIAL_RESTAURANT_PRODUCTS[7], quantity: 1 },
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
        product: INITIAL_RESTAURANT_PRODUCTS[3],
        quantity: 2,
      },
      {
        product: INITIAL_RESTAURANT_PRODUCTS[6],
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
        product: INITIAL_RESTAURANT_PRODUCTS[0],
        quantity: 2,
        notes: 'بدون شطة',
      },
      {
        product: INITIAL_RESTAURANT_PRODUCTS[5],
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
        product: INITIAL_RESTAURANT_PRODUCTS[2],
        quantity: 2,
      },
      {
        product: INITIAL_RESTAURANT_PRODUCTS[7],
        quantity: 2,
      },
    ],
  },
];

export const INITIAL_COFFEE_MILL_PRODUCTS: Product[] = [
  {
    id: 'mill-1',
    sku: 'MILL-CROISSANT-BUTTER',
    barcode: '622800600101',
    nameAr: 'كرواسون فرنسي بالزبدة الطبيعية والجبنة الرومي (طازج من الفرن)',
    nameEg: 'كرواسون فرنسي بالزبدة الطبيعية والجبنة الرومي (طازج من الفرن)',
    nameEn: 'Fresh Oven Butter & Roumy Cheese Croissant',
    category: 'specialty_beans',
    price: 55,
    cost: 24,
    stock: 85,
    unit: 'قطعة مخبوزة طازجة',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 12,
  },
  {
    id: 'mill-2',
    sku: 'MILL-PATE-CHEESE',
    barcode: '622800600102',
    nameAr: 'باتيه فرنسي مورق بالجبنة البيضاء والزيتون / الشوكولاتة',
    nameEg: 'باتيه فرنسي مورق بالجبنة البيضاء والزيتون / الشوكولاتة',
    nameEn: 'Fresh Baked Cheese & Olive French Paté',
    category: 'specialty_beans',
    price: 45,
    cost: 19,
    stock: 110,
    unit: 'قطعة مخبوزة طازجة',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 15,
  },
  {
    id: 'mill-3',
    sku: 'MILL-FETEER-MESHALTET',
    barcode: '622800600103',
    nameAr: 'فطير مشلتت فلاحي مورق بالسمن البلدي الطبيعي وعسل وقشطة',
    nameEg: 'فطير مشلتت فلاحي مورق بالسمن البلدي الطبيعي وعسل وقشطة',
    nameEn: 'Baladi Ghee Layered Feteer Meshaltet with Honey & Cream',
    category: 'espresso_drinks',
    price: 165,
    cost: 85,
    stock: 40,
    unit: 'فطيرة طازجة ساخنة',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 6,
  },
  {
    id: 'mill-4',
    sku: 'MILL-BREAD-TOAST-PACK',
    barcode: '622800600104',
    nameAr: 'باكت خبز فينو طازج وتوست حليب / شوفان صحي للدايت',
    nameEg: 'باكت خبز فينو طازج وتوست حليب / شوفان صحي للدايت',
    nameEn: 'Fresh Fino Rolls & Healthy Oat/Milk Toast Loaf',
    category: 'espresso_drinks',
    price: 40,
    cost: 18,
    stock: 140,
    unit: 'باكت مخبوز يومياً',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 20,
  },
  {
    id: 'mill-5',
    sku: 'MILL-SALIZON-KG',
    barcode: '622800600105',
    nameAr: 'ميني بيتزا إيطالي ومعجنات ساليزون وباتون ساليه بالكمون (كيلو)',
    nameEg: 'ميني بيتزا إيطالي ومعجنات ساليزون وباتون ساليه بالكمون (كيلو)',
    nameEn: 'Assorted Mini Pizza, Salizon & Savory Bakery 1Kg',
    category: 'cold_signature',
    price: 310,
    cost: 165,
    stock: 45,
    unit: 'كيلو (يباع بالوزن)',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 6,
  },
  {
    id: 'mill-6',
    sku: 'MILL-CINNABON-BEEHIVE',
    barcode: '622800600106',
    nameAr: 'خلية نحل بالجبنة الكيري والعسل / سينابون رول كراميل وبيكان',
    nameEg: 'خلية نحل بالجبنة الكيري والعسل / سينابون رول كراميل وبيكان',
    nameEn: 'Kiri Cheese Beehive Pastry / Caramel Pecan Cinnabon Roll',
    category: 'pastries',
    price: 95,
    cost: 42,
    stock: 55,
    unit: 'طبق مخبوزات ساخن',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 8,
  },
  {
    id: 'mill-7',
    sku: 'MILL-BISCUITS-KAHK-KG',
    barcode: '622800600107',
    nameAr: 'بسكويت زبدة مقرمش وكحك وقراقيش بالسمن البلدي والعجوة (كيلو)',
    nameEg: 'بسكويت زبدة مقرمش وكحك وقراقيش بالسمن البلدي والعجوة (كيلو)',
    nameEn: 'Baladi Ghee Butter Biscuits, Qaraqish & Date Kahk 1Kg',
    category: 'gear',
    price: 290,
    cost: 160,
    stock: 50,
    unit: 'كيلو (يباع بالوزن)',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 6,
  },
];

export const INITIAL_PERFUMERY_PRODUCTS: Product[] = [
  {
    id: 'perf-1',
    sku: 'PRF-SAUVAGE-50',
    barcode: '622900700101',
    nameAr: 'زجاجة عطر ديور سوفاج تركيب إكسترا VIP (50 مل - تركيز 35%)',
    nameEg: 'زجاجة عطر ديور سوفاج تركيب إكسترا VIP (50 مل - تركيز 35%)',
    nameEn: 'Sauvage Custom Extrait de Parfum 50ml',
    category: 'specialty_beans',
    price: 280,
    cost: 115,
    stock: 45,
    unit: 'زجاجة 50 مل مركبة',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'perf-2',
    sku: 'PRF-BACCARAT-50',
    barcode: '622900700102',
    nameAr: 'زجاجة عطر بكرات روج 540 فرنسي (50 مل - تركيز 35%)',
    nameEg: 'زجاجة عطر بكرات روج 540 فرنسي (50 مل - تركيز 35%)',
    nameEn: 'Baccarat Rouge 540 Custom 50ml',
    category: 'specialty_beans',
    price: 340,
    cost: 145,
    stock: 35,
    unit: 'زجاجة 50 مل مركبة',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'perf-3',
    sku: 'PRF-BLEU-100',
    barcode: '622900700103',
    nameAr: 'زجاجة عطر بلو دي شانيل ملكي (100 مل - تركيز 40%)',
    nameEg: 'زجاجة عطر بلو دي شانيل ملكي (100 مل - تركيز 40%)',
    nameEn: 'Bleu de Chanel Royal Blend 100ml',
    category: 'specialty_beans',
    price: 480,
    cost: 210,
    stock: 30,
    unit: 'زجاجة 100 مل مركبة',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 4,
  },
  {
    id: 'perf-4',
    sku: 'PRF-OUD-CAMBODI',
    barcode: '622900700104',
    nameAr: 'تولة دهن عود كمبودي ملكي بيور (12 مل كريستال)',
    nameEg: 'تولة دهن عود كمبودي ملكي بيور (12 مل كريستال)',
    nameEn: 'Pure Royal Cambodian Oud Oil Tola 12ml',
    category: 'espresso_drinks',
    price: 450,
    cost: 220,
    stock: 25,
    unit: 'تولة 12 مل',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 4,
  },
  {
    id: 'perf-5',
    sku: 'PRF-MUSK-TAHARA',
    barcode: '622900700105',
    nameAr: 'تولة مسك الطهارة الأبيض الأصلي الثقيل (12 جرام)',
    nameEg: 'تولة مسك الطهارة الأبيض الأصلي الثقيل (12 جرام)',
    nameEn: 'Original White Tahara Musk 12g',
    category: 'espresso_drinks',
    price: 160,
    cost: 65,
    stock: 60,
    unit: 'تولة 12 جرام',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 10,
  },
  {
    id: 'perf-6',
    sku: 'PRF-OIL-GRAM',
    barcode: '622900700106',
    nameAr: 'زيت عطري فرنسي خام سويسري بيور (سعر الـ 10 جرام خام)',
    nameEg: 'زيت عطري فرنسي خام سويسري بيور (سعر الـ 10 جرام خام)',
    nameEn: 'Pure Swiss Fragrance Oil 10g',
    category: 'cold_signature',
    price: 120,
    cost: 55,
    stock: 500,
    unit: '10 جرام زيت خام',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 50,
  },
  {
    id: 'perf-7',
    sku: 'PRF-BAKHOOR-EMIRATI',
    barcode: '622900700107',
    nameAr: 'بخور عود ملكي إماراتي مسقى بالمسك والعنبر (علبة فاخرة)',
    nameEg: 'بخور عود ملكي إماراتي مسقى بالمسك والعنبر (علبة فاخرة)',
    nameEn: 'Royal Emirati Oud Bakhoor Box',
    category: 'pastries',
    price: 320,
    cost: 165,
    stock: 32,
    unit: 'علبة فاخرة',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'perf-8',
    sku: 'PRF-CRYSTAL-BOTTLE',
    barcode: '622900700108',
    nameAr: 'زجاجة كريستال فاخرة كبس ذهبي مع علبة قطيفة للهدايا (50 مل)',
    nameEg: 'زجاجة كريستال فاخرة كبس ذهبي مع علبة قطيفة للهدايا (50 مل)',
    nameEn: 'Luxury Gold Crystal Perfume Bottle 50ml + Velvet Box',
    category: 'gear',
    price: 95,
    cost: 42,
    stock: 120,
    unit: 'زجاجة بعلبة هدايا',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 15,
  },
];

export const INITIAL_PRODUCE_MARKET_PRODUCTS: Product[] = [
  {
    id: 'veg-1',
    sku: 'VEG-TOMATO-KG',
    barcode: '622910800101',
    nameAr: 'طماطم بلدي صعيدي درجة أولى (كيلو بالوزن)',
    nameEg: 'طماطم بلدي صعيدي درجة أولى (كيلو بالوزن)',
    nameEn: 'Fresh Grade-A Baladi Tomatoes 1Kg',
    category: 'specialty_beans',
    price: 20,
    cost: 13,
    stock: 250,
    unit: 'كيلو (يباع بالوزن)',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 30,
  },
  {
    id: 'veg-2',
    sku: 'VEG-POTATO-FRY',
    barcode: '622910800102',
    nameAr: 'بطاطس تحمير رملية فاخرة (كيلو بالوزن)',
    nameEg: 'بطاطس تحمير رملية فاخرة (كيلو بالوزن)',
    nameEn: 'Premium Frying Potatoes 1Kg',
    category: 'specialty_beans',
    price: 25,
    cost: 16,
    stock: 320,
    unit: 'كيلو (يباع بالوزن)',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 40,
  },
  {
    id: 'veg-3',
    sku: 'VEG-CUCUMBER-KG',
    barcode: '622910800103',
    nameAr: 'خيار صوب بلدي طازج مقرمش (كيلو بالوزن)',
    nameEg: 'خيار صوب بلدي طازج مقرمش (كيلو بالوزن)',
    nameEn: 'Fresh Greenhouse Cucumbers 1Kg',
    category: 'specialty_beans',
    price: 22,
    cost: 14,
    stock: 140,
    unit: 'كيلو (يباع بالوزن)',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 20,
  },
  {
    id: 'veg-4',
    sku: 'VEG-MANGO-OWAIS',
    barcode: '622910800104',
    nameAr: 'مانجو عويس وفص إسماعلاوي سكري (كيلو)',
    nameEg: 'مانجو عويس وفص إسماعلاوي سكري (كيلو)',
    nameEn: 'Ismailia Sweet Owais Mango 1Kg',
    category: 'espresso_drinks',
    price: 85,
    cost: 60,
    stock: 95,
    unit: 'كيلو (يباع بالوزن)',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 15,
  },
  {
    id: 'veg-5',
    sku: 'VEG-APPLE-IMPORT',
    barcode: '622910800105',
    nameAr: 'تفاح أحمر وأصفر سكري مستورد (كيلو)',
    nameEg: 'تفاح أحمر وأصفر سكري مستورد (كيلو)',
    nameEn: 'Imported Red & Golden Apples 1Kg',
    category: 'espresso_drinks',
    price: 75,
    cost: 54,
    stock: 110,
    unit: 'كيلو (يباع بالوزن)',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 15,
  },
  {
    id: 'veg-6',
    sku: 'VEG-BANANA-BALADI',
    barcode: '622910800106',
    nameAr: 'موز بلدي مغربي فاخر (كيلو بالوزن)',
    nameEg: 'موز بلدي مغربي فاخر (كيلو بالوزن)',
    nameEn: 'Fresh Sweet Bananas 1Kg',
    category: 'espresso_drinks',
    price: 30,
    cost: 20,
    stock: 180,
    unit: 'كيلو (يباع بالوزن)',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 20,
  },
  {
    id: 'veg-7',
    sku: 'VEG-PREP-MAHSHI',
    barcode: '622910800107',
    nameAr: 'طبق محشي مشكل متقور وجاهز عالحشو (باذنجان + كوسة + فلفل - كيلو)',
    nameEg: 'طبق محشي مشكل متقور وجاهز عالحشو (باذنجان + كوسة + فلفل - كيلو)',
    nameEn: 'Pre-Cored Mixed Mahshi Vegetables 1Kg',
    category: 'cold_signature',
    price: 45,
    cost: 26,
    stock: 50,
    unit: 'طبق كيلو جاهز',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 8,
  },
  {
    id: 'veg-8',
    sku: 'VEG-HERBS-BUNDLE',
    barcode: '622910800108',
    nameAr: 'باكت خضرة محشي وسلطة طازجة مغسولة (شبت + بقدونس + كزبرة + نعناع)',
    nameEg: 'باكت خضرة محشي وسلطة طازجة مغسولة (شبت + بقدونس + كزبرة + نعناع)',
    nameEn: 'Fresh Washed Herbs Bundle Pack',
    category: 'pastries',
    price: 15,
    cost: 7,
    stock: 90,
    unit: 'باكت 4 ربطات',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 12,
  },
  {
    id: 'veg-9',
    sku: 'VEG-DATES-MAJDOOL',
    barcode: '622910800109',
    nameAr: 'تمور مجدول ملكي جامبو وعسل نحل جبلي (علبة كيلو)',
    nameEg: 'تمور مجدول ملكي جامبو وعسل نحل جبلي (علبة كيلو)',
    nameEn: 'Royal Medjool Dates Box 1Kg',
    category: 'gear',
    price: 160,
    cost: 110,
    stock: 40,
    unit: 'علبة 1 كجم',
    imageUrl:
      supermarketShowcaseImg,
    lowStockThreshold: 5,
  },
];

export const INITIAL_BEAUTY_SALON_MEN_PRODUCTS: Product[] = [
  // =========================================================================
  // خدمات ومنتجات صالون الحلاقة الرجالي (Men's Barbershop - SLN-MEN)
  // =========================================================================
  {
    id: 'sln-m1',
    sku: 'SLN-MEN-HAIRCUT-BEARD',
    barcode: '622920900201',
    nameAr: 'قص وتدريج شعر وذقن كامل + غسيل واستشوار',
    nameEg: 'قص وتدريج شعر وذقن كامل + غسيل واستشوار',
    nameEn: 'Full Men Haircut, Beard Trim & Blow-Dry',
    category: 'specialty_beans',
    price: 160,
    cost: 25,
    stock: 999,
    unit: 'حلاقة رجالي 💈',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'sln-m2',
    sku: 'SLN-MEN-BEARD-STEAM',
    barcode: '622920900202',
    nameAr: 'تحديد وتنعيم ذقن بالبخار والفوطة الساخنة',
    nameEg: 'تحديد وتنعيم ذقن بالبخار والفوطة الساخنة',
    nameEn: 'Hot Towel & Steam Beard Shave & Line-Up',
    category: 'specialty_beans',
    price: 90,
    cost: 15,
    stock: 999,
    unit: 'حلاقة رجالي 💈',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'sln-m3',
    sku: 'SLN-MEN-KIDS-CUT',
    barcode: '622920900203',
    nameAr: 'قص وتصفيف شعر أولاد (أطفال وشباب)',
    nameEg: 'قص وتصفيف شعر أولاد (أطفال وشباب)',
    nameEn: 'Kids & Boys Stylish Haircut',
    category: 'specialty_beans',
    price: 100,
    cost: 15,
    stock: 999,
    unit: 'حلاقة رجالي 💈',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'sln-m4',
    sku: 'SLN-MEN-FACIAL-STEAM',
    barcode: '622920900204',
    nameAr: 'جلسة تنظيف بشرة رجالي بالبخار والشفط + ماسك الفحم والذهب',
    nameEg: 'جلسة تنظيف بشرة رجالي بالبخار والشفط + ماسك الفحم والذهب',
    nameEn: 'Men Deep Steam Facial & Black/Gold Mask',
    category: 'espresso_drinks',
    price: 250,
    cost: 55,
    stock: 999,
    unit: 'عناية بشرة رجالي 💈',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'sln-m5',
    sku: 'SLN-MEN-PROTEIN',
    barcode: '622920900205',
    nameAr: 'فرد شعر رجالي بروتين/كيراتين برازيلي + حمام كريم',
    nameEg: 'فرد شعر رجالي بروتين/كيراتين برازيلي + حمام كريم',
    nameEn: 'Men Brazilian Protein Hair Straightening',
    category: 'cold_signature',
    price: 650,
    cost: 200,
    stock: 999,
    unit: 'فرد وصبغة رجالي 💈',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'sln-m6',
    sku: 'SLN-MEN-DYE-BLACK',
    barcode: '622920900206',
    nameAr: 'صبغة شعر وذقن رجالي طبيعية (أسود / بني داكن)',
    nameEg: 'صبغة شعر وذقن رجالي طبيعية (أسود / بني داكن)',
    nameEn: 'Men Natural Hair & Beard Color Dye',
    category: 'cold_signature',
    price: 220,
    cost: 60,
    stock: 999,
    unit: 'فرد وصبغة رجالي 💈',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'sln-m7',
    sku: 'SLN-MEN-GROOM-VIP',
    barcode: '622920900207',
    nameAr: 'باقة العريس الملكية VIP (قص + تنظيف بشرة + حمام مغربي + باديكير)',
    nameEg: 'باقة العريس الملكية VIP (قص + تنظيف بشرة + حمام مغربي + باديكير)',
    nameEn: 'Royal VIP Groom Full Package',
    category: 'pastries',
    price: 1500,
    cost: 380,
    stock: 999,
    unit: 'باقة عريس رجالي 💈',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'sln-m8',
    sku: 'SLN-MEN-WAX-SERUM',
    barcode: '622920900208',
    nameAr: 'واكس وسيروم تصفيف الشعر والذقن الرجالي (عبوة أصلية)',
    nameEg: 'واكس وسيروم تصفيف الشعر والذقن الرجالي (عبوة أصلية)',
    nameEn: 'Men Hair Styling Matte Wax & Beard Oil',
    category: 'gear',
    price: 190,
    cost: 110,
    stock: 45,
    unit: 'منتجات عناية رجالي 💈',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
];

export const INITIAL_BEAUTY_SALON_WOMEN_PRODUCTS: Product[] = [
  // =========================================================================
  // خدمات ومنتجات الكوافير والبيوتي سنتر الحريمي (Women's Salon - SLN-WOM)
  // =========================================================================
  {
    id: 'sln-w1',
    sku: 'SLN-WOM-BLOWDRY-WAVY',
    barcode: '622920900301',
    nameAr: 'غسيل وسشوار وبيبي ليس / ويفي شعر حريمي + سيروم أرجان',
    nameEg: 'غسيل وسشوار وبيبي ليس / ويفي شعر حريمي + سيروم أرجان',
    nameEn: 'Women Hair Wash, Blow-Dry & Wavy Iron Styling',
    category: 'specialty_beans',
    price: 250,
    cost: 45,
    stock: 999,
    unit: 'كوافير حريمي 💇‍♀️',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'sln-w2',
    sku: 'SLN-WOM-CUT-TRIM',
    barcode: '622920900302',
    nameAr: 'قص أطراف وتدريج شعر حريمي + حمام كريم مغذي وتصفيف',
    nameEg: 'قص أطراف وتدريج شعر حريمي + حمام كريم مغذي وتصفيف',
    nameEn: 'Women Haircut, Deep Conditioning & Styling',
    category: 'specialty_beans',
    price: 300,
    cost: 55,
    stock: 999,
    unit: 'كوافير حريمي 💇‍♀️',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'sln-w3',
    sku: 'SLN-WOM-HYDRAFACIAL',
    barcode: '622920900303',
    nameAr: 'جلسة تنظيف عميق للبشرة هيدرافيشال 7 مراحل + ماسك الكولاجين',
    nameEg: 'جلسة تنظيف عميق للبشرة هيدرافيشال 7 مراحل + ماسك الكولاجين',
    nameEn: 'Women 7-Step Deep HydraFacial & Collagen Mask',
    category: 'espresso_drinks',
    price: 650,
    cost: 160,
    stock: 999,
    unit: 'بيوتي سنتر حريمي 💇‍♀️',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'sln-w4',
    sku: 'SLN-WOM-NAILS-GEL',
    barcode: '622920900304',
    nameAr: 'جلسة باديكير ومانيكير سبا علاجي + هارد جل وأكريليك أظافر',
    nameEg: 'جلسة باديكير ومانيكير سبا علاجي + هارد جل وأكريليك أظافر',
    nameEn: 'Spa Pedicure, Manicure & Hard Gel Nails',
    category: 'espresso_drinks',
    price: 420,
    cost: 95,
    stock: 999,
    unit: 'بيوتي سنتر حريمي 💇‍♀️',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'sln-w5',
    sku: 'SLN-WOM-PROTEIN-FILLER',
    barcode: '622920900305',
    nameAr: 'جلسة فرد وعلاج الشعر بالبروتين البرازيلي والفيلر الأصلي',
    nameEg: 'جلسة فرد وعلاج الشعر بالبروتين البرازيلي والفيلر الأصلي',
    nameEn: 'Women Brazilian Protein & Hair Filler Treatment',
    category: 'cold_signature',
    price: 1850,
    cost: 650,
    stock: 999,
    unit: 'بروتين وصبغة حريمي 💇‍♀️',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'sln-w6',
    sku: 'SLN-WOM-COLOR-BALAYAGE',
    barcode: '622920900306',
    nameAr: 'صبغة شعر لوريال بدون أمونيا + هايلايت وبلياج احترافي',
    nameEg: 'صبغة شعر لوريال بدون أمونيا + هايلايت وبلياج احترافي',
    nameEn: 'Ammonia-Free Hair Dye & Balayage Highlights',
    category: 'cold_signature',
    price: 1250,
    cost: 420,
    stock: 999,
    unit: 'بروتين وصبغة حريمي 💇‍♀️',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'sln-w7',
    sku: 'SLN-WOM-BRIDAL-PACKAGE',
    barcode: '622920900307',
    nameAr: 'باكدج العروسة الملكي الشامل (ميك آب + تسريحة + بشرة + حمام مغربي + أظافر)',
    nameEg: 'باكدج العروسة الملكي الشامل (ميك آب + تسريحة + بشرة + حمام مغربي + أظافر)',
    nameEn: 'Royal VIP Bride Full Package (Makeup, Hair, Spa & Nails)',
    category: 'pastries',
    price: 4200,
    cost: 1100,
    stock: 999,
    unit: 'باقة عروسة وميكب 💇‍♀️',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'sln-w8',
    sku: 'SLN-WOM-SOIREE-MAKEUP',
    barcode: '622920900308',
    nameAr: 'ميك آب سواريه / خطوبة احترافي وترتر شامل الرموش وتثبيت 24 ساعة',
    nameEg: 'ميك آب سواريه / خطوبة احترافي وترتر شامل الرموش وتثبيت 24 ساعة',
    nameEn: 'Professional Soiree & Engagement Makeup + Lashes',
    category: 'pastries',
    price: 850,
    cost: 220,
    stock: 999,
    unit: 'باقة عروسة وميكب 💇‍♀️',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'sln-w9',
    sku: 'SLN-WOM-ARGAN-SET',
    barcode: '622920900309',
    nameAr: 'مجموعة شامبو وسيروم أرجان مغربي زيرو سلفات للعناية بعد البروتين',
    nameEg: 'مجموعة شامبو وسيروم أرجان مغربي زيرو سلفات للعناية بعد البروتين',
    nameEn: 'Sulfate-Free Moroccan Argan Shampoo & Serum Set',
    category: 'gear',
    price: 580,
    cost: 340,
    stock: 35,
    unit: 'منتجات عناية حريمي 💇‍♀️',
    imageUrl:
      fashionShowcaseImg,
    lowStockThreshold: 5,
  },
];

export const INITIAL_BEAUTY_SALON_PRODUCTS: Product[] = [
  ...INITIAL_BEAUTY_SALON_MEN_PRODUCTS,
  ...INITIAL_BEAUTY_SALON_WOMEN_PRODUCTS,
];

export const INITIAL_PATISSERIE_PRODUCTS: Product[] = [
  // 1. Oriental Sweets by Weight / Tray (specialty_beans)
  {
    id: 'swt-1',
    sku: 'SWT-BASBOUSA-NUTS',
    barcode: '622930100101',
    nameAr: 'بسبوسة سمن بلدي ملكي بالبندق واللوز (كيلو بالوزن - خصم الفارغ)',
    nameEg: 'بسبوسة سمن بلدي ملكي بالبندق واللوز (كيلو بالوزن - خصم الفارغ)',
    nameEn: 'Royal Baladi Ghee Basbousa with Hazelnuts 1Kg',
    category: 'specialty_beans',
    price: 260,
    cost: 155,
    stock: 42,
    unit: 'كيلو صافي (بدون وزن العلبة)',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 6,
  },
  {
    id: 'swt-2',
    sku: 'SWT-KUNAFA-PISTACHIO',
    barcode: '622930100102',
    nameAr: 'كنافة أساور وبورمة نابلسية بالفستق الحلبي الأصلي (كيلو بالوزن)',
    nameEg: 'كنافة أساور وبورمة نابلسية بالفستق الحلبي الأصلي (كيلو بالوزن)',
    nameEn: 'Pistachio Mabrouma & Kunafa Nests 1Kg',
    category: 'specialty_beans',
    price: 640,
    cost: 410,
    stock: 28,
    unit: 'كيلو صافي (يباع بالوزن)',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 4,
  },
  {
    id: 'swt-3',
    sku: 'SWT-BAKLAWA-TURK',
    barcode: '622930100103',
    nameAr: 'بقلاوة تركي مورقة وأصابع عش البلبل بالفستق والكاجو (كيلو)',
    nameEg: 'بقلاوة تركي مورقة وأصابع عش البلبل بالفستق والكاجو (كيلو)',
    nameEn: 'Turkish Pistachio & Cashew Baklava 1Kg',
    category: 'specialty_beans',
    price: 680,
    cost: 440,
    stock: 25,
    unit: 'كيلو صافي (يباع بالوزن)',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 4,
  },
  // 2. Western Cakes, Gateaux & Upcycled Cups (espresso_drinks)
  {
    id: 'swt-4',
    sku: 'SWT-TORTA-4SEASON',
    barcode: '622930100104',
    nameAr: 'تورتة فورسيزون ملكي (فادج نوتيلا + لوتس + بستاشيو + مانجو - مقاس 24)',
    nameEg: 'تورتة فورسيزون ملكي (فادج نوتيلا + لوتس + بستاشيو + مانجو - مقاس 24)',
    nameEn: 'Royal 4-Seasons Cake Size 24 (8-10 Persons)',
    category: 'espresso_drinks',
    price: 520,
    cost: 270,
    stock: 18,
    unit: 'تورتة مقاس 24 (شامل الكتابة)',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 3,
  },
  {
    id: 'swt-5',
    sku: 'SWT-GATEAU-DOZEN',
    barcode: '622930100105',
    nameAr: 'دستة جاتوه فرنساوي مشكل فاخر (12 قطعة: إكلير، ملفيه، موس، فادج)',
    nameEg: 'دستة جاتوه فرنساوي مشكل فاخر (12 قطعة: إكلير، ملفيه، موس، فادج)',
    nameEn: 'Luxury French Gateaux Assorted Dozen (12 Pcs)',
    category: 'espresso_drinks',
    price: 460,
    cost: 235,
    stock: 30,
    unit: 'دستة 12 قطعة (أو نصف دستة)',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'swt-6',
    sku: 'SWT-TRIFLE-OMALI',
    barcode: '622930100106',
    nameAr: 'كاس ترايفل سعادة مانجو ونوتيلا / طاجن أم علي بالقشطة والمكسرات',
    nameEg: 'كاس ترايفل سعادة مانجو ونوتيلا / طاجن أم علي بالقشطة والمكسرات',
    nameEn: 'Mango Nutella Trifle Cup / Hot Om Ali Casserole',
    category: 'espresso_drinks',
    price: 95,
    cost: 34,
    stock: 55,
    unit: 'كاس / طاجن فردي طازج',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 8,
  },
  // 3. Assorted Boxes, Belgian Chocolate, Sebou' & Seasonal Kahk/Mawlid (cold_signature)
  {
    id: 'swt-7',
    sku: 'SWT-BOX-ROYAL-15KG',
    barcode: '622930100107',
    nameAr: 'علبة حلويات شرقية مشكل لوكس هدايا (سمن بلدي ومكسرات - 1.5 كجم صافي)',
    nameEg: 'علبة حلويات شرقية مشكل لوكس هدايا (سمن بلدي ومكسرات - 1.5 كجم صافي)',
    nameEn: 'Luxury Oriental Sweets Gift Box 1.5Kg Net',
    category: 'cold_signature',
    price: 580,
    cost: 360,
    stock: 35,
    unit: 'علبة هدايا 1.5 كجم صافي',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 5,
  },
  {
    id: 'swt-8',
    sku: 'SWT-CHOC-BELGIAN-KG',
    barcode: '622930100108',
    nameAr: 'شوكولاتة بلجيكي وسويسري فاخرة محشوة بندق وبرالين (كيلو بالجرام)',
    nameEg: 'شوكولاتة بلجيكي وسويسري فاخرة محشوة بندق وبرالين (كيلو بالجرام)',
    nameEn: 'Belgian Praline & Hazelnut Artisanal Chocolate 1Kg',
    category: 'cold_signature',
    price: 880,
    cost: 560,
    stock: 22,
    unit: 'كيلو (يباع بالجرام والعلبة)',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 3,
  },
  {
    id: 'swt-9',
    sku: 'SWT-KAHK-EID-2KG',
    barcode: '622930100109',
    nameAr: 'علبة كحك وبسكويت وبيتي فور وغريبة بالسمن البلدي (مشكل 2 كجم)',
    nameEg: 'علبة كحك وبسكويت وبيتي فور وغريبة بالسمن البلدي (مشكل 2 كجم)',
    nameEn: 'Royal Baladi Ghee Kahk, Petit-Four & Biscuits Box 2Kg',
    category: 'cold_signature',
    price: 620,
    cost: 390,
    stock: 40,
    unit: 'علبة مشكل 2 كجم (8 باكت داخلي)',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 6,
  },
  // 4. Fresh Bakery, Croissant & Salizon (pastries)
  {
    id: 'swt-10',
    sku: 'SWT-CROISSANT-BUTTER',
    barcode: '622930100110',
    nameAr: 'كرواسون فرنسي بالزبدة الطبيعية والجبنة الرومي / شوكولاتة ودانيش',
    nameEg: 'كرواسون فرنسي بالزبدة الطبيعية والجبنة الرومي / شوكولاتة ودانيش',
    nameEn: 'Fresh Butter Croissant & Danish Pastry',
    category: 'pastries',
    price: 55,
    cost: 24,
    stock: 75,
    unit: 'قطعة مخبوزة طازجة اليوم',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 12,
  },
  {
    id: 'swt-11',
    sku: 'SWT-SALIZON-PARTY-KG',
    barcode: '622930100111',
    nameAr: 'سرفيس ساليزون وميني بيتزا وميني كرواسون وباتون ساليه مشكل (كيلو)',
    nameEg: 'سرفيس ساليزون وميني بيتزا وميني كرواسون وباتون ساليه مشكل (كيلو)',
    nameEn: 'Assorted Party Salizon, Mini Pizza & Savory Pastries 1Kg',
    category: 'pastries',
    price: 320,
    cost: 175,
    stock: 30,
    unit: 'كيلو مشكل للحفلات',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 5,
  },
  // 5. Gelato, Ice Cream & Party Supplies (gear)
  {
    id: 'swt-12',
    sku: 'SWT-GELATO-SCOOP',
    barcode: '622930100112',
    nameAr: 'بولة آيس كريم جلاتو إيطالي طبيعي (مانجو / فانيليا / شوكولاتة / فستق)',
    nameEg: 'بولة آيس كريم جلاتو إيطالي طبيعي (مانجو / فانيليا / شوكولاتة / فستق)',
    nameEn: 'Artisanal Italian Gelato Ice Cream Scoop',
    category: 'gear',
    price: 65,
    cost: 24,
    stock: 150,
    unit: 'بولة 85 جم (أو علبة فوم حراري)',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 20,
  },
  {
    id: 'swt-13',
    sku: 'SWT-PARTY-CANDLES',
    barcode: '622930100113',
    nameAr: 'باكدج احتفال التورتة (شمعة رقم ذهبي + 2 شمعة شرار + كارت إهداء + سكين)',
    nameEg: 'باكدج احتفال التورتة (شمعة رقم ذهبي + 2 شمعة شرار + كارت إهداء + سكين)',
    nameEn: 'Birthday Cake Celebration Kit (Number Candle, Sparklers, Knife & Card)',
    category: 'gear',
    price: 45,
    cost: 16,
    stock: 200,
    unit: 'باكدج حفلة كامل',
    imageUrl:
      cafeShowcaseImg,
    lowStockThreshold: 25,
  },
];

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
  if (mode === 'supermarket') return INITIAL_SUPERMARKET_PRODUCTS;
  if (mode === 'cafe_only') return INITIAL_CAFE_PRODUCTS;
  if (mode === 'patisserie_sweets') return INITIAL_PATISSERIE_PRODUCTS;
  if (mode === 'coffee_mill_only') return INITIAL_COFFEE_MILL_PRODUCTS;
  if (mode === 'retail_fashion') return INITIAL_FASHION_PRODUCTS;
  if (mode === 'gym_fitness') return INITIAL_GYM_PRODUCTS;
  if (mode === 'general_commercial') return INITIAL_GENERAL_COMMERCIAL_PRODUCTS;
  if (mode === 'electrical_hardware') return INITIAL_ELECTRICAL_PRODUCTS;
  if (mode === 'bookstore_stationary') return INITIAL_BOOKSTORE_PRODUCTS;
  if (mode === 'perfumery') return INITIAL_PERFUMERY_PRODUCTS;
  if (mode === 'produce_market') return INITIAL_PRODUCE_MARKET_PRODUCTS;
  if (mode === 'beauty_salon') {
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
  const p0 = prods[0] || INITIAL_RESTAURANT_PRODUCTS[0];
  const p1 = prods[1] || prods[0] || INITIAL_RESTAURANT_PRODUCTS[1];
  const p2 = prods[2] || prods[0] || INITIAL_RESTAURANT_PRODUCTS[2];
  const p3 = prods[3] || prods[1] || INITIAL_RESTAURANT_PRODUCTS[3];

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
