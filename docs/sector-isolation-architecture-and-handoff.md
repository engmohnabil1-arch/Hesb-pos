# دليل معمارية فصل القطاعات وتعدد الأجهزة — حِسبة POS (مرجع هندسي ووثيقة تسليم للذكاء الاصطناعي والمطورين)

> **تاريخ الإنشاء:** 2026-12-12
> **آخر تدقيق مقابل الكود:** 2026-12-12 — كل بند أدناه موسوم بحالته الفعلية.
> **الهدف:** توثيق القرارات المعمارية، وما نُفِّذ فعلًا، وما تبقّى — بدون ادعاء إنجاز لم يحدث.

**مفتاح الحالة:**

- ✅ **منفَّذ ومُتحقَّق آليًا** (اختبار أو فحص مذكور في §5).
- 🟡 **منفَّذ جزئيًا** — موجود في الكود لكنه لا يحقق الادعاء كاملًا.
- ⛔ **غير منفَّذ** — مذكور كهدف أو كادعاء سابق تم تصحيحه.

> **تصحيح جوهري (2026-12-12):** النسخة الأولى من هذا الملف كانت تخلط «القرار» بـ«المنفَّذ»، وتدّعي عزلًا كاملًا وقت البناء وإخفاءً لمحوّل الأنشطة وتخصيصًا للعنوان/الأيقونة — وكلها **غير صحيحة** في الكود. صُحِّحت البنود أدناه، وأُضيف `tests/sectors-isolation.test.ts` كحارس يمنع تكرار الادعاء أو توسيع الفجوة بصمت.

---

## 1) الرؤية والقرارات المتفق عليها

1. **نسخة مستقلة لكل قطاع من الـ13 (`Build-Time Isolation`)** — ✅ في البناء المستقل عبر Vite:

   - ✅ من كود مصدر واحد، يُبنى لكل قطاع عبر `VITE_SECTOR=<sector_id>` (`vite.config.ts`, `scripts/build-sector.mjs`, `package.json` → `build:sector`).
   - ✅ هوية PWA **بالاسم والوصف ولون السمة** لكل قطاع (`SECTOR_PWA_META`، `vite.config.ts`) مع تعديل `<title>` و`description` و`og:*` و`theme-color` في `index.html` وقت البناء عبر `transformIndexHtml`.
   - ✅ **عزل البيانات والمساحات وقت البناء:** `hesbaSectorBuildIsolationPlugin` في `vite.config.ts` يستبدل في بناء القطاع المفصول (`VITE_SECTOR=<id>`) جميع ملفات `seedData.ts` و`*PosWorkspace.tsx` الخاصة بالقطاعات الـ12 الأخرى بوحدات فارغة على مستوى Rollup (`resolveId`/`load`) مع إبقاء وضع التطوير والاختبارات كاملاً. (`pickInitialSeedProduct` في `initialData.ts` يحمي الطلبات الافتراضية من المصفوفات المفرّغة.)
   - ✅ **إخفاء محوّل الأنشطة:** `getActiveSectorsCatalog()` و`getPinnedBuildSectorId()` مستخدمان الآن لقفل الاختيار على القطاع المثبَّت في `DeviceSetupWizardModal.tsx` و`CloudAndBackupModal.tsx` و`MenuPhotoImportModal.tsx`.
   - 🟡 **الأيقونات البصرية المستقلة:** ما زالت الأيقونات (`/pwa-192x192.png`, `/pwa-512x512.png`, `/icon.svg`) مشتركة بين القطاعات.
   - **قرار مرفوض:** نسخ المشروع إلى 13 مستودعًا — مرفوض لسبب صحيح (مضاعفة صيانة المحاسبة والأمان 13 مرة).

