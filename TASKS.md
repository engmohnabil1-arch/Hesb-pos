# TASKS.md — خطة توزيع العمل على فريق الـ 3 موديلات

> **آخر تحديث:** 2026-12-11 · **القائد:** القوي (Lead) · **المالك جرّب حيًا: «جربت كله شغال»** · commit محلي `6b87109` (لا push) · **الواجهات الجديدة افتراضية الآن**
> **قاعدة الكوتة:** أي مهمة يقدر يعملها موديل أضعف → تُعطى للأضعف. القوي للقرار والمراجعة فقط.
> **قاعدة البدء:** كل موديل يقرأ `PROGRESS.md` (آخر تحديث) ثم يبدأ. لا أحد يبدأ من الصفر.

---

## الأسماء المختصرة في هذا الملف

| الرمز | الموديل | الدور |
|---|---|---|
| **قوي** | Lead (القوي) | قرارات معمارية + مراجعة فلوس/أمان. لا كود روتيني. |
| **متوسط** | Builder (البنّاء) | يبني الشاشات بـ shadcn/ui. ينفّذ بالحرف. |
| **ضعيف** | Scout (الكشاف) | بحث، توثيق، بيانات وهمية، RTL، قوائم اختبار. ممنوع يلمس الفلوس أو المكتبة. |

---

## 1) جدول المهام الكامل

| # | المهمة | المسؤول | يعتمد على | الملف المُسلَّم |
|---|---|---|---|---|
| **T0** | تأسيس ملفات الحوكمة | قوي | — | `PROGRESS.md` · `DECISIONS.md` · `TASKS.md` |
| **T1** | بحث المنافسين + أمثلة تصميم | ضعيف | T0 | `docs/research/competitor-ui-2026-12.md` |
| **T2** | قرار مكتبة الواجهة + جسر التوكنز | قوي | T1 | `DECISIONS.md` (D-001, D-002) |
| **T3** | تأسيس shadcn/ui + جسر M3 + RTL | متوسط | T2 | `src/components/ui/*` · `components.json` · patch في `src/index.css` |
| **T4** | القشرة العامة (Shell) + تنقل متجاوب | متوسط | T3 | `src/components/ui/AppShell.tsx` |
| **T5** | شاشة الكاشير (POS) | متوسط | T3, T4 | `src/components/pos/*` |
| **T5b** | شاشة المنتجات (كتالوج/تعديل بيانات) | متوسط | T3, T4 | `src/components/products/*` | ✅
| **T6** | شاشة المخزون | متوسط | T3, T4 | `src/components/inventory/*` |
| **T7** | شاشة طلبات المطبخ (KDS) | متوسط | T3, T4 | `src/components/kds/*` |
| **T8** | شاشة التقارير | متوسط | T3, T4 | `src/components/reports/*` |
| **T9** | شاشة الإعدادات + الدخول | متوسط | T3, T4 | `src/components/settings/*` · `src/components/auth/*` |
| **T10** | تدقيق العربي RTL | ضعيف | T5, T5b, T6–T9 | `docs/reports/rtl-audit.md` | ✅
| **T11** | بيانات وهمية للتجربة | ضعيف | T3 | `src/data/fixtures/demo/*.ts` | ✅
| **T12** | قوائم اختبار يدوي | ضعيف | T5, T5b, T6–T9 | `docs/reports/test-checklists.md` | ✅
| **T13** | مراجعة الفلوس/الخصم/الضريبة/المخزون | قوي | T5, T5b, T6 | `docs/reports/financial-review.md` | ✅
| **T14** | مراجعة أمنية للواجهات الجديدة | قوي | T3, T4, T5, T5b, T6–T9 | `docs/reports/security-review-ui.md` | ✅
| **T15** | قبول نهائي + دمج | قوي | T10–T14 | تحديث `PROGRESS.md` + commit | ✅ commit `6b87109` محلي (63 ملفًا) بلا push · تجربة حية مُبلَّغة «جربت كله شغال» |

---

