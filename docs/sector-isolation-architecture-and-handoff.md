# دليل معمارية فصل القطاعات وتعدد الأجهزة — حِسبة POS (مرجع هندسي ووثيقة تسليم للذكاء الاصطناعي والمطورين)

> **تاريخ الإنشاء:** 2026-12-12  
> **الهدف:** توثيق القرارات المعمارية المتفق عليها مع مالك المشروع، وما تم تنفيذه بالفعل، وما تبقى ليكمله أي مطوّر أو وكيل ذكاء اصطناعي آخر (AO) بدون تعارض أو تكرار أو كسر للنواة المالية.

---

## 1. الرؤية والقرارات المتفق عليها مع مالك المشروع

1. **نسخة مستقلة لكل قطاع من الـ 13 قطاع (`Build-Time Isolation`):**
   - من **كود مصدر واحد (Single Modular Codebase)**، يتم بناء نسخة مستقلة تماماً لكل قطاع عبر متغير البناء `VITE_SECTOR=<sector_id>` (مثل `VITE_SECTOR=electrical_hardware npm run build` أو `npm run build:sector -- electrical_hardware`).
   - عند بناء نسخة قطاع واحد، لا تُحمّل واجهات أو بيانات ديمو القطاعات الـ 12 الأخرى، ولا يظهر محوّل الأنشطة، وتُضبط هوية الـ PWA (`manifest` / title) وأيقونة/اسم التطبيق للقطاع المختار.
   - في وضع التطوير (`VITE_SECTOR` غير محدد)، يظل النظام يدعم المعاينة والتبديل بين القطاعات الـ 13 للمطوّر.
   - **قرار مرفوض:** نسخ المشروع إلى 13 مستودعاً/مجلداً منفصلاً، لأن ذلك يضاعف صيانة المحاسبة والضرائب والأمان والطباعة 13 مرة.

2. **حرية التصميم النظيف في مرحلة التطوير (بدون بيانات عملاء حية):**
   - لا توجد بيانات عملاء إنتاجية قائمة حالياً؛ لذلك **لا يُشترط** الحفاظ على مسارات UI مزدوجة قديمة (`legacy dual-path` مثل فرع `!useNewPosUi` الميت في `PosView.tsx`) أو سكربتات ترحيل بيانات تاريخية معقدة.

3. **اختلاف طريقة بيع الأصناف بين القطاعات (Specialized POS Selling Engines):**
   - كل قطاع له طريقة بيع طبيعية يجب أن تكون **الشاشة الرئيسية الأولى للكاشير**، وليس مجرد نافذة جانبية مخفية داخل زر "العمليات" (`SectorHubPanel`).
   - كل محركات البيع تسلّم سطر فاتورة قياسي (`CartItem`) إلى النواة المالية الموحدة (`src/services/posService.ts` + `src/utils/money.ts` + `src/services/inventoryService.ts`).

4. **دعم 3 فئات أجهزة وأبعاد شاشات بشكل أصيل (`Multi-Device & Touch Ergonomics`):**
   - **جهاز كاشير تاتش (`touch-pos`):** شاشات `1024×768`، `1280×800`، `1366×768` — تثبيت ارتفاع الشاشة (`100dvh`) بدون سكرول عام للصفحة، أزرار ولمسات بارتفاع لا يقل عن `48px` (`min-h-12`)، ولوحة أرقام لمس مدمجة (`TouchNumpad`) للأوزان والكميات والمبالغ بدون الحاجة لكيبورد.
   - **تابلت (`tablet-portrait` / `tablet-landscape`):** في الوضع الطولي (`< 960px`) شاشة البيع تأخذ العرض بالكامل مع شريط سلة سفلي ثابت يفتح السلة والتحصيل كدرج/تبويب كامل بدلاً من حشر عمودين ضيقين؛ وفي الوضع العرضي عمودان بأهداف لمس مريحة.
   - **كمبيوتر ولاب توب (`desktop` — `>= 1280px`):** كثافة عرض أعلى، تركيز تلقائي على السكانر/البحث، واختصارات الكيبورد (`F1..F12`).
   - مع مفتاح تبديل يدوي/تلقائي لكثافة اللمس (`touch` vs `compact`) محفوظ محلياً.

---

## 2. العقود المعمارية والثوابت الحرجة (لا تُكسر أبداً)

1. **النواة المالية والمخزنية واحدة للجميع:**
   - أي شاشة بيع مخصصة يجب أن تستدعي نفس `addItemToCart` / `handleAddQuickItemToCart` / `usePosFinalize` / `usePosSplitPayment` / `posService.ts`.
   - **ممنوع** حساب الضرائب أو الخصومات أو تقفيل الوردية (X/Z-Report) داخل مكونات القطاعات.
