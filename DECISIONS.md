# DECISIONS.md — القرارات المعمارية

> **من يكتب هنا:** القوي (القائد) فقط. لا موديل آخر يضيف أو يعدّل قرارًا.
> **الصيغة:** قرار مرقّم + السياق + البدائل المرفوضة + السبب + الأثر.

---

## D-001 — مكتبة الواجهة: shadcn/ui على Tailwind v4

**التاريخ:** 2026-12-11 · **الحالة:** ⏳ ينتظر مخرجات T1 للتأكيد النهائي

**السياق:** المشروع يستخدم Tailwind v4 بالفعل (CSS-first عبر `@tailwindcss/vite`)، وReact 19، و`lucide-react`، ونظام تصميم M3 كامل داخل `src/index.css`.

**القرار:** اعتماد **shadcn/ui** كطبقة كومبوننتات، بشرط بناء **جسر توكنز** بين M3 ومتغيرات shadcn بدل تكرار نظامين.

**البدائل المرفوضة:**

| البديل | سبب الرفض |
|---|---|
| Material UI (MUI) | يفرض نظامه الخاص. سيتعارض مع 885 سطر M3 موجودة. حجم الحزمة كبير. |
| Chakra UI | نظام tokens منفصل يُكرّر M3. Runtime CSS-in-JS يبطئ على جهاز ضعيف. |
| Ant Design | أسلوب إداري صيني لا يناسب POS عربي. صعب التخصيص لدرجة تكسر الهوية البصرية. |
| Headless UI + يدوي | يوفّر التوكنز لكن يترك ~30 كومبوننت ناقص. كلفة وقت أعلى من مكسب الحجم. |

**السبب:** shadcn ينسخ الكود داخل المشروع (لا runtime dependency)، فيتيح جسر توكنز نظيفًا، ويدعم RTL بشكل أصلي، وحجمه النهائي مع tree-shaking أقل — وهذا مهم لشرط «سريع على جهاز ضعيف».

**الأثر:** المتوسط ينشئ `components.json` ويعيد تسمية/توليد متغيرات shadcn لتقرأ من M3، بدل إنشاء `--background/--foreground` مستقلة.

---

## D-002 — جسر التوكنز: M3 مصدر الحقيقة، shadcn طبقة تسمية

**الحالة:** ⏳ يُطبَّق في T3

**القرار:** متغيرات shadcn (`--background`, `--primary`, `--border`, ...) تُعرَّف **مشيرة إلى** M3:
`--background: var(--md-sys-color-surface);`
**ممنوع** تعريف قيم hex جديدة في طبقة shadcn.

**السبب:** نظامان لونيان متوازيان يسببان انحرافًا بصريًا بين الشاشات القديمة والجديدة، ويضاعف كلفة الوضع الليلي.

**الأثر:** أي شاشة جديدة تظهر بنفس الهوية تلقائيًا. تغيير M3 يغيّر كل شيء.

---

## D-003 — RTL أصلي، لا انعكاس بـ CSS

**القرار:** `dir="rtl"` على الجذر، واستخدام خصائص منطقية (`ms-*`/`me-*`/`ps-*`/`pe-*`/`start-*`/`end-*`)، و`flex-row` مع `rtl:`. **ممنوع** `transform: scaleX(-1)` أو `direction` محلي على كومبوننت.

**السبب:** الانعكاس بـ CSS يكسر النص والأيقونات والأرقام. الخصائص المنطقية تحل المشكلة من الجذر.

---

## D-004 — `src/App.tsx` ملف مقدَّس في هذه المرحلة

**القرار:** لا موديل يعدّل `src/App.tsx` (7,470 سطر) في المراحل T1–T14. أي حاجة مطلوبة منه تُنفَّذ عن طريق wrapper جديد يُستدعى من نقاط ربط يُحددها القائد.

**السبب:** خطر تعارض ودمج عالٍ مع ملف بهذا الحجم، ولا توجد تغطية اختبارات كافية لحمايته.

**الأثر:** الشاشات الجديدة تُبنى كملفات مستقلة، وربطها بـ App يبقى مهمة منفصلة يُقرّرها القائد لاحقًا.

---

## D-005 — خريطة جسر التوكنز الفعلية (تُصحّح D-002)

**التاريخ:** 2026-12-11 · **الحالة:** ✅ نهائي · **يُطبَّق في T3**

**المشكلة المكتشفة:** D-002 كان يقول «كل متغيرات shadcn تشير إلى `var(--md-sys-color-*)`» بصيغة عامة. الفحص الفعلي لـ `src/index.css` أثبت أن **ثلاثة توكنز غير موجودة أصلًا**:

