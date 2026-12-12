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
    badgeColor: 'cyan',
    themeNameAr: 'مطعم ومشويات وتيك أواي',
    primaryHex: '#0082DF',
    secondaryHex: '#006BB8',
    canvasHex: '#F6F7F8',
    tintHex: '#E0F2FE',
    borderHex: '#BAE6FD',
    textHex: '#063654',
  },
  {
    id: 'cafe_only',
    titleAr: 'كافيه ومحمصة بن وإسبريسو',
    shortTitleAr: 'كافيه ومحمصة بن',
    subtitleAr: 'مشروبات ساخنة وباردة، بن محمص بالوزن ودرجات الطحن، صالة قعدة، وتيك أواي',
    badgeColor: 'cyan',
    themeNameAr: 'كافيه ومحمصة بن وإسبريسو',
    primaryHex: '#0082DF',
    secondaryHex: '#006BB8',
    canvasHex: '#F6F7F8',
    tintHex: '#E0F2FE',
    borderHex: '#BAE6FD',
    textHex: '#063654',
  },
  {
    id: 'patisserie_sweets',
    titleAr: 'حلواني وباتيسري (شرقي، غربي، وتورت)',
    shortTitleAr: 'حلواني وباتيسري وتورت',
    subtitleAr:
      'شرقي بالوزن والصاج مع خصم الفارغ، علب مشكل، حجز تورت مناسبات وتأمين الاستاندات، وتدوير الكسر وآيس كريم',
    badgeColor: 'cyan',
    themeNameAr: 'حلواني وباتيسري وتورت',
    primaryHex: '#0082DF',
    secondaryHex: '#006BB8',
    canvasHex: '#F6F7F8',
    tintHex: '#E0F2FE',
    borderHex: '#BAE6FD',
    textHex: '#063654',
  },
  {
    id: 'coffee_mill_only',
    titleAr: 'مخبوزات وبيكري وفرن معجنات طازجة',
    shortTitleAr: 'مخبوزات وبيكري وفرن',
    subtitleAr: 'مخبوزات طازجة، كرواسون وباتيه، فطائر وبيتزا فرن، فينو وتوست، ساليزون ونواعم بالوزن والقطعة',
    badgeColor: 'cyan',
    themeNameAr: 'مخبوزات وبيكري ومعجنات',
    primaryHex: '#0082DF',
    secondaryHex: '#006BB8',
    canvasHex: '#F6F7F8',
    tintHex: '#E0F2FE',
    borderHex: '#BAE6FD',
    textHex: '#063654',
  },
  {
    id: 'supermarket',
    titleAr: 'سوبر ماركت وبقالة وهايبر',
    shortTitleAr: 'سوبر ماركت',
    subtitleAr: 'بيع سريع بالباركود، ميزان إلكتروني، تواريخ صلاحية، ومخازن',
    badgeColor: 'cyan',
    themeNameAr: 'سوبر ماركت وهايبر ماركت',
    primaryHex: '#0082DF',
    secondaryHex: '#006BB8',
    canvasHex: '#F6F7F8',
    tintHex: '#E0F2FE',
    borderHex: '#BAE6FD',
    textHex: '#063654',
  },
  {
    id: 'retail_fashion',
    titleAr: 'محل ملابس وأحذية وأزياء',
    shortTitleAr: 'ملابس وأزياء',
    subtitleAr: 'موديلات بالمقاس واللون، طباعة باركود، تبديل خلال 14 يوم، وبون هدايا',
    badgeColor: 'cyan',
    themeNameAr: 'ملابس وأحذية وأزياء',
    primaryHex: '#0082DF',
    secondaryHex: '#006BB8',
    canvasHex: '#F6F7F8',
    tintHex: '#E0F2FE',
    borderHex: '#BAE6FD',
    textHex: '#063654',
  },
  {
    id: 'gym_fitness',
    titleAr: 'جيم ونادي صحي واشتراكات',
    shortTitleAr: 'جيم ونادي صحي',
    subtitleAr: 'بوابة حضور ذكية، رادار واتساب لانتهاء الاشتراكات، تجميد Freeze، وتدريب PT ومكملات',
    badgeColor: 'cyan',
    themeNameAr: 'جيم ونادي صحي واشتراكات',
    primaryHex: '#0082DF',
    secondaryHex: '#006BB8',
    canvasHex: '#F6F7F8',
    tintHex: '#E0F2FE',
    borderHex: '#BAE6FD',
    textHex: '#063654',
  },
  {
    id: 'electrical_hardware',
    titleAr: 'معرض أدوات كهربائية وعدد',
    shortTitleAr: 'أدوات كهربائية وعدد',
    subtitleAr: 'بيع الكابلات والخراطيم بالمتر واللفة، شهادة ضمان مطبوعة على البون، وخصم الفنيين والمقاولين',
    badgeColor: 'cyan',
    themeNameAr: 'أدوات كهربائية وعدد وسباكة',
    primaryHex: '#0082DF',
    secondaryHex: '#006BB8',
    canvasHex: '#F6F7F8',
    tintHex: '#E0F2FE',
    borderHex: '#BAE6FD',
    textHex: '#063654',
  },
  {
    id: 'bookstore_stationary',
    titleAr: 'مكتبة وأدوات مكتبية وطباعة',
    shortTitleAr: 'مكتبة وطباعة وتصوير',
    subtitleAr: 'حاسبة تصوير وطباعة ليزر وتغليف حلزوني فورية، بيع كتب دراسية وكشاكيل وأدوات هندسية',
    badgeColor: 'cyan',
    themeNameAr: 'مكتبة وطباعة وتصوير',
    primaryHex: '#0082DF',
    secondaryHex: '#006BB8',
    canvasHex: '#F6F7F8',
    tintHex: '#E0F2FE',
    borderHex: '#BAE6FD',
    textHex: '#063654',
  },
  {
    id: 'perfumery',
    titleAr: 'محل برفانات وعطور تركيب وبخور',
    shortTitleAr: 'برفانات وعطور تركيب',
    subtitleAr: 'حاسبة تركيب الزجاجات بالجرام والمللي والتركيز، أرشيف خلطات العملاء، وعطور وبخور',
    badgeColor: 'cyan',
    themeNameAr: 'برفانات وعطور تركيب وبخور',
    primaryHex: '#0082DF',
    secondaryHex: '#006BB8',
    canvasHex: '#F6F7F8',
    tintHex: '#E0F2FE',
    borderHex: '#BAE6FD',
    textHex: '#063654',
  },
  {
    id: 'produce_market',
    titleAr: 'محل خضار وفاكهة وطازج وأوزان',
    shortTitleAr: 'خضار وفاكهة وطازج',
    subtitleAr: 'ميزان إلكتروني وكسور الكيلو، تسعير البورصة اليومي، خضار مجهز ومقطع، وحساب الفرز والهالك',
    badgeColor: 'cyan',
    themeNameAr: 'خضار وفاكهة وطازج وميزان',
    primaryHex: '#0082DF',
    secondaryHex: '#006BB8',
    canvasHex: '#F6F7F8',
    tintHex: '#E0F2FE',
    borderHex: '#BAE6FD',
    textHex: '#063654',
  },
  {
    id: 'beauty_salon',
    titleAr: 'كوافير حريمي ورجالي وبيوتي سنتر',
    shortTitleAr: 'كوافير وبيوتي سنتر',
    subtitleAr: 'حجز مواعيد وعرائس بالعربون، حساب عمولة كل متخصص/حلاق تلقائياً، باقات عناية، وبيع مستحضرات',
    badgeColor: 'cyan',
    themeNameAr: 'كوافير وصالون وبيوتي سنتر',
    primaryHex: '#0082DF',
    secondaryHex: '#006BB8',
    canvasHex: '#F6F7F8',
    tintHex: '#E0F2FE',
    borderHex: '#BAE6FD',
    textHex: '#063654',
  },
  {
    id: 'general_commercial',
    titleAr: 'تجاري عام وتجزئة عامة',
    shortTitleAr: 'تجاري عام وتجزئة',
    subtitleAr: 'أجهزة منزلية وأدوات مطبخ وعدد ومستلزمات منزلية، بيع بالباركود وضمان وكيل',
    badgeColor: 'cyan',
    themeNameAr: 'تجاري عام وتجزئة عامة',
    primaryHex: '#0082DF',
    secondaryHex: '#006BB8',
    canvasHex: '#F6F7F8',
    tintHex: '#E0F2FE',
    borderHex: '#BAE6FD',
    textHex: '#063654',
  },
];