2. **الحفاظ على العقود المختبرة في `tests/`:**
   - الاختبار `tests/phase7-split-guard.test.ts` يتحقق من وجود الـ lazy imports والـ hooks داخل `src/components/PosView.tsx` (`<DrawerPayoutModalLazy`, `<SectorHubPanelLazy`, `usePosScanWiring`, `usePosFinalize`, `usePosSplitPayment`, إلخ).
   - الاختبار `tests/ledger-chain-phase4.test.ts` يستورد `ALL_12_SECTORS_CATALOG` من `src/data/sectorsCatalog.ts` و`getInitialProductsForActivity` من `src/data/initialData.ts`. حافظ على هذه الصادرات أو حدّث العقود بأمان مع تشغيل `npm test` دائماً.
3. **قواعد `AGENTS.md`:**
   - لا تنفيذ قبل عرض الخطة وموافقة المالك.
   - لا ادعاء عمل أي شيء قبل اختبار فعلي.

---

## 3. حالة الـ 13 قطاعاً — تم إنجاز المراحل 1 و2 و3 بالكامل

### البنية المشتركة والعزل وقت البناء (المرحلة 1):
- [x] **الوثيقة المعمارية وعقود القطاعات:**
  - `src/sectors/types.ts` — أنواع `SectorManifest`, `SectorCapabilities`, `PosSellingEngineId`, `DeviceLayoutProfile`, `TouchDensityMode`.
  - `src/sectors/manifests.ts` — المرجع الموحد لتعريف قدرات وخصائص الـ 13 قطاعاً (`allowedOrderTypes`, `defaultOrderType`, `hasKds`, `hasTables`, `hasDelivery`, `sellingEngine`, مسميات التبويبات).
- [x] **عزل البناء لكل قطاع (`VITE_SECTOR`):**
  - `vite.config.ts` و`scripts/build-sector.mjs` و`package.json` (`build:sector` / `VITE_SECTOR`) بحيث يتم تمرير `__HESBA_BUILD_SECTOR__` وقت البناء، وتخصيص هوية الـ PWA (`SECTOR_PWA_META` لكل الـ 13 قطاعاً)، وتقسيم الكود في ملفات مستقلة (`src/sectors/<sector_id>/seedData.ts` + `*PosWorkspace.tsx`).
  - `src/data/initialData.ts` — يجمع ويُصدّر بيانات البذور من المجلدات الـ 13 للحفاظ على توافق الاختبارات واستدعاءات النشاط.
  - `src/services/activityCatalog.ts` — يقفل النسخة المستقلة على قطاعها عند تحديد `VITE_SECTOR`.
  - `src/utils/tabVisibility.ts` و`src/components/Navigation.tsx` و`src/App.tsx` — اعتماد قدرات الـ Manifest لإخفاء تبويبات الصالة/الطاولات/المطبخ/التوصيل غير المناسبة للقطاع.
- [x] **نظام الأبعاد الـ 3 واللمس (`Multi-Device Layout`):**
  - `src/hooks/useDeviceLayoutProfile.ts` — اكتشاف البروفايل (`desktop` / `tablet-landscape` / `tablet-portrait` / `touch-pos`) + حفظ وضع الكثافة (`touch` / `compact`).
  - `src/components/pos/TouchNumpad.tsx` — لوحة أرقام واختصارات لمسية جاهزة للكميات والأوزان والأسعار.
  - `src/services/posService.ts` و`src/types/Invoice.ts` — دعم `selectedSize`, `selectedColor`, `notes`, `appliedUnitPrice` في `addItemToCart` ومفتاح السطر `getCartItemLineKey`.

---

### جميع الـ 13 قطاعاً بمساحات بيع أساسية مستقلة وبيانات معزولة (المرحلة 2 + المرحلة 3):

