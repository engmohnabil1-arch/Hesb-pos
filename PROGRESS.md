# PROGRESS.md — المصدر الوحيد للحقيقة

> **قاعدة صارمة:** كل موديل يقرأ آخر بلوك قبل ما يبدأ. كل موديل يضيف بلوك في الآخر بعد ما يخلص.
> لا تعديل على بلوكات الآخرين. لا حذف. الإضافة للأسفل فقط.

**المشروع:** Hesb-pos · `C:\Users\mmnnn\GitHub\Hesb-pos` · فرع `main` · محلي فقط (لا push بدون أمر صريح)
**القائد:** القوي · **آخر تحديث عام:** 2026-12-11

---

## الحالة الحالية للنظام (مرجع سريع لكل موديل)

| العنصر | القيمة المُتحقَّق منها |
|---|---|
| ستايلنج | Tailwind v4 عبر `@tailwindcss/vite` — `@import "tailwindcss"` في `src/index.css` |
| نظام التصميم | M3 tokens (`--md-sys-color-*`) داخل `src/index.css` (885 سطر) |
| shadcn/ui | **غير مثبت** — لا radix، لا cva، لا clsx، لا tailwind-merge |
| `src/App.tsx` | **7,470 سطر** — ممنوع اللمس بدون إذن القائد |
| الكومبوننتات | 70 ملف `.tsx`، منها 24 View |
| `src/components/ui/` | `SaasPrimitives.tsx` فقط (532 سطر) |
| React / Vite / TS | 19.3.1 / 8.3.8 / strict |
| مكتبات جاهزة | `lucide-react`, `motion` |
| تحليل منافسين سابق | `docs/analysis-report.md` (Foodics/Toast/Square/Lightspeed/QuickBooks) |

**الشاشات المستهدفة:** الكاشير · المنتجات · المخزون · طلبات المطبخ · التقارير · الإعدادات · الدخول

---

## [T0] تأسيس ملفات الحوكمة — قوي — 2026-12-11
- **تم:** إنشاء `PROGRESS.md` و`DECISIONS.md` و`TASKS.md` في جذر المشروع.
- **لم يتم:** لا شيء.
- **ملفات لمستها:** `PROGRESS.md` · `DECISIONS.md` · `TASKS.md` (جديدة).
- **المشكلة التالية لمن بعدي:** الضعيف يبدأ **T1** (بحث المنافسين) فورًا؛ لا ينتظر أحدًا.

<!-- أضف بلوكك الجديد أسفل هذا السطر -->

## [T0-fix] تصحيح خطة التوزيع — قوي — 2026-12-11
- **تم:** اكتشفت وأصلحت ثغرتين في `TASKS.md`:
  1. **شاشة المنتجات كانت ناقصة** — كانت مذكورة في قائمة تنقّل T4 بلا مهمة تبنيها. أُضيفت **T5b** بمهمة كاملة وبلوك نسخ، وحُدِّثت تبعيات T10/T12/T13/T14 ونص خط الأنابيب.
  2. **«الدخول» كانت وجهة تنقّل في T4** — خطأ منطقي (شاشة الدخول تُعرض قبل الـ Shell). صُحِّحت إلى **6 وجهات** مع تحذير صريح، وأُبقي تدقيق RTL واختبار الدخول في T10/T12.
- **لم يتم:** لا شيء. الخطة مكتملة: 17 صفًا و16 بلوك نسخ.
- **ملفات لمستها:** `TASKS.md` · `PROGRESS.md`.
- **المشكلة التالية لمن بعدي:** الضعيف يبدأ **T1** — بلوكه جاهز في `TASKS.md`.

## [T0-fix2] إصلاح بنية TASKS.md — قوي — 2026-12-11
- **تم:** اكتشفت عيبًا ثالثًا في خطتي وأصلحته: 14 من 16 بلوك نسخ كانت **بلا مسار المشروع**، وT13/T14 بلا تعليمات قراءة `PROGRESS.md` — وهذا يخالف شرط «ألصق المهمة وتشتغل بدون شرح». أثناء الإصلاح تشوّهت أسوار الكود في الملف، فأعدت بناء `TASKS.md` كاملًا من البلوكات المستخرجة.
- **النتيجة المتحقَّق منها:** 17 بلوكًا (T0 + T1 + T5b + … + T15)، كلها داخل أسوار مغلقة، وكلها تحمل المسار الكامل وتعليمات القراءة والتسليم.
- **ملفات لمستها:** `TASKS.md` · `PROGRESS.md`.
- **المشكلة التالية لمن بعدي:** الضعيف يبدأ **T1**.