| توكن طلبته D-002 | الحالة الحقيقية | الأثر لو تُرك |
|---|---|---|
| `--md-sys-color-background` | ❌ غير موجود | `--background` يصبح فارغًا → خلفيات شفافة |
| `--md-sys-color-secondary` | ❌ غير موجود (يوجد `secondary-container` فقط) | أزرار ثانوية بلا لون |
| `--md-sys-color-tertiary` | ❌ غير موجود (يوجد `tertiary-container` فقط) | تمييز بلا لون |

**القرار — الخريطة الملزمة (لا اجتهاد فيها):**

```css
@layer base {
  :root {
    --background: var(--md-sys-color-surface);
    --foreground: var(--md-sys-color-on-surface);

    --card: var(--md-sys-color-surface-container-lowest);
    --card-foreground: var(--md-sys-color-on-surface);

    --popover: var(--md-sys-color-surface-container-lowest);
    --popover-foreground: var(--md-sys-color-on-surface);

    --primary: var(--md-sys-color-primary);
    --primary-foreground: var(--md-sys-color-on-primary);

    --secondary: var(--md-sys-color-secondary-container);
    --secondary-foreground: var(--md-sys-color-on-secondary-container);

    --muted: var(--md-sys-color-surface-container);
    --muted-foreground: var(--md-sys-color-on-surface-variant);

    --accent: var(--md-sys-color-tertiary-container);
    --accent-foreground: var(--md-sys-color-on-tertiary-container);

    --destructive: var(--md-sys-color-error);
    --destructive-foreground: var(--md-sys-color-surface-container-lowest);

    --border: var(--md-sys-color-outline-variant);
    --input: var(--md-sys-color-outline-variant);
    --ring: var(--md-sys-color-primary);

    --radius: var(--md-sys-shape-sm);
  }
}
```

**ملاحظات إلزامية:**
- كل قيمة على يمين المعادلة **موجودة فعليًا** في `src/index.css` (تم التحقق سطرًا بسطر).
- لا `hex` جديد، لا `--md-sys-color-background/secondary/tertiary`.
- `--radius` يقرأ من `--md-sys-shape-sm` (10px) الموجود في السطر 62.

**البديل المرفوض:** إنشاء التوكنز الناقصة كقيم hex جديدة — يخلق مصدر حقيقة ثانيًا ويناقض D-002.

**التحقق المطلوب من T3:** بعد التطبيق، افتح أي زر shadcn وتأكد أن خلفيته `#0F6A5E` لا شفافة.

---

## D-006 — alias الـ shadcn: `@/src/...` لا `@/...`

**التاريخ:** 2026-12-11 · **الحالة:** ✅ نهائي · **يُطبَّق في T3**

**المشكلة المكتشفة (بالفحص الفعلي):**

| الحقيقة | القيمة |
|---|---|
| `vite.config.ts` السطر 182 | `alias: { '@': ROOT_DIR }` — أي **جذر المشروع**، لا `src/` |
| `tsconfig.json` السطر 20 | `"@/*": ["./*"]` — نفس المعنى |
| عدد استيرادات `@/` في الكود | **صفر** (`rg -n "from '@/" src public electron scripts` → لا نتائج) |
| عدد الاستيرادات النسبية | 537 |

**الأثر لو تُرك:** إعداد shadcn الافتراضي يستخدم `@/components` و`@/lib/utils`. مع الـ alias الحالي سيبحث في `C:\...\Hesb-pos\components` و`C:\...\Hesb-pos\lib` — **وكلاهما غير موجود**. النتيجة: كل كومبوننت shadcn يفشل في البناء، والمتوسط يقضي ساعات في مطاردة خطأ `Cannot find module '@/lib/utils'`.

**القرار — تعديل `components.json` فقط، لا لمس إعدادات البناء:**

```json
{
  "aliases": {
    "components": "@/src/components",
    "utils": "@/src/lib/utils",
    "ui": "@/src/components/ui",
    "lib": "@/src/lib",
    "hooks": "@/src/hooks"
  }
}
```

**السبب:** `@/src/components` → `ROOT/src/components` ✓ يعمل مع الـ alias الحالي بلا أي تغيير.
هذا يحقق هدف shadcn (استيراد مطلق مقروء) **دون** المساس بـ `vite.config.ts` أو `tsconfig.json` — وهما ملفان حساسان يستهلكان ميزانية مراجعة عالية.

**البدائل المرفوضة:**