## 1.1) حالة الإغلاق بعد تجربة المالك (2026-12-11)
- `[x]` تجربة حية مُبلَّغة من المالك: «جربت كله شغال» (التبديلات والشاشات الجديدة تعمل على جهازه بعد التفعيل).
- `[x]` commit محلي `6b87109` على `main` (63 ملفًا) — **لا push** دون إذن صريح جديد.
- `[x]` استكمال التقارير الجديدة: مخطط/جدول القنوات (صالة/استلام/توصيل) + بداية/نهاية الفترة من نفس `dineInRevenue/takeawayRevenue/deliveryRevenue` و`periodFilter` الحالية، `chartDirection="rtl"` — بلا أي حساب جديد.
- `[x]` الأكثر مبيعًا في كاشير المنتجات الجديد: `bestSellerIds` من الطلبات المكتملة الحالية (كميات فقط، أعلى 10) — **المفضلة بلا مصدر بيانات فعلي فلم تُخترع**.
- `[x]` `AppShell` و`src/data/fixtures/demo/*`: **صفر مواقع استيراد** (مؤكد بالبحث) — باقيان معزولين عمدًا، لا يُوصَلان بالتشغيل.
- `[ ]` ESLint على TSX: **محظور تقنيًا** — `@typescript-eslint/parser@8.74.0` يعلن `typescript >=4.8.4 <6.1.0` والمشروع على TS `7.0.2` (upstream #10940). `tsc --noEmit` هو الفحص الفعلي الجاري. لا downgrade ولا fake-pass.
- `[ ]` الطابعة: لم تُختبر (لا طابعة عند المالك الآن) — مؤجل بقراره.
- `[x]` الواجهات الجديدة **افتراضية الآن** (مفاتيح `hisba_ui_*_v2` صارت opt-out: `!== '0'`) مع بقاء زر الرجوع للقديم في كل شاشة — بأمر المالك «نفّذ الواجهات الجديدة وتعديلاتك كلها» + «كمل النواقص مرة واحدة».
## 2) ترتيب التنفيذ (خط الأنابيب)

```
المرحلة أ — التأسيس
  T0 (قوي)
   ├─→ T1 (ضعيف)
   └─→ T2 (قوي) ← يقرأ T1
        └─→ T3 (متوسط)  ← نقطة الحظر: لا شاشة قبل T3

المرحلة ب — الشاشات (تنفيذ متوازٍ، 3 مسارات)
  T3 ─→ T4 (متوسط)
         ├── مسار 1: T5 (كاشير) ─→ T5b (منتجات) ─┐
         ├── مسار 2: T6 (مخزون)  ─────────────────┤
         ├── مسار 3: T7 (مطبخ)   ─────────────────┼─→ T10 (ضعيف) ──┐
         │   ثم T8 (تقارير)      ─┤                 │
         │   ثم T9 (إعدادات)     ─┘                 │
         └── T11 (ضعيف، متوازٍ مع T5–T9) ───────────┤
                                                     │
المرحلة ج — المراجعة                                 │
  T12 (ضعيف، بعد T5, T5b, T6–T9) ───────────────────┤
  T13 (قوي، بعد T5+T5b+T6) ─────────────────────────┤
  T14 (قوي، بعد T3, T4, T5, T5b, T6–T9) ────────────┤
                                                     ▼
المرحلة د — الإغلاق                              T15 (قوي)
```

**قواعد الحظر:**
- ❌ لا شاشة قبل `T3` مُسلَّمة ومُراجَعة.
- ❌ لا `T15` قبل نجاح `T10` + `T13` + `T14`.
- ✅ `T11` و`T12` ممكن يتوازوا مع الشاشات (مش حاجزين).

---

## 3) الممنوعات

### 3.1 الخمسة الممنوعة على **الضعيف** (Scout) — ممنوع تمامًا

1. **لا يلمس أي حساب فلوس** — خصم، ضريبة، إجمالي، رداد، مخزون. ولا يفتح للكتابة: `src/utils/` · `src/services/` · `src/shared/` · أي ملف فيه `total|price|tax|discount|stock`.
2. **لا يغيّر المكتبة المختارة** ولا يضيف أي dependency في `package.json`.
3. **لا يغيّر بنية المشروع** — لا ينقل/يعيد تسمية ملفات، ولا يلمس `src/App.tsx` · `vite.config.ts` · `server.ts`.
4. **لا يكتب في Git** — لا commit، لا branch، لا push، لا حذف ملفات.
5. **لا يشغّل أي أمر يعدّل الحالة** (build / install / migration / dev server). القراءة والكتابة في ملفاته المُسلَّمة فقط.

### 3.2 السبعة الممنوعة على **المتوسط** (Builder) بدون إذن كتابي من القوي

1. **لا يعدّل متغيرات التصميم الموجودة** في `src/index.css` (`--md-sys-color-*`, `--md-sys-shape-*`) — **استثناء T3 وحده**: يضيف بلوك `--background`/`--primary`/... في نهايته دون تغيير أي سطر قديم.
2. **لا يضيف dependency** ولا يرقّي إصدار أي حزمة موجودة — **استثناء T3 وحده**: القائمة المحددة في بند 2 من T3 حصرًا. أي حزمة خارجها = رفض.
3. **لا يلمس `src/App.tsx`** ولا منطق الـ routing/الـ tab switching.
4. **لا يعدّل منطق الفلوس** (ضريبة/خصم/إجمالي/مخزون) — **قراءة فقط**، وأي خطأ يحسبه يبلّغ عنه لا يصلحه.
5. **لا يفصل ملفات كبيرة** (split) ولا ينقل كومبوننت بين مجلدات، حتى لو شايف إن ده أنضف.
6. **لا يعدّل `vite.config.ts` ولا `tsconfig.json`** (alias `@` وسياسة البناء) — لو احتاج، يبلّغ القائد.
7. **لا يكتب فوق أي ملف موجود.** قبل إنشاء أي ملف، شغّل `ls` على المجلد. لو الاسم موجود، غيّره أو غيّر المجلد وأبلغ القائد. راجع D-009 لخريطة الأسماء المحجوزة.

### 3.3 الممنوع على **القوي**

لا يكتب كود روتيني ولا توثيق طويل. لو نزل يكتب كود، يبقى الموديل المتوسط اتخطى — وده خلل في التوزيع.

---

## 4) بروتوكول PROGRESS.md

كل موديل، في آخر مهمته، **يضيف** بلوك بالشكل ده (مش يكتب فوق القديم):

```markdown
## [T5] شاشة الكاشير — متوسط — 2026-12-11 14:30
- تم: ...
- لم يتم: ...
- ملفات لمستها: ...
- قرارات طلبتها من القوي: ...
- المشكلة التالية لمن بعدي: ...
```

القوي هو الوحيد اللي يكتب في `DECISIONS.md`.

---

---

## 5) نسخ المهام — جاهزة للصق

كل بلوك يحتوي سياقًا كاملًا: المسار، ملفات القراءة، المطلوب، القواعد، التسليم.
انسخ ما بين سور الكود كما هو والصقه في شات الموديل.

---

## T0 — تأسيس ملفات الحوكمة

```
[مهمة T0 · المسؤول: القوي]
السياق: Hesb-pos — كاشير POS عربي RTL · المسار: C:\Users\mmnnn\GitHub\Hesb-pos.
نفّذ: أنشئ PROGRESS.md و DECISIONS.md و TASKS.md في جذر المشروع.
لا تنفّذ كود مشروع.
سلّم: الملفات الثلاثة.
```

---

## T1 — بحث المنافسين + أمثلة تصميم

```
[مهمة T1 · المسؤول: الضعيف (Scout)]
المشروع: Hesb-pos — نظام كاشير POS عربي RTL، مسار C:\Users\mmnnn\GitHub\Hesb-pos.

اقرأ أولًا:
1. PROGRESS.md (كل البلوكات)
2. DECISIONS.md (خصوصًا D-001)
3. docs/analysis-report.md — فيه تحليل سابق لـ Foodics وToast وSquare وLightspeed وQuickBooks. ابني عليه، مش تبدأ من صفر.

المطلوب: اكتب ملف docs/research/competitor-ui-2026-12.md يحتوي:
1. جدول مقارنة 6 منافسين على 7 محاور: شاشة الكاشير، البحث السريع، إدارة المخزون، شاشة المطبخ/KDS، التقارير، الإعدادات، تجربة الموبايل.
2. لكل شاشة من شاشاتنا السبع (كاشير، منتجات، مخزون، مطبخ، تقارير، إعدادات، دخول): 3 أمثلة تصميم محددة من المنافسين مع ما يميزها.
3. قسم «ما نأخذه» و«ما نتجنبه» — كل بند بجملة واحدة.
4. قسم RTL: كيف يعالج كل منافس العربي؟ (لو لا يدعم العربي، اكتب ذلك صريحًا).
5. روابط المصادر التي قرأتها فعليًا.

قواعد:
- كل ادعاء عن منافس لازم يكون معاه رابط شفته. لو مش متأكد اكتب «لم أتحقق».
- ممنوع تفتح أي كود في src/.
- ممنوع تعدّل package.json أو أي ملف غير ملفك.

سلّم: docs/research/competitor-ui-2026-12.md ثم أضف بلوك في PROGRESS.md.
```

---

## T2 — قرار المكتبة وجسر التوكنز (القوي)

```
[مهمة T2 · المسؤول: القوي]
السياق: Hesb-pos — كاشير POS عربي RTL · المسار: C:\Users\mmnnn\GitHub\Hesb-pos · فرع main · محلي فقط (لا push).
اقرأ أولًا: PROGRESS.md (كل البلوكات) ثم DECISIONS.md ثم TASKS.md (مهمتك).
اقرأ: docs/research/competitor-ui-2026-12.md + PROGRESS.md + DECISIONS.md + واقع الكود الحالي.
نفّذ: أكّد أو عدّل D-001 في DECISIONS.md. أضف قرار جسر التوكنز D-002 نهائيًا.
استخدم REALITY: المشروع على Tailwind v4 CSS-first، فيه M3 tokens في src/index.css، وReact 19.
سلّم: DECISIONS.md محدَّث + بلوك في PROGRESS.md يأمر T3 بالبدء.
```

---

## T3 — تأسيس shadcn/ui + جسر M3 + RTL ⚠️ نقطة حظر

```
[مهمة T3 · المسؤول: المتوسط (Builder)]
المشروع: Hesb-pos — C:\Users\mmnnn\GitHub\Hesb-pos · React 19.3.1 · Vite 8.3.8 · Tailwind v4 (@tailwindcss/vite) · TypeScript strict.

اقرأ أولًا: PROGRESS.md · DECISIONS.md (D-001, D-002, D-003, **D-005, D-006, D-007, D-008, D-010 ملزمة**) · src/index.css (خصوصًا بلوك M3) · src/components/ui/SaasPrimitives.tsx.

المطلوب:
1. أنشئ components.json لإعداد shadcn/ui على Tailwind v4 (style: new-york، rsc: false، tsx: true).
   ⚠️ الـ aliases إلزامية كما في D-006 — وليس الافتراضي:
   components -> "@/src/components" · utils -> "@/src/lib/utils" · ui -> "@/src/components/ui" · lib -> "@/src/lib" · hooks -> "@/src/hooks"
   السبب المتحقَّق: alias "@" في vite.config.ts يشير إلى جذر المشروع لا src/، و @/lib/utils سيبحث في مجلد غير موجود. ممنوع استخدام @/lib/utils المجرّدة، وممنوع تعديل vite.config.ts أو tsconfig.json.
2. ثبّت هذه الحزم **بالضبط** (لا أكثر، لا أقل). كل حزمة مطلوبة من كومبوننت في البند 5:
   الأساس: clsx · tailwind-merge · class-variance-authority · @radix-ui/react-slot
   radix المطلوبة: @radix-ui/react-dialog · @radix-ui/react-dropdown-menu · @radix-ui/react-select · @radix-ui/react-tabs · @radix-ui/react-scroll-area · @radix-ui/react-separator · @radix-ui/react-label
   الإشعارات: sonner
   ⚠️ لا تنزّل أي حزمة أخرى.
   ⚠️ **استخدم `bun add` لا `npm install`** — المشروع يستخدم bun حصريًا (`bun.lock` موجود، `package-lock.json` غير موجود). تشغيل npm يُنشئ `package-lock.json` ثانيًا → قفلان متعارضان وبناء غير حتمي. كلها runtime dependencies (بلا `-d`).
   ⚠️ **لا تستخدم كومبوننت toast القديم من shadcn — استخدم `sonner` فقط.**
3. أنشئ src/lib/utils.ts بدالة cn().
4. ابنِ جسر التوكنز: انسخ خريطة D-005 من DECISIONS.md **حرفيًا** إلى نهاية src/index.css داخل @layer base.
   ⚠️ تحذير مُتحقَّق منه: --md-sys-color-background و --md-sys-color-secondary و --md-sys-color-tertiary **غير موجودة** في src/index.css. لا تخترعها ولا تستخدمها. الخريطة في D-005 تستخدم البدائل الموجودة (surface / secondary-container / tertiary-container / md-sys-shape-sm).
   لا تكتب أي hex جديد.
5. أضف الكومبوننتات الأساسية فقط: button, input, label, card, dialog, dropdown-menu, select, tabs, badge, table, sonner (الإشعارات), scroll-area, separator, skeleton. ضعها في src/components/ui/.
6. تأكد أن كل كومبوننت يستخدم خصائص منطقية (ms-/me-/ps-/pe-) لا left/right.

قواعد صارمة:
- ⛔ ممنوع تلمس src/App.tsx.
- ⛔ **ممنوع تلمس src/components/ui/SaasPrimitives.tsx نهائيًا — لا تعديل ولا إعادة تسمية ولا نقل ولا حذف.** السبب المتحقَّق: **50 ملفًا** يستورد منه (منها src/App.tsx وLoginScreen.tsx وAppTopBar.tsx). أنت تنشئ ملفات جديدة فقط بجانبه.
- ⛔ ممنوع تعيد تسمية أي ملف موجود في src/components/ui/.
- ممنوع تعدّل منطق أي شاشة موجودة.
- ممنوع تحذف أو تعيد تسمية أي متغير M3 موجود.
- لا تلمس منطق الفلوس.

التحقق قبل التسليم: شغّل `node_modules/.bin/tsc --noEmit` (أو `bun x tsc --noEmit`) وسلّم نتيجته. خط الأساس الحالي **0 أخطاء** — أي خطأ يظهر هو من كودك أنت، فأصلحه.
سلّم: الملفات + نتيجة tsc + بلوك في PROGRESS.md.
```

---

## T4 — القشرة العامة والتنقل المتجاوب

```
[مهمة T4 · المسؤول: المتوسط (Builder)]
السياق: Hesb-pos — كاشير POS عربي RTL · المسار: C:\Users\mmnnn\GitHub\Hesb-pos · فرع main · محلي فقط (لا push).
اقرأ أولًا: PROGRESS.md (كل البلوكات) ثم DECISIONS.md ثم TASKS.md (مهمتك).
اقرأ: PROGRESS.md · DECISIONS.md · src/components/ui/* (كل اللي عملته في T3).

المطلوب: أنشئ src/components/ui/AppShell.tsx يحتوي:
1. Sidebar للتابلت/الديسكتوب + Bottom nav للموبايل (نفس العناصر، visibility متبادل).
2. 6 وجهات تنقّل فقط: الكاشير، المنتجات، المخزون، المطبخ، التقارير، الإعدادات.
   ⚠️ «الدخول» ليست وجهة تنقّل — شاشة الدخول تُعرض قبل الدخول للبرنامج، خارج الـ Shell. ممنوع تحطها في الـ Sidebar أو Bottom nav.
3. Header فيه: اسم المتجر، اسم المستخدم، زر الوضع الليلي، مؤشر الاتصال.
4. تمرير المحتوى كـ children. لا تحط منطق أعمال جوه.
5. مساحات لمس ≥ 48px على الموبايل والتابلت.
6. RTL أصلي: start/end فقط.

قواعد: ممنوع تلمس src/App.tsx. ممنوع تضيف routing library. الكومبوننت يستقبل activeTab و onNavigate كـ props فقط.
التحقق: `bun x tsc --noEmit`.
سلّم: AppShell.tsx + tsc + بلوك PROGRESS.md.
```

---

## T5 — شاشة الكاشير (POS)

```
[مهمة T5 · المسؤول: المتوسط (Builder)]
السياق: Hesb-pos — كاشير POS عربي RTL · المسار: C:\Users\mmnnn\GitHub\Hesb-pos · فرع main · محلي فقط (لا push).
اقرأ أولًا: PROGRESS.md (كل البلوكات) ثم DECISIONS.md ثم TASKS.md (مهمتك).
اقرأ: PROGRESS.md · DECISIONS.md (**D-009 ملزم**) · src/components/PosView.tsx (اقرأه للفهم فقط، لا تعدّله) · src/components/pos/Cart.tsx · src/components/ui/AppShell.tsx.

⛔ **تحذير حرج — ملفات موجودة ممنوع لمسها في src/components/pos/:**
`ProductGrid.tsx` (46KB، يستورده PosView.tsx) · `Cart.tsx` · `Payment.tsx` · `CashierToolsModals.tsx` · `PartialRefundModal.tsx` · `DrawerPayoutModal.tsx` · `QrOrdersInboxModal.tsx` · `SalonBookingsModal.tsx` · `SalonCommissionModal.tsx` · `SectorHubPanel.tsx` · `VariantPickerModal.tsx` · `posViewTypes.ts` · `usePosFinalize.ts` · `usePosScanWiring.ts` · `usePosSplitPayment.ts`
**ممنوع تعديلها أو إعادة كتابتها أو حذفها.** أنت تنشئ ملفات بأسماء جديدة فقط.

المطلوب: ابنِ شاشة كاشير جديدة في **مجلد جديد `src/components/pos/screens/`** بأسماء لا تتعارض:
1. `ProductTileGrid.tsx` — بلاطات ≥ 96px، صور/أيقونة، اسم، سعر. فلترة بالكتيجوري + بحث فوري. (لا تسمّه ProductGrid — الاسم محجوز)
2. `CartPanel.tsx` — عناصر، +/- كمية، حذف، ملاحظات.
3. `TotalsPanel.tsx` — **قراءة فقط**: تعرض قيمًا تُمرَّر كـ props (subtotal, discount, tax, total). لا تحسب أي شيء بنفسك.
4. `PosActionBar.tsx` — تعليق الطلب، استئناف، دفع، طباعة.

قواعد صارمة:
- ⛔ ممنوع تكتب أي حساب فلوس. أي رقم (ضريبة/خصم/إجمالي) يوصلك كـ prop. القراءة من src/utils منطق الفلوس ممنوعة عليك.
- ⛔ ممنوع تلمس src/App.tsx أو PosView.tsx.
- استخدم كومبوننتات shadcn من T3 فقط.

التحقق: `bun x tsc --noEmit`.
سلّم: ملفات src/components/pos/* + tsc + بلوك PROGRESS.md يذكر بالحرف أي props مالية تتوقعها من الأعلى.
```

---

## T5b — شاشة المنتجات (الكتالوج)

```
[مهمة T5b · المسؤول: المتوسط (Builder)]
السياق: Hesb-pos — كاشير POS عربي RTL · المسار: C:\Users\mmnnn\GitHub\Hesb-pos · فرع main · محلي فقط (لا push).
اقرأ أولًا: PROGRESS.md (كل البلوكات) ثم DECISIONS.md ثم TASKS.md (مهمتك).
اقرأ: PROGRESS.md · DECISIONS.md · src/components/ui/* (من T3) · src/components/ui/AppShell.tsx (من T4) · src/types/ (افهم شكل Product فقط).

المطلوب: أنشئ src/components/products/ فيه:
1. ProductCatalog — شبكة/جدول قابل للتبديل: صورة/أيقونة، اسم، سعر، كتيجوري، باركود، حالة (نشط/موقوف).
2. ProductFilters — بحث فوري + فلتر كتيجوري + فلتر حالة + فرز بالسعر/الاسم.
3. ProductFormDialog — إضافة/تعديل منتج (اسم، سعر، كتيجوري، باركود، وصف، صورة). حقول فقط.
4. CategoryChips — شريط تصنيفات أفقي قابل للتمرير (RTL: يبدأ من اليمين).
5. ProductCard — بلاطة ≥ 96px تصلح للمس على تابلت.

قواعد صارمة:
- ⛔ ممنوع أي حساب سعر أو ضريبة أو خصم داخل هذه الشاشة. السعر يُعرض كما وصله.
- ⛔ ممنوع تلمس src/App.tsx أو src/components/ui/SaasPrimitives.tsx.
- ⛔ ممنوع تعديل src/types/ — استخدم الأنواع الموجودة كما هي. لو ناقص نوع، بلّغ القائد ولا تخترع.
- استخدم كومبوننتات shadcn من T3 فقط (Table, Dialog, Input, Badge, Button).
- RTL أصلي: ms-/me-/ps-/pe- فقط.

التحقق: `bun x tsc --noEmit` — سلّم نتيجته.
سلّم: ملفات src/components/products/* + tsc + بلوك PROGRESS.md.
```

---

## T6 — شاشة المخزون

```
[مهمة T6 · المسؤول: المتوسط (Builder)]
السياق: Hesb-pos — كاشير POS عربي RTL · المسار: C:\Users\mmnnn\GitHub\Hesb-pos · فرع main · محلي فقط (لا push).
اقرأ أولًا: PROGRESS.md (كل البلوكات) ثم DECISIONS.md ثم TASKS.md (مهمتك).
اقرأ: PROGRESS.md · src/components/InventoryView.tsx (فهم فقط) · src/components/inventory/* · src/components/ui/AppShell.tsx.

⛔ **تحذير:** `src/components/inventory/useInventoryWastage.ts` موجود ويستورده InventoryView.tsx — **ممنوع لمسه**. أنشئ ملفات جديدة بجانبه فقط.

المطلوب:
1. جدول مخزون (Table من shadcn) — اسم، سعر، كمية، حد أدنى، حالة. RTL صحيح.
2. شارات حالة: طبيعي / قارب على النفاد / ناقص / منتهي (badge بألوان من M3).
3. فلترة + بحث + فرز.
4. Dialog إضافة/تعديل صنف (حقول فقط، لا منطق خصم مخزون).
5. تنبيه بصري للعناصر تحت الحد الأدنى.

قواعد: ⛔ ممنوع أي حساب مخزون أو خصم تلقائي. القيم تُمرَّر كـ props. ممنوع تلمس App.tsx.
التحقق: `bun x tsc --noEmit`.
سلّم: ملفات src/components/inventory/* + tsc + بلوك PROGRESS.md.
```

---

## T7 — شاشة طلبات المطبخ (KDS)

```
[مهمة T7 · المسؤول: المتوسط (Builder)]
السياق: Hesb-pos — كاشير POS عربي RTL · المسار: C:\Users\mmnnn\GitHub\Hesb-pos · فرع main · محلي فقط (لا push).
اقرأ أولًا: PROGRESS.md (كل البلوكات) ثم DECISIONS.md ثم TASKS.md (مهمتك).
اقرأ: PROGRESS.md · src/components/KdsView.tsx (فهم فقط) · src/components/ui/AppShell.tsx.

المطلوب: أنشئ src/components/kds/ فيه:
1. أعمدة حالة: جديد / قيد التحضير / جاهز / تم التسليم.
2. كارت طلب: رقم، وقت الانتظار (يُمرَّر كـ prop، لا تحسبه)، عناصر، ملاحظات.
3. تحذير لوني للطلبات المتأخرة.
4. تصميم يصلح لشاشة تابلت مثبتة — أزرار كبيرة، تباين عالي، بدون hover-only interactions.

قواعد: ⛔ ممنوع تلمس App.tsx. ⛔ منطق الوقت/التأخير يوصلك محسوبًا كـ prop.
التحقق: `bun x tsc --noEmit`.
سلّم: src/components/kds/* + tsc + بلوك PROGRESS.md.
```

---

## T8 — شاشة التقارير

```
[مهمة T8 · المسؤول: المتوسط (Builder)]
السياق: Hesb-pos — كاشير POS عربي RTL · المسار: C:\Users\mmnnn\GitHub\Hesb-pos · فرع main · محلي فقط (لا push).
اقرأ أولًا: PROGRESS.md (كل البلوكات) ثم DECISIONS.md ثم TASKS.md (مهمتك).
اقرأ: PROGRESS.md · src/components/ReportsView.tsx (فهم فقط) · src/components/reports/*.

⛔ **تحذير:** `src/components/reports/` فيه بالفعل: `useReportsDispatch.ts` · `useReportsEmail.ts` · `useReportsExport.ts` — كلها مستوردة من ReportsView.tsx، **ممنوع لمسها**. أنشئ ملفات جديدة فقط.

المطلوب: أنشئ src/components/reports/ فيه:
1. بطاقات مؤشرات (KPI) — مبيعات، عدد طلبات، متوسط فاتورة. القيم props فقط.
2. تاريخ/فترة كفلتر (date picker من shadcn).
3. جدول تفصيلي قابل للفرز + RTL.
4. حالات فارغة (empty state) واضحة.
5. زر تصدير — يعرض فقط، لا تنفّذ التصدير.

قواعد: ⛔ ممنوع أي تجميع أو حساب أرقام. كل رقم prop. ممنوع تلمس App.tsx.
التحقق: `bun x tsc --noEmit`.
سلّم: src/components/reports/* + tsc + بلوك PROGRESS.md.
```

---

## T9 — شاشة الإعدادات + الدخول

```
[مهمة T9 · المسؤول: المتوسط (Builder)]
السياق: Hesb-pos — كاشير POS عربي RTL · المسار: C:\Users\mmnnn\GitHub\Hesb-pos · فرع main · محلي فقط (لا push).
اقرأ أولًا: PROGRESS.md (كل البلوكات) ثم DECISIONS.md ثم TASKS.md (مهمتك).
اقرأ: PROGRESS.md · src/components/PermissionsView.tsx (فهم فقط) · src/components/ui/AppShell.tsx.

المطلوب:
1. src/components/settings/ — شاشة إعدادات بمجموعات: المتجر، الطباعة، الضريبة (عرض فقط)، المستخدمون، النسخ الاحتياطي. كلها نماذج عرض، لا تنفيذ.
2. src/components/auth/ — شاشة دخول: PIN/كلمة مرور، رسائل خطأ، حالة تحميل. **بدون منطق تحقق حقيقي** — الدالة تُمرَّر كـ prop.

قواعد: ⛔ ممنوع تكتب منطق مصادقة أو تخزين كلمات سر. ⛔ ممنوع تلمس App.tsx.
التحقق: `bun x tsc --noEmit`.
سلّم: الملفات + tsc + بلوك PROGRESS.md.
```

---

## T10 — تدقيق العربي RTL

```
[مهمة T10 · المسؤول: الضعيف (Scout)]
السياق: Hesb-pos — كاشير POS عربي RTL · المسار: C:\Users\mmnnn\GitHub\Hesb-pos · فرع main · محلي فقط (لا push).
اقرأ أولًا: PROGRESS.md (كل البلوكات) ثم DECISIONS.md ثم TASKS.md (مهمتك).
اقرأ: PROGRESS.md · DECISIONS.md (D-003) · كل ملفات الشاشات الجديدة.

المطلوب: اكتب docs/reports/rtl-audit.md:
1. جدول: الملف / السطر / المشكلة / الشدة (حرج/متوسط/خفيف) / الإصلاح المقترح.
2. ابحث عن: left/right بدل start/end · margin-left/right · padding-left/right · text-align: left · transform: scaleX · direction على عنصر فرعي · أرقام لاتينية داخل نص عربي · أيقونات غير معكوسة.
3. راجع كل الشاشات السبع: الكاشير، المنتجات، المخزون، المطبخ، التقارير، الإعدادات، الدخول.
4. أعطِ حكمًا نهائيًا لكل شاشة: سليم / يحتاج إصلاح.

قواعد: ⛔ اكتب تقريرًا فقط. لا تعدّل أي كود. ⛔ ممنوع تلمس ملفات الشاشات.
سلّم: docs/reports/rtl-audit.md + بلوك PROGRESS.md.
```

---

## T11 — بيانات وهمية للتجربة

```
[مهمة T11 · المسؤول: الضعيف (Scout)]
السياق: Hesb-pos — كاشير POS عربي RTL · المسار: C:\Users\mmnnn\GitHub\Hesb-pos · فرع main · محلي فقط (لا push).
اقرأ أولًا: PROGRESS.md (كل البلوكات) ثم DECISIONS.md ثم TASKS.md (مهمتك).
اقرأ: PROGRESS.md · src/types/ (افهم أنواع البيانات) · src/data/initialData.ts (فهم فقط).

المطلوب: أنشئ src/data/fixtures/demo/ فيه:
1. products.ts — 40 منتج وهمي بأسماء عربية واقعية (مطعم/كافيه/بقالة)، أسعار، كتيجوري، باركود وهمي.
2. orders.ts — 15 طلب بحالات مختلفة (جديد/تحضير/جاهز/مسلَّم/ملغي).
3. customers.ts — 20 عميل بأسماء عربية.
4. kpi.ts — أرقام تقارير وهمية.
5. index.ts يجمعهم.

قواعد: ⛔ كل ملف يبدأ بتعليق: `// بيانات وهمية للتجربة فقط — ليست بيانات حقيقية`.
⛔ ممنوع تحسب أي فلوس (لا إجماليات، لا ضرائب). قيم جاهزة فقط.
⛔ ممنوع تلمس src/types/ أو initialData.ts.
⛔ لازم يمر `bun x tsc --noEmit`.
سلّم: الملفات + بلوك PROGRESS.md.
```

---

## T12 — قوائم اختبار يدوي

```
[مهمة T12 · المسؤول: الضعيف (Scout)]
السياق: Hesb-pos — كاشير POS عربي RTL · المسار: C:\Users\mmnnn\GitHub\Hesb-pos · فرع main · محلي فقط (لا push).
اقرأ أولًا: PROGRESS.md (كل البلوكات) ثم DECISIONS.md ثم TASKS.md (مهمتك).
اقرأ: PROGRESS.md · كل الشاشات الجديدة · docs/reports/rtl-audit.md.

المطلوب: اكتب docs/reports/test-checklists.md:
1. لكل شاشة من السبع: قائمة خطوات مرقمة بصيغة «اضغط X → توقّع Y».
2. غطِّ: كاشير (إضافة/حذف/كمية/تعليق/دفع)، منتجات (إضافة/تعديل/بحث/فلتر/فرز)، مخزون (إضافة/تعديل/فلترة/تنبيه)، مطبخ (تغيير حالة)، تقارير (فلترة/فرز/فاضي)، إعدادات (كل مجموعة)، دخول (صح/غلط/فاضي).
3. قسم متجاوب: موبايل 375px / تابلت 768px / كاشير 1366px — ما يجب أن يتغير.
4. قسم RTL: قائمة تحقق بصرية.
5. قسم الأداء: «الشاشة تفتح في أقل من ثانية على جهاز ضعيف».

قواعد: ⛔ قوائم فقط. لا تنفّذ اختبارات، لا تشغّل أوامر.
سلّم: docs/reports/test-checklists.md + بلوك PROGRESS.md.
```

---

## T13 — مراجعة الفلوس (القوي)

```
[مهمة T13 · المسؤول: القوي]
السياق: Hesb-pos — كاشير POS عربي RTL · المسار: C:\Users\mmnnn\GitHub\Hesb-pos · فرع main · محلي فقط (لا push).
اقرأ أولًا: PROGRESS.md (كل البلوكات) ثم DECISIONS.md ثم TASKS.md (مهمتك).
اقرأ: الشاشات المسلَّمة T5+T5b+T6 + src/utils/ + src/services/ + src/shared/ + tests/financial-core.test.ts.
راجع: الضريبة، الخصم (نسبة/مبلغ)، التقريب، الإجمالي، خصم المخزون، حالات الحافة (كمية 0/سالبة، خصم > 100%، ضريبة على خصم أو العكس)، التعارض بين حسابات الواجهة والخدمة.
سلّم: docs/reports/financial-review.md — كل بند: الملف/السطر، المشكلة، الأثر بالجنيه، الإصلاح المطلوب، من ينفّذه.
⛔ لا تصلح بنفسك — بلّغ فقط ووزّع.
```

---

## T14 — مراجعة أمنية للواجهات (القوي)

```
[مهمة T14 · المسؤول: القوي]
السياق: Hesb-pos — كاشير POS عربي RTL · المسار: C:\Users\mmnnn\GitHub\Hesb-pos · فرع main · محلي فقط (لا push).
اقرأ أولًا: PROGRESS.md (كل البلوكات) ثم DECISIONS.md ثم TASKS.md (مهمتك).
اقرأ: كل ملفات T3, T4, T5, T5b, T6–T9.
راجع: XSS عبر dangerouslySetInnerHTML، تسريب أسرار في الكلاينت، تخزين توكنات، صلاحيات مخفية بالواجهة فقط، CSRF على نماذج جديدة، تسريب بيانات في console، حقن عبر أسماء منتجات/ملاحظات.
سلّم: docs/reports/security-review-ui.md بنفس صيغة T13.
```

---

## T15 — قبول نهائي (القوي)

```
[مهمة T15 · المسؤول: القوي]
السياق: Hesb-pos — كاشير POS عربي RTL · المسار: C:\Users\mmnnn\GitHub\Hesb-pos · فرع main · محلي فقط (لا push).
اقرأ أولًا: PROGRESS.md (كل البلوكات) ثم DECISIONS.md ثم TASKS.md (مهمتك).
اقرأ: PROGRESS.md + كل تقارير T10–T14.
نفّذ: تحقق من `bun x tsc --noEmit` و`bun run lint` نظيفين. راجع الـ diff كاملًا. تأكد أن كل ممنوعات TASKS.md لم تُخترق.
ثم: commit واحد محلي (لا push) برسالة `feat(ui): shadcn foundation + 7 screens (POS, products, inventory, KDS, reports, settings, auth)`.
سلّم: PROGRESS.md محدَّث بالحالة النهائية + قائمة ما تبقّى.
```

