import type { BusinessActivityMode, SalonGenderMode } from '../types';

/**
 * HESBA POS — SECTOR CATEGORY TAXONOMY (single source of truth)
 * ------------------------------------------------------------------
 * Every catalogue row of every sector is stored under one of the five
 * taxonomy slots below. The slot ids stay stable so that the catalogues
 * already persisted in localStorage (`hesba_products_v5_<sector>`) keep
 * working — but the MEANING of each slot is now defined per sector.
 *
 * Before this file the labels lived in three disconnected places
 * (PosView.tsx, InventoryView.tsx, ProductFormModal.tsx) and the three
 * copies disagreed with each other. A sector that had no branch at all
 * silently fell back to the restaurant set, which is why a gym or an
 * electrical shop was offered "وجبات ومشويات" and "حلويات وسناكس".
 *
 * One map now drives:
 *   - the POS category tabs            (label)
 *   - the add-product category cards   (label + sub)
 *   - the add-product unit suggestions  (units)
 *   - the inventory category headings   (label)
 */

export const LEGACY_CATEGORY_IDS = [
  'specialty_beans',
  'espresso_drinks',
  'cold_signature',
  'pastries',
  'gear',
] as const;

export type SectorCategoryId = (typeof LEGACY_CATEGORY_IDS)[number];

export interface SectorCategoryDef {
  /** Stable storage slot — never rename, only re-map. */
  id: SectorCategoryId;
  /** Tab / card title in Arabic. */
  label: string;
  /** Short descriptor shown under the card title in the product form. */
  sub: string;
  /** Suggested units for the add-product form. */
  units: string[];
}

/** label + sub + units for one slot of one sector. */
type SectorCategorySeed = Omit<SectorCategoryDef, 'id'>;

const SEED = (
  specialty_beans: SectorCategorySeed,
  espresso_drinks: SectorCategorySeed,
  cold_signature: SectorCategorySeed,
  pastries: SectorCategorySeed,
  gear: SectorCategorySeed
): Record<SectorCategoryId, SectorCategorySeed> => ({
  specialty_beans,
  espresso_drinks,
  cold_signature,
  pastries,
  gear,
});

/* ------------------------------------------------------------------ */
/* Restaurant & café                                                  */
/* ------------------------------------------------------------------ */

const RESTAURANT_SEED = SEED(
  {
    label: 'مشويات ووجبات رئيسية',
    sub: 'مشويات وأطباق رئيسية',
    units: ['وجبة كاملة', 'طبق رئيسي', 'نصف وجبة', 'وجبة مقسمة بين اثنين'],
  },
  {
    label: 'برجر وساندوتشات وبيتزا',
    sub: 'برجر وشاورما وبيتزا',
    units: ['وجبة / ساندوتش', 'برجر', 'شاورما', 'بيتزا'],
  },
  {
    label: 'مشروبات وعصائر طبيعية',
    sub: 'ساخن وبارد وكانز',
    units: ['كوب', 'زجاجة', 'كانز', 'كوب كبير'],
  },
  {
    label: 'حلويات شرقية وغربية',
    sub: 'شرقي وغربي ومخبوزات',
    units: ['قطعة', 'طبق حلو', 'علبة'],
  },
  {
    label: 'مقبلات وبطاطس وسلطات',
    sub: 'بطاطس وسلطات وصوصات',
    units: ['طبق', 'باكت', 'صوص'],
  }
);

/* ------------------------------------------------------------------ */
/* Coffee mill                                                        */
/* ------------------------------------------------------------------ */

