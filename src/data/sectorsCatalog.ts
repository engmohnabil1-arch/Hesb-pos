import { BusinessActivityMode } from '../types';

export interface SectorCatalogItem {
  id: BusinessActivityMode;
  code: string;
  labelAr: string;
  emoji: string;
  hasKds: boolean;
  kdsLabelAr?: string;
}

export type CategorySlug =
  | 'specialty_beans'
  | 'espresso_drinks'
  | 'cold_signature'
  | 'pastries'
  | 'gear';

export const ALL_12_SECTORS_CATALOG: SectorCatalogItem[] = [
  { id: 'restaurant_cafe', code: 'RST', labelAr: 'مطعم ومشويات', emoji: '🔥', hasKds: true, kdsLabelAr: 'شاشة المطبخ' },
  { id: 'cafe_only', code: 'CAF', labelAr: 'كافيه ومحمصة بن', emoji: '☕', hasKds: true, kdsLabelAr: 'شاشة البار والتحضير' },
  { id: 'patisserie_sweets', code: 'SWT', labelAr: 'حلواني وباتيسري وتورت', emoji: '🎂', hasKds: true, kdsLabelAr: 'شاشة المعمل والحلواني' },
  { id: 'coffee_mill_only', code: 'MIL', labelAr: 'مخبوزات وبيكري وفرن', emoji: '🥖', hasKds: true, kdsLabelAr: 'شاشة الفرن والبيكري' },
  { id: 'supermarket', code: 'MKT', labelAr: 'سوبر ماركت وبقالة', emoji: '🛒', hasKds: false },
  { id: 'retail_fashion', code: 'FAS', labelAr: 'ملابس وأزياء', emoji: '👗', hasKds: false },
  { id: 'gym_fitness', code: 'GYM', labelAr: 'جيم ونادي صحي', emoji: '💪', hasKds: false },
  { id: 'electrical_hardware', code: 'ELC', labelAr: 'أدوات كهربائية وعدد', emoji: '🔧', hasKds: false },
  { id: 'bookstore_stationary', code: 'BKS', labelAr: 'مكتبة ومركز تصوير', emoji: '📚', hasKds: false },
  { id: 'perfumery', code: 'PRF', labelAr: 'برفانات وعطور تركيب', emoji: '🌸', hasKds: false },
  { id: 'produce_market', code: 'VEG', labelAr: 'محل خضار وفاكهة', emoji: '🥬', hasKds: false },
  { id: 'beauty_salon', code: 'SLN', labelAr: 'صالون حلاقة وبيوتي سنتر', emoji: '✂️', hasKds: false },
  { id: 'general_commercial', code: 'GCM', labelAr: 'تجاري عام وتجزئة', emoji: '🏪', hasKds: false },
];

