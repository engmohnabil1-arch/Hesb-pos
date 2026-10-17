import React, { useState } from 'react';
import {
  Utensils,
  Coffee,
  Scale,
  ShoppingBasket,
  Shirt,
  Dumbbell,
  Wrench,
  BookOpen,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  ShieldCheck,
  Store,
  Sparkles,
  Award,
  MessageCircle,
  Monitor,
  Printer,
  ScanBarcode,
  ScrollText,
  HardDrive,
  Tag,
  Check,
} from 'lucide-react';
import { BusinessActivityMode } from '../types';
import posTouchTerminalImg from '../assets/images/pos_touch_terminal_1791308616413.jpg';
import thermalReceiptPrinterImg from '../assets/images/thermal_receipt_printer_1791308629790.jpg';
import barcodeScannerPosImg from '../assets/images/barcode_scanner_pos_1791308645289.jpg';
import thermalPaperRollsImg from '../assets/images/thermal_paper_rolls_1791308655384.jpg';
import barcodeLabelPrinterImg from '../assets/images/barcode_label_printer_1791308668406.jpg';
import cashDrawerScaleImg from '../assets/images/cash_drawer_scale_1791308679016.jpg';

interface LandingActivitiesAndComparisonProps {
  onLaunchLiveDemo: (activity?: BusinessActivityMode) => void;
}

interface SpecializationShowcase {
  key: string;
  modeId: BusinessActivityMode;
  subModeKey?: 'gym_fitness' | 'hardware_electrical' | 'bookstore_stationary' | 'perfumery' | 'produce_market' | 'beauty_salon';
  titleAr: string;
  badgeAr: string;
  subtitleAr: string;
  icon: React.FC<{ className?: string }>;
  features: string[];
  exclusiveDifferentiators: string[];
  workflowSteps: string[];
}

