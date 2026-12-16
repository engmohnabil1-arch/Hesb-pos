import { BusinessActivityMode, SalonGenderMode } from '../types';

/**
 * HESBA POS — GOOGLE MATERIAL DESIGN 3 (M3) 13-SECTOR DYNAMIC PALETTE
 * -----------------------------------------------------------------
 * Designed by: Eng. Mohamed Nabil (م. محمد نبيل)
 *
 * Material You Color Architecture:
 * - Daylight Canvas: M3 Surface (#F8FAFD) & Container Lowest (#FFFFFF)
 * - Dark Canvas: M3 Tonal Dark (#111418 -> #1B1F26 -> #20242C)
 * - 13 Calibrated Sector Accents with WCAG AA Primary/Container Pairs
 */

export type LuxurySectorKey =
  | 'restaurant_cafe'
  | 'cafe_only'
  | 'patisserie_sweets'
  | 'coffee_mill_only'
  | 'supermarket'
  | 'retail_fashion'
  | 'gym_fitness'
  | 'electrical_hardware'
  | 'bookstore_stationary'
  | 'perfumery'
  | 'produce_market'
  | 'salon_men'
  | 'salon_women'
  | 'general_commercial';

export interface LuxurySectorTheme {
  key: LuxurySectorKey;
  activityMode: BusinessActivityMode;
  salonGender?: 'men_barber' | 'women_salon';
  code: string;
  nameAr: string;
  shortAr: string;
  colorNameAr: string;
  hex: string;
  onDarkHex: string;
  m3Primary: string;
  m3PrimaryContainer: string;
  m3OnPrimaryContainer: string;
  m3DarkPrimary: string;
  m3DarkPrimaryContainer: string;
  dot: string;
  bg: string;
  bgSoft: string;
  border: string;
  text: string;
  icon: string;
  reasonAr: string;
  /** Optional sector stamp accent (phase 6 Daftar Tager red seal). */
  stampHex?: string;
}

const UNIFIED_CYAN_PALETTE = {
  colorNameAr: 'سماوي حِسبة الكهربائي',
  hex: '#0082DF',
  onDarkHex: '#22D3EE',
  m3Primary: '#0082DF',
  m3PrimaryContainer: '#E0F2FE',
  m3OnPrimaryContainer: '#063654',
  m3DarkPrimary: '#22D3EE',
  m3DarkPrimaryContainer: '#0F3242',
  dot: '#0082DF',
  bg: 'bg-[#0082DF]',
  bgSoft: 'bg-[#E0F2FE] dark:bg-[#0F3242]/50',
  border: 'border-[#BAE6FD] dark:border-[#22D3EE]/40',
  text: 'text-[#006BB8] dark:text-[#22D3EE]',
} as const;

