import React from 'react';
import { BusinessActivityMode, SoftwareBrandId } from '../types';

export interface SoftwareBrandInfo {
  id: SoftwareBrandId;
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  badgeText: string;
}

export const SOFTWARE_BRANDS: SoftwareBrandInfo[] = [
  {
    id: 'bunni_pro',
    nameAr: 'حِسبة | كل شغلك محسوب',
    nameEn: 'HESBA SMART POS & ERP',
    taglineAr: 'كل شغلك محسوب — للمطاعم، الكافيهات، السوبر ماركت، ومحلات الملابس',
    badgeText: 'متعدد الأنشطة التجارية',
  },
  {
    id: 'tahna_fengan',
    nameAr: 'حِسبة للمطاعم والكافيهات',
    nameEn: 'HESBA RESTAURANT & CAFE ERP',
    taglineAr: 'كل شغلك محسوب — الكاشير والصالة والمطبخ والدليفري',
    badgeText: 'للمطاعم والكافيهات',
  },
  {
    id: 'barista_mill',
    nameAr: 'حِسبة للسوبر ماركت والهايبر',
    nameEn: 'HESBA SUPERMARKET & HYPER POS',
    taglineAr: 'كل شغلك محسوب — الباركود والميزان والمخازن والصلاحية',
    badgeText: 'للسوبر ماركت والهايبر',
  },
  {
    id: 'royal_bunn',
    nameAr: 'حِسبة لمحلات الملابس والأزياء',
    nameEn: 'HESBA FASHION & RETAIL POS',
    taglineAr: 'كل شغلك محسوب — الموديلات والمقاسات والألوان والاستبدال',
    badgeText: 'لمحلات الملابس والأحذية',
  },
];

export interface BusinessModeOption {
  id: BusinessActivityMode;
  titleAr: string;
  shortTitleAr: string;
  subtitleAr: string;
  badgeColor: string;
  themeNameAr: string;
  primaryHex: string;
  secondaryHex: string;
  canvasHex: string;
  tintHex: string;
  borderHex: string;
  textHex: string;
}

