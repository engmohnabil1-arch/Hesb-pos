/**
 * HESBA POS — ANDROID CONTENT:// & OFFLINE STANDALONE APP BUILDER
 * -------------------------------------------------------------------
 * Why did the previous file break on Android?
 * 1. When Android opens a downloaded `.html` file from Downloads or WhatsApp,
 *    it opens it via `content://com.google.android.apps.nbu.files.provider/...`
 * 2. On `content://` URIs, Android Chrome BLOCKS `<script type="module">` and
 *    also blocks `window.history.replaceState` / `localStorage` if not wrapped safely!
 * 3. Also, inlining a string containing `</style>` inside `standaloneKeygenBuilder.ts`
 *    corrupted the outer HTML parser when bundled inside `Hesba-WebApp-Full.html`!
 *
 * Solution:
 * - Zero literal `</style>` or `</script>` tags inside strings (we use `\x3C/style>` and `\x3C/script>`).
 * - Classic `<script defer>` instead of `<script type="module">` so Android `content://` executes it 100% of the time!
 * - Safe `localStorage` & `sessionStorage` polyfill for `content://` and `file://` origins on Android!
 */

import { getOrCreateLocalBridgeToken } from './directPrinter';
import { resolveApiUrl } from './lanClient';
import { computeBootModeSignature } from './securityEngine';
import { auth } from './firebaseSync';
import {
  getActiveLicensePublicKeyHex,
  getPublicShareableOrigin,
  inspectSignedLicenseToken,
} from './licenseManager';
import {
  ALL_12_SECTORS_CATALOG,
  type SectorCatalogItem,
} from '../data/sectorsCatalog';
import type {
  HesbaMenuCatalogPackage,
  ParsedMenuParseResponse,
} from './menuCatalogPackage';

export { ALL_12_SECTORS_CATALOG, type SectorCatalogItem };

const htmlOpen = (tag: string) => ['<', tag, '>'].join('');
const htmlClose = (tag: string) => ['<', '/', tag, '>'].join('');