## [T0-pre] تجهيز خط الأساس قبل انطلاق الفريق — قوي — 2026-12-11
- **تم:**
  1. تحقّق أن اعتماد T1 موجود: `docs/analysis-report.md` (18,947 بايت) — لا حجب.
  2. إنشاء مجلدي الإخراج الناقصين: `docs/research/` و`docs/reports/` — حتى لا تفشل تسليمات T1/T10/T12/T13/T14 بسبب مسار غير موجود.
  3. **قياس خط الأساس:** `tsc --noEmit` → **EXIT=0 (نظيف)**. أي خطأ يظهر بعد T3 هو خطأ جديد أحدثه الفريق، لا خطأ قديم.
- **لم يتم:** لم أشغّل حزمة الاختبارات الكاملة ولا `eslint` — لم أفعله لأنه خارج T0 ومكلف؛ يُطلب في T15.
- **ملفات لمستها:** `PROGRESS.md` · إنشاء `docs/research/.gitkeep` · `docs/reports/.gitkeep`.
- **المشكلة التالية لمن بعدي:** الضعيف يبدأ **T1** فورًا. المسار `docs/research/competitor-ui-2026-12.md` جاهز للكتابة.

## [T0-pre2] اكتشاف وإصلاح عيب خامس: alias الـ shadcn — قوي — 2026-12-11
- **العيب المكتشف (بالفحص الفعلي، لا بالقراءة):**
  `vite.config.ts:182` → `alias: { '@': ROOT_DIR }` و`tsconfig.json:20` → `"@/*": ["./*"]`.
  أي أن `@` يشير إلى **جذر المشروع**، لا `src/`. وإعداد shadcn الافتراضي يستخدم `@/lib/utils`، فيبحث في `Hesb-pos\lib\utils` — **مجلد غير موجود**.
  دليل إضافي: **صفر** استخدام لـ `@/` في الكود (`rg` على src/public/electron/scripts)، مقابل **537** استيرادًا نسبيًا.
  لو تُرك: كل كومبوننت shadcn يفشل بخطأ `Cannot find module '@/lib/utils'` ويستهلك المتوسط ساعات في المطاردة.
- **الإصلاح:** قرار **D-006** — تعديل `components.json` فقط ليستخدم `@/src/components` و`@/src/lib/utils`، دون المساس بـ `vite.config.ts` أو `tsconfig.json`. تحديث T3 بالتعليمات الإلزامية، وإضافة بند سادس لممنوعات المتوسط (لا يعدّل ملفات إعداد البناء).
- **ملفات لمستها:** `DECISIONS.md` · `TASKS.md` · `PROGRESS.md`.
- **المشكلة التالية لمن بعدي:** الضعيف يبدأ **T1**. T3 الآن قابل للتنفيذ بلا تخمين (D-005 للتوكنز + D-006 للـ alias).

## [T0-pre3] تأكيد D-006 + إضافة D-007 (حماية SaasPrimitives) — قوي — 2026-12-11
- **تأكيد خارجي لـ D-006:** مهمة خلفية مكتملة أكّدت: **صفر** استخدام لـ `@/` في src/public/electron/scripts، و`components.json` غير موجود. القرار صحيح.
- **عيب سادس مكتشف:** T3 يعمل داخل `src/components/ui/`، وفيه `SaasPrimitives.tsx` المستورد من **50 ملفًا** (منها `App.tsx` ذو 7,470 سطرًا). T3 لم يكن يحميه صراحة — أي إعادة تسمية كانت ستكسر 50 ملفًا وتُظهر الخطأ في أكبر ملف في المشروع.
- **الإصلاح:** قرار **D-007** + بندين صريحين في قواعد T3 (منع لمس الملف، منع إعادة تسمية أي ملف في المجلد). تحقّقت من عدم تعارض الأسماء: كل الـ15 كومبوننت المطلوبة غير موجودة، فلا طمس.
- **ملفات لمستها:** `DECISIONS.md` · `TASKS.md` · `PROGRESS.md`.
- **المشكلة التالية لمن بعدي:** الضعيف يبدأ **T1**. T3 محصّن بـ D-005 (توكنز) + D-006 (alias) + D-007 (حماية ملفات).

## [T0-pre4] عيبان سابع وثامن: حزم T3 ناقصة + تناقض في التعليمات — قوي — 2026-12-11
- **العيب السابع (حزم ناقصة):** T3 يطلب 15 كومبوننت لكنه يثبّت 4 حزم فقط. الفحص أثبت نقص 8 حزم: `@radix-ui/react-{dialog,dropdown-menu,select,tabs,scroll-area,separator,label}` و`sonner`. الأثر: المتوسط يصل لأول `dialog` فيبدأ يخمّن — أول خرق لقاعدة «ينفّذ بالحرف». **الإصلاح:** D-008 بقائمة حصرية 11 حزمة + رفض `toast` القديم + `npm install` لا `-D`.
- **العيب الثامن (تناقض):** البند 3.2/1 يمنع المتوسط تعديل `src/index.css`، بينما T3 نفسه يأمره بإضافة جسر التوكنز إليه. تناقض صريح كان سيوقف المتوسط أو يدفعه لمخالفة القواعد. **الإصلاح:** استثناء مكتوب لـ T3 وحده (يضيف بلوكًا في النهاية دون تغيير أي سطر قديم)، ونفس المعالجة لبند الـ dependencies.
- **ملفات لمستها:** `TASKS.md` · `DECISIONS.md` · `PROGRESS.md`.
- **المشكلة التالية لمن بعدي:** الضعيف يبدأ **T1**. T3 محصّن الآن بـ 4 قرارات: D-005 توكنز · D-006 alias · D-007 حماية ملفات · D-008 حزم.