const SPECIALIZATIONS_DATA: SpecializationShowcase[] = [
  {
    key: 'restaurant_cafe',
    modeId: 'restaurant_cafe',
    titleAr: '1. المطاعم والمشويات والوجبات السريعة',
    badgeAr: 'إدارة صالة + تيك أواي + دليفري + مطبخ KDS',
    subtitleAr:
      'منظومة متكاملة لإدارة المطاعم والمشويات تربط الكاشير بشاشة المطبخ (KDS) وخريطة الطاولات وحسابات الطيارين مع خصم مكونات الريسبي بالجرام تلقائياً.',
    icon: Utensils,
    features: [
      'خريطة صالة وطاولات تفاعلية مع دمج ونقل الطاولات وتقسيم الشيك (Split Bill) بين الأصدقاء',
      'شاشة مطبخ رقمية (KDS) فورية بالتنبيه الصوتي واللوني ومؤقت تأخير لكل أوردر',
      'نظام دليفري متكامل يسجل بيانات العميل تلقائياً ويحسب عهدة وعمولة كل طيار بدقة',
      'معادلات تصنيع وريسبي (BOM) تخصم اللحم والخبز والصوصات بالجرام مع كل ساندوتش أو وجبة',
      'زر إيقاف الأصناف النافدة مؤقتاً (وضع 86) بلمسة واحدة من الكاشير لمنع بيع صنف خلص من المطبخ',
      'عروض كومبو ذكية (Combo Deals) تطبق الخصم آلياً بمجرد اختيار مكونات الوجبة',
    ],
    exclusiveDifferentiators: [
      'فصل تام بين شاشة الكاشير وشاشة المطبخ والإدارة (الكاشير لا يرى الأرباح ولا يستطيع فتح الإدارة)',
      'حماية صارمة ضد التلاعب: أي إلغاء صنف بعد طباعته يتطلب باسورد المدير مع تحديد (مرتجع للمخزن أم هالك مفروم)',
      'منيو طاولات رقمي (QR Menu) مدمج مجاناً يطبع كارت الطاولة مع باسورد الـ Wi-Fi ويستقبل طلبات الصالة',
    ],
    workflowSteps: [
      'تسجيل الطلب (صالة / تيك أواي / دليفري)',
      'وصول لحظي لشاشة المطبخ KDS + تنبيه صوتي عند الجاهزية',
      'تقفيل الحساب وخصم الخامات آلياً من المخزن',
    ],
  },
  {
    key: 'cafe_only',
    modeId: 'cafe_only',
    titleAr: '2. الكافيهات والكوفي شوب والحلويات',
    badgeAr: 'واجهة باريستا فائقة السرعة + منيو QR',
    subtitleAr:
      'مصممة خصيصاً لسرعة الباريستا والكاشير في الكافيهات ومحال الحلويات والمخبوزات، مع تخصيص السكر والحليب والصوصات ونقاط ولاء العملاء.',
    icon: Coffee,
    features: [
      'اختيار فوري لمستوى السكر (سادة، على الريحة، مظبوط، زيادة، دايت) ونوع الحليب والإضافات بلمسة واحدة',
      'خيارات تقديم الحلويات والوافل (تقديم بالصالة، تغليف سفري، تسخين، إضافة صوص بستاشيو/نوتيلا/لوتس)',
      'محفظة نقاط ولاء وكاش باك مدمجة برقم موبايل العميل لتشجيع تكرار الزيارة',
      'منيو QR ذكي لكل طاولة يتيح للعميل تصفح المشروبات بالصور والطلب مباشرة من موبايله',
      'حساب دقيق لاستهلاك البن والحليب والأكواب الورقية والبلاستيكية ومنع الهدر',
      'تقفيل وردية أعمى (Blind Z-Report) يطابق الكاش والفيزا ومحافظ فودافون كاش وإنستا باي',
    ],
    exclusiveDifferentiators: [
      'أسرع شاشة باريستا تعمل في 3 نقرات فقط مع إمكانية تعليق الفاتورة واستدعائها بدون تعطيل الطابور',
      'إرسال ملخص مبيعات الكافيه وتقفيل الوردية والربح الصافي على واتساب المالك بضغطة زر واحدة',
      'قفل استراحة مؤقت للكاشير (صلاة / راحة) يحفظ الفواتير المفتوحة دون الحاجة لتقفيل الوردية',
    ],
    workflowSteps: [
      'اختيار المشروب وتخصيص السكر والإضافات',
      'تحضير فوري على شاشة البار',
      'إصدار البون الحراري وإضافة نقاط الولاء للعميل',
    ],
  },
  {
    key: 'patisserie_sweets',
    modeId: 'patisserie_sweets',
    titleAr: '3. الحلواني والباتيسري والمخبوزات (شرقي وغربي)',
    badgeAr: 'خصم وزن العلبة الفارغة + علب مشكل + استوديو التورت والصاجات',
    subtitleAr:
      'منظومة متكاملة لمصانع ومحلات الحلويات الشرقية والغربية والبيكري؛ تخصم وزن العلبة الفارغة على الميزان وتدير علب المشكل وحجوزات التورت وإنتاج الصواني والهالك.',
    icon: Sparkles,
    features: [
      'خصم تلقائي لوزن العلبة الفارغة أو الطبق الفويل (Tare Weight) عند البيع بالميزان + البيع بالمبلغ النقدي المباشر',
      'مُركّب علب الحلويات المشكل وبوكسات كحك العيد (تجميع عدة أصناف مختلفة الأسعار في علبة واحدة وخصم كل صنف بالجرام)',
      'استوديو حجوزات التورت والـ Custom Cakes (عدد الأدوار، حشو نص ونص، كتابة الإهداء، صورة غذائية، وعربون الحجز)',
      'دفتر تأمين استاندات الأفراح وصواني التقديم الاستيل القابلة للاسترداد عند إرجاع العميل للاستاند',
      'سجل إنتاج الصاجات والصواني وعيار الشربات لحساب تكلفة الكيلو الصافي بعد التسوية ونسبة الهدر',
      'إدارة صلاحية الفريش وتسوية البايت والهالك اليومي للمخبوزات والباتيه والكرواسون (خصم 50% أو إعدام)',
    ],
    exclusiveDifferentiators: [
      'يمنع خسارة المحل أو ظلم العميل على الميزان بفضل أزرار خصم وزن الفارغ (Tare) المدمجة لكل مقاس علبة',
      'الربط الكامل بين معمل الحلواني (استهلاك الدقيق والسمن البلدي والفستق والشربات) وصالة البيع وشاشة التزيين',
      'إرسال إيصال حجز التورتة وتفاصيل العربون وموعد الاستلام مباشرة على واتساب العميل بضغطة زر',
    ],
    workflowSteps: [
      'وزن الحلويات مع خصم وزن العلبة الفارغة أو تكوين علبة مشكل',
      'تسجيل حجز تورتة مناسبات بالعربون وتأمين الاستاند',
      'طباعة الفاتورة وخصم الأوزان بالجرام من إنتاج الصواني',
    ],
  },
  {
    key: 'coffee_mill_only',
    modeId: 'coffee_mill_only',
    titleAr: '4. محامص البن والعطارة والتمور',
    badgeAr: 'البيع بالوزن والجرام + التحميص والخلطات',
    subtitleAr:
      'النظام الوحيد المتخصص هندسياً لمحامص البن والعطارة؛ يقرأ باركود الميزان الإلكتروني تلقائياً ويحسب تكلفة التحميص ونسبة الهدر وخلطات البن.',
    icon: Scale,
    features: [
      'قراءة فورية لباركود الميزان الإلكتروني (EAN-13 البادئة 20 إلى 29) واستخراج الوزن والسعر تلقائياً',
      'أزرار أوزان جاهزة على الكاشير (ثمن كيلو 125g، ربع كيلو 250g، نصف كيلو 500g، كيلو) بضغطة زر',
      'وحدة إدارة دفعات التحميص (Roasting Batches) لحساب الوزن الأخضر قبل التحميص والوزن الصافي ونسبة الهدر',
      'تكوين ترويقات وخلطات البن (توليفة مخصوص، محوج دوبل، سادة، اسبريسو) مع خصم الحبهان والمستكة والبن الخام',
      'قسم كامل لمبيعات الجملة والتوزيع للكافيهات مع كشف حساب الآجل وحد الائتمان لكل عميل',
      'مراقبة أرصدة الخيش والشوالات الخام وتنبيهات إعادة الطلب من الموردين',
    ],
    exclusiveDifferentiators: [
      'حساب تكلفة الكيلو الصافي بعد التحميص والهدر الحقيقي تلقائياً وتحديث تكلفة الصنف في الكاشير',
      'الجمع بين البيع بالجرام على الميزان + مشروبات الكافيه تيك أواي + توزيع الجملة في نظام واحد',
      'يعمل 100% أوفلاين على أجهزة الكاشير مع دعم جميع موازين الباركود والطابعات الحرارية',
    ],
    workflowSteps: [
      'مسح باركود الميزان أو اختيار الوزن (125g / 250g / 500g)',
      'تحديد درجة الطحن والتحويجة',
      'طباعة الفاتورة وخصم الوزن بالجرام من المخزن',
    ],
  },
  {
    key: 'supermarket',
    modeId: 'supermarket',
    titleAr: '4. السوبر ماركت والهايبر والبقالة التموينية',
    badgeAr: 'كاشير باركود وميزان فائق السرعة + صلاحيات',
    subtitleAr:
      'كاشير فائق السرعة مصمم لضغط السوبر ماركت، يدعم قارئ الباركود الليزري وميزان الجبن واللحوم، مع تنبيهات تواريخ الصلاحية وحسابات الموردين.',
    icon: ShoppingBasket,
    features: [
      'مسح باركود فوري (أقل من 0.2 ثانية) مع دعم باركود الميزان لقسم الأجبان واللحوم الباردة والمخبوزات',
      'أزرار كميات سريعة (ربع كيلو، نصف كيلو، 1 قطعة، باكت 6 قطع، دستة/كرتونة 12) لتسريع البيع',
      'تعليق أكثر من فاتورة عميل في نفس الوقت واسترجاعها بضغطة زر لمنع تكدس الكاشير',
      'مراقبة تواريخ الصلاحية (Expiry Date) على كارت الصنف وتنبيه الإدارة بالأصناف قريبة الانتهاء والنواقص',
      'إدارة أذون استلام البضاعة من الموردين (GRN) وتحديث متوسط التكلفة والرصيد المخزني تلقائياً',
      'استرجاع جزئي لأي صنف من فاتورة سابقة مع إرجاعه للمخزن آلياً وتوثيق العملية في سجل الرقابة',
    ],
    exclusiveDifferentiators: [
      'استيراد وتصدير آلاف الأصناف والباركود والأسعار من شيت إكسيل (Excel CSV) في ثوانٍ معدودة',
      'شاشة عرض العميل التفاعلية (Customer Display) لعرض الأصناف والإجمالي ورمز الدفع للعميل أمام الكاشير',
      'إدارة توصيل المنازل (Home Delivery) بقاعدة بيانات عملاء المنطقة وتكرار آخر طلب بضغطة زر',
    ],
    workflowSteps: [
      'مسح باركود السلع أو باركود الميزان',
      'تحصيل نقدي أو فيزا أو دفع مختلط (كاش + فيزا)',
      'طباعة البون وتحديث المخزون لحظياً',
    ],
  },
  {
    key: 'retail_fashion',
    modeId: 'retail_fashion',
    titleAr: '5. محلات الملابس والأحذية والأزياء والتجزئة',
    badgeAr: 'مصفوفة مقاسات وألوان + استبدال واسترجاع',
    subtitleAr:
      'واجهة أنيقة متخصصة لمحلات الملابس والأحذية والبراندات، تدعم اختيار المقاس واللون في الفاتورة، تغليف الهدايا، وسياسة الاستبدال خلال 14 يوماً.',
    icon: Shirt,
    features: [
      'اختيار سريع للمقاس (S, M, L, XL, XXL, 3XL أو مقاسات الأحذية) واللون مباشرة داخل الفاتورة',
      'خيارات جاهزة لتغليف الهدايا وإرفاق كارت تبديل هدية وتعديلات المقاس بالترزي',
      'طباعة سياسة الاستبدال والاسترجاع (14 يوماً بأصل الفاتورة) تلقائياً أسفل البون الحراري',
      'إدارة الاستبدال والمرتجع الجزئي برقم الفاتورة أو الباركود مع ضبط رصيد كل موديل',
      'إدارة شحن الأوردرات أونلاين وحسابات شركات الشحن والمناديب وعهد التحصيل',
      'تحليل هندسة الموديلات (الأكثر مبيعاً والأعلى ربحية والرواكد الموسمية لتصفيتها في العروض)',
    ],
    exclusiveDifferentiators: [
      'حماية كاملة من تلاعب الكاشير بالخصومات: تحديد حد أقصى لخصم الكاشير وما زاد عنه يتطلب باسورد المالك',
      'توليد باركود تلقائي لأي موديل جديد غير مرقم وإضافته للمخزن ونقطة البيع فوراً',
      'متابعة مبيعات كل فرع وموظف مبيعات لحظياً من موبايل المالك في أي مكان',
    ],
    workflowSteps: [
      'مسح باركود القطعة أو اختيار الموديل',
      'تحديد المقاس واللون وخيارات الهدية',
      'إصدار فاتورة معتمدة شاملة ضمان الاستبدال',
    ],
  },
  {
    key: 'gym_fitness',
    modeId: 'gym_fitness',
    titleAr: '6. الجيم والنوادي الصحية ومراكز اللياقة',
    badgeAr: 'ثيم أخضر زمردي رياضي · رادار واتساب الاشتراكات + بوابة حضور ذكية + Freeze',
    subtitleAr:
      'نسخة مستقلة بالكامل للجيم والنوادي الصحية؛ تحل مشكلة نسيان مواعيد انتهاء اشتراكات الجيم وتجمع بين رادار تذكير الواتساب الآلي، بوابة الحضور بالباركود، تجميد العضوية، وكاشير البروتين بار بدون أي قوائم مطاعم أو دليفري.',
    icon: Dumbbell,
    features: [
      'رادار انتهاء الاشتراكات الصباحي: يفرز تلقائياً المشتركين الذين تنتهي باقتهم خلال 3 أيام والمنتهية باقتهم',
      'طابور رسائل واتساب بضغطة زر: يرسل رسالة تذكير باسم الكابتن وتاريخ الانتهاء وعرض التجديد مع علامة (تم التذكير ✓)',
      'بوابة حضور ذكية (Smart Gate) بالباركود أو البحث تصدر نغمة ولوناً فورياً (أخضر ساري / أصفر ينتهي قريباً / أحمر منتهي)',
      'تجميد الاشتراك المؤقت (Freeze / Unfreeze) بضغطة زر مع حفظ الأيام المتبقية وترحيل تاريخ الانتهاء تلقائياً عند العودة',
      'إصدار كارت عضوية رقمي (QR Membership Pass) لكل مشترك يشمل عداد الأيام المتبقية وحصص الـ PT والـ InBody',
      'كاشير وتقارير خاصة بالجيم فقط: باقات العضوية، عمولات كباتن الـ PT، وجرد البروتين بار والمكملات',
    ],
    exclusiveDifferentiators: [
      'نسخة مستقلة تماماً بلون أخضر زمردي رياضي خالية من أي مصطلحات مطاعم أو طاولات أو دليفري',
      'مستحيل أن ينسى موظف الريسبشن إبلاغ أي مشترك بقرب انتهاء اشتراكه بفضل الرادار الصباحي والإنذار الصوتي الأصفر عند البوابة',
      'إرسال كارت العضوية بالـ QR Code مباشرة على واتساب المشترك فور تسجيله بدون الحاجة لتكلفة كروت بلاستيكية',
    ],
    workflowSteps: [
      'مسح كارت المشترك على بوابة الحضور أو فتح رادار الواتساب',
      'تنبيه فوري للمشتركين قريبي الانتهاء + إرسال تذكير واتساب بضغطة زر',
      'تجديد الباقة أو تجميدها (Freeze) وإصدار الإيصال الحراري',
    ],
  },
  {
    key: 'hardware_electrical',
    modeId: 'electrical_hardware',
    titleAr: '7. الأدوات الكهربائية والعدد وقطع الغيار',
    badgeAr: 'ثيم كحلي صناعي وبرتقالي · البيع بالمتر واللفة + شهادة ضمان على البون',
    subtitleAr:
      'نسخة مستقلة بالكامل لمحلات الأدوات الكهربائية، العدد اليدوية، واللوازم الهندسية؛ تدعم البيع بالمتر أو اللفة وطباعة شهادة الضمان وخصم المقاولين والفنيين.',
    icon: Wrench,
    features: [
      'حاسبة فورية للبيع بالمتر أو اللفة أو القطعة (للأسلاك، الكابلات، الخراطيم، والمواسير) مع حساب الإجمالي لحظياً',
      'تحديد مدة الضمان لكل صنف (6 شهور / سنة / سنتين / 5 سنوات) وطباعتها كشهادة ضمان رسمية على البون الحراري',
      'أزرار خصم خاصة للفنيين والكهربائية والمقاولين (سعر جمهور / خصم فني 5% / 10% / 15%) بضغطة زر',
      'إدارة مبيعات التوريدات للمقاولين ومواقع التشطيبات بالآجل مع كشف حساب تفصيلي وسندات تحصيل الدفعات',
      'بحث فائق السرعة برقم القطعة (SKU / Part Number) أو الباركود أو المقاس بالمللي',
      'تقارير وجرد مخصص للكابلات المقطوعة بالمتر والليد والعدد اليدوية',
    ],
    exclusiveDifferentiators: [
      'طباعة مدة الضمان وتاريخ بداية ونهاية الضمان تحت كل صنف في الفاتورة الحرارية لحفظ حق المحل والعميل',
      'المرونة الكاملة في بيع نفس الكابل بالمتر المقطوع أو باللفة الكاملة مع حساب التكلفة والربح الصافي بدقة',
      'تسعير مزدوج يدعم البيع القطاعي بالمعرض وتوريدات المقاولين والفنيين في شاشة واحدة بدون تعقيد',
    ],
    workflowSteps: [
      'اختيار الكابل أو الصنف وإدخال الكمية بالمتر أو اللفة أو القطعة',
      'تحديد مدة الضمان ونسبة خصم الفني/المقاول',
      'طباعة الفاتورة المعتمدة شاملة شهادة الضمان الرسمي',
    ],
  },
  {
    key: 'bookstore_stationary',
    modeId: 'bookstore_stationary',
    titleAr: '8. المكتبات والقرطاسية ومراكز الطباعة والتصوير',
    badgeAr: 'ثيم أزرق أكاديمي · حاسبة تصوير وطباعة وتغليف + باركود الكتب والقرطاسية',
    subtitleAr:
      'نسخة مستقلة بالكامل للمكتبات ومراكز التصوير؛ تجمع بين كاشير باركود سريع للكتب الخارجية والأدوات المكتبية وبين حاسبة فورية لخدمات التصوير والطباعة الليزر والتغليف الحلزوني.',
    icon: BookOpen,
    features: [
      'حاسبة فورية لخدمات التصوير والطباعة: أدخل عدد الورق × سعر الورقة + تكلفة التغليف أو الكعب السلك بضغطة زر',
      'تسعير مرن لخدمات المكتبة (تصوير A4، طباعة ألوان ليزر، طباعة أبحاث ومذكرات جامعية، تغليف حراري وسلك)',
      'كاشير باركود متكامل لبيع الكتب الخارجية، الكشاكيل، الأقلام، رزم الورق، والشنط المدرسية',
      'تقارير جرد خاصة باستهلاك رزم الورق وأحبار ماكينات التصوير وسلك التغليف',
      'متابعة صافي ربح مركز التصوير والطباعة منفصلاً عن مبيعات الكتب والقرطاسية',
      'إدارة حسابات المدرسين والسناتر التعليمية والمدارس وتوريد المذكرات بالآجل',
    ],
    exclusiveDifferentiators: [
      'دمج حساب خدمات التصوير والطباعة والتغليف مع مبيعات الباركود للكتب والأدوات المكتبية في فاتورة واحدة خلال ثانية',
      'معرفة صافي ربح ماكينات التصوير والطباعة الفعلي بعد خصم تكلفة رزم الورق والأحبار والكهرباء',
      'واجهة مستقلة بلون أزرق أكاديمي مريح للعين تمنع ضياع جنيه واحد من حصيلة التصوير اليومية',
    ],
    workflowSteps: [
      'حساب عدد ورق التصوير والتغليف أو مسح باركود الكتب والأدوات المكتبية',
      'إضافة الخدمة والأصناف للفاتورة بضغطة زر',
      'تحصيل النقدية أو المحفظة الإلكترونية وطباعة الإيصال',
    ],
  },
  {
    key: 'perfumery',
    modeId: 'perfumery',
    titleAr: '9. محلات البرفانات والعطور التركيب والبخور',
    badgeAr: 'ثيم عنابي عود وذهبي ملكي · معمل تركيب الزجاجات بالجرام + أرشيف خلطات العملاء',
    subtitleAr:
      'نسخة مستقلة بالكامل لمعامل ومحلات العطور التركيب والبخور؛ تحسب تلقائياً تكلفة جرامات الزيت الخام مع الزجاجة الفارغة والكحول والمثبت حسب درجة التركيز، وتحفظ التركيبة المفضلة لكل عميل برقم موبايله.',
    icon: Sparkles,
    features: [
      'حاسبة تركيب زجاجة عطر فورية: اختر حجم الزجاجة (30 / 50 / 100 مل / تولة) ودرجة التركيز (25% / 35% / 45%) فيحسب النظام جرامات الزيت والسعر آلياً',
      'خلط أكثر من زيت عطري (Mix) في زجاجة واحدة مع حساب الكحول الطبي ونقط المثبت بدقة',
      'أرشيف البصمة العطرية للعملاء: حفظ تركيبة كل عميل برقم موبايله لإعادة تحضير نفس الزجاجة بضغطة زر عند عودته',
      'طباعة استيكر أنيق يلصق على الزجاجة (اسم العطر، التركيز، عدد الجرامات، وكود التركيبة)',
      'إدارة وجرد الزيوت العطرية الخام بالجرام، التولات، دهن العود، المسك، البخور، والزجاجات الكريستال الفارغة',
      'تقارير أرباح دقيقة تفصل تكلفة جرام الزيت الخام والزجاجة عن سعر البيع النهائي',
    ],
    exclusiveDifferentiators: [
      'أول كاشير عطور يحفظ تاريخ وخلطة كل عميل برقم الموبايل ليعيد تركيب نفس العطر والتركيز في ثانية واحدة',
      'ضبط صارم لمخزون عبوات الزيوت الخام السويسرية والفرنسية بالجرام لمنع الهدر أو العجز في المعمل',
      'ثيم عنابي عود وذهبي ملكي فاخر يعكس هوية محلات العطور والعود الراقية',
    ],
    workflowSteps: [
      'اختيار العطر الخام وحجم الزجاجة ودرجة التركيز أو استدعاء تركيبة عميل سابقة',
      'طباعة استيكر الزجاجة وإضافة التركيبة للفاتورة',
      'تحصيل الحساب وخصم الجرامات والزجاجة آلياً',
    ],
  },
  {
    key: 'produce_market',
    modeId: 'produce_market',
    subModeKey: 'produce_market',
    titleAr: '10. محلات الخضار والفاكهة والفرز الأول',
    badgeAr: 'ثيم أخضر مزرعة طازج · باركود الميزان + بوكسات العائلة + جرد الهالك اليومي',
    subtitleAr:
      'منظومة مفصلة خصيصاً لمحلات ومعارض الخضار والفاكهة الحديثة؛ تدعم البيع السريع بالميزان الإلكتروني أو بمبلغ محدد، وتجهيز بوكسات الخضار والفاكهة للدليفري، مع تسجيل الهالك والفرز الثاني يومياً لمعرفة صافي الربح الفعلي.',
    icon: ShoppingBasket,
    features: [
      'قراءة فورية لباركود الميزان الإلكتروني (البادئة 20-29) أو استخدام حاسبة الأوزان السريعة (ربع، نصف، كيلو، أو بيع بمبلغ مثل "بـ 50 جنيه تفاح")',
      'تجهيز وبيع بوكسات الخضار والفاكهة الجاهزة (بوكس خضار الأسبوع، بوكس فواكه الضيافة، شنطة السلطة والمحشي) لطلبات المنازل والدليفري',
      'سجل يومي للهالك والفرز الثاني (Daily Spoilage Log) لخصم الأوزان التالفة أو الجفاف الطبيعي من المخزن وحساب صافي الربح الحقيقي',
      'إدارة فواتير التوريد الصباحية من سوق الجملة/العبور وحساب صافي وزن الأقفاص والسبت بعد خصم الفارغ',
      'متابعة حسابات الموردين وتجار الجملة وطيارين توصيل الطلبات للمنازل',
      'شاشة لمس كبيرة وواضحة بصور الخضروات والفواكه تتيح للكاشير إتمام الفاتورة في ثنيتين',
    ],
    exclusiveDifferentiators: [
      'أول برنامج كاشير للخضار والفاكهة يفصل بين المبيعات الفعلية والهالك اليومي الطبيعي ليظهر لك مكسبك الحقيقي الصافي كل ليلة',
      'حاسبة ميزان ذكية تحول أي مبلغ يطلبه العميل إلى وزن دقيق بالجرام تلقائياً على الفاتورة',
      'يعمل 100% أوفلاين بدون إنترنت ويتحمل ضغط العمل السريع في أوقات الذروة والمواسم',
    ],
    workflowSteps: [
      'وزن الصنف على الميزان أو اختيار الوزن/المبلغ السريع من الشاشة',
      'إضافة أصناف الخضار والفاكهة أو البوكس الجاهز للفاتورة',
      'طباعة البون الحراري وخصم الأوزان بالكيلو والجرام آلياً',
    ],
  },
  {
    key: 'beauty_salon',
    modeId: 'beauty_salon',
    subModeKey: 'beauty_salon',
    titleAr: '11. الكوافير الحريمي والرجالي وصالونات التجميل (Beauty Salon & Barber)',
    badgeAr: 'ثيم وردي مخملي وبنفسجي أنيق · حجز المواعيد + عمولات المصففين + باكيدج العروسة والعريس',
    subtitleAr:
      'نسخة احترافية متكاملة لصالونات التجميل النسائية وبيوتي سنتر والباربر شوب الرجالي؛ تجمع بين جدول حجز المواعيد وتأكيد الواتساب، وحساب عمولة كل مصفف/متخصص تلقائياً، وجرد خامات البروتين والصبغات.',
    icon: Sparkles,
    features: [
      'جدول حجز مواعيد العملاء والعميلات بالتاريخ والساعة مع تحديد المتخصص/الكوافير وإرسال تأكيد الموعد عبر واتساب بضغطة زر',
      'محرك حساب عمولات المصففين والمتخصصين (Commission Engine): يربط كل خدمة في الفاتورة باسم منفذها ويحسب نسبته (10% / 15% / 20%...) أوتوماتيكياً',
      'إدارة باكيدجات العروسة والعريس (VIP Bridal & Groom Packages) وتسجيل العربون المدفوع والمتبقي عند يوم الحفل',
      'دمج فواتير الخدمات (قص، سشوار، صبغة، بروتين، تنظيف بشرة) مع بيع منتجات العناية الشخصية (شامبو، سيروم، حمام كريم) في فاتورة واحدة',
      'جرد دقيق لخامات الصالون الغالية (جرامات البروتين البرازيلي، أنابيب الصبغة، الأمبولات) لمنع الهدر والاستهلاك الشخصي',
      'ملف تاريخ لكل عميل/عميلة يسجل الخدمات السابقة ودرجات الصبغة المفضلة ونقاط الولاء',
    ],
    exclusiveDifferentiators: [
      'يقضي نهائياً على خلافات حساب عمولات الصنايعية والمصففين آخر اليوم أو آخر الشهر لأن كل خدمة مربوطة باسم منفذها على البون',
      'تذكير تلقائي للعملاء بمواعيد الجلسات عبر واتساب لتقليل إلغاء الحجوزات وتنظيم وقت الكراسي',
      'واجهة راقية جداً تليق بأفخم البيوتي سنتر والصالونات الرجالية مع عمل كامل بدون إنترنت',
    ],
    workflowSteps: [
      'حجز الموعد أو اختيار الخدمات والباكيدج وتحديد اسم المتخصص/المصفف',
      'حساب عمولة المتخصص تلقائياً وإضافة أي منتجات عناية مباعة',
      'تحصيل الحساب (كاش / فيزا / إنستا باي) وطباعة الفاتورة',
    ],
  },
];