export function buildStandaloneSalesPlaybookHtml(): string {
  const S_OPEN = htmlOpen('script');
  const S_CLOSE = htmlClose('script');
  const ST_OPEN = htmlOpen('style');
  const ST_CLOSE = htmlClose('style');
  const H_OPEN = htmlOpen('head');
  const H_CLOSE = htmlClose('head');
  const B_OPEN = htmlOpen('body');
  const B_CLOSE = htmlClose('body');
  const T_OPEN = htmlOpen('title');
  const T_CLOSE = htmlClose('title');

  const sectors = [
    {
      code: 'INTRO',
      title: '🔥 الدخلة الذهبية لأي صاحب محل (أول 30 ثانية في المقابلة أو التليفون)',
      pain: 'التاجر المصري مش بيشتري زراير وشاشات.. التاجر بيشتري راحة باله وقفل حنفية السرقة والهدر في المحل.',
      pitch:
        '«بص يا فندم، أنا مش جايبلك مجرد برنامج كاشير يطبع ورقة.. أنا جايبلك سيستم اسمه (حِسبة) قافل كل الثغرات اللي بتضيع الفلوس في المحل:\n1️⃣ النسخة اللي بننزلهالك متفصلة على مقاس شغلك لوحده (مفيش زرار واحد زيادة يشتت الكاشير).\n2️⃣ الكاشير ليه شاشة بيع مقفولة، وإنت كصاحب مكان ليك شاشة إدارة ومكسب وتقارير خاصة بيك.\n3️⃣ تقفيل الوردية الأعمى آخر الليل: الكاشير بيكتب الفلوس اللي في إيده من غير ما يعرف السيستم حاسب كام، ولو فيه جنيه عجز بيظهرلك فوراً على موبايلك.\n4️⃣ شغال 100% أوفلاين على الكمبيوتر بدون نت وبيربط مباشرة بالطابعة الحرارية ودرج النقدية!»',
    },
    {
      code: 'RST',
      title: '1️⃣ قطاع المطاعم والمشويات والتيك أواي (RST)',
      pain: 'أوردر سقط في المطبخ، لحمة وفراخ بتستهلك من غير حساب دقيق، وطيارين الدليفري آخر اليوم حسابهم بيتلخبط.',
      pitch:
        '«يا حاج، وجع دماغ أي مطعم في 3 حاجات: أوردر سقط في المطبخ، لحمة وفراخ بتستهلك من غير ما تعرف راحت فين، وطيارين الدليفري آخر اليوم حسابهم بيتلخبط.\nفي سيستم (حِسبة للمطاعم):\n• أول ما الكاشير يضرب الأوردر بيسمع في نفس اللحظة على شاشة المطبخ بصوت جرس وتايمر.\n• كل ساندوتش أو وجبة مربوطة بوصفة المكونات بتخصم اللحمة والعيش والصوص بالجرام تلقائياً من المخزن.\n• ممنوع الكاشير يلغي صنف بعد ما اتطبع للمطبخ إلا بباسوردك إنت شخصياً مع تحديد (مرتجع للمخزن ولا هالك).\n• شاشة طاولات تفاعلية وتقسيم شيك ودليفري بيحسب عهدة كل طيار بالمليم.»',
    },
    {
      code: 'CAF',
      title: '2️⃣ قطاع الكافيهات والاسبريسو والبيكري والحلويات (CAF)',
      pain: 'زحمة الباريستا، طلبات مخصصة (سكر دايت / لبن شوفان)، وحجوزات تورت المناسبات بالعربون.',
      pitch:
        '«الكافيه شغله كله سرعة وتفاصيل.. الزبون عايز لاتيه بلبن شوفان وسكر دايت، وزبون تاني بيحجز تورتة عيد ميلاد وبيدفع عربون.\nفي سيستم (حِسبة للكافيهات):\n• الباريستا بيختار المشروب والسكر والإضافات في 3 لمسات بس.\n• فيه منيو QR ذكي لكل ترابيزة الزبون يفتحه بموبايله مع باسورد الواي فاي.\n• فيه شاشة حجوزات تورت المناسبات بالعربون والباقي وموعد التسليم.\n• بيخصم البن واللبن والأكواب الورقية مع كل كوباية عشان تعرف رصيد خاماتك بالظبط.»',
    },
    {
      code: 'SWT',
      title: '3️⃣ قطاع الحلواني والباتيسري والمخبوزات - شرقي وغربي (SWT)',
      pain: 'حساب وزن العلبة الفارغة على الميزان، تسعير العلبة المشكلة من كذا فئة، حجوزات التورت وتأمين استاندات الأفراح، وهدر كسر الصواني والمخبوزات البايتة.',
      pitch:
        '«يا حاج، شغل الحلواني الشرقي والغربي فيه تفاصيل دقيقة جداً بتفرق في مكسب آخر الشهر:\nفي سيستم (حِسبة للحلواني والباتيسري - SWT):\n• ميزان ذكي بيخصم وزن الكرتونة أو الصينية الفارغة (Auto-Tare) تلقائياً عشان الزبون ياخد وزنه صافي ومخزنك ميضربش.\n• شاشة (تشكيل علبة المشكل المتدرجة): لو الزبون بيشكل علبة فيها بسبوسة على بقلاوة فستق، كاونتر التوزين بيوزن كل فئة في نفس العلبة ويطلع باركود مجمع للكاشير.\n• استوديو حجز التورت الخاصة وتأمين الاستاند: استلام العربون، طباعة أمر شغل الشيف (المقاس والحشو والكتابة والصورة الغذائية)، وحجز مبلغ تأمين استاند التورتة المسترد.\n• شاشة تحويل الصاج وإعادة التدوير (Upcycling): استلام الصواني من المصنع مع نسبة التبخير، وتحويل كسر الكيك والشرقي لـ كاسات ترايفل وكيك بوبس وديسباسيتو بدل ما يترمي هالك!\n• حاسبة علب السبوع والمولد وكحك العيد، وخصم المخبوزات المسائي التلقائي (Happy Hour) عشان مفيش كرواسون أو باتيه يبات لثاني يوم!»',
    },
    {
      code: 'MIL',
      title: '4️⃣ قطاع محامص البن والعطارة والتمور (MIL)',
      pain: 'البيع بالجرام وبـ 50 جنيه، قراءة باركود الميزان، وحساب هدر التحميص وخلطات الحبهان والمستكة.',
      pitch:
        '«شغل المحمصة والعطارة كله جرامات وتحويج وهدر تحميص.. لو بعت بـ 50 جنيه بن محوج لازم السيستم يفهم ده كام جرام بالظبط ويخصم الحبهان والمستكة والبن الخام.\nفي سيستم (حِسبة للمحامص):\n• بيقرا باركود الميزان الإلكتروني أوتوماتيك، وفيه زراير سريعة (تمن كيلو، ربع، نص، كيلو).\n• بيحسبلك دفعة التحميص (دخلت كام كيلو بن أخضر وطلعوا كام صافي بعد الرطوبة والهدر وتكلفة الكيلو الصافي بقت كام).\n• وفيه قسم كامل لتوزيع الجملة والآجل للكافيهات والسوبر ماركت.»',
    },
    {
      code: 'MKT',
      title: '5️⃣ قطاع السوبر ماركت والبقالة والهايبر (MKT)',
      pain: 'طابور الكاشير، باركود ميزان الجبن واللانشون، تواريخ الصلاحية، وحسابات الموردين.',
      pitch:
        '«السوبر ماركت يعني طابور قدام الكاشير، وميزان جبن ولانشون، وبضاعة ليها تاريخ صلاحية، وموردين ليهم دفعات.\nفي سيستم (حِسبة للسوبر ماركت):\n• بيسحب الباركود في جزء من الثانية وبيقرا باركود ميزان الأجبان أوتوماتيك.\n• الكاشير يقدر يعلق فاتورة زبون نسي يجيب حاجة ويمشي اللي وراه من غير ما يعطل الطابور.\n• السيستم بينبهك قبل ما صلاحية أي صنف تنتهي وقبل ما النواقص تخلص، وبيمسك حسابات الموردين وفواتير الشراء بالكامل.»',
    },
    {
      code: 'FAS',
      title: '6️⃣ قطاع محلات الملابس والأحذية والأزياء (FAS)',
      pain: 'لخبطة المقاسات والألوان في المخزن، طباعة استيكر الباركود على التيكت، وسياسة الاستبدال 14 يوم.',
      pitch:
        '«أكبر مشكلة في محل اللبس إن الزبون يسأل على موديل مقاس L لون أسود والبياع يفضل يدور في المخزن، أو تيجي تعمل استبدال بعد أسبوع متعرفش القطعة اتباعت بكام.\nفي سيستم (حِسبة للملابس والأزياء):\n• كل موديل متسجل بمصفوفة المقاسات والألوان بتاعته.\n• بيطبعلك استيكر الباركود الحراري على التيكت (باسم المحل والمقاس واللون والسعر).\n• الفاتورة بتطلع مطبوع عليها سياسة الاستبدال 14 يوم، وفيه زرار (بون هدية) يطبع الفاتورة من غير السعر.»',
    },
    {
      code: 'GYM',
      title: '7️⃣ قطاع الجيم والنوادي الصحية ومراكز اللياقة (GYM)',
      pain: 'مشتركين اشتراكهم خلص ولسه بيدخلوا التمرين بسبب إحراج الريسبشن، وحساب أيام التجميد (Freeze).',
      pitch:
        '«أكتر حاجة بتخسر أي جيم إن مشترك اشتراكه خلص ولسه بيدخل التمرين عشان الريسبشن محرج منه أو مش واخد باله!\nفي سيستم (حِسبة للجيم):\n• كل مشترك بيطلعله كارت عضوية ذكي بـ QR Code.. أول ما يعديه على الكاشير، لو اشتراكه ساري بيديله إشارة خضراء ويفتح بوابة الدخول (Turnstile)، ولو منتهي بيضرب إنذار أحمر صوتي واضح!\n• فيه تجميد اشتراك (Freeze) بحساب الأيام أوتوماتيك، ورادار واتساب بيبعت للمشتركين اللي اشتراكهم هيخلص عشان يجددوا، مع كاشير كامل لبيع الميه والمكملات.»',
    },
    {
      code: 'ELC',
      title: '8️⃣ قطاع معارض الأدوات الكهربائية والعدد والسباكة (ELC)',
      pain: 'مقايسات تأسيس الشقق، مرتجع اللمبات بالضمان، وعمولات ودفاتر المقاولين والكهربائية.',
      pitch:
        '«تاجر الكهرباء والعدد بيبيع لزبون عادي بالقطعة، وبيبيع لمقاول أو صنايعي بأسعار جملة وبالأمتار واللفف، وعنده لمبات وكشافات بضمان استبدال.\nفي سيستم (حِسبة للأدوات الكهربائية):\n• بيعمل مقايسة تأسيس شقة كاملة ويطبعها عرض سعر رسمي للعميل، وبضغطة زرار يحولها لفاتورة مبيعات.\n• بيمسك سجل ضمان اللمبات والمعدات بالسيريال وتاريخ البيع عشان محدش يرجعلك لمبة مش من عندك.\n• بيحسب نسب وعمولات الكهربائية والفنيين ودفاتر الآجل للمقاولين.»',
    },
    {
      code: 'BKS',
      title: '9️⃣ قطاع المكتبات والأدوات المكتبية ومراكز الطباعة (BKS)',
      pain: 'حساب تصوير الورق والطباعة والتغليف مع الأدوات المكتبية، وباكيتات مواسم المدارس.',
      pitch:
        '«المكتبة فيها ضغط مواسم مدارس وكتب خارجية، وفيها تصوير ورق وطباعة ألوان وتغليف سلك طول اليوم.\nفي سيستم (حِسبة للمكتبات والطباعة):\n• فيه شاشة خاصة لأوامر التصوير والطباعة تحسب عدد الوشوش (أبيض وأسود أو ألوان) والتغليف وتجمعها على فاتورة الأدوات المكتبية في ثانية.\n• بيعملك باكيتات وعروض دخول المدارس الجاهزة بضغطة زرار، وبيراقب نواقص الكشاكيل والأقلام والكتب الخارجية أول بأول.»',
    },
    {
      code: 'PRF',
      title: '🔟 قطاع معامل ومحلات البرفانات والعطور التركيب (PRF)',
      pain: 'حساب جرامات الزيت الخام والكحول والإزازة الفاضية، وحفظ تركيبة الزبون بالجرام.',
      pitch:
        '«سر مكسب محل العطور في الجرامات: حطيت كام جرام زيت خام، وكام مللي كحول، وإيه مقاس الإزازة (30 ولا 50 ولا 100 مللي).\nفي سيستم (حِسبة للعطور والبرفانات):\n• فيه شاشة تركيب ذكية: تختار الإزازة ونوع العطر والتركيز، السيستم يخصم جرامات الزيت الخام من المخزن ويخصم الإزازة الفاضية والكحول أوتوماتيك!\n• والأجمل: بيحفظ (بصمة عطر الزبون) برقم موبايله.. يعني لما الزبون يرجعلك بعد شهرين يقولك عايز نفس التركيبة اللي فاتت، تكتب رقمه تطلعلك بالجرام!»',
    },
    {
      code: 'VEG',
      title: '1️⃣1️⃣ قطاع محلات الخضار والفاكهة والفرز الأول (VEG)',
      pain: 'البيع السريع بالميزان، وحساب الفرز التاني والهالك اليومي من كل قفص أو شوال.',
      pitch:
        '«محل الخضار والفاكهة شغله كله ميزان سريع، وتوريد مطاعم وفنادق، وبضاعة لو باتت بتنزل فرز تاني أو بتعمل هالك.\nفي سيستم (حِسبة للخضار والفاكهة):\n• بيقرا باركود الميزان في لمح البصر، أو تبيع بأزرار الوزن السريع على الشاشة التاتش.\n• فيه نظام لتسجيل الفرز التاني والهالك اليومي عشان تعرف مكسبك الصافي الحقيقي من كل قفص أو شوال استلمته من سوق العبور، مع شاشة دليفري سريعة لطلبات البيوت.»',
    },
    {
      code: 'SAL_MEN',
      title: '1️⃣2️⃣-أ قطاع صالون الحلاقة الرجالي (نسخة SAL-MEN مستقلة تماماً)',
      pain: 'حساب إيراد كل كرسي وعمولة كل حلاق، وفصل تام 100% عن أي خدمات حريمي.',
      pitch:
        '«يا فندم، النسخة دي مصممة مخصوص لصالون الحلاقة الرجالي ومفصولة 100% عن الحريمي.. كل اللي فيها خدمات رجالي وبس (قص شعر وتدريج، تحديد ذقن، فوطة سخنة، بخار وتنظيف بشرة، بروتين رجالي، وباكدج عريس VIP).\n• بتختار اسم الحلاق أو الكرسي اللي اشتغل مع الزبون في الفاتورة، وآخر اليوم السيستم بيطلعلك إيراد كل كرسي وعمولة كل صنايعي بالمليم!\n• الكاشير ميقدرش يلعب في الأسعار ولا يشوف إجمالي إيراد الصالون آخر الليل لأن التقفيل أعمى.»',
    },
    {
      code: 'SAL_WOM',
      title: '1️⃣2️⃣-ب قطاع الكوافير الحريمي والبيوتي سنتر (نسخة SAL-WOMEN مستقلة تماماً)',
      pain: 'حجوزات وعربون العرايس، عمولات الأخصائيات، وخصم جرامات الصبغة والبروتين من المخزن.',
      pitch:
        '«يا فندم، النسخة دي متفصلة مخصوص للكوافير الحريمي والبيوتي سنتر ومفصولة 100% عن الرجالي.. فيها كل خدمات السنتر (سيشوار وويفي، بروتين وفيلر معالجة، صبغة وهايلايت، باديكير وهارد جيل، وميك أب وحجز باكدج عروسة كاملة بالعربون).\n• بتختاري اسم الأخصائية في الفاتورة عشان السيستم يحسب عمولة كل واحدة أوتوماتيك.\n• بيخصم جرامات الصبغة والبروتين ومستحضرات العناية من المخزن، وبيمسك مواعيد وعربون العرايس والباقي عليهم بدقة تامة.»',
    },
  ];

  const cardsHtml = sectors
    .map(
      (s, i) => `
    <div class="card">
      <div class="sec-title">${s.title}</div>
      <div class="pain"><b>نقطة الوجع عند التاجر:</b> ${s.pain}</div>
      <div class="pitch" id="p_${i}">${s.pitch}</div>
      <div class="actions">
        <button type="button" class="btn btn-teal" onclick="copyById('p_${i}')">نسخ هذا الشرح</button>
        <button type="button" class="btn btn-green" onclick="sendWaById('p_${i}')">إرسال واتساب للعميل</button>
      </div>
    </div>`
    )
    .join('\n');

  return [
    '<!DOCTYPE html>',
    '<html lang="ar" dir="rtl">',
    H_OPEN,
    '<meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    T_OPEN + 'دليل الشرح والتسويق للقطاعات الـ 13 — منظومة حِسبة (م. محمد نبيل)' + T_CLOSE,
    ST_OPEN,
    '* { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif; }',
    'body { background: #F8FAFC; color: #0F172A; padding-bottom: 50px; direction: rtl; text-align: right; }',
    '.topbar { background: #0F172A; color: #FFFFFF; padding: 20px 16px; border-bottom: 4px solid #059669; position: sticky; top: 0; z-index: 50; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }',
    '.topbar-title { font-size: 18px; font-weight: 700; color: #FFFFFF; }',
    '.topbar-sub { font-size: 13px; color: #6EE7B7; font-weight: 600; margin-top: 4px; }',
    '.wrap { max-width: 860px; margin: 20px auto; padding: 0 14px; }',
    '.card { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 18px; margin-bottom: 16px; box-shadow: 0 1px 3px rgba(15,23,42,0.04); }',
    '.sec-title { font-size: 16px; font-weight: 700; color: #0F172A; margin-bottom: 8px; }',
    '.pain { font-size: 13px; background: #FFFBEB; color: #92400E; padding: 10px 12px; border-radius: 8px; margin-bottom: 10px; border: 1px solid #FDE68A; }',
    '.pitch { font-size: 14px; font-weight: 600; line-height: 1.9; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 14px; white-space: pre-wrap; color: #0F172A; }',
    '.actions { display: flex; gap: 10px; margin-top: 12px; }',
    '.btn { padding: 11px 16px; border-radius: 10px; border: none; font-size: 13px; font-weight: 700; cursor: pointer; flex: 1; text-align: center; }',
    '.btn-teal { background: #0F172A; color: #FFFFFF; }',
    '.btn-green { background: #059669; color: #FFFFFF; }',
    '.btn-print { background: #FFFFFF; color: #0F172A; flex: 0 0 auto; }',
    '.toast { position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); background: #059669; color: #FFF; padding: 10px 22px; border-radius: 10px; font-weight: 700; font-size: 13px; display: none; z-index: 999; }',
    '@media print { .topbar, .actions { display: none !important; } body { background: #FFF; } .card { break-inside: avoid; box-shadow: none; } }',
    ST_CLOSE,
    H_CLOSE,
    B_OPEN,
    '<div class="topbar">',
    '  <div>',
    '    <div class="topbar-title">دليل الشرح والتسويق للقطاعات الـ 13 (كلام ابن سوق وتجار)</div>',
    '    <div class="topbar-sub">خاص بـ م. محمد نبيل (01151586158 / 01018657101) — يعمل أوفلاين 100%</div>',
    '  </div>',
    '  <button type="button" class="btn btn-print" onclick="window.print()">طباعة الدليل ورق A4</button>',
    '</div>',
    '<div class="wrap">',
    cardsHtml,
    '</div>',
    '<div id="toast" class="toast">تم نسخ الشرح بنجاح</div>',
    S_OPEN,
    'function copyById(id) {',
    '  var el = document.getElementById(id); if (!el) return;',
    '  var txt = el.textContent || "";',
    '  var ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta);',
    '  if (navigator.clipboard) { try { navigator.clipboard.writeText(txt); } catch(e){} }',
    '  var t = document.getElementById("toast"); t.style.display = "block"; setTimeout(function(){ t.style.display = "none"; }, 2000);',
    '}',
    'function sendWaById(id) {',
    '  var el = document.getElementById(id); if (!el) return;',
    '  var txt = (el.textContent || "") + "\\n\\nللتجربة والتعاقد: م. محمد نبيل (01151586158)";',
    '  var a = document.createElement("a");',
    '  a.href = "https://wa.me/?text=" + encodeURIComponent(txt);',
    '  a.target = "_blank";',
    '  a.rel = "noopener noreferrer";',
    '  document.body.appendChild(a);',
    '  a.click();',
    '  setTimeout(function(){ if (a.parentNode) a.parentNode.removeChild(a); }, 500);',
    '}',
    S_CLOSE,
    B_CLOSE,
    htmlClose('html'),
  ].join('\n');
}