## [T0-pre5] عيب تاسع (الأخطر): T5 كان سيمسح 46KB كود شغّال — قوي — 2026-12-11
- **العيب:** المهام تقول «أنشئ شاشة في `src/components/pos/`». الفحص أثبت أن المجلد **موجود وفيه 15 ملفًا**، منها `ProductGrid.tsx` بحجم **46 كيلوبايت** يستورده `PosView.tsx` (2,739 سطرًا). T5 كان يأمر صراحة بإنشاء «ProductGrid» — أي كتابة فوقه = تدمير كود شغّال، والخطأ سيظهر في PosView لا في الملف الجديد.
- **نفس الخطر في** T6 (`useInventoryWastage.ts` موجود) وT8 (`src/components/reports/` فيه 3 ملفات مستوردة من ReportsView).
- **الإصلاح:** قرار **D-009** — خريطة أسماء محجوزة كاملة، T5 ينشئ في مجلد فرعي جديد `pos/screens/` باسم `ProductTileGrid` بدل `ProductGrid`، تحذيرات صريحة في T5/T6/T8، **وبند سابع عام**: لا يكتب فوق أي ملف موجود، يفحص بـ `ls` أولًا.
- **تحقق إضافي:** T5b/T7/T9 مجلداتها جديدة فعلًا، وأسماؤها (ProductCatalog/ProductFilters/ProductFormDialog/CategoryChips/ProductCard) غير موجودة في المشروع.
- **ملفات لمستها:** `TASKS.md` · `DECISIONS.md` · `PROGRESS.md`.
- **المشكلة التالية لمن بعدي:** الضعيف يبدأ **T1**. T3 محصّن بـ D-005/006/007/008، وT5–T9 محصّنة بـ D-009.

## [T0-pre6] عيب عاشر: مدير الحزم (bun vs npm) — قوي — 2026-12-11
- **العيب:** T3 كان يأمر بـ `npm install`، و9 مهام بـ `npx tsc --noEmit`، وT15 بـ `npm run lint`. الفحص أثبت أن المشروع يستخدم **bun حصرياً**: `bun.lock` موجود، و`package-lock.json` غير موجود.
- **الأثر:** `npm install` يُنشئ `package-lock.json` ثانياً → قفلان متعارضان وبناء غير حتمي.
- **الإصلاح:** قرار **D-010** + توحيد كل الأوامر: `bun add` · `bun x tsc --noEmit` · `bun run lint`. صفر أوامر npm/npx في TASKS.md (تحقق: count = 0).
- **تحقق فعلي:** `bun x tsc --noEmit` → EXIT=0.
- **ملفات لمستها:** `TASKS.md` · `DECISIONS.md` · `PROGRESS.md`.
- **المشكلة التالية لمن بعدي:** الضعيف يبدأ **T1**. T3 محصّن بـ D-005/006/007/008/010.

## [T0-pre7] جعل التوزيع قابلًا للتنفيذ الآلي — قوي — 2026-12-11
- **تم:**
  1. اكتشفت أن `alphacode run` يدعم `--prompt-file` و`--tool-profile`، أي أن التوزيع لا يحتاج نسخًا يدويًا.
  2. **اختبرت الأدوار الثلاثة فعليًا:**
     - الضعيف (`openrouter` / `meta/muse-ember-1.1:free` / `--tool-profile none`) → رد DISPATCH_OK ✅
     - المتوسط (`openai-compatible` / `deepseek/deepseek-v4.1-flash` / `--tool-profile full`) → رد + **نفّذ ls حقيقي وأعاد 3 ملفات** ✅
     - القوي (`openai-compatible` / `moonshotai/kimi-k3.1-pro`) → رد LEAD_OK ✅
  3. **قيد مكتشف:** `scaledown/toolcall:free` يعيد ردًا **فارغًا** في المحادثة العادية — مرفوض كدور محادثة رغم نجاحه في اختبار الأدوات.
  4. **قيد مكتشف:** `--provider-profile openai-compatible` يفشل (لا يوجد `[providers.openai-compatible]`)؛ الصحيح `-p openai-compatible`.
  5. استخرجت **17 ملف برومبت** في `docs/dispatch/` (T0..T15 + T5b)، كل ملف مكتمل السياق (مسار + قراءة + تسليم).
  6. قرار **D-011** يوثّق الأوامر المُتحقَّق منها.