2. **حرية التصميم النظيف في مرحلة التطوير** — ✅ لا بيانات عملاء إنتاجية، فلا حاجة لمسارات UI قديمة أو ترحيل تاريخي. (فرع `!useNewPosUi` الميت أُزيل فعلًا من `PosView`؛ لكن بقيت مسارات مزدوجة أخرى: `useNewReportsUi` في `ReportsView.tsx:807` و`useNewInventoryUi` في `InventoryView.tsx:421`.)

3. **محرك بيع مخصّص لكل قطاع كشاشة أولى** — 🟡:

   - ✅ الراوتر يُركَّب في العمود الرئيسي للبيع، و`SectorHubPanel` مجرد Overlay (`PosView.tsx:2444, 2478`).
   - 🟡 **25 سطر بيع سريع في 9 قطاعات** (إحصاء يدوي موثّق في `docs/reports/branch-and-quick-item-fixes.md`، وليست تغطية اختبار): 4 مواقع فقط رُبطت بصنف كتالوج حقيقي (قص كابل ×2 + سيريال + تجاري عام) وتخصم مخزونًا وCOGS فعليًا. الباقي 21 سطرًا صريح «خدمة» بلا مخزون (منها 9 تحتاج كتالوج/BOM — A2).
   - ⛔ `sellingEngine` معرَّف لكل قطاع (`manifests.ts:62`) و**لا مستهلك واحد له**؛ الراوتر يعمل بـ`if/else` صريح. أي أن تجريد «محركات البيع» معلن وغير موجود.

4. **دعم 3 فئات أجهزة وأبعاد شاشات** — 🟡:

   - ✅ `useDeviceLayoutProfile()` يكتشف `desktop / tablet-landscape / tablet-portrait / touch-pos` ويحفظ الكثافة (`src/hooks/useDeviceLayoutProfile.ts`).
   - 🟡 `TouchNumpad` مستخدم في **7 من 13** فقط (كهرباء، باتيسري، سوبرماركت، خضار، كافيه، مخبوزات، مكتبات). الستة الباقية بلا لوحة لمس.
   - ⛔ «أزرار 48px» ليست أرضية عامة: `min-h-12` موجود في `TouchNumpad` فقط؛ الأزرار العامة 48px **فقط** في كثافة touch، و`-sm` = 44px، والكثافة compact = 34px (`src/index.css:1140-1150`).

---

## 2) العقود المعمارية والثوابت الحرجة

### 2.1 النواة المالية والمخزنية

- أي شاشة بيع **يجب** أن تمرّر سطرًا عبر `addItemToCart` / `usePosFinalize` / `posService.ts`، وألا تحسب ضريبة أو خصمًا أو تقفيل وردية بنفسها.
- **البيع السريع — الإصلاح نُفِّذ (2026-12-13، A1):** لم يبقَ منتج وهمي `stock: 999`.
  - العقد: `src/types/QuickItem.ts` — `source` موجود ⇒ صنف كتالوج حقيقي (فحص رصيد الفرع + خصم + COGS حقيقي)؛ غائب ⇒ خدمة صريحة (`trackStock:false`, `isService:true`, `costEstimated:true`, `stock:0`).
  - المنفّذ: `src/services/quickItemService.ts` + `PosView.tsx:1305-1321` + شريط خطأ `:2239-2257`.
  - **ما زال مفتوحًا:** 21 سطرًا خدمة، منها 9 تحتاج ربطًا بكتالوج/BOM (باتيسري 7، خضار 1، عدة كهرباء 1)، وتقارير الهامش لا تستهلك `hasUnknownOrderCost` بعد (`accountingEngine.ts:37-46`).
  - التفصيل الكامل: `docs/reports/branch-and-quick-item-fixes.md`.

### 2.2 عقود الاختبارات

- `tests/phase7-split-guard.test.ts` حارس **نصي** (يفحص وجود أسماء/وسوم في المصدر) — لا يثبت سلوكًا.
- `tests/sectors-phase4.test.ts` و`tests/ledger-chain-phase4.test.ts` يعتمدان على `ALL_12_SECTORS_CATALOG` و`getInitialProductsForActivity` — حافظ على هذه الصادرات.
- كل الثلاثة كانوا **خارج** `bun run test` حتى 2026-12-12؛ أُضيفوا الآن مع `tests/sectors-isolation.test.ts` إلى السكربت (`package.json`).