const COFFEE_MILL_SEED = SEED(
  {
    label: 'بن محمص وتوليفات خاصة',
    sub: 'بن وتوليفات',
    units: ['كيلو', 'نصف كيلو', 'ربع كيلو', 'كيس 250 جم'],
  },
  {
    label: 'مشروبات تذوق وإسبريسو وتركي',
    sub: 'تذوق وتعبئة',
    units: ['كوب', 'باكت', 'زجاجة'],
  },
  {
    label: 'حبهان وزعفران وتوابل',
    sub: 'بهارات وتوابل',
    units: ['كيس', 'علبة', 'جرام'],
  },
  {
    label: 'تمور ومكسرات وضيافة',
    sub: 'تمور ومكسرات',
    units: ['علبة', 'طبق', 'كرتون'],
  },
  {
    label: 'كنك ومطاحن وفلاتر قهوة',
    sub: 'معدات تحضير',
    units: ['قطعة', 'عدد', 'طقم'],
  }
);

/* ------------------------------------------------------------------ */
/* Café only                                                          */
/* ------------------------------------------------------------------ */

const CAFE_SEED = SEED(
  {
    label: 'ساندوتشات ومخبوزات كافيه',
    sub: 'ساندوتشات ومخبوزات',
    units: ['ساندوتش', 'راب', 'كرواسون'],
  },
  {
    label: 'مشروبات ساخنة وإسبريسو',
    sub: 'ساخن وإسبريسو',
    units: ['كوب', 'كوب كبير', 'كوب متوسط'],
  },
  {
    label: 'آيس كوفي وعصائر وفرابيه',
    sub: 'باردة وفرابيه',
    units: ['كوب', 'زجاجة', 'كوب كبير'],
  },
  {
    label: 'وافل وكريب وحلويات',
    sub: 'حلويات ومخبوزات',
    units: ['قطعة', 'طبق', 'علبة'],
  },
  {
    label: 'إضافات وآيس كريم وصوصات',
    sub: 'إضافات وصلصات',
    units: ['جرام', 'معلقة', 'باكت'],
  }
);

/* ------------------------------------------------------------------ */
/* Patisserie & sweets                                                */
/* ------------------------------------------------------------------ */

const PATISSERIE_SEED = SEED(
  {
    label: 'شرقي بالميزان وصواني',
    sub: 'حلويات شرقية',
    units: ['كيلو', 'نصف كيلو', 'قطعة', 'صينية'],
  },
  {
    label: 'تورت وجاتوهات وغربي',
    sub: 'تورت وجاتوهات',
    units: ['قطعة', 'تورت', 'علبة'],
  },
  {
    label: 'كرواسون ومخبوزات وساليزون',
    sub: 'مخبوزات',
    units: ['قطعة', 'علبة', 'باكت'],
  },
  {
    label: 'كحك وبسكويت وعلب مواسم',
    sub: 'كحك وبسكويت',
    units: ['علبة', 'كيلو', 'باكت'],
  },
  {
    label: 'بولات جيلاتو وإضافات وحفلات',
    sub: 'جلياتو وحفلات',
    units: ['بولة', 'كوب', 'قفلة'],
  }
);

/* ------------------------------------------------------------------ */
/* Supermarket                                                        */
/* ------------------------------------------------------------------ */

const SUPERMARKET_SEED = SEED(
  {
    label: 'بقالة جافة وأرز وزيت',
    sub: 'بقالة جافة',
    units: ['كيس', 'زجاجة', 'علبة', 'كرتون'],
  },
  {
    label: 'ألبان وأجبان وثلاجة',
    sub: 'ألبان وأجبان',
    units: ['علبة', 'لبن', 'كيلو', 'قطعة'],
  },
  {
    label: 'مشروبات وعصائر ومياه',
    sub: 'مشروبات',
    units: ['زجاجة', 'كانز', 'باكت'],
  },
  {
    label: 'سناكس وحلويات ومخبوزات',
    sub: 'سناكس وحلويات',
    units: ['باكت', 'علبة', 'قطعة'],
  },
  {
    label: 'منظفات وعناية منزلية',
    sub: 'منظفات',
    units: ['زجاجة', 'كيس', 'عبوة'],
  }
);

