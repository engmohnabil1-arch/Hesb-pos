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

import { HESBA_ICO_BASE64 } from './hesbaIconBase64';
import { getWindowsPrintBridgePsLines } from './directPrinter';
import { signBootRoleAndMode } from './securityEngine';

const htmlOpen = (tag: string) => ['<', tag, '>'].join('');
const htmlClose = (tag: string) => ['<', '/', tag, '>'].join('');

export function buildSelfContainedDeveloperKeygenHtml(
  initialDeviceSerial: string = 'HSB-2026-PRO1'
): string {
  const safeSerial = (initialDeviceSerial || 'HSB-2026-PRO1').replace(/[^A-Z0-9-]/gi, '');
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

  return [
    '<!DOCTYPE html>',
    '<html lang="ar" dir="rtl">',
    H_OPEN,
    '<meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />',
    T_OPEN + 'أبلكيشن المطور وتوليد التراخيص — م. محمد نبيل' + T_CLOSE,
    ST_OPEN,
    '* { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif; }',
    'body { background: #F1F5F9; color: #0F172A; min-height: 100vh; padding-bottom: 40px; direction: rtl; text-align: right; }',
    '.topbar { background: #0F172A; color: #FFFFFF; padding: 16px; border-bottom: 3px solid #0F4C5C; }',
    '.topbar-title { font-size: 16px; font-weight: 900; color: #FFFFFF; }',
    '.topbar-sub { font-size: 12px; color: #5EEAD4; font-weight: 700; margin-top: 4px; }',
    '.wrap { max-width: 680px; margin: 16px auto; padding: 0 12px; }',
    '.card { background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 18px; padding: 18px; margin-bottom: 16px; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }',
    '.card-dark { background: #0F172A; color: #FFFFFF; border: 1px solid #1E293B; border-radius: 18px; padding: 18px; margin-bottom: 16px; }',
    '.lbl { display: block; font-size: 13px; font-weight: 800; color: #1E293B; margin-bottom: 6px; margin-top: 12px; }',
    '.inp { width: 100%; padding: 12px; border-radius: 12px; border: 1.5px solid #94A3B8; background: #F8FAFC; font-size: 14px; font-weight: 800; color: #0F172A; }',
    '.mono { font-family: monospace; direction: ltr; text-align: center; letter-spacing: 1px; font-size: 15px; }',
    '.btn { width: 100%; padding: 14px; border-radius: 12px; border: none; font-size: 14px; font-weight: 900; cursor: pointer; margin-top: 10px; display: block; text-align: center; text-decoration: none; }',
    '.btn-teal { background: #0F4C5C; color: #FFFFFF; }',
    '.btn-green { background: #059669; color: #FFFFFF; }',
    '.btn-white { background: #FFFFFF; color: #0F172A; }',
    '.keybox { background: #020617; border: 2px solid #059669; border-radius: 14px; padding: 16px 10px; text-align: center; margin: 12px 0; }',
    '.keyval { font-family: monospace; font-size: 17px; font-weight: 900; color: #34D399; direction: ltr; word-break: break-all; letter-spacing: 1px; }',
    '.toast { position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); background: #059669; color: #FFF; padding: 10px 20px; border-radius: 99px; font-weight: 900; font-size: 13px; display: none; z-index: 999; }',
    ST_CLOSE,
    H_CLOSE,
    B_OPEN,
    '<div class="topbar">',
    '  <div class="topbar-title">🔑 أبلكيشن المطور وتوليد التراخيص — م. محمد نبيل</div>',
    '  <div class="topbar-sub">يعمل أوفلاين 100% لتوليد أكواد العملاء وتحديد المدة والنشاط</div>',
    '</div>',
    '<div class="wrap">',
    '  <div class="card" id="loginBox">',
    '    <div style="font-size:15px;font-weight:900;margin-bottom:8px;">دخول المطور المشفر (م. محمد نبيل)</div>',
    '    <label class="lbl">كلمة المرور السرية للمطور:</label>',
    '    <input type="password" id="devPass" class="inp mono" placeholder="••••••••••••" value="" />',
    '    <div id="errBox" style="color:#E11D48;font-size:12px;font-weight:800;margin-top:6px;display:none;">كلمة المرور غير صحيحة — هذا التطبيق مشفر للمطور فقط</div>',
    '    <button type="button" class="btn btn-teal" onclick="unlockApp()">فتح مولد التراخيص الآن</button>',
    '  </div>',
    '  <div id="mainApp" style="display:none;">',
    '    <div class="card">',
    '      <div style="font-size:16px;font-weight:900;color:#0F4C5C;margin-bottom:4px;">بيانات ترخيص العميل</div>',
    '      <label class="lbl">1. سيريال جهاز العميل:</label>',
    '      <input type="text" id="serialInp" class="inp mono" value="' + safeSerial + '" oninput="genKey()" placeholder="HSB-XXXX-XXXX" />',
    '      <label class="lbl">2. اسم العميل أو المحل (اختياري):</label>',
    '      <input type="text" id="nameInp" class="inp" oninput="genKey()" placeholder="مثال: مطعم وكافيه السلطان" />',
    '      <label class="lbl">3. رقم واتساب العميل (اختياري):</label>',
    '      <input type="tel" id="phoneInp" class="inp mono" oninput="genKey()" placeholder="010xxxxxxxx" />',
    '      <label class="lbl">4. اختر نوع نشاط العميل:</label>',
      '      <select id="actSel" class="inp" onchange="genKey()">',
    '        <option value="RST">مطعم ومشويات وتيك أواي (RST)</option>',
    '        <option value="CAF">كافيه ومحمصة بن وإسبريسو (CAF)</option>',
    '        <option value="SWT">حلواني، باتيسري وتورت - شرقي وغربي (SWT)</option>',
    '        <option value="MIL">مخبوزات وبيكري وفرن طازج (MIL)</option>',
    '        <option value="MKT">سوبر ماركت وبقالة وهايبر (MKT)</option>',
    '        <option value="FAS">محل ملابس وأحذية وأزياء (FAS)</option>',
    '        <option value="GYM">جيم ونادي صحي واشتراكات (GYM)</option>',
    '        <option value="ELC">معرض أدوات كهربائية وعدد (ELC)</option>',
    '        <option value="BKS">مكتبة وأدوات مكتبية وطباعة (BKS)</option>',
    '        <option value="PRF">معمل ومحل برفانات وعطور تركيب (PRF)</option>',
    '        <option value="VEG">محل خضار وفاكهة وفرز أول (VEG)</option>',
    '        <option value="SAL">كوافير حريمي ورجالي وصالون تجميل (SAL)</option>',
    '      </select>',
    '      <label class="lbl">5. اختر مدة استخدام العميل للبرنامج:</label>',
    '      <select id="durSel" class="inp" onchange="onDurChange()">',
    '        <option value="3">نسخة تجريبية (3 أيام)</option>',
    '        <option value="7">نسخة تجريبية (7 أيام)</option>',
    '        <option value="14">نسخة تجريبية (14 يوم)</option>',
    '        <option value="30">اشتراك شهري (30 يوم)</option>',
    '        <option value="90">اشتراك 3 شهور (90 يوم)</option>',
    '        <option value="180">اشتراك 6 شهور (180 يوم)</option>',
    '        <option value="365" selected>اشتراك سنوي كامل (365 يوم)</option>',
    '        <option value="LIFE">ترخيص نهائي مدى الحياة (مفتوح دائماً)</option>',
    '        <option value="CUSTOM">تحديد عدد أيام مخصص...</option>',
    '      </select>',
    '      <div id="customDaysWrap" style="display:none;margin-top:10px;">',
    '        <label class="lbl">اكتب عدد الأيام المخصص:</label>',
    '        <input type="number" id="customDaysInp" class="inp mono" value="45" min="1" max="3650" oninput="genKey()" />',
    '      </div>',
    '    </div>',
    '    <div class="card-dark">',
    '      <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:800;">',
    '        <span style="color:#5EEAD4;">🔑 كود التفعيل الجاهز للعميل:</span>',
    '        <span id="expBadge" style="color:#FBBF24;"></span>',
    '      </div>',
    '      <div class="keybox">',
    '        <div id="keyOut" class="keyval">HSB-RST-LIFETIME-0000-0000</div>',
    '      </div>',
    '      <button type="button" class="btn btn-teal" onclick="saveSubRecord()">💾 حفظ الاشتراك في سجل متابعة العملاء</button>',
    '      <button type="button" class="btn btn-white" onclick="copyKey()">📋 نسخ كود التفعيل فقط</button>',
    '      <button type="button" class="btn btn-green" onclick="sendWa()">💬 إرسال الكود للعميل عبر واتساب</button>',
    '    </div>',
    '    <div class="card" style="border:2px solid #0F4C5C;background:#F0FDFA;">',
    '      <div style="font-size:15px;font-weight:900;color:#0F4C5C;margin-bottom:6px;">📖 دليل الشرح والتسويق للقطاعات الـ 12 (كلام ابن سوق وتجار + واتساب جاهز)</div>',
    '      <div style="font-size:12px;color:#334155;font-weight:700;margin-bottom:8px;">اختر أي قطاع لنسخ الشرح البشري باللهجة المصرية أو إرساله لعميلك على الواتساب فوراً:</div>',
    '      <select id="pitchSel" class="inp" onchange="renderPitch()">',
    '        <option value="INTRO">🔥 الدخلة الذهبية لأي تاجر (أول 30 ثانية + خطة الديمو)</option>',
    '        <option value="RST">1. مطعم ومشويات وتيك أواي (RST)</option>',
    '        <option value="CAF">2. كافيه ومحمصة بن وإسبريسو (CAF)</option>',
    '        <option value="SWT">3. حلواني، باتيسري وتورت - شرقي وغربي (SWT)</option>',
    '        <option value="MIL">4. مخبوزات وبيكري وفرن طازج (MIL)</option>',
    '        <option value="MKT">5. سوبر ماركت وبقالة وهايبر (MKT)</option>',
    '        <option value="FAS">6. محل ملابس وأحذية وأزياء (FAS)</option>',
    '        <option value="GYM">7. جيم ونادي صحي واشتراكات (GYM)</option>',
    '        <option value="ELC">8. معرض أدوات كهربائية وعدد (ELC)</option>',
    '        <option value="BKS">9. مكتبة وأدوات مكتبية وطباعة (BKS)</option>',
    '        <option value="PRF">10. معمل ومحل برفانات وعطور تركيب (PRF)</option>',
    '        <option value="VEG">11. محل خضار وفاكهة وفرز أول (VEG)</option>',
    '        <option value="SAL_MEN">12-أ. صالون حلاقة رجالي (SAL-MEN منفصل تماماً)</option>',
    '        <option value="SAL_WOM">12-ب. كوافير وبيوتي سنتر حريمي (SAL-WOMEN منفصل تماماً)</option>',
    '      </select>',
    '      <div id="pitchOut" style="margin-top:10px;padding:14px;border-radius:12px;background:#FFFFFF;border:1px solid #99F6E4;font-size:13px;font-weight:800;line-height:1.85;white-space:pre-wrap;color:#0F172A;"></div>',
    '      <div style="display:flex;gap:8px;margin-top:8px;">',
    '        <button type="button" class="btn btn-teal" style="margin-top:0;flex:1;" onclick="copyPitch()">📋 نسخ الشرح الآن</button>',
    '        <button type="button" class="btn btn-green" style="margin-top:0;flex:1;" onclick="sendPitchWa()">💬 إرسال الشرح واتساب للعميل</button>',
    '      </div>',
    '    </div>',
    '    <div class="card">',
    '      <div style="font-size:15px;font-weight:900;color:#0F4C5C;margin-bottom:6px;">🔍 فاحص وكاشف تفاصيل أي كود تفعيل أو اشتراك</div>',
    '      <label class="lbl">أدخل كود التفعيل لمعرفة (القطاع + تاريخ الانتهاء + الأيام المتبقية):</label>',
    '      <input type="text" id="inspKey" class="inp mono" oninput="inspectCode()" placeholder="HSB-GYM-20271005-XXXX-XXXX" />',
    '      <div id="inspOut" style="display:none;margin-top:10px;padding:12px;border-radius:12px;background:#F8FAFC;border:1px solid #CBD5E1;font-size:13px;font-weight:800;line-height:1.8;"></div>',
    '    </div>',
    '    <div class="card">',
    '      <div style="font-size:15px;font-weight:900;color:#0F4C5C;margin-bottom:8px;">📋 سجل متابعة اشتراكات العملاء والتجديد (<span id="subCount">0</span>)</div>',
    '      <div id="subList" style="font-size:12px;"></div>',
    '    </div>',
    '  </div>',
    '</div>',
    '<div id="toast" class="toast">تم النسخ بنجاح ✓</div>',
    S_OPEN,
    'var _SX = [18,36,59,45,55,80,182,187,160,175,141,226,224,242,145,142,133,153,153,146,163,169,217,181,67,75,89,91,51,118,105,112,104,4,28,98,111,100,92,90];',
    'function getSalt() { return _SX.map(function(b, idx){ return String.fromCharCode(b ^ ((idx * 7 + 0x5A) & 0xFF)); }).join(""); }',
    'var ACT_NAMES = { RST:"مطعم ومشويات", CAF:"كافيه ومحمصة بن", SWT:"حلواني وباتيسري وتورت", MIL:"مخبوزات وبيكري وفرن", MKT:"سوبر ماركت وبقالة", FAS:"ملابس وأزياء", GYM:"جيم ونادي صحي", ELC:"أدوات كهربائية وعدد", BKS:"مكتبة وطباعة", PRF:"برفانات وعطور تركيب", VEG:"محل خضار وفاكهة", SAL:"كوافير وصالون تجميل" };',
    'var SALES_PITCHES = {',
    '  INTRO: "🎯 الدخلة الذهبية لأي صاحب محل (أول 30 ثانية):\\n«بص يا فندم، أنا مش جايبلك مجرد برنامج كاشير يطبع ورقة.. أنا جايبلك سيستم اسمه (حِسبة) قافل كل الثغرات اللي بتضيع الفلوس في المحل:\\n1️⃣ النسخة متفصلة على مقاس شغلك لوحده (مفيش زرار واحد زيادة يشتت الكاشير).\\n2️⃣ الكاشير ليه شاشة بيع مقفولة، وإنت كصاحب مكان ليك شاشة إدارة ومكسب وتقارير خاصة بيك.\\n3️⃣ تقفيل الوردية الأعمى آخر الليل: الكاشير بيكتب الفلوس اللي في إيده من غير ما يعرف السيستم حاسب كام، ولو فيه جنيه عجز بيظهرلك فوراً على موبايلك.\\n4️⃣ شغال 100% أوفلاين على الكمبيوتر بدون نت وبيربط مباشرة بالطابعة الحرارية ودرج النقدية!»",',
    '  RST: "🍖 1. شرح قطاع المطاعم والمشويات والتيك أواي:\\n«يا حاج، وجع دماغ أي مطعم في 3 حاجات: أوردر سقط في المطبخ، لحمة وفراخ بتستهلك من غير ما تعرف راحت فين، وطيارين الدليفري آخر اليوم حسابهم بيتلخبط.\\nفي سيستم (حِسبة للمطاعم):\\n• أول ما الكاشير يضرب الأوردر بيسمع في نفس اللحظة على شاشة المطبخ بصوت جرس وتايمر.\\n• كل ساندوتش أو وجبة مربوطة بالريسبي (BOM) بتخصم اللحمة والعيش والصوص بالجرام تلقائياً من المخزن.\\n• ممنوع الكاشير يلغي صنف بعد ما اتطبع للمطبخ إلا بباسوردك إنت شخصياً.\\n• شاشة طاولات تفاعلية ودليفري بيحسب عهدة كل طيار بالمليم.»",',
    '  CAF: "☕ 2. شرح قطاع الكافيهات ومحمصة البن والإسبريسو (CAF):\\n«الكافيه ومحمصة البن شغلهم كله سرعة وتفاصيل وتحويج.. الزبون عايز لاتيه بلبن شوفان وسكر دايت، أو بيشتري تمن كيلو بن اسبريسو محوج بالحبهان.\\nفي سيستم (حِسبة للكافيه ومحمصة البن):\\n• الباريستا بيختار المشروب والسكر والإضافات في 3 لمسات بس وتسمع في شاشة البار.\\n• فيه قسم كامل لمحمصة البن بالجرام ودفعات التحميص وحساب الهدر والبيع السريع (تمن، ربع، نص، كيلو).\\n• فيه منيو QR ذكي لكل ترابيزة الزبون يفتحه بموبايله مع باسورد الواي فاي.\\n• بيخصم البن واللبن والأكواب الورقية مع كل كوباية عشان تعرف رصيد خاماتك بالظبط.»",',
    '  SWT: "🎂 3. شرح قطاع الحلواني والباتيسري والتورت (شرقي وغربي - SWT):\\n«يا حاج، شغل الحلواني الشرقي والغربي فيه 6 ثغرات مفيش برنامج عادي بيحلها:\\n1️⃣ الميزان ووزن العلبة الفارغة: السيستم بيخصم وزن الكرتونة أو الصينية الفارغة (Auto-Tare) بضغطة زرار عشان الزبون ياخد وزنه صافي ومخزنك ميضربش.\\n2️⃣ العلبة المشكلة من كذا فئة سعرية: لو زبون بيشكل علبة فيها بسبوسة سادة (بـ 280) على بقلاوة بالفستق (بـ 650)، كاونتر التوزين بيوزن كل صنف في نفس العلبة ويطلع باركود مجمع للكاشير في ثانية!\\n3️⃣ حجوزات التورت وتأمين الاستاند: استلام عربون التورتة، طباعة أوردر الشيف بالمقاس والحشو والكتابة، وتتبع تأمين استاندات الأفراح (500 أو 1000 ج) لحد ما الزبون يرجع الاستاند سليم.\\n4️⃣ تحويل الصاج وإعادة التدوير (Upcycling): استلام الصاج من المصنع وتقشيره وتحويل كسر الكيك والشرقي لـ كاسات ترايفل وكيك بوبس وديسباسيتو بدل ما يترمي هالك!\\n5️⃣ علب السبوع والمولد وكحك العيد والنواعم بالوزن والعلبة الجاهزة!»",',
    '  MIL: "🥐 4. شرح قطاع المخبوزات والبيكري والفرن الطازج (MIL):\\n«شغل البيكري والفرن الطازج كله عجين الصبح، وخبيز سخن طول اليوم، ومخبوزات لو باتت لتاني يوم بتخسر.\\nفي سيستم (حِسبة للبيكري والمخبوزات):\\n• شاشة كاشير سريعة جداً لبيع الكرواسون والباتيه والعيش الفينو والفطير المشلتت والبيتزا بالقطعة أو بالوزن.\\n• شاشة خاصة للفرن والخبيز تتابع العجائن والدفعات اللي طالعة سخنة أول بأول.\\n• خاصية خصم المساء التلقائي (Happy Hour) آخر اليوم عشان تبيع كل المخبوزات الطازة ومفيش قطعة واحدة تبات أو تترمي هالك.\\n• بيخصم الدقيق والزبدة والخميرة من المخزن أوتوماتيك مع كل دفعة خبيز!»",',
    '  MKT: "🛒 5. شرح قطاع السوبر ماركت والبقالة والهايبر:\\n«السوبر ماركت يعني طابور قدام الكاشير، وميزان جبن ولانشون، وبضاعة ليها تاريخ صلاحية، وموردين ليهم دفعات.\\nفي سيستم (حِسبة للسوبر ماركت):\\n• بيسحب الباركود في جزء من الثانية وبيقرا باركود ميزان الأجبان أوتوماتيك.\\n• الكاشير يقدر يعلق فاتورة زبون نسي يجيب حاجة ويمشي اللي وراه من غير ما يعطل الطابور.\\n• السيستم بينبهك قبل ما صلاحية أي صنف تنتهي وقبل ما النواقص تخلص، وبيمسك حسابات الموردين وفواتير الشراء بالكامل.»",',
    '  FAS: "👕 6. شرح قطاع محلات الملابس والأحذية والأزياء:\\n«أكبر مشكلة في محل اللبس إن الزبون يسأل على موديل مقاس L لون أسود والبياع يفضل يدور في المخزن، أو تيجي تعمل استبدال بعد أسبوع متعرفش القطعة اتباعت بكام.\\nفي سيستم (حِسبة للملابس والأزياء):\\n• كل موديل متسجل بمصفوفة المقاسات والألوان بتاعته.\\n• بيطبعلك استيكر الباركود الحراري على التيكت (باسم المحل والمقاس واللون والسعر).\\n• الفاتورة بتطلع مطبوع عليها سياسة الاستبدال 14 يوم، وفيه زرار (بون هدية) يطبع الفاتورة من غير السعر.»",',
    '  GYM: "🏋️ 7. شرح قطاع الجيم والنوادي الصحية ومراكز اللياقة:\\n«أكتر حاجة بتخسر أي جيم إن مشترك اشتراكه خلص ولسه بيدخل التمرين عشان الريسبشن محرج منه أو مش واخد باله!\\nفي سيستم (حِسبة للجيم):\\n• كل مشترك بيطلعله كارت عضوية ذكي بـ QR Code.. أول ما يعديه على الكاشير، لو اشتراكه ساري بيديله إشارة خضراء ويفتح بوابة الدخول (Turnstile)، ولو منتهي بيضرب إنذار أحمر صوتي واضح!\\n• فيه تجميد اشتراك (Freeze) بحساب الأيام أوتوماتيك، ورادار واتساب بيبعت للمشتركين اللي اشتراكهم هيخلص عشان يجددوا، مع كاشير كامل لبيع الميه والمكملات.»",',
    '  ELC: "⚡ 8. شرح قطاع معارض الأدوات الكهربائية والعدد والسباكة:\\n«تاجر الكهرباء والعدد بيبيع لزبون عادي بالقطعة، وبيبيع لمقاول أو صنايعي بأسعار جملة وبالأمتار واللفف، وعنده لمبات وكشافات بضمان استبدال.\\nفي سيستم (حِسبة للأدوات الكهربائية):\\n• بيعمل مقايسة تأسيس شقة كاملة ويطبعها عرض سعر رسمي للعميل، وبضغطة زرار يحولها لفاتورة مبيعات.\\n• بيمسك سجل ضمان اللمبات والمعدات بالسيريال وتاريخ البيع عشان محدش يرجعلك لمبة مش من عندك.\\n• بيحسب نسب وعمولات الكهربائية والفنيين ودفاتر الآجل للمقاولين.»",',
    '  BKS: "📚 9. شرح قطاع المكتبات والأدوات المكتبية ومراكز الطباعة:\\n«المكتبة فيها ضغط مواسم مدارس وكتب خارجية، وفيها تصوير ورق وطباعة ألوان وتغليف سلك طول اليوم.\\nفي سيستم (حِسبة للمكتبات والطباعة):\\n• فيه شاشة خاصة لأوامر التصوير والطباعة تحسب عدد الوشوش (أبيض وأسود أو ألوان) والتغليف وتجمعها على فاتورة الأدوات المكتبية في ثانية.\\n• بيعملك باكيتات وعروض دخول المدارس الجاهزة بضغطة زرار، وبيراقب نواقص الكشاكيل والأقلام والكتب الخارجية أول بأول.»",',
    '  PRF: "🧪 10. شرح قطاع معامل ومحلات البرفانات والعطور التركيب:\\n«سر مكسب محل العطور في الجرامات: حطيت كام جرام زيت خام، وكام مللي كحول، وإيه مقاس الإزازة (30 ولا 50 ولا 100 مللي).\\nفي سيستم (حِسبة للعطور والبرفانات):\\n• فيه شاشة تركيب ذكية: تختار الإزازة ونوع العطر والتركيز، السيستم يخصم جرامات الزيت الخام من المخزن ويخصم الإزازة الفاضية والكحول أوتوماتيك!\\n• والأجمل: بيحفظ (بصمة عطر الزبون) برقم موبايله.. يعني لما الزبون يرجعلك بعد شهرين يقولك عايز نفس التركيبة اللي فاتت، تكتب رقمه تطلعلك بالجرام!»",',
    '  VEG: "🥬 11. شرح قطاع محلات الخضار والفاكهة والفرز الأول:\\n«محل الخضار والفاكهة شغله كله ميزان سريع، وتوريد مطاعم وفنادق، وبضاعة لو باتت بتنزل فرز تاني أو بتعمل هالك.\\nفي سيستم (حِسبة للخضار والفاكهة):\\n• بيقرا باركود الميزان في لمح البصر، أو تبيع بأزرار الوزن السريع على الشاشة التاتش.\\n• فيه نظام لتسجيل الفرز التاني والهالك اليومي عشان تعرف مكسبك الصافي الحقيقي من كل قفص أو شوال استلمته من سوق العبور، مع شاشة دليفري سريعة لطلبات البيوت.»",',
    '  SAL_MEN: "💈 12-أ. شرح قطاع صالون الحلاقة الرجالي (نسخة SAL-MEN مستقلة تماماً):\\n«يا فندم، النسخة دي مصممة مخصوص لصالون الحلاقة الرجالي ومفصولة 100% عن الحريمي.. كل اللي فيها خدمات رجالي وبس (قص شعر وتدريج، تحديد ذقن، فوطة سخنة، بخار وتنظيف بشرة، بروتين رجالي، وباكدج عريس VIP).\\n• بختار اسم الحلاق أو الكرسي اللي اشتغل مع الزبون في الفاتورة، وآخر اليوم السيستم بيطلعلك إيراد كل كرسي وعمولة كل صنايعي بالمليم!\\n• الكاشير ميقدرش يلعب في الأسعار ولا يشوف إجمالي إيراد الصالون آخر الليل لأن التقفيل أعمى.»",',
    '  SAL_WOM: "💇‍♀️ 12-ب. شرح قطاع الكوافير الحريمي والبيوتي سنتر (نسخة SAL-WOMEN مستقلة تماماً):\\n«يا فندم، النسخة دي متفصلة مخصوص للكوافير الحريمي والبيوتي سنتر ومفصولة 100% عن الرجالي.. فيها كل خدمات السنتر (سيشوار وويفي، بروتين وفيلر معالجة، صبغة وهايلايت، باديكير وهارد جيل، وميك أب وحجز باكدج عروسة كاملة بالعربون).\\n• بتختاري اسم الأخصائية في الفاتورة عشان السيستم يحسب عمولة كل واحدة أوتوماتيك.\\n• بيخصم جرامات الصبغة والبروتين ومستحضرات العناية من المخزن، وبيمسك مواعيد وعربون العرايس والباقي عليهم بدقة تامة.»"',
    '};',
    'function renderPitch() {',
    '  var sel = document.getElementById("pitchSel");',
    '  var box = document.getElementById("pitchOut");',
    '  if (!sel || !box) return;',
    '  box.textContent = SALES_PITCHES[sel.value] || SALES_PITCHES.INTRO;',
    '}',
    'function copyPitch() {',
    '  var sel = document.getElementById("pitchSel");',
    '  var txt = SALES_PITCHES[sel ? sel.value : "INTRO"] || "";',
    '  var ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta);',
    '  if (navigator.clipboard) { try { navigator.clipboard.writeText(txt); } catch(e){} }',
    '  var t = document.getElementById("toast"); t.textContent = "تم نسخ الشرح التسويقي بنجاح ✓"; t.style.display = "block"; setTimeout(function(){ t.style.display = "none"; }, 2000);',
    '}',
    'function sendPitchWa() {',
    '  var sel = document.getElementById("pitchSel");',
    '  var txt = SALES_PITCHES[sel ? sel.value : "INTRO"] || "";',
    '  var ph = (document.getElementById("phoneInp").value || "").replace(/\\D/g, "");',
    '  if (ph && ph.indexOf("2") !== 0) ph = "2" + ph;',
    '  window.open("https://wa.me/" + ph + "?text=" + encodeURIComponent(txt + "\\n\\nللتجربة والتعاقد: م. محمد نبيل (01151586158)"), "_blank");',
    '}',
    'function authDigest(raw) {',
    '  var s = "HSB#2026$" + (raw || "").trim().toLowerCase() + "$NABIL!99";',
    '  var h1 = 0x811c9dc5, h2 = 0x1505;',
    '  for (var i = 0; i < s.length; i++) {',
    '    var c = s.charCodeAt(i);',
    '    h1 ^= c; h1 = Math.imul(h1, 0x01000193) >>> 0;',
    '    h2 = (Math.imul(h2, 33) ^ c) >>> 0;',
    '  }',
    '  return h1.toString(16).toUpperCase().padStart(8, "0") + ":" + h2.toString(16).toUpperCase().padStart(8, "0");',
    '}',
    'var _VALID_DIGESTS = ["F2410B45:4C5B8883","1CDE6848:33039A8C","26802D47:2886D7AB","0BB8196F:83296DEB","E31A11DE:C973059E","B98E3394:3938ED3E","3FB9D081:B70E33B1","11ED8A75:0022C0B1","BA946E10:68B3BAE6","F0ABC7F7:913B3A77"];',
    'function unlockApp() {',
    '  var p = (document.getElementById("devPass").value || "").trim().toLowerCase();',
    '  if (_VALID_DIGESTS.indexOf(authDigest(p)) !== -1) {',
    '    document.getElementById("loginBox").style.display = "none";',
    '    document.getElementById("mainApp").style.display = "block";',
    '    genKey();',
    '    renderSubs();',
    '    renderPitch();',
    '  } else {',
    '    document.getElementById("errBox").style.display = "block";',
    '  }',
    '}',
    'function onDurChange() {',
    '  var v = document.getElementById("durSel").value;',
    '  document.getElementById("customDaysWrap").style.display = (v === "CUSTOM") ? "block" : "none";',
    '  genKey();',
    '}',
    'function sig(str) {',
    '  var h1 = 5381, h2 = 52711;',
    '  for (var i = 0; i < str.length; i++) {',
    '    var c = str.charCodeAt(i);',
    '    h1 = (h1 * 33) ^ c;',
    '    h2 = (h2 * 31) ^ (c * 7);',
    '  }',
    '  var p1 = (Math.abs(h1) % 65535).toString(16).toUpperCase().padStart(4, "0");',
    '  var p2 = (Math.abs(h2) % 65535).toString(16).toUpperCase().padStart(4, "0");',
    '  return { p1: p1, p2: p2 };',
    '}',
    'function getExp() {',
    '  var v = document.getElementById("durSel").value;',
    '  if (v === "LIFE") return { code: "LIFETIME", iso: null, label: "مدى الحياة (مفتوح)" };',
    '  var days = (v === "CUSTOM") ? (parseInt(document.getElementById("customDaysInp").value, 10) || 30) : parseInt(v, 10);',
    '  var d = new Date();',
    '  d.setHours(0, 0, 0, 0);',
    '  d.setDate(d.getDate() + days);',
    '  var yyyy = d.getFullYear();',
    '  var mm = String(d.getMonth() + 1).padStart(2, "0");',
    '  var dd = String(d.getDate()).padStart(2, "0");',
    '  var iso = yyyy + "-" + mm + "-" + dd;',
    '  return { code: "" + yyyy + mm + dd, iso: iso, label: "لمدة " + days + " يوم (حتى " + iso + ")" };',
    '}',
    'function genKey() {',
    '  var ser = (document.getElementById("serialInp").value || "").trim().toUpperCase() || "HSB-2026-PRO1";',
    '  var act = document.getElementById("actSel").value || "RST";',
    '  var exp = getExp();',
    '  var s = sig(ser + "::" + act + "::" + exp.code + "::" + getSalt());',
    '  var k = "HSB-" + act + "-" + exp.code + "-" + s.p1 + "-" + s.p2;',
    '  document.getElementById("keyOut").textContent = k;',
    '  document.getElementById("expBadge").textContent = exp.label;',
    '  return { key: k, serial: ser, act: act, expIso: exp.iso, expLabel: exp.label };',
    '}',
    'function inspectCode() {',
    '  var raw = (document.getElementById("inspKey").value || "").trim().toUpperCase();',
    '  var box = document.getElementById("inspOut");',
    '  if (!raw) { box.style.display = "none"; return; }',
    '  box.style.display = "block";',
    '  var pts = raw.split("-");',
    '  if (pts.length < 4 || pts[0] !== "HSB" || !ACT_NAMES[pts[1]]) {',
    '    box.innerHTML = "<span style=\\"color:#E11D48;\\">صيغة الكود غير صحيحة.</span>";',
    '    return;',
    '  }',
    '  var actName = ACT_NAMES[pts[1]];',
    '  var expCode = pts.length === 5 ? pts[2] : "LIFETIME";',
    '  var statusHtml = "<span style=\\"color:#059669;\\">مدى الحياة (مفتوح دائماً)</span>";',
    '  if (/^\\d{8}$/.test(expCode)) {',
    '    var y = parseInt(expCode.slice(0,4),10), m = parseInt(expCode.slice(4,6),10), d = parseInt(expCode.slice(6,8),10);',
    '    var iso = expCode.slice(0,4) + "-" + expCode.slice(4,6) + "-" + expCode.slice(6,8);',
    '    var dtDay = new Date(y, m - 1, d, 0, 0, 0, 0);',
    '    var todayDay = new Date(); todayDay.setHours(0, 0, 0, 0);',
    '    var left = Math.round((dtDay.getTime() - todayDay.getTime()) / 86400000);',
    '    statusHtml = left >= 0 ? "<span style=\\"color:#059669;\\">ساري حتى " + iso + " (متبقي " + Math.max(1, left) + " يوم)</span>" : "<span style=\\"color:#E11D48;\\">منتهي الصلاحية منذ " + iso + "</span>";',
    '  }',
    '  box.innerHTML = "🏢 <b>النشاط:</b> " + actName + " (" + pts[1] + ")<br/>⏳ <b>حالة الاشتراك:</b> " + statusHtml;',
    '}',
    'function getSubs() {',
    '  try { return JSON.parse(localStorage.getItem("hisba_dev_issued_licenses_v1") || "[]") || []; } catch(e){ return []; }',
    '}',
    'function setSubs(arr) {',
    '  try { localStorage.setItem("hisba_dev_issued_licenses_v1", JSON.stringify(arr)); } catch(e){}',
    '}',
    'function saveSubRecord() {',
    '  var d = genKey();',
    '  var name = (document.getElementById("nameInp").value || "").trim() || "عميل حِسبة";',
    '  var ph = (document.getElementById("phoneInp").value || "").trim();',
    '  var arr = getSubs().filter(function(x){ return x.licenseKey !== d.key; });',
    '  arr.unshift({ id: "lic-" + Date.now(), customerName: name, customerPhone: ph, deviceSerial: d.serial, activity: d.act, expiresAt: d.expIso, durationLabel: d.expLabel, licenseKey: d.key });',
    '  setSubs(arr);',
    '  renderSubs();',
    '  var t = document.getElementById("toast"); t.textContent = "تم حفظ الاشتراك في السجل ✓"; t.style.display = "block"; setTimeout(function(){ t.style.display = "none"; }, 2000);',
    '}',
    'function renewSub(idx) {',
    '  var arr = getSubs(); var it = arr[idx]; if (!it) return;',
    '  document.getElementById("serialInp").value = it.deviceSerial || "";',
    '  document.getElementById("nameInp").value = it.customerName || "";',
    '  document.getElementById("phoneInp").value = it.customerPhone || "";',
    '  if (it.activity && ACT_NAMES[it.activity]) document.getElementById("actSel").value = it.activity;',
    '  saveSubRecord();',
    '}',
    'function delSub(idx) {',
    '  var arr = getSubs(); arr.splice(idx, 1); setSubs(arr); renderSubs();',
    '}',
    'function renderSubs() {',
    '  var arr = getSubs();',
    '  document.getElementById("subCount").textContent = String(arr.length);',
    '  var box = document.getElementById("subList");',
    '  if (!arr.length) { box.innerHTML = "<div style=\\"color:#64748B;text-align:center;padding:14px;\\">لا توجد اشتراكات محفوظة بعد</div>"; return; }',
    '  box.innerHTML = arr.map(function(it, idx){',
    '    var st = "مدى الحياة"; var col = "#059669";',
    '    if (it.expiresAt) {',
    '      var p = it.expiresAt.split("-");',
    '      var dt = new Date(parseInt(p[0],10), parseInt(p[1],10)-1, parseInt(p[2],10), 23, 59, 59);',
    '      var left = Math.ceil((dt.getTime() - Date.now()) / 86400000);',
    '      if (left <= 0) { st = "منتهي (" + it.expiresAt + ")"; col = "#E11D48"; }',
    '      else if (left <= 7) { st = "ينتهي قريباً - متبقي " + left + " يوم"; col = "#D97706"; }',
    '      else { st = "ساري - متبقي " + left + " يوم (" + it.expiresAt + ")"; col = "#059669"; }',
    '    }',
    '    return "<div style=\\"border:1px solid #CBD5E1;border-radius:12px;padding:10px;margin-bottom:8px;background:#F8FAFC;\\">" +',
    '      "<div style=\\"display:flex;justify-content:space-between;font-weight:900;\\"><span>" + (it.customerName || "عميل") + "</span><span style=\\"color:" + col + ";\\">" + st + "</span></div>" +',
    '      "<div style=\\"font-family:monospace;font-size:11px;color:#475569;margin-top:4px;\\" dir=\\"ltr\\">" + it.deviceSerial + " | " + it.licenseKey + "</div>" +',
    '      "<div style=\\"display:flex;gap:6px;margin-top:8px;\\">" +',
    '        "<button type=\\"button\\" onclick=\\"renewSub(" + idx + ")\\" style=\\"flex:1;padding:6px;border-radius:8px;border:none;background:#0F4C5C;color:#FFF;font-weight:800;font-size:11px;cursor:pointer;\\">🔄 تجديد الاشتراك</button>" +',
    '        "<button type=\\"button\\" onclick=\\"delSub(" + idx + ")\\" style=\\"padding:6px 10px;border-radius:8px;border:none;background:#FEE2E2;color:#E11D48;font-weight:800;font-size:11px;cursor:pointer;\\">حذف</button>" +',
    '      "</div></div>";',
    '  }).join("");',
    '}',
    'function copyKey() {',
    '  var d = genKey();',
    '  var ta = document.createElement("textarea");',
    '  ta.value = d.key;',
    '  document.body.appendChild(ta);',
    '  ta.select();',
    '  document.execCommand("copy");',
    '  document.body.removeChild(ta);',
    '  if (navigator.clipboard) { try { navigator.clipboard.writeText(d.key); } catch(e){} }',
    '  var t = document.getElementById("toast");',
    '  t.style.display = "block";',
    '  setTimeout(function(){ t.style.display = "none"; }, 2000);',
    '}',
    'function sendWa() {',
    '  var d = genKey();',
    '  var name = (document.getElementById("nameInp").value || "").trim();',
    '  var ph = (document.getElementById("phoneInp").value || "").replace(/\\D/g, "");',
    '  if (ph && ph.indexOf("2") !== 0) ph = "2" + ph;',
    '  var msg = "✅ *بطاقة تفعيل منظومة حِسبة POS*\\n" + (name ? "🏢 العميل: " + name + "\\n" : "") + "🖥 السيريال: " + d.serial + "\\n⏳ الصلاحية: " + d.expLabel + "\\n🔑 كود التفعيل:\\n" + d.key;',
    '  window.open("https://wa.me/" + ph + "?text=" + encodeURIComponent(msg), "_blank");',
    '}',
    'genKey();',
    'renderPitch();',
    S_CLOSE,
    B_CLOSE,
    htmlClose('html'),
  ].join('\n');
}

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
        '«يا حاج، وجع دماغ أي مطعم في 3 حاجات: أوردر سقط في المطبخ، لحمة وفراخ بتستهلك من غير ما تعرف راحت فين، وطيارين الدليفري آخر اليوم حسابهم بيتلخبط.\nفي سيستم (حِسبة للمطاعم):\n• أول ما الكاشير يضرب الأوردر بيسمع في نفس اللحظة على شاشة المطبخ بصوت جرس وتايمر.\n• كل ساندوتش أو وجبة مربوطة بالريسبي (BOM) بتخصم اللحمة والعيش والصوص بالجرام تلقائياً من المخزن.\n• ممنوع الكاشير يلغي صنف بعد ما اتطبع للمطبخ إلا بباسوردك إنت شخصياً مع تحديد (مرتجع للمخزن ولا هالك).\n• شاشة طاولات تفاعلية وتقسيم شيك ودليفري بيحسب عهدة كل طيار بالمليم.»',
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
      <div class="pain">💡 <b>نقطة الوجع عند التاجر:</b> ${s.pain}</div>
      <div class="pitch" id="p_${i}">${s.pitch}</div>
      <div class="actions">
        <button type="button" class="btn btn-teal" onclick="copyById('p_${i}')">📋 نسخ هذا الشرح</button>
        <button type="button" class="btn btn-green" onclick="sendWaById('p_${i}')">💬 إرسال واتساب للعميل</button>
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
    T_OPEN + 'دليل الشرح والتسويق للقطاعات الـ 12 — منظومة حِسبة (م. محمد نبيل)' + T_CLOSE,
    ST_OPEN,
    '* { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif; }',
    'body { background: #F1F5F9; color: #0F172A; padding-bottom: 50px; direction: rtl; text-align: right; }',
    '.topbar { background: #0F172A; color: #FFFFFF; padding: 20px 16px; border-bottom: 4px solid #0F4C5C; position: sticky; top: 0; z-index: 50; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }',
    '.topbar-title { font-size: 18px; font-weight: 900; color: #FFFFFF; }',
    '.topbar-sub { font-size: 13px; color: #5EEAD4; font-weight: 700; margin-top: 4px; }',
    '.wrap { max-width: 860px; margin: 20px auto; padding: 0 14px; }',
    '.card { background: #FFFFFF; border: 1.5px solid #CBD5E1; border-radius: 18px; padding: 18px; margin-bottom: 16px; box-shadow: 0 4px 12px rgba(0,0,0,0.04); }',
    '.sec-title { font-size: 16px; font-weight: 900; color: #0F4C5C; margin-bottom: 8px; }',
    '.pain { font-size: 13px; background: #FEF3C7; color: #92400E; padding: 10px 12px; border-radius: 10px; margin-bottom: 10px; border: 1px solid #FDE68A; }',
    '.pitch { font-size: 14px; font-weight: 800; line-height: 1.9; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 14px; white-space: pre-wrap; color: #0F172A; }',
    '.actions { display: flex; gap: 10px; margin-top: 12px; }',
    '.btn { padding: 11px 16px; border-radius: 12px; border: none; font-size: 13px; font-weight: 900; cursor: pointer; flex: 1; text-align: center; }',
    '.btn-teal { background: #0F4C5C; color: #FFFFFF; }',
    '.btn-green { background: #059669; color: #FFFFFF; }',
    '.btn-print { background: #F59E0B; color: #0F172A; flex: 0 0 auto; }',
    '.toast { position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); background: #059669; color: #FFF; padding: 10px 22px; border-radius: 99px; font-weight: 900; font-size: 13px; display: none; z-index: 999; }',
    '@media print { .topbar, .actions { display: none !important; } body { background: #FFF; } .card { break-inside: avoid; box-shadow: none; } }',
    ST_CLOSE,
    H_CLOSE,
    B_OPEN,
    '<div class="topbar">',
    '  <div>',
    '    <div class="topbar-title">📖 دليل الشرح والتسويق للقطاعات الـ 12 (كلام ابن سوق وتجار)</div>',
    '    <div class="topbar-sub">خاص بـ م. محمد نبيل (01151586158 / 01018657101) — يعمل أوفلاين 100%</div>',
    '  </div>',
    '  <button type="button" class="btn btn-print" onclick="window.print()">🖨️ طباعة الدليل ورق A4</button>',
    '</div>',
    '<div class="wrap">',
    cardsHtml,
    '</div>',
    '<div id="toast" class="toast">تم نسخ الشرح بنجاح ✓</div>',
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
    '  window.open("https://wa.me/?text=" + encodeURIComponent(txt), "_blank");',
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
    '.topbar { background: #020617; color: #FFFFFF; padding: 20px 24px; border-bottom: 3px solid #D4AF37; position: sticky; top: 0; z-index: 50; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; }',
    '.brand { font-size: 19px; font-weight: 900; color: #FFFFFF; display: flex; align-items: center; gap: 10px; }',
    '.badge { background: rgba(212,175,55,0.15); color: #FACC15; padding: 4px 10px; border-radius: 99px; font-size: 11px; font-weight: 800; border: 1px solid rgba(212,175,55,0.3); }',
    '.sub { font-size: 12px; color: #94A3B8; font-weight: 600; margin-top: 4px; }',
    '.container { max-width: 1040px; margin: 24px auto; padding: 0 16px; }',
    '.tabs { display: flex; gap: 8px; margin-bottom: 20px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 12px; overflow-x: auto; }',
    '.tab-btn { background: rgba(255,255,255,0.05); color: #CBD5E1; border: 1px solid rgba(255,255,255,0.1); padding: 10px 18px; border-radius: 12px; font-weight: 800; font-size: 13px; cursor: pointer; transition: 0.2s; white-space: nowrap; }',
    '.tab-btn.active { background: #D4AF37; color: #020617; border-color: #D4AF37; }',
    '.card { background: #0F172A; border: 1.5px solid rgba(255,255,255,0.08); border-radius: 20px; padding: 22px; margin-bottom: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.3); }',
    '.card-title { font-size: 17px; font-weight: 900; color: #FFFFFF; margin-bottom: 10px; display: flex; align-items: center; gap: 8px; }',
    '.highlight-box { background: rgba(16,185,129,0.1); border: 1px solid rgba(16,185,129,0.3); color: #6EE7B7; padding: 14px 16px; border-radius: 14px; font-size: 13px; font-weight: 700; line-height: 1.8; margin-bottom: 16px; }',
    '.warning-box { background: rgba(245,158,11,0.1); border: 1px solid rgba(245,158,11,0.3); color: #FCD34D; padding: 14px 16px; border-radius: 14px; font-size: 13px; font-weight: 700; line-height: 1.8; margin-bottom: 16px; }',
    '.step-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; margin-top: 14px; }',
    '.step-card { background: #020617; border: 1px solid rgba(255,255,255,0.08); border-radius: 16px; padding: 16px; }',
    '.step-num { font-size: 12px; font-weight: 900; color: #FACC15; margin-bottom: 6px; }',
    '.step-title { font-size: 15px; font-weight: 800; color: #FFF; margin-bottom: 6px; }',
    '.step-desc { font-size: 12.5px; color: #94A3B8; line-height: 1.7; }',
    '.code-block { background: #020617; border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 14px; font-family: monospace; font-size: 12px; color: #38BDF8; white-space: pre-wrap; direction: ltr; text-align: left; margin: 10px 0; overflow-x: auto; }',
    '.btn-action { background: #059669; color: #FFF; border: none; padding: 12px 20px; border-radius: 12px; font-weight: 900; font-size: 13px; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; }',
    '.btn-action:hover { background: #10B981; }',
    '.sim-btn-row { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 14px; }',
    '.sim-btn { background: #1E293B; border: 1px solid rgba(255,255,255,0.15); color: #FFF; padding: 10px 16px; border-radius: 12px; font-size: 13px; font-weight: 800; cursor: pointer; }',
    '.sim-btn:hover { border-color: #D4AF37; color: #FACC15; }',
    '.order-feed { background: #020617; border: 1px solid rgba(255,255,255,0.1); border-radius: 16px; padding: 16px; margin-top: 16px; min-height: 140px; font-size: 13px; }',
    '.order-tag { display: inline-block; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 900; margin-left: 6px; }',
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
    '  <button type="button" class="btn-action" onclick="window.print()">🖨️ طباعة دليل الربط</button>',
    '</div>',
    '<div class="container">',
    '  <div class="tabs">',
    '    <button type="button" class="tab-btn active" onclick="switchTab(\'arch\')">1. المعمارية وحل أزمة المطاعم والكافيهات</button>',
    '    <button type="button" class="tab-btn" onclick="switchTab(\'sim\')">2. محاكي الأوردرات الخارجي الحي</button>',
    '    <button type="button" class="tab-btn" onclick="switchTab(\'setup\')">3. أكواد الربط والإعداد السريع</button>',
    '  </div>',
    '  <div id="tab-arch" class="tab-content">',
    '    <div class="card">',
    '      <div class="card-title">🚨 المشكلة التي يعاني منها كل كاشير ومدير مطعم</div>',
    '      <div class="warning-box">في غالبية المطاعم، توجد ماكينة أو تابلت منفصل لمنصات التوصيل (مثل ماكينة طلبات أو تابلت هنقرستيشن أو جاهز). عندما يطلب الزبون، يخرج إيصال رول ورق من الماكينة، فيضطر الكاشير يدوياً لمسك الورقة وإعادة كتابة ونقر جميع الأصناف والملاحظات داخل سيستم الكاشير! هذا يسبب بطئاً وتأخيراً وطوابير وقت الذروة، فضلاً عن أخطاء الإدخال وعدم انضباط المخزن والريسبي.</div>',
    '      <div class="card-title">💡 الحل المدمج في «حِسبة — كل شغلك محسوب» ككاشير وإدارة</div>',
    '      <div class="highlight-box">ربط مباشر يستقبل أوردر منصة التوصيل فور اعتماده، فيتم إدراجه كفاتورة كاشير معتمدة أوتوماتيكياً، وبث بون التحضير فوراً لشاشة المطبخ KDS وطابعة البون، وخصم مكونات المخزن والريسبي لحظياً دون لمس لوحة المفاتيح.</div>',
    '      <div class="step-grid">',
    '        <div class="step-card">',
    '          <div class="step-num">الطريقة 01 • السحابية</div>',
    '          <div class="step-title">🌐 ربط API السحابي (Webhooks)</div>',
    '          <div class="step-desc">استقبال إشعار الأوردر فورياً عبر Webhooks من بوابة المنصة مباشرة لكاشير وإدارة حِسبة، ليدخل في ثانية واحدة للمطبخ وحسابات اليومية.</div>',
    '        </div>',
    '        <div class="step-card">',
    '          <div class="step-num">الطريقة 02 • المسح الفوري</div>',
    '          <div class="step-title">📷 مسح باركود إيصال الماكينة</div>',
    '          <div class="step-desc">مسح الـ QR أو الباركود المطبوع على إيصال ماكينة التوصيل بكاميرا الكاشير أو قارئ 2D، فيقوم النظام بتفكيك الأصناف والأسعار وفتح الفاتورة بلمسة واحدة.</div>',
    '        </div>',
    '        <div class="step-card">',
    '          <div class="step-num">الطريقة 03 • الجسر المحلي</div>',
    '          <div class="step-title">📱 جسر إشعارات تابلت الأندرويد</div>',
    '          <div class="step-desc">تطبيق جسر مصغر على تابلت التوصيل يلتقط إشعار الأوردر فور وصوله ويرسله تلقائياً لكاشير وإدارة حِسبة عبر الشبكة المحلية (LAN) حتى بدون نت خارجي.</div>',
    '        </div>',
    '      </div>',
    '    </div>',
    '  </div>',
    '  <div id="tab-sim" class="tab-content" style="display:none;">',
    '    <div class="card">',
    '      <div class="card-title">⚡ محاكي استقبال أوردرات ماكينات التوصيل الخارجي</div>',
    '      <p style="color:#94A3B8; font-size:13px; margin-bottom:12px;">انقر على أي من الأزرار بالأسفل لتجربة كيف يستقبل كاشير وإدارة حِسبة أوردر التوصيل ويحوله لحظياً لفاتورة وطباعة مطبخ:</p>',
    '      <div class="sim-btn-row">',
    '        <button type="button" class="sim-btn" onclick="simulateOrder(\'talabat\')">🍔 محاكاة أوردر (طلبات - 2 برجر سنجل + بطاطس)</button>',
    '        <button type="button" class="sim-btn" onclick="simulateOrder(\'hungerstation\')">🍕 محاكاة أوردر (هنقرستيشن - بيتزا رانش وسط)</button>',
    '        <button type="button" class="sim-btn" onclick="simulateOrder(\'jahez\')">☕ محاكاة أوردر (جاهز - 2 فلات وايت + كوكيز)</button>',
    '        <button type="button" class="sim-btn" onclick="clearFeed()" style="background:#7F1D1D; color:#FECACA;">مسح السجل</button>',
    '      </div>',
    '      <div id="orderFeed" class="order-feed">',
    '        <div style="color:#64748B;">في انتظار استقبال أوردرات من محاكي الماكينات...</div>',
    '      </div>',
    '    </div>',
    '  </div>',
    '  <div id="tab-setup" class="tab-content" style="display:none;">',
    '    <div class="card">',
    '      <div class="card-title">⚙️ مواصفات الـ Webhook المحلي لكاشير حِسبة</div>',
    '      <div class="code-block">POST http://127.0.0.1:19100/delivery-order\nHeaders: Content-Type: application/json, X-Hesba-Auth: HSB-DELIVERY-2026\nPayload Example:\n{\n  "aggregator": "talabat",\n  "externalOrderId": "TB-89421",\n  "customerName": "أحمد إبراهيم",\n  "customerPhone": "01001234567",\n  "items": [\n    { "name": "ساندوتش زنجر سوبريم", "qty": 2, "price": 140, "notes": "بدون مايونيز" },\n    { "name": "بيبسي كانز 330 مل", "qty": 2, "price": 25 }\n  ],\n  "total": 330,\n  "deliveryFee": 20,\n  "aggregatorCommission": 45,\n  "paymentType": "aggregator_online_wallet"\n}</div>',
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
    '  card.innerHTML = "<div style=\'display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;\'><strong>" + tag + " #" + ordId + "</strong><span style=\'color:#94A3B8; font-size:11px;\'>" + now + "</span></div><div style=\'color:#E2E8F0; font-size:12.5px;\'>" + details + "</div><div style=\'margin-top:8px; display:flex; gap:6px; font-size:11px; font-weight:800; color:#10B981;\'><span>✓ تم إدراج الفاتورة في كاشير حِسبة</span> • <span>✓ تم الإرسال لشاشة المطبخ KDS</span> • <span>✓ تم خصم ريسبي المخزن</span></div>";',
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