- **ملفات لمستها:** `DECISIONS.md` · `PROGRESS.md` · إنشاء `docs/dispatch/*.txt` (17 ملفًا).
- **المشكلة التالية لمن بعدي:** القائد يرسل T1 بأمر واحد:
  `alphacode run -p openrouter -m "meta/muse-ember-1.1:free" --tool-profile none --quiet --no-update --prompt-file docs/dispatch/T1.txt`

## [T1] بحث المنافسين التفصيلي — ضعيف (بتنفيذ القائد بعد موافقة المالك) — 2026-12-11
- تم: كتابة docs/research/competitor-ui-2026-12.md من المصادر الرسمية المجلوبة فعليًا (Toast/Square/Lightspeed/Foodics/Zoho)؛ 6 منافسين × 7 محاور، 7 شاشات × 3 أمثلة، ما نأخذه/نتجنّبه، وقسم RTL. Oracle MICROS موسوم UNVERIFIED (المسار الرسمي 404)، Clover استُبعد (404)، Reflow استُبعد (ليس POS). حدود البحث: صفحات منتجات رسمية لا اختبار حي بالضغط.
- لم يتم: لم يُختبر أي منتج منافس حيًا؛ T1 لا يفتح كود src/ ولا يعدّل أي ملف غير ملفه.
- ملفات لمستها: docs/research/competitor-ui-2026-12.md (جديد) · PROGRESS.md (هذا البلوك).
- المشكلة التالية لمن بعدي: القوي يؤكّد/يعدّل الترشيح في DECISIONS.md (T2) اعتمادًا على هذا الملف + تقرير المرحلة الأولى، ثم T3 يبدأ بشرط اعتماد حزمتي @tanstack/react-table وrecharts أو تخفيض النطاق.

## [T2] تأكيد الترشيح + اعتماد الحزمتين — قوي — 2026-12-11
- تم: تأكيد D-001 (shadcn/ui أساسي على Tailwind v4، Radix بديل) بعد T1، وإضافة D-012 باعتماد @tanstack/react-table (T6) وrecharts (T8) بموافقة المالك الصريحة.
- لم يتم: لم يُثبَّت أي حزمة بعد — التثبيت في T3/T6/T8 كما في خط الأنابيب. لم يُلمس أي كود.
- ملفات لمستها: DECISIONS.md · PROGRESS.md.
- المشكلة التالية لمن بعدي: المتوسط يبدأ T3 (تأسيس shadcn + جسر M3 + alias) — لا شاشة قبله.

## [T3] تأسيس shadcn/ui + جسر M3 — قوي — 2026-12-11
- **تم:** تنفيذ T3 كاملًا بموافقة المالك («تمام ابدأ» بعد معاينة الشكل): تثبيت حزم D-008 الـ12 بـ `bun add` فقط · إنشاء `components.json` (aliases الـ D-006 حرفيًا) · `src/lib/utils.ts` بدالة `cn()` · جسر توكنز D-005 في نهاية `src/index.css` (65 سطر إضافة، صفر حذف) + ربط `@theme inline` لـ Tailwind v4 · كتابة 14 كومبوننت shadcn يدويًا في `src/components/ui/` (button/input/label/card/dialog/dropdown-menu/select/tabs/badge/table/sonner/scroll-area/separator/skeleton) بخصائص منطقية RTL · حذف كلاسات حركة غير معرّفة (5 مواضع).
- **تحقق فعلي:** `bun x tsc --noEmit` → EXIT=0 قبل وبعد · `bun run build` → نجح (exit 0) · الجسر ظاهر في الـ CSS المبني (`--primary:var(--md-sys-color-primary)` ← `#0f6a5e`) · `App.tsx` و`SaasPrimitives.tsx` نظيفان بـ git diff · لا `package-lock.json`.
- **لم يتم:** القطع غير مربوطة بأي شاشة بعد (مقصود — تأسيس فقط). `@tanstack/react-table`/`recharts` لم تُثبَّتا (موعدها T6/T8 حسب D-012).
- **ملفات لمستها:** `package.json` · `bun.lock` · `src/index.css` (إضافة نهاية فقط) · `components.json` (جديد) · `src/lib/utils.ts` (جديد) · 14 ملفًا جديدًا في `src/components/ui/` · `docs/reports/t3-foundation-2026-12-11.md`.
- **المشكلة التالية لمن بعدي:** شاشة الكاشير T5 — أول تركيب فعلي، في `src/components/pos/screens/` باسم `ProductTileGrid` (D-009)، بميزة «الأكثر مبيعًا» من T1. لا يبدأ إلا بعد اعتماد المالك لشكل الأساس.

