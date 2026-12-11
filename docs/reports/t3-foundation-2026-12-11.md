# تقرير T3 — تأسيس نظام الواجهة الجديد (shadcn/ui)

**التاريخ:** 2026-12-11 · **الدور:** القوي (القائد) بتنفيذ مباشر بعد موافقة المالك «تمام ابدأ» على المعاينة
**المشروع:** Hesb-pos · `C:\Users\mmnnn\GitHub\Hesb-pos` · فرع `main` · محلي فقط (لا push)
**الحالة:** ✅ الأساس مكتمل ومُتحقَّق منه — الشاشات لم تُلمس بعد، والقطع الجديدة غير مستخدمة في أي شاشة حالية.

---

## 1) ماذا تم بالضبط

| البند | التفصيل | الحالة |
|---|---|---|
| حزم D-008 | `bun add` فقط (12 حزمة runtime): clsx · tailwind-merge · class-variance-authority · @radix-ui/react-{slot,dialog,dropdown-menu,select,tabs,scroll-area,separator,label} · sonner | ✅ مثبتة في `package.json` + `bun.lock` |
| `components.json` | إعداد shadcn على Tailwind v4 (style: new-york، rsc: false، tsx: true) مع aliases الـ D-006 حرفيًا (`@/src/...`) | ✅ جديد |
| `src/lib/utils.ts` | دالة `cn()` (clsx + tailwind-merge) | ✅ جديد |
| جسر التوكنز (D-005) | بلوك `@layer base` + `@theme inline` في **نهاية** `src/index.css` — 65 سطر إضافة، صفر حذف، صفر hex جديد | ✅ |
| القطع الـ14 | button · input · label · card · dialog · dropdown-menu · select · tabs · badge · table · sonner · scroll-area · separator · skeleton — في `src/components/ui/` بخصائص منطقية (`ms-/me-/ps-/pe-/start-/end-/text-start`) | ✅ كتبتها يدويًا بالنقش الرسمي، من غير سكربت خارجي يمس أي ملف |
| إصلاح حركة | حذفت كلاسات `animate-in/out` غير المعرّفة (5 مواضع في dialog/dropdown-menu/select) — قطع تظهر فورًا بلا وميض | ✅ |

## 2) التحقق الفعلي (قابل لإعادة التنفيذ)

| الفحص | الأمر | النتيجة |
|---|---|---|
| خط الأساس قبل التغيير | `bun x tsc --noEmit` | EXIT=0 |
| بعد كل التغييرات | `bun x tsc --noEmit` | **EXIT=0** |
| البناء الإنتاجي | `bun run build` | **نجح** (exit 0، PWA precache 94 ملفًا) |
| الجسر في الـ CSS المبني | بحث في `dist/assets/*.css` | `--background:var(--md-sys-color-surface)` + `--primary:var(--md-sys-color-primary)` + `--md-sys-color-primary:#0f6a5e` ✅ |
| الملفان المحميان | `git diff --quiet` على `src/App.tsx` و`src/components/ui/SaasPrimitives.tsx` | نظيفان تمامًا ✅ |
| حالة Git | `git status --short` | المتوقع فقط: `package.json` · `bun.lock` · `src/index.css` · ملفات جديدة |

## 3) ملاحظات صريحة (لا تُخفى)

1. **القطع غير مستخدمة بعد في أي شاشة** — ده مقصود في T3 (تأسيس فقط). الشاشات الحالية وشكلها لم يتغيّرا حرفيًا. أول استخدام فعلي يبدأ مع شاشة الكاشير (T5) بعد اعتماد المالك.
2. **`@tanstack/react-table` و`recharts` لم تُثبَّتا بعد** — قرار D-012 يربط تثبيتهما بـ T6 (المخزون) وT8 (التقارير) تحديدًا، ولم يحن وقتهما. لم أتجاوز القرار.
3. **لا `npm`/`npx` أبدًا** — كل شيء بـ bun (D-010). لا يوجد `package-lock.json`.
4. **الحركة محذوفة عمدًا** — شادكن الافتراضي يحتاج حزمة أنيميشن إضافية غير معتمدة؛ القطع تعمل من غيرها.

## 4) مميزات المنافسين المخطط تنفيذها (من T1)

| الميزة (المصدر) | أين ستُبنى | المهمة |
|---|---|---|
| صف «الأكثر مبيعًا» ثابت للكاشير (Square/Toast) | شاشة الكاشير | T5 |
| شارات نقص لونية + فرز/بحث مخزون (Square/Zoho) | المخزون | T6 |
| توجيه طلبات المطبخ من شاشة واحدة (Toast/Foodics) | المطبخ KDS | T7 |
| 3 بطاقات KPI + جدول بالعنصر/العميل + تشارت (Square/Zoho/Lightspeed) | التقارير | T8 |
| أوضاع نشاط بضغطة + مجموعات إعدادات واضحة (Square/Toast) | الإعدادات | T9 |
| PIN سريع للتبديل بين الكاشيرين، أزرار ≥48px (Square/Toast) | الدخول | T9 |

## 5) الخطوة التالية

شاشة الكاشير (T5) — أول شاشة تُركَّب على الأساس الجديد، في مجلد جديد `src/components/pos/screens/` باسم `ProductTileGrid` (D-009)، من غير لمس أي ملف شغّال.