export function getSectorCategoryLabels(
  businessType: BusinessActivityMode = 'restaurant_cafe',
  salonGenderMode: string = 'men_barber'
): Record<CategorySlug, string> {
  switch (businessType) {
    case 'general_commercial':
      return {
        specialty_beans: 'أجهزة منزلية وكهربائية صغيرة',
        espresso_drinks: 'أدوات مطبخ وحلل وأطقم',
        cold_signature: 'مستلزمات حمام وتنظيم منزلي',
        pastries: 'عدد وشنط عدة وأدوات صيانة',
        gear: 'إضاءة ومشتركات ومستلزمات عامة',
      };
    case 'gym_fitness':
      return {
        specialty_beans: 'باقات واشتراكات الجيم',
        espresso_drinks: 'تدريب شخصي PT وتأهيل',
        cold_signature: 'مكملات وبروتين بار',
        pastries: 'حصص يومية وInBody وساونا',
        gear: 'إكسسوارات ومستلزمات رياضية',
      };
    case 'electrical_hardware':
      return {
        specialty_beans: 'أسلاك وكابلات',
        espresso_drinks: 'إضاءة ليد وكشافات',
        cold_signature: 'شفاطات وتركيبات',
        pastries: 'مفاتيح وبرايز',
        gear: 'عدد ومعدات كهربائية',
      };
    case 'bookstore_stationary':
      return {
        specialty_beans: 'كتب ومناهج',
        espresso_drinks: 'تصوير وطباعة',
        cold_signature: 'أدوات هندسية وفنية',
        pastries: 'كشاكيل وأقلام',
        gear: 'شنط وآلات حاسبة',
      };
    case 'perfumery':
      return {
        specialty_beans: 'عطور تركيب',
        espresso_drinks: 'دهن عود ومسك',
        cold_signature: 'زيوت عطرية بالجرام',
        pastries: 'بخور ومعطرات',
        gear: 'زجاجات وعلب هدايا',
      };
    case 'produce_market':
      return {
        specialty_beans: 'خضروات يومية طازجة',
        espresso_drinks: 'فواكه الموسم والمانجو',
        cold_signature: 'خضار مجهز ومقور للطبخ',
        pastries: 'ورقيات وخضرة محشي وسلطة',
        gear: 'شنط وبوكسات التوفير العائلية',
      };
    case 'beauty_salon':
      return salonGenderMode === 'women_salon'
        ? {
            specialty_beans: 'قص وسشوار وبيبي ليس',
            espresso_drinks: 'تنظيف بشرة وباديكير وأظافر',
            cold_signature: 'بروتين وفيلر وصبغات وهايلايت',
            pastries: 'باقات العروسة والميك آب السواريه',
            gear: 'شامبو وسيروم وعناية بالشعر',
          }
        : {
            specialty_beans: 'قص وتدريج شعر وذقن',
            espresso_drinks: 'تنظيف بشرة وبخار وماسك',
            cold_signature: 'فرد بروتين وصبغة رجالي',
            pastries: 'باقات العريس VIP وحمام مغربي',
            gear: 'واكس وسيروم وعناية رجالي',
          };
    case 'coffee_mill_only':
      return {
        specialty_beans: 'خبز وفينو وتوست طازج',
        espresso_drinks: 'كرواسون وباتيه ومعجنات فرن',
        cold_signature: 'فطائر وبيتزا مخبز',
        pastries: 'ساليزون ونواعم وبسكويت',
        gear: 'مخبوزات دايت وتجهيزات تغليف',
      };
    case 'retail_fashion':
      return {
        specialty_beans: 'رجالي وكاجوال',
        espresso_drinks: 'حريمي وفساتين',
        cold_signature: 'ملابس أطفال',
        pastries: 'أحذية وسنيكرز',
        gear: 'شنط وإكسسوارات',
      };
    case 'supermarket':
      return {
        specialty_beans: 'بقالة جافة وأرز وزيت',
        espresso_drinks: 'ألبان وأجبان وثلاجة',
        cold_signature: 'مشروبات وعصائر ومياه',
        pastries: 'سناكس وحلويات ومخبوزات',
        gear: 'منظفات وعناية منزلية',
      };
    case 'cafe_only':
      return {
        specialty_beans: 'ساندوتشات ومخبوزات كافيه',
        espresso_drinks: 'مشروبات ساخنة وإسبريسو',
        cold_signature: 'آيس كوفي وعصائر وفرابيه',
        pastries: 'وافل وكريب وحلويات',
        gear: 'إضافات وآيس كريم وصوصات',
      };
    case 'patisserie_sweets':
      return {
        specialty_beans: 'شرقي بالميزان وصواني',
        espresso_drinks: 'تورت وجاتوهات وغربي',
        cold_signature: 'كرواسون ومخبوزات وساليزون',
        pastries: 'كحك وبسكويت وعلب مواسم',
        gear: 'بولات جيلاتو وإضافات وحفلات',
      };
    case 'restaurant_cafe':
    case 'both':
    default:
      return {
        specialty_beans: 'مشويات وأطباق رئيسية',
        espresso_drinks: 'ساندوتشات وبرجر وبيتزا',
        cold_signature: 'مشروبات ساخنة وباردة',
        pastries: 'حلويات شرقية وغربية',
        gear: 'مقبلات وسلطات وإضافات',
      };
  }
}

export function getSectorCategoryDefinitions(
  businessType: BusinessActivityMode = 'restaurant_cafe',
  salonGenderMode: string = 'men_barber'
): { id: CategorySlug; name: string }[] {
  const labels = getSectorCategoryLabels(businessType, salonGenderMode);
  return (
    ['specialty_beans', 'espresso_drinks', 'cold_signature', 'pastries', 'gear'] as CategorySlug[]
  ).map((id) => ({
    id,
    name: labels[id],
  }));
}