export function downloadStandaloneSalesPlaybook(): void {
  const htmlContent = buildStandaloneSalesPlaybookHtml();
  const fileName = 'Hesba-Sales-Playbook-Guide.html';
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 1500);
}

export function buildStandaloneDeliveryAggregatorBridgeHtml(): string {
  const H_OPEN = htmlOpen('head');
  const H_CLOSE = htmlClose('head');
  const B_OPEN = htmlOpen('body');
  const B_CLOSE = htmlClose('body');
  const ST_OPEN = htmlOpen('style');
  const ST_CLOSE = htmlClose('style');
  const T_OPEN = htmlOpen('title');
  const T_CLOSE = htmlClose('title');
  const S_OPEN = htmlOpen('script');
  const S_CLOSE = htmlClose('script');

  return [
    '<!DOCTYPE html>',
    '<html lang="ar" dir="rtl">',
    H_OPEN,
    '<meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    T_OPEN + 'كاشير وإدارة: وحدة ربط ماكينات الطلبات والتوصيل الخارجي — منظومة حِسبة (م. محمد نبيل)' + T_CLOSE,
    ST_OPEN,
    '* { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif; }',
    'body { background: #0B1120; color: #F8FAFC; padding-bottom: 60px; direction: rtl; text-align: right; }',
    '.topbar { background: #020617; color: #FFFFFF; padding: 20px 24px; border-bottom: 3px solid #059669; position: sticky; top: 0; z-index: 50; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }',
    '.brand { font-size: 19px; font-weight: 700; color: #FFFFFF; display: flex; align-items: center; gap: 10px; }',
    '.badge { background: rgba(5,150,105,0.18); color: #6EE7B7; padding: 4px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; border: 1px solid rgba(5,150,105,0.35); }',
    '.sub { font-size: 12px; color: #94A3B8; font-weight: 600; margin-top: 4px; }',
    '.container { max-width: 1040px; margin: 24px auto; padding: 0 16px; }',
    '.tabs { display: flex; gap: 8px; margin-bottom: 20px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 12px; overflow-x: auto; }',
    '.tab-btn { background: rgba(255,255,255,0.05); color: #CBD5E1; border: 1px solid rgba(255,255,255,0.1); padding: 10px 18px; border-radius: 10px; font-weight: 700; font-size: 13px; cursor: pointer; transition: 0.2s; white-space: nowrap; }',
    '.tab-btn.active { background: #059669; color: #FFFFFF; border-color: #059669; }',
    '.card { background: #0F172A; border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 22px; margin-bottom: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.3); }',
    '.card-title { font-size: 17px; font-weight: 700; color: #FFFFFF; margin-bottom: 10px; display: flex; align-items: center; gap: 8px; }',
    '.highlight-box { background: rgba(16,185,129,0.1); border: 1px solid rgba(16,185,129,0.3); color: #6EE7B7; padding: 14px 16px; border-radius: 10px; font-size: 13px; font-weight: 600; line-height: 1.8; margin-bottom: 16px; }',
    '.warning-box { background: rgba(245,158,11,0.1); border: 1px solid rgba(245,158,11,0.3); color: #FCD34D; padding: 14px 16px; border-radius: 10px; font-size: 13px; font-weight: 600; line-height: 1.8; margin-bottom: 16px; }',
    '.step-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; margin-top: 14px; }',
    '.step-card { background: #020617; border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 16px; }',
    '.step-num { font-size: 12px; font-weight: 700; color: #34D399; margin-bottom: 6px; }',
    '.step-title { font-size: 15px; font-weight: 700; color: #FFF; margin-bottom: 6px; }',
    '.step-desc { font-size: 12.5px; color: #94A3B8; line-height: 1.7; }',
    '.code-block { background: #020617; border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 14px; font-family: monospace; font-size: 12px; color: #38BDF8; white-space: pre-wrap; direction: ltr; text-align: left; margin: 10px 0; overflow-x: auto; }',
    '.btn-action { background: #059669; color: #FFF; border: none; padding: 11px 18px; border-radius: 10px; font-weight: 700; font-size: 13px; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; }',
    '.btn-action:hover { background: #10B981; }',
    '.sim-btn-row { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 14px; }',
    '.sim-btn { background: #1E293B; border: 1px solid rgba(255,255,255,0.15); color: #FFF; padding: 10px 16px; border-radius: 10px; font-size: 13px; font-weight: 700; cursor: pointer; }',
    '.sim-btn:hover { border-color: #059669; color: #6EE7B7; }',
    '.order-feed { background: #020617; border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 16px; margin-top: 16px; min-height: 140px; font-size: 13px; }',
    '.order-tag { display: inline-block; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; margin-left: 6px; }',
    '.tag-talabat { background: #EA580C; color: #FFF; }',
    '.tag-jahez { background: #DC2626; color: #FFF; }',
    '.tag-hunger { background: #CA8A04; color: #FFF; }',
    ST_CLOSE,
    H_CLOSE,
    B_OPEN,
    '<div class="topbar">',
    '  <div>',
    '    <div class="brand">',
    '      <span>حِسبة — كل شغلك محسوب</span>',
    '      <span class="badge">كاشير وإدارة • ربط ماكينات الطلبات</span>',
    '    </div>',
    '    <div class="sub">وحدة ربط ماكينات وتطبيقات التوصيل الخارجي (طلبات، جاهز، هنقرستيشن، مرسول) — إعداد م. محمد نبيل (01151586158)</div>',
    '  </div>',
    '  <button type="button" class="btn-action" onclick="window.print()">طباعة دليل الربط</button>',
    '</div>',
    '<div class="container">',
    '  <div class="tabs">',
    '    <button type="button" class="tab-btn active" onclick="switchTab(\'arch\')">1. المعمارية وحل أزمة المطاعم والكافيهات</button>',
    '    <button type="button" class="tab-btn" onclick="switchTab(\'sim\')">2. محاكي الأوردرات الخارجي الحي</button>',
    '    <button type="button" class="tab-btn" onclick="switchTab(\'setup\')">3. أكواد الربط والإعداد السريع</button>',
    '  </div>',
    '  <div id="tab-arch" class="tab-content">',
    '    <div class="card">',
    '      <div class="card-title">المشكلة التي يعاني منها كل كاشير ومدير مطعم</div>',
    '      <div class="warning-box">في غالبية المطاعم، توجد ماكينة أو تابلت منفصل لمنصات التوصيل (مثل ماكينة طلبات أو تابلت هنقرستيشن أو جاهز). عندما يطلب الزبون، يخرج إيصال رول ورق من الماكينة، فيضطر الكاشير يدوياً لمسك الورقة وإعادة كتابة ونقر جميع الأصناف والملاحظات داخل سيستم الكاشير! هذا يسبب بطئاً وتأخيراً وطوابير وقت الذروة، فضلاً عن أخطاء الإدخال وعدم انضباط المخزن والريسبي.</div>',
    '      <div class="card-title">الحل المدمج في «حِسبة — كل شغلك محسوب» ككاشير وإدارة</div>',
    '      <div class="highlight-box">ربط مباشر يستقبل أوردر منصة التوصيل فور اعتماده، فيتم إدراجه كفاتورة كاشير معتمدة أوتوماتيكياً، وبث بون التحضير فوراً لشاشة المطبخ KDS وطابعة البون، وخصم مكونات المخزن والريسبي لحظياً دون لمس لوحة المفاتيح.</div>',
    '      <div class="step-grid">',
    '        <div class="step-card">',
    '          <div class="step-num">الطريقة 01 · الربط السحابي</div>',
    '          <div class="step-title">استقبال تلقائي من منصات التوصيل</div>',
    '          <div class="step-desc">استقبال إشعار الأوردر فورياً من بوابة المنصة مباشرة إلى كاشير حِسبة، ليدخل في ثانية واحدة للمطبخ وحسابات اليومية.</div>',
    '        </div>',
    '        <div class="step-card">',
    '          <div class="step-num">الطريقة 02 · المسح الفوري</div>',
    '          <div class="step-title">مسح باركود إيصال الماكينة</div>',
    '          <div class="step-desc">مسح الـ QR أو الباركود المطبوع على إيصال ماكينة التوصيل بكاميرا الكاشير أو قارئ الباركود، فيقوم النظام بتفكيك الأصناف والأسعار وفتح الفاتورة بلمسة واحدة.</div>',
    '        </div>',
    '        <div class="step-card">',
    '          <div class="step-num">الطريقة 03 · الربط الداخلي</div>',
    '          <div class="step-title">ربط إشعارات تابلت التوصيل</div>',
    '          <div class="step-desc">استقبال إشعارات الأوردرات من تابلت التوصيل وإرسالها تلقائياً إلى كاشير حِسبة عبر شبكة المحل الداخلية حتى بدون إنترنت.</div>',
    '        </div>',
    '      </div>',
    '    </div>',
    '  </div>',
    '  <div id="tab-sim" class="tab-content" style="display:none;">',
    '    <div class="card">',
    '      <div class="card-title">محاكي استقبال أوردرات ماكينات التوصيل الخارجي</div>',
    '      <p style="color:#94A3B8; font-size:13px; margin-bottom:12px;">انقر على أي من الأزرار بالأسفل لتجربة كيف يستقبل كاشير وإدارة حِسبة أوردر التوصيل ويحوله لحظياً لفاتورة وطباعة مطبخ:</p>',
    '      <div class="sim-btn-row">',
    '        <button type="button" class="sim-btn" onclick="simulateOrder(\'talabat\')">محاكاة أوردر (طلبات - 2 برجر سنجل + بطاطس)</button>',
    '        <button type="button" class="sim-btn" onclick="simulateOrder(\'hungerstation\')">محاكاة أوردر (هنقرستيشن - بيتزا رانش وسط)</button>',
    '        <button type="button" class="sim-btn" onclick="simulateOrder(\'jahez\')">محاكاة أوردر (جاهز - 2 فلات وايت + كوكيز)</button>',
    '        <button type="button" class="sim-btn" onclick="clearFeed()" style="background:#7F1D1D; color:#FECACA;">مسح السجل</button>',
    '      </div>',
    '      <div id="orderFeed" class="order-feed">',
    '        <div style="color:#64748B;">في انتظار استقبال أوردرات من محاكي الماكينات...</div>',
    '      </div>',
    '    </div>',
    '  </div>',
    '  <div id="tab-setup" class="tab-content" style="display:none;">',
    '    <div class="card">',
    '      <div class="card-title">خطوات ربط جهاز التوصيل بكاشير حِسبة</div>',
    '      <div class="highlight-box">١. تأكد أن تابلت التوصيل وجهاز الكاشير متصلان على نفس شبكة المحل (Wi-Fi).<br />٢. فعّل استقبال أوردرات التوصيل من إعدادات أجهزة الكاشير داخل البرنامج.<br />٣. امسح باركود الربط السريع أو أدخل رمز المتجر ليتم ترحيل الأوردرات والعمولات للمطبخ واليومية تلقائياً.</div>',
    '    </div>',
    '  </div>',
    '</div>',
    S_OPEN,
    'function switchTab(t) {',
    '  document.querySelectorAll(".tab-btn").forEach(function(b){ b.classList.remove("active"); });',
    '  document.querySelectorAll(".tab-content").forEach(function(c){ c.style.display = "none"; });',
    '  if (t === "arch") { document.querySelectorAll(".tab-btn")[0].classList.add("active"); document.getElementById("tab-arch").style.display = "block"; }',
    '  if (t === "sim") { document.querySelectorAll(".tab-btn")[1].classList.add("active"); document.getElementById("tab-sim").style.display = "block"; }',
    '  if (t === "setup") { document.querySelectorAll(".tab-btn")[2].classList.add("active"); document.getElementById("tab-setup").style.display = "block"; }',
    '}',
    'function simulateOrder(plat) {',
    '  var feed = document.getElementById("orderFeed");',
    '  var now = new Date().toLocaleTimeString("ar-EG");',
    '  var card = document.createElement("div");',
    '  card.style.cssText = "background:#0F172A; border:1px solid #334155; border-radius:12px; padding:12px; margin-bottom:10px; animation:fadeIn 0.3s ease;";',
    '  var tag = plat === "talabat" ? "<span class=\'order-tag tag-talabat\'>طلبات Talabat</span>" : (plat === "jahez" ? "<span class=\'order-tag tag-jahez\'>جاهز Jahez</span>" : "<span class=\'order-tag tag-hunger\'>هنقرستيشن Hungerstation</span>");',
    '  var ordId = "ORD-" + Math.floor(10000 + Math.random() * 90000);',
    '  var details = plat === "talabat" ? "2x برجر سنجل كومبو + بطاطس حجم كبير (إجمالي: 340 ج.م)" : (plat === "jahez" ? "2x فلات وايت حليب لوز + كوكيز شوكولاتة (إجمالي: 180 ج.م)" : "1x بيتزا رانش وسط + أصابع موزاريلا (إجمالي: 260 ج.م)");',
    '  card.innerHTML = "<div style=\'display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;\'><strong>" + tag + " #" + ordId + "</strong><span style=\'color:#94A3B8; font-size:11px;\'>" + now + "</span></div><div style=\'color:#E2E8F0; font-size:12.5px;\'>" + details + "</div><div style=\'margin-top:8px; display:flex; gap:6px; font-size:11px; font-weight:700; color:#10B981;\'><span>تم إدراج الفاتورة في كاشير حِسبة</span> · <span>تم الإرسال لشاشة المطبخ KDS</span> · <span>تم خصم ريسبي المخزن</span></div>";',
    '  if (feed.children.length === 1 && feed.children[0].textContent.indexOf("في انتظار") !== -1) { feed.innerHTML = ""; }',
    '  feed.insertBefore(card, feed.firstChild);',
    '}',
    'function clearFeed() {',
    '  document.getElementById("orderFeed").innerHTML = "<div style=\'color:#64748B;\'>تم مسح السجل. في انتظار أوردر جديد...</div>";',
    '}',
    S_CLOSE,
    B_CLOSE,
    htmlClose('html'),
  ].join('\n');
}