export async function downloadOrShareStandaloneDeveloperApp(
  currentDeviceSerial: string
): Promise<'downloaded' | 'shared'> {
  const htmlContent = buildSelfContainedDeveloperKeygenHtml(currentDeviceSerial);
  const fileName = 'Hesba-Developer-Keygen.html';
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
  return 'downloaded';
}

export type StandaloneBundleTarget =
  | 'pos'
  | 'admin'
  | 'kds'
  | 'website'
  | 'full';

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
  beauty_salon: { code: 'SAL', labelAr: 'صالون حلاقة وبيوتي سنتر' },
};

/**
 * Downloads the complete Hesba POS / Admin / KDS / Website application
 * as an Android `content://` & `file://` compatible standalone HTML bundle,
 * pre-configured for the selected business activity!
 */
export async function buildStandaloneBundleHtmlString(
  target: StandaloneBundleTarget,
  explicitActivity?: string,
  cleanEmptyMode: boolean = false,
  salonGenderMode: 'men_barber' | 'women_salon' = 'men_barber'
): Promise<{
  fileName: string;
  rawHtml: string;
  actMeta: { code: string; labelAr: string };
}> {
  let rawHtml = '';
  try {
    const res = await fetch('/Hesba-WebApp-Full.html', { cache: 'no-store' });
    if (res.ok) {
      rawHtml = await res.text();
    }
  } catch (_e) {
    // Offline or running inside file:// / content:// standalone bundle
  }

  if (!rawHtml && typeof document !== 'undefined') {
    const styles = Array.from(document.querySelectorAll('head style'))
      .map((s) => s.outerHTML)
      .join('\n');
    const scripts = Array.from(document.querySelectorAll('body script'));
    const loaderScript = scripts.find(
      (s) => s.textContent && s.textContent.includes('DecompressionStream("gzip")')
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
    throw new Error('تعذر تجهيز حزمة التطبيق المستقل');
  }

  // Resolve target activity (using explicitActivity when passed, otherwise activated license or saved activity)
  let resolvedActivity = explicitActivity || '';
  if (!resolvedActivity) {
    try {
      const licRaw = localStorage.getItem('hisba_license_record_v2');
      if (licRaw) {
        const licObj = JSON.parse(licRaw);
        if (licObj && licObj.provisionedActivity) {
          resolvedActivity = licObj.provisionedActivity;
        }
      }
      if (!resolvedActivity) {
        const savedActMode = localStorage.getItem('hisba_business_activity_mode');
        if (savedActMode) {
          resolvedActivity = savedActMode;
        } else {
          const savedSetup = localStorage.getItem('royal_system_setup');
          if (savedSetup) {
            const parsed = JSON.parse(savedSetup);
            if (parsed && parsed.businessType) {
              resolvedActivity = parsed.businessType;
            }
          }
        }
      }
    } catch (_e) {}
  }

  if (!resolvedActivity || resolvedActivity === 'general_commercial') {
    resolvedActivity = 'restaurant_cafe';
  }

  // Read current Device Serial & Activated License Record so downloaded files share the exact same identity & activation
  let embeddedSerial = '';
  let embeddedLicRaw = '';
  try {
    embeddedSerial = localStorage.getItem('hisba_device_serial_v1') || '';
    const sectorLic = localStorage.getItem(`hisba_license_record_v2_${resolvedActivity}`);
    const mainLic = localStorage.getItem('hisba_license_record_v2');
    if (sectorLic) {
      embeddedLicRaw = sectorLic;
    } else if (mainLic) {
      const parsedMain = JSON.parse(mainLic);
      if (parsedMain && parsedMain.provisionedActivity === resolvedActivity) {
        embeddedLicRaw = mainLic;
      }
    }
  } catch (_e) {}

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
  let isLandingVal = 'false';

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
    fileName = `Hesba-Kitchen-KDS-${actMeta.code}.html`;
    pageTitle = `شاشة المطبخ والبار (KDS) — ${actMeta.labelAr}`;
    dedicatedModeVal = 'kds';
    sessionRoleVal = 'cashier';
  } else if (target === 'website') {
    fileName = 'Hesba-Official-Website.html';
    pageTitle = 'حِسبة — كل شغلك محسوب | الموقع الرسمي لمنظومة إدارة نقاط البيع والأنشطة التجارية';
    isLandingVal = 'true';
  } else if (target === 'full') {
    fileName = `Hesba-Full-System-${actMeta.code}.html`;
    pageTitle = `منظومة حِسبة الكاملة (كاشير + إدارة) — ${actMeta.labelAr} (${actMeta.code})`;
    dedicatedModeVal = '';
    sessionRoleVal = 'admin';
  }

  // Android `content://` & Windows `file://` Safe Boot Polyfill:
  // 1. Pre-seeds memStore & localStorage with device serial, activated license, and selected activity
  // 2. Neutralizes history.replaceState/pushState security errors on content:// URIs
  // 3. Ensures an activated license NEVER reverts back to restaurant_cafe!
  const bootSignature = signBootRoleAndMode(
    dedicatedModeVal,
    sessionRoleVal,
    embeddedSerial || 'HSB-2026-PRO1'
  );
  const cleanFlagStr = cleanEmptyMode ? 'true' : 'false';
  const S_OPEN = htmlOpen('script');
  const S_CLOSE = htmlClose('script');
  const H_OPEN = htmlOpen('head');
  const T_OPEN = htmlOpen('title');
  const T_CLOSE = htmlClose('title');
  const bootScript = [
    S_OPEN,
    '(function(){',
    '  var memStore = {};',
    '  var embeddedSerial = ' + JSON.stringify(embeddedSerial) + ';',
    '  var embeddedLic = ' + JSON.stringify(embeddedLicRaw) + ';',
    '  if (embeddedSerial) memStore["hisba_device_serial_v1"] = embeddedSerial;',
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
    '  window.__HESBA_AUTO_AUTH__ = true;',
    '  window.__HESBA_BOOT_MODE__ = "' + dedicatedModeVal + '";',
    '  window.__HESBA_BOOT_ROLE__ = "' + sessionRoleVal + '";',
    '  window.__HESBA_BOOT_SIG__ = "' + bootSignature + '";',
    '  window.__HESBA_BOOT_LANDING__ = ' + isLandingVal + ';',
    '  if (' + isLandingVal + ') window.__HESBA_LANDING_ONLY__ = true;',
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
    '  try { sessionStorage.removeItem("hisba_dev_app_unlocked_v1"); } catch(_eS){}',
    '  try {',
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
    '    if (activeBootAct && !' + isLandingVal + ') {',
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

  // Embed Official Hesba Shield Logo as inline SVG Data URI so offline windows & shortcuts always show the Hesba Logo
  const hesbaSvgIconDataUri =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><rect width="512" height="512" rx="112" fill="#051C14"/><path d="M256 65 L395 105 C395 240 345 325 256 385 C167 325 117 240 117 105 Z" fill="#064E3B" stroke="#10B981" stroke-width="14"/><text x="256" y="290" font-family="sans-serif" font-size="190" font-weight="900" fill="#FFFFFF" text-anchor="middle">ح</text><circle cx="256" cy="315" r="14" fill="#34D399"/><text x="256" y="445" font-family="sans-serif" font-size="46" font-weight="900" fill="#34D399" text-anchor="middle">حِسبة</text></svg>`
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
  salonGenderMode: 'men_barber' | 'women_salon' = 'men_barber'
): Promise<void> {
  const { fileName, rawHtml } = await buildStandaloneBundleHtmlString(
    target,
    explicitActivity,
    cleanEmptyMode,
    salonGenderMode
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

function utf8StringToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  const chunkSize = 0x8000;
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(
      String.fromCharCode.apply(
        null,
        bytes.subarray(i, i + chunkSize) as unknown as number[]
      )
    );
  }
  return btoa(chunks.join(''));
}

/**
 * Generates a 1-click Self-Extracting Offline Windows Desktop App Installer (.bat)
 * with an interactive Windows Setup Wizard GUI (System.Windows.Forms) that lets the user/developer:
 *   1. Confirm or select which of the 12 Business Sectors to lock this PC onto
 *   2. Optionally enter the Client's Store Name
 *   3. Choose whether to install All Screens (Full + Cashier + Admin + KDS) or only Cashier POS / Admin / KDS
 *   4. Bakes the chosen sector lock directly into all extracted `.html` files on the hard drive AND into
 *      `C:\Users\Public\HesbaPOS\hesba-device-state.json`, creates the Desktop shortcuts, and launches!
 */
export async function downloadWindowsDesktopAppInstaller(
  explicitActivity?: string,
  appOriginUrl?: string,
  cleanEmptyMode: boolean = false,
  salonGenderMode: 'men_barber' | 'women_salon' = 'men_barber',
  defaultInstallRole: 'all' | 'pos_only' | 'admin_only' | 'kds_only' = 'all',
  customStoreName?: string
): Promise<void> {
  const fullBundle = await buildStandaloneBundleHtmlString(
    'full',
    explicitActivity,
    cleanEmptyMode,
    salonGenderMode
  );
  const actMeta = fullBundle.actMeta;
  const matchedSector = ALL_12_SECTORS_CATALOG.find(
    (s) => s.code === actMeta.code || s.id === explicitActivity
  );
  const resolvedActivity = matchedSector?.id || explicitActivity || 'restaurant_cafe';
  const fullBase64 = utf8StringToBase64(fullBundle.rawHtml);

  const resolvedOriginUrl =
    (appOriginUrl && appOriginUrl.trim()) ||
    (typeof window !== 'undefined' &&
    window.location.origin &&
    window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://ais-dev-fw4jzyyu2vlmtlgfoaofml-229341283976.europe-west3.run.app');

  const prependUtf8Bom = (bytes: Uint8Array): Uint8Array => {
    const out = new Uint8Array(bytes.length + 3);
    out[0] = 0xef;
    out[1] = 0xbb;
    out[2] = 0xbf;
    out.set(bytes, 3);
    return out;
  };

  const bridgeRawBytes = prependUtf8Bom(
    new TextEncoder().encode(getWindowsPrintBridgePsLines().join('\r\n'))
  );

  const uint8ToB64 = (u8: Uint8Array): string => {
    const chunkSize = 0x8000;
    const chunks: string[] = [];
    for (let i = 0; i < u8.length; i += chunkSize) {
      chunks.push(
        String.fromCharCode.apply(
          null,
          u8.subarray(i, i + chunkSize) as unknown as number[]
        )
      );
    }
    return btoa(chunks.join(''));
  };

  const chunkBase64 = (b64: string): string[] => {
    const out: string[] = [];
    for (let i = 0; i < b64.length; i += 64) {
      out.push(b64.slice(i, i + 64));
    }
    return out;
  };

  const toPsUnicodeEscape = (str: string): string =>
    Array.from(str)
      .map((ch) => {
        if (ch === '\n') return '\\r\\n';
        if (ch === '\r') return '';
        if (ch === '"') return '\\"';
        const code = ch.charCodeAt(0);
        return code > 127
          ? `\\u${code.toString(16).toUpperCase().padStart(4, '0')}`
          : ch;
      })
      .join('');

  const bridgeB64 = uint8ToB64(bridgeRawBytes);
  const arDesktopWord = toPsUnicodeEscape('سطح المكتب');

  // Encode all 12 sectors (13 items with Men's Barber & Women's Beauty Center separated) for the Windows Setup Wizard GUI
  const sectorsCatalogForWizard = [
    { id: 'restaurant_cafe', gender: 'men_barber', code: 'RST', labelAr: '1. مطعم ومشويات وتيك أواي (RST)', shortAr: 'مطعم ومشويات', hasKds: true },
    { id: 'cafe_only', gender: 'men_barber', code: 'CAF', labelAr: '2. كافيه ومحمصة بن وإسبريسو (CAF)', shortAr: 'كافيه ومحمصة بن', hasKds: true },
    { id: 'patisserie_sweets', gender: 'men_barber', code: 'SWT', labelAr: '3. حلواني وباتيسري وتورت - شرقي وغربي (SWT)', shortAr: 'حلواني وباتيسري وتورت', hasKds: true },
    { id: 'coffee_mill_only', gender: 'men_barber', code: 'MIL', labelAr: '4. مخبوزات وبيكري وفرن طازج (MIL)', shortAr: 'مخبوزات وبيكري وفرن', hasKds: true },
    { id: 'supermarket', gender: 'men_barber', code: 'MKT', labelAr: '5. سوبر ماركت وبقالة وهايبر (MKT)', shortAr: 'سوبر ماركت وبقالة', hasKds: false },
    { id: 'retail_fashion', gender: 'men_barber', code: 'FAS', labelAr: '6. محل ملابس وأحذية وأزياء (FAS)', shortAr: 'ملابس وأزياء', hasKds: false },
    { id: 'gym_fitness', gender: 'men_barber', code: 'GYM', labelAr: '7. جيم ونادي صحي واشتراكات (GYM)', shortAr: 'جيم ونادي صحي', hasKds: false },
    { id: 'electrical_hardware', gender: 'men_barber', code: 'ELC', labelAr: '8. معرض أدوات كهربائية وعدد (ELC)', shortAr: 'أدوات كهربائية وعدد', hasKds: false },
    { id: 'bookstore_stationary', gender: 'men_barber', code: 'BKS', labelAr: '9. مكتبة وأدوات مكتبية ومركز تصوير (BKS)', shortAr: 'مكتبة ومركز تصوير', hasKds: false },
    { id: 'perfumery', gender: 'men_barber', code: 'PRF', labelAr: '10. معمل ومحل برفانات وعطور تركيب (PRF)', shortAr: 'برفانات وعطور تركيب', hasKds: false },
    { id: 'produce_market', gender: 'men_barber', code: 'VEG', labelAr: '11. محل خضار وفاكهة وفرز أول (VEG)', shortAr: 'محل خضار وفاكهة', hasKds: false },
    { id: 'beauty_salon', gender: 'men_barber', code: 'SAL-MEN', labelAr: '12-أ. صالون حلاقة رجالي (SAL-MEN)', shortAr: 'صالون حلاقة رجالي', hasKds: false },
    { id: 'beauty_salon', gender: 'women_salon', code: 'SAL-WOMEN', labelAr: '12-ب. كوافير وبيوتي سنتر حريمي (SAL-WOMEN)', shortAr: 'كوافير وبيوتي سنتر حريمي', hasKds: false },
  ];
  const sectorsCatalogB64 = utf8StringToBase64(
    JSON.stringify(sectorsCatalogForWizard)
  );

  let initialCustomStoreName = '';
  let initialDeviceSerial = '';
  let initialLicenseRecord = '';
  let initialCloudCode = 'STR-84920';
  let initialPrinterIp = '192.168.1.200';
  try {
    initialDeviceSerial = localStorage.getItem('hisba_device_serial_v1') || '';
    initialCustomStoreName =
      localStorage.getItem(`hisba_custom_store_name_v1_${resolvedActivity}`) ||
      localStorage.getItem('hisba_custom_store_name_v1') ||
      '';
    initialCloudCode = localStorage.getItem('hisba_store_cloud_code_v1') || 'STR-84920';
    initialPrinterIp = localStorage.getItem('hisba_printer_ip') || '192.168.1.200';
    const secLic =
      localStorage.getItem(`hisba_license_record_v2_${resolvedActivity}`) ||
      localStorage.getItem('hisba_license_record_v2') ||
      '';
    if (secLic) {
      const parsedLic = JSON.parse(secLic);
      if (parsedLic && parsedLic.provisionedActivity === resolvedActivity) {
        initialLicenseRecord = secLic;
      }
    }
  } catch (_e) {}

  const seedMetaB64 = utf8StringToBase64(
    JSON.stringify({
      defaultActivityId: resolvedActivity,
      salonGenderMode,
      defaultInstallRole,
      customStoreName: (customStoreName && customStoreName.trim()) || initialCustomStoreName,
      cloudCode: initialCloudCode,
      printerIp: initialPrinterIp,
      liveOriginUrl: resolvedOriginUrl,
      deviceSerial: initialDeviceSerial,
      licenseRecord: initialLicenseRecord,
    })
  );

  // Build C# 5.0 Native Windows .EXE Launcher template (compiled via Windows built-in csc.exe into real .exe files!)
  const buildCSharpExeLauncherTemplate = (): string =>
    [
      'using System;',
      'using System.IO;',
      'using System.Net;',
      'using System.Diagnostics;',
      'using Microsoft.Win32;',
      'public class HesbaNativeAppLauncher {',
      '  [STAThread]',
      '  public static void Main(string[] args) {',
      '    string exeDir = AppDomain.CurrentDomain.BaseDirectory;',
      '    string appDir = !string.IsNullOrEmpty(exeDir) && Directory.Exists(exeDir) ? exeDir.TrimEnd(\'\\\\\') : "__APP_DIR__";',
      '    string roleApp = "__ROLE_APP__";',
      '    string actId = "__ACT_ID__";',
      '    string salonGender = "__SALON_GENDER__";',
      '    string cloudCode = "__CLOUD_CODE__";',
      '    string storeName = "__STORE_NAME__";',
      '    string printerIp = "__PRINTER_IP__";',
      '    string liveOrigin = "__LIVE_ORIGIN__";',
      '    bool preferLive = __PREFER_LIVE__;',
      '    string localHtmlPath = "__LOCAL_HTML_PATH__";',
      '    if (!File.Exists(localHtmlPath)) {',
      '      string localName = Path.GetFileName(localHtmlPath);',
      '      string relPath = Path.Combine(appDir, localName);',
      '      if (File.Exists(relPath)) localHtmlPath = relPath;',
      '    }',
      '    try {',
      '      string bridgePs = Path.Combine(appDir, "Hesba-Print-Bridge.ps1");',
      '      if (File.Exists(bridgePs)) {',
      '        bool bridgeAlive = false;',
      '        try {',
      '          int[] bridgePorts = new int[] { 19100, 18888, 19101 };',
      '          foreach (int bp in bridgePorts) {',
      '            try {',
      '              HttpWebRequest req = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + bp + "/ping");',
      '              req.Timeout = 400;',
      '              using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse()) {',
      '                if (resp.StatusCode == HttpStatusCode.OK) { bridgeAlive = true; break; }',
      '              }',
      '            } catch {}',
      '          }',
      '        } catch {}',
      '        if (!bridgeAlive) {',
      '          ProcessStartInfo psiBridge = new ProcessStartInfo("powershell.exe", "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \\"" + bridgePs + "\\"");',
      '          psiBridge.WindowStyle = ProcessWindowStyle.Hidden;',
      '          psiBridge.CreateNoWindow = true;',
      '          psiBridge.UseShellExecute = false;',
      '          Process.Start(psiBridge);',
      '        }',
      '      }',
      '    } catch {}',
      '    string targetUrl = "";',
      '    if (preferLive && !string.IsNullOrEmpty(liveOrigin)) {',
      '      try {',
      '        ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072 | (SecurityProtocolType)768 | SecurityProtocolType.Tls;',
      '        HttpWebRequest pingReq = (HttpWebRequest)WebRequest.Create(liveOrigin);',
      '        pingReq.Method = "HEAD";',
      '        pingReq.Timeout = 2200;',
      '        using (HttpWebResponse pingRes = (HttpWebResponse)pingReq.GetResponse()) {',
      '          string q = "?lock=1&activity=" + Uri.EscapeDataString(actId) + "&salonGender=" + Uri.EscapeDataString(salonGender);',
      '          if (!string.IsNullOrEmpty(roleApp)) q += "&app=" + Uri.EscapeDataString(roleApp);',
      '          if (!string.IsNullOrEmpty(cloudCode)) q += "&store=" + Uri.EscapeDataString(cloudCode);',
      '          if (!string.IsNullOrEmpty(storeName)) q += "&storeName=" + Uri.EscapeDataString(storeName);',
      '          if (!string.IsNullOrEmpty(printerIp)) q += "&printerIp=" + Uri.EscapeDataString(printerIp);',
      '          targetUrl = liveOrigin.TrimEnd(\'/\') + "/" + q;',
      '        }',
      '      } catch {}',
      '    }',
      '    if (string.IsNullOrEmpty(targetUrl)) {',
      '      if (File.Exists(localHtmlPath)) {',
      '        targetUrl = new Uri(localHtmlPath).AbsoluteUri;',
      '      } else {',
      '        string q = "?lock=1&activity=" + Uri.EscapeDataString(actId) + "&salonGender=" + Uri.EscapeDataString(salonGender);',
      '        if (!string.IsNullOrEmpty(roleApp)) q += "&app=" + Uri.EscapeDataString(roleApp);',
      '        if (!string.IsNullOrEmpty(cloudCode)) q += "&store=" + Uri.EscapeDataString(cloudCode);',
      '        targetUrl = liveOrigin.TrimEnd(\'/\') + "/" + q;',
      '      }',
      '    }',
      '    string browser = FindAppBrowser();',
      '    if (!string.IsNullOrEmpty(browser)) {',
      '      Process.Start(browser, "--app=\\"" + targetUrl + "\\"");',
      '    } else {',
      '      Process.Start(targetUrl);',
      '    }',
      '  }',
      '  private static string FindAppBrowser() {',
      '    string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);',
      '    string pf86 = Environment.GetEnvironmentVariable("ProgramFiles(x86)") ?? "";',
      '    string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);',
      '    string[] cands = new string[] {',
      '      Path.Combine(pf, "Google\\\\Chrome\\\\Application\\\\chrome.exe"),',
      '      Path.Combine(pf86, "Google\\\\Chrome\\\\Application\\\\chrome.exe"),',
      '      Path.Combine(localApp, "Google\\\\Chrome\\\\Application\\\\chrome.exe"),',
      '      Path.Combine(pf, "Microsoft\\\\Edge\\\\Application\\\\msedge.exe"),',
      '      Path.Combine(pf86, "Microsoft\\\\Edge\\\\Application\\\\msedge.exe"),',
      '      Path.Combine(localApp, "Microsoft\\\\Edge\\\\Application\\\\msedge.exe")',
      '    };',
      '    foreach (string c in cands) { if (!string.IsNullOrEmpty(c) && File.Exists(c)) return c; }',
      '    return "";',
      '  }',
      '}',
    ].join('\r\n');

  const csLauncherTemplateB64 = utf8StringToBase64(buildCSharpExeLauncherTemplate());

  const arPopupTitle = toPsUnicodeEscape(
    'منظومة حِسبة الذكية (.EXE) - تم تثبيت التطبيقات بنجاح'
  );
  const arWizFormTitle = toPsUnicodeEscape(
    'معالج تثبيت منظومة حِسبة الذكية (.EXE) — اختيار القطاع ونوع الشاشة'
  );
  const arWizHeaderTitle = toPsUnicodeEscape(
    'منظومة حِسبة الذكية (Hesba POS) — تثبيت برامج الـ .EXE للـ 12 قطاع'
  );
  const arWizHeaderSub = toPsUnicodeEscape(
    'اختر القطاع التجاري وحدد وظيفة هذا الجهاز (شاشة كاشير / شاشة إدارة / شاشة مطبخ) ليتم إنشاء برنامج .EXE مستقل'
  );
  const arStep1Lbl = toPsUnicodeEscape(
    '1. اختر القطاع التجاري (من الـ 12 قطاع المستقلة):'
  );
  const arStep2Lbl = toPsUnicodeEscape(
    '2. حدد نوع الشاشة على هذا الجهاز (وظيفة الكمبيوتر):'
  );
  const arRolePosLbl = toPsUnicodeEscape(
    'شاشة كاشير فقط (Cashier POS .EXE) — تفتح على شاشة البيع والطباعة فقط بدون إدارة'
  );
  const arRoleAdminLbl = toPsUnicodeEscape(
    'شاشة إدارة المالك فقط (Owner Admin .EXE) — تفتح على لوحة الإدارة والتقارير والمخزون'
  );
  const arRoleKdsLbl = toPsUnicodeEscape(
    'شاشة مطبخ / بار / فرن (Kitchen KDS .EXE) — شاشة تحضير الطلبات الفورية'
  );
  const arRoleAllLbl = toPsUnicodeEscape(
    'جميع الشاشات معاً (إنشاء ملفات .EXE للكاشير + الإدارة + المطبخ على سطح المكتب)'
  );
  const arStep3Lbl = toPsUnicodeEscape(
    '3. بيانات المحل والربط السحابي والطابعة الحرارية (اختياري):'
  );
  const arStoreNameLbl = toPsUnicodeEscape('اسم المحل أو الفرع:');
  const arCloudCodeLbl = toPsUnicodeEscape('كود ربط الأجهزة (Cloud ID):');
  const arPrinterIpLbl = toPsUnicodeEscape('IP طابعة الشبكة (أو اتركه لـ USB):');
  const arLiveUpdateChk = toPsUnicodeEscape(
    'تفعيل التحديث التلقائي المباشر للـ .EXE (أي تعديل مستقبلي يظهر فوراً + يعمل أوفلاين عند انقطاع النت)'
  );
  const arBtnInstall = toPsUnicodeEscape(
    'تثبيت وإنشاء ملفات الـ .EXE على سطح المكتب وتشغيل الشاشة الآن'
  );
  const arBtnCancel = toPsUnicodeEscape('إلغاء');

  const psScript = [
    '$ErrorActionPreference = "SilentlyContinue"',
    'function U($s) { return [regex]::Unescape($s) }',
    'function Extract-B64Section($rawText, $startTag, $endTag) {',
    '  $i1 = $rawText.IndexOf($startTag)',
    '  if ($i1 -lt 0) { return "" }',
    '  $i1 += $startTag.Length',
    '  $i2 = $rawText.IndexOf($endTag, $i1)',
    '  if ($i2 -lt 0) { return "" }',
    '  return $rawText.Substring($i1, $i2 - $i1).Trim()',
    '}',
    `$sectorsJson = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String("${sectorsCatalogB64}"))`,
    '$sectorsList = @(ConvertFrom-Json $sectorsJson)',
    `$seedMetaJson = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String("${seedMetaB64}"))`,
    '$seedMeta = ConvertFrom-Json $seedMetaJson',
    `$csTemplateStr = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String("${csLauncherTemplateB64}"))`,
    '$chosenActId = [string]$seedMeta.defaultActivityId',
    '$chosenSalonGender = if ($seedMeta.salonGenderMode) { [string]$seedMeta.salonGenderMode } else { "men_barber" }',
    '$chosenStoreName = if ($seedMeta.customStoreName) { [string]$seedMeta.customStoreName } else { "" }',
    '$chosenCloudCode = if ($seedMeta.cloudCode) { [string]$seedMeta.cloudCode } else { "STR-84920" }',
    '$chosenPrinterIp = if ($seedMeta.printerIp) { [string]$seedMeta.printerIp } else { "192.168.1.200" }',
    '$liveOriginUrl = if ($seedMeta.liveOriginUrl) { [string]$seedMeta.liveOriginUrl } else { "https://ais-pre-fw4jzyyu2vlmtlgfoaofml-229341283976.europe-west3.run.app" }',
    '$chosenInstallMode = if ($seedMeta.defaultInstallRole) { [string]$seedMeta.defaultInstallRole } else { "all" }',
    '$chosenPreferLive = $true',
    '',
    '# Locate installer file and prepare C:\\Users\\Public\\HesbaPOS',
    '$batPath = $env:HESBA_BAT',
    'if (-not $batPath -or -not (Test-Path -LiteralPath $batPath)) {',
    '  $searchDirs = @()',
    '  if ($env:HESBA_DIR) { $searchDirs += $env:HESBA_DIR }',
    '  $searchDirs += $PWD.Path',
    '  if ($env:USERPROFILE) { $searchDirs += (Join-Path $env:USERPROFILE "Downloads"); $searchDirs += (Join-Path $env:USERPROFILE "Desktop") }',
    '  foreach ($sd in $searchDirs) {',
    '    if ($sd -and (Test-Path -LiteralPath $sd)) {',
    '      $cand = Get-ChildItem -LiteralPath $sd -Filter "*Setup*.bat" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1',
    '      if ($cand) { $batPath = $cand.FullName; break }',
    '    }',
    '  }',
    '}',
    '$appDir = "C:\\Users\\Public\\HesbaPOS"',
    'New-Item -ItemType Directory -Force -Path $appDir | Out-Null',
    'if (-not (Test-Path -LiteralPath $appDir)) {',
    '  $baseDir = if ($env:LOCALAPPDATA) { $env:LOCALAPPDATA } elseif ($env:APPDATA) { $env:APPDATA } else { $env:TEMP }',
    '  $appDir = Join-Path $baseDir "HesbaPOS"',
    '  New-Item -ItemType Directory -Force -Path $appDir | Out-Null',
    '}',
    '$savedPayloadBat = Join-Path $appDir "Hesba-Master-Installer-Cache.bat"',
    'if ($batPath -and (Test-Path -LiteralPath $batPath)) {',
    '  if ($batPath -ne $savedPayloadBat) {',
    '    try { [System.IO.File]::Copy($batPath, $savedPayloadBat, $true) } catch {}',
    '  }',
    '} elseif (Test-Path -LiteralPath $savedPayloadBat) {',
    '  $batPath = $savedPayloadBat',
    '}',
    '$rawBat = [System.IO.File]::ReadAllText($batPath)',
    '$icoPath = Join-Path $appDir "hesba-logo.ico"',
    '$icoB64 = Extract-B64Section $rawBat ("::ICO_B64_" + "START::") ("::ICO_B64_" + "END::")',
    'if ($icoB64) { [System.IO.File]::WriteAllBytes($icoPath, [Convert]::FromBase64String($icoB64)) }',
    '',
    '# Open Interactive Windows Setup Wizard GUI (System.Windows.Forms) to select among 12 Sectors & Screen Role',
    'try {',
    '  Add-Type -AssemblyName System.Windows.Forms',
    '  Add-Type -AssemblyName System.Drawing',
    '  [System.Windows.Forms.Application]::EnableVisualStyles()',
    '  $form = New-Object System.Windows.Forms.Form',
    '  $form.Text = U "' + arWizFormTitle + '"',
    '  $form.Size = New-Object System.Drawing.Size(650, 620)',
    '  $form.StartPosition = "CenterScreen"',
    '  $form.FormBorderStyle = "FixedDialog"',
    '  $form.MaximizeBox = $false',
    '  $form.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes',
    '  $form.RightToLeftLayout = $true',
    '  $form.BackColor = [System.Drawing.Color]::FromArgb(248, 250, 252)',
    '  if (Test-Path -LiteralPath $icoPath) { try { $form.Icon = New-Object System.Drawing.Icon($icoPath) } catch {} }',
    '',
    '  $fBold12 = New-Object System.Drawing.Font("Tahoma", 11, [System.Drawing.FontStyle]::Bold)',
    '  $fBold10 = New-Object System.Drawing.Font("Tahoma", 9.5, [System.Drawing.FontStyle]::Bold)',
    '  $fReg9 = New-Object System.Drawing.Font("Tahoma", 9, [System.Drawing.FontStyle]::Regular)',
    '',
    '  $hdrPanel = New-Object System.Windows.Forms.Panel',
    '  $hdrPanel.Dock = "Top"',
    '  $hdrPanel.Height = 76',
    '  $hdrPanel.BackColor = [System.Drawing.Color]::FromArgb(15, 23, 42)',
    '  $form.Controls.Add($hdrPanel)',
    '',
    '  $lblHdr1 = New-Object System.Windows.Forms.Label',
    '  $lblHdr1.Text = U "' + arWizHeaderTitle + '"',
    '  $lblHdr1.Font = $fBold12',
    '  $lblHdr1.ForeColor = [System.Drawing.Color]::FromArgb(52, 211, 153)',
    '  $lblHdr1.Location = New-Object System.Drawing.Point(18, 12)',
    '  $lblHdr1.Size = New-Object System.Drawing.Size(595, 26)',
    '  $hdrPanel.Controls.Add($lblHdr1)',
    '',
    '  $lblHdr2 = New-Object System.Windows.Forms.Label',
    '  $lblHdr2.Text = U "' + arWizHeaderSub + '"',
    '  $lblHdr2.Font = $fReg9',
    '  $lblHdr2.ForeColor = [System.Drawing.Color]::FromArgb(226, 232, 240)',
    '  $lblHdr2.Location = New-Object System.Drawing.Point(18, 42)',
    '  $lblHdr2.Size = New-Object System.Drawing.Size(595, 24)',
    '  $hdrPanel.Controls.Add($lblHdr2)',
    '',
    '  # Step 1: 12 Sectors Selector',
    '  $lblStep1 = New-Object System.Windows.Forms.Label',
    '  $lblStep1.Text = U "' + arStep1Lbl + '"',
    '  $lblStep1.Font = $fBold10',
    '  $lblStep1.ForeColor = [System.Drawing.Color]::FromArgb(15, 76, 92)',
    '  $lblStep1.Location = New-Object System.Drawing.Point(20, 90)',
    '  $lblStep1.Size = New-Object System.Drawing.Size(590, 22)',
    '  $form.Controls.Add($lblStep1)',
    '',
    '  $cmbSector = New-Object System.Windows.Forms.ComboBox',
    '  $cmbSector.DropDownStyle = [System.Windows.Forms.ComboBoxStyle]::DropDownList',
    '  $cmbSector.Font = $fBold10',
    '  $cmbSector.Location = New-Object System.Drawing.Point(20, 116)',
    '  $cmbSector.Size = New-Object System.Drawing.Size(590, 32)',
    '  $defaultIdx = 0',
    '  for ($i = 0; $i -lt $sectorsList.Count; $i++) {',
    '    $secItem = $sectorsList[$i]',
    '    [void]$cmbSector.Items.Add($secItem.labelAr)',
    '    if ($secItem.id -eq $chosenActId -and $secItem.gender -eq $chosenSalonGender) { $defaultIdx = $i }',
    '  }',
    '  $cmbSector.SelectedIndex = $defaultIdx',
    '  $form.Controls.Add($cmbSector)',
    '',
    '  # Step 2: Station Role Selector (Cashier POS / Owner Admin / Kitchen KDS / All)',
    '  $grpRole = New-Object System.Windows.Forms.GroupBox',
    '  $grpRole.Text = U "' + arStep2Lbl + '"',
    '  $grpRole.Font = $fBold10',
    '  $grpRole.ForeColor = [System.Drawing.Color]::FromArgb(15, 76, 92)',
    '  $grpRole.Location = New-Object System.Drawing.Point(20, 158)',
    '  $grpRole.Size = New-Object System.Drawing.Size(590, 148)',
    '  $form.Controls.Add($grpRole)',
    '',
    '  $rbPos = New-Object System.Windows.Forms.RadioButton',
    '  $rbPos.Text = U "' + arRolePosLbl + '"',
    '  $rbPos.Font = $fBold10',
    '  $rbPos.ForeColor = [System.Drawing.Color]::FromArgb(5, 150, 105)',
    '  $rbPos.Location = New-Object System.Drawing.Point(16, 26)',
    '  $rbPos.Size = New-Object System.Drawing.Size(560, 26)',
    '  $grpRole.Controls.Add($rbPos)',
    '',
    '  $rbAdmin = New-Object System.Windows.Forms.RadioButton',
    '  $rbAdmin.Text = U "' + arRoleAdminLbl + '"',
    '  $rbAdmin.Font = $fBold10',
    '  $rbAdmin.ForeColor = [System.Drawing.Color]::FromArgb(15, 76, 92)',
    '  $rbAdmin.Location = New-Object System.Drawing.Point(16, 56)',
    '  $rbAdmin.Size = New-Object System.Drawing.Size(560, 26)',
    '  $grpRole.Controls.Add($rbAdmin)',
    '',
    '  $rbKds = New-Object System.Windows.Forms.RadioButton',
    '  $rbKds.Text = U "' + arRoleKdsLbl + '"',
    '  $rbKds.Font = $fBold10',
    '  $rbKds.ForeColor = [System.Drawing.Color]::FromArgb(180, 83, 9)',
    '  $rbKds.Location = New-Object System.Drawing.Point(16, 86)',
    '  $rbKds.Size = New-Object System.Drawing.Size(560, 26)',
    '  $grpRole.Controls.Add($rbKds)',
    '',
    '  $rbAll = New-Object System.Windows.Forms.RadioButton',
    '  $rbAll.Text = U "' + arRoleAllLbl + '"',
    '  $rbAll.Font = $fBold10',
    '  $rbAll.ForeColor = [System.Drawing.Color]::FromArgb(15, 23, 42)',
    '  $rbAll.Location = New-Object System.Drawing.Point(16, 114)',
    '  $rbAll.Size = New-Object System.Drawing.Size(560, 26)',
    '  $grpRole.Controls.Add($rbAll)',
    '',
    '  if ($chosenInstallMode -eq "pos_only") { $rbPos.Checked = $true }',
    '  elseif ($chosenInstallMode -eq "admin_only") { $rbAdmin.Checked = $true }',
    '  elseif ($chosenInstallMode -eq "kds_only") { $rbKds.Checked = $true }',
    '  else { $rbAll.Checked = $true }',
    '',
    '  # Step 3: Store Name, Cloud Pairing ID, and Printer IP',
    '  $grpStore = New-Object System.Windows.Forms.GroupBox',
    '  $grpStore.Text = U "' + arStep3Lbl + '"',
    '  $grpStore.Font = $fBold10',
    '  $grpStore.ForeColor = [System.Drawing.Color]::FromArgb(15, 76, 92)',
    '  $grpStore.Location = New-Object System.Drawing.Point(20, 316)',
    '  $grpStore.Size = New-Object System.Drawing.Size(590, 132)',
    '  $form.Controls.Add($grpStore)',
    '',
    '  $lblStore = New-Object System.Windows.Forms.Label',
    '  $lblStore.Text = U "' + arStoreNameLbl + '"',
    '  $lblStore.Font = $fReg9',
    '  $lblStore.ForeColor = [System.Drawing.Color]::Black',
    '  $lblStore.Location = New-Object System.Drawing.Point(16, 28)',
    '  $lblStore.Size = New-Object System.Drawing.Size(180, 24)',
    '  $grpStore.Controls.Add($lblStore)',
    '',
    '  $txtStore = New-Object System.Windows.Forms.TextBox',
    '  $txtStore.Text = $chosenStoreName',
    '  $txtStore.Font = $fBold10',
    '  $txtStore.Location = New-Object System.Drawing.Point(205, 25)',
    '  $txtStore.Size = New-Object System.Drawing.Size(365, 26)',
    '  $grpStore.Controls.Add($txtStore)',
    '',
    '  $lblCloud = New-Object System.Windows.Forms.Label',
    '  $lblCloud.Text = U "' + arCloudCodeLbl + '"',
    '  $lblCloud.Font = $fReg9',
    '  $lblCloud.ForeColor = [System.Drawing.Color]::Black',
    '  $lblCloud.Location = New-Object System.Drawing.Point(16, 62)',
    '  $lblCloud.Size = New-Object System.Drawing.Size(180, 24)',
    '  $grpStore.Controls.Add($lblCloud)',
    '',
    '  $txtCloud = New-Object System.Windows.Forms.TextBox',
    '  $txtCloud.Text = $chosenCloudCode',
    '  $txtCloud.Font = $fBold10',
    '  $txtCloud.Location = New-Object System.Drawing.Point(205, 59)',
    '  $txtCloud.Size = New-Object System.Drawing.Size(175, 26)',
    '  $grpStore.Controls.Add($txtCloud)',
    '',
    '  $lblPrn = New-Object System.Windows.Forms.Label',
    '  $lblPrn.Text = U "' + arPrinterIpLbl + '"',
    '  $lblPrn.Font = $fReg9',
    '  $lblPrn.ForeColor = [System.Drawing.Color]::Black',
    '  $lblPrn.Location = New-Object System.Drawing.Point(16, 96)',
    '  $lblPrn.Size = New-Object System.Drawing.Size(180, 24)',
    '  $grpStore.Controls.Add($lblPrn)',
    '',
    '  $txtPrn = New-Object System.Windows.Forms.TextBox',
    '  $txtPrn.Text = $chosenPrinterIp',
    '  $txtPrn.Font = $fBold10',
    '  $txtPrn.Location = New-Object System.Drawing.Point(205, 93)',
    '  $txtPrn.Size = New-Object System.Drawing.Size(175, 26)',
    '  $grpStore.Controls.Add($txtPrn)',
    '',
    '  # Step 4: Live Cloud Auto-Update Checkbox',
    '  $chkLive = New-Object System.Windows.Forms.CheckBox',
    '  $chkLive.Text = U "' + arLiveUpdateChk + '"',
    '  $chkLive.Font = $fBold10',
    '  $chkLive.ForeColor = [System.Drawing.Color]::FromArgb(5, 150, 105)',
    '  $chkLive.Checked = $true',
    '  $chkLive.Location = New-Object System.Drawing.Point(24, 458)',
    '  $chkLive.Size = New-Object System.Drawing.Size(585, 36)',
    '  $form.Controls.Add($chkLive)',
    '',
    '  $btnOk = New-Object System.Windows.Forms.Button',
    '  $btnOk.Text = U "' + arBtnInstall + '"',
    '  $btnOk.Font = $fBold10',
    '  $btnOk.BackColor = [System.Drawing.Color]::FromArgb(5, 150, 105)',
    '  $btnOk.ForeColor = [System.Drawing.Color]::White',
    '  $btnOk.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat',
    '  $btnOk.Location = New-Object System.Drawing.Point(20, 508)',
    '  $btnOk.Size = New-Object System.Drawing.Size(465, 48)',
    '  $btnOk.DialogResult = [System.Windows.Forms.DialogResult]::OK',
    '  $form.Controls.Add($btnOk)',
    '  $form.AcceptButton = $btnOk',
    '',
    '  $btnCancel = New-Object System.Windows.Forms.Button',
    '  $btnCancel.Text = U "' + arBtnCancel + '"',
    '  $btnCancel.Font = $fBold10',
    '  $btnCancel.BackColor = [System.Drawing.Color]::FromArgb(226, 232, 240)',
    '  $btnCancel.ForeColor = [System.Drawing.Color]::FromArgb(30, 41, 59)',
    '  $btnCancel.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat',
    '  $btnCancel.Location = New-Object System.Drawing.Point(495, 508)',
    '  $btnCancel.Size = New-Object System.Drawing.Size(115, 48)',
    '  $btnCancel.DialogResult = [System.Windows.Forms.DialogResult]::Cancel',
    '  $form.Controls.Add($btnCancel)',
    '  $form.CancelButton = $btnCancel',
    '',
    '  $dlgRes = $form.ShowDialog()',
    '  if ($dlgRes -eq [System.Windows.Forms.DialogResult]::Cancel) {',
    '    Write-Host "  [CANCELLED] Setup Wizard cancelled by user." -ForegroundColor Yellow',
    '    exit 0',
    '  }',
    '  $selIdx = $cmbSector.SelectedIndex',
    '  if ($selIdx -ge 0 -and $selIdx -lt $sectorsList.Count) {',
    '    $selSec = $sectorsList[$selIdx]',
    '    $chosenActId = [string]$selSec.id',
    '    $chosenSalonGender = [string]$selSec.gender',
    '    $chosenCode = [string]$selSec.code',
    '    $chosenLabelAr = [string]$selSec.shortAr',
    '    $hasKds = [bool]$selSec.hasKds',
    '  }',
    '  if ($rbPos.Checked) { $chosenInstallMode = "pos_only" }',
    '  elseif ($rbAdmin.Checked) { $chosenInstallMode = "admin_only" }',
    '  elseif ($rbKds.Checked) { $chosenInstallMode = "kds_only"; $hasKds = $true }',
    '  else { $chosenInstallMode = "all" }',
    '  $chosenStoreName = $txtStore.Text.Trim()',
    '  $chosenCloudCode = if ($txtCloud.Text.Trim()) { $txtCloud.Text.Trim() } else { "STR-84920" }',
    '  $chosenPrinterIp = $txtPrn.Text.Trim()',
    '  $chosenPreferLive = [bool]$chkLive.Checked',
    '} catch {',
    '  $fallbackSec = $sectorsList | Where-Object { $_.id -eq $chosenActId } | Select-Object -First 1',
    '  if (-not $fallbackSec) { $fallbackSec = $sectorsList[0] }',
    '  $chosenCode = [string]$fallbackSec.code',
    '  $chosenLabelAr = [string]$fallbackSec.shortAr',
    '  $hasKds = [bool]$fallbackSec.hasKds',
    '}',
    '',
    'Write-Host ""',
    'Write-Host "  [1/5] Saving sector & role configuration to $appDir..." -ForegroundColor Cyan',
    '$stateFile = Join-Path $appDir "hesba-device-state.json"',
    '$statePayload = @{',
    '  businessActivityMode = $chosenActId',
    '  deviceLockedActivity = $chosenActId',
    '  salonGenderMode = $chosenSalonGender',
    '  dedicatedRole = $chosenInstallMode',
    '  deviceProvisioned = $true',
    '  customStoreName = $chosenStoreName',
    '  storeCloudCode = $chosenCloudCode',
    '  printerIp = $chosenPrinterIp',
    '  preferLiveUpdates = $chosenPreferLive',
    '  royalSystemSetup = (@{ businessType = $chosenActId; salonGenderMode = $chosenSalonGender } | ConvertTo-Json -Compress)',
    '  updatedAt = [int64](([DateTime]::UtcNow - [DateTime]::new(1970, 1, 1)).TotalMilliseconds)',
    '}',
    'if ($seedMeta.deviceSerial) { $statePayload.deviceSerial = $seedMeta.deviceSerial }',
    'if ($seedMeta.licenseRecord) { $statePayload.licenseRecord = $seedMeta.licenseRecord }',
    'try {',
    '  if (Test-Path -LiteralPath $stateFile) {',
    '    $existingObj = ConvertFrom-Json ([System.IO.File]::ReadAllText($stateFile, [System.Text.Encoding]::UTF8))',
    '    if ($existingObj.deviceSerial -and -not $statePayload.deviceSerial) { $statePayload.deviceSerial = $existingObj.deviceSerial }',
    '    if ($existingObj.licenseRecord -and -not $statePayload.licenseRecord) { $statePayload.licenseRecord = $existingObj.licenseRecord }',
    '  }',
    '} catch {}',
    '[System.IO.File]::WriteAllText($stateFile, ($statePayload | ConvertTo-Json -Compress -Depth 6), [System.Text.Encoding]::UTF8)',
    '',
    'Write-Host "  [2/5] Installing & starting Hardware Print Bridge (127.0.0.1:19100)..." -ForegroundColor Cyan',
    '$bridgePath = Join-Path $appDir "Hesba-Print-Bridge.ps1"',
    '$bridgeB64 = Extract-B64Section $rawBat ("::BRIDGE_B64_" + "START::") ("::BRIDGE_B64_" + "END::")',
    'if ($bridgeB64) {',
    '  try { Invoke-RestMethod -Uri "http://127.0.0.1:19100/shutdown" -Method Get -TimeoutSec 1 } catch {}',
    '  Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { $_.Name -match "powershell" -and $_.CommandLine -match "Hesba-Print-Bridge" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }',
    '  Start-Sleep -Milliseconds 250',
    '  [System.IO.File]::WriteAllBytes($bridgePath, [Convert]::FromBase64String($bridgeB64))',
    '  Start-Process powershell.exe -ArgumentList "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$bridgePath`"" -WindowStyle Hidden',
    '}',
    '',
    'Write-Host "  [3/5] Baking chosen sector, cloud code & printer IP into offline HTML bundles..." -ForegroundColor Cyan',
    '$fullHtmlPath = Join-Path $appDir ("Hesba-Full-System-" + $chosenCode + ".html")',
    '$posHtmlPath = Join-Path $appDir ("Hesba-Cashier-POS-" + $chosenCode + ".html")',
    '$adminHtmlPath = Join-Path $appDir ("Hesba-Owner-Admin-" + $chosenCode + ".html")',
    '$kdsHtmlPath = Join-Path $appDir ("Hesba-Kitchen-KDS-" + $chosenCode + ".html")',
    '$fullB64 = Extract-B64Section $rawBat ("::HTML_B64_" + "START::") ("::HTML_B64_" + "END::")',
    '$fullBytes = [Convert]::FromBase64String($fullB64)',
    '$fullHtmlStr = [System.Text.Encoding]::UTF8.GetString($fullBytes)',
    '',
    '$escapedStoreForJs = $chosenStoreName.Replace("\\", "\\\\").Replace(\'"\', "")',
    '$escapedCloudForJs = $chosenCloudCode.Replace("\\", "\\\\").Replace(\'"\', "")',
    '$escapedPrnForJs = $chosenPrinterIp.Replace("\\", "\\\\").Replace(\'"\', "")',
    '$extraInjectJs = \'localStorage.setItem("hisba_salon_gender_mode", "\' + $chosenSalonGender + \'"); localStorage.setItem("hisba_salon_gender_mode_v1", "\' + $chosenSalonGender + \'");\'',
    'if ($escapedCloudForJs) { $extraInjectJs += \' localStorage.setItem("hisba_store_cloud_code_v1", "\' + $escapedCloudForJs + \'");\' }',
    'if ($escapedPrnForJs) { $extraInjectJs += \' localStorage.setItem("hisba_printer_ip", "\' + $escapedPrnForJs + \'"); localStorage.setItem("hisba_printer_mode", "network_ip");\' }',
    'if ($escapedStoreForJs) { $extraInjectJs += \' localStorage.setItem("hisba_custom_store_name_v1", "\' + $escapedStoreForJs + \'"); localStorage.setItem("hisba_custom_store_name_v1_\' + $chosenActId + \'", "\' + $escapedStoreForJs + \'");\' }',
    `$oldBootLine = 'var activeBootAct = "${resolvedActivity}";'`,
    '$newBootLine = \'var activeBootAct = "\' + $chosenActId + \'"; try { localStorage.setItem("hisba_device_locked_activity_v1", "\' + $chosenActId + \'"); localStorage.setItem("hisba_device_provisioned_v1", "1"); \' + $extraInjectJs + \' } catch(_eBake){}\'',
    '$fullHtmlStr = $fullHtmlStr.Replace($oldBootLine, $newBootLine)',
    '[System.IO.File]::WriteAllText($fullHtmlPath, $fullHtmlStr, [System.Text.Encoding]::UTF8)',
    '$posHtmlStr = $fullHtmlStr.Replace(\'window.__HESBA_BOOT_MODE__ = "";\', \'window.__HESBA_BOOT_MODE__ = "pos";\').Replace(\'window.__HESBA_BOOT_ROLE__ = "admin";\', \'window.__HESBA_BOOT_ROLE__ = "cashier";\')',
    '[System.IO.File]::WriteAllText($posHtmlPath, $posHtmlStr, [System.Text.Encoding]::UTF8)',
    '$adminHtmlStr = $fullHtmlStr.Replace(\'window.__HESBA_BOOT_MODE__ = "";\', \'window.__HESBA_BOOT_MODE__ = "admin";\')',
    '[System.IO.File]::WriteAllText($adminHtmlPath, $adminHtmlStr, [System.Text.Encoding]::UTF8)',
    'if ($hasKds) {',
    '  $kdsHtmlStr = $fullHtmlStr.Replace(\'window.__HESBA_BOOT_MODE__ = "";\', \'window.__HESBA_BOOT_MODE__ = "kds";\').Replace(\'window.__HESBA_BOOT_ROLE__ = "admin";\', \'window.__HESBA_BOOT_ROLE__ = "cashier";\')',
    '  [System.IO.File]::WriteAllText($kdsHtmlPath, $kdsHtmlStr, [System.Text.Encoding]::UTF8)',
    '}',
    '$fullUri = ([System.Uri]$fullHtmlPath).AbsoluteUri',
    '$posUri = ([System.Uri]$posHtmlPath).AbsoluteUri',
    '$adminUri = ([System.Uri]$adminHtmlPath).AbsoluteUri',
    '$kdsUri = if ($hasKds) { ([System.Uri]$kdsHtmlPath).AbsoluteUri } else { $posUri }',
    '',
    '$candidates = @(',
    '  "$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe",',
    '  "${env:ProgramFiles(x86)}\\Google\\Chrome\\Application\\chrome.exe",',
    '  "$env:LOCALAPPDATA\\Google\\Chrome\\Application\\chrome.exe",',
    '  "$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe",',
    '  "${env:ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\msedge.exe",',
    '  "$env:LOCALAPPDATA\\Microsoft\\Edge\\Application\\msedge.exe"',
    ')',
    '$browser = $null',
    'foreach ($cand in $candidates) { if ($cand -and (Test-Path -LiteralPath $cand)) { $browser = $cand; break } }',
    'if (-not $browser) {',
    '  foreach ($reg in @("HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe", "HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe", "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\msedge.exe", "HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\msedge.exe")) {',
    '    $p = (Get-ItemProperty -Path $reg -ErrorAction SilentlyContinue)."(default)"',
    '    if ($p -and (Test-Path -LiteralPath $p)) { $browser = $p; break }',
    '  }',
    '}',
    '',
    'Write-Host "  [4/5] Compiling Native Windows .EXE Applications (csc.exe) & Desktop Icons..." -ForegroundColor Cyan',
    '$cscCandidates = @(',
    '  "$env:WINDIR\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe",',
    '  "$env:WINDIR\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe",',
    '  "$env:WINDIR\\Microsoft.NET\\Framework64\\v3.5\\csc.exe",',
    '  "$env:WINDIR\\Microsoft.NET\\Framework\\v3.5\\csc.exe"',
    ')',
    '$cscExe = $null',
    'foreach ($cc in $cscCandidates) { if ($cc -and (Test-Path -LiteralPath $cc)) { $cscExe = $cc; break } }',
    '',
    'function Escape-CsLiteral($val) {',
    '  if (-not $val) { return "" }',
    '  $sb = New-Object System.Text.StringBuilder',
    '  foreach ($ch in $val.ToCharArray()) {',
    '    $code = [int][char]$ch',
    '    if ($ch -eq "\\") { [void]$sb.Append("\\\\") }',
    '    elseif ($ch -eq \'"\') { [void]$sb.Append(\'\\"\') }',
    '    elseif ($code -gt 127) { [void]$sb.AppendFormat("\\u{0:X4}", $code) }',
    '    else { [void]$sb.Append($ch) }',
    '  }',
    '  return $sb.ToString()',
    '}',
    '',
    'function Compile-HesbaNativeExe($exeName, $roleApp, $localHtmlFile) {',
    '  if (-not $cscExe) { return $null }',
    '  try {',
    '    $outExe = Join-Path $appDir $exeName',
    '    $tmpCs = Join-Path $appDir ($exeName + ".cs")',
    '    $csCode = $csTemplateStr',
    '    $csCode = $csCode.Replace("__APP_DIR__", (Escape-CsLiteral $appDir))',
    '    $csCode = $csCode.Replace("__ROLE_APP__", (Escape-CsLiteral $roleApp))',
    '    $csCode = $csCode.Replace("__ACT_ID__", (Escape-CsLiteral $chosenActId))',
    '    $csCode = $csCode.Replace("__SALON_GENDER__", (Escape-CsLiteral $chosenSalonGender))',
    '    $csCode = $csCode.Replace("__CLOUD_CODE__", (Escape-CsLiteral $chosenCloudCode))',
    '    $csCode = $csCode.Replace("__STORE_NAME__", (Escape-CsLiteral $chosenStoreName))',
    '    $csCode = $csCode.Replace("__PRINTER_IP__", (Escape-CsLiteral $chosenPrinterIp))',
    '    $csCode = $csCode.Replace("__LIVE_ORIGIN__", (Escape-CsLiteral $liveOriginUrl))',
    '    $csCode = $csCode.Replace("__PREFER_LIVE__", $(if ($chosenPreferLive) { "true" } else { "false" }))',
    '    $csCode = $csCode.Replace("__LOCAL_HTML_PATH__", (Escape-CsLiteral $localHtmlFile))',
    '    [System.IO.File]::WriteAllText($tmpCs, $csCode, [System.Text.Encoding]::UTF8)',
    '    $iconArg = if (Test-Path -LiteralPath $icoPath) { "/win32icon:`"$icoPath`"" } else { "" }',
    '    $cscArgs = "/nologo /target:winexe /out:`"$outExe`" $iconArg `"$tmpCs`""',
    '    $p = Start-Process -FilePath $cscExe -ArgumentList $cscArgs -NoNewWindow -Wait -PassThru',
    '    Remove-Item -LiteralPath $tmpCs -Force -ErrorAction SilentlyContinue',
    '    if (Test-Path -LiteralPath $outExe) {',
    '      Write-Host "        [EXE READY] Compiled Native Windows Executable: $outExe" -ForegroundColor Green',
    '      return $outExe',
    '    }',
    '  } catch {}',
    '  return $null',
    '}',
    '',
    '# Also compile Hesba-Setup-Wizard.exe so the user can re-open the 12-Sector & Role selector as a pure .EXE anytime!',
    '$wizardExePath = $null',
    'if ($cscExe -and (Test-Path -LiteralPath $savedPayloadBat)) {',
    '  try {',
    '    $wizExeOut = Join-Path $appDir "Hesba-Setup-Wizard.exe"',
    '    $wizCsPath = Join-Path $appDir "HesbaSetupWizardLauncher.cs"',
    '    $escapedBat = Escape-CsLiteral $savedPayloadBat',
    '    $wizCs = @(',
    '      "using System;",',
    '      "using System.Diagnostics;",',
    '      "public class HesbaSetupWizardLauncher {",',
    '      "  [STAThread]",',
    '      "  public static void Main() {",',
    '      "    ProcessStartInfo psi = new ProcessStartInfo(\\"cmd.exe\\", \\"/c \\\\\\"" + "' + '" + $escapedBat + "' + '" + "\\\\\\"\\");",',
    '      "    psi.WindowStyle = ProcessWindowStyle.Hidden;",',
    '      "    Process.Start(psi);",',
    '      "  }",',
    '      "}"',
    '    ) -join "`r`n"',
    '    [System.IO.File]::WriteAllText($wizCsPath, $wizCs, [System.Text.Encoding]::UTF8)',
    '    $iconArg = if (Test-Path -LiteralPath $icoPath) { "/win32icon:`"$icoPath`"" } else { "" }',
    '    Start-Process -FilePath $cscExe -ArgumentList "/nologo /target:winexe /out:`"$wizExeOut`" $iconArg `"$wizCsPath`"" -NoNewWindow -Wait | Out-Null',
    '    Remove-Item -LiteralPath $wizCsPath -Force -ErrorAction SilentlyContinue',
    '    if (Test-Path -LiteralPath $wizExeOut) { $wizardExePath = $wizExeOut }',
    '  } catch {}',
    '}',
    '',
    '$compiledFullExe = Compile-HesbaNativeExe ("Hesba-Full-System-" + $chosenCode + ".exe") "" $fullHtmlPath',
    '$compiledPosExe = Compile-HesbaNativeExe ("Hesba-Cashier-POS-" + $chosenCode + ".exe") "pos" $posHtmlPath',
    '$compiledAdminExe = Compile-HesbaNativeExe ("Hesba-Owner-Admin-" + $chosenCode + ".exe") "admin" $adminHtmlPath',
    '$compiledKdsExe = if ($hasKds) { Compile-HesbaNativeExe ("Hesba-Kitchen-KDS-" + $chosenCode + ".exe") "kds" $kdsHtmlPath } else { $null }',
    '',
    '$ws = New-Object -ComObject WScript.Shell',
    '$desktopDirs = New-Object System.Collections.Generic.List[string]',
    'function Add-SafeDesktopDir($basePath, $childName) {',
    '  try {',
    '    if ([string]::IsNullOrWhiteSpace($basePath)) { return }',
    '    $expanded = [Environment]::ExpandEnvironmentVariables($basePath.Trim().TrimEnd("\\"))',
    '    $cand = if ([string]::IsNullOrWhiteSpace($childName)) { $expanded } else { Join-Path $expanded $childName }',
    '    if (-not [string]::IsNullOrWhiteSpace($cand) -and (Test-Path -LiteralPath $cand)) {',
    '      if (-not $desktopDirs.Contains($cand)) { $desktopDirs.Add($cand) }',
    '    }',
    '  } catch {}',
    '}',
    '$arDeskWord = U "' + arDesktopWord + '"',
    'Add-SafeDesktopDir ([Environment]::GetFolderPath("Desktop")) ""',
    'Add-SafeDesktopDir ($ws.SpecialFolders.Item("Desktop")) ""',
    'try {',
    '  $regShell = (Get-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Shell Folders" -ErrorAction SilentlyContinue).Desktop',
    '  Add-SafeDesktopDir $regShell ""',
    '} catch {}',
    'try {',
    '  $regUserShell = (Get-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders" -ErrorAction SilentlyContinue).Desktop',
    '  Add-SafeDesktopDir $regUserShell ""',
    '} catch {}',
    'Add-SafeDesktopDir $env:USERPROFILE "Desktop"',
    'Add-SafeDesktopDir $env:USERPROFILE $arDeskWord',
    'Add-SafeDesktopDir $env:OneDrive "Desktop"',
    'Add-SafeDesktopDir $env:OneDrive $arDeskWord',
    'Add-SafeDesktopDir $env:OneDriveConsumer "Desktop"',
    'Add-SafeDesktopDir $env:OneDriveConsumer $arDeskWord',
    'Add-SafeDesktopDir $env:OneDriveCommercial "Desktop"',
    'Add-SafeDesktopDir $env:OneDriveCommercial $arDeskWord',
    'if ($env:USERPROFILE -and (Test-Path -LiteralPath $env:USERPROFILE)) {',
    '  Get-ChildItem -LiteralPath $env:USERPROFILE -Directory -Filter "OneDrive*" -ErrorAction SilentlyContinue | ForEach-Object {',
    '    Add-SafeDesktopDir $_.FullName "Desktop"',
    '    Add-SafeDesktopDir $_.FullName $arDeskWord',
    '  }',
    '}',
    'Add-SafeDesktopDir ([Environment]::GetFolderPath("CommonDesktopDirectory")) ""',
    'Add-SafeDesktopDir ($ws.SpecialFolders.Item("AllUsersDesktop")) ""',
    'Add-SafeDesktopDir $env:PUBLIC "Desktop"',
    'Add-SafeDesktopDir $env:HESBA_DIR ""',
    '$prefixAr = U "' + toPsUnicodeEscape('منظومة حِسبة POS - ') + '"',
    '$lblFullAr = U "' + toPsUnicodeEscape('1- حِسبة - النظام الكامل') + '"',
    '$lblPosAr = U "' + toPsUnicodeEscape('2- حِسبة - شاشة الكاشير') + '"',
    '$lblAdminAr = U "' + toPsUnicodeEscape('3- حِسبة - شاشة الإدارة للمالك') + '"',
    '$lblKdsAr = U "' + toPsUnicodeEscape('4- حِسبة - شاشة المطبخ والبار') + '"',
    '$lblWizAr = U "' + toPsUnicodeEscape('0- معالج تغيير القطاع أو الشاشة (Setup Wizard)') + '"',
    '$folderTitleAr = "$prefixAr$chosenLabelAr"',
    '$arFullExe = "$lblFullAr ($chosenLabelAr).exe"',
    '$arPosExe = "$lblPosAr ($chosenLabelAr).exe"',
    '$arAdminExe = "$lblAdminAr ($chosenLabelAr).exe"',
    '$arKdsExe = "$lblKdsAr ($chosenLabelAr).exe"',
    '$arWizExe = "$lblWizAr.exe"',
    '$arFullLnk = "$lblFullAr ($chosenLabelAr).lnk"',
    '$arPosLnk = "$lblPosAr ($chosenLabelAr).lnk"',
    '$arAdminLnk = "$lblAdminAr ($chosenLabelAr).lnk"',
    '$arKdsLnk = "$lblKdsAr ($chosenLabelAr).lnk"',
    '$baseDesktopList = @($desktopDirs.ToArray())',
    '$primarySubFolder = $null',
    'foreach ($d in $baseDesktopList) {',
    '  try {',
    '    $subFolder = Join-Path $d $folderTitleAr',
    '    New-Item -ItemType Directory -Force -Path $subFolder -ErrorAction SilentlyContinue | Out-Null',
    '    if (Test-Path -LiteralPath $subFolder) {',
    '      if (-not $primarySubFolder) { $primarySubFolder = $subFolder }',
    '      if (-not $desktopDirs.Contains($subFolder)) { $desktopDirs.Add($subFolder) }',
    '      if ($wizardExePath -and (Test-Path -LiteralPath $wizardExePath)) {',
    '        try { [System.IO.File]::Copy($wizardExePath, (Join-Path $subFolder $arWizExe), $true) } catch {}',
    '        try { [System.IO.File]::Copy($wizardExePath, (Join-Path $subFolder "Hesba-Setup-Wizard.exe"), $true) } catch {}',
    '      }',
    '      if ($chosenInstallMode -eq "all" -and $compiledFullExe) {',
    '        try { [System.IO.File]::Copy($compiledFullExe, (Join-Path $subFolder $arFullExe), $true) } catch {}',
    '        try { [System.IO.File]::Copy($compiledFullExe, (Join-Path $d $arFullExe), $true) } catch {}',
    '      }',
    '      if (($chosenInstallMode -eq "all" -or $chosenInstallMode -eq "pos_only") -and $compiledPosExe) {',
    '        try { [System.IO.File]::Copy($compiledPosExe, (Join-Path $subFolder $arPosExe), $true) } catch {}',
    '        try { [System.IO.File]::Copy($compiledPosExe, (Join-Path $d $arPosExe), $true) } catch {}',
    '      }',
    '      if (($chosenInstallMode -eq "all" -or $chosenInstallMode -eq "admin_only") -and $compiledAdminExe) {',
    '        try { [System.IO.File]::Copy($compiledAdminExe, (Join-Path $subFolder $arAdminExe), $true) } catch {}',
    '        try { [System.IO.File]::Copy($compiledAdminExe, (Join-Path $d $arAdminExe), $true) } catch {}',
    '      }',
    '      if ($hasKds -and ($chosenInstallMode -eq "all" -or $chosenInstallMode -eq "kds_only") -and $compiledKdsExe) {',
    '        try { [System.IO.File]::Copy($compiledKdsExe, (Join-Path $subFolder $arKdsExe), $true) } catch {}',
    '        try { [System.IO.File]::Copy($compiledKdsExe, (Join-Path $d $arKdsExe), $true) } catch {}',
    '      }',
    '    }',
    '  } catch {}',
    '}',
    'function Create-HesbaShortcut($asciiName, $arabicName, $compiledExe, $targetUri, $fallbackPath) {',
    '  $tmpLnk = Join-Path $appDir $asciiName',
    '  $s = $ws.CreateShortcut($tmpLnk)',
    '  if ($compiledExe -and (Test-Path -LiteralPath $compiledExe)) {',
    '    $s.TargetPath = $compiledExe',
    '  } elseif ($browser) {',
    '    $s.TargetPath = $browser',
    '    $s.Arguments = "--app=`"$targetUri`""',
    '  } else {',
    '    $s.TargetPath = $fallbackPath',
    '  }',
    '  $s.WorkingDirectory = $appDir',
    '  if (Test-Path -LiteralPath $icoPath) { $s.IconLocation = "$icoPath,0" }',
    '  $s.Save()',
    '  if (Test-Path -LiteralPath $tmpLnk) {',
    '    foreach ($dir in $desktopDirs) {',
    '      try {',
    '        $destAr = Join-Path $dir $arabicName',
    '        [System.IO.File]::Copy($tmpLnk, $destAr, $true)',
    '      } catch {}',
    '    }',
    '  }',
    '}',
    'if ($chosenInstallMode -eq "all") {',
    '  Create-HesbaShortcut ("1-Hesba-Full-System-" + $chosenCode + ".lnk") $arFullLnk $compiledFullExe $fullUri $fullHtmlPath',
    '}',
    'if ($chosenInstallMode -eq "all" -or $chosenInstallMode -eq "pos_only") {',
    '  Create-HesbaShortcut ("2-Hesba-Cashier-POS-" + $chosenCode + ".lnk") $arPosLnk $compiledPosExe $posUri $posHtmlPath',
    '}',
    'if ($chosenInstallMode -eq "all" -or $chosenInstallMode -eq "admin_only") {',
    '  Create-HesbaShortcut ("3-Hesba-Owner-Admin-" + $chosenCode + ".lnk") $arAdminLnk $compiledAdminExe $adminUri $adminHtmlPath',
    '}',
    'if ($hasKds -and ($chosenInstallMode -eq "all" -or $chosenInstallMode -eq "kds_only")) {',
    '  Create-HesbaShortcut ("4-Hesba-Kitchen-KDS-" + $chosenCode + ".lnk") $arKdsLnk $compiledKdsExe $kdsUri $kdsHtmlPath',
    '}',
    '$startupDir = [Environment]::GetFolderPath("Startup")',
    'if ($startupDir -and (Test-Path -LiteralPath $startupDir)) {',
    '  $stLnk = Join-Path $appDir "Hesba-Print-Bridge-Startup.lnk"',
    '  $st = $ws.CreateShortcut($stLnk)',
    '  $st.TargetPath = "powershell.exe"',
    '  $st.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$bridgePath`""',
    '  $st.WindowStyle = 7',
    '  if (Test-Path -LiteralPath $icoPath) { $st.IconLocation = "$icoPath,0" }',
    '  $st.Save()',
    '  try { [System.IO.File]::Copy($stLnk, (Join-Path $startupDir "Hesba-Print-Bridge.lnk"), $true) } catch {}',
    '}',
    'try { Start-Process ie4uinit.exe -ArgumentList "-show" -WindowStyle Hidden } catch {}',
    'Write-Host "  [5/5] Launching Hesba .EXE Application & opening Desktop Folder..." -ForegroundColor Green',
    'if ($primarySubFolder -and (Test-Path -LiteralPath $primarySubFolder)) {',
    '  try { Start-Process explorer.exe -ArgumentList "`"$primarySubFolder`"" } catch {}',
    '}',
    '$launchExe = if ($chosenInstallMode -eq "pos_only") { $compiledPosExe } elseif ($chosenInstallMode -eq "admin_only") { $compiledAdminExe } elseif ($chosenInstallMode -eq "kds_only") { $compiledKdsExe } else { $compiledFullExe }',
    'if ($launchExe -and (Test-Path -LiteralPath $launchExe)) {',
    '  Start-Process -FilePath $launchExe',
    '} else {',
    '  $launchUri = if ($chosenInstallMode -eq "pos_only") { $posUri } elseif ($chosenInstallMode -eq "admin_only") { $adminUri } elseif ($chosenInstallMode -eq "kds_only") { $kdsUri } else { $fullUri }',
    '  $launchPath = if ($chosenInstallMode -eq "pos_only") { $posHtmlPath } elseif ($chosenInstallMode -eq "admin_only") { $adminHtmlPath } elseif ($chosenInstallMode -eq "kds_only") { $kdsHtmlPath } else { $fullHtmlPath }',
    '  if ($browser) {',
    '    Start-Process -FilePath $browser -ArgumentList "--app=`"$launchUri`""',
    '  } else {',
    '    Start-Process $launchPath',
    '  }',
    '}',
    '$doneMsgPrefix = U "' + toPsUnicodeEscape('✅ تم تثبيت ملفات الـ .EXE لمنظومة حِسبة وقفل الجهاز على قطاع: ') + '"',
    '$popupTitle = U "' + arPopupTitle + '"',
    'try { $ws.Popup("$doneMsgPrefix ($chosenLabelAr)", 8, $popupTitle, 64) | Out-Null } catch {}',
  ].join('\r\n');

  const psRawBytes = prependUtf8Bom(new TextEncoder().encode(psScript));
  const psSetupB64 = uint8ToB64(psRawBytes);

  const batContent = [
    '@echo off',
    'chcp 65001 >nul',
    'set "HESBA_BAT=%~f0"',
    'set "HESBA_DIR=%~dp0"',
    'title Hesba POS - 12 Sectors Windows EXE Setup Wizard',
    'color 0B',
    'echo =====================================================================',
    `echo   HESBA POS - Windows .EXE Setup Wizard (12 Sectors + Screen Roles)`,
    'echo   Opening Windows Setup Wizard GUI (Sector + Cashier/Admin/KDS)...',
    'echo =====================================================================',
    'powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -Command "$bat = $env:HESBA_BAT; if (-not $bat -or -not (Test-Path -LiteralPath $bat)) { $c = Get-ChildItem -Path $PWD.Path -Filter \'*Setup*.bat\' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1; if (-not $c -and $env:USERPROFILE) { $c = Get-ChildItem -Path (Join-Path $env:USERPROFILE \'Downloads\') -Filter \'*Setup*.bat\' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1 }; if ($c) { $bat = $c.FullName; $env:HESBA_BAT = $bat } }; $raw = [System.IO.File]::ReadAllText($bat); $m1 = \'::SETUP_B64_\' + \'START::\'; $m2 = \'::SETUP_B64_\' + \'END::\'; $i1 = $raw.IndexOf($m1); $i2 = $raw.IndexOf($m2); if ($i1 -ge 0 -and $i2 -gt $i1) { $b64 = $raw.Substring($i1 + $m1.Length, $i2 - $i1 - $m1.Length).Trim(); $scriptText = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b64)); Invoke-Expression $scriptText } else { Write-Host \'ERROR: Could not extract desktop setup payload\' -ForegroundColor Red }"',
    'echo.',
    'echo Hesba POS Windows .EXE Setup completed.',
    'exit /b 0',
    '::SETUP_B64_START::',
    ...chunkBase64(psSetupB64),
    '::SETUP_B64_END::',
    '::ICO_B64_START::',
    ...chunkBase64(HESBA_ICO_BASE64),
    '::ICO_B64_END::',
    '::BRIDGE_B64_START::',
    ...chunkBase64(bridgeB64),
    '::BRIDGE_B64_END::',
    '::HTML_B64_START::',
    ...chunkBase64(fullBase64),
    '::HTML_B64_END::',
    '',
  ].join('\r\n');

  const blob = new Blob([batContent], { type: 'application/x-bat;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = explicitActivity
    ? `Hesba-EXE-Setup-Wizard-${actMeta.code}.bat`
    : 'Hesba-EXE-Setup-Wizard-12-Sectors.bat';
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
 * Dynamically builds and downloads the APK/Offline ZIP package containing
 * `index.html`, `Hesba-Cashier-POS-{ACT}.html`, `Hesba-Full-System-{ACT}.html`,
 * and `Hesba-Owner-Admin-{ACT}.html` pre-locked to the active/licensed activity!
 */
export async function downloadDynamicApkPackageZip(
  explicitActivity?: string
): Promise<void> {
  const [fullBundle, posBundle, adminBundle, kdsBundle] = await Promise.all([
    buildStandaloneBundleHtmlString('full', explicitActivity),
    buildStandaloneBundleHtmlString('pos', explicitActivity),
    buildStandaloneBundleHtmlString('admin', explicitActivity),
    buildStandaloneBundleHtmlString('kds', explicitActivity),
  ]);

  const encoder = new TextEncoder();
  const fullBytes = encoder.encode(fullBundle.rawHtml);
  const posBytes = encoder.encode(posBundle.rawHtml);
  const adminBytes = encoder.encode(adminBundle.rawHtml);
  const kdsBytes = encoder.encode(kdsBundle.rawHtml);

  const hasKds =
    fullBundle.actMeta.code === 'RST' ||
    fullBundle.actMeta.code === 'CAF' ||
    fullBundle.actMeta.code === 'SWT' ||
    fullBundle.actMeta.code === 'MIL';

  const entries: Array<{ name: string; content: Uint8Array }> = [
    { name: 'index.html', content: fullBytes },
    { name: posBundle.fileName, content: posBytes },
    { name: adminBundle.fileName, content: adminBytes },
    { name: fullBundle.fileName, content: fullBytes },
  ];

  if (hasKds) {
    entries.push({ name: kdsBundle.fileName, content: kdsBytes });
  }

  const zipBlob = createStoredZipBlob(entries);

  const url = URL.createObjectURL(zipBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Hesba-POS-APK-Package-${fullBundle.actMeta.code}.zip`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 2000);
}

/**
 * High-Speed 1-Click Windows Desktop Launcher & Shortcut Generator (.bat)
 * Generates an instant, zero-corruption Windows installer that:
 * 1. Automatically finds Google Chrome or Microsoft Edge
 * 2. Creates genuine Desktop Shortcuts with Arabic titles and app mode:
 *    - Cashier POS (كاشير حِسبة)
 *    - Owner Admin (إدارة حِسبة للمالك)
 *    - Kitchen KDS (شاشة المطبخ والبار)
 * 3. Bakes the live URL and sector parameters directly into the shortcuts
 * 4. Zero scrambling, zero encoding glitches, 100% reliable!
 */
export function downloadDirectDesktopLauncher(
  explicitActivity: string = 'restaurant_cafe',
  customStoreName?: string,
  salonGenderMode: 'men_barber' | 'women_salon' = 'men_barber',
  defaultRole: 'pos' | 'admin' | 'kds' | 'all' = 'all'
): void {
  const origin =
    typeof window !== 'undefined' &&
    window.location.origin &&
    window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://ais-dev-fw4jzyyu2vlmtlgfoaofml-229341283976.europe-west3.run.app';

  const matchedSector = ALL_12_SECTORS_CATALOG.find(
    (s) => s.id === explicitActivity || s.code === explicitActivity
  );
  const actCode = matchedSector?.code || 'RST';
  const actNameAr =
    explicitActivity === 'beauty_salon'
      ? salonGenderMode === 'women_salon'
        ? 'كوافير وبيوتي سنتر حريمي'
        : 'صالون حلاقة رجالي'
      : matchedSector?.labelAr || 'مطعم وكافيه';

  const hasKds =
    actCode === 'RST' ||
    actCode === 'CAF' ||
    actCode === 'SWT' ||
    actCode === 'MIL';

  const cleanStoreName = (customStoreName || '').trim();

  // PowerShell script that creates shortcuts safely and cleanly
  const psLines: string[] = [
    '# Hesba Desktop Shortcuts Installer - UTF-8 Safe',
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
    '$OutputEncoding = [System.Text.Encoding]::UTF8',
    'Write-Host "==========================================================" -ForegroundColor Cyan',
    'Write-Host "  HESBA POS - 1-CLICK DESKTOP SHORTCUTS & APP LAUNCHER   " -ForegroundColor Yellow',
    'Write-Host "==========================================================" -ForegroundColor Cyan',
    '',
    `$liveOrigin = "${origin}"`,
    `$actId = "${explicitActivity}"`,
    `$salonGender = "${salonGenderMode}"`,
    `$storeName = "${cleanStoreName}"`,
    `$defaultRole = "${defaultRole}"`,
    '',
    '# Find Chrome or Edge',
    '$candidates = @(',
    '  "$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe",',
    '  "${env:ProgramFiles(x86)}\\Google\\Chrome\\Application\\chrome.exe",',
    '  "$env:LOCALAPPDATA\\Google\\Chrome\\Application\\chrome.exe",',
    '  "$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe",',
    '  "${env:ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\msedge.exe",',
    '  "$env:LOCALAPPDATA\\Microsoft\\Edge\\Application\\msedge.exe"',
    ')',
    '$browser = $null',
    'foreach ($cand in $candidates) {',
    '  if ($cand -and (Test-Path -LiteralPath $cand)) { $browser = $cand; break }',
    '}',
    'if (-not $browser) {',
    '  Write-Host "Defaulting to system web browser..." -ForegroundColor Yellow',
    '} else {',
    '  Write-Host "Found App Browser: $browser" -ForegroundColor Green',
    '}',
    '',
    '$ws = New-Object -ComObject WScript.Shell',
    '$desktopPath = [Environment]::GetFolderPath("Desktop")',
    'if (-not (Test-Path -LiteralPath $desktopPath)) { $desktopPath = $ws.SpecialFolders.Item("Desktop") }',
    '',
    '# Build Target URLs',
    '$posQuery = "?app=pos&activity=" + [Uri]::EscapeDataString($actId) + "&salonGender=" + [Uri]::EscapeDataString($salonGender) + "&lock=1"',
    'if ($storeName) { $posQuery += "&storeName=" + [Uri]::EscapeDataString($storeName) }',
    '$posUrl = $liveOrigin + "/" + $posQuery',
    '',
    '$adminQuery = "?app=admin&activity=" + [Uri]::EscapeDataString($actId) + "&salonGender=" + [Uri]::EscapeDataString($salonGender) + "&lock=1"',
    'if ($storeName) { $adminQuery += "&storeName=" + [Uri]::EscapeDataString($storeName) }',
    '$adminUrl = $liveOrigin + "/" + $adminQuery',
    '',
    '$kdsQuery = "?app=kds&activity=" + [Uri]::EscapeDataString($actId) + "&salonGender=" + [Uri]::EscapeDataString($salonGender) + "&lock=1"',
    'if ($storeName) { $kdsQuery += "&storeName=" + [Uri]::EscapeDataString($storeName) }',
    '$kdsUrl = $liveOrigin + "/" + $kdsQuery',
    '',
    '# Function to create shortcut',
    'function Create-HesbaShortcut($name, $targetUrl) {',
    '  try {',
    '    $lnkPath = Join-Path $desktopPath ($name + ".lnk")',
    '    $sc = $ws.CreateShortcut($lnkPath)',
    '    if ($browser) {',
    '      $sc.TargetPath = $browser',
    '      $sc.Arguments = "--app=`"" + $targetUrl + "`""',
    '      $sc.IconLocation = $browser + ",0"',
    '    } else {',
    '      $sc.TargetPath = $targetUrl',
    '    }',
    '    $sc.Description = "منظومة حِسبة الذكية - " + $name',
    '    $sc.Save()',
    '    Write-Host "  [OK] Created Desktop Shortcut: $name" -ForegroundColor Green',
    '  } catch {',
    '    Write-Host "  [WARN] Failed to create shortcut: $name" -ForegroundColor Yellow',
    '  }',
    '}',
    '',
    `Create-HesbaShortcut "كاشير حِسبة (${actNameAr})" $posUrl`,
    `Create-HesbaShortcut "إدارة حِسبة للمالك (${actNameAr})" $adminUrl`,
    ...(hasKds ? [`Create-HesbaShortcut "شاشة المطبخ KDS (${actNameAr})" $kdsUrl`] : []),
    '',
    '# Launch appropriate screen',
    'Write-Host "Launching selected screen now..." -ForegroundColor Cyan',
    'if ($defaultRole -eq "admin") {',
    '  if ($browser) { Start-Process $browser ("--app=`"" + $adminUrl + "`"") } else { Start-Process $adminUrl }',
    '} elseif ($defaultRole -eq "kds" -and ' + (hasKds ? 'true' : 'false') + ') {',
    '  if ($browser) { Start-Process $browser ("--app=`"" + $kdsUrl + "`"") } else { Start-Process $kdsUrl }',
    '} else {',
    '  if ($browser) { Start-Process $browser ("--app=`"" + $posUrl + "`"") } else { Start-Process $posUrl }',
    '}',
    '',
    'Write-Host "Done! All shortcuts are ready on your Desktop." -ForegroundColor Green',
    'Start-Sleep -Seconds 2',
  ];

  const psScriptEncoded = btoa(unescape(encodeURIComponent(psLines.join('\r\n'))));

  const batContent = [
    '@echo off',
    'chcp 65001 >nul',
    'title تثبيت أيقونات سطح المكتب - منظومة حِسبة',
    'echo.',
    'echo  ======================================================',
    'echo   تثبيت أيقونات سطح المكتب وتشغيل حِسبة في وضع التطبيق',
    'echo  ======================================================',
    'echo.',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "[System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String(\'' +
      psScriptEncoded +
      '\')) | Invoke-Expression"',
    'exit',
  ].join('\r\n');

  // Prepend UTF-8 BOM
  const encoder = new TextEncoder();
  const rawBytes = encoder.encode(batContent);
  const outBytes = new Uint8Array(rawBytes.length + 3);
  outBytes[0] = 0xef;
  outBytes[1] = 0xbb;
  outBytes[2] = 0xbf;
  outBytes.set(rawBytes, 3);

  const blob = new Blob([outBytes], { type: 'application/x-bat;charset=utf-8' });
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = `Hesba-Desktop-Launcher-${actCode}.bat`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
  }, 2000);
}

