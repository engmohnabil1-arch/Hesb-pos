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
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradLightId = `hesba-ha-light-${uid}`;
  const gradDarkId = `hesba-ha-dark-${uid}`;

  const containerClasses =
    size === 'sm'
      ? 'h-9 px-2 gap-2 rounded-lg'
      : size === 'lg'
      ? 'h-13 px-3 gap-2.5 rounded-xl'
      : size === 'xl'
      ? 'h-16 px-4 gap-3 rounded-xl'
      : 'h-10 px-2.5 gap-2.5 rounded-lg';

  const iconBoxSize =
    size === 'sm'
      ? 'h-7 w-7 rounded-md'
      : size === 'lg'
      ? 'h-10 w-10 rounded-lg'
      : size === 'xl'
      ? 'h-12 w-12 rounded-xl'
      : 'h-8 w-8 rounded-md';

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

  const isThermal = theme === 'thermal';
  const isWhiteSurface = theme === 'white';

  return (
    <div
      className={`hesba-logo-badge hesba-theme-${theme} relative inline-flex items-center justify-center shrink-0 select-none overflow-hidden ${containerClasses} ${className}`}
      title="حِسبة — كل شغلك محسوب"
      dir="rtl"
    >
      {/* Refined «حِسبة HESBA» Vector Emblem: POS Dashboard + Sculpted ح Growth Arrow */}
      <div
        className={`flex items-center justify-center shrink-0 overflow-hidden ${iconBoxSize}`}
      >
        {isThermal ? (
          <svg
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
            className="w-full h-full block"
          >
            <rect
              x="3"
              y="3"
              width="58"
              height="58"
              rx="13"
              fill="#FFFFFF"
              stroke="#000000"
              strokeWidth="3"
            />
            <rect
              x="14"
              y="11"
              width="36"
              height="25"
              rx="5"
              fill="#FFFFFF"
              stroke="#000000"
              strokeWidth="3"
            />
            <path
              d="M17 25C24 22 30 23 35 25C23 29 18 37 21 45C23.5 51 32 51 39 45L43 41L46 44L53 34"
              stroke="#000000"
              strokeWidth="5.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M46.5 34H53V40.5"
              stroke="#000000"
              strokeWidth="4.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : isWhiteSurface ? (
          <svg
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
            className="w-full h-full block"
          >
            <defs>
              <linearGradient
                id={gradLightId}
                x1="15"
                y1="24"
                x2="52"
                y2="48"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#005EB8" />
                <stop offset="0.55" stopColor="#0082DF" />
                <stop offset="1" stopColor="#22D3EE" />
              </linearGradient>
            </defs>
            <rect
              x="3"
              y="3"
              width="58"
              height="58"
              rx="14"
              className="fill-[#FFFFFF] dark:fill-[#0F1722] stroke-[#E2E6EA] dark:stroke-[#22D3EE]/45"
              strokeWidth="2"
            />
            <rect
              x="15"
              y="11"
              width="35"
              height="25"
              rx="5"
              className="fill-[#F0F8FF] dark:fill-[#111822] stroke-[#0B1118] dark:stroke-[#9CB0C2]"
              strokeWidth="2.6"
            />
            <path
              d="M15 16C15 13.2 17.2 11 20 11H45C47.8 11 50 13.2 50 16V18.5H15V16Z"
              className="fill-[#0B1118] dark:fill-[#1E293B]"
            />
            <circle cx="19.5" cy="14.7" r="1.2" fill="#22D3EE" />
            <circle cx="23.2" cy="14.7" r="1.2" fill="#22D3EE" />
            <rect
              x="32"
              y="21.5"
              width="13"
              height="10.5"
              rx="2"
              className="fill-[#E0F2FE] dark:fill-[#0F3242] stroke-[#0082DF] dark:stroke-[#22D3EE]"
              strokeWidth="1.2"
            />
            <path
              d="M35.5 29.8V26.8M38.5 29.8V25M41.5 29.8V23.5"
              className="stroke-[#0082DF] dark:stroke-[#22D3EE]"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M17 25C24 22 30 23 35 25C23 29 18 37 21 45C23.5 51 32 51 39 45L43 41L46 44L51.2 36.3"
              stroke={`url(#${gradLightId})`}
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M46.5 34H53V40.5"
              stroke="#FFB020"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <svg
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
            className="w-full h-full block"
          >
            <defs>
              <linearGradient
                id={gradDarkId}
                x1="15"
                y1="24"
                x2="52"
                y2="48"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#38BDF8" />
                <stop offset="0.58" stopColor="#22D3EE" />
                <stop offset="1" stopColor="#A5F3FC" />
              </linearGradient>
            </defs>
            <rect
              x="3"
              y="3"
              width="58"
              height="58"
              rx="14"
              fill="#0B1118"
              stroke="#22D3EE"
              strokeOpacity="0.45"
              strokeWidth="2"
            />
            <rect
              x="15"
              y="11"
              width="35"
              height="25"
              rx="5"
              fill="#111C29"
              stroke="#9CB0C2"
              strokeWidth="2.5"
            />
            <path
              d="M15 16C15 13.2 17.2 11 20 11H45C47.8 11 50 13.2 50 16V18.5H15V16Z"
              fill="#1E293B"
            />
            <circle cx="19.5" cy="14.7" r="1.2" fill="#22D3EE" />
            <circle cx="23.2" cy="14.7" r="1.2" fill="#22D3EE" />
            <rect
              x="32"
              y="21.5"
              width="13"
              height="10.5"
              rx="2"
              fill="#0F3242"
              stroke="#22D3EE"
              strokeWidth="1.2"
            />
            <path
              d="M35.5 29.8V26.8M38.5 29.8V25M41.5 29.8V23.5"
              stroke="#22D3EE"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M17 25C24 22 30 23 35 25C23 29 18 37 21 45C23.5 51 32 51 39 45L43 41L46 44L51.2 36.3"
              stroke={`url(#${gradDarkId})`}
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M46.5 34H53V40.5"
              stroke="#FFB020"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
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
              backgroundColor: isThermal ? '#000000' : '#FFB020',
            }}
            className="h-1.5 w-1.5 rounded-full shrink-0"
          />
        </div>
        <span
          className={`hesba-sub-word ${subTagSize} font-semibold leading-none whitespace-nowrap mt-1`}
        >
          {size === 'sm' ? 'HESBA · POS' : 'كل شغلك محسوب'}
        </span>
      </div>
    </div>
  );
};