### 2.3 قواعد `AGENTS.md`

لا تنفيذ قبل خطة وموافقة، ولا ادعاء بلا اختبار، ولا إصلاح صامت.

---

## 3) حالة الـ13 قطاعًا — الوضع الفعلي (2026-12-12)

**الخلاصة:** الـ13 موجودة **هيكليًا** (manifest + workspace + seed + مسار بيع + هوية PWA بالاسم). **ماليًا** ليست مكتملة: من 25 سطر بيع سريع، 4 فقط مربوطة بأصناف حقيقية، و21 سطر خدمة صريح (9 منها تحتاج BOM/كتالوج).

| # | المعرّف | الكود | المساحة | طريقة الإضافة | الحالة المالية |
|---|---|---|---|---|---|
| 1 | `electrical_hardware` | ELC | `ElectricalPosWorkspace.tsx` (485) | صنف سريع مربوط بالكتالوج + activate | ✅ قص الكابل والسيريال واللوحة السريعة يخصمون المخزون و`serialNumbers` |
| 2 | `patisserie_sweets` | SWT | `PatisseriePosWorkspace.tsx` (357) | سريع + `onAddProductWithOptions` | 🟡 مربوط بالكتالوج عبر `source` (التحضير متعدد المكونات BOM ما زال مبسطًا بصنف رئيسي)؛ التحصيل المالي خدمة |
| 3 | `gym_fitness` | GYM | `GymPosWorkspace.tsx` (138) يلفّ `GymPanel` (2078) | سريع + activate | ✅ الباقات `trackStock: false` (خدمة)، المكملات عبر النواة |
| 4 | `supermarket` | MKT | `SupermarketPosWorkspace.tsx` (351) | `onAddProductWithOptions` | ✅ النواة |
| 5 | `produce_market` | VEG | `ProducePosWorkspace.tsx` (334) | سريع + options | ✅ مطابقة بالكتالوج عبر `source` (واليدوي غير المسجل خدمة) |
| 6 | `coffee_mill_only` | MIL | `BakeryPosWorkspace.tsx` (270) | سريع + options | 🟡 الساليزون/التشكيل مربوط عند توفر الصنف (BOM الكامل لاحقًا) |
| 7 | `restaurant_cafe` | RST | `RestaurantPosWorkspace.tsx` (203) | options | ✅ النواة |
| 8 | `cafe_only` | CAF | `CafePosWorkspace.tsx` (267) | options | ✅ النواة |
| 9 | `retail_fashion` | FAS | `FashionPosWorkspace.tsx` (273) | options | ✅ النواة |
| 10 | `perfumery` | PRF | `PerfumeryPosWorkspace.tsx` (128) يلفّ `PerfumeryPanel` (1105) | سريع (`source`) | ✅ التركيب وإعادة التعبئة يخصمان جرامات الزيت (`PRF-OIL-GRAM`) |
| 11 | `bookstore_stationary` | BKS | `BookstorePosWorkspace.tsx` (229) يلفّ `BookstorePanel` (143) | سريع + activate | ✅ خدمة التصوير `trackStock: false`، الكتب والأدوات عبر النواة |
| 12 | `beauty_salon` | SLN | `SalonPosWorkspace.tsx` (270) يلفّ `SalonPanel` (449) | سريع + activate | ✅ الخدمات `trackStock: false`، المنتجات عبر النواة |
| 13 | `general_commercial` | GCM | `GeneralCommercialPosWorkspace.tsx` (183) | سريع + options | 🟡 شرائح السعر مع الصنف السريع |

**ملاحظات على الجدول:**