export const BUSINESS_ACTIVITY_MODES: BusinessModeOption[] = [
  {
    id: 'restaurant_cafe',
    titleAr: 'مطعم ومشويات وتيك أواي',
    shortTitleAr: 'مطعم ومشويات',
    subtitleAr: 'صالة وطاولات، شاشة مطبخ KDS، تيك أواي ودليفري وريسبي تصنيع',
    badgeColor: 'amber',
    themeNameAr: 'مطعم ومشويات (تيركواز وأمبر)',
    primaryHex: '#0F4C5C',
    secondaryHex: '#D9532F',
    canvasHex: '#F8FAFC',
    tintHex: '#F0FDFA',
    borderHex: '#99F6E4',
    textHex: '#0F4C5C',
  },
  {
    id: 'cafe_only',
    titleAr: 'كافيه ومحمصة بن وإسبريسو',
    shortTitleAr: 'كافيه ومحمصة بن',
    subtitleAr: 'مشروبات ساخنة وباردة، بن محمص بالوزن ودرجات الطحن، صالة قعدة، وتيك أواي',
    badgeColor: 'amber',
    themeNameAr: 'كافيه ومحمصة بن (برونز وكراميل)',
    primaryHex: '#6B3E26',
    secondaryHex: '#D97706',
    canvasHex: '#FAF8F5',
    tintHex: '#FEF3C7',
    borderHex: '#FDE68A',
    textHex: '#6B3E26',
  },
  {
    id: 'patisserie_sweets',
    titleAr: 'حلواني وباتيسري (شرقي، غربي، وتورت)',
    shortTitleAr: 'حلواني وباتيسري وتورت',
    subtitleAr:
      'شرقي بالوزن والصاج مع خصم الفارغ، علب مشكل، حجز تورت مناسبات وتأمين الاستاندات، وتدوير الكسر وآيس كريم',
    badgeColor: 'amber',
    themeNameAr: 'حلواني ملكي (ذهبي فستقي وكراميل)',
    primaryHex: '#9A3412',
    secondaryHex: '#D97706',
    canvasHex: '#FFFDF9',
    tintHex: '#FEF3C7',
    borderHex: '#FCD34D',
    textHex: '#9A3412',
  },
  {
    id: 'coffee_mill_only',
    titleAr: 'مخبوزات وبيكري وفرن معجنات طازجة',
    shortTitleAr: 'مخبوزات وبيكري وفرن',
    subtitleAr: 'مخبوزات طازجة، كرواسون وباتيه، فطائر وبيتزا فرن، فينو وتوست، ساليزون ونواعم بالوزن والقطعة',
    badgeColor: 'amber',
    themeNameAr: 'مخبوزات وبيكري (ذهبي مخبوز وعنبري)',
    primaryHex: '#92400E',
    secondaryHex: '#D97706',
    canvasHex: '#FBF9F5',
    tintHex: '#FEF3C7',
    borderHex: '#FCD34D',
    textHex: '#92400E',
  },
  {
    id: 'supermarket',
    titleAr: 'سوبر ماركت وبقالة وهايبر',
    shortTitleAr: 'سوبر ماركت',
    subtitleAr: 'بيع سريع بالباركود، ميزان إلكتروني، تواريخ صلاحية، ومخازن',
    badgeColor: 'sky',
    themeNameAr: 'سوبر ماركت (أزرق ملكي وسماوي)',
    primaryHex: '#0369A1',
    secondaryHex: '#0284C7',
    canvasHex: '#F8FAFC',
    tintHex: '#E0F2FE',
    borderHex: '#BAE6FD',
    textHex: '#0369A1',
  },
  {
    id: 'retail_fashion',
    titleAr: 'محل ملابس وأحذية وأزياء',
    shortTitleAr: 'محل ملابس وأزياء',
    subtitleAr: 'موديلات بالمقاس واللون، طباعة باركود، تبديل خلال 14 يوم، وبون هدايا',
    badgeColor: 'purple',
    themeNameAr: 'ملابس وأزياء (بنفسجي ملكي)',
    primaryHex: '#5B21B6',
    secondaryHex: '#7C3AED',
    canvasHex: '#FAF7FF',
    tintHex: '#F3E8FF',
    borderHex: '#DDD6FE',
    textHex: '#5B21B6',
  },
  {
    id: 'gym_fitness',
    titleAr: 'جيم ونادي صحي واشتراكات',
    shortTitleAr: 'جيم ونادي صحي',
    subtitleAr: 'بوابة حضور ذكية، رادار واتساب لانتهاء الاشتراكات، تجميد Freeze، وتدريب PT ومكملات',
    badgeColor: 'emerald',
    themeNameAr: 'جيم ونادي صحي (أخضر رياضي وذهبي)',
    primaryHex: '#047857',
    secondaryHex: '#10B981',
    canvasHex: '#F4FBF8',
    tintHex: '#D1FAE5',
    borderHex: '#6EE7B7',
    textHex: '#065F46',
  },
  {
    id: 'electrical_hardware',
    titleAr: 'معرض أدوات كهربائية وعدد',
    shortTitleAr: 'أدوات كهربائية وعدد',
    subtitleAr: 'بيع الكابلات والخراطيم بالمتر واللفة، شهادة ضمان مطبوعة على البون، وخصم الفنيين والمقاولين',
    badgeColor: 'amber',
    themeNameAr: 'أدوات كهربائية (برتقالي نحاسي هندسي)',
    primaryHex: '#C2410C',
    secondaryHex: '#EA580C',
    canvasHex: '#FFFBF7',
    tintHex: '#FFEDD5',
    borderHex: '#FDBA74',
    textHex: '#C2410C',
  },
  {
    id: 'bookstore_stationary',
    titleAr: 'مكتبة وأدوات مكتبية وطباعة',
    shortTitleAr: 'مكتبة وطباعة وتصوير',
    subtitleAr: 'حاسبة تصوير وطباعة ليزر وتغليف حلزوني فورية، بيع كتب دراسية وكشاكيل وأدوات هندسية',
    badgeColor: 'teal',
    themeNameAr: 'مكتبة وطباعة (ياقوتي أكاديمي)',
    primaryHex: '#0E7490',
    secondaryHex: '#0284C7',
    canvasHex: '#F8FAFC',
    tintHex: '#CFFAFE',
    borderHex: '#67E8F9',
    textHex: '#0E7490',
  },
  {
    id: 'perfumery',
    titleAr: 'محل برفانات وعطور تركيب وبخور',
    shortTitleAr: 'برفانات وعطور تركيب',
    subtitleAr: 'حاسبة تركيب الزجاجات بالجرام والمللي والتركيز، أرشيف خلطات العملاء، وعطور وبخور',
    badgeColor: 'rose',
    themeNameAr: 'برفانات وعطور (عنابي عود وذهبي)',
    primaryHex: '#9D174D',
    secondaryHex: '#BE185D',
    canvasHex: '#FDF7F9',
    tintHex: '#FCE7F3',
    borderHex: '#F9A8D4',
    textHex: '#9D174D',
  },
  {
    id: 'produce_market',
    titleAr: 'محل خضار وفاكهة وطازج وأوزان',
    shortTitleAr: 'خضار وفاكهة وطازج',
    subtitleAr: 'ميزان إلكتروني وكسور الكيلو، تسعير البورصة اليومي، خضار مجهز ومقطع، وحساب الفرز والهالك',
    badgeColor: 'emerald',
    themeNameAr: 'خضار وفاكهة (أخضر بستاني طازج)',
    primaryHex: '#15803D',
    secondaryHex: '#16A34A',
    canvasHex: '#F6FBF7',
    tintHex: '#DCFCE7',
    borderHex: '#86EFAC',
    textHex: '#15803D',
  },
  {
    id: 'beauty_salon',
    titleAr: 'كوافير حريمي ورجالي وبيوتي سنتر',
    shortTitleAr: 'كوافير وبيوتي سنتر',
    subtitleAr: 'حجز مواعيد وعرائس بالعربون، حساب عمولة كل متخصص/حلاق تلقائياً، باقات عناية، وبيع مستحضرات',
    badgeColor: 'rose',
    themeNameAr: 'كوافير وبيوتي سنتر (وردي ملكي وذهبي)',
    primaryHex: '#BE185D',
    secondaryHex: '#DB2777',
    canvasHex: '#FDF6F9',
    tintHex: '#FCE7F3',
    borderHex: '#F472B6',
    textHex: '#BE185D',
  },
];