const COMPARISON_ROWS = [
  {
    feature: 'العمل بدون إنترنت نهائياً (100% Offline) + ملفات مستقلة (.html / APK)',
    hesba: 'يعمل أوفلاين بالكامل + تحميل التطبيقات كملفات مستقلة تفتح على أي جهاز فوراً',
    traditional: 'يتوقف البيع عند انقطاع الإنترنت أو يتطلب سيرفر معقد',
  },
  {
    feature: 'فصل تطبيق الكاشير عن تطبيق الإدارة والمالك + قفل الجهاز عن بُعد',
    hesba: '3 تطبيقات مستقلة تماماً + إيقاف/تفعيل أي كاشير عن بُعد بكود 5 أرقام',
    traditional: 'شاشة واحدة غير معزولة يمكن للكاشير التجول فيها',
  },
  {
    feature: 'تغطية 12 تخصصاً (مطاعم · كافيهات · حلواني وباتيسري · محامص · ماركت · خضار وفاكهة · ملابس · كوافير وصالون · جيم · كهرباء · مكتبات · عطور)',
    hesba: 'واجهات وأدوات هندسية مفصلة لكل نشاط بدقة',
    traditional: 'قالب واحد جامد لا يناسب تفاصيل كل مهنة',
  },
  {
    feature: 'مصفوفة صلاحيات 3 مستويات (كاشير / مدير فرع / مالك) + قيد تسوية أخطاء مصروفات الكاشير',
    hesba: 'تحكم كامل في 16 صلاحية دقيقة + تصحيح خطأ المصروف بقيد تسوية دون مسح الأصل',
    traditional: 'صلاحيات جامدة وإما منع الكاشير تماماً أو السماح له بالمسح والتلاعب',
  },
  {
    feature: 'رادار واتساب لاشتراكات الجيم + بوابة حضور صوتية ولونية + تجميد (Freeze)',
    hesba: 'مدمج بالكامل ويمنع نسيان أي مشترك مع تذكير واتساب بضغطة زر',
    traditional: 'غير متوفر أو يتطلب برنامج جيم منفصل بتكلفة باهظة',
  },
  {
    feature: 'البيع بالمتر واللفة + طباعة شهادة الضمان + حاسبة تصوير المكتبات',
    hesba: 'حاسبات فورية مدمجة في شاشة الكاشير وتطبع الضمان على البون',
    traditional: 'حساب يدوي بالآلة الحاسبة عرضة للأخطاء',
  },
  {
    feature: 'دعم باركود الميزان الإلكتروني (20-29) وتكلفة التحميص والريسبي (BOM)',
    hesba: 'مدمج وجاهز للتشغيل الفوري بالجرام والمللي',
    traditional: 'غير متوفر أو يحتاج برمجة خارجية مكلفة',
  },
  {
    feature: 'تقفيل وردية أعمى (Blind Z-Report) + رقابة صارمة على الحذف والهالك',
    hesba: 'لا يرى الكاشير الرصيد المتوقع + أي حذف يتطلب باسورد المدير وتحديد السبب',
    traditional: 'يظهر الرصيد للكاشير قبل الجرد مما يسهل تسوية العجز',
  },
  {
    feature: 'شاشة المطبخ (KDS) + منيو الـ QR للطاولات + تقارير واتساب للمالك',
    hesba: 'مدمجة مجاناً بالكامل داخل المنظومة',
    traditional: 'رسوم واشتراكات شهرية إضافية لكل ميزة',
  },
  {
    feature: 'توريد أجهزة الهاردوير ومستلزمات التشغيل (أجهزة تاتش · طابعات · قارئ باركود · ورق كاشير)',
    hesba: 'توفير كافة أجهزة الكاشير والطابعات وقارئ الباركود ورولات الورق مع البرمجة والتركيب',
    traditional: 'بيع البرنامج فقط وترك العميل يبحث عن الأجهزة والتعريفات بمفرده',
  },
  {
    feature: 'نظام التسعير والتعاقد',
    hesba: 'تسعير عادل ومفصل حسب نوع نشاطك وحجم عملك (شهري / سنوي / مدى الحياة)',
    traditional: 'إيجار سنوي ثابت ومرتفع يفرض عليك ميزات لا تستخدمها',
  },
];