| # | المعرّف (`id`) | الكود | الاسم | الملفات المنفذة (`src/sectors/<id>/`) ومزايا محرك البيع | الحالة |
|---|---|---|---|---|---|
| 1 | `electrical_hardware` | `ELC` | أدوات كهربائية وعدد | `ElectricalPosWorkspace.tsx`, `seedData.ts` — قص الأسلاك بالمتر واللفة، سيريال وضمان، باركود سريع | [x] مكتمل |
| 2 | `patisserie_sweets` | `SWT` | حلواني وباتيسري | `PatisseriePosWorkspace.tsx`, `seedData.ts` — أوزان سريعة + Auto-Tare + تشكيل مشكل + عربون تورت + KDS | [x] مكتمل |
| 3 | `gym_fitness` | `GYM` | جيم ونادي صحي | `GymPosWorkspace.tsx`, `seedData.ts` — عضويات، تجديد، تجميد، بوابة دخول + مكملات سريعة | [x] مكتمل |
| 4 | `supermarket` | `MKT` | سوبر ماركت وبقالة | `SupermarketPosWorkspace.tsx`, `seedData.ts` — مضاعفات `×1/×2/×3/×6/×12`، فحص السعر، لوحة كرتونة/كمية باللمس، متابعة الصلاحية | [x] مكتمل |
| 5 | `produce_market` | `VEG` | محل خضار وفاكهة | `ProducePosWorkspace.tsx`, `seedData.ts` — أوزان لمس سريعة (ربع/نص/كيلو/2/5) + ميزان جرام ومبلغ + تالف الأقفاص | [x] مكتمل |
| 6 | `coffee_mill_only` | `MIL` | مخبوزات وبيكري وفرن | `BakeryPosWorkspace.tsx`, `seedData.ts` — كاونتر ساخن + وزن الساليزون باللمس + صواني وخصم الساعات السعيدة | [x] مكتمل |
| 7 | `restaurant_cafe` | `RST` | مطعم ومشويات | `RestaurantPosWorkspace.tsx`, `seedData.ts` — منيو بمعدّلات المطبخ السريعة بلمسة واحدة + اختيار الطاولة السريع | [x] مكتمل |
| 8 | `cafe_only` | `CAF` | كافيه ومحمصة بن | `CafePosWorkspace.tsx`, `seedData.ts` — كاونتر باريستا (سكر/حليب بلمسة واحدة) + وزن وطحن البن المحمص | [x] مكتمل |
| 9 | `retail_fashion` | `FAS` | ملابس وأزياء | `FashionPosWorkspace.tsx`, `seedData.ts` — مصفوفة المقاس × اللون التفاعلية + إضافة مباشرة بالقطعة أو قطعتين | [x] مكتمل |
| 10 | `perfumery` | `PRF` | برفانات وعطور تركيب | `PerfumeryPosWorkspace.tsx`, `seedData.ts` — معمل تركيب العطور والزيوت كشاشة أولى + الزجاجات والبخور والعود | [x] مكتمل |
| 11 | `bookstore_stationary` | `BKS` | مكتبة ومركز تصوير | `BookstorePosWorkspace.tsx`, `seedData.ts` — الكتب والأدوات + شريط وحاسبة التصوير والطباعة والتغليف الفورية | [x] مكتمل |
| 12 | `beauty_salon` | `SLN` | صالون حلاقة وبيوتي سنتر | `SalonPosWorkspace.tsx`, `seedData.ts` — خدمات الكوافير/الحلاقة ومنتجات العناية + الكراسي والمواعيد والعمولات | [x] مكتمل |
| 13 | `general_commercial` | `GCM` | تجاري عام وتجزئة | `GeneralCommercialPosWorkspace.tsx`, `seedData.ts` — تبديل شرائح السعر (قطاعي / نص جملة / جملة) + الضمان + إضافة سريعة | [x] مكتمل |

---

### المرحلة الرابعة المقترحة لاحقاً (التحسينات والاختبار الميداني):
- [ ] **اختبار ميداني وتفاعلي عبر المتصفح والأجهزة الفعلية:** تجربة كل شاشات الـ 13 قطاعاً على تابلت تاتش فعلي، جهاز كاشير `1024×768`، وقارئ باركود وطابعة فواتير.
- [ ] **تحسينات UX إضافية حسب أولويات المالك:** مثل إخفاء واجهات تبديل الأنشطة في شاشة الدخول/الإعدادات تلقائياً عند البناء المفصول (`VITE_SECTOR`)، أو فتح محدد السيريال تلقائياً عند مسح صنف كهربائي له سيريال.
- [ ] **تخفيف استيراد البيانات وقت التشغيل في النسخ المستقلة (`seedLoader`):** حالياً يتم تصدير جميع بيانات البذور من `src/data/initialData.ts` للحفاظ على بساطة الاستيراد والتوافق مع الاختبارات؛ في مرحلة التحسين يمكن تحميل بذور القطاع الوحيد فقط في وضع البناء المستقل لتقليل حجم الحزمة أكثر.

---

## 4. أوامر التحقق والبناء القياسية

```bash
# 1) فحص الأنواع والـ Lint
npx tsc --noEmit
npx eslint .

# 2) تشغيل جميع اختبارات النواة والأمان والـ UI
npm test

# 3) بناء نسخة مستقلة لقطاع واحد (مثال: السوبر ماركت أو الكهرباء)
VITE_SECTOR=supermarket npm run build
node scripts/build-sector.mjs electrical_hardware

# 4) بناء كل الـ 13 نسخة المستقلة دفعة واحدة
node scripts/build-sector.mjs all
```