export function downloadStandaloneDeliveryAggregatorBridge(): void {
  const htmlContent = buildStandaloneDeliveryAggregatorBridgeHtml();
  const fileName = 'Hesba-Delivery-Aggregator-Bridge.html';
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 1500);
}

function triggerFileDownload(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 2000);
}

export type StandaloneBundleTarget =
  | 'pos'
  | 'admin'
  | 'kds'
  | 'full';

export interface StandaloneBundleBuildOptions {
  explicitIdToken?: string;
  customStoreName?: string;
  storeCloudCode?: string;
  embeddedLicenseToken?: string;
  preloadedCoreHtml?: string;
  preloadedMenu?: HesbaMenuCatalogPackage | null;
  bridgeToken?: string;
}

export interface MenuVisionPagePayload {
  label: string;
  mimeType: string;
  base64Data: string;
}

export async function parseMenuPagesViaOwnerVault(
  params: {
    pages: MenuVisionPagePayload[];
    businessType: string;
    storeName?: string;
    defaultCostPct?: number;
  },
  explicitIdToken?: string,
  externalSignal?: AbortSignal
): Promise<ParsedMenuParseResponse> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('لا يوجد اتصال بالإنترنت حالياً — تأكد من الشبكة وأعد المحاولة.');
  }

  const bodyStr = JSON.stringify(params);
  if (bodyStr.length > 25_000_000) {
    throw new Error(
      'إجمالي حجم الصور المرفوعة كبير جداً (يتجاوز الحد المسموح) — قلل عدد الصفحات أو حاول على دفعتين.'
    );
  }

  const headers = await getOwnerVaultAuthHeaders(explicitIdToken);
  const controller = new AbortController();
  let timedOut = false;
  let abortedByUser = false;

  const onExternalAbort = () => {
    abortedByUser = true;
    controller.abort();
  };
  if (externalSignal) {
    if (externalSignal.aborted) {
      throw new Error('تم إلغاء تحليل صور المنيو.');
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 60_000);

  const proto = typeof window !== 'undefined' ? window.location.protocol : 'https:';
  const endpoint =
    proto === 'http:' || proto === 'https:'
      ? '/api/vault/parse-menu'
      : `${getPublicShareableOrigin()}/api/vault/parse-menu`;

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: bodyStr,
    });
    const data = (await resp.json().catch(() => ({}))) as ParsedMenuParseResponse & {
      code?: string;
    };
    if (!resp.ok || !data.ok) {
      if (resp.status === 401 || resp.status === 403) {
        throw new Error(
          data.error ||
            'انتهت صلاحية جلسة المالك أو الحساب غير مصرح له — أعد تسجيل الدخول بحساب المالك وحاول مجدداً.'
        );
      }
      if (resp.status === 413) {
        throw new Error(
          data.error || 'حجم الصور كبير جداً على الخادم — قلل عدد الصفحات وحاول مجدداً.'
        );
      }
      if (resp.status === 429) {
        throw new Error(
          data.error ||
            'تم تجاوز الحد المسموح للطلبات مؤقتاً — انتظر دقيقة ثم أعد المحاولة.'
        );
      }
      if (resp.status === 503 || data.code === 'GEMINI_KEY_MISSING') {
        throw new Error(
          data.error ||
            'خدمة التحليل البصري الذكي غير مفعّلة على الخادم حالياً.'
        );
      }
      if (resp.status === 504 || data.code === 'VISION_TIMEOUT') {
        throw new Error(
          data.error ||
            'انتهت مهلة تحليل المنيو على الخادم — قلل عدد الصور وحاول مرة أخرى.'
        );
      }
      throw new Error(
        data.error || 'تعذر تحليل المنيو من الخادم حالياً.'
      );
    }
    return data;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (abortedByUser) {
        throw new Error('تم إلغاء تحليل صور المنيو.');
      }
      if (timedOut) {
        throw new Error(
          'استغرق تحليل المنيو أكثر من ٦٠ ثانية — حاول تقليل عدد الصور إلى ٢–٣ صور وأعد المحاولة.'
        );
      }
      throw new Error('تم إيقاف طلب التحليل.');
    }
    if (err instanceof TypeError) {
      throw new Error(
        'تعذر الاتصال بخادم التحليل (تحقق من استقرار الإنترنت أو أن السيرفر يعمل وحاول مجدداً).'
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export interface OwnerVaultBackendStatus {
  ok: boolean;
  ownerEmail?: string;
  geminiConfigured?: boolean;
  coreBundleReady: boolean;
  coreBundleSizeBytes: number;
  coreBundleUpdatedAt: string | null;
  coreBundleHash?: string | null;
  latestSourceUpdatedAt?: string | null;
  coreBundleStale?: boolean;
  coreBundleRebuilt?: boolean;
  coreBundleError?: string | null;
  authorityConsoleReady: boolean;
  authorityConsoleSizeBytes: number;
  signingKeyConfigured?: boolean;
  signingKeySource?: 'env' | 'local_file' | 'none';
  publicKeyHex?: string;
  matchesDefaultPublicKey?: boolean;
}

async function getOwnerVaultAuthHeaders(
  explicitIdToken?: string
): Promise<Record<string, string>> {
  let token = (explicitIdToken || '').trim();
  if (!token && auth?.currentUser) {
    try {
      token = await auth.currentUser.getIdToken();
    } catch (_e) {
      token = '';
    }
  }
  if (!token) {
    throw new Error(
      'الوصول مرفوض: يتطلب تجهيز وتنزيل حزم التشغيل تسجيل الدخول بحساب المالك الرسمي داخل الخزنة السرية.'
    );
  }
  return { Authorization: `Bearer ${token}` };
}

export async function fetchOwnerVaultStatus(
  explicitIdToken?: string,
  options?: { skipAutoBuild?: boolean }
): Promise<OwnerVaultBackendStatus> {
  const headers = await getOwnerVaultAuthHeaders(explicitIdToken);
  const query = options?.skipAutoBuild ? '?autoBuild=0' : '';
  const res = await fetch(resolveApiUrl(`/api/vault/status${query}`), {
    cache: 'no-store',
    headers,
  });
  if (!res.ok) {
    let errText = 'تعذر التحقق من حالة الخزنة السرية على الخادم';
    try {
      const payload = (await res.json()) as { error?: string };
      if (payload?.error) errText = payload.error;
    } catch {}
    throw new Error(errText);
  }
  return (await res.json()) as OwnerVaultBackendStatus;
}

export async function initOwnerSigningKey(
  params: {
    mode: 'generate' | 'import';
    privateKeyHex?: string;
    overwrite?: boolean;
  },
  explicitIdToken?: string
): Promise<{
  ok: boolean;
  signingKeyConfigured: boolean;
  signingKeySource: 'local_file';
  publicKeyHex: string;
  matchesDefaultPublicKey: boolean;
}> {
  const headers = await getOwnerVaultAuthHeaders(explicitIdToken);
  const res = await fetch(resolveApiUrl('/api/vault/init-signing-key'), {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    signingKeyConfigured?: boolean;
    signingKeySource?: 'local_file';
    publicKeyHex?: string;
    matchesDefaultPublicKey?: boolean;
  };
  if (!res.ok || !data.ok || !data.publicKeyHex) {
    throw new Error(data.error || 'تعذر تهيئة مفتاح التوقيع على الخادم حالياً.');
  }
  return {
    ok: true,
    signingKeyConfigured: true,
    signingKeySource: data.signingKeySource || 'local_file',
    publicKeyHex: data.publicKeyHex,
    matchesDefaultPublicKey: Boolean(data.matchesDefaultPublicKey),
  };
}

export async function fetchProtectedCoreHtml(
  explicitIdToken?: string
): Promise<string> {
  const headers = await getOwnerVaultAuthHeaders(explicitIdToken);
  const res = await fetch(resolveApiUrl('/api/vault/core-bundle'), {
    cache: 'no-store',
    headers,
  });

  if (!res.ok) {
    let errText = 'فشل سحب قالب النظام المحمي من الخادم';
    try {
      const payload = (await res.json()) as { error?: string };
      if (payload?.error) errText = payload.error;
    } catch {}
    throw new Error(errText);
  }

  const b64Payload = (await res.text()).trim();
  if (!b64Payload) {
    throw new Error('ملف قالب النظام المحمي فارغ على الخادم');
  }
  const binStr = atob(b64Payload);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export async function fetchPrivateAuthorityConsoleBytes(
  explicitIdToken?: string
): Promise<Uint8Array> {
  const headers = await getOwnerVaultAuthHeaders(explicitIdToken);
  const res = await fetch(resolveApiUrl('/api/vault/authority-console'), {
    cache: 'no-store',
    headers,
  });
  if (!res.ok) {
    let errText = 'تعذر تنزيل برنامج التفعيل المعزول من الخزنة السرية';
    try {
      const payload = (await res.json()) as { error?: string };
      if (payload?.error) errText = payload.error;
    } catch {}
    throw new Error(errText);
  }
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

export async function downloadPrivateAuthorityConsole(
  explicitIdToken?: string
): Promise<void> {
  const bytes = await fetchPrivateAuthorityConsoleBytes(explicitIdToken);
  const blob = new Blob([bytes as unknown as BlobPart], {
    type: 'text/html;charset=utf-8',
  });
  triggerFileDownload('Hesba-Private-Authority.html', blob);
}

export async function downloadOwnerPrivateKeyJson(
  explicitIdToken?: string
): Promise<void> {
  const headers = await getOwnerVaultAuthHeaders(explicitIdToken);
  const res = await fetch(resolveApiUrl('/api/vault/private-key'), {
    cache: 'no-store',
    headers,
  });
  if (!res.ok) {
    let errText = 'تعذر تنزيل ملف المفتاح الخاص من الخزنة المحمية';
    try {
      const payload = (await res.json()) as { error?: string };
      if (payload?.error) errText = payload.error;
    } catch {}
    throw new Error(errText);
  }
  const blob = await res.blob();
  triggerFileDownload('hesba-private-key.local.json', blob);
}

// Sector catalog is imported from ../data/sectorsCatalog to prevent bundling this packager into customer modals.

const ACTIVITY_SHORT_META: Record<
  string,
  { code: string; labelAr: string }
> = {
  restaurant_cafe: { code: 'RST', labelAr: 'مطعم ومشويات' },
  cafe_only: { code: 'CAF', labelAr: 'كافيه ومحمصة بن' },
  patisserie_sweets: { code: 'SWT', labelAr: 'حلواني وباتيسري وتورت' },
  coffee_mill_only: { code: 'MIL', labelAr: 'مخبوزات وبيكري وفرن' },
  supermarket: { code: 'MKT', labelAr: 'سوبر ماركت وبقالة' },
  retail_fashion: { code: 'FAS', labelAr: 'ملابس وأزياء' },
  gym_fitness: { code: 'GYM', labelAr: 'جيم ونادي صحي' },
  electrical_hardware: { code: 'ELC', labelAr: 'أدوات كهربائية وعدد' },
  bookstore_stationary: { code: 'BKS', labelAr: 'مكتبة ومركز تصوير' },
  perfumery: { code: 'PRF', labelAr: 'برفانات وعطور تركيب' },
  produce_market: { code: 'VEG', labelAr: 'محل خضار وفاكهة' },
  beauty_salon: { code: 'SLN', labelAr: 'صالون حلاقة وبيوتي سنتر' },
  general_commercial: { code: 'GCM', labelAr: 'تجاري عام وتجزئة' },
};

/**
 * Downloads the complete Hesba POS / Admin / KDS application
 * as an Android `content://` & `file://` compatible standalone HTML bundle,
 * pre-configured for the selected business activity!
 */
export async function buildStandaloneBundleHtmlString(
  target: StandaloneBundleTarget,
  explicitActivity?: string,
  cleanEmptyMode: boolean = false,
  salonGenderMode: 'men_barber' | 'women_salon' = 'men_barber',
  options?: StandaloneBundleBuildOptions
): Promise<{
  fileName: string;
  rawHtml: string;
  actMeta: { code: string; labelAr: string };
}> {
  let rawHtml = options?.preloadedCoreHtml || '';

  if (!rawHtml) {
    try {
      rawHtml = await fetchProtectedCoreHtml(options?.explicitIdToken);
    } catch (authOrNetErr) {
      // Allow offline self-cloning ONLY if invoked inside an already-built offline ERP HTML
      const isInsideBuiltErp =
        typeof window !== 'undefined' &&
        (window as unknown as { __HESBA_CLIENT_BUNDLE__?: boolean })
          .__HESBA_CLIENT_BUNDLE__ === true;
      if (isInsideBuiltErp && typeof document !== 'undefined') {
        const styles = Array.from(document.querySelectorAll('head style'))
          .map((s) => s.outerHTML)
          .join('\n');
        const scripts = Array.from(document.querySelectorAll('body script'));
        const loaderScript = scripts.find(
          (s) =>
            s.textContent && s.textContent.includes('DecompressionStream("gzip")')
        );
        if (loaderScript) {
          rawHtml = [
            '<!doctype html>',
            '<html lang="ar" dir="rtl"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" /><meta name="theme-color" content="#020617" /><title>حِسبة POS</title>',
            styles,
            '</head><body class="bg-slate-950 text-slate-100"><div id="root"></div>',
            loaderScript.outerHTML,
            '</body></html>',
          ].join('\n');
        }
      }
      if (!rawHtml) {
        throw authOrNetErr instanceof Error
          ? authOrNetErr
          : new Error('تعذر تجهيز حزمة التطبيق المستقل');
      }
    }
  }

  if (!rawHtml) {
    throw new Error('تعذر تجهيز حزمة التطبيق المستقل');
  }

  // Resolve target activity
  let resolvedActivity = explicitActivity || '';
  if (!resolvedActivity) {
    resolvedActivity = 'restaurant_cafe';
  }

  // Only embed serial + license if Owner explicitly supplies a signed HSB2 token!
  // Otherwise, external PCs cleanly generate their own fresh device serial (HSB-XXXX-XXXX).
  let embeddedSerial = '';
  let embeddedLicRaw = '';
  const suppliedToken = (options?.embeddedLicenseToken || '').trim();
  if (suppliedToken) {
    const inspected = inspectSignedLicenseToken(suppliedToken);
    if (
      !inspected.valid ||
      !inspected.deviceSerial ||
      !inspected.activityMode ||
      !inspected.token
    ) {
      throw new Error(
        inspected.errorMessage ||
          'كود الترخيص المُلصق غير صالح ولا يمكن تضمينه في الحزمة.'
      );
    }
    if (inspected.activityMode !== resolvedActivity) {
      throw new Error(
        `كود الترخيص المُلصق مخصص لقطاع (${inspected.activityCode}) ولا يطابق القطاع المحدد حالياً.`
      );
    }
    embeddedSerial = inspected.deviceSerial;
    embeddedLicRaw = JSON.stringify({
      licenseKey: inspected.token,
      provisionedActivity: inspected.activityMode,
      activatedAt: new Date().toISOString(),
      expiresAt: inspected.expiresAtIso || null,
      durationLabelAr: inspected.durationLabelAr || 'ترخيص موقّع',
      customerName: inspected.customerName || options?.customStoreName?.trim() || undefined,
    });
  }

  const baseMeta = ACTIVITY_SHORT_META[resolvedActivity] || ACTIVITY_SHORT_META.restaurant_cafe;
  const actMeta =
    resolvedActivity === 'beauty_salon'
      ? salonGenderMode === 'women_salon'
        ? { code: 'SAL-WOMEN', labelAr: 'كوافير وبيوتي سنتر حريمي' }
        : { code: 'SAL-MEN', labelAr: 'صالون حلاقة رجالي' }
      : baseMeta;

  let fileName = `Hesba-System-${actMeta.code}.html`;
  let pageTitle = `منظومة حِسبة الذكية — ${actMeta.labelAr}`;
  let dedicatedModeVal = '';
  let sessionRoleVal = '';

  if (target === 'pos') {
    fileName = `Hesba-Cashier-POS-${actMeta.code}.html`;
    pageTitle = `كاشير حِسبة المستقل — ${actMeta.labelAr} (${actMeta.code})`;
    dedicatedModeVal = 'pos';
    sessionRoleVal = 'cashier';
  } else if (target === 'admin') {
    fileName = `Hesba-Owner-Admin-${actMeta.code}.html`;
    pageTitle = `إدارة حِسبة للمالك — ${actMeta.labelAr} (${actMeta.code})`;
    dedicatedModeVal = 'admin';
    sessionRoleVal = 'admin';
  } else if (target === 'kds') {
    fileName = `Hesba-Kitchen-${actMeta.code}.html`;
    pageTitle = `شاشة المطبخ والبار — ${actMeta.labelAr}`;
    dedicatedModeVal = 'kds';
    sessionRoleVal = 'cashier';
  } else if (target === 'full') {
    fileName = `Hesba-Full-System-${actMeta.code}.html`;
    pageTitle = `منظومة حِسبة الكاملة (كاشير + إدارة) — ${actMeta.labelAr} (${actMeta.code})`;
    dedicatedModeVal = '';
    sessionRoleVal = 'admin';
  }

  // Android `content://` & Windows `file://` Safe Boot Polyfill
  // SECURITY (audit S-04 boot integrity): `computeBootModeSignature` binds mode + role to the
  // activity code, so both verifiers need it. The generated page publishes it as
  // __HESBA_BOOT_ACT_CODE__, otherwise a signed bundle could carry a tampered mode/role.
  // AUDIT 2.6 + M-02: the bundle is signed with the keyed HMAC the runtime verifies; the retired
  // FNV format is no longer accepted, so every generated bundle must carry this HMAC signature.
  const bootSignature = computeBootModeSignature(
    dedicatedModeVal,
    sessionRoleVal,
    resolvedActivity || embeddedSerial || 'HSB-2026-PRO1'
  );
  const customStoreTrimmed = (options?.customStoreName || '').trim();
  const storeCloudCodeTrimmed = (options?.storeCloudCode || '').trim().toUpperCase();
  const FALLBACK_SHARED_ORIGIN =
    'https://ais-pre-fw4jzyyu2vlmtlgfoaofml-229341283976.europe-west3.run.app';
  const runtimeOrigin =
    typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)
      ? window.location.origin
      : FALLBACK_SHARED_ORIGIN;
  const sharedOrigin = runtimeOrigin.includes('ais-dev-')
    ? runtimeOrigin.replace('ais-dev-', 'ais-pre-')
    : runtimeOrigin;
  const cleanFlagStr = cleanEmptyMode ? 'true' : 'false';
  const S_OPEN = htmlOpen('script');
  const S_CLOSE = htmlClose('script');
  const H_OPEN = htmlOpen('head');
  const T_OPEN = htmlOpen('title');
  const T_CLOSE = htmlClose('title');
  const preloadedMenuSafeJson = options?.preloadedMenu
    ? JSON.stringify(options.preloadedMenu).replace(/</g, '\\u003c')
    : 'null';
  const activeLicensePubKeyHex = getActiveLicensePublicKeyHex();
  const bundleBridgeToken = (options?.bridgeToken || getOrCreateLocalBridgeToken() || '').trim();
  const bootScript = [
    S_OPEN,
    '(function(){',
    '  var memStore = {};',
    '  var embeddedSerial = ' + JSON.stringify(embeddedSerial) + ';',
    '  var embeddedLic = ' + JSON.stringify(embeddedLicRaw) + ';',
    '  var embeddedBridgeTok = ' + JSON.stringify(bundleBridgeToken) + ';',
    '  var storeCloudCodeSeed = ' + JSON.stringify(storeCloudCodeTrimmed) + ';',
    '  var preloadedMenuObj = ' + preloadedMenuSafeJson + ';',
    '  if (preloadedMenuObj) window.__HESBA_PRELOADED_MENU__ = preloadedMenuObj;',
    '  window.__HESBA_LICENSE_PUBLIC_KEY__ = ' + JSON.stringify(activeLicensePubKeyHex) + ';',
    '  window.__HESBA_API_ORIGIN__ = ' + JSON.stringify(runtimeOrigin) + ';',
    '  window.__HESBA_SHARED_ORIGIN__ = ' + JSON.stringify(sharedOrigin) + ';',
    '  if (embeddedSerial) memStore["hisba_device_serial_v1"] = embeddedSerial;',
    '  if (embeddedBridgeTok) memStore["hisba_bridge_auth_token_v1"] = embeddedBridgeTok;',
    '  if (storeCloudCodeSeed) memStore["hisba_store_cloud_code_v1"] = storeCloudCodeSeed;',
    '  if (embeddedLic) {',
    '    memStore["hisba_license_record_v2"] = embeddedLic;',
    '    memStore["hisba_license_record_v2_' + resolvedActivity + '"] = embeddedLic;',
    '  }',
    '  var safeStorage = {',
    '    getItem: function(k){ return Object.prototype.hasOwnProperty.call(memStore, k) ? memStore[k] : null; },',
    '    setItem: function(k,v){ memStore[k] = String(v); },',
    '    removeItem: function(k){ delete memStore[k]; },',
    '    clear: function(){ memStore = {}; }',
    '  };',
    '  try { localStorage.setItem("__t", "1"); localStorage.removeItem("__t"); } catch(e) {',
    '    try { Object.defineProperty(window, "localStorage", { value: safeStorage }); } catch(_e2){}',
    '    try { Object.defineProperty(window, "sessionStorage", { value: safeStorage }); } catch(_e3){}',
    '  }',
    '  try {',
    '    if (embeddedBridgeTok && !localStorage.getItem("hisba_bridge_auth_token_v1")) {',
    '      localStorage.setItem("hisba_bridge_auth_token_v1", embeddedBridgeTok);',
    '    }',
    '    if (storeCloudCodeSeed) {',
    '      localStorage.setItem("hisba_store_cloud_code_v1", storeCloudCodeSeed);',
    '    }',
    '    if (embeddedSerial) {',
    '      localStorage.setItem("hisba_device_serial_v1", embeddedSerial);',
    '    }',
    '    if (embeddedLic) {',
    '      localStorage.setItem("hisba_license_record_v2", embeddedLic);',
    '      localStorage.setItem("hisba_license_record_v2_' + resolvedActivity + '", embeddedLic);',
    '    }',
    '  } catch(_eSeed){}',
    '  try {',
    '    var origReplace = window.history.replaceState;',
    '    var origPush = window.history.pushState;',
    '    window.history.replaceState = function(){ try { return origReplace.apply(this, arguments); } catch(e){} };',
    '    window.history.pushState = function(){ try { return origPush.apply(this, arguments); } catch(e){} };',
    '  } catch(e){}',
    '  window.__HESBA_CLIENT_BUNDLE__ = true;',
    '  window.__HESBA_AUTO_AUTH__ = false;',
    '  window.__HESBA_BOOT_MODE__ = "' + dedicatedModeVal + '";',
    '  window.__HESBA_BOOT_ROLE__ = "' + sessionRoleVal + '";',
    '  window.__HESBA_BOOT_ACT_CODE__ = "' + resolvedActivity + '";',
    '  window.__HESBA_BOOT_SIG__ = "' + bootSignature + '";',
    '  var activeBootAct = "' + resolvedActivity + '";',
    '  try {',
    '    if (activeBootAct) {',
    '      localStorage.setItem("hisba_device_locked_activity_v1", activeBootAct);',
    '      localStorage.setItem("hisba_device_provisioned_v1", "1");',
    '      localStorage.setItem("hisba_business_activity_mode", activeBootAct);',
    '    }',
    '  } catch(_eAct){}',
    '  window.__HESBA_BOOT_ACTIVITY__ = activeBootAct;',
    '  window.__HESBA_CLEAN_START__ = ' + cleanFlagStr + ';',
    '  var customStoreNameSeed = ' + JSON.stringify(customStoreTrimmed) + ';',
    '  try {',
    '    if (customStoreNameSeed) {',
    '      localStorage.setItem("hisba_custom_store_name_v1", customStoreNameSeed);',
    '      if (activeBootAct) localStorage.setItem("hisba_custom_store_name_v1_" + activeBootAct, customStoreNameSeed);',
    '    }',
    '    localStorage.removeItem("hisba_clean_empty_mode_v1");',
    '    localStorage.removeItem("hisba_clean_initialized_v1");',
    '    if (!' + cleanFlagStr + ') {',
    '      localStorage.removeItem("hisba_explicit_empty_catalog_v2");',
    '    }',
    '    if (' + cleanFlagStr + ' && !localStorage.getItem("hisba_clean_initialized_v2")) {',
    '      localStorage.setItem("hisba_explicit_empty_catalog_v2", "1");',
    '      localStorage.setItem("hisba_clean_initialized_v2", "1");',
    '      localStorage.setItem("bunni_products_v1", "[]");',
    '      localStorage.setItem("royal_orders_v3", "[]");',
    '      localStorage.setItem("royal_expenses_v3", "[]");',
    '      localStorage.setItem("royal_suppliers_v3", "[]");',
    '      localStorage.setItem("royal_wholesale_v3", "[]");',
    '      localStorage.setItem("royal_recipes_v3", "[]");',
    '      localStorage.setItem("royal_kds_v3", "[]");',
    '      localStorage.setItem("royal_zreports_v3", "[]");',
    '      localStorage.setItem("royal_delivery_customers_v3", "[]");',
    '      localStorage.setItem("royal_auditlogs_v3", "[]");',
    '      try {',
    '        for (var kIdx = localStorage.length - 1; kIdx >= 0; kIdx--) {',
    '          var kName = localStorage.key(kIdx) || "";',
    '          if (/^hesba_(products|orders|recipes|kds|zreports|tables|drivers|delivery_customers|auditlogs|expenses|suppliers|wholesale|employees)_v5_/.test(kName)) {',
    '            localStorage.setItem(kName, "[]");',
    '          }',
    '        }',
    '      } catch(_eClean) {}',
    '      localStorage.setItem("hisba_gym_members_v1", "[]");',
    '      localStorage.setItem("hisba_turnstile_logs_v1", "[]");',
    '      localStorage.setItem("hisba_biometric_logs_v1", "[]");',
    '      localStorage.setItem("hisba_perfume_formulas_v1", "[]");',
    '      localStorage.setItem("hisba_custom_cake_orders_v1", "[]");',
    '      localStorage.setItem("hisba_roast_batches_v1", "[]");',
    '      localStorage.setItem("hisba_print_jobs_v1", "[]");',
    '      localStorage.setItem("hisba_warranties_v1", "[]");',
    '      localStorage.setItem("hisba_sweets_tray_logs_v1", "[]");',
    '    }',
    '    if (window.__HESBA_BOOT_MODE__) {',
    '      localStorage.setItem("hisba_dedicated_app_mode_v1", window.__HESBA_BOOT_MODE__);',
    '    } else {',
    '      localStorage.removeItem("hisba_dedicated_app_mode_v1");',
    '    }',
    '    if (window.__HESBA_BOOT_ROLE__) localStorage.setItem("hisba_session_role_v1", window.__HESBA_BOOT_ROLE__);',
    '    if (activeBootAct) {',
    '      var prevSetup = {};',
    '      try { prevSetup = JSON.parse(localStorage.getItem("royal_system_setup") || "{}") || {}; } catch(_e4){}',
    '      prevSetup.businessType = activeBootAct;',
    '      if (activeBootAct === "beauty_salon" && !prevSetup.salonGenderMode) {',
    '        prevSetup.salonGenderMode = "' + salonGenderMode + '";',
    '        localStorage.setItem("hisba_salon_gender_mode_v1", "' + salonGenderMode + '");',
    '      }',
    '      localStorage.setItem("royal_system_setup", JSON.stringify(prevSetup));',
    '      localStorage.setItem("hisba_business_activity_mode", activeBootAct);',
    '    }',
    '  } catch(e){}',
    '})();',
    S_CLOSE,
  ].join('\n');

  rawHtml = rawHtml.replace(
    new RegExp(T_OPEN + '.*?' + T_CLOSE, 'i'),
    () => `${T_OPEN}${pageTitle}${T_CLOSE}`
  );

  // Embed Official Hesba Brand Icon as pure-path inline SVG Data URI so offline windows & shortcuts always show the refined Hesba Logo
  const hesbaSvgIconDataUri =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" fill="none"><rect width="512" height="512" rx="112" fill="#0B1118"/><rect x="10" y="10" width="492" height="492" rx="102" stroke="#22D3EE" stroke-opacity="0.38" stroke-width="5"/><rect x="118" y="94" width="286" height="206" rx="38" fill="#111C29" stroke="#9CB0C2" stroke-width="18"/><path d="M118 132C118 111 135 94 156 94H366C387 94 404 111 404 132V152H118V132Z" fill="#1E293B"/><circle cx="156" cy="123" r="10" fill="#22D3EE"/><circle cx="188" cy="123" r="10" fill="#22D3EE"/><rect x="256" y="176" width="108" height="88" rx="16" fill="#0F3242" stroke="#22D3EE" stroke-width="10"/><path d="M286 244V218M311 244V202M336 244V192" stroke="#22D3EE" stroke-width="14" stroke-linecap="round"/><path d="M134 202C194 176 246 184 282 202C186 236 144 300 168 366C190 416 258 416 314 366L348 332L374 358L420 298" stroke="#22D3EE" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/><path d="M380 280H434V334" stroke="#FFB020" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    );

  rawHtml = rawHtml.replace(
    /<link[^>]*rel="icon"[^>]*>/i,
    () => `<link rel="icon" type="image/svg+xml" href="${hesbaSvgIconDataUri}" />`
  );
  rawHtml = rawHtml.replace(
    /<link[^>]*rel="apple-touch-icon"[^>]*>/i,
    () => `<link rel="apple-touch-icon" href="${hesbaSvgIconDataUri}" />`
  );

  rawHtml = rawHtml.replace(new RegExp(H_OPEN, 'i'), () => `${H_OPEN}\n${bootScript}`);

  return { fileName, rawHtml, actMeta };
}

export async function downloadStandaloneAppBundle(
  target: StandaloneBundleTarget,
  explicitActivity?: string,
  cleanEmptyMode: boolean = false,
  salonGenderMode: 'men_barber' | 'women_salon' = 'men_barber',
  options?: StandaloneBundleBuildOptions
): Promise<void> {
  const { fileName, rawHtml } = await buildStandaloneBundleHtmlString(
    target,
    explicitActivity,
    cleanEmptyMode,
    salonGenderMode,
    options
  );

  const blob = new Blob([rawHtml], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 2000);
}


function computeCrc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createStoredZipBlob(
  entries: Array<{ name: string; content: Uint8Array }>
): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.content;
    const crc = computeCrc32(data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Store (no compression)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x2100, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x2100, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  let centralSize = 0;
  for (const cp of centralParts) centralSize += cp.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd] as unknown as BlobPart[], {
    type: 'application/zip',
  });
}

/**
 * Packages a Complete External-PC Offline Testing & Activation Kit (.ZIP):
 * 1. Pre-locked Offline Applications (`Hesba-Full-System`, `Hesba-Cashier-POS`, `Hesba-Owner-Admin`, `Hesba-Kitchen-KDS`)
 * 2. Isolated Owner Activation Authority (`Hesba-Private-Authority.html` — zero private key inside)
 * 3. Clear Arabic guide for running & testing on any external computer (`README-External-PC-Guide.txt`)
 */
export async function downloadExternalPcTestKitZip(
  explicitActivity?: string,
  _role: 'all' | 'pos_only' | 'admin_only' | 'kds_only' = 'all',
  cleanEmptyMode: boolean = false,
  salonGenderMode: 'men_barber' | 'women_salon' = 'men_barber',
  options?: StandaloneBundleBuildOptions
): Promise<void> {
  const [preloadedCoreHtml, authorityBytes] = await Promise.all([
    options?.preloadedCoreHtml
      ? Promise.resolve(options.preloadedCoreHtml)
      : fetchProtectedCoreHtml(options?.explicitIdToken),
    fetchPrivateAuthorityConsoleBytes(options?.explicitIdToken),
  ]);

  const sharedOpts: StandaloneBundleBuildOptions = {
    ...options,
    preloadedCoreHtml,
  };

  const resolvedActivityForKit = !explicitActivity ? 'restaurant_cafe' : explicitActivity;
  const resolvedMeta =
    ACTIVITY_SHORT_META[resolvedActivityForKit] || ACTIVITY_SHORT_META.restaurant_cafe;
  const hasKds =
    resolvedMeta.code === 'RST' ||
    resolvedMeta.code === 'CAF' ||
    resolvedMeta.code === 'SWT' ||
    resolvedMeta.code === 'MIL';

  const [fullBundle, posBundle, adminBundle, kdsBundle] = await Promise.all([
    buildStandaloneBundleHtmlString('full', explicitActivity, cleanEmptyMode, salonGenderMode, sharedOpts),
    buildStandaloneBundleHtmlString('pos', explicitActivity, cleanEmptyMode, salonGenderMode, sharedOpts),
    buildStandaloneBundleHtmlString('admin', explicitActivity, cleanEmptyMode, salonGenderMode, sharedOpts),
    hasKds
      ? buildStandaloneBundleHtmlString('kds', explicitActivity, cleanEmptyMode, salonGenderMode, sharedOpts)
      : Promise.resolve(null),
  ]);

  const cleanStoreCode = (options?.storeCloudCode || '').trim().toUpperCase();
  const encoder = new TextEncoder();
  const guideLines = [
    '====================================================================',
    '  منظومة حِسبة الذكية — حزمة التشغيل الأوفلاين على أي جهاز',
    `  القطاع المجهز: ${fullBundle.actMeta.labelAr} (${fullBundle.actMeta.code})`,
    ...(cleanStoreCode ? [`  كود ربط المتجر السحابي المدمج: ${cleanStoreCode}`] : []),
    '====================================================================',
    '',
    'أولاً: تشغيل البرنامج مباشرة بدون إنترنت:',
    `  • افتح مجلد [1-Offline-Apps] وشغّل ملف (${fullBundle.fileName}) للنظام الكامل أو ملف الكاشير (${posBundle.fileName}).`,
    '',
    'ثانياً: التفعيل والترخيص (للمالك فقط — engmohnabil1@gmail.com):',
    '  1. عند تشغيل البرنامج لأول مرة على جهاز جديد، سيظهر رقم سيريال الجهاز الفريد.',
    '  2. افتح مجلد [2-Owner-Only-Activation-Authority] وشغّل أداة التفعيل من جهازك الشخصي فقط.',
    '     (تنبيه: لا ترسل أداة التفعيل ولا ملف المفتاح الخاص لأي عميل!).',
    '  3. أدخل سيريال العميل واختر القطاع لتوليد كود التفعيل أو ملف التفعيل.',
    '  4. الصق الكود داخل شاشة التفعيل في جهاز العميل وسيتم التفعيل فوراً بدون إنترنت.',
    '',
    '====================================================================',
    '  تطوير وهندسة: م. محمد نبيل — جميع الحقوق محفوظة',
    '====================================================================',
  ].join('\r\n');

  // Prepend UTF-8 BOM to Arabic text guide for Windows Notepad
  const guideRaw = encoder.encode(guideLines);
  const guideWithBom = new Uint8Array(guideRaw.length + 3);
  guideWithBom[0] = 0xef;
  guideWithBom[1] = 0xbb;
  guideWithBom[2] = 0xbf;
  guideWithBom.set(guideRaw, 3);

  const entries: Array<{ name: string; content: Uint8Array }> = [
    { name: 'README-External-PC-Guide.txt', content: guideWithBom },
    {
      name: `1-Offline-Apps/${fullBundle.fileName}`,
      content: encoder.encode(fullBundle.rawHtml),
    },
    {
      name: `1-Offline-Apps/${posBundle.fileName}`,
      content: encoder.encode(posBundle.rawHtml),
    },
    {
      name: `1-Offline-Apps/${adminBundle.fileName}`,
      content: encoder.encode(adminBundle.rawHtml),
    },
    ...(kdsBundle
      ? [
          {
            name: `1-Offline-Apps/${kdsBundle.fileName}`,
            content: encoder.encode(kdsBundle.rawHtml),
          },
        ]
      : []),
    {
      name: '2-Owner-Only-Activation-Authority/Hesba-Private-Authority.html',
      content: authorityBytes,
    },
  ];

  const zipBlob = createStoredZipBlob(entries);
  triggerFileDownload(
    `Hesba-External-PC-Test-Kit-${fullBundle.actMeta.code}.zip`,
    zipBlob
  );
}