interface HardwareItem {
  id: string;
  category: 'terminals_printers' | 'scanners_drawers' | 'paper_consumables';
  titleAr: string;
  shortSpecAr: string;
  imageUrl: string;
  icon: React.FC<{ className?: string }>;
}

const POS_HARDWARE_CATALOG: HardwareItem[] = [
  {
    id: 'pos-touch-terminal',
    category: 'terminals_printers',
    titleAr: 'جهاز كاشير تاتش (All-in-One POS)',
    shortSpecAr: 'شاشة لمس 15.6" FHD · متوفر شاشة مفردة أو مزدوجة · معالج صناعي للخدمة الشاقة',
    imageUrl: posTouchTerminalImg,
    icon: Monitor,
  },
  {
    id: 'thermal-receipt-printer',
    category: 'terminals_printers',
    titleAr: 'برنتر فواتير كاشير حراري 80mm',
    shortSpecAr: 'طباعة فائقة السرعة 260مم/ث · قاطع أوتوماتيكي · توصيل USB + شبكة LAN',
    imageUrl: thermalReceiptPrinterImg,
    icon: Printer,
  },
  {
    id: 'barcode-scanner-1d-2d',
    category: 'scanners_drawers',
    titleAr: 'قارئ باركود ليزر وثنائي الأبعاد (1D / 2D)',
    shortSpecAr: 'يدوي سلكي · لاسلكي Wireless · مكتبي متعدد الاتجاهات للسوبر ماركت',
    imageUrl: barcodeScannerPosImg,
    icon: ScanBarcode,
  },
  {
    id: 'thermal-paper-rolls',
    category: 'paper_consumables',
    titleAr: 'ورق برنتر كاشير حراري وبكر استيكر',
    shortSpecAr: 'جميع مقاسات رولات الفواتير (80×80 · 80×70 · 57×40) وبكر استيكر الباركود',
    imageUrl: thermalPaperRollsImg,
    icon: ScrollText,
  },
  {
    id: 'barcode-label-printer',
    category: 'terminals_printers',
    titleAr: 'برنتر استيكر باركود وتكويد الأصناف',
    shortSpecAr: 'لطباعة ملصقات التسعير والملابس والصلاحيات والضمان بدقة عالية',
    imageUrl: barcodeLabelPrinterImg,
    icon: Tag,
  },
  {
    id: 'cash-drawer-and-scales',
    category: 'scanners_drawers',
    titleAr: 'درج نقدية معدني وميزان باركود إلكتروني',
    shortSpecAr: 'درج 5 خانات يفتح تلقائياً مع الفاتورة · ميزان يطبع باركود الوزن والسعر',
    imageUrl: cashDrawerScaleImg,
    icon: HardDrive,
  },
];

