/**
 * PRODUCT CATEGORY REGISTRY — the single source of truth.
 *
 * ## Why this file exists
 *
 * The product model used to carry a CLOSED union of five coffee categories:
 *
 *   category: 'specialty_beans' | 'espresso_drinks' | 'cold_signature' | 'pastries' | 'gear';
 *
 * Those five ids were then reused as five generic SLOTS for every sector, and
 * the Arabic meaning of a slot changed depending on the sector:
 * `specialty_beans` meant "coffee beans" in a cafe, "وجبات ومشويات" in a
 * restaurant, "👔 الملابس الرجالي" in a fashion store and "🛒 البقالة" in a
 * supermarket.
 *
 * The consequence was that the category list was duplicated in FOUR places
 * (formatters.ts, ProductFormModal.tsx, ReportsView.tsx and the seed data),
 * each with its own slightly different labels, and the product data itself
 * lied: a supermarket's rice was stored as `specialty_beans`.
 *
 * ## What this file does
 *
 * It defines, per sector, the real categories with real ids, a real Arabic
 * name, and the measurement units that make sense for them. Everything else in
 * the app reads from here:
 *
 *   - the product form category chips
 *   - the invoice / receipt category labels
 *   - the reports category matrix
 *   - the inventory filter tabs
 *   - the seed data migration
 *
 * Adding a sector or a category is now a DATA change in one file.
 *
 * ## Compatibility
 *
 * The five original coffee ids remain valid and are still used by the cafe and
 * coffee-mill sectors, because the POS cart renders coffee specific
 * customisation panels (sugar/ice, grind, pastry options) based on them.
 */

import type { BusinessActivityMode } from '../types';

export interface ProductCategoryDef {
  /** Stable id stored on the product. */
  id: string;
  /** Full Arabic name. */
  labelAr: string;
  /** Short name for chips and narrow columns. */
  shortName: string;
  /** Second line under the chip. */
  sub: string;
  /** Emoji badge. */
  emoji: string;
  /** Measurement units that make sense for this category. */
  units: string[];
}

/** Units used when a category does not define its own. */
export const DEFAULT_UNITS = ['قطعة', 'كيلو', 'جرام', 'لتر', 'مل', 'علبة', 'كرتون', 'متر', 'ساعة', 'خدمة'];

/**
 * The five original ids. They are still legitimate categories for a coffee
 * business, so they stay first-class in the registry.
 */
export const COFFEE_SLOT_IDS = ['specialty_beans', 'espresso_drinks', 'cold_signature', 'pastries', 'gear'] as const;

type Grid = ProductCategoryDef[];

const R = (id: string, emoji: string, labelAr: string, shortName: string, sub: string, units: string[]): ProductCategoryDef => ({
  id,
  emoji,
  labelAr,
  shortName,
  sub,
  units,
});

/**
 * The category grid of every sector.
 *
 * Keyed by BusinessActivityMode plus the two legacy aliases ('both' and
 * 'general_commercial'). The order is the order the chips appear in.
 */