export const getActivityThemeConfig = (mode?: BusinessActivityMode): BusinessModeOption => {
  return (
    BUSINESS_ACTIVITY_MODES.find((m) => m.id === mode) || BUSINESS_ACTIVITY_MODES[0]
  );
};

interface AppLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  theme?: 'crimson' | 'dark' | 'obsidian' | 'white' | 'thermal';
  className?: string;
}

/**
 * Official «حِسبة — كل شغلك محسوب» Architectural Brand Mark
 */
export const AppLogo: React.FC<AppLogoProps> = ({
  size = 'md',
  theme = 'obsidian',
  className = '',
}) => {
  const containerClasses =
    size === 'sm'
      ? 'h-9 px-2.5 gap-2 rounded-lg'
      : size === 'lg'
      ? 'h-13 px-3.5 gap-2.5 rounded-xl'
      : size === 'xl'
      ? 'h-16 px-5 gap-3 rounded-xl'
      : 'h-10 px-3 gap-2.5 rounded-lg';

  const iconBoxSize =
    size === 'sm'
      ? 'h-6 w-6 rounded-md text-xs'
      : size === 'lg'
      ? 'h-8 w-8 rounded-lg text-base'
      : size === 'xl'
      ? 'h-10 w-10 rounded-lg text-lg'
      : 'h-7 w-7 rounded-md text-sm';

  const wordmarkSize =
    size === 'sm'
      ? 'text-[15px]'
      : size === 'lg'
      ? 'text-[20px]'
      : size === 'xl'
      ? 'text-[26px]'
      : 'text-[17px]';

  const subTagSize =
    size === 'sm'
      ? 'text-[8.5px]'
      : size === 'lg'
      ? 'text-[10px]'
      : size === 'xl'
      ? 'text-[11px]'
      : 'text-[9px]';

  const isWhiteSurface = theme === 'white' || theme === 'thermal';
  // v2 Brand Mark: حرف ح بضربة واحدة + حبة الكسرة الكهرمانية (#E8B04B)
  const markStroke = theme === 'thermal' ? '#FFFFFF' : '#FFFFFF';

  return (
    <div
      className={`hesba-logo-badge hesba-theme-${theme} relative inline-flex items-center justify-center shrink-0 select-none overflow-hidden ${containerClasses} ${className}`}
      title="حِسبة — كل شغلك محسوب"
      dir="rtl"
    >
      {/* Geometric Ledger Emblem */}
      <div
        style={
          theme === 'thermal'
            ? { backgroundColor: '#000000', color: '#FFFFFF' }
            : isWhiteSurface
            ? { backgroundColor: 'var(--md-sys-color-primary, #0082DF)', color: '#FFFFFF' }
            : {
                backgroundColor: 'color-mix(in srgb, var(--md-sys-color-on-primary) 14%, transparent)',
                color: 'var(--md-sys-color-on-primary, #FFFFFF)',
              }
        }
        className={`flex items-center justify-center shrink-0 font-bold leading-none ${iconBoxSize}`}
      >
        <svg
          viewBox="0 0 120 126"
          aria-hidden="true"
          style={{ height: '72%', width: 'auto', display: 'block' }}
        >
          {theme === 'thermal' ? (
            <circle
              cx="50"
              cy="30"
              r="10"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="7"
            />
          ) : (
            <circle cx="50" cy="30" r="10" fill={isWhiteSurface ? '#22D3EE' : 'var(--md-sys-color-on-primary, #FFFFFF)'} />
          )}
          <path
            d="M90 42 C62 32 40 50 44 74 C48 96 74 104 92 94 C100 89 102 78 97 72 M97 72 C84 94 56 106 30 101"
            fill="none"
            stroke={isWhiteSurface ? '#FFFFFF' : 'var(--md-sys-color-on-primary, #FFFFFF)'}
            strokeWidth="11"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Crisp Typographic Lockup */}
      <div className="flex flex-col items-start justify-center leading-none">
        <div className="flex items-center gap-1.5 leading-none">
          <span
            className={`hesba-main-word ${wordmarkSize} font-bold tracking-tight leading-none`}
          >
            حِسبة
          </span>
          <span
            style={{
              backgroundColor:
                theme === 'thermal' ? '#000000' : 'var(--hesba-bean, #E8B04B)',
            }}
            className="h-1.5 w-1.5 rounded-full shrink-0"
          />
        </div>
        <span
          className={`hesba-sub-word ${subTagSize} font-semibold leading-none whitespace-nowrap mt-1`}
        >
          {size === 'sm' ? 'POS · ERP' : 'كل شغلك محسوب'}
        </span>
      </div>
    </div>
  );
};