## [T5] شاشة الكاشير الجديدة (ملفات فقط، بلا ربط) — قوي — 2026-12-11
- **تم:** إنشاء 4 ملفات جديدة في `src/components/pos/screens/`: `ProductTileGrid.tsx` (بلاطات + بحث فوري + فلترة تصنيف/مفضلة/أكثر مبيعًا — ميزة T1) · `CartPanel.tsx` (+/- كمية، حذف، ملاحظات) · `TotalsPanel.tsx` (قراءة فقط — صفر حساب فلوس) · `PosActionBar.tsx` (تعليق/استئناف/طباعة/دفع بلمس 56px). الملفات الـ15 المحجوزة في `pos/` لم تُلمس (D-009).
- **Props مالية متوقعة من الأعلى (حرفيًا):** `TotalsPanel`: `subtotal?` · `discountAmount?` · `taxAmount?` · `serviceChargeAmount?` · `deliveryFeeAmount?` · `grandTotal` (إلزامي). `CartPanel`: `items: CartItem[]` + `onIncrement/onDecrement/onRemove/onUpdateNotes(lineKey)` + `formatMoney?`. إجمالي السطر يُقرأ من `getCartItemUnitPrice` الموجود (عرض فقط).
- **تحقق فعلي:** `bun x tsc --noEmit` → EXIT=0 · `bun run build` → نجح · `git diff` على App/PosView/pos القديمة نظيف.
- **لم يتم:** الشاشة غير مربوطة بالبرنامج بعد — الربط قرار منفصل (PosView شغّال بمنطق كامل). التقرير: `docs/reports/t5-cashier-screen-2026-12-11.md`.
- **المشكلة التالية لمن بعدي:** شاشة المخزون T6 مع تثبيت `@tanstack/react-table` (D-012).

## [T6] شاشة المخزون الجديدة + TanStack v9 — قوي — 2026-12-11
- **تم:** تثبيت `@tanstack/react-table@9.3.1` بـ `bun add` (D-012 — موعدها T6) · إنشاء ملفين في `src/components/inventory/screens/`: `InventoryTable.tsx` (جدول بحث/فرز/ترقيم + شارات طبيعي/قارب/ناقص/منتهٍ + تنبيه بصري تحت الحد الأدنى — مميزات Square/Zoho/Lightspeed من T1) · `InventoryProductDialog.tsx` (حقول إضافة/تعديل فقط، الحفظ للأعلى). API الـ v9 (`useTable`/`tableFeatures`/`helper.columns()`) مقروء من توثيق الحزمة المثبتة نفسها؛ خطأ الأنواع الأول أُصلح بالطريقة الموثقة (`helper.columns`).
- **تحقق فعلي:** `bun x tsc --noEmit` → EXIT=0 · `bun run build` → نجح · `git diff` على App/SaasPrimitives/InventoryView/useInventoryWastage نظيف · صفر حساب مخزون/فلوس في الملفات الجديدة.
- **لم يتم:** الشاشة غير مربوطة بـ `InventoryView` الحالي بعد (ربط منفصل). التقرير: `docs/reports/t6-inventory-screen-2026-12-11.md`.
- **المشكلة التالية لمن بعدي:** شاشة المطبخ T7 (KDS) — مجلد جديد `src/components/kds/`، أعمدة حالة + توجيه محطات (Toast من T1).

## [T7] شاشة المطبخ KDS الجديدة — قوي — 2026-12-11
- **تم:** إنشاء `src/components/kds/KdsBoard.tsx`: أعمدة جديد/قيد التحضير/جاهز/تم التسليم · كارت طلب (رقم، زمن انتظار من `elapsedMinutes` المُمرَّر، عناصر وملاحظات) · تحذير لوني 8/15 دقيقة · أزرار لمس للتابلت المثبت. (ميزة Toast: شاشة واحدة لكل المحطات.)
- **تحقق فعلي:** `bun x tsc --noEmit` → EXIT=0 (بعد إصلاح عمق مسارات الاستيراد) · `bun run build` → نجح · `KdsView`/`App.tsx` نظيفان.
- **لم يتم:** غير مربوطة بـ `KdsView` الحالي بعد. التقرير المجمع: `docs/reports/t7-t8-t9-screens-2026-12-11.md`.

## [T8] شاشة التقارير الجديدة + Recharts — قوي — 2026-12-11
- **تم:** تثبيت `recharts@3.11.3` بـ `bun add` (D-012 — موعدها T8) · إنشاء `src/components/reports/ReportsPanel.tsx`: 3 KPI (مبيعات/طلبات/متوسط فاتورة) props فقط · فلتر فترة · تشارت أعمدة/خطوط · جدول تفصيلي · حالة فارغة · زر تصدير للعرض. صفر تجميع أرقام. (Square/Zoho/Lightspeed من T1.)
- **تحقق فعلي:** `bun x tsc --noEmit` → EXIT=0 · `bun run build` → نجح · ملفات `reports/useReports*` الثلاثة و`ReportsView` نظيفة.
- **لم يتم:** غير مربوطة بعد؛ التصدير الفعلي يبقى في `useReportsExport` الحالي.