| البديل | سبب الرفض |
|---|---|
| تغيير `vite.config.ts`: `'@': path.resolve(ROOT_DIR,'src')` | يمسّ إعدادات البناء الأساسية بلا ضرورة. المخاطرة/المكسب غير مبرر. |
| تغيير `tsconfig.json` `paths` إلى `./src/*` | نفس السبب + احتمال كسر أدوات تعتمد المسار القديم. |
| إبقاء `@/components` والاعتماد على إنشاء مجلد في الجذر | يلوّث جذر المشروع بمجلدات `components/` و`lib/` موازية لـ `src/`. |

**التحقق المطلوب من T3:** بعد التوليد، تأكد أن `import { cn } from '@/src/lib/utils'` يعمل داخل كومبوننت، وأن `src/components/ui/button.tsx` يستورده بهذا الشكل. وممنوع استخدام `@/lib/utils` المجرّدة.

**حدّ إضافي:** ممنوع على المتوسط تعديل `vite.config.ts` أو `tsconfig.json` في T3 أو أي مهمة لاحقة — لو احتاج، يبلّغ القائد.

---

## D-007 — `SaasPrimitives.tsx` ملف محمي (50 معتمدًا)

**التاريخ:** 2026-12-11 · **الحالة:** ✅ نهائي

**الحقيقة المتحقَّقة:** `src/components/ui/SaasPrimitives.tsx` (532 سطر) يُستورد من **50 ملفًا**، منها `src/App.tsx` و`src/components/LoginScreen.tsx` و`src/components/AppTopBar.tsx`.

**الخطر:** T3 ينشئ كومبوننتات shadcn **داخل نفس المجلد** (`src/components/ui/`). أي إعادة تسمية أو "تنظيف" لهذا الملف يكسر 50 ملفًا فورًا، والخطأ سيظهر في `App.tsx` الذي يزن 7,470 سطرًا — أي تشخيص مكلف جدًا.

**القرار:**
1. `SaasPrimitives.tsx` **محمي** في كل مهام T3–T15: لا تعديل، لا إعادة تسمية، لا نقل، لا حذف.
2. T3 ينشئ ملفات **جديدة فقط** بجانبه (تحقق: لا تعارض أسماء — كل الأسماء الـ15 المطلوبة غير موجودة).
3. أي حاجة لتعديله تُطلب من القائد كتابيًا.

**البديل المرفوض:** ترحيل ما في `SaasPrimitives` إلى كومبوننتات shadcn ضمن T3 — تغيير واسع يمسّ 50 ملفًا في مهمة مخصّصة للتأسيس فقط. يُترك لمرحلة لاحقة إن لزم.

---

## D-008 — حزم T3: القائمة الحصرية

**التاريخ:** 2026-12-11 · **الحالة:** ✅ نهائي

**المشكلة المكتشفة:** T3 كان يطلب 15 كومبوننت shadcn لكنه يثبّت **4 حزم فقط**. الفحص أثبت أن:

| الكومبوننت | يحتاج | موجود في قائمة T3 القديمة؟ |
|---|---|---|
| dialog | `@radix-ui/react-dialog` | ❌ |
| dropdown-menu | `@radix-ui/react-dropdown-menu` | ❌ |
| select | `@radix-ui/react-select` | ❌ |
| tabs | `@radix-ui/react-tabs` | ❌ |
| scroll-area | `@radix-ui/react-scroll-area` | ❌ |
| separator | `@radix-ui/react-separator` | ❌ |
| label | `@radix-ui/react-label` | ❌ |
| toast/sonner | `sonner` | ❌ |

**الأثر لو تُرك:** المتوسط يبدأ، يصل لأول كومبوننت dialog، يجد الحزمة ناقصة، فيبدأ يخمّن — وهذا أول خرق لقاعدة «ينفّذ بالحرف».

**القرار — القائمة الحصرية (11 حزمة، لا أكثر ولا أقل):**

```
clsx  tailwind-merge  class-variance-authority  @radix-ui/react-slot
@radix-ui/react-dialog  @radix-ui/react-dropdown-menu  @radix-ui/react-select
@radix-ui/react-tabs  @radix-ui/react-scroll-area  @radix-ui/react-separator
@radix-ui/react-label  sonner
```

**قراران فرعيان:**
1. **`toast` القديم مرفوض** — التعارض بين `toast` و`sonner` في shadcn يسبب ازدواج مسار الإشعارات. `sonner` فقط.
2. **`npm install` لا `npm install -D`** — كلها runtime dependencies، ووضعها في devDependencies يكسر البناء الإنتاجي.