/* ------------------------------------------------------------------ */
/* Retail fashion                                                     */
/* ------------------------------------------------------------------ */

const FASHION_SEED = SEED(
  {
    label: 'رجالي وكاجوال',
    sub: 'رجالي',
    units: ['قطعة', 'طقم', 'مقاس'],
  },
  {
    label: 'حريمي وفساتين',
    sub: 'حريمي',
    units: ['قطعة', 'فستان', 'مقاس'],
  },
  {
    label: 'ملابس أطفال',
    sub: 'أطفال',
    units: ['قطعة', 'طقم', 'مقاس'],
  },
  {
    label: 'أحذية وسنيكرز',
    sub: 'أحذية',
    units: ['زوج', 'مقاس'],
  },
  {
    label: 'شنط وإكسسوارات',
    sub: 'شنط وإكسسوارات',
    units: ['قطعة', 'علبة'],
  }
);

/* ------------------------------------------------------------------ */
/* Gym & fitness                                                      */
/* ------------------------------------------------------------------ */

const GYM_SEED = SEED(
  {
    label: 'باقات واشتراكات العضوية',
    sub: 'اشتراكات وباقات',
    units: ['شهر', 'جلسة', 'باقة'],
  },
  {
    label: 'التدريب الشخصي PT والتأهيل',
    sub: 'تدريب وتأهيل',
    units: ['جلسة', 'برنامج', 'شهر'],
  },
  {
    label: 'المكملات الغذائية والبروتين بار',
    sub: 'مكملات وبروتين',
    units: ['علبة', 'جرام', 'باكت'],
  },
  {
    label: 'الحصص اليومية وInBody والساونا',
    sub: 'حصص وساونا',
    units: ['جلسة', 'باقة', 'ساعة'],
  },
  {
    label: 'الإكسسوارات والمستلزمات الرياضية',
    sub: 'مستلزمات رياضية',
    units: ['قطعة', 'طقم'],
  }
);

/* ------------------------------------------------------------------ */
/* Electrical hardware                                                */
/* ------------------------------------------------------------------ */

const ELECTRICAL_SEED = SEED(
  {
    label: 'أسلاك وكابلات',
    sub: 'أسلاك وكابلات',
    units: ['متر', 'لفة', 'قطعة'],
  },
  {
    label: 'إضاءة ليد وكشافات',
    sub: 'إضاءة',
    units: ['قطعة', 'واط', 'طقم'],
  },
  {
    label: 'شفاطات وتركيبات',
    sub: 'تركيبات',
    units: ['قطعة', 'متر', 'طقم'],
  },
  {
    label: 'مفاتيح وبرايز',
    sub: 'مفاتيح وبرايز',
    units: ['قطعة', 'علبة'],
  },
  {
    label: 'عدد ومعدات كهربائية',
    sub: 'عدد ومعدات',
    units: ['قطعة', 'طقم', 'علبة'],
  }
);

/* ------------------------------------------------------------------ */
/* Bookstore & stationery                                             */
/* ------------------------------------------------------------------ */

const BOOKSTORE_SEED = SEED(
  {
    label: 'كتب ومناهج',
    sub: 'كتب ومناهج',
    units: ['نسخة', 'كرتونة'],
  },
  {
    label: 'تصوير وطباعة',
    sub: 'تصوير وطباعة',
    units: ['نسخة', 'كرتونة', 'رول'],
  },
  {
    label: 'أدوات هندسية وفنية',
    sub: 'أدوات هندسية',
    units: ['قطعة', 'علبة', 'طقم'],
  },
  {
    label: 'كشاكيل وأقلام',
    sub: 'قرطاسية',
    units: ['قطعة', 'دستة'],
  },
  {
    label: 'شنط وآلات حاسبة',
    sub: 'شنط وحاسبات',
    units: ['قطعة', 'علبة'],
  }
);

/* ------------------------------------------------------------------ */
/* Perfumery                                                          */
/* ------------------------------------------------------------------ */