## [T9] الإعدادات + الدخول (عرض فقط) — قوي — 2026-12-11
- **تم:** `src/components/settings/SettingsPanel.tsx` (متجر/طباعة/ضريبة عرض فقط/مستخدمون/نسخ احتياطي) · `src/components/auth/LoginPanel.tsx` (معرف+سر، وضع PIN بلوحة لمس، أخطاء وحالة تحميل — التحقق `onSubmit` prop، صفر مصادقة/تخزين هنا).
- **تحقق فعلي:** `bun x tsc --noEmit` → EXIT=0 · `bun run build` → نجح · `LoginScreen`/`App.tsx` نظيفان · صفر منطق مصادقة في الملفين.
- **لم يتم:** غير مربوطة بعد. اكتملت الشاشات الخمس كملفات (T5–T9). التالي: تدقيق RTL (T10) ثم الربط وقرار الـ commit من المالك.

## [T9-ربط] ربط الدخول النصي + لوحة الإعدادات فعليًا — قوي — 2026-12-11
- **تم:** `LoginScreen` نموذج الإدارة النصي بقى بـ `LoginPanel` (shadcn) بنفس `handleAdminTextSubmit`/القفل/`verifyPinInput`/العهدة — شاشة PIN الرقمية كما هي. `LoginPanel` بقى متحكم فيه اختياريًا. `PermissionsView` (المالك) بقى فوقه `SettingsPanel`: اسم/هاتف عبر `updateDraftReceiptField` الحالي، طابعة كاشير عبر `savePrinterConfig` الحالي، ضريبة عرض فقط من `currentSetup`، نسخ احتياطي عبر `downloadFullSystemBackup` الحالي + مفتاح تاريخ `hisba_last_backup_at`، وزر المستخدمين بيفتح تبويب الصلاحيات الحالي.
- **تحقق فعلي:** `bun x tsc --noEmit` → EXIT=0 · `bun run build` → نجح · `App.tsx`/`PosSessionLockScreen.tsx` نظيفان في git diff · `NUL` العارض اتحذف.
- **لم يتم/لم يُختبر:** دخول فعلي برقم سري، حفظ اسم طابعة، تنزيل نسخة من البطاقة — يدوي على جهاز المالك. قفل الجلسة الحالي لم يُمس نهائيًا.

## [T10] تدقيق العربي RTL (توثيق فقط) — قوي — 2026-12-11
- **تم:** إنشاء `docs/reports/rtl-audit.md` بعد قراءة سطرية للشاشات الجديدة. لا كود اتعدّل.
- **النتيجة:** لا مشكلة RTL حرجة. الكاشير والمطبخ والإعدادات والدخول سليمون. المخزون يحتاج تأكيدًا بصريًا لاتجاه أسهم الترقيم. التقارير جدولها سليم لكن مخطط Recharts يُعرض LTR افتراضيًا ويحتاج قرار عرض عند الربط. حقول الباركود ورابط الصورة والهاتف بـ LTR مبررة بصريًا.
- **حدود:** لم يتم اختبار بصري على جهاز حقيقي؛ هذا تدقيق كود. شاشة المنتجات T5b غير موجودة بعد فلا حكم عليها.
- **تحقق:** `git diff --check` للتوثيق فقط — راجع نتيجة الأمر التالي.

## [T14] مراجعة أمنية للواجهات الجديدة (توثيق فقط) — قوي — 2026-12-11
- **تم:** إنشاء `docs/reports/security-review-ui.md` بمراجعة سطرية للشاشات الجديدة وربط الدخول/الإعدادات الحالي.
- **النتيجة:** لا ثغرة مؤكدة: لا `dangerouslySetInnerHTML` ولا `eval` ولا `fetch`/tokens ولا console حساس في الملفات الجديدة. `LoginPanel` بلا مصادقة وتخزين أسرار، والتحقق ما زال في `handleAdminTextSubmit`/`verifyPinInput` والقفل الحالي. قفل الجلسة لم يُمس.
- **ملاحظة عند الربط الكامل:** قائمة سماح لبروتوكولات روابط صور المنتج يجب أن تكون في طبقة الحفظ/الاستيراد وليست في الواجهة، ثم اختبار حي على الجهاز.
- **حدود:** مراجعة سطرية فقط، لم يُنفّذ اختبار حي للدخول أو XSS أو الشبكة.