**البديل المرفوض:** ترك المتوسط يثبّت «ما يحتاجه أثناء العمل» — يفتح باب إضافة حزم بلا مراجعة، ويناقض ممنوعات 3.2.

**ملاحظة توفير:** `clsx` و`tailwind-merge` مطلوبتان لدالة `cn()`. بدونهما لن يعمل أي كومبوننت. لا مجال لاختصارهما.

---

## D-009 — «إنشاء مجلد» ≠ «ملف جديد»: خريطة الأسماء المحجوزة

**التاريخ:** 2026-12-11 · **الحالة:** ✅ نهائي · **يسري على T5 وما بعدها**

**العيب المكتشف (بالفحص الفعلي، أخطر عيوب الخطة):**

المهام كانت تقول «أنشئ شاشة في `src/components/pos/`». لكن المجلد **موجود وفيه 15 ملفًا**، وأحدها `ProductGrid.tsx` بحجم **46 كيلوبايت** يستورده `PosView.tsx` (2,739 سطرًا). لو نفّذ المتوسط التعليمات حرفيًا، كان سيكتب ملفًا بنفس الاسم — **يمسح كودًا شغّالًا** جوهره 46KB، وسيظهر الخطأ في `PosView.tsx` لا في الملف الجديد.

**الخريطة المتحقَّق منها:**

| المجلد | الحالة | الملفات المحجوزة (ممنوع لمسها) |
|---|---|---|
| `src/components/pos/` | **موجود — 15 ملفًا** | ProductGrid.tsx (46KB) · Cart.tsx · Payment.tsx · CashierToolsModals.tsx · PartialRefundModal.tsx · DrawerPayoutModal.tsx · QrOrdersInboxModal.tsx · SalonBookingsModal.tsx · SalonCommissionModal.tsx · SectorHubPanel.tsx · VariantPickerModal.tsx · posViewTypes.ts · usePosFinalize.ts · usePosScanWiring.ts · usePosSplitPayment.ts |
| `src/components/inventory/` | موجود — ملف | useInventoryWastage.ts (يستورده InventoryView.tsx) |
| `src/components/reports/` | موجود — 3 ملفات | useReportsDispatch.ts · useReportsEmail.ts · useReportsExport.ts |
| `src/components/products/` | **جديد** | — |
| `src/components/kds/` | **جديد** | — |
| `src/components/settings/` | **جديد** | — |
| `src/components/auth/` | **جديد** | — |

**القرار:**
1. T5 ينشئ في **مجلد فرعي جديد** `src/components/pos/screens/` — لا في `pos/` مباشرة.
2. الاسم `ProductGrid` **محجوز**؛ البديل الإلزامي `ProductTileGrid`.
3. كل مهمة تحمل تحذيرًا صريحًا بأسماء الملفات المحجوزة في مجلدها.
4. تحقق مسبق: لا يوجد تعارض أسماء بين T5b وT7 وT9 والكود الحالي (تم الفحص: `ProductCatalog/ProductFilters/ProductFormDialog/CategoryChips/ProductCard` كلها غير موجودة).

**البديل المرفوض:** إعادة استخدام ملفات موجودة وتعديلها — يخالف D-004 (حماية الملفات الكبيرة) ويجعل كل شاشة تهديدًا لكود شغّال.

**قاعدة عامة ملزمة للفريق كله:** قبل إنشاء أي ملف، شغّل `ls` على المجلد المستهدف. لو الاسم موجود، **غيّر الاسم أو المجلد**، وأبلغ القائد. لا تكتب فوق ملف موجود أبدًا.

---

## D-010 — مدير الحزم: bun حصرياً (لا npm / لا npx)

**التاريخ:** 2026-12-11 · **الحالة:** ✅ نهائي · **يسري على كل المهام**

**العيب المكتشف:** T3 كان يأمر بـ `npm install`، و9 مهام كانت تأمر بـ `npx tsc --noEmit`، وT15 بـ `npm run lint`.

**الحقيقة المتحقَّقة:**

| الحقيقة | القيمة |
|---|---|
| lockfile الموجود | `bun.lock` فقط |
| `package-lock.json` | غير موجود |
| bun | v1.4.5 متاح |
| npm | v11.19.1 متاح (خطر) |

**الأثر لو تُرك:** تشغيل `npm install` في T3 يُنشئ `package-lock.json` — قفلان متعارضان (bun.lock + package-lock.json)، وبناء غير حتمي، واحتمال اختلاف نسخ الحزم بين التشغيلات.