const PERFUMERY_SEED = SEED(
  {
    label: 'عطور تركيب',
    sub: 'عطور تركيب',
    units: ['باكت', 'مل', 'زجاجة'],
  },
  {
    label: 'دهن عود ومسك',
    sub: 'دهن عود ومسك',
    units: ['جرام', 'باكت', 'زجاجة'],
  },
  {
    label: 'زيوت عطرية بالجرام',
    sub: 'زيوت عطرية',
    units: ['جرام', 'مل'],
  },
  {
    label: 'بخور ومعطرات',
    sub: 'بخور ومعطرات',
    units: ['علبة', 'باكت'],
  },
  {
    label: 'زجاجات وعلب هدايا',
    sub: 'زجاجات وعلب',
    units: ['زجاجة', 'علبة', 'طقم'],
  }
);

/* ------------------------------------------------------------------ */
/* Produce market                                                     */
/* ------------------------------------------------------------------ */

const PRODUCE_SEED = SEED(
  {
    label: 'خضروات يومية طازجة',
    sub: 'خضروات',
    units: ['كيلو', 'نصف كيلو', 'حزمة'],
  },
  {
    label: 'فواكه الموسم والمانجو',
    sub: 'فواكه',
    units: ['كيلو', 'نصف كيلو', 'قطعة'],
  },
  {
    label: 'ورقيات وخضرة محشي وسلطة',
    sub: 'ورقيات وسلطات',
    units: ['حزمة', 'طبق', 'علبة'],
  },
  {
    label: 'خضار مجهز ومقور للطبخ',
    sub: 'خضار مجهز',
    units: ['طبق', 'باكت', 'علبة'],
  },
  {
    label: 'شنط وبوكسات التوفير العائلية',
    sub: 'توفير عائلي',
    units: ['شنطة', 'بوكس', 'كرتون'],
  }
);

/* ------------------------------------------------------------------ */
/* Beauty salon                                                       */
/* ------------------------------------------------------------------ */

const SALON_MEN_SEED = SEED(
  {
    label: 'قص وتدريج شعر وذقن',
    sub: 'قص وتدريج',
    units: ['جلسة', 'خدمة'],
  },
  {
    label: 'تنظيف بشرة وبخار وماسك',
    sub: 'عناية بالبشرة',
    units: ['جلسة', 'خدمة'],
  },
  {
    label: 'فرد بروتين وصبغة رجالي',
    sub: 'فرد وصبغة',
    units: ['جلسة', 'خدمة'],
  },
  {
    label: 'باقات العريس VIP وحمام مغربي',
    sub: 'باقات وحمام',
    units: ['باقة', 'جلسة'],
  },
  {
    label: 'واكس وسيروم وعناية رجالي',
    sub: 'منتجات رجالية',
    units: ['قطعة', 'أنبوب'],
  }
);

const SALON_WOMEN_SEED = SEED(
  {
    label: 'قص وسشوار وبيبي ليس',
    sub: 'قص وتصفيف',
    units: ['جلسة', 'خدمة'],
  },
  {
    label: 'تنظيف بشرة وباديكير وأظافر',
    sub: 'عناية بالبشرة',
    units: ['جلسة', 'خدمة'],
  },
  {
    label: 'بروتين وفيلر وصبغات وهايلايت',
    sub: 'صبغات ومعالجات',
    units: ['جلسة', 'خدمة'],
  },
  {
    label: 'باقات العروسة والميك آب السواريه',
    sub: 'باقات المناسبات',
    units: ['باقة', 'جلسة'],
  },
  {
    label: 'شامبو وسيروم وعناية بالشعر',
    sub: 'عناية بالشعر',
    units: ['قطعة', 'أنبوب'],
  }
);

/* ------------------------------------------------------------------ */
/* General commercial (the "both" catch-all)                          */
/* ------------------------------------------------------------------ */