export const SECTOR_CATEGORY_GRIDS: Record<string, Grid> = {
  // ---------------------------------------------------------------- restaurant
  restaurant_cafe: [
    R('main_dishes', '🍖', 'المشويات والأطباق الرئيسية', 'المشويات', 'مشويات وأطباق رئيسية', ['وجبة', 'طبق', 'نصف']),
    R('sandwiches_pizza', '🍔', 'الساندوتشات والبيتزا والبرجر', 'ساندوتشات وبرجر', 'برجر وشاورما وبيتزا', ['ساندوتش', 'قطعة', 'بيتزا']),
    R('beverages', '🥤', 'المشروبات الساخنة والباردة', 'المشروبات', 'ساخن وبارد وكانز', ['كوب', 'زجاجة', 'علبة']),
    R('desserts', '🍰', 'الحلويات الشرقية والغربية', 'الحلويات', 'شرقي وغربي ومخبوزات', ['قطعة', 'طبق']),
    R('sides_extras', '🍟', 'المقبلات والسلطات والإضافات', 'المقبلات', 'بطاطس وسلطات وصوصات', ['طبق', 'جرام']),
  ],

  // ------------------------------------------------------------------- cafe
  // Keeps the original coffee ids on purpose: the POS renders the drink
  // customisation panels based on espresso_drinks / cold_signature.
  cafe_only: [
    R('specialty_beans', '☕', 'البن المحمص والخلطات', 'بن وخلطات', 'بن تركي محوج وإسبريسو بالوزن', ['كيلو', 'جرام', 'نصف كيلو']),
    R('espresso_drinks', '☕', 'المشروبات الساخنة والإسبريسو', 'إسبريسو', 'كابتشينو ولاتيه وهوت شوكليت', ['كوب', 'أونصة', 'حجم']),
    R('cold_signature', '🧊', 'المشروبات الباردة والفرابيه', 'قهوة باردة', 'سبانش لاتيه وفرابيه وآيس', ['كوب', 'حجم']),
    R('pastries', '🍰', 'الحلويات والتشيز كيك والوافل', 'حلويات وكيك', 'وافل وتشيز كيك وبراوني', ['قطعة']),
    R('gear', '🥐', 'الإضافات والبولة والمخبوزات', 'إضافات', 'إكسترا بولة آيس كريم وكرواسون', ['قطعة', 'بولة']),
  ],

  // -------------------------------------------------------------- patisserie
  patisserie_sweets: [
    R('eastern_sweets', '🧁', 'الحلويات الشرقية', 'حلويات شرقية', 'بسبوسة وكنافة وبقلاوة', ['كيلو', 'قطعة']),
    R('custom_cakes', '🎂', 'التورتات والطلبات المخصّصة', 'تورتات', 'تورتة فورسيزون ودستة جاتوه', ['قطعة', 'كجم']),
    R('gift_boxes', '🎁', 'علب الهدايا والفاكس', 'علب هدايا', 'علبة حلويات شرقية مشكل لوكس', ['علبة', 'كجم']),
    R('savory_bakery', '🥐', 'المخبوزات والمأكولات السريعة', 'مخبوزات سريعة', 'كرواسون وميني بيتزا وساليزون', ['كيلو', 'قطعة']),
    R('catering', '🍽️', 'الباكدج الاحتفالي والتورته', 'باكدج احتفالي', 'باكدج العروسة وشمعة الرقم', ['باكدج']),
  ],


  // ------------------------------------------------------------ coffee mill
  // The mill currently bakes and packs, so its catalogue is a bakery one.
  coffee_mill_only: [
    R('fresh_bakery', '🥖', 'مخبوزات طازجة وعيش وفينو', 'مخبوزات', 'فينو وتوست وعيش السن وباجيت', ['قطعة', 'رغيف', 'كجم']),
    R('french_pastry', '🥐', 'كرواسون وباتيه ودانش فرنسي', 'كرواسون', 'كرواسون زبدة وباتيه بالجبنة', ['قطعة', 'كجم']),
    R('oriental_pizza', '🍕', 'فطائر شرقي وبيتزا وساليزون', 'فطائر', 'فطير مشلتت وميني بيتزا', ['قطعة', 'كجم']),
    R('savory_sweets', '🍮', 'بقسماط وكعب غزال ونواشف', 'حلويات شرقية', 'بقسماط بالسمسم وكعب غزال', ['كجم', 'قطعة']),
    R('breakfast_boxes', '🍱', 'بوكسات مخبوزات وإضافات إفطار', 'بوكسات', 'بوكس فطار العيلة ومربى وجبن', ['بوكس']),
  ],

  // ------------------------------------------------------------- supermarket
  supermarket: [
    R('dry_grocery', '🛒', 'البقالة والسلع الغذائية', 'البقالة', 'أرز وزيت ومكرونة', ['كيلو', 'علبة', 'كرتون']),
    R('dairy_frozen', '🧀', 'الألبان والجبن والمبردات', 'الألبان والجبن', 'حليب وجبن ومجمدات', ['لتر', 'كيلو', 'علبة']),
    R('beverages', '🧃', 'المشروبات والعصائر والمياه', 'المشروبات', 'مياه غازية وعصائر', ['باكت', 'زجاجة', 'كرتون']),
    R('snacks_sweets', '🍫', 'السناكس والحلويات والمخبوزات', 'سناكس وحلويات', 'شيبسي وبسكويت وشوكولاتة', ['علبة', 'كجم']),
    R('household', '🧼', 'المنظفات والعناية المنزلية', 'منظفات', 'مساحيق وورقيات وعناية', ['كجم', 'علبة']),
  ],

  // ----------------------------------------------------------- retail fashion
  retail_fashion: [
    R('menswear', '👔', 'الملابس الرجالي والكاجوال', 'ملابس رجالي', 'تيشيرت وقميص وجاكيت', ['قطعة']),
    R('womenswear', '👗', 'الأزياء الحريمي والعبايات', 'أزياء حريمي', 'دريس وبلوزة وعباية', ['قطعة']),
    R('shoes_bags', '👟', 'الأحذية والشنط الجلدية', 'أحذية وشنط', 'كوتشي وجزم وحقائب', ['قطعة']),
    R('kidswear', '👕', 'ملابس الأطفال والشباب', 'ملابس أطفال', 'أطقم قطعتين', ['قطعة']),
    R('accessories', '⌚', 'الإكسسوارات والساعات والعطور', 'إكسسوارات', 'أحزمة وساعات وشرابات', ['قطعة']),
  ],

  // -------------------------------------------------------------------- gym
  gym_fitness: [
    R('memberships', '🏋️', 'باقات واشتراكات العضوية', 'اشتراكات', 'شهري وربع سنوي وVIP سنوي', ['شهر', 'سنة']),
    R('personal_training', '🏃', 'التدريب الشخصي (PT) والتأهيل', 'تدريب شخصي', 'باقة PT وبرنامج غذائي', ['حصة', 'باقة']),
    R('supplements', '🥤', 'المكملات الغذائية والبروتين بار', 'مكملات', 'واي بروتين وكرياتين', ['عبوة', 'جرام']),
    R('classes_sauna', '🧖', 'الحصص اليومية وInBody والساونا', 'حصص وساونا', 'قياس InBody وجاكوزي', ['جلسة', 'يوم']),
    R('sports_accessories', '🏋️‍♂️', 'الإكسسوارات والمستلزمات الرياضية', 'مستلزمات رياضية', 'أحزمة وقفازات', ['قطعة']),
  ],

  // ---------------------------------------------------- electrical hardware
  electrical_hardware: [
    R('electrical_wires', '🔌', 'الأسلاك والكابلات', 'أسلاك', 'سلك نحاس 2 مم و4 مم', ['لفة', 'متر']),
    R('lighting', '💡', 'الإضاءة وسبوتات LED', 'إضاءة', 'سبوتات ولمبات LED بضمان', ['قطعة', 'كرتون']),
    R('breakers_switches', '🔲', 'القواطع والمفاتيح والبريزات', 'قواطع ومفاتيح', 'قاطع أوتوماتيك وبريزة', ['قطعة']),
    R('power_tools', '🔨', 'العدد الكهربائية', 'عدد كهربائية', 'شنيور ومضخة ولولب', ['قطعة', 'علبة']),
    R('hand_tools', '🧰', 'المفاتيح والمطارق المتعددة', 'عدد يدوية', 'مفكات وزرادية معزولة', ['قطعة', 'طقم']),
  ],

  // ------------------------------------------------------- bookstore stationery
  bookstore_stationary: [
    R('stationery_printing', '🖨️', 'أوراق التصوير والطباعة والتغليف', 'طباعة وتغليف', 'ورق A4 وطباعة ليزر وتغليف', ['رزمة', 'كرتون']),
    R('notebooks', '📓', 'الكشكولات والكراسات المدرسية', 'كشكول وكراسات', 'كشكول جامعي وكراسات فاخرة', ['دفتر', 'كراسة']),
    R('books', '📚', 'الكتب والمراجع الدراسية', 'كتب ومراجع', 'كتاب الامتحان وقاموس أوكسفورد', ['قطعة']),
    R('office_tools', '🖊️', 'الأقلام والآلات الحاسبة', 'أقلام وحاسبات', 'أقلام جاف وكاسيو FX', ['دستة', 'قطعة']),
    R('art_supplies', '🎨', 'مستلزمات الرسم والفن', 'مستلزمات رسم', 'ألوان فابركاستل واسكتش', ['طقم', 'قطعة']),
  ],

  // --------------------------------------------------------------- perfumery
  perfumery: [
    R('designer_fragrances', '👑', 'عطور عالمية مركبة', 'عطور عالمية', 'ديور سوفاج وبكرات روج 540', ['بottle', 'مل']),
    R('oud_concentrates', '🌙', 'تولات العود والمسك', 'تولات وعود', 'دهن عود كمبودي ومسك الطهارة', ['مل', 'جرام']),
    R('raw_oils', '🌿', 'الزيوت العطرية الخام', 'زيوت خام', 'زيت فرنسي خام سويسري', ['جرام', 'تولة']),
    R('incense', '🪔', 'البخور والعنبر', 'بخور', 'بخور عود ملكي إماراتي', ['علبة', 'جرام']),
    R('gift_bottles', '🎀', 'الزجاجات الكريستال وعلب الهدايا', 'زجاجات وعلب', 'زجاجة كريستال كبس ذهبي', ['بottle', 'علبة']),
  ],

  // ------------------------------------------------------------ produce market
  produce_market: [
    R('vegetables', '🥬', 'الخضروات اليومية الطازجة بالوزن', 'خضروات', 'طماطم وبطاطس وخيار بالوزن', ['كيلو', 'جرام']),
    R('fruits', '🍎', 'فواكه الموسم والفواكه المستوردة', 'فواكه', 'مانجو وتفاح وموز', ['كيلو', 'جرام']),
    R('prepared_veg', '🥗', 'الورقيات وخضرة المحشي والسلطة', 'ورقيات ومحشي', 'محشي مشكل وسلطة مغسولة', ['طبق', 'باكت']),
    R('ready_to_cook', '🥘', 'الخضار المجهز والمقور الجاهز', 'جاهز للطبخ', 'مقور خضار جاهز', ['طبق']),
    R('family_boxes', '📦', 'شنط وبوكسات التوفير والتمور', 'توفير عائلي', 'بوكس توفير وتمور مجدول', ['باكت', 'علبة']),
  ],

  // ------------------------------------------------------------- beauty salon
  beauty_salon_men: [
    R('men_hair_cuts', '✂️', 'قص وتدريج وتصفيف شعر', 'قص وتصفيف', 'قص وتدريج وذقن واستشوار', ['جلسة', 'خدمة']),
    R('men_skin_care', '🧴', 'تنظيف بشرة وصحة الرجل', 'عناية بالبشرة', 'تنظيف بشرة بالبخار وماسك فحم', ['جلسة']),
    R('hair_treatment', '🧬', 'فرد وعلاج الشعر', 'علاج وفرد', 'بروتين وليزر', ['جلسة']),
    R('bridal_packages', '👰', 'باقات العروس والمكياج', 'باقات', 'باكدج العروسة وميك أب سهرة', ['باكدج']),
    R('retail_products', '🧴', 'منتجات العناية والبيع', 'منتجات', 'واكس وشامبو وسيروم للبيع', ['عبوة']),
  ],
  beauty_salon_women: [
    R('women_hair_care', '💇', 'غسيل وسشوار وتصفيف شعر', 'عناية بالشعر', 'غسيل وبيبي ليس وسيروم', ['جلسة']),
    R('women_skin_care', '✨', 'تنظيف بشرة وعلاجات سبا', 'سبا وبشرة', 'هيدرافيشال 7 مراحل وباديكير', ['جلسة']),
    R('hair_coloring', '🎨', 'صبغة وهايلايت', 'صبغة', 'صبغة لوريال وهايلايت', ['جلسة']),
    R('bridal_packages', '👰', 'باقات العروس والمكياج', 'باقات', 'باكدج العروسة وميك أب سهرة', ['باكدج']),
    R('retail_products', '🧴', 'منتجات العناية والبيع', 'منتجات', 'شامبو وسيروم أرجان للبيع', ['عبوة']),
  ],
  beauty_salon: [
    R('men_hair_cuts', '✂️', 'قص وتدريج وتصفيف شعر', 'قص وتصفيف', 'قص وتدريج وذقن واستشوار', ['جلسة', 'خدمة']),
    R('women_hair_care', '💇', 'غسيل وسشوار وتصفيف شعر', 'عناية بالشعر', 'غسيل وبيبي ليس وسيروم', ['جلسة']),
    R('men_skin_care', '🧴', 'تنظيف بشرة وصحة الرجل', 'عناية بالبشرة', 'تنظيف بشرة بالبخار وماسك فحم', ['جلسة']),
    R('women_skin_care', '✨', 'تنظيف بشرة وعلاجات سبا', 'سبا وبشرة', 'هيدرافيشال 7 مراحل وباديكير', ['جلسة']),
    R('hair_treatment', '🧬', 'فرد وعلاج الشعر', 'علاج وفرد', 'بروتين وليزر', ['جلسة']),
    R('hair_coloring', '🎨', 'صبغة وهايلايت', 'صبغة', 'صبغة لوريال وهايلايت', ['جلسة']),
    R('bridal_packages', '👰', 'باقات العروس والمكياج', 'باقات', 'باكدج العروسة وميك أب سهرة', ['باكدج']),
    R('retail_products', '🧴', 'منتجات العناية والبيع', 'منتجات', 'واكس وشامبو وسيروم للبيع', ['عبوة']),
  ],

  // --------------------------------------------------------- general commercial
  general_commercial: [
    R('general', '📦', 'أصناف عامة', 'عام', 'كل ما لا ينتمي لتصنيف آخر', DEFAULT_UNITS),
    R('services', '🛠️', 'خدمات', 'خدمات', 'خدمات مصورة أو بالقطعة', ['خدمة', 'ساعة']),
    R('consumables', '🧴', 'مستهلكات', 'مستهلكات', 'مواد تُستهلك أثناء العمل', DEFAULT_UNITS),
    R('packaging', '📥', 'عبوات وتغليف', 'عبوات', 'كراتين وأكياس وعلب', ['كرتون', 'قطعة', 'لفة']),
    R('other', '🗂️', 'أخرى', 'أخرى', 'تصنيف موحد لبقية الأصناف', DEFAULT_UNITS),
  ],
};

