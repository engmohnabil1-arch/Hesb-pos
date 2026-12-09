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

export const sectorColors: Record<LuxurySectorKey, LuxurySectorTheme> = {
  restaurant_cafe: {
    key: 'restaurant_cafe',
    activityMode: 'restaurant_cafe',
    code: 'RST',
    nameAr: 'مطعم ومشويات وتيك أواي',
    shortAr: 'مطعم ومشويات',
    colorNameAr: 'كهرمان مطبخي M3',
    hex: '#9A5500',
    onDarkHex: '#FBBF24',
    m3Primary: '#9A5500',
    m3PrimaryContainer: '#FFE0B8',
    m3OnPrimaryContainer: '#321800',
    m3DarkPrimary: '#FBBF24',
    m3DarkPrimaryContainer: '#5C3300',
    dot: '#9A5500',
    bg: 'bg-amber-700',
    bgSoft: 'bg-amber-50 dark:bg-amber-950/35',
    border: 'border-amber-200 dark:border-amber-800/60',
    text: 'text-amber-800 dark:text-amber-300',
    icon: 'RST',
    reasonAr: 'طاولات وصالة ومطبخ KDS وتوصيل وسفري',
  },
  cafe_only: {
    key: 'cafe_only',
    activityMode: 'cafe_only',
    code: 'CAF',
    nameAr: 'كافيه ومحمصة بن وإسبريسو',
    shortAr: 'كافيه ومحمصة بن',
    colorNameAr: 'نحاس إسبريسو M3',
    hex: '#7B431E',
    onDarkHex: '#F5A97F',
    m3Primary: '#7B431E',
    m3PrimaryContainer: '#FFDBC7',
    m3OnPrimaryContainer: '#2F1400',
    m3DarkPrimary: '#F5A97F',
    m3DarkPrimaryContainer: '#5D3115',
    dot: '#7B431E',
    bg: 'bg-amber-800',
    bgSoft: 'bg-orange-50 dark:bg-orange-950/35',
    border: 'border-orange-200 dark:border-orange-800/60',
    text: 'text-amber-900 dark:text-amber-300',
    icon: 'CAF',
    reasonAr: 'محمصة بن ومشروبات ساخنة وباردة وطحن',
  },
  patisserie_sweets: {
    key: 'patisserie_sweets',
    activityMode: 'patisserie_sweets',
    code: 'SWT',
    nameAr: 'حلواني وباتيسري وتورت',
    shortAr: 'حلواني وباتيسري',
    colorNameAr: 'دفتر تاجر — ورق وكاراميل وزيتوني',
    hex: '#B46A2B',
    onDarkHex: '#E8B04B',
    m3Primary: '#B46A2B',
    m3PrimaryContainer: '#F6EFE3',
    m3OnPrimaryContainer: '#3A2410',
    m3DarkPrimary: '#E8B04B',
    m3DarkPrimaryContainer: '#4A2E12',
    stampHex: '#A63D2A',
    dot: '#B46A2B',
    bg: 'bg-[#B46A2B]',
    bgSoft: 'bg-[#F6EFE3] dark:bg-[#2A2118]',
    border: 'border-[#D9C7A7] dark:border-[#5B6236]/60',
    text: 'text-[#8A4E1B] dark:text-[#E8B04B]',
    icon: 'SWT',
    reasonAr: 'حلواني شرقي وغربي وتورت وخصم الفارغ',
  },
  coffee_mill_only: {
    key: 'coffee_mill_only',
    activityMode: 'coffee_mill_only',
    code: 'MIL',
    nameAr: 'مخبوزات وبيكري وفرن',
    shortAr: 'مخبوزات وبيكري وفرن',
    colorNameAr: 'قمحي ذهبي M3',
    hex: '#8C5000',
    onDarkHex: '#FBBF24',
    m3Primary: '#8C5000',
    m3PrimaryContainer: '#FFDFB5',
    m3OnPrimaryContainer: '#2D1600',
    m3DarkPrimary: '#FBBF24',
    m3DarkPrimaryContainer: '#5A3500',
    dot: '#8C5000',
    bg: 'bg-amber-700',
    bgSoft: 'bg-amber-50 dark:bg-amber-950/35',
    border: 'border-amber-200 dark:border-amber-800/60',
    text: 'text-amber-800 dark:text-amber-300',
    icon: 'MIL',
    reasonAr: 'مخبوزات طازجة وفرن ومعجنات بالوزن والقطعة',
  },
  supermarket: {
    key: 'supermarket',
    activityMode: 'supermarket',
    code: 'MKT',
    nameAr: 'سوبر ماركت وبقالة',
    shortAr: 'سوبر ماركت وبقالة',
    colorNameAr: 'زمردي مصرفي M3',
    hex: '#006C4C',
    onDarkHex: '#6DD58C',
    m3Primary: '#006C4C',
    m3PrimaryContainer: '#D3F8E7',
    m3OnPrimaryContainer: '#002114',
    m3DarkPrimary: '#6DD58C',
    m3DarkPrimaryContainer: '#0A4D36',
    dot: '#006C4C',
    bg: 'bg-emerald-700',
    bgSoft: 'bg-emerald-50 dark:bg-emerald-950/35',
    border: 'border-emerald-200 dark:border-emerald-800/60',
    text: 'text-emerald-700 dark:text-emerald-300',
    icon: 'MKT',
    reasonAr: 'باركود سريع وميزان إلكتروني ومخازن وتواريخ',
  },
  retail_fashion: {
    key: 'retail_fashion',
    activityMode: 'retail_fashion',
    code: 'FAS',
    nameAr: 'محل ملابس وأحذية',
    shortAr: 'ملابس وأحذية',
    colorNameAr: 'أرجواني أزياء M3',
    hex: '#5E35B1',
    onDarkHex: '#C4B5FD',
    m3Primary: '#5E35B1',
    m3PrimaryContainer: '#EAE0FF',
    m3OnPrimaryContainer: '#21005D',
    m3DarkPrimary: '#C4B5FD',
    m3DarkPrimaryContainer: '#472195',
    dot: '#5E35B1',
    bg: 'bg-violet-700',
    bgSoft: 'bg-violet-50 dark:bg-violet-950/35',
    border: 'border-violet-200 dark:border-violet-800/60',
    text: 'text-violet-700 dark:text-violet-300',
    icon: 'FAS',
    reasonAr: 'مقاسات وألوان وموديلات وبون هدايا',
  },
  gym_fitness: {
    key: 'gym_fitness',
    activityMode: 'gym_fitness',
    code: 'GYM',
    nameAr: 'جيم ونادي صحي',
    shortAr: 'جيم ونادي صحي',
    colorNameAr: 'أخضر حيوي M3',
    hex: '#146C2E',
    onDarkHex: '#86EFAC',
    m3Primary: '#146C2E',
    m3PrimaryContainer: '#D4F5DC',
    m3OnPrimaryContainer: '#002109',
    m3DarkPrimary: '#86EFAC',
    m3DarkPrimaryContainer: '#0D5324',
    dot: '#146C2E',
    bg: 'bg-green-700',
    bgSoft: 'bg-green-50 dark:bg-green-950/35',
    border: 'border-green-200 dark:border-green-800/60',
    text: 'text-green-700 dark:text-green-300',
    icon: 'GYM',
    reasonAr: 'بوابة حضور واشتراكات وتدريب ومكملات',
  },
  general_commercial: {
    key: 'general_commercial',
    activityMode: 'general_commercial',
    code: 'GCM',
    nameAr: 'تجاري عام وتجزئة',
    shortAr: 'تجاري عام وتجزئة',
    colorNameAr: 'نيلي تجزئة M3',
    hex: '#4338CA',
    onDarkHex: '#A5B4FC',
    m3Primary: '#4338CA',
    m3PrimaryContainer: '#E0E7FF',
    m3OnPrimaryContainer: '#1E1B4B',
    m3DarkPrimary: '#A5B4FC',
    m3DarkPrimaryContainer: '#3730A3',
    dot: '#4338CA',
    bg: 'bg-indigo-700',
    bgSoft: 'bg-indigo-50 dark:bg-indigo-950/35',
    border: 'border-indigo-200 dark:border-indigo-800/60',
    text: 'text-indigo-700 dark:text-indigo-300',
    icon: 'GCM',
    reasonAr: 'أجهزة منزلية وأدوات مطبخ وعدد وتجزئة عامة',
  },
  electrical_hardware: {
    key: 'electrical_hardware',
    activityMode: 'electrical_hardware',
    code: 'ELC',
    nameAr: 'أدوات كهربائية وعدد',
    shortAr: 'أدوات كهربائية وعدد',
    colorNameAr: 'كوبالت هندسي M3',
    hex: '#1B56B8',
    onDarkHex: '#93C5FD',
    m3Primary: '#1B56B8',
    m3PrimaryContainer: '#D8E2FF',
    m3OnPrimaryContainer: '#001A41',
    m3DarkPrimary: '#93C5FD',
    m3DarkPrimaryContainer: '#0F4094',
    dot: '#1B56B8',
    bg: 'bg-blue-700',
    bgSoft: 'bg-blue-50 dark:bg-blue-950/35',
    border: 'border-blue-200 dark:border-blue-800/60',
    text: 'text-blue-700 dark:text-blue-300',
    icon: 'ELC',
    reasonAr: 'كابلات بالمتر وقطع وضمان وخصم فنيين',
  },
  bookstore_stationary: {
    key: 'bookstore_stationary',
    activityMode: 'bookstore_stationary',
    code: 'BKS',
    nameAr: 'مكتبة وطباعة',
    shortAr: 'مكتبة وطباعة',
    colorNameAr: 'تيل مكتبي M3',
    hex: '#00677F',
    onDarkHex: '#67E8F9',
    m3Primary: '#00677F',
    m3PrimaryContainer: '#CEECFA',
    m3OnPrimaryContainer: '#001F28',
    m3DarkPrimary: '#67E8F9',
    m3DarkPrimaryContainer: '#004E62',
    dot: '#00677F',
    bg: 'bg-cyan-700',
    bgSoft: 'bg-cyan-50 dark:bg-cyan-950/35',
    border: 'border-cyan-200 dark:border-cyan-800/60',
    text: 'text-cyan-700 dark:text-cyan-300',
    icon: 'BKS',
    reasonAr: 'طباعة وتصوير وتغليف وأدوات مكتبية',
  },
  perfumery: {
    key: 'perfumery',
    activityMode: 'perfumery',
    code: 'PRF',
    nameAr: 'برفانات وعطور تركيب',
    shortAr: 'برفانات وعطور تركيب',
    colorNameAr: 'عود بنفسجي M3',
    hex: '#7329B4',
    onDarkHex: '#D8B4FE',
    m3Primary: '#7329B4',
    m3PrimaryContainer: '#F2DAFF',
    m3OnPrimaryContainer: '#2B0052',
    m3DarkPrimary: '#D8B4FE',
    m3DarkPrimaryContainer: '#5A1E94',
    dot: '#7329B4',
    bg: 'bg-purple-700',
    bgSoft: 'bg-purple-50 dark:bg-purple-950/35',
    border: 'border-purple-200 dark:border-purple-800/60',
    text: 'text-purple-700 dark:text-purple-300',
    icon: 'PRF',
    reasonAr: 'تركيب بالجرام وأرشيف خلطات وبخور',
  },
  produce_market: {
    key: 'produce_market',
    activityMode: 'produce_market',
    code: 'VEG',
    nameAr: 'خضار وفاكهة',
    shortAr: 'خضار وفاكهة',
    colorNameAr: 'أخضر زراعي M3',
    hex: '#157F3D',
    onDarkHex: '#4ADE80',
    m3Primary: '#157F3D',
    m3PrimaryContainer: '#D3F6DD',
    m3OnPrimaryContainer: '#00210B',
    m3DarkPrimary: '#4ADE80',
    m3DarkPrimaryContainer: '#0B5528',
    dot: '#157F3D',
    bg: 'bg-green-700',
    bgSoft: 'bg-green-50 dark:bg-green-950/35',
    border: 'border-green-200 dark:border-green-800/60',
    text: 'text-green-700 dark:text-green-300',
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
    colorNameAr: 'فحمي معدني M3',
    hex: '#334155',
    onDarkHex: '#CBD5E1',
    m3Primary: '#334155',
    m3PrimaryContainer: '#DCE3ED',
    m3OnPrimaryContainer: '#0F172A',
    m3DarkPrimary: '#CBD5E1',
    m3DarkPrimaryContainer: '#334155',
    dot: '#334155',
    bg: 'bg-slate-700',
    bgSoft: 'bg-slate-100 dark:bg-slate-800/50',
    border: 'border-slate-300 dark:border-slate-700',
    text: 'text-slate-700 dark:text-slate-200',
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
    colorNameAr: 'روز تجميلي M3',
    hex: '#AD1857',
    onDarkHex: '#F9A8D4',
    m3Primary: '#AD1857',
    m3PrimaryContainer: '#FFD9E3',
    m3OnPrimaryContainer: '#3D001C',
    m3DarkPrimary: '#F9A8D4',
    m3DarkPrimaryContainer: '#77123E',
    dot: '#AD1857',
    bg: 'bg-pink-700',
    bgSoft: 'bg-pink-50 dark:bg-pink-950/35',
    border: 'border-pink-200 dark:border-pink-800/60',
    text: 'text-pink-700 dark:text-pink-300',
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