const GENERAL_SEED = SEED(
  {
    label: 'اشتراكات جيم وتدريب',
    sub: 'اشتراكات',
    units: ['شهر', 'جلسة'],
  },
  {
    label: 'أسلاك وكشافات وكهرباء',
    sub: 'كهرباء',
    units: ['قطعة', 'متر'],
  },
  {
    label: 'مكملات ومشروبات طاقة',
    sub: 'مكملات',
    units: ['علبة', 'باكت'],
  },
  {
    label: 'مكتبة وورق وتصوير',
    sub: 'مكتبة وورق',
    units: ['نسخة', 'كرتونة'],
  },
  {
    label: 'مفاتيح وعدد وقطع غيار',
    sub: 'عدد وقطع غيار',
    units: ['قطعة', 'علبة', 'طقم'],
  }
);

/* ------------------------------------------------------------------ */
/* The registry                                                       */
/* ------------------------------------------------------------------ */

const SECTOR_SEEDS: Record<
  Exclude<BusinessActivityMode, 'beauty_salon' | 'both'>,
  Record<SectorCategoryId, SectorCategorySeed>
> = {
  restaurant_cafe: RESTAURANT_SEED,
  cafe_only: CAFE_SEED,
  patisserie_sweets: PATISSERIE_SEED,
  coffee_mill_only: COFFEE_MILL_SEED,
  supermarket: SUPERMARKET_SEED,
  retail_fashion: FASHION_SEED,
  gym_fitness: GYM_SEED,
  electrical_hardware: ELECTRICAL_SEED,
  bookstore_stationary: BOOKSTORE_SEED,
  perfumery: PERFUMERY_SEED,
  produce_market: PRODUCE_SEED,
  general_commercial: GENERAL_SEED,
};

const SALON_SEEDS: Record<'men_barber' | 'women_salon', Record<SectorCategoryId, SectorCategorySeed>> = {
  men_barber: SALON_MEN_SEED,
  women_salon: SALON_WOMEN_SEED,
};

/**
 * Resolve the taxonomy of a sector.
 *
 * `both` (the "general commercial" catch-all) and any unknown mode fall back
 * to the general set — never to the restaurant set, which is what used to
 * offer "وجبات ومشويات" to an electrical shop.
 */
export function getSectorCategoryDefs(
  mode: BusinessActivityMode | undefined | null,
  salonGenderMode?: SalonGenderMode | null
): SectorCategoryDef[] {
  let seeds: Record<SectorCategoryId, SectorCategorySeed>;

  if (mode === 'beauty_salon') {
    const gender = salonGenderMode === 'women_salon' ? 'women_salon' : 'men_barber';
    seeds = SALON_SEEDS[gender];
  } else if (mode && mode !== 'both' && mode in SECTOR_SEEDS) {
    seeds = SECTOR_SEEDS[mode];
  } else {
    seeds = GENERAL_SEED;
  }

  return LEGACY_CATEGORY_IDS.map((id) => ({ id, ...seeds[id] }));
}

/**
 * The label of every slot, keyed by the stable slot id.
 * Ready to be spread into a `Record<string, string>` of category labels.
 */
export function getSectorCategoryLabelMap(
  mode: BusinessActivityMode | undefined | null,
  salonGenderMode?: SalonGenderMode | null
): Record<SectorCategoryId, string> {
  const map = {} as Record<SectorCategoryId, string>;
  for (const def of getSectorCategoryDefs(mode, salonGenderMode)) {
    map[def.id] = def.label;
  }
  return map;
}

/**
 * The suggested units of one slot of one sector.
 */
export function getSectorCategoryUnits(
  mode: BusinessActivityMode | undefined | null,
  categoryId: SectorCategoryId,
  salonGenderMode?: SalonGenderMode | null
): string[] {
  const def = getSectorCategoryDefs(mode, salonGenderMode).find((d) => d.id === categoryId);
  return def ? def.units : [];
}
