import React, { useState } from 'react';
import {
  ShoppingCart,
  Layers,
  BarChart3,
  Printer,
  CheckCircle2,
  Fingerprint,
  WifiOff,
  QrCode,
  ShieldCheck,
  Sparkles,
  Scale,
  Clock,
  ArrowLeft,
} from 'lucide-react';
import { BusinessActivityMode } from '../types';

interface LandingSectorScreensPreviewProps {
  sectorId: BusinessActivityMode;
  sectorTitle: string;
  onLaunchLiveSector: (sectorId: BusinessActivityMode) => void;
}

interface SectorMockupData {
  posCategories: string[];
  posQuickBarLabel: string;
  posQuickBarChips: string[];
  posProducts: { name: string; price: string; meta: string; badge: string }[];
  posCartItems: { name: string; qty: string; total: string; sub: string }[];
  posInvoiceTotal: string;
  posFooterNote: string;
  hubTitle: string;
  hubSubtitle: string;
  hubKpis: { label: string; value: string; note: string }[];
  hubCards: { title: string; status: string; details: string[]; accent: string }[];
  reportSales: string;
  reportNetProfit: string;
  reportVarianceItems: { item: string; expected: string; actual: string; status: string }[];
  staffBiometricRole: string;
}

const SECTOR_MOCKUP_MAP: Record<string, SectorMockupData> = {
  restaurant_cafe: {
    posCategories: ['الكل (42)', 'مشويات وطواجن', 'ساندوتشات وبرجر', 'مقبلات وسلطات', 'مشروبات'],
    posQuickBarLabel: 'إدارة الصالة والطلبات السريعة:',
    posQuickBarChips: ['صالة — طاولة T4', 'تيك أواي سريع', 'دليفري — كابتن أحمد', 'تقسيم الشيك (Split)', 'إيقاف صنف 86'],
    posProducts: [
      { name: 'وجبة مكس جريل مشكل', price: '320 ج.م', meta: 'أرز بسمتي + طحينة + خبز', badge: 'مطبخ KDS' },
      { name: 'طاجن لحم بالبصل', price: '240 ج.م', meta: 'ريسبي: 250g لحم صافي', badge: 'طواجن' },
      { name: 'ساندوتش برجر دبل تشيز', price: '165 ج.م', meta: 'بدون بصل · صوص تكساس', badge: 'جريل' },
      { name: 'سلطة سيزر بالدجاج', price: '110 ج.م', meta: 'تحضير بارد فوري', badge: 'مقبلات' },
    ],
    posCartItems: [
      { name: 'وجبة مكس جريل مشكل', qty: '2×', total: '640 ج.م', sub: 'تسوية مظبوط · بدون شطة' },
      { name: 'ساندوتش برجر دبل تشيز', qty: '1×', total: '165 ج.م', sub: 'إضافة شيدر + بطاطس' },
    ],
    posInvoiceTotal: '805.00 ج.م',
    posFooterNote: 'إرسال فوري لشاشة المطبخ KDS + خصم مكونات الريسبي بالجرام آلياً',
    hubTitle: 'شاشة المطبخ الرقمية (KDS) وخريطة طاولات الصالة',
    hubSubtitle: 'ربط لحظي بين الكاشير والشيف والويتر مع مؤقت زمني لكل أوردر',
    hubKpis: [
      { label: 'طاولات مشغولة حالياً', value: '9 / 16 طاولة', note: 'نسبة إشغال 56% بالصالة' },
      { label: 'متوسط وقت التحضير', value: '08:20 دقيقة', note: 'تنبيه صوتي عند التأخير' },
      { label: 'طيارين الدليفري بالخارج', value: '4 كباتن', note: 'عهدة التحصيل مسجلة' },
    ],
    hubCards: [
      {
        title: 'أوردر #1094 — صالة طاولة 4 (قيد التحضير)',
        status: 'مؤقت: 04:12 د',
        details: ['2× وجبة مكس جريل (بدون شطة)', '1× برجر دبل تشيز', '1× سلطة سيزر'],
        accent: 'emerald',
      },
      {
        title: 'أوردر #1095 — دليفري (كابتن محمود)',
        status: 'جاهز للتسليم ✓',
        details: ['1× صينية مشويات عائلي', '3× أرز بسمتي بالمكسرات', 'العنوان: ش التحرير — عمارة 12'],
        accent: 'teal',
      },
    ],
    reportSales: '28,450 ج.م',
    reportNetProfit: '11,200 ج.م',
    reportVarianceItems: [
      { item: 'لحم بقري وكفتة (ريسبي المشويات)', expected: '18.500 كجم', actual: '18.450 كجم', status: 'مطابق 99.7%' },
      { item: 'صدور دجاج متبلة (الجريل)', expected: '12.000 كجم', actual: '12.000 كجم', status: 'مطابق 100%' },
    ],
    staffBiometricRole: 'شيف مشويات · كاشير صالة · كابتن دليفري',
  },

  cafe_only: {
    posCategories: ['الكل (42)', 'إسبريسو وقهوة ساخنة', 'آيس كوفي وفرابيه', 'بن محمص بالوزن والتحويج', 'توليفات إسبريسو وحبوب'],
    posQuickBarLabel: 'تخصيص المشروب وأوزان محمصة البن بلمسة واحدة:',
    posQuickBarChips: ['سكر مظبوط', 'إضافة شوت إسبريسو', 'ثمن كيلو بن (125g)', 'ربع كيلو بن (250g)', 'محوج مخصوص بالحبهان'],
    posProducts: [
      { name: 'سبانيش لاتيه بارد (آيس)', price: '85 ج.م', meta: 'دبل شوت + حليب مكثف', badge: 'باريستا' },
      { name: 'فلات وايت ساخن 8oz', price: '70 ج.م', meta: '18g بن إسبريسو مختص', badge: 'قهوة مختصة' },
      { name: 'بن كولومبي محوج مخصوص', price: '680 ج.م/ك', meta: 'ربع كيلو 250g = 170 ج.م', badge: 'محمصة البن' },
      { name: 'بن برازيلي فاتح سادة', price: '540 ج.م/ك', meta: 'ثمن كيلو 125g = 67.5 ج.م', badge: 'تحميص اليوم' },
    ],
    posCartItems: [
      { name: 'سبانيش لاتيه بارد (آيس)', qty: '2×', total: '170 ج.م', sub: 'سكر أقل · ثلج خفيف' },
      { name: 'بن كولومبي محوج مخصوص (250g)', qty: '0.250 كجم', total: '170 ج.م', sub: 'طحن ناعم · تحويجة حبهان زيادة' },
    ],
    posInvoiceTotal: '340.00 ج.م',
    posFooterNote: 'خصم 36g بن إسبريسو للمشروبات + 250g بن محوج من المحمصة آلياً',
    hubTitle: 'منيو الـ QR لطاولات الكافيه + معمل دفعات تحميص البن والخلطات',
    hubSubtitle: 'يدير صالة الكافيه والباريستا إلى جانب بيع البن المطحون بالجرام وحساب فقد الرطوبة',
    hubKpis: [
      { label: 'طلبات الكافيه ومنيو الـ QR', value: '54 طلب اليوم', note: 'صالة وتيك أواي' },
      { label: 'مبيعات البن بالوزن (المحمصة)', value: '18.500 كجم', note: 'أوزان 125g / 250g / 500g' },
      { label: 'دفعات التحميص اليومية', value: '3 دفعات طازجة', note: 'متوسط فقد الرطوبة 16.2%' },
    ],
    hubCards: [
      {
        title: 'طلب طاولة #7 (الكافيه) + كيس بن تيك أواي',
        status: 'قيد التحضير والطحن',
        details: ['2× كابتشينو وسط (سكر مظبوط)', '1× ربع كيلو بن برازيلي محوج وسط (250g)'],
        accent: 'teal',
      },
      {
        title: 'دفعة تحميص #R-408 — بن كولومبي سوبريمو',
        status: 'مكتملة ✓',
        details: ['الوزن الأخضر: 25.0 كجم · الصافي بعد التحميص: 21.0 كجم', 'تم تحديث رصيد المحمصة وتكلفة الكيلو الصافي'],
        accent: 'emerald',
      },
    ],
    reportSales: '21,400 ج.م',
    reportNetProfit: '9,850 ج.م',
    reportVarianceItems: [
      { item: 'بن إسبريسو وبن تركي محمص (بالجرام)', expected: '22.750 كجم', actual: '22.740 كجم', status: 'مطابق 99.9%' },
      { item: 'حليب كامل الدسم للبار', expected: '32.0 لتر', actual: '32.0 لتر', status: 'مطابق 100%' },
    ],
    staffBiometricRole: 'كبير باريستا · مسؤول التحميص والخلطات · كاشير الكافيه والمحمصة',
  },

  patisserie_sweets: {
    posCategories: ['الكل (48)', 'شرقي بالوزن وسمن بلدي', 'تورت وجاتوهات وغربي', 'علب المشكل', 'كحك وبسكويت ومواسم'],
    posQuickBarLabel: 'أزرار ميزان الحلواني وخصم وزن العلبة الفارغة (Tare):',
    posQuickBarChips: ['ربع كيلو (250g)', 'نصف كيلو (500g)', 'خصم علبة كرتون (-75g)', 'علبة مشكل شرقي', 'حجز تورتة مناسبات'],
    posProducts: [
      { name: 'كنافة نابلسية وبقلاوة فستق', price: '380 ج.م/ك', meta: 'سمن بلدي طبيعي · وزن صافي', badge: 'شرقي بالوزن' },
      { name: 'علبة حلويات شرقي مشكل لوكس', price: '340 ج.م', meta: 'كيلو صافي (5 أصناف مختارة)', badge: 'علب مشكل' },
      { name: 'تورتة شوكولاتة فادج وبستاشيو', price: '550 ج.م', meta: 'مقاس 24 سم · تكفي 10 أفراد', badge: 'تورت وغربي' },
      { name: 'علبة كحك وبسكويت وبيتي فور', price: '420 ج.م', meta: 'تشكيلة العيد السوبر 1 كجم', badge: 'نواعم ومواسم' },
    ],
    posCartItems: [
      { name: 'بقلاوة بالفستق العنتابي (0.500 كجم صافي)', qty: '0.500 كجم', total: '190 ج.م', sub: 'تم خصم وزن العلبة الفارغة (-60g)' },
      { name: 'تورتة شوكولاتة فادج ونوتيلا مقاس 24', qty: '1×', total: '550 ج.م', sub: 'كتابة إهداء + شمع أرقام' },
    ],
    posInvoiceTotal: '740.00 ج.م',
    posFooterNote: 'خصم الأوزان الصافية بالجرام من إنتاج الصواني + حفظ عربون التورت وتأمين الاستاند',
    hubTitle: 'استوديو الحلواني: ميزان الفارغ، علب المشكل، التورت، وإنتاج الصواني',
    hubSubtitle: 'ربط كامل بين معمل الحلواني والفرن وصالة البيع وحجوزات المناسبات',
    hubKpis: [
      { label: 'صاجات وصواني منتجة اليوم', value: '18 صينية طازجة', note: 'محسوب تكلفة الكيلو الصافي' },
      { label: 'حجوزات التورت والاستاندات', value: '9 حجوزات نشطة', note: 'مسجل العربون وتأمين الاستاند' },
      { label: 'علب المشكل وكحك المواسم', value: '32 علبة مباعة', note: 'خصم تلقائي لكل صنف بالجرام' },
    ],
    hubCards: [
      {
        title: 'حجز تورتة خطوبة دورين — أ/ كريم محمود',
        status: 'تسليم اليوم 8:00 م',
        details: ['نص فادج شوكولاتة / نص ريد فيلفيت وفستق', 'الإجمالي: 1,200 ج.م · العربون: 500 ج.م · تأمين استاند: 300 ج.م'],
        accent: 'emerald',
      },
      {
        title: 'إنتاج صاج كنافة بالمكسرات وصينية بسبوسة سمن بلدي',
        status: 'خرج من الفرن والشربات ✓',
        details: ['الوزن الصافي بعد التقطيع: 9.400 كجم صافي', 'تمت تغذية رصيد الفاترينة وحساب الهدر آلياً'],
        accent: 'teal',
      },
    ],
    reportSales: '24,800 ج.م',
    reportNetProfit: '10,400 ج.م',
    reportVarianceItems: [
      { item: 'سمن بلدي طبيعي وفستق حلبي للمعمل', expected: '14.200 كجم', actual: '14.180 كجم', status: 'مطابق 99.9%' },
      { item: 'علب كرتون فاخرة وأطباق شرقي', expected: '85 علبة', actual: '85 علبة', status: 'مطابق 100%' },
    ],
    staffBiometricRole: 'شيف حلواني شرقي · شيف تورت وغربي · كاشير الفاترينة',
  },

  coffee_mill_only: {
    posCategories: ['الكل (46)', 'كرواسون وباتيه وفرنسي', 'عيش فينو وتوست ومخبوزات', 'فطائر شرقي وبيتزا', 'بقسماط ونواعم بالوزن'],
    posQuickBarLabel: 'أزرار البيكري والفرن الطازج السريعة:',
    posQuickBarChips: ['طرحة فرن ساخنة', 'كرواسون زبدة طازج', 'دسته فينو (12 رغيف)', 'ربع كيلو بقسماط (250g)', 'خصم البايت 50%'],
    posProducts: [
      { name: 'كرواسون فرنسي زبدة سادة / شوكولاتة', price: '45 ج.م', meta: 'طرحة الصباح الساخنة', badge: 'فرن البيكري' },
      { name: 'باتيه بالجبنة الرومي والزيتون', price: '35 ج.م', meta: 'عجينة مورقة طازجة', badge: 'مخبوزات' },
      { name: 'فطيرة شرقي مشكل جبن وبسطرمة', price: '140 ج.م', meta: 'تجهيز فوري بالفرن', badge: 'فطائر وبيتزا' },
      { name: 'بقسماط وباتون ساليه بالكمون (بالوزن)', price: '160 ج.م/ك', meta: 'ربع كيلو 250g = 40 ج.م', badge: 'نواعم المخبز' },
    ],
    posCartItems: [
      { name: 'كرواسون فرنسي زبدة شوكولاتة', qty: '3×', total: '135 ج.م', sub: 'تسخين وتغليف تيك أواي' },
      { name: 'بقسماط وباتون ساليه بالكمون (0.500 كجم)', qty: '0.500 كجم', total: '80 ج.م', sub: 'مقروء من باركود الميزان' },
    ],
    posInvoiceTotal: '215.00 ج.م',
    posFooterNote: 'خصم آلي من طرحات الفرن الطازجة + حساب استهلاك الدقيق والزبدة لكل صاج',
    hubTitle: 'إدارة طرحات الفرن الساخنة، صاجات المخبوزات، وتسوية البايت اليومي',
    hubSubtitle: 'قسم مستقل للمخابز الأفرنجية والبيكري يربط معمل العجين والفرن بكاشير البيع المباشر',
    hubKpis: [
      { label: 'طرحات الفرن اليومية', value: '24 صاج طازج', note: 'كرواسون وباتيه وفينو وفطائر' },
      { label: 'توريدات الصباح (جملة)', value: '12 كافيه ومدرسة', note: 'تسلّم صباحي منتظم' },
      { label: 'نسبة الهالك والبايت', value: 'أقل من 1.2%', note: 'تسوية تلقائية آخر اليوم' },
    ],
    hubCards: [
      {
        title: 'طرحة فرن #B-112 — كرواسون زبدة وباتيه بالجبنة',
        status: 'خرجت من الفرن الآن ✓',
        details: ['الكمية المنتجة: 60 قطعة كرواسون + 80 قطعة باتيه', 'تمت إضافتها آلياً لرصيد كاشير البيكري'],
        accent: 'emerald',
      },
      {
        title: 'توريد صباحي — كافيهات ومدارس التجمع',
        status: 'تم التسليم والتحصيل',
        details: ['150 قطعة كرواسون ودانيش + 200 باكيت فينو', 'مسجل بكشف حساب توريدات المخبز'],
        accent: 'teal',
      },
    ],
    reportSales: '19,800 ج.م',
    reportNetProfit: '8,200 ج.م',
    reportVarianceItems: [
      { item: 'دقيق فاخر استخراج 72% وزبدة طبيعي', expected: '65.000 كجم', actual: '64.950 كجم', status: 'مطابق 99.9%' },
      { item: 'حشوات شوكولاتة وجبنة رومي وبسطرمة', expected: '12.500 كجم', actual: '12.500 كجم', status: 'مطابق 100%' },
    ],
    staffBiometricRole: 'شيف خباز وعجّان · شيف فطائر وفرن · كاشير البيكري',
  },

  supermarket: {
    posCategories: ['الكل (1,450)', 'أجبان وألبان وميزان', 'بقالة جافة وزيوت', 'مجمدات ولحوم', 'منظفات وورقيات'],
    posQuickBarLabel: 'أدوات كاشير السوبر ماركت فائق السرعة:',
    posQuickBarChips: ['قراءة باركود تلقائية', 'باركود ميزان الأجبان', 'تعليق الفاتورة (Hold)', 'بيع جملة / كرتونة', 'مرتجع جزئي بالباركود'],
    posProducts: [
      { name: 'جبنة رومي بطارخ قديمة (ميزان)', price: '280 ج.م/ك', meta: 'باركود الميزان الآلي', badge: 'ثلاجة الأجبان' },
      { name: 'زيت عباد الشمس نقي 2.2 لتر', price: '195 ج.م', meta: 'باركود: 62210098412', badge: 'بقالة تموينية' },
      { name: 'أرز مصري فاخر 5 كجم', price: '165 ج.م', meta: 'متوفر 84 شيكارة بالمخزن', badge: 'بقوليات' },
      { name: 'حليب مزارع كامل الدسم 1.5 لتر', price: '68 ج.م', meta: 'صلاحية: 11/2026', badge: 'ألبان' },
    ],
    posCartItems: [
      { name: 'جبنة رومي بطارخ قديمة (0.350 كجم)', qty: '1×', total: '98 ج.م', sub: 'مقروء من باركود الميزان' },
      { name: 'زيت عباد الشمس نقي 2.2 لتر', qty: '2×', total: '390 ج.م', sub: 'سعر عرض خاص' },
    ],
    posInvoiceTotal: '488.00 ج.م',
    posFooterNote: 'مسح باركود في 0.1 ثانية + تعليق الفاتورة لخدمة العميل التالي فوراً',
    hubTitle: 'رادار تواريخ الصلاحية وأذون استلام بضاعة الموردين (GRN)',
    hubSubtitle: 'مراقبة الأصناف قريبة الانتهاء واستلام فواتير شركات التوزيع وتحديث متوسط التكلفة',
    hubKpis: [
      { label: 'أصناف مسجلة بالباركود', value: '1,450 صنف', note: 'استيراد وتصدير إكسيل فوري' },
      { label: 'تنبيهات قرب انتهاء الصلاحية', value: '4 أصناف', note: 'تنتهي خلال 30 يوماً' },
      { label: 'فواتير توريد اليوم', value: '6 موردين', note: 'تحديث آلي للرصيد والتكلفة' },
    ],
    hubCards: [
      {
        title: 'تنبيه صلاحية مبكر — قسم الألبان والمبردات',
        status: 'مراقبة نشطة',
        details: ['زبادي يوناني فراولة (14 علبة — تنتهي خلال 6 أيام)', 'جبنة كريمي كاسات (8 علب — عرض ترويجي)'],
        accent: 'emerald',
      },
      {
        title: 'إذن استلام بضاعة #GRN-219 — شركة المتحدة للتوزيع',
        status: 'تمت الإضافة للمخزن ✓',
        details: ['20 كرتونة زيت طعام + 15 بالة أرز 5 كجم', 'تم تحديث الرصيد ومتوسط سعر التكلفة آلياً'],
        accent: 'teal',
      },
    ],
    reportSales: '54,200 ج.م',
    reportNetProfit: '9,840 ج.م',
    reportVarianceItems: [
      { item: 'ثلاجة الأجبان واللحوم الباردة (ميزان)', expected: '64.500 كجم', actual: '64.450 كجم', status: 'مطابق 99.9%' },
      { item: 'زيوت وسكر وأرز معبأ (بالقطعة)', expected: '410 عبوة', actual: '410 عبوة', status: 'مطابق 100%' },
    ],
    staffBiometricRole: 'كاشير باركود · أمين مخزن واستلام · مسؤول ثلاجة الأجبان',
  },

  retail_fashion: {
    posCategories: ['الكل (320)', 'رجالي كاجوال وكلاسيك', 'حريمي وعبايات', 'أحذية وشنط جلد', 'إكسسوارات وبرفان'],
    posQuickBarLabel: 'اختيار المقاس واللون وخيارات التبديل والهدايا:',
    posQuickBarChips: ['المقاس: M · L · XL · XXL', 'اللون: كحلي · أسود · بيج', 'تغليف هدايا + بون هدية', 'استبدال خلال 14 يوماً (F9)'],
    posProducts: [
      { name: 'جاكيت بليزر كتان سليم فيت', price: '1,450 ج.م', meta: 'المقاسات: L, XL, XXL · كحلي وبيج', badge: 'كولكشن جديد' },
      { name: 'قميص قطن مصري أوكسفورد', price: '650 ج.م', meta: 'المقاسات: M, L, XL · أبيض وسماوي', badge: 'رجالي' },
      { name: 'بنطلون تشينو ليكرا مريح', price: '720 ج.م', meta: 'مقاس 32 إلى 40 · 4 ألوان', badge: 'كاجوال' },
      { name: 'حذاء جلد طبيعي كلاسيك', price: '1,150 ج.م', meta: 'مقاس 41 إلى 45 · أسود وهافان', badge: 'أحذية' },
    ],
    posCartItems: [
      { name: 'جاكيت بليزر كتان سليم فيت', qty: '1×', total: '1,450 ج.م', sub: 'المقاس: XL · اللون: كحلي ملكي' },
      { name: 'قميص قطن مصري أوكسفورد', qty: '1×', total: '650 ج.م', sub: 'المقاس: XL · اللون: أبيض + كارت هدية' },
    ],
    posInvoiceTotal: '2,100.00 ج.م',
    posFooterNote: 'طباعة شروط الاستبدال خلال 14 يوماً تلقائياً أسفل الفاتورة + طباعة استيكر باركود',
    hubTitle: 'مصفوفة المقاسات والألوان (Size/Color Matrix) واستيكر الباركود',
    hubSubtitle: 'جرد كل موديل حسب المقاس واللون بدقة مع طباعة تيكت الملابس الحراري',
    hubKpis: [
      { label: 'إجمالي الموديلات النشطة', value: '320 موديل', note: 'موزعة بالمقاس واللون' },
      { label: 'عمليات الاستبدال (14 يوماً)', value: 'مؤمنة بباسورد المدير', note: 'تسوية تلقائية لفرق السعر' },
      { label: 'طباعة استيكر الباركود', value: 'مدمجة بالنظام', note: 'اسم المحل + السعر + المقاس' },
    ],
    hubCards: [
      {
        title: 'جرد مصفوفة الموديل #MOD-88 (جاكيت بليزر كتان)',
        status: 'متوفر 18 قطعة',
        details: ['كحلي: M(3) · L(5) · XL(4) · XXL(2)', 'بيج رملي: L(2) · XL(2) — تنبيه إعادة طلب مقاس M'],
        accent: 'teal',
      },
      {
        title: 'عملية استبدال سريعة #EX-104 (برقم الفاتورة)',
        status: 'تمت التسوية ✓',
        details: ['إرجاع: قميص مقاس L للمخزن تلقائياً', 'صرف: قميص مقاس XL + طباعة إيصال استبدال معتمد'],
        accent: 'emerald',
      },
    ],
    reportSales: '38,900 ج.م',
    reportNetProfit: '15,400 ج.م',
    reportVarianceItems: [
      { item: 'موديلات الجواكيت والقمصان (بالمقاس)', expected: '215 قطعة', actual: '215 قطعة', status: 'مطابق 100%' },
      { item: 'قسم الأحذية والمنتجات الجلدية', expected: '94 زوج', actual: '94 زوج', status: 'مطابق 100%' },
    ],
    staffBiometricRole: 'مدير المعرض · مسؤول مبيعات الملابس · كاشير المعرض',
  },

  gym_fitness: {
    posCategories: ['الكل (28)', 'باقات اشتراكات الجيم', 'تدريب شخصي (PT) وInBody', 'بروتين بار ومكملات', 'مشروبات طاقة ومياه'],
    posQuickBarLabel: 'خدمات كاشير الريسبشن والاشتراكات:',
    posQuickBarChips: ['تسجيل مشترك جديد', 'تجديد اشتراك حالي', 'تجميد اشتراك (Freeze)', 'حصة InBody + تقييم', 'مبيعات البروتين بار'],
    posProducts: [
      { name: 'اشتراك جيم 3 شهور (شامل الكارديو والحديد)', price: '1,800 ج.م', meta: 'يشمل 2 تجميد Freeze + 2 InBody', badge: 'الأكثر طلباً' },
      { name: 'باقة تدريب شخصي 12 حصة (PT)', price: '2,400 ج.م', meta: 'تحديد الكابتن وحساب عمولته', badge: 'تدريب خاص' },
      { name: 'سكوب واي بروتين أيزوليت', price: '95 ج.م', meta: 'خصم 32g من علبة البار', badge: 'بروتين بار' },
      { name: 'جلسة قياس دهون وعضلات InBody', price: '120 ج.م', meta: 'تقرير مطبوع للمشترك', badge: 'تقييم بدني' },
    ],
    posCartItems: [
      { name: 'اشتراك جيم 3 شهور — كابتن/ عمر خالد', qty: '1×', total: '1,800 ج.م', sub: 'إصدار كارت عضوية QR + تفعيل البوابة' },
      { name: 'سكوب واي بروتين أيزوليت', qty: '1×', total: '95 ج.م', sub: 'نكهة شوكولاتة بالحليب' },
    ],
    posInvoiceTotal: '1,895.00 ج.م',
    posFooterNote: 'إصدار كارت عضوية QR للمشترك + إرساله على واتساب بضغطة زر',
    hubTitle: 'بوابة الجيم الذكية (Smart Turnstile Gate) ورادار الواتساب (للإدارة فقط)',
    hubSubtitle: 'تحكم كامل في بوابة الدخول الإلكترونية بالـ QR والبصمة مع رادار الاشتراكات المنتهية',
    hubKpis: [
      { label: 'حالة بوابة الجيم الذكية', value: 'متصلة ومؤمنة ✓', note: 'تفتح تلقائياً للمشترك الساري' },
      { label: 'دخول اللاعبين اليوم', value: '128 مشترك', note: 'تم رفض 3 اشتراكات منتهية' },
      { label: 'رادار التجديد (خلال 72 ساعة)', value: '5 مشتركين', note: 'إرسال تذكير واتساب بضغطة زر' },
    ],
    hubCards: [
      {
        title: 'سجل بوابة الدخول الإلكترونية (Turnstile Relay Log)',
        status: 'مراقبة لحظية',
        details: [
          '🟢 كابتن/ أحمد طارق (كود GYM-101) — اشتراك ساري (باقي 22 يوم) ← فتح البوابة تلقائياً',
          '🔴 كابتن/ كريم عادل (كود GYM-108) — اشتراك منتهي ← إبقاء البوابة مغلقة + إنذار صوتي',
        ],
        accent: 'emerald',
      },
      {
        title: 'رادار تذكير الواتساب الآلي وتجميد العضويات (Freeze)',
        status: 'خاص بالمدير والمالك',
        details: [
          'إرسال كارت الـ QR وتذكير موعد التجديد لواتساب المشترك بضغطة زر واحدة',
          'ربط مباشر ببوابات ZKTeco / Hikvision عبر الشبكة أو USB Relay',
        ],
        accent: 'teal',
      },
    ],
    reportSales: '42,500 ج.م',
    reportNetProfit: '29,800 ج.م',
    reportVarianceItems: [
      { item: 'مكملات الواي بروتين والكرياتين بالبار', expected: '6.400 كجم', actual: '6.400 كجم', status: 'مطابق 100%' },
      { item: 'مشروبات الطاقة والمياه المعدنية', expected: '180 عبوة', actual: '180 عبوة', status: 'مطابق 100%' },
    ],
    staffBiometricRole: 'مدير الصالة · مدرب شخصي (PT Coach) · كاشير الريسبشن',
  },

  electrical_hardware: {
    posCategories: ['الكل (640)', 'كابلات وأسلاك (بالمتر/اللفة)', 'مفاتيح وبرايز وشاسيهات', 'إضاءة ليد وكشافات', 'عدد يدوية وكهربائية'],
    posQuickBarLabel: 'حاسبة المتر واللفة وشهادة الضمان وخصم الفنيين:',
    posQuickBarChips: ['بيع بالمتر المقطوع', 'بيع باللفة (100 متر)', 'ضمان: سنة / سنتين / 5 سنوات', 'خصم فني / مقاول (10%)'],
    posProducts: [
      { name: 'كابل سويدي أصلي 3 مللي نحاس', price: '3,450 ج.م/لفة', meta: 'أو بالمتر المقطوع: 36 ج.م/متر', badge: 'متر / لفة' },
      { name: 'كشاف ليد واجهات 100 وات IP66', price: '680 ج.م', meta: 'شهادة ضمان سنتين على الفاتورة', badge: 'ضمان سنتين' },
      { name: 'لقمة مفتاح وبريزة شاسيه إيطالي', price: '45 ج.م', meta: 'خصم خاص للمقاولين والكهربائية', badge: 'تشطيبات' },
      { name: 'شنيور دقاق بوش 750 وات أصلي', price: '3,200 ج.م', meta: 'ضمان الوكيل سنة كاملة بالسيريال', badge: 'عدد كهربائية' },
    ],
    posCartItems: [
      { name: 'كابل سويدي أصلي 3 مللي (45 متر مقطوع)', qty: '45 متر', total: '1,620 ج.م', sub: 'خصم من رصيد اللفة المفتوحة بالمخزن' },
      { name: 'كشاف ليد واجهات 100 وات IP66', qty: '2×', total: '1,360 ج.م', sub: 'شامل شهادة ضمان لمدة سنتين' },
    ],
    posInvoiceTotal: '2,980.00 ج.م',
    posFooterNote: 'طباعة شهادة الضمان الرسمية (تاريخ البداية والنهاية) تحت كل صنف في الفاتورة',
    hubTitle: 'إدارة بيع الكابلات بالمتر وسجل شهادات الضمان وحسابات المقاولين',
    hubSubtitle: 'ضبط أرصدة اللفات المفتوحة بالمتر ومتابعة توريدات مواقع التشطيبات بالآجل',
    hubKpis: [
      { label: 'شهادات ضمان مصدرة اليوم', value: '19 شهادة ضمان', note: 'مسجلة برقم الفاتورة وموبايل العميل' },
      { label: 'أرصدة لفات الكابلات بالمتر', value: 'دقة 100%', note: 'تحويل اللفة 100م لأمتار تلقائياً' },
      { label: 'كشوف حساب المقاولين', value: '14 مقاول ومهندس', note: 'متابعة المسحوبات والدفعات' },
    ],
    hubCards: [
      {
        title: 'شهادة ضمان إلكترونية #WRN-512 — م/ طارق عبد العزيز',
        status: 'سارية حتى 10/2028',
        details: ['الصنف: 4× كشاف ليد واجهات 100W + لوحة قواطع أوتوماتيك', 'مطبوعة رسمياً أسفل الفاتورة ومسجلة في أرشيف الضمان'],
        accent: 'emerald',
      },
      {
        title: 'حاسبة قص الأسلاك والخراطيم بالمتر',
        status: 'خصم ذكي من اللفة',
        details: ['بيع 45 متر من لفة 100 متر يترك 55 متر صافي في جرد المخزن تلقائياً'],
        accent: 'teal',
      },
    ],
    reportSales: '46,800 ج.م',
    reportNetProfit: '11,900 ج.م',
    reportVarianceItems: [
      { item: 'كابلات نحاس سويدي 2مم و3مم (بالمتر)', expected: '420 متر', actual: '420 متر', status: 'مطابق 100%' },
      { item: 'لمبات وكشافات ليد بضمان', expected: '165 قطعة', actual: '165 قطعة', status: 'مطابق 100%' },
    ],
    staffBiometricRole: 'مدير المعرض · فني مبيعات وكابلات · أمين مخزن العدد',
  },

  bookstore_stationary: {
    posCategories: ['الكل (480)', 'تصوير وطباعة وتغليف', 'كتب خارجية ومذكرات', 'أدوات مكتبية ومدرسية', 'أوراق وأحبار'],
    posQuickBarLabel: 'حاسبة التصوير والطباعة الفورية + باركود القرطاسية:',
    posQuickBarChips: ['تصوير A4 وش وظهر', 'طباعة ألوان ليزر', 'تغليف سلك حلزوني / حراري', 'خصم جملة للمدرسين'],
    posProducts: [
      { name: 'خدمة تصوير ومذكرات (240 ورقة + تغليف سلك)', price: '145 ج.م', meta: 'حساب فوري من حاسبة التصوير', badge: 'مركز التصوير' },
      { name: 'كتاب المعاصر لغة إنجليزية — ثالثة ثانوي', price: '310 ج.م', meta: 'باركود: 9789778412', badge: 'كتب خارجية' },
      { name: 'رزمة ورق تصوير A4 (80 جرام — 500 ورقة)', price: '215 ج.م', meta: 'بيع قطاعي أو سحب للماكينة', badge: 'ورق تصوير' },
      { name: 'طقم أقلام جاف وماركر فابر كاستل', price: '125 ج.م', meta: 'متوفر 48 طقم بالمكتبة', badge: 'أدوات مكتبية' },
    ],
    posCartItems: [
      { name: 'تصوير مذكرة 240 ورقة + تغليف سلك شفاف', qty: '1×', total: '145 ج.م', sub: 'خصم 240 ورقة A4 من رصيد الماكينة' },
      { name: 'كتاب المعاصر لغة إنجليزية — 3 ثانوي', qty: '1×', total: '310 ج.م', sub: 'مسح بالباركود' },
    ],
    posInvoiceTotal: '455.00 ج.م',
    posFooterNote: 'دمج حساب ورق التصوير والتغليف مع مبيعات الكتب بالباركود في فاتورة واحدة',
    hubTitle: 'حاسبة مركز التصوير والطباعة ومتابعة حسابات المدرسين والسناتر',
    hubSubtitle: 'معرفة صافي ربح ماكينات التصوير بعد خصم الرزم والأحبار وإدارة ملازم المدرسين',
    hubKpis: [
      { label: 'إجمالي ورق التصوير اليوم', value: '4,850 ورقة A4', note: 'يعادل 9.7 رزمة ورق' },
      { label: 'صافي ربح ماكينات التصوير', value: '3,420 ج.م اليوم', note: 'بعد خصم الورق والحبر' },
      { label: 'طلبيات ملازم المدرسين', value: '8 مدرسين', note: 'تسليم وجرد آجل ونقدي' },
    ],
    hubCards: [
      {
        title: 'حاسبة أوامر التصوير والطباعة والتغليف السريعة',
        status: 'مدمجة بالكاشير',
        details: ['إدخال عدد الورق × عدد النسخ × سعر الورقة + تكلفة التغليف السلك في ثانية واحدة'],
        accent: 'teal',
      },
      {
        title: 'أمر طباعة #PRN-302 — سنتر النور التعليمي (أ/ محمد حسن)',
        status: 'جاهز للتسليم ✓',
        details: ['150 ملزمة مراجعة نهائية (60 ورقة + غلاف ألوان + سلك)', 'تم خصم 18 رزمة ورق من مخزن التصوير آلياً'],
        accent: 'emerald',
      },
    ],
    reportSales: '19,400 ج.م',
    reportNetProfit: '7,650 ج.م',
    reportVarianceItems: [
      { item: 'رزم ورق تصوير A4 ماكينات (500 ورقة)', expected: '42 رزمة', actual: '42 رزمة', status: 'مطابق 100%' },
      { item: 'الكتب الخارجية والكشاكيل المدرسية', expected: '380 نسخة', actual: '380 نسخة', status: 'مطابق 100%' },
    ],
    staffBiometricRole: 'مدير المكتبة · فني ماكينات التصوير · كاشير ومبيعات قرطاسية',
  },

  perfumery: {
    posCategories: ['الكل (180)', 'تركيب زجاجات بالجرام', 'زيوت عطرية فرنسية وشرقية', 'دهن عود ومسك وتولات', 'بخور وزجاجات كريستال'],
    posQuickBarLabel: 'حاسبة معمل تركيب العطور السريعة:',
    posQuickBarChips: ['زجاجة 30ml', 'زجاجة 50ml', 'زجاجة 100ml', 'تركيز 30% Extrait', 'استدعاء خلطة عميل برقم الموبايل'],
    posProducts: [
      { name: 'تركيبة سوفاج ديور + بلو شانيل (50ml)', price: '340 ج.م', meta: '18g زيت خام + زجاجة كبس + مثبت', badge: 'تركيب معمل' },
      { name: 'زيت عود كمبودي ملكي خام (بالتولة/الجرام)', price: '45 ج.م/ج', meta: 'تولة 12 جرام = 540 ج.م', badge: 'عود شرقي' },
      { name: 'تركيبة باكارا روج 540 سويسري (100ml)', price: '620 ج.م', meta: '35g زيت سويسري + زجاجة كريستال', badge: 'ثبات 48 ساعة' },
      { name: 'مسك الطهارة الأبيض الأصلي (تولة)', price: '180 ج.م', meta: 'تولة كريستال فاخرة', badge: 'مسك طبيعي' },
    ],
    posCartItems: [
      { name: 'تركيبة خاصة 50ml (12g سوفاج + 6g فانيليا مدغشقر)', qty: '1×', total: '340 ج.م', sub: 'تركيز 35% · محفوظة باسم العميل: 01098412xxx' },
      { name: 'مسك الطهارة الأبيض الأصلي (تولة)', qty: '1×', total: '180 ج.م', sub: 'علبة قطيفة هدية' },
    ],
    posInvoiceTotal: '520.00 ج.م',
    posFooterNote: 'خصم 18g زيت خام + زجاجة 50ml فارغة + 32ml كحول طبي + طباعة استيكر الزجاجة',
    hubTitle: 'معمل تركيب العطور بالجرام وأرشيف البصمة العطرية للعملاء',
    hubSubtitle: 'حفظ خلطة كل عميل برقم موبايله وطباعة استيكر الزجاجة مع جرد الزيوت السويسرية بالجرام',
    hubKpis: [
      { label: 'خلطات العملاء المحفوظة', value: '640 بصمة عطرية', note: 'إعادة تحضير بضغطة زر' },
      { label: 'دقة جرد الزيوت الخام', value: 'بالجرام والملي', note: 'خصم الزيت + الزجاجة + الكحول' },
      { label: 'طباعة استيكر الزجاجة', value: 'حراري فوري', note: 'اسم العطر + التركيز + الكود' },
    ],
    hubCards: [
      {
        title: 'بصمة عطرية محفوظة #PRF-814 — أ/ مصطفى محمود (010xxxx)',
        status: 'إعادة تحضير فورية',
        details: ['الزجاجة: 100ml كبس إيطالي · التركيز: 35% Extrait', 'المكونات: 22g كريد أفينتوس سويسري + 13g برغموت وأناناس مدخن'],
        accent: 'emerald',
      },
      {
        title: 'جرد عبوات الزيوت العطرية الخام (الألومنيوم) بالجرام',
        status: 'مضبوط 100%',
        details: ['خصم آلي لجرامات الزيت الخام والزجاجات الفارغة والكحول الطبي مع كل زجاجة مباعة'],
        accent: 'teal',
      },
    ],
    reportSales: '29,750 ج.م',
    reportNetProfit: '16,800 ج.م',
    reportVarianceItems: [
      { item: 'زيوت عطرية سويسرية وفرنسية خام (بالجرام)', expected: '4,850 جرام', actual: '4,845 جرام', status: 'مطابق 99.9%' },
      { item: 'زجاجات فارغة 30ml / 50ml / 100ml وتولات', expected: '310 زجاجة', actual: '310 زجاجة', status: 'مطابق 100%' },
    ],
    staffBiometricRole: 'خبير تركيب عطور · مدير المعرض · كاشير ومبيعات عطور',
  },

  produce_market: {
    posCategories: ['الكل (95)', 'خضروات طازجة', 'فواكه موسمية ومستوردة', 'بوكسات وشنط جاهزة', 'ورقيات وتمور'],
    posQuickBarLabel: 'حاسبة ميزان الخضار والفاكهة السريعة:',
    posQuickBarChips: ['ربع كيلو (250g)', 'نصف كيلو (500g)', '1 كيلو', '2 كيلو', 'بوكس خضار الأسبوع', 'قراءة باركود الميزان'],
    posProducts: [
      { name: 'طماطم بلدي فرز أول (بالكيلو)', price: '20 ج.م/ك', meta: 'استلام سوق العبور اليوم — 250 كجم', badge: 'خضار طازج' },
      { name: 'تفاح سكري مستورد فاخر (بالكيلو)', price: '95 ج.م/ك', meta: 'فرز أول ثلاجة — متوفر 90 كجم', badge: 'فواكه مستوردة' },
      { name: 'مانجو عويس إسماعيلاوي (بالكيلو)', price: '85 ج.م/ك', meta: 'توريد اليوم — متوفر 75 كجم', badge: 'فواكه موسمية' },
      { name: 'بوكس خضار الأسبوع الاقتصادي للعائلة', price: '185 ج.م', meta: 'طماطم + بطاطس + بصل + خيار + فلفل + ليمون', badge: 'بوكس توفير' },
    ],
    posCartItems: [
      { name: 'مانجو عويس إسماعيلاوي (وزن ميزان 2.500 كجم)', qty: '2.5×', total: '212.50 ج.م', sub: 'قراءة تلقائية من باركود الميزان الإلكتروني' },
      { name: 'بوكس خضار الأسبوع الاقتصادي للعائلة', qty: '1×', total: '185.00 ج.م', sub: 'تجهيز دليفري للمنزل' },
    ],
    posInvoiceTotal: '397.50 ج.م',
    posFooterNote: 'خصم الأوزان بالكيلو والجرام تلقائياً + دعم باركود الميزان (20-29) وطلبات الدليفري',
    hubTitle: 'إدارة استلام التوريد الصباحي وحاسبة الميزان وسجل الهالك اليومي للخضار والفاكهة',
    hubSubtitle: 'ضبط الفارق بين وزن القفص/السبت الصافي والهالك اليومي (الفرز الثاني والتالف) لمعرفة الربح الحقيقي',
    hubKpis: [
      { label: 'إجمالي مبيعات الأوزان اليوم', value: '640 كجم مباع', note: 'خضار وفاكهة وبوكسات' },
      { label: 'نسبة الهالك والفرز اليومي', value: '1.8% فقط', note: 'مراقبة دقيقة للتالف' },
      { label: 'طلبات بوكسات الدليفري', value: '34 طلب منزل', note: 'تجهيز وتوصيل سريع' },
    ],
    hubCards: [
      {
        title: 'حاسبة الميزان السريعة وتجهيز بوكسات العائلة والسلطة',
        status: 'مدمجة بالكاشير',
        details: ['حساب فوري لأي وزن بالكيلو والجرام أو البيع بمبلغ محدد (مثلاً بـ 50 جنيه فاكهة مشكلة) بضغطة زر'],
        accent: 'emerald',
      },
      {
        title: 'سجل خصم الهالك والفرز اليومي (Daily Spoilage Tracker)',
        status: 'رقابة مخزنية 100%',
        details: ['تسجيل أي وزن تالف أو جفاف طبيعي في الطماطم والموز والفراولة لخصمه من الجرد ومعرفة صافي ربح اليوم الفعلي'],
        accent: 'teal',
      },
    ],
    reportSales: '22,400 ج.م',
    reportNetProfit: '6,850 ج.م',
    reportVarianceItems: [
      { item: 'رصيد الفواكه المستوردة والموسمية (بالكيلو)', expected: '410 كجم', actual: '408.5 كجم', status: 'مطابق 99.6%' },
      { item: 'رصيد الخضروات الأساسية (بعد خصم الهالك المسجل)', expected: '850 كجم', actual: '850 كجم', status: 'مطابق 100%' },
    ],
    staffBiometricRole: 'مدير الفرع والتوريد · مسؤول ميزان وفرز · كاشير وتجهيز دليفري',
  },

  beauty_salon: {
    posCategories: ['الكل (68)', 'قص وتصفيف واستشوار', 'صبغات وبروتين وعلاج شعر', 'تنظيف بشرة وعناية', 'باكيدج عريس وعروسة VIP'],
    posQuickBarLabel: 'لوحة حجز المواعيد وعمولات المتخصصين:',
    posQuickBarChips: ['حجز موعد عميل/عميلة', 'اختيار الكوافير/الستايلست', 'باكيدج عروسة VIP', 'باكيدج عريس ملكي', 'تذكير واتساب بالموعد'],
    posProducts: [
      { name: 'جلسة بروتين برازيلي أصلي وعلاج شعر', price: '1,800 ج.م', meta: 'خصم 60ml بروتين خام + عمولة المتخصص 15%', badge: 'علاج شعر' },
      { name: 'باكيدج العروسة الملكي الكامل (VIP Bridal)', price: '4,500 ج.م', meta: 'ميكب ارتست + تسريحة + تنظيف بشرة + باديكير', badge: 'باكيدج VIP' },
      { name: 'قص شعر وتحديد لحية وسبا بخار رجالي', price: '220 ج.م', meta: 'شامل الماسك والفوطة الساخنة', badge: 'ركن رجالي' },
      { name: 'جلسة تنظيف بشرة عميق هيدرافيشيال', price: '550 ج.م', meta: 'شامل الأمبولات والماسكات العلاجية', badge: 'عناية بالبشرة' },
    ],
    posCartItems: [
      { name: 'جلسة بروتين برازيلي أصلي وعلاج شعر (المتخصص: كابتن سارة)', qty: '1×', total: '1,800 ج.م', sub: 'عمولة المتخصص (15% = 270 ج.م) مسجلة آلياً' },
      { name: 'سيروم أرجان مغربي أصلي للعناية المنزلية 100ml', qty: '1×', total: '380 ج.م', sub: 'خصم 1 عبوة من مخزن منتجات البيع' },
    ],
    posInvoiceTotal: '2,180.00 ج.م',
    posFooterNote: 'تسجيل اسم المصفف/المتخصص على الفاتورة لحساب العمولات + خصم جرامات الصبغة والبروتين',
    hubTitle: 'جدول حجوزات مواعيد العملاء وحاسبة عمولات المصففين واستهلاك الصبغات والبروتين',
    hubSubtitle: 'تنظيم المواعيد لمنع التكدس مع إرسال تأكيد الموعد على واتساب وحساب عمولة كل كوافير أوتوماتيكياً',
    hubKpis: [
      { label: 'حجوزات اليوم المؤكدة', value: '28 موعد محجوز', note: 'تأكيد فوري عبر واتساب' },
      { label: 'حساب عمولات المتخصصين', value: 'تلقائي 100%', note: 'نسبة % لكل خدمة منفذة' },
      { label: 'جرد الصبغات والبروتين', value: 'بالجرام والأمبول', note: 'منع هدر الخامات الغالية' },
    ],
    hubCards: [
      {
        title: 'حجز موعد جديد #SAL-409 — أ/ نورهان أحمد (باكيدج سهرة + صبغة)',
        status: 'موعد 05:00 م ✓',
        details: ['المتخصص: خبيرة الشعر ندى · العربون المدفوع: 300 ج.م', 'تم إرسال رسالة تأكيد الموعد للعميلة على واتساب بضغطة زر'],
        accent: 'emerald',
      },
      {
        title: 'حاسبة عمولات الكوافيرية والمتخصصين (Staff Commission Engine)',
        status: 'دقة مالية 100%',
        details: ['ربط كل خدمة في الفاتورة باسم المصفف الذي نفذها لحساب إجمالي شغله وعمولته اليومية والشهرية بدون أي خلافات'],
        accent: 'teal',
      },
    ],
    reportSales: '26,900 ج.م',
    reportNetProfit: '15,400 ج.م',
    reportVarianceItems: [
      { item: 'عبوات البروتين البرازيلي وأنابيب الصبغة الإيطالية', expected: '3,200 مل/جرام', actual: '3,195 مل/جرام', status: 'مطابق 99.8%' },
      { item: 'منتجات العناية المباعة للعملاء (شامبو / سيروم / أمبولات)', expected: '94 عبوة', actual: '94 عبوة', status: 'مطابق 100%' },
    ],
    staffBiometricRole: 'مدير الصالون · هير ستايلست ومصفف · أخصائي بشرة وصبغات · ريسبشن وكاشير',
  },
};