export const LandingActivitiesAndComparison: React.FC<
  LandingActivitiesAndComparisonProps
> = ({ onLaunchLiveDemo }) => {
  const [selectedKey, setSelectedKey] = useState<string>('restaurant_cafe');
  const [hardwareCategory, setHardwareCategory] = useState<
    'all' | 'terminals_printers' | 'scanners_drawers' | 'paper_consumables'
  >('all');
  const [selectedHardwareForQuote, setSelectedHardwareForQuote] = useState<string[]>([
    'pos-touch-terminal',
    'thermal-receipt-printer',
    'barcode-scanner-1d-2d',
    'thermal-paper-rolls',
  ]);

  const toggleHardwareSelection = (id: string) => {
    setSelectedHardwareForQuote((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const filteredHardware =
    hardwareCategory === 'all'
      ? POS_HARDWARE_CATALOG
      : POS_HARDWARE_CATALOG.filter((item) => item.category === hardwareCategory);

  const activeData =
    SPECIALIZATIONS_DATA.find((a) => a.key === selectedKey) ||
    SPECIALIZATIONS_DATA[0];
  const ActiveIcon = activeData.icon;

  const handleTrySpecialization = (spec: SpecializationShowcase) => {
    if (spec.subModeKey) {
      try {
        localStorage.setItem('hisba_general_sub_mode_v1', spec.subModeKey);
      } catch (_e) {}
    }
    onLaunchLiveDemo(spec.modeId);
  };

  return (
    <div className="bg-white">
      {/* =====================================================================
          1. 8 SPECIALIZED ACTIVITIES & COMPETITIVE ADVANTAGES SECTION
         ===================================================================== */}
      <section
        id="activities"
        className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10"
      >
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-[#0F4C5C] text-xs font-black">
            <Store className="h-3.5 w-3.5" />
            <span>8 تخصصات تجارية وخدمية في منظومة واحدة</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
            بماذا نتميز عن أي برنامج آخر في كل تخصص؟
          </h2>
          <p className="text-sm sm:text-base text-slate-600 font-medium">
            اختر تخصص نشاطك التجاري لتستعرض الأدوات الحصرية المصممة له والمميزات التي ننفرد بها، وجربها عملياً فوراً
          </p>
        </div>

        {/* 8 Specialization Selector Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {SPECIALIZATIONS_DATA.map((spec) => {
            const Icon = spec.icon;
            const isSelected = selectedKey === spec.key;
            return (
              <button
                key={spec.key}
                type="button"
                onClick={() => setSelectedKey(spec.key)}
                className={`p-2.5 sm:p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-md shadow-[#0F4C5C]/15'
                    : 'bg-slate-50 hover:bg-white text-slate-800 border-slate-200 hover:border-[#0F4C5C]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-white/15 text-teal-200'
                        : 'bg-white border border-slate-200 text-[#0F4C5C]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                      isSelected
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-white text-slate-500 border border-slate-200'
                    }`}
                  >
                    واجهة مخصصة
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-black leading-snug">
                  {spec.titleAr}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Specialization Deep Detail Card */}
        <div className="rounded-3xl bg-[#F8FAFC] border border-slate-200 p-5 sm:p-8 lg:p-10 space-y-8 shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Right 7 Cols: Features + What Makes Us Unique */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex items-center gap-3.5">
                <div className="h-13 w-13 rounded-2xl bg-[#0F4C5C] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <ActiveIcon className="h-6 w-6" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-black text-[#0F4C5C] bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-lg mb-1">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    <span>{activeData.badgeAr}</span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                    {activeData.titleAr}
                  </h3>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
                {activeData.subtitleAr}
              </p>

              {/* Core Specialization Features Grid */}
              <div className="space-y-2.5">
                <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#0F4C5C]" />
                  <span>الأدوات والإمكانيات المتخصصة داخل هذه الواجهة:</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeData.features.map((feat, i) => (
                    <div
                      key={i}
                      className="p-3.5 rounded-xl bg-white border border-slate-200 flex items-start gap-2.5 shadow-2xs"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span className="text-xs font-bold text-slate-800 leading-relaxed">
                        {feat}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Exclusive Competitive Differentiators Box */}
              <div className="rounded-2xl bg-[#0F172A] text-white p-5 border border-slate-800 space-y-3">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-amber-400">
                  <Award className="h-5 w-5 shrink-0" />
                  <span>بماذا ننفرد عن أي برنامج آخر في هذا التخصص؟</span>
                </div>
                <div className="space-y-2">
                  {activeData.exclusiveDifferentiators.map((diff, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 text-xs font-bold text-slate-200 leading-relaxed"
                    >
                      <span className="h-5 w-5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
                        ★
                      </span>
                      <span>{diff}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Left 5 Cols: Workflow Steps + Live Demo + Custom Quote CTA */}
            <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 space-y-5 shadow-xs">
              <div className="text-xs sm:text-sm font-black text-slate-900 border-b border-slate-100 pb-3">
                دورة العمل السريعة داخل هذه الواجهة:
              </div>
              <div className="space-y-3">
                {activeData.workflowSteps.map((step, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80"
                  >
                    <span className="h-7 w-7 rounded-lg bg-[#0F4C5C] text-white text-xs font-black flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="text-xs font-black text-slate-800 leading-relaxed">
                      {step}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleTrySpecialization(activeData)}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#0F4C5C] hover:bg-[#092E38] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
                >
                  <span>تجربة هذه الواجهة عملياً الآن</span>
                  <ArrowLeft className="h-4 w-4" />
                </button>

                <a
                  href={`https://wa.me/201151586158?text=${encodeURIComponent(
                    `السلام عليكم م/ محمد نبيل، أرغب في معرفة عرض السعر المخصص لنشاط: (${activeData.titleAr}).`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 font-black text-xs flex items-center justify-center gap-2 transition"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-600" />
                  <span>اطلب عرض سعر مخصص لهذا النشاط عبر واتساب</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. PREMIUM POS HARDWARE & CONSUMABLES SHOWCASE (VISUAL, CONCISE, ZERO PRICES)
         ===================================================================== */}
      <section
        id="hardware-ecosystem"
        className="py-16 sm:py-20 bg-slate-50 border-t border-slate-200"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Concise Executive Header + Filter Bar */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-black text-[#0F4C5C]">
                أجهزة ومستلزمات نقاط البيع الأصلية · توريد وتركيب وضمان
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
                أجهزة الكاشير والبرنترات ومستلزمات التشغيل
              </h2>
            </div>

            {/* Interactive Category Filter Control */}
            <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-2xs shrink-0">
              <button
                type="button"
                onClick={() => setHardwareCategory('all')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                  hardwareCategory === 'all'
                    ? 'bg-[#0F4C5C] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                الكل (6)
              </button>
              <button
                type="button"
                onClick={() => setHardwareCategory('terminals_printers')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                  hardwareCategory === 'terminals_printers'
                    ? 'bg-[#0F4C5C] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                أجهزة الكاشير والبرنترات
              </button>
              <button
                type="button"
                onClick={() => setHardwareCategory('scanners_drawers')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                  hardwareCategory === 'scanners_drawers'
                    ? 'bg-[#0F4C5C] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                قارئ الباركود والأدراج
              </button>
              <button
                type="button"
                onClick={() => setHardwareCategory('paper_consumables')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                  hardwareCategory === 'paper_consumables'
                    ? 'bg-[#0F4C5C] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ورق برنتر الكاشير
              </button>
            </div>
          </div>

          {/* Visual Hardware Cards Grid (Studio Photos + Concise Title + Direct Quote CTA) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredHardware.map((item) => {
              const isSelectedForBundle = selectedHardwareForQuote.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`group rounded-3xl bg-white border overflow-hidden flex flex-col justify-between transition-all ${
                    isSelectedForBundle
                      ? 'border-[#0F4C5C] ring-2 ring-[#0F4C5C]/15 shadow-lg'
                      : 'border-slate-200 hover:border-slate-300 shadow-xs'
                  }`}
                >
                  <div>
                    {/* Studio Product Photo */}
                    <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden border-b border-slate-100">
                      <img
                        src={item.imageUrl}
                        alt={item.titleAr}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <button
                        type="button"
                        onClick={() => toggleHardwareSelection(item.id)}
                        className={`absolute top-3 left-3 px-3 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1.5 backdrop-blur-md transition cursor-pointer shadow-sm ${
                          isSelectedForBundle
                            ? 'bg-[#0F4C5C] text-white'
                            : 'bg-white/90 text-slate-800 hover:bg-white'
                        }`}
                      >
                        <Check
                          className={`h-3.5 w-3.5 ${
                            isSelectedForBundle ? 'text-emerald-300' : 'text-slate-400'
                          }`}
                        />
                        <span>{isSelectedForBundle ? 'مُحدد بالباقة' : 'تحديد للباقة'}</span>
                      </button>
                    </div>

                    {/* Concise Title & 1-Line Spec */}
                    <div className="p-5 space-y-1.5">
                      <h3 className="text-base sm:text-lg font-black text-slate-900">
                        {item.titleAr}
                      </h3>
                      <p className="text-xs font-bold text-slate-500 leading-relaxed">
                        {item.shortSpecAr}
                      </p>
                    </div>
                  </div>

                  {/* Direct Quote Request Action */}
                  <div className="px-5 pb-5">
                    <a
                      href={`https://wa.me/201151586158?text=${encodeURIComponent(
                        `السلام عليكم م/ محمد نبيل، أرغب في طلب عرض سعر لـ: (${item.titleAr}).`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-[#0F4C5C] text-white font-black text-xs flex items-center justify-center gap-2 transition"
                    >
                      <MessageCircle className="h-4 w-4 text-emerald-400" />
                      <span>طلب عرض سعر</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Compact Combined Bundle Quote Bar */}
          <div className="rounded-3xl bg-[#0F172A] text-white p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg">
            <div className="space-y-1 text-center sm:text-right">
              <h3 className="text-base sm:text-lg font-black text-white">
                طلب عرض سعر باقة متكاملة (البرنامج + الأجهزة المحددة)
              </h3>
              <p className="text-xs text-slate-300 font-bold">
                تم تحديد ({selectedHardwareForQuote.length}) تجهيزات · توريد وتركيب وبرمجة فورية
              </p>
            </div>

            <a
              href={`https://wa.me/201151586158?text=${encodeURIComponent(
                `السلام عليكم م/ محمد نبيل، أرغب في طلب عرض سعر باقة متكاملة تشمل:\n${POS_HARDWARE_CATALOG.filter(
                  (h) => selectedHardwareForQuote.includes(h.id)
                )
                  .map((h) => `- ${h.titleAr}`)
                  .join('\n')}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition shrink-0"
            >
              <MessageCircle className="h-4 w-4" />
              <span>طلب عرض سعر الباقة عبر واتساب</span>
            </a>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. EXECUTIVE COMPARISON TABLE
         ===================================================================== */}
      <section className="py-16 sm:py-20 bg-[#F8FAFC] border-t border-slate-200/90">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-[#0F4C5C] text-xs font-black">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>مقارنة عملية شاملة</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              لماذا تتفوق منظومة حِسبة على البرامج التقليدية؟
            </h2>
          </div>

          <div className="rounded-3xl bg-white border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-[#0F172A] text-white text-xs sm:text-sm">
                    <th className="py-4 px-5 font-black">الميزة التشغيلية</th>
                    <th className="py-4 px-5 font-black text-teal-300">
                      منظومة حِسبة الذكية (Hesba POS)
                    </th>
                    <th className="py-4 px-5 font-bold text-slate-300">
                      البرامج التقليدية الأخرى
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
                  {COMPARISON_ROWS.map((row, idx) => (
                    <tr
                      key={idx}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-4 px-5 font-black text-slate-900">
                        {row.feature}
                      </td>
                      <td className="py-4 px-5 font-black text-emerald-700 bg-emerald-50/30">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span>{row.hesba}</span>
                        </div>
                      </td>
                      <td className="py-4 px-5 font-medium text-slate-500">
                        <div className="flex items-center gap-2">
                          <XCircle className="h-4 w-4 text-rose-500 shrink-0" />
                          <span>{row.traditional}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
