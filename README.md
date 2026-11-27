# حِسبة — Hesba POS & ERP

نظام كاشير وإدارة أعمال (نقاط بيع + مخازن + حسابات + تقارير) عربي بالكامل، يعمل **أوفلاين أولًا**، وموجّه لـ 12 قطاعًا تجاريًا (مطاعم، كافيهات، حلواني، محامص، سوبر ماركت، ملابس، جيم، أدوات كهربائية، مكتبات، عطور، خضار، صالونات).

- **الواجهة:** React 19 + TypeScript + Vite 8 + Tailwind CSS 4
- **الخادم:** Express 4 (`server.ts`) + Vite middleware في وضع التطوير
- **السحابة:** Firebase (Firestore + Auth) — قواعد صارمة في `firestore.rules`
- **الترخيص:** توكن موقّع بـ Ed25519 (تحقق فقط في العميل)، مربوط بسيريال الجهاز `HSB-XXXX-XXXX`
- **الحزم الأصلية:** Capacitor 8 (أندرويد) + Electron/NSIS (ويندوز)

## المتطلبات

- Node.js 20+ (المشروع بيشغّل `server.ts` عبر `tsx`)، أو `bun` كبديل للتشغيل والبناء.
- لا يحتاج مفاتيح Firebase للتشغيل المحلي؛ التطبيق يقلع ويعمل على البيانات المحلية لو مفيش اتصال سحابي.

## التشغيل

```bash
bun install            # أو npm ci — الملف المقفول هو bun.lock
bun run dev            # Express + Vite على المنفذ 3000 (يحتاج Node: tsx server.ts)
bun run dev:bun        # نفس الخادم عبر bun، للجهاز اللي مفيهوش Node
bun run build          # بناء الإنتاج إلى dist/
bun run lint           # tsc --noEmit
bun run lint:rules     # eslint . (قواعد Firestore الأمنية)
bun run test           # 61 اختبارًا: الفاتورة/الضريبة/الوردية، المخزون، ميزان الباركود، الترخيص، رموز الدخول، وقواعد Firestore
```

لتشغيل الواجهة فقط بدون الخادم (مفيد لو Node مش متثبّت):

```bash
bun ./node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173
```

> ملاحظة: `server.ts` بيقرأ `HOST` و`PORT` من البيئة. للتشغيل المحلي استخدم `HOST=127.0.0.1` لتفادي فتح المنفذ على كل الشبكة.

## مداخل التطبيق (4 ملفات HTML)

| الملف | الاستخدام |
|---|---|
| `index.html` | التطبيق الرئيسي (نقطة البيع + الإدارة) |
| `app.html` | نسخة التطبيق المستهدفة для PWA/الموبايل |
| `erp-core.html` | نواة الـ ERP المستقلة (`src/erp-main.tsx`) |
| `owner-drive-sync.html` | مركز المالك ومزامنة Drive (`src/drive-sync`) |

## خريطة المجلدات

```
src/
  App.tsx                 # الحالة المركزية لكل التطبيق (~5.5k سطر)
  components/             # 46 مكوّنًا: PosView, DashboardView, ReportsView, GeneralCommercialHub, ...
  utils/                  # securityEngine, licenseManager, taxAndEInvoicingEngine, firebaseSync, printer ...
  data/                   # بيانات البداية + كتالوج الـ 12 قطاعًا
  types/index.ts          # كل أنواع البيانات المشتركة
  drive-sync/             # تطبيق مركز المالك
  services/               # خدمات مساعدة (إعادة الضبط، ...)
server.ts                 # خادم Express: APIs الخزنة، التوقيع، تقديم الحزم
firestore.rules           # قواعد أمان Firestore (default-deny)
firestore.rules.test.ts   # جدول 12 حالة اختبار ("Dirty Dozen") — بيانات فقط، بدون مشغّل
security_spec.md          # مواصفات الأمان وحالات الاختبار المتوقعة
android/ · electron/      # أغلفة Capacitor و Electron
bench/                    # سكربتات قياس الأداء (idempotency, filter, persist)
```