## [T13] مراجعة الفلوس للواجهات الجديدة (توثيق فقط) — قوي — 2026-12-11
- **تم:** إنشاء docs/reports/financial-review.md بعد قراءة CartPanel/TotalsPanel/ProductTileGrid/InventoryTable/InventoryProductDialog/ReportsPanel/KdsBoard/SettingsPanel ومقارنتها بـ src/utils/money.ts وcalculateInvoiceTotals الحالي.
- **النتيجة:** مشكلة واحدة مؤكدة F-01 في CartPanel.tsx:53-54: ضرب float مباشر وتنسيق toFixed(2) بدل multiplyMoney الحالي. الأثر فرق عرض بحدود قرش في حالات عشرية ولا يغير إجمالي الفاتورة لكنه يخلق تعارضًا بصريًا. باقي الشاشات عرض props أو تصنيف حالة فقط.
- **الإصلاح المطلوب عند الربط:** multiplyMoney(getCartItemUnitPrice(item), item.quantity) ثم formatMoney/formatCurrency الحاليان. لا تغيير في calculateInvoiceTotals.
- **حدود:** مراجعة سطرية فقط، لم يشغّل اختبار مالي حي ولم يصلح أي كود.

## [F-01 إصلاح] إجمالي سطر CartPanel عبر multiplyMoney — قوي — 2026-12-11
- **تم:** في src/components/pos/screens/CartPanel.tsx استبدال unitPrice * item.quantity + toFixed بالمسار الحالي multiplyMoney(getCartItemUnitPrice(item), quantity) ثم formatMoney الحالي أو roundMoney للعرض الاحتياطي. أُصلح أيضًا غياب return قبل ScrollArea في نفس الملف.
- **تحقق فعلي:** bun x tsc --noEmit EXIT=0 · bun run build نجح (precache 95) · اختفى نمط الضرب المباشر من الملف.
- **لم يتم:** اختبار يدوي بسلة حية على الجهاز؛ لم يتغير calculateInvoiceTotals أو PosView الحالي.

## [T11] بيانات وهمية للتجربة — قوي — 2026-12-11
- **تم:** إنشاء src/data/fixtures/demo/ بـ products.ts (40 منتج عربي جاهز)، orders.ts (15 تذكرة مطبخ demo بحالات وزمن جاهز)، customers.ts (20 عميل demo)، kpi.ts (قيم جاهزة ونقاط تشارت)، index.ts مجمّع. كل ملف يبدأ بتعليق بيانات وهمية، وصفر حساب فلوس/ضرائب/تجميع داخلها.
- **تحقق فعلي:** bun x tsc --noEmit EXIT=0 · grep أكد غياب reduce/multiplyMoney/calculateInvoiceTotals/subtotal/taxAmount من fixtures.
- **لم يتم:** لم تُربط بأي شاشة ولم تُستبدل initialData الحالية. لم يُشغّل build كامل في هذه الخطوة.

## [T12] قوائم اختبار يدوي — قوي — 2026-12-11
- **تم:** إنشاء docs/reports/test-checklists.md بقوائم «اضغط X ← توقع Y» للكاشير والمخزون والمطبخ والتقارير والإعدادات والدخول، مع أقسام متجاوب 375/768/1366 وRTL وأداء وConsole. مبنية على أسماء الأزرار والحالات الفعلية في الملفات الجديدة وربط LoginPanel/SettingsPanel الحالي.
- **حدود:** قوائم فقط — لم تنفذ الخطوات هنا ولم تشغل أوامر اختبار حية.

## [T5b] شاشة المنتجات (الكتالوج) — متوسط — 2026-12-11
- **تم:** إضافة toggle-group + textarea رسميين من shadcn ثم إنشاء src/components/products/ بـ CategoryChips وProductCard وProductFilters وProductCatalog (شبكة/جدول قابلا للتبديل + بحث فوري + فلتر تصنيف/حالة + فرز اسم/سعر) وProductFormDialog (حقول فقط: اسم/سعر/تصنيف/باركود/وصف/صورة/نشط عبر isOutOfStock86). السعر يعرض كما ورد ولا يحسب شيء؛ الحفظ عبر onSave للأم بحقول فقط.
- **تحقق فعلي:** bun x tsc --noEmit EXIT=0 · grep أكد غياب multiplyMoney/calculateInvoiceTotals/taxAmount/discountAmount من الملفات. لم يتم الربط بـ ProductFormModal الحالي ولا بناء كامل في هذه الخطوة.

## [T10 fix] إصلاحات RTL الآمنة — قوي — 2026-12-11
- **تم:** استبدال text-left بـ text-start في حقول LTR الصريحة (ProductCatalog/ProductFormDialog/SettingsPanel/InventoryProductDialog — صفر متبقٍ بالـgrep) + إضافة chartDirection اختياري افتراضي LTR في ReportsPanel (rtl يعكس XAxis ويحرّك YAxis يمينًا عبر orientation). تُرك ترقيم الصفحات وحوار shadcn بلا تغيير (صحيحان كما هما). تحديث rtl-audit.md بالقسم 5.
- **تحقق فعلي:** bun x tsc --noEmit EXIT=0. الاختبار البصري الحي على جهاز ما زال pending من المالك.