- **9 من 13** مساحة تستورد مكوّنًا مساعدًا من `src/components/` بدل أن تكون شاشة مستقلة بالكامل (مثل `GymPanel` 2,078 سطرًا، `PerfumeryPanel` 1,105، `SalonPanel` 449). أربع فقط مكتفية بذاتها: مطعم، كافيه، سوبرماركت، أزياء.
- ✅ أُلغي تكرار `hasSpecialSectorHub` عن `bookstore_stationary` و`perfumery` و`general_commercial` (`PosView.tsx`)، وتم تخصيص `cartNoteQuickTags` لكل الـ13 قطاعًا، وأُضيف محدد السيريال والضمان التفاعلي للأصناف المسلسلة في `ElectricalPosWorkspace.tsx` بعقد `QuickItemInput` (`source`).
- «✅ النواة» تعني المرور بـ`addItemToCart`→`executeAtomicSale`، لا يعني أن التدفق اختُبر في متصفح.

---

## 4) المرحلة الرابعة — ما أُنجز وما تبقى

- [x] **عزل بيانات البناء ومساحات القطاعات (`hesbaSectorBuildIsolationPlugin`)** في `vite.config.ts` مع حماية `pickInitialSeedProduct()` في `src/data/initialData.ts`.
- [x] **إخفاء وقفل محوّل الأنشطة** عند `VITE_SECTOR` في `DeviceSetupWizardModal.tsx` و`CloudAndBackupModal.tsx` و`MenuPhotoImportModal.tsx`.
- [x] **عنوان الصفحة والوصف ولون السمة (`title`/`meta`/`theme-color`)** لكل قطاع وقت البناء (بقيت ملفات أيقونات PWA PNG مشتركة).
- [x] **تنظيف تكرار Hub القديم وتخصيص `cartNoteQuickTags` لكل الـ13 قطاعًا** في `PosView.tsx` + **محدد السيريال والضمان التفاعلي** في `ElectricalPosWorkspace.tsx`.
- [x] **ربط A2 وتقارير الهامش (`hasUnknownOrderCost`) والسيريالات وبذور الخدمات `trackStock: false`** — موثق في `docs/reports/branch-and-quick-item-fixes.md §9` (يبقى تفكيك BOM متعدد المكونات كتحسين لاحق).
- [ ] **اختبار ميداني وتفاعلي عبر المتصفح** على تابلت تاتش فعلي، شاشة `1024×768`، قارئ باركود، وطابعة فواتير.

---

## 5) سجل التحقق (ما شُغِّل فعلًا)

| الأمر | النتيجة | التاريخ |
|---|---|---|
| `bun x tsc --noEmit` | EXIT=0 | 2026-12-12 |
| `bun tests/sectors-isolation.test.ts` | 9/9 | 2026-12-12 |
| `bun tests/sectors-phase4.test.ts` | 13/13 | 2026-12-12 |
| `bun tests/ledger-chain-phase4.test.ts` | OK | 2026-12-12 |
| `bun tests/phase7-split-guard.test.ts` | all passed | 2026-12-12 |
| `bun tests/branch-scope.test.ts` | 6/6 | 2026-12-13 |
| `bun tests/quick-item.test.ts` | 7/7 | 2026-12-13 |
| `bun run test` (كامل) | كل المجموعات خضراء | 2026-12-13 |

**لم يُشغَّل في هذه المراجعة:** `bun run build` (فـ`dist/` الحالي متقهقر عن آخر commitين)، ولا اختبار متصفح/E2E، ولا اختبار ميداني على جهاز. لذلك **لا** يجوز وصف أي شاشة قطاع بأنها «تعمل» بناءً على هذا الملف.

---

## 6) أوامر التحقق والبناء القياسية

