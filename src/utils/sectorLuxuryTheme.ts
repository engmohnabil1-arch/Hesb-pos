import { BusinessActivityMode, SalonGenderMode } from '../types';

/**
 * HESBA POS — HYBRID EXECUTIVE 12-SECTOR CALIBRATED PALETTE
 * -----------------------------------------------------------------
 * Designed by: Eng. Mohamed Nabil (م. محمد نبيل)
 *
 * 60-30-10 Architecture:
 * - 60% Warm Architectural Daylight Canvas (#F4F4F2)
 * - 30% Dual Contrast Surfaces: Crisp White (#FFFFFF) + Obsidian Carbon (#0B0F14)
 * - 10% Calibrated Sector Accent (high WCAG AA contrast on both White & Obsidian)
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
  | 'salon_women';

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
  dot: string;
  bg: string;
  bgSoft: string;
  border: string;
  text: string;
  icon: string;
  reasonAr: string;
}

export const sectorColors: Record<LuxurySectorKey, LuxurySectorTheme> = {
  restaurant_cafe: {
    key: 'restaurant_cafe',
    activityMode: 'restaurant_cafe',
    code: 'RST',
    nameAr: 'مطعم ومشويات وتيك أواي',
    shortAr: 'مطعم ومشويات',
    colorNameAr: 'كهرمان مطبخي دافئ',
    hex: '#D97706',
    onDarkHex: '#FBBF24',
    dot: '#D97706',
    bg: 'bg-amber-600',
    bgSoft: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-700',
    icon: 'RST',
    reasonAr: 'طاولات وصالة ومطبخ KDS وتوصيل وسفري',
  },
  cafe_only: {
    key: 'cafe_only',
    activityMode: 'cafe_only',
    code: 'CAF',
    nameAr: 'كافيه ومحمصة بن وإسبريسو',
    shortAr: 'كافيه ومحمصة بن',
    colorNameAr: 'نحاس إسبريسو',
    hex: '#B45309',
    onDarkHex: '#F59E0B',
    dot: '#B45309',
    bg: 'bg-amber-700',
    bgSoft: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-800',
    icon: 'CAF',
    reasonAr: 'محمصة بن ومشروبات ساخنة وباردة وطحن',
  },
  patisserie_sweets: {
    key: 'patisserie_sweets',
    activityMode: 'patisserie_sweets',
    code: 'SWT',
    nameAr: 'حلواني وباتيسري وتورت',
    shortAr: 'حلواني وباتيسري',
    colorNameAr: 'ياقوتي غامق',
    hex: '#BE123C',
    onDarkHex: '#FDA4AF',
    dot: '#BE123C',
    bg: 'bg-rose-700',
    bgSoft: 'bg-rose-50',
    border: 'border-rose-200',
    text: 'text-rose-700',
    icon: 'SWT',
    reasonAr: 'حلواني شرقي وغربي وتورت وخصم الفارغ',
  },
  coffee_mill_only: {
    key: 'coffee_mill_only',
    activityMode: 'coffee_mill_only',
    code: 'MIL',
    nameAr: 'مخبوزات وبيكري وفرن',
    shortAr: 'مخبوزات وبيكري وفرن',
    colorNameAr: 'قمحي ذهبي',
    hex: '#B45309',
    onDarkHex: '#FBBF24',
    dot: '#B45309',
    bg: 'bg-amber-600',
    bgSoft: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-700',
    icon: 'MIL',
    reasonAr: 'مخبوزات طازجة وفرن ومعجنات بالوزن والقطعة',
  },
  supermarket: {
    key: 'supermarket',
    activityMode: 'supermarket',
    code: 'MKT',
    nameAr: 'سوبر ماركت وبقالة',
    shortAr: 'سوبر ماركت وبقالة',
    colorNameAr: 'زمردي مصرفي',
    hex: '#059669',
    onDarkHex: '#34D399',
    dot: '#059669',
    bg: 'bg-emerald-600',
    bgSoft: 'bg-emerald-50',
    border: 'border-emerald-200',
    text: 'text-emerald-700',
    icon: 'MKT',
    reasonAr: 'باركود سريع وميزان إلكتروني ومخازن وتواريخ',
  },
  retail_fashion: {
    key: 'retail_fashion',
    activityMode: 'retail_fashion',
    code: 'FAS',
    nameAr: 'محل ملابس وأحذية',
    shortAr: 'ملابس وأحذية',
    colorNameAr: 'أرجواني أزياء',
    hex: '#6D28D9',
    onDarkHex: '#C4B5FD',
    dot: '#6D28D9',
    bg: 'bg-violet-700',
    bgSoft: 'bg-violet-50',
    border: 'border-violet-200',
    text: 'text-violet-700',
    icon: 'FAS',
    reasonAr: 'مقاسات وألوان وموديلات وبون هدايا',
  },
  gym_fitness: {
    key: 'gym_fitness',
    activityMode: 'gym_fitness',
    code: 'GYM',
    nameAr: 'جيم ونادي صحي',
    shortAr: 'جيم ونادي صحي',
    colorNameAr: 'أخضر حيوي',
    hex: '#15803D',
    onDarkHex: '#86EFAC',
    dot: '#15803D',
    bg: 'bg-green-700',
    bgSoft: 'bg-green-50',
    border: 'border-green-200',
    text: 'text-green-700',
    icon: 'GYM',
    reasonAr: 'بوابة حضور واشتراكات وتدريب ومكملات',
  },
  electrical_hardware: {
    key: 'electrical_hardware',
    activityMode: 'electrical_hardware',
    code: 'ELC',
    nameAr: 'أدوات كهربائية وعدد',
    shortAr: 'أدوات كهربائية وعدد',
    colorNameAr: 'كوبالت هندسي',
    hex: '#1D4ED8',
    onDarkHex: '#93C5FD',
    dot: '#1D4ED8',
    bg: 'bg-blue-700',
    bgSoft: 'bg-blue-50',
    border: 'border-blue-200',
    text: 'text-blue-700',
    icon: 'ELC',
    reasonAr: 'كابلات بالمتر وقطع وضمان وخصم فنيين',
  },
  bookstore_stationary: {
    key: 'bookstore_stationary',
    activityMode: 'bookstore_stationary',
    code: 'BKS',
    nameAr: 'مكتبة وطباعة',
    shortAr: 'مكتبة وطباعة',
    colorNameAr: 'تيل مكتبي',
    hex: '#0E7490',
    onDarkHex: '#67E8F9',
    dot: '#0E7490',
    bg: 'bg-cyan-700',
    bgSoft: 'bg-cyan-50',
    border: 'border-cyan-200',
    text: 'text-cyan-700',
    icon: 'BKS',
    reasonAr: 'طباعة وتصوير وتغليف وأدوات مكتبية',
  },
  perfumery: {
    key: 'perfumery',
    activityMode: 'perfumery',
    code: 'PRF',
    nameAr: 'برفانات وعطور تركيب',
    shortAr: 'برفانات وعطور تركيب',
    colorNameAr: 'عود بنفسجي',
    hex: '#7E22CE',
    onDarkHex: '#D8B4FE',
    dot: '#7E22CE',
    bg: 'bg-purple-700',
    bgSoft: 'bg-purple-50',
    border: 'border-purple-200',
    text: 'text-purple-700',
    icon: 'PRF',
    reasonAr: 'تركيب بالجرام وأرشيف خلطات وبخور',
  },
  produce_market: {
    key: 'produce_market',
    activityMode: 'produce_market',
    code: 'VEG',
    nameAr: 'خضار وفاكهة',
    shortAr: 'خضار وفاكهة',
    colorNameAr: 'أخضر زراعي',
    hex: '#16A34A',
    onDarkHex: '#4ADE80',
    dot: '#16A34A',
    bg: 'bg-green-600',
    bgSoft: 'bg-green-50',
    border: 'border-green-200',
    text: 'text-green-700',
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
    colorNameAr: 'فحمي معدني',
    hex: '#334155',
    onDarkHex: '#CBD5E1',
    dot: '#334155',
    bg: 'bg-slate-700',
    bgSoft: 'bg-slate-100',
    border: 'border-slate-300',
    text: 'text-slate-700',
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
    colorNameAr: 'روز تجميلي',
    hex: '#BE185D',
    onDarkHex: '#F9A8D4',
    dot: '#BE185D',
    bg: 'bg-pink-700',
    bgSoft: 'bg-pink-50',
    border: 'border-pink-200',
    text: 'text-pink-700',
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
    return sectorColors.gym_fitness;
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