لخريطة أعمق راجع: `PROJECT_HANDOVER_AND_CHANGELOG.md` · `ENGINEERING_GUIDE.md` · `COMMERCIAL_PACKAGING_AND_CLIENT_DELIVERY_GUIDE.md`.

## نموذج الأمان باختصار

1. **رموز الدخول (PIN):** تُخزَّن كبصمة `HSB$PIN$…` أو مشفّرة بتيار مفتاحي مربوط بسيريال الجهاز (`HSB_AES_V1$…`) — لا تُخزَّن كنص صريح. التحقق كله يمر عبر `verifyRoleCredential` في `src/utils/securityEngine.ts`.
2. **أول استخدام:** بوابة إلزامية لمستخدم المالك (`isUsingFactoryDefaultPin` + `markInitialPinHardened` في `src/App.tsx` و`securityEngine.ts`) بتمنع العمل برمز المصنع لحد ما يتغير.
3. **الترخيص:** توكن `HSB2…` موقّع بـ Ed25519؛ العميل يملك المفتاح العام فقط ويتحقق منه (`licenseManager.ts`). توقيع الخادم يحتاج `HESBA_LICENSE_PRIVATE_KEY_HEX` وبيقع في `server.ts`.
4. **Firestore:** رفض افتراضي لكل مسار، `hasOnly()` على كل حقل، فحص ملكية الأب عبر `get()/exists()`، و`request.time` إجباري على كل طوابع الوقت.
5. **حسابات المالك المدمجة:** إيميلين فقط بيبقوا مالكين تلقائيًا: `engmohnabil1@gmail.com` و`mohamedgapir19850921@gmail.com` — نفس القايمة في `firestore.rules` (`isBootstrappedOwner`) وفي `server.ts` (`HESBA_OWNER_EMAILS`، مفصولة بفواصل). إزالة أي منهما محتاجة تعديل الاتنين ونشر القواعد، وإلا بقى الحساب يعدّي على قاعدة البيانات ويفشل على APIs الخزنة.

## البناء الأصلي

```bash
bun run cap:sync            # تجهيز dist + مزامنة مشروع أندرويد
bun run electron:dev        # تشغيل Electron محليًا
bun run electron:build      # بناء NSIS + portable لويندوز
```

سير العمل `.github/workflows/build-native-apps.yml` يبني EXE/APK عند إنشاء tag بصيغة `v*` أو يدويًا.

## المعروف والناقص (حالة المستودع)

- `tsc --noEmit` يمر بدون أخطاء (تم التحقق منه بعد تثبيت الحزم).
- لا توجد اختبارات لمنطق الفاتورة أو الضريبة أو الوردية أو المخزون؛ `firestore.rules.test.ts` جدول بيانات فقط بدون مشغّل، وسكربتات `bench/` للقياس لا للتحقق الوظيفي.
- بعض ملفات التوثيق تذكر صفحات تسويق ومكوّنات (مثل صفحات `story/features/sectors/try/pricing/faq` و`MarketingLandingView.tsx` و`VirtualPosLiveSandbox.tsx`) **غير موجودة في المستودع الحالي**.
- `src/App.tsx` و`PosView.tsx` و`GeneralCommercialHub.tsx` و`ReportsView.tsx` ملفات ضخمة تحتاج تفكيكًا تدريجيًا.
- `package.json` ما زال بالاسم والنسخة الافتراضيين (`react-example` / `0.0.0`).
- حزم بناء متتبعة داخل `android/app/src/main/assets/public/` وأصول كبيرة في `public/assets/aistudio/` — سبب الحجم الكبير للمستودع.

## الملكية

تطوير وتصميم: م. محمد نبيل — `engmohnabil1@gmail.com` · واتساب `201151586158` · الموقع `https://www.hesbapos.com`.