```bash
# 1) فحص الأنواع — البوابة الحقيقية الوحيدة اليوم
bun x tsc --noEmit

# ملاحظة: ESLint لا يفحص TS/TSX حاليًا (TS 7 غير مدعوم من @typescript-eslint/parser)
# — انظر eslint.config.mjs:9-19. لا تعتبر `eslint .` بوابة نجاح للتطبيق.

# 2) كل الاختبارات (تشمل الآن: isolation + phase7 + sectors + ledger)
bun run test

# 3) بناء نسخة مستقلة لقطاع واحد
#    PowerShell:  $env:VITE_SECTOR='supermarket'; bun run build
#    bash/zsh:    VITE_SECTOR=supermarket bun run build
node scripts/build-sector.mjs electrical_hardware

# 4) بناء كل الـ13 (اختياري، ثقيل)
node scripts/build-sector.mjs all
```

**تحذير:** `scripts/build-sector.mjs` يكتب إلى `dist-sectors/<sector>/` (غير موجود حاليًا — أي لا دليل على أنه بُني أو فُحص). والبناء العادي يشغّل `privateCoreBuilder` عند `closeBundle`، فراقب أي كتابة خارج `dist`.

---

## 7) الفجوات المعروفة المرتبطة بهذا الملف

1. ✅ **أُصلح (2026-12-13):** البيع السريع صار عقدين صريحين (`source` ⇒ صنف حقيقي، وغائبه ⇒ خدمة معلَّمة). أُزيل `stock: 999`. المتبقي: 9 مواقع تحتاج كتالوج/BOM + تقارير الهامش. `docs/reports/branch-and-quick-item-fixes.md`.
2. ✅ **أُصلح (2026-12-13):** تقفيل الطاولة وQR وB2B تمرّر `branchId` للفحص والفاتورة، و`deductProductStock` صارت تخصم من رصيد الفرع المستهدف لا من `product.stock`. تغطية: `tests/branch-scope.test.ts` 6/6.
3. ✅ **أُصلح (2026-12-13 — المرحلة الرابعة):** عزل بيانات البناء ومساحات القطاعات في `vite.config.ts` (`hesbaSectorBuildIsolationPlugin`) + حماية `pickInitialSeedProduct` في `initialData.ts`.
4. ✅ **أُصلح (2026-12-13 — المرحلة الرابعة):** ربط `getActiveSectorsCatalog()` و`getPinnedBuildSectorId()` في `DeviceSetupWizardModal.tsx` و`CloudAndBackupModal.tsx` و`MenuPhotoImportModal.tsx`.
5. **`sellingEngine` تجريد ميت** — `manifests.ts:62` بلا قارئ.
6. **5 مساحات أغلفة + 3 مسارات مزدوجة** — الجدول أعلاه و`PosView.tsx:1930-1933`.
7. **`product.stock` مزدوج الدلالة** — مع فرع = رصيد الفرع، بدونه = مجموع الفروع (`inventoryService.ts:260-295`). لم يُصلح جذريًا.
8. ✅ **أُصلح (2026-12-13 — A2):** مسار الجملة B2B في `App.tsx` أصبح يمر عبر `commitOrderStockDeduction` الذرّي مع `releaseReservedInvoiceNumber` عند الفشل.

---

## 8) ما تغيّر في مراجعة 2026-12-12

- تصحيح ادعاء «عزل البيانات وإخفاء المحوّل» إلى ⛔ مع الدليل.
- تصحيح ادعاء «title/icon لكل قطاع» إلى ⛔.
- إخراج `handleAddQuickItemToCart` من قائمة «النواة» وتوثيق أنه ثغرة مخزون/تكلفة.
- تصحيح ادعاء «48px» و«3 بروفايلات مكتملة» إلى الحالة الفعلية.
- إضافة `tests/sectors-isolation.test.ts` وتضمينه (مع `phase7` و`sectors-phase4` و`ledger-chain-phase4`) في `bun run test`.
- تصحيح أوامر التحقق: إزالة `npx eslint .` كبوابة، وإضافة تحذير البناء.

---

## 9) ما تغيّر في جولة 2026-12-13 (B + A1)