/** The default grid used when the sector is unknown or is the 'both' alias. */
export const DEFAULT_GRID: Grid = SECTOR_CATEGORY_GRIDS.restaurant_cafe;

/** Sector aliases that must resolve to a grid. */
const SECTOR_ALIAS: Record<string, string> = {
  both: 'general_commercial',
  general_commercial: 'general_commercial',
};

export function resolveSectorKey(sectorId: string | undefined | null): string {
  if (!sectorId) return 'general_commercial';
  const alias = SECTOR_ALIAS[sectorId];
  if (alias) return alias;
  return SECTOR_CATEGORY_GRIDS[sectorId] ? sectorId : 'general_commercial';
}

/** The category grid of a sector. */
export function categoriesForSector(sectorId: string | undefined | null): Grid {
  return SECTOR_CATEGORY_GRIDS[resolveSectorKey(sectorId)] || DEFAULT_GRID;
}

/** A single category by id, searched across every grid. */
export function findCategory(id: string): ProductCategoryDef | null {
  for (const grid of Object.values(SECTOR_CATEGORY_GRIDS)) {
    const hit = grid.find((c) => c.id === id);
    if (hit) return hit;
  }
  return null;
}

/** Arabic label for a category id, with a safe fallback. */
export function categoryLabelAr(id: string): string {
  return findCategory(id)?.labelAr || id;
}