export const sectorColors: Record<LuxurySectorKey, LuxurySectorTheme> = {
  restaurant_cafe: {
    key: 'restaurant_cafe',
    activityMode: 'restaurant_cafe',
    code: 'RST',
    nameAr: 'مطعم ومشويات وتيك أواي',
    shortAr: 'مطعم ومشويات',
    ...UNIFIED_CYAN_PALETTE,
    icon: 'RST',
    reasonAr: 'طاولات وصالة ومطبخ KDS وتوصيل وسفري',
  },
  cafe_only: {
    key: 'cafe_only',
    activityMode: 'cafe_only',
    code: 'CAF',
    nameAr: 'كافيه ومحمصة بن وإسبريسو',
    shortAr: 'كافيه ومحمصة بن',
    ...UNIFIED_CYAN_PALETTE,
    icon: 'CAF',
    reasonAr: 'محمصة بن ومشروبات ساخنة وباردة وطحن',
  },
  patisserie_sweets: {
    key: 'patisserie_sweets',
    activityMode: 'patisserie_sweets',
    code: 'SWT',
    nameAr: 'حلواني وباتيسري وتورت',
    shortAr: 'حلواني وباتيسري',
    ...UNIFIED_CYAN_PALETTE,
    icon: 'SWT',
    reasonAr: 'حلواني شرقي وغربي وتورت وخصم الفارغ',
  },
  coffee_mill_only: {
    key: 'coffee_mill_only',
    activityMode: 'coffee_mill_only',
    code: 'MIL',
    nameAr: 'مخبوزات وبيكري وفرن',
    shortAr: 'مخبوزات وبيكري وفرن',
    ...UNIFIED_CYAN_PALETTE,
    icon: 'MIL',
    reasonAr: 'مخبوزات طازجة وفرن ومعجنات بالوزن والقطعة',
  },
  supermarket: {
    key: 'supermarket',
    activityMode: 'supermarket',
    code: 'MKT',
    nameAr: 'سوبر ماركت وبقالة',
    shortAr: 'سوبر ماركت وبقالة',
    ...UNIFIED_CYAN_PALETTE,
    icon: 'MKT',
    reasonAr: 'باركود سريع وميزان إلكتروني ومخازن وتواريخ',
  },
  retail_fashion: {
    key: 'retail_fashion',
    activityMode: 'retail_fashion',
    code: 'FAS',
    nameAr: 'محل ملابس وأحذية',
    shortAr: 'ملابس وأحذية',
    ...UNIFIED_CYAN_PALETTE,
    icon: 'FAS',
    reasonAr: 'مقاسات وألوان وموديلات وبون هدايا',
  },
  gym_fitness: {
    key: 'gym_fitness',
    activityMode: 'gym_fitness',
    code: 'GYM',
    nameAr: 'جيم ونادي صحي',
    shortAr: 'جيم ونادي صحي',
    ...UNIFIED_CYAN_PALETTE,
    icon: 'GYM',
    reasonAr: 'بوابة حضور واشتراكات وتدريب ومكملات',
  },
  general_commercial: {
    key: 'general_commercial',
    activityMode: 'general_commercial',
    code: 'GCM',
    nameAr: 'تجاري عام وتجزئة',
    shortAr: 'تجاري عام وتجزئة',
    ...UNIFIED_CYAN_PALETTE,
    icon: 'GCM',
    reasonAr: 'أجهزة منزلية وأدوات مطبخ وعدد وتجزئة عامة',
  },
  electrical_hardware: {
    key: 'electrical_hardware',
    activityMode: 'electrical_hardware',
    code: 'ELC',
    nameAr: 'أدوات كهربائية وعدد',
    shortAr: 'أدوات كهربائية وعدد',
    ...UNIFIED_CYAN_PALETTE,
    icon: 'ELC',
    reasonAr: 'كابلات بالمتر وقطع وضمان وخصم فنيين',
  },
  bookstore_stationary: {
    key: 'bookstore_stationary',
    activityMode: 'bookstore_stationary',
    code: 'BKS',
    nameAr: 'مكتبة وطباعة',
    shortAr: 'مكتبة وطباعة',
    ...UNIFIED_CYAN_PALETTE,
    icon: 'BKS',
    reasonAr: 'طباعة وتصوير وتغليف وأدوات مكتبية',
  },
  perfumery: {
    key: 'perfumery',
    activityMode: 'perfumery',
    code: 'PRF',
    nameAr: 'برفانات وعطور تركيب',
    shortAr: 'برفانات وعطور تركيب',
    ...UNIFIED_CYAN_PALETTE,
    icon: 'PRF',
    reasonAr: 'تركيب بالجرام وأرشيف خلطات وبخور',
  },
  produce_market: {
    key: 'produce_market',
    activityMode: 'produce_market',
    code: 'VEG',
    nameAr: 'خضار وفاكهة',
    shortAr: 'خضار وفاكهة',
    ...UNIFIED_CYAN_PALETTE,
    icon: 'VEG',
    reasonAr: 'ميزان إلكتروني وبورصة يومية وخضار طازج',
  },
  salon_men: {
    key: 'salon_men',
    activityMode: 'beauty_salon',
    salonGender: 'men_barber',
    code: 'SAL-MEN',
    nameAr: 'صالون حلاقة رجالي',
    shortAr: 'صالون تجميل رجالي',
    ...UNIFIED_CYAN_PALETTE,
    icon: 'SAL-M',
    reasonAr: 'حلاقة رجالي وعناية وكراسي وعربون عرسان',
  },
  salon_women: {
    key: 'salon_women',
    activityMode: 'beauty_salon',
    salonGender: 'women_salon',
    code: 'SAL-WOMEN',
    nameAr: 'كوافير وبيوتي سنتر حريمي',
    shortAr: 'بيوتي سنتر حريمي',
    ...UNIFIED_CYAN_PALETTE,
    icon: 'SAL-W',
    reasonAr: 'كوافير وبيوتي سنتر وعرايس وباقات تجميل',
  },
};

export const LUXURY_13_SECTOR_LIST: LuxurySectorTheme[] = [
  sectorColors.restaurant_cafe,
  sectorColors.cafe_only,
  sectorColors.patisserie_sweets,
  sectorColors.coffee_mill_only,
  sectorColors.supermarket,
  sectorColors.retail_fashion,
  sectorColors.gym_fitness,
  sectorColors.electrical_hardware,
  sectorColors.bookstore_stationary,
  sectorColors.perfumery,
  sectorColors.produce_market,
  sectorColors.salon_men,
  sectorColors.salon_women,
];

export function getLuxurySectorTheme(
  mode?: BusinessActivityMode,
  salonGender?: SalonGenderMode
): LuxurySectorTheme {
  if (!mode || mode === 'both') {
    return sectorColors.restaurant_cafe;
  }
  if (mode === 'general_commercial') {
    return sectorColors.general_commercial;
  }
  if (mode === 'beauty_salon') {
    let effectiveGender = salonGender;
    if (!effectiveGender && typeof localStorage !== 'undefined') {
      try {
        const savedG =
          localStorage.getItem('hisba_salon_gender_mode') ||
          localStorage.getItem('hisba_salon_gender_mode_v1') ||
          localStorage.getItem('hesba_salon_gender_mode');
        if (savedG === 'women_salon') effectiveGender = 'women_salon';
        else if (savedG === 'men_barber') effectiveGender = 'men_barber';
        else {
          const setupRaw = localStorage.getItem('royal_system_setup');
          if (setupRaw) {
            const parsed = JSON.parse(setupRaw);
            if (parsed?.salonGenderMode === 'women_salon') {
              effectiveGender = 'women_salon';
            }
          }
        }
      } catch {
        // ignore
      }
    }
    return effectiveGender === 'women_salon'
      ? sectorColors.salon_women
      : sectorColors.salon_men;
  }

  return (
    sectorColors[mode as LuxurySectorKey] || sectorColors.restaurant_cafe
  );
}