- **B:** `getAvailableStockForBranch` مرجعًا واحدًا للرصيد؛ `deductProductStock` تخصم من رصيد الفرع؛ `branchId` في تقفيل الطاولة وQR وB2B (فحصًا وفاتورة).
- **A1:** عقد بيع سريع صريح (`src/types/QuickItem.ts` + `quickItemService.ts`)، إزالة `stock: 999`، ربط قص الكابل/السيريال/التجاري العام بأصناف حقيقية، وسطر خدمة معلَّم لما لا صنف له.
- **اختبارات:** `tests/branch-scope.test.ts` 6/6، `tests/quick-item.test.ts` 7/7، وكامل `bun run test` أخضر.
- **لم يُختبر:** أي تدفق React تفاعلي، ولا `bun run build`، ولا بيانات فروع متعددة حقيقية. التفاصيل والحدود: `docs/reports/branch-and-quick-item-fixes.md`.

---

## 10) ما تغيّر في جولة 2026-12-13 (المرحلة الرابعة — التحسينات)

- **عزل البناء الفعلي (`vite.config.ts` + `initialData.ts`):** إضافة `hesbaSectorBuildIsolationPlugin` لتفريغ بذور ومساحات القطاعات غير المثبَّتة على مستوى Rollup عند بناء `VITE_SECTOR=<id>` وتحديث عنوان الصفحة والوصف ولون السمة تلقائيًا، وحماية `INITIAL_ORDERS`/`INITIAL_TABLES` عبر `pickInitialSeedProduct()`.
- **قفل اختيار النشاط (`CloudAndBackupModal.tsx` + `MenuPhotoImportModal.tsx` + `DeviceSetupWizardModal.tsx`):** استخدام `getActiveSectorsCatalog()` وتعطيل التبديل عند `VITE_SECTOR`.
- **تحسينات الكاشير (`PosView.tsx` + `ElectricalPosWorkspace.tsx`):** إيقاف `hasSpecialSectorHub` المكرر، تخصيص `cartNoteQuickTags` لكل الـ13 قطاعًا، وإضافة محدد السيريال والضمان التفاعلي للأصناف المسلسلة في الكهرباء باستخدام عقد `QuickItemInput` (`source`).
- **إصلاح `package.json` (`lint`):** تعديل `eslint src` إلى `eslint .` ليعمل مع ESLint 10 وإعدادات `eslint.config.mjs`.

---

## 11) ما تغيّر في جولة 2026-12-13 (A2)

- **السيريالات وذرّية B2B:** استهلاك واسترداد `product.serialNumbers` عبر `inventoryService.ts` وفصل سطور السيريالات في السلة (`Invoice.ts`/`posService.ts`)، وتحويل `handleRecordWholesaleInvoice` (`App.tsx`) للالتزام الذرّي عبر `commitOrderStockDeduction`.
- **ربط لوحات القطاعات بالكتالوج:** ربط `PatisseriePosWorkspace`, `PatisserieStudioHub`, `HardwareElectricalPanel`, `ProducePanel`, `PerfumeryPanel` بعقد `QuickItemInput.source` مع إبقاء التحصيل المالي والبنود اليدوية غير المسجلة كأسطر خدمة صريحة.
- **تنبيه هامش التكلفة وبذور الخدمات:** تفعيل `hasUnknownOrderCost` في `ReportsView.tsx` و`ReportsPanel.tsx`، واستبدال `stock: 999` في بذور خدمات الجيم والصالون والمكتبة بـ `trackStock: false, stock: 0` مع حماية كل بوابات الواجهة والمخزون.
- **التحقق:** `bun x tsc --noEmit` (`EXIT=0`) و`bun run test` (أخضر بالكامل: `inventory core: 15/15`, `quick item: 9/9`, `sector isolation: 11/11`). **لم يُختبر** تفاعليًا في المتصفح أو على أجهزة الكاشير الفعلية.