export const getActivityThemeConfig = (mode?: BusinessActivityMode): BusinessModeOption => {
  if (mode === 'general_commercial') {
    return (
      BUSINESS_ACTIVITY_MODES.find((m) => m.id === 'gym_fitness') ||
      BUSINESS_ACTIVITY_MODES[0]
    );
  }
  return (
    BUSINESS_ACTIVITY_MODES.find((m) => m.id === mode) || BUSINESS_ACTIVITY_MODES[0]
  );
};

interface AppLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  theme?: 'crimson' | 'dark' | 'white' | 'thermal';
  className?: string;
}

/**
 * Official «حِسبة — كل شغلك محسوب» Brand Logo
 * Sleek geometric emblem + crisp Arabic wordmark lockup that adapts to each Activity's theme
 */
export const AppLogo: React.FC<AppLogoProps> = ({
  size = 'md',
  theme = 'crimson',
  className = '',
}) => {
  const containerClasses =
    size === 'sm'
      ? 'h-9 px-2.5 gap-2 rounded-xl'
      : size === 'lg'
      ? 'h-14 px-4 gap-3 rounded-2xl'
      : size === 'xl'
      ? 'h-20 px-6 gap-3.5 rounded-3xl'
      : 'h-11 px-3.5 gap-2.5 rounded-xl';

  const iconBoxSize =
    size === 'sm'
      ? 'h-6 w-6 rounded-lg text-xs'
      : size === 'lg'
      ? 'h-9 w-9 rounded-xl text-base'
      : size === 'xl'
      ? 'h-12 w-12 rounded-2xl text-xl'
      : 'h-7 w-7 rounded-lg text-sm';

  const wordmarkSize =
    size === 'sm'
      ? 'text-[16px]'
      : size === 'lg'
      ? 'text-[22px]'
      : size === 'xl'
      ? 'text-[30px]'
      : 'text-[18px]';

  const subTagSize =
    size === 'sm'
      ? 'text-[8px]'
      : size === 'lg'
      ? 'text-[10px]'
      : size === 'xl'
      ? 'text-[12px]'
      : 'text-[9px]';

  const isWhiteSurface = theme === 'white' || theme === 'thermal';

  return (
    <div
      className={`hesba-logo-badge hesba-theme-${theme} relative inline-flex items-center justify-center shrink-0 select-none overflow-hidden ${containerClasses} ${className}`}
      title="حِسبة — نظام نقاط البيع والإدارة المتكاملة"
      dir="rtl"
    >
      {/* Geometric Brand Emblem */}
      <div
        style={
          isWhiteSurface
            ? {
                backgroundColor:
                  theme === 'thermal' ? '#000000' : 'var(--hesba-primary, #0F4C5C)',
                color: '#FFFFFF',
              }
            : {
                backgroundColor: 'rgba(255, 255, 255, 0.18)',
                color: '#FFFFFF',
                border: '1px solid rgba(255, 255, 255, 0.3)',
              }
        }
        className={`flex items-center justify-center shrink-0 font-black leading-none shadow-2xs ${iconBoxSize}`}
      >
        <span>ح</span>
      </div>

      {/* Crisp Typography Lockup */}
      <div className="flex flex-col items-start justify-center leading-none">
        <div className="flex items-center gap-1 leading-none">
          <span
            className={`hesba-main-word ${wordmarkSize} font-black tracking-tight leading-none`}
          >
            حِسبة
          </span>
          <span
            style={{
              backgroundColor:
                theme === 'thermal'
                  ? '#000000'
                  : isWhiteSurface
                  ? 'var(--hesba-secondary, #159A9C)'
                  : '#FBBF24',
            }}
            className="h-1.5 w-1.5 rounded-full shrink-0"
          />
        </div>
        <span
          className={`hesba-sub-word ${subTagSize} font-bold leading-none whitespace-nowrap mt-1 opacity-90`}
        >
          {size === 'sm' ? 'POS & ERP' : 'كل شغلك محسوب'}
        </span>
      </div>
    </div>
  );
};