/** Short Arabic label for a category id, with a safe fallback. */
export function categoryShortName(id: string): string {
  return findCategory(id)?.shortName || id;
}

/**
 * Measurement units for a category.
 * Falls back to the default unit list so a category the registry does not know
 * still behaves sensibly.
 */
export function unitsForCategory(id: string): string[] {
  const def = findCategory(id);
  if (def && def.units.length) return def.units;
  return DEFAULT_UNITS;
}

/**
 * The category a quick item falls back to when the owner types a name without
 * picking a category.
 *
 * This matters: the POS renders drink, bean and pastry customisation panels
 * based on the category of the cart item. A hardware store quick item tagged
 * `specialty_beans` used to get the bean grinding panel.
 */
export function defaultCategoryForSector(sectorId: string | undefined | null): string {
  const grid = categoriesForSector(sectorId);
  return grid[0]?.id || 'general';
}

/**
 * Every category id that actually exists in a product list.
 * The inventory screen builds its filter tabs from this instead of hardcoding
 * the coffee categories.
 */
export function usedCategoryIds(products: Array<{ category: string }>): string[] {
  const seen = new Set<string>();
  for (const p of products) {
    if (p && typeof p.category === 'string' && p.category.trim()) seen.add(p.category);
  }
  return [...seen].sort((a, b) => categoryLabelAr(a).localeCompare(categoryLabelAr(b), 'ar'));
}