**القرار — الأوامر الملزمة:**

| الغرض | الأمر الصحيح | الممنوع |
|---|---|---|
| إضافة حزمة | `bun add <pkg>` | `npm install` |
| فحص الأنواع | `bun x tsc --noEmit` | `npx tsc` |
| لينت | `bun run lint` | `npm run lint` |

**التحقق المنجز:** `bun x tsc --noEmit` → EXIT=0 فعلياً (لا افتراض).

**قاعدة عامة:** أي أمر يُثبّت أو يشغّل حزمة، يُكتب بـ bun. ممنوع npm/npx في أي مهمة.

---

## D-011 — التنفيذ الآلي للفريق: أوامر alphacode run المُتحقَّق منها

**التاريخ:** 2026-12-11 · **الحالة:** ✅ نهائي · **مُختبَر فعليًا**

**السياق:** كان التوزيع يعتمد على نسخ/لصق يدوي. تبيّن أن `alphacode run` يدعم `--prompt-file` و`--tool-profile`، أي أن كل دور قابل للتنفيذ آليًا.

**الأوامر المُتحقَّق منها (كل واحد نُفِّذ فعليًا ونجح):**

| الدور | الأمر | الاختبار | النتيجة |
|---|---|---|---|
| **الضعيف** | `alphacode run -p openrouter -m "meta/muse-ember-1.1:free" --tool-profile none --quiet --no-update --prompt-file <file>` | رد نصي | ✅ DISPATCH_OK |
| **المتوسط** | `alphacode run -p openai-compatible -m "deepseek/deepseek-v4.1-flash" --tool-profile full --quiet --no-update --prompt-file <file>` | رد + تنفيذ `ls` حقيقي | ✅ MEDIUM_OK + أدوات تعمل |
| **القوي** | `alphacode run -p openai-compatible -m "moonshotai/kimi-k3.1-pro" --quiet --no-update --prompt-file <file>` | رد نصي | ✅ LEAD_OK |

**قيد مكتشف بالاختبار — مرفوض:** `scaledown/toolcall:free` **لا يصلح** للقوي/المتوسط؛ يعيد ردًا فارغًا في المحادثة العادية (متخصص في tool-call فقط). ممنوع استخدامه كدور محادثة.

**قيود تقنية مؤكدة:**
1. `--provider-profile openai-compatible` **يفشل**: لا يوجد `[providers.openai-compatible]` في config.toml. استخدم `-p openai-compatible` بدلًا منه.
2. `--tool-profile none` للضعيف: يمنعه تقنيًا من تعديل أي ملف — أفضل من الاعتماد على التعليمات وحدها.
3. `--tool-profile full` للمتوسط: يمنحه bash/read/write كما يجب.

**الأثر:** التوزيع لا يحتاج تدخلًا يدويًا. القائد يستطيع إرسال كل مهمة بملف برومبت، والتحقق من التسليم بـ git.

---

## D-012 — اعتماد حزمتي الجدول والتشارتات (بموافقة المالك)

**التاريخ:** 2026-12-11 · **الحالة:** ✅ نهائي · **الموافقة:** موافقة المالك الصريحة في المحادثة على إضافة الحزمتين أدناه

**السياق:** تقرير المرحلة الأولى وملحق التصحيح أثبتا من التوثيق الرسمي أن جدول بيانات shadcn الكامل يعتمد على TanStack Table، وتشارتاته على Recharts — وكلاهما خارج قائمة D-008 الحصرية.

**القرار:**
1. اعتماد **`@tanstack/react-table`** كاستثناء موسّع لـ D-008، يُضاف في T6 (المخزون) لجدول فرز/بحث/ترقيم/اختيار صفوف كامل.
2. اعتماد **`recharts`** كاستثناء موسّع لـ D-008، يُضاف في T8 (التقارير) للرسوم البيانية.
3. بقية قائمة D-008 (11 حزمة) تبقى كما هي بلا تغيير.

**السبب:** بلا TanStack يبقى جدول المخزون عرضيًا بلا فرز/بحث حقيقي، وبلا Recharts تبقى شاشة التقارير بلا رسوم. المالك وافق صراحة على الحزمتين بعد الاطلاع على ملحق التصحيح.

**الأثر:** T6 وT8 لهما إذن كتابي بإضافة حزمة واحدة محددة لكل منهما. أي حزمة إضافية أخرى ما زالت ممنوعة بلا إذن جديد. يُطبَّق مع D-001 (shadcn أساسي) وD-005/D-006/D-007/D-010.
