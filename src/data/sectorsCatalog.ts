export interface SectorCatalogItem {
  id: string;
  code: string;
  labelAr: string;
  emoji: string;
  hasKds: boolean;
  kdsLabelAr?: string;
}

export const ALL_12_SECTORS_CATALOG: SectorCatalogItem[] = [
  { id: 'restaurant_cafe', code: 'RST', labelAr: 'مطعم ومشويات', emoji: '🔥', hasKds: true, kdsLabelAr: 'شاشة المطبخ (KDS)' },
  { id: 'cafe_only', code: 'CAF', labelAr: 'كافيه ومحمصة بن', emoji: '☕', hasKds: true, kdsLabelAr: 'شاشة البار والتحضير (KDS)' },
  { id: 'patisserie_sweets', code: 'SWT', labelAr: 'حلواني وباتيسري وتورت', emoji: '🎂', hasKds: true, kdsLabelAr: 'شاشة المعمل والحلواني (KDS)' },
  { id: 'coffee_mill_only', code: 'MIL', labelAr: 'مخبوزات وبيكري وفرن', emoji: '🥖', hasKds: true, kdsLabelAr: 'شاشة الفرن والبيكري (KDS)' },
  { id: 'supermarket', code: 'MKT', labelAr: 'سوبر ماركت وبقالة', emoji: '🛒', hasKds: false },
  { id: 'retail_fashion', code: 'FAS', labelAr: 'ملابس وأزياء', emoji: '👗', hasKds: false },
  { id: 'gym_fitness', code: 'GYM', labelAr: 'جيم ونادي صحي', emoji: '💪', hasKds: false },
  { id: 'electrical_hardware', code: 'ELC', labelAr: 'أدوات كهربائية وعدد', emoji: '🔧', hasKds: false },
  { id: 'bookstore_stationary', code: 'BKS', labelAr: 'مكتبة ومركز تصوير', emoji: '📚', hasKds: false },
  { id: 'perfumery', code: 'PRF', labelAr: 'برفانات وعطور تركيب', emoji: '🌸', hasKds: false },
  { id: 'produce_market', code: 'VEG', labelAr: 'محل خضار وفاكهة', emoji: '🥬', hasKds: false },
  { id: 'beauty_salon', code: 'SAL', labelAr: 'صالون حلاقة وبيوتي سنتر', emoji: '✂️', hasKds: false },
];
