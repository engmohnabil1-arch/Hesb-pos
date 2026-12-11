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
