import { BusinessActivityMode, SalonGenderMode } from '../types';

/**
 * HESBA POS — 12 SECTORS LUXURY DARK COLOR SYSTEM
 * -----------------------------------------------
 * Designed by: Eng. Mohamed Nabil (م. محمد نبيل)
 *
 * Design Rule (نظام Luxury - فخم وموحد):
 * - Fixed Luxury Dark Background: `#0f172a` (`bg-[#0f172a]`)
 * - Colored Border (30% opacity): `border-.../30`
 * - Pulsing Status Dot: `animate-pulse` with sector's `dot` Hex color
 * - Sector Icon inside 10% tinted box: `bg-.../10`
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
    colorNameAr: 'عنبر ذهبي محروق',
    hex: '#f59e0b',
    dot: '#f59e0b',
    bg: 'bg-amber-500',
    bgSoft: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    text: 'text-amber-400',
    icon: '🔥',
    reasonAr: 'طاولات وصالة ومطبخ KDS وتوصيل وسفري',
  },
  cafe_only: {
    key: 'cafe_only',
    activityMode: 'cafe_only',
    code: 'CAF',
    nameAr: 'كافيه ومحمصة بن وإسبريسو',
    shortAr: 'كافيه ومحمصة بن',
    colorNameAr: 'بني اسبريسو',
    hex: '#a16207',
    dot: '#a16207',
    bg: 'bg-yellow-700',
    bgSoft: 'bg-yellow-700/10',
    border: 'border-yellow-700/30',
    text: 'text-yellow-500',
    icon: '☕',
    reasonAr: 'محمصة بن ومشروبات ساخنة وباردة وطحن',
  },
  patisserie_sweets: {
    key: 'patisserie_sweets',
    activityMode: 'patisserie_sweets',
    code: 'SWT',
    nameAr: 'حلواني وباتيسري وتورت',
    shortAr: 'حلواني وباتيسري',
    colorNameAr: 'روز ذهبي',
    hex: '#e11d48',
    dot: '#e11d48',
    bg: 'bg-rose-600',
    bgSoft: 'bg-rose-600/10',
    border: 'border-rose-600/30',
    text: 'text-rose-400',
    icon: '🎂',
    reasonAr: 'حلواني شرقي وغربي وتورت وخصم الفارغ',
  },
  coffee_mill_only: {
    key: 'coffee_mill_only',
    activityMode: 'coffee_mill_only',
    code: 'MIL',
    nameAr: 'مخبوزات وبيكري وفرن',
    shortAr: 'مخبوزات وبيكري وفرن',
    colorNameAr: 'قمحي دافئ',
    hex: '#d97706',
    dot: '#d97706',
    bg: 'bg-amber-600',
    bgSoft: 'bg-amber-600/10',
    border: 'border-amber-600/30',
    text: 'text-amber-400',
    icon: '🥖',
    reasonAr: 'مخبوزات طازجة وفرن ومعجنات بالوزن والقطعة',
  },
  supermarket: {
    key: 'supermarket',
    activityMode: 'supermarket',
    code: 'MKT',
    nameAr: 'سوبر ماركت وبقالة',
    shortAr: 'سوبر ماركت وبقالة',
    colorNameAr: 'أخضر زمردي',
    hex: '#10b981',
    dot: '#10b981',
    bg: 'bg-emerald-500',
    bgSoft: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
    text: 'text-emerald-400',
    icon: '🛒',
    reasonAr: 'باركود سريع وميزان إلكتروني ومخازن وتواريخ',
  },
  retail_fashion: {
    key: 'retail_fashion',
    activityMode: 'retail_fashion',
    code: 'FAS',
    nameAr: 'محل ملابس وأحذية',
    shortAr: 'ملابس وأحذية',
    colorNameAr: 'بنفسجي ملكي',
    hex: '#8b5cf6',
    dot: '#8b5cf6',
    bg: 'bg-violet-500',
    bgSoft: 'bg-violet-500/10',
    border: 'border-violet-500/30',
    text: 'text-violet-400',
    icon: '👗',
    reasonAr: 'مقاسات وألوان وموديلات وبون هدايا',
  },
  gym_fitness: {
    key: 'gym_fitness',
    activityMode: 'gym_fitness',
    code: 'GYM',
    nameAr: 'جيم ونادي صحي',
    shortAr: 'جيم ونادي صحي',
    colorNameAr: 'لايم قوي',
    hex: '#84cc16',
    dot: '#84cc16',
    bg: 'bg-lime-500',
    bgSoft: 'bg-lime-500/10',
    border: 'border-lime-500/30',
    text: 'text-lime-400',
    icon: '💪',
    reasonAr: 'بوابة حضور واشتراكات وتدريب ومكملات',
  },
  electrical_hardware: {
    key: 'electrical_hardware',
    activityMode: 'electrical_hardware',
    code: 'ELC',
    nameAr: 'أدوات كهربائية وعدد',
    shortAr: 'أدوات كهربائية وعدد',
    colorNameAr: 'أزرق كهرباء',
    hex: '#3b82f6',
    dot: '#3b82f6',
    bg: 'bg-blue-500',
    bgSoft: 'bg-blue-500/10',
    border: 'border-blue-500/30',
    text: 'text-blue-400',
    icon: '🔧',
    reasonAr: 'كابلات بالمتر وقطع وضمان وخصم فنيين',
  },
  bookstore_stationary: {
    key: 'bookstore_stationary',
    activityMode: 'bookstore_stationary',
    code: 'BKS',
    nameAr: 'مكتبة وطباعة',
    shortAr: 'مكتبة وطباعة',
    colorNameAr: 'سماوي حبر',
    hex: '#0ea5e9',
    dot: '#0ea5e9',
    bg: 'bg-sky-500',
    bgSoft: 'bg-sky-500/10',
    border: 'border-sky-500/30',
    text: 'text-sky-400',
    icon: '📚',
    reasonAr: 'طباعة وتصوير وتغليف وأدوات مكتبية',
  },
  perfumery: {
    key: 'perfumery',
    activityMode: 'perfumery',
    code: 'PRF',
    nameAr: 'برفانات وعطور تركيب',
    shortAr: 'برفانات وعطور تركيب',
    colorNameAr: 'بنفسجي عود غامق',
    hex: '#7c3aed',
    dot: '#7c3aed',
    bg: 'bg-purple-600',
    bgSoft: 'bg-purple-600/10',
    border: 'border-purple-600/30',
    text: 'text-purple-400',
    icon: '🌸',
    reasonAr: 'تركيب بالجرام وأرشيف خلطات وبخور',
  },
  produce_market: {
    key: 'produce_market',
    activityMode: 'produce_market',
    code: 'VEG',
    nameAr: 'خضار وفاكهة',
    shortAr: 'خضار وفاكهة',
    colorNameAr: 'أخضر فريش',
    hex: '#22c55e',
    dot: '#22c55e',
    bg: 'bg-green-500',
    bgSoft: 'bg-green-500/10',
    border: 'border-green-500/30',
    text: 'text-green-400',
    icon: '🥬',
    reasonAr: 'ميزان إلكتروني وبورصة يومية وخضار طازج',
  },
  salon_men: {
    key: 'salon_men',
    activityMode: 'beauty_salon',
    salonGender: 'men_barber',
    code: 'SAL-MEN',
    nameAr: 'صالون حلاقة رجالي',
    shortAr: 'صالون تجميل رجالي',
    colorNameAr: 'رصاصي فحمي',
    hex: '#475569',
    dot: '#475569',
    bg: 'bg-slate-600',
    bgSoft: 'bg-slate-600/10',
    border: 'border-slate-600/30',
    text: 'text-slate-300',
    icon: '✂️',
    reasonAr: 'حلاقة رجالي وعناية وكراسي وعربون عرسان',
  },
  salon_women: {
    key: 'salon_women',
    activityMode: 'beauty_salon',
    salonGender: 'women_salon',
    code: 'SAL-WOMEN',
    nameAr: 'كوافير وبيوتي سنتر حريمي',
    shortAr: 'بيوتي سنتر حريمي',
    colorNameAr: 'روز بيوتي',
    hex: '#f43f5e',
    dot: '#f43f5e',
    bg: 'bg-rose-500',
    bgSoft: 'bg-rose-500/10',
    border: 'border-rose-500/30',
    text: 'text-rose-400',
    icon: '💄',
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

/**
 * Resolves the active Luxury Sector Theme based on `BusinessActivityMode` and `SalonGenderMode`.
 * Automatically checks `localStorage` for `salonGenderMode` if not explicitly passed.
 */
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