/**
 * Downloads a complete Developer Master Data & Cryptographic Audit Ledger (JSON)
 * Contains the architect profile, sector capability definitions, and full client licenses ledger.
 */
export function downloadDeveloperMasterDataJson(customLicenses?: any[]): void {
  let licenses = customLicenses;
  if (!licenses) {
    try {
      const stored = localStorage.getItem('hisba_dev_issued_licenses_v1');
      licenses = stored ? JSON.parse(stored) : [];
    } catch {
      licenses = [];
    }
  }

  const masterData = {
    metadata: {
      system: 'منظومة حِسبة لإدارة نقاط البيع والمخازن — HESBA POS',
      version: '2026.4.0-ENTERPRISE',
      leadArchitect: 'المهندس محمد نبيل',
      contactPhone: '01151586158',
      exportDateIso: new Date().toISOString(),
      exportDateAr: new Date().toLocaleDateString('ar-EG', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      architectureType: 'Asymmetric Weighted Node-Locked Cryptographic Licensing',
      securityProfile: 'Ed25519 / HMAC-SHA256 Token Authority',
    },
    liveDeployment: {
      origin: typeof window !== 'undefined' ? window.location.origin : '',
      appUrl: typeof window !== 'undefined' ? window.location.href : '',
    },
    supportedSectors: [
      { code: 'RST', name: 'مطعم ومشويات وتيك أواي', modules: ['Tables', 'KDS', 'BOM_Recipe', 'Delivery'] },
      { code: 'CAF', name: 'كافيه ومحمصة بن وإسبريسو', modules: ['Tables', 'Bar_KDS', 'Roastery_Grams', 'QR_Menu'] },
      { code: 'SWT', name: 'حلواني وباتيسري وتورت', modules: ['Auto_Tare', 'Multi_Price_Box', 'Cake_Reservation', 'Scrap_Upcycling'] },
      { code: 'MIL', name: 'مخبوزات وفرن طازج', modules: ['Baking_Batch', 'Weight_Scales', 'Morning_Evening_Price'] },
      { code: 'MKT', name: 'سوبر ماركت وهايبر وبقالة', modules: ['Barcode_Embedded_Weight', 'Rapid_Checkout', 'Expiry_Tracking'] },
      { code: 'FAS', name: 'ملابس وأحذية وأزياء', modules: ['Color_Size_Matrix', 'Variant_SKU', 'Season_Clearance'] },
      { code: 'GYM', name: 'جيم ونادي صحي واشتراكات', modules: ['Member_Checkin', 'Subscription_Freeze', 'Session_Counter'] },
      { code: 'ELC', name: 'أدوات كهربائية وعدد وأجهزة', modules: ['Serial_Warranty', 'Work_Order', 'Spare_Parts'] },
      { code: 'BKS', name: 'مكتبة وأدوات مكتبية وطباعة', modules: ['Copy_Print_Meter', 'Loose_Units', 'School_List'] },
      { code: 'PRF', name: 'معمل ومحل عطور وتركيبات', modules: ['Oil_Alcohol_Ratio', 'Bottle_Volume', 'Formula_Card'] },
      { code: 'VEG', name: 'خضار وفاكهة وفرز أول', modules: ['Gram_Precision_Scales', 'Daily_Market_Index', 'Cull_Scrap'] },
      { code: 'SAL', name: 'كوافير وصالون تجميل', modules: ['Stylist_Commission', 'Service_Package', 'Appointment_Slots'] },
    ],
    issuedLicensesLedger: licenses,
    licenseAuditStats: {
      totalIssued: licenses?.length || 0,
      activeCount: licenses?.filter((l: any) => !l.expiresAt || new Date(l.expiresAt).getTime() > Date.now()).length || 0,
      expiredCount: licenses?.filter((l: any) => l.expiresAt && new Date(l.expiresAt).getTime() <= Date.now()).length || 0,
    },
  };

  const jsonStr = JSON.stringify(masterData, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = `Hesba-Developer-Master-Data-${new Date().toISOString().slice(0, 10)}.json`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
  }, 2000);
}

/**
 * Downloads the all-in-one Master Developer Toolkit:
 * Triggers clean downloads of the Offline Portable Keygen HTML and the Developer Master JSON data.
 */
export function downloadDeveloperMasterBundle(deviceSerial: string = 'HSB-2026-PRO1', customLicenses?: any[]): void {
  // 1. Download Offline Portable Keygen HTML
  downloadOrShareStandaloneDeveloperApp(deviceSerial);

  // 2. Download Developer Master JSON Ledger
  setTimeout(() => {
    downloadDeveloperMasterDataJson(customLicenses);
  }, 600);

  // 3. Download Official Marketing Website HTML
  setTimeout(() => {
    downloadStandaloneAppBundle('website', 'restaurant_cafe', false);
  }, 1200);
}