/** Convenience wrapper for the BusinessActivityMode union. */
export function categoriesForBusinessMode(mode?: BusinessActivityMode): Grid {
  return categoriesForSector(mode as string | undefined);
}

/**
 * Legacy category id -> real category id, per sector.
 *
 * Products and orders already saved by an existing installation still carry
 * the old five coffee ids. This map is applied when the catalogue is loaded,
 * so an installation that upgrades keeps its data and its reports.
 */
const LEGACY_CATEGORY_MAP: Record<string, Record<string, string>> = {
  restaurant_cafe: { specialty_beans: 'main_dishes', espresso_drinks: 'sandwiches_pizza', cold_signature: 'beverages', pastries: 'desserts', gear: 'sides_extras' },
  supermarket: { specialty_beans: 'dry_grocery', espresso_drinks: 'dairy_frozen', cold_signature: 'beverages', pastries: 'snacks_sweets', gear: 'household' },
  retail_fashion: { specialty_beans: 'menswear', espresso_drinks: 'womenswear', cold_signature: 'shoes_bags', pastries: 'kidswear', gear: 'accessories' },
  gym_fitness: { specialty_beans: 'memberships', espresso_drinks: 'personal_training', cold_signature: 'supplements', pastries: 'classes_sauna', gear: 'sports_accessories' },
  electrical_hardware: { specialty_beans: 'electrical_wires', espresso_drinks: 'lighting', cold_signature: 'breakers_switches', pastries: 'power_tools', gear: 'hand_tools' },
  bookstore_stationary: { specialty_beans: 'stationery_printing', espresso_drinks: 'notebooks', cold_signature: 'books', pastries: 'office_tools', gear: 'art_supplies' },
  coffee_mill_only: { specialty_beans: 'fresh_bakery', espresso_drinks: 'french_pastry', cold_signature: 'oriental_pizza', pastries: 'savory_sweets', gear: 'breakfast_boxes' },
  perfumery: { specialty_beans: 'designer_fragrances', espresso_drinks: 'oud_concentrates', cold_signature: 'raw_oils', pastries: 'incense', gear: 'gift_bottles' },
  produce_market: { specialty_beans: 'vegetables', espresso_drinks: 'fruits', cold_signature: 'prepared_veg', pastries: 'ready_to_cook', gear: 'family_boxes' },
  beauty_salon_men: { specialty_beans: 'men_hair_cuts', espresso_drinks: 'men_skin_care', cold_signature: 'hair_treatment', pastries: 'bridal_packages', gear: 'retail_products' },
  beauty_salon_women: { specialty_beans: 'women_hair_care', espresso_drinks: 'women_skin_care', cold_signature: 'hair_coloring', pastries: 'bridal_packages', gear: 'retail_products' },
  patisserie_sweets: { specialty_beans: 'eastern_sweets', espresso_drinks: 'custom_cakes', cold_signature: 'gift_boxes', pastries: 'savory_bakery', gear: 'catering' },
};

/**
 * Map a possibly legacy category id to the real one for a sector.
 * Ids that are already real are returned untouched, so this is safe to call
 * on every load.
 */
export function normalizeCategoryId(sectorId: string | undefined | null, categoryId: string): string {
  if (!categoryId) return categoryId;
  const key = resolveSectorKey(sectorId);
  const map = LEGACY_CATEGORY_MAP[key];
  if (map && map[categoryId]) return map[categoryId];
  // A salon may hold the other gender's catalogue; try both.
  if (key.startsWith('beauty_salon')) {
    for (const other of ['beauty_salon_men', 'beauty_salon_women']) {
      const m = LEGACY_CATEGORY_MAP[other];
      if (m && m[categoryId]) return m[categoryId];
    }
  }
  return categoryId;
}

/** Normalise the category of every product of a catalogue. */
export function normalizeProductCategories<T extends { category: string }>(
  products: T[],
  sectorId: string | undefined | null
): T[] {
  return products.map((p) => {
    const next = normalizeCategoryId(sectorId, p.category);
    return next === p.category ? p : { ...p, category: next };
  });
}