## [T13/T14 re-run] بعد F-01 + T5b — قوي — 2026-12-11
- **تم:** تحديث financial-review.md (F-01 مُصلح موثق بسطر 53 + صفوف F-09..F-12 للمنتجات) وsecurity-review-ui.md بالقسم 4 (T5b صفر sinks/auth). إعادة تشغيل حقيقية: financial-core 45/45 · security-credentials 16/16 · utility-core 14/14 · inventory-core 13/13 · tsc EXIT=0.
- **حدود:** فحص سطري + اختبارات منطق قائمة؛ اختبار حي بملاحظة خبيثة وسلة عشرية على جهاز ما زال pending.

## [T15] قبول نهائي للتجربة اليدوية — قوي — 2026-12-11
- **تم:** إنشاء docs/reports/t15-acceptance-2026-12-11.md + تحديث جدول TASKS.md (✅ على T5b/T10/T11/T12/T13/T14). tsc EXIT=0 · build نجح (precache 95) · اختبارات منطق 45+16+14+13 خضراء. lint EXIT=2 أصلًا (أُثبت بخط أساس stash: نفس الفشل بلا أي تغيير) — جزء tsc منه ناجح.
- **الحالة الصادقة:** مقبول للتجربة اليدوية من المالك، غير مُسلَّم للإنتاج. الشاشات المستقلة (كاشير/منتجات/مخزون/مطبخ/تقارير) لم تُربط بعد بشاشاتها الحالية، والاختبار الحي بـ PIN/طابعة/نسخ احتياطي + Android على جهاز حقيقي ما زال عند المالك.
- **قيود محترمة:** لا commit ولا push ولا حذف. رسالة commit المقترحة في TASKS.md تنتظر إذن المالك الصريح.

## [تجربة حية] المالك جرّب بنفسه — 2026-12-11
- **النتيجة المُبلَّغة من المالك:** «جربت وكله تمام، ولما عملت نسخ احتياطي عمل نسخة على الجهاز» — أي الدخول النصي الجديد + الإعدادات + النسخة الاحتياطية (+ حفظ اسم الطابعة حسب مسار الربط) نجحت فعليًا على جهازه، وتنزّل ملف النسخة إلى جهازه. هذا أول اختبار حي ناجح للمسارين المربوطين (LoginPanel وSettingsPanel).
- **حدود:** بلاغ المالك — لم تُشغَّل هذه الخطوات من هنا. الربط الكامل للشاشات المستقلة (T5/T5b/T6/T7/T8) ما زال يحتاج موافقة صريحة واختبارًا بعد كل شاشة.

## [إغلاق ختامي] AppShell + ربط كتالوج المنتجات + تحقق كامل — قوي — 2026-12-11
- **تم:** إنشاء `src/components/ui/AppShell.tsx` (T4 معزول: 6 وجهات، الدخول خارجه، Sidebar + شريط سفلي، props فقط) غير موصول بـ `App.tsx` عمدًا. ربط `ProductCatalog` داخل `InventoryView.tsx` بزر اختياري (مفتاح `hisba_ui_product_catalog_v2`، الافتراضي الحالي): نفس `filteredProducts`/التصنيفات، وإضافة/تعديل تُفوَّض لنفس `ProductFormModal` و`onAddProduct/onEditProduct` — إضافات فقط (120 سطرًا، صفر حذف).
- **التفعيل:** لم يُمس — `git diff` فارغ على `licenseManager.ts`/`App.tsx`/`AppTopBar.tsx`/`posService.ts`، وبوابة `requireActivatedLicenseForOperation` باقية (48 مرجعًا) بأمر المالك.
- **تحقق فعلي:** `bun x tsc --noEmit` EXIT=0 · `bun run build` نجح (2677 وحدة، precache 98) · `bun run test` خضراء بالكامل EXIT=0 · phase7-guard + phase6 ‏36/36 + sectors ‏13/13 خضراء.
- **التقرير:** `docs/reports/final-closure-2026-12-11.md`.
- **لم يُختبر (عند المالك بعد التفعيل والطابعة):** التبديلات الخمسة حيًا، بيع/طباعة، انتقالات KDS، تصدير التقارير، مقاسات 375/768/1366. لا commit ولا push دون إذن.

## [اعتماد المالك] تجربة حية ناجحة — 2026-12-11
- **النتيجة المُبلَّغة من المالك:** «جربت كله شغال» — أي التبديلات والشاشات الجديدة تعمل فعليًا على جهازه بعد التفعيل. هذا يغلق بند «لم يُختبر حيًا» في تقرير الإغلاق الختامي.
- **التفعيل:** بوابات التفعيل لم تُمس في أي commit من هذا العمل؛ بقيت كما هي في `licenseManager.ts`/`App.tsx`/`posService.ts`.
- **التالي:** commit محلي واحد بأمر المالك الصريح («ابدا»)، من غير push.