export const LandingSectorScreensPreview: React.FC<
  LandingSectorScreensPreviewProps
> = ({ sectorId, sectorTitle, onLaunchLiveSector }) => {
  const [activeScreenTab, setActiveScreenTab] = useState<
    'pos' | 'hub' | 'reports_biometrics'
  >('pos');

  const data =
    SECTOR_MOCKUP_MAP[sectorId] || SECTOR_MOCKUP_MAP.restaurant_cafe;

  return (
    <div className="rounded-3xl bg-[#F4F7F9] border border-slate-200/90 p-4 sm:p-6 lg:p-7 space-y-5">
      {/* Header & 3-Screen Switcher for this Sector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div className="space-y-1">
          <div className="text-xs font-bold text-[#134E5E]">
            معاينة حية من داخل النظام المخصص لهذا القطاع
          </div>
          <h4 className="text-base sm:text-lg font-black text-slate-800">
            شاشات منظومة حِسبة لقطاع: «{sectorTitle}»
          </h4>
        </div>

        {/* 3 Interactive Screen Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200/90 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveScreenTab('pos')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
              activeScreenTab === 'pos'
                ? 'bg-[#134E5E] text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>1. شاشة الكاشير (POS)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveScreenTab('hub')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
              activeScreenTab === 'hub'
                ? 'bg-[#134E5E] text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>2. شاشة التشغيل المتخصصة</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveScreenTab('reports_biometrics')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
              activeScreenTab === 'reports_biometrics'
                ? 'bg-[#134E5E] text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>3. شاشة الإدارة والبصمة والجرد</span>
          </button>
        </div>
      </div>

      {/* Simulated Application Window Frame (Calm Eye-Friendly Slate Frame) */}
      <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
        {/* Window Top Bar */}
        <div className="bg-[#1E293B] text-slate-100 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400/90" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-300/90" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/90" />
            <span className="mr-2 text-xs font-bold text-slate-200 break-words min-w-0">
              {activeScreenTab === 'pos'
                ? `تطبيق الكاشير المستقل (أوفلاين 100%) — ${sectorTitle}`
                : activeScreenTab === 'hub'
                ? `${data.hubTitle} — ${sectorTitle}`
                : `لوحة تحكم المالك + جرد المخزن + بصمة الموظفين — ${sectorTitle}`}
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-bold text-teal-200">
            <span className="flex items-center gap-1">
              <WifiOff className="h-3.5 w-3.5 text-emerald-300" />
              <span>يعمل بدون إنترنت + تزامن سحابي</span>
            </span>
          </div>
        </div>

        {/* SCREEN 1: POS VIEW PREVIEW */}
        {activeScreenTab === 'pos' && (
          <div className="p-4 sm:p-6 bg-[#F8FAFB] space-y-4">
            {/* Sector Quick Tools Bar */}
            <div className="rounded-xl bg-white border border-slate-200/80 p-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-[#134E5E]">
                {data.posQuickBarLabel}
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap">
                {data.posQuickBarChips.map((chip, idx) => (
                  <span
                    key={idx}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                      idx === 0
                        ? 'bg-[#134E5E] text-white'
                        : 'bg-[#F1F5F8] text-slate-700 border border-slate-200/80'
                    }`}
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Products Grid (7 Cols) */}
              <div className="lg:col-span-7 space-y-3">
                {/* Category Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap">
                  {data.posCategories.map((cat, i) => (
                    <span
                      key={i}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 ${
                        i === 0
                          ? 'bg-[#134E5E] text-white'
                          : 'bg-white text-slate-700 border border-slate-200/80'
                      }`}
                    >
                      {cat}
                    </span>
                  ))}
                </div>

                {/* 4 Sector Products */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {data.posProducts.map((prod, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl bg-white border border-slate-200/90 p-3.5 flex flex-col justify-between gap-2.5 shadow-2xs"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[11px] font-bold text-[#134E5E] bg-[#EEF6F7] px-2.5 py-0.5 rounded-md">
                          {prod.badge}
                        </span>
                        <span className="font-mono font-black text-[#134E5E] tabular-nums">
                          {prod.price}
                        </span>
                      </div>
                      <div>
                        <div className="text-xs sm:text-sm font-black text-slate-800">
                          {prod.name}
                        </div>
                        <div className="text-[11px] font-medium text-slate-500 mt-0.5">
                          {prod.meta}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Active Receipt / Cart Column (5 Cols) */}
              <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200/90 p-4 flex flex-col justify-between space-y-4 shadow-2xs">
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <span className="text-xs font-black text-slate-800">
                      فاتورة مبيعات #1089 · كاشير نشط
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700">
                      محفوظة لحظياً ✓
                    </span>
                  </div>

                  <div className="space-y-2">
                    {data.posCartItems.map((item, i) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-xl bg-[#F8FAFB] border border-slate-200/70 space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs font-black text-slate-800">
                          <span>
                            {item.qty} {item.name}
                          </span>
                          <span className="font-mono text-[#134E5E] tabular-nums">
                            {item.total}
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-slate-500">
                          {item.sub}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600">
                      الإجمالي المطلوب تحصيله:
                    </span>
                    <span className="text-base sm:text-lg font-black font-mono text-[#134E5E] tabular-nums">
                      {data.posInvoiceTotal}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold text-center">
                    <div className="py-1.5 rounded-lg bg-[#EEF6F7] text-[#134E5E] font-black">
                      نقدي (Cash)
                    </div>
                    <div className="py-1.5 rounded-lg bg-slate-100 text-slate-700">
                      فيزا (Visa)
                    </div>
                    <div className="py-1.5 rounded-lg bg-slate-100 text-slate-700">
                      إنستا باي / محفظة
                    </div>
                  </div>
                  <div className="w-full py-2.5 rounded-xl bg-[#134E5E] text-white text-xs font-black flex items-center justify-center gap-1.5">
                    <Printer className="h-3.5 w-3.5" />
                    <span>تحصيل وطباعة البون الحراري (F12)</span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium text-center">
                    {data.posFooterNote}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SCREEN 2: SPECIALIZED SECTOR HUB PREVIEW */}
        {activeScreenTab === 'hub' && (
          <div className="p-4 sm:p-6 bg-[#F8FAFB] space-y-4">
            <div className="rounded-xl bg-white border border-slate-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 overflow-hidden break-words">
              <div className="min-w-0">
                <h5 className="text-sm sm:text-base font-black text-slate-800 break-words">
                  {data.hubTitle}
                </h5>
                <p className="text-xs text-slate-500 font-medium mt-0.5 break-words">
                  {data.hubSubtitle}
                </p>
              </div>
              <span className="text-xs font-bold text-[#134E5E] bg-[#EEF6F7] px-3 py-1.5 rounded-xl self-start sm:self-auto max-w-full break-words text-center sm:text-right">
                أدوات هندسية مصممة لـ {sectorTitle}
              </span>
            </div>

            {/* 3 Sector KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {data.hubKpis.map((kpi, i) => (
                <div
                  key={i}
                  className="rounded-2xl bg-white border border-slate-200/90 p-4 space-y-1 shadow-2xs"
                >
                  <div className="text-xs font-bold text-slate-500">
                    {kpi.label}
                  </div>
                  <div className="text-base sm:text-lg font-black text-[#134E5E]">
                    {kpi.value}
                  </div>
                  <div className="text-[11px] font-medium text-emerald-700">
                    {kpi.note}
                  </div>
                </div>
              ))}
            </div>

            {/* 2 Detailed Operational Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.hubCards.map((card, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-white border border-slate-200/90 p-4 space-y-3 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <span className="text-xs sm:text-sm font-black text-slate-800">
                      {card.title}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50/80 px-2.5 py-0.5 rounded-lg shrink-0">
                      {card.status}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {card.details.map((line, lIdx) => (
                      <div
                        key={lIdx}
                        className="flex items-start gap-2 text-xs font-bold text-slate-700 leading-relaxed"
                      >
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SCREEN 3: ADMIN REPORTS, INVENTORY VARIANCE & BIOMETRIC FINGERPRINT */}
        {activeScreenTab === 'reports_biometrics' && (
          <div className="p-4 sm:p-6 bg-[#F8FAFB] space-y-4">
            {/* Financial & Biometric Summary Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-white border border-slate-200/90 p-4">
                <div className="text-xs font-bold text-slate-500">
                  إجمالي مبيعات الفرع (تقرير المالك)
                </div>
                <div className="text-lg font-black font-mono text-slate-800 mt-1 tabular-nums">
                  {data.reportSales}
                </div>
                <div className="text-[11px] font-medium text-emerald-700 mt-0.5">
                  متزامن لحظياً مع موبايل المالك ✓
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200/90 p-4">
                <div className="text-xs font-bold text-slate-500">
                  صافي الربح الفعلي (بعد التكلفة والمصروفات)
                </div>
                <div className="text-lg font-black font-mono text-emerald-700 mt-1 tabular-nums">
                  {data.reportNetProfit}
                </div>
                <div className="text-[11px] font-medium text-slate-500 mt-0.5">
                  مخفي تماماً عن شاشة الكاشير 🔒
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200/90 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">
                    جهاز بصمة الموظفين (ZKTeco)
                  </span>
                  <Fingerprint className="h-4 w-4 text-[#134E5E]" />
                </div>
                <div className="text-sm font-black text-[#134E5E] mt-1">
                  متصل عبر الشبكة / الفلاشة ✓
                </div>
                <div className="text-[11px] font-medium text-slate-600 mt-0.5">
                  {data.staffBiometricRole}
                </div>
              </div>
            </div>

            {/* Sector-Specific Inventory Audit Table */}
            <div className="rounded-2xl bg-white border border-slate-200/90 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <span className="text-xs sm:text-sm font-black text-slate-800 break-words">
                  تقرير المطابقة الجنائية للمخزون والخامات ({sectorTitle})
                </span>
                <span className="text-[11px] font-bold text-[#134E5E] shrink-0">
                  مقارنة الرصيد الدفتري بالجرد الفعلي
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {data.reportVarianceItems.map((v, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-[#F8FAFB] border border-slate-200/70 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-black text-slate-800">{v.item}</div>
                      <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                        المتوقع: {v.expected} · الفعلي: {v.actual}
                      </div>
                    </div>
                    <span className="text-[11px] font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg shrink-0">
                      {v.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Bar inside Preview: Launch Live System for this Sector */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
        <p className="text-xs font-bold text-slate-600">
          جميع الشاشات أعلاه مفعلة وجاهزة للتجربة الحية بنفسك داخل النظام الآن:
        </p>
        <button
          type="button"
          onClick={() => onLaunchLiveSector(sectorId)}
          className="w-full sm:w-auto px-5 py-3 rounded-xl bg-[#134E5E] hover:bg-[#0F3F4C] text-white text-xs font-black flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
        >
          <span>افتح وجرب نظام «{sectorTitle}» عملياً الآن</span>
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
