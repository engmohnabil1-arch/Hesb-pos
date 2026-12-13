# تقرير إصلاح الفرع والبيع السريع (B + A1)

> **تاريخ:** 2026-12-13 · **الفرع:** `main` · **الحالة:** تم التنفيذ والاختبار الآلي — **لم يُختبر تفاعليًا في المتصفح**، ولم يُبنَ `dist`.
>
> هذا الملف هو سجل «ما تم / ما لم يُختبر / ما يجب أن يُعمل» حسب طلب المالك. لا يُغني عن مراجعة الكود.

---

## 1) النطاق المعتمد

وافق المالك على:

- **B** — توحيد `branchId` في كل مسارات التقفيل، وإصلاح خصم المخزون الذي كان يكتب رصيد فرع في فرع آخر، وضم مسار B2B.
- **A1** — عقد بيع سريع صريح (صنف حقيقي مقابل خدمة)، وإلغاء المنتج الوهمي `stock: 999`، وربط 4 مواقع بأصناف كتالوج حقيقية.
- **A2 مؤجّلة** — ربط الباتيسري/الخضار/عدة الكهرباء بالكتالوج أو BOM، وتقارير الهامش.

---

## 2) ما تم تنفيذه — B (الفرع)

| # | الملف | التغيير |
|---|---|---|
| B1 | `src/services/inventoryService.ts:466` | إضافة `getAvailableStockForBranch(product, branchId?)`: منتج له `branchStocks` يُقرأ من فرعه؛ الفرع الغائب = **صفر**؛ منتج بلا خرائط فروع (بيانات قديمة) = `product.stock`. |
| B2 | `src/services/inventoryService.ts:491` | `validateOrderStockAvailability` تستخدم الدالة الجديدة بدل `branchEntry ? … : product.stock`. |
| B3 | `src/services/inventoryService.ts:781-800` | `deductProductStock` تخصم من **رصيد الفرع المستهدف** ثم تكتب فيه، بدل `product.stock` (رصيد آخر فرع تداول). هذا كان يفسد أرصدة الفروع عند البيع/الهالك/B2B. |
| B4 | `src/App.tsx:4700-4705` | فحص تقفيل الطاولة أصبح `branchId: activeBranch.id` (التمرير عند 4705). |
| B5 | `src/App.tsx:4713-4719` | فاتورة تقفيل الطاولة تحمل `branchId`. |
| B6 | `src/App.tsx:7414-7423` | فحص طلب QR أصبح بالفرع. |
| B7 | `src/App.tsx:7422-7432` | فاتورة QR تحمل `branchId` (مع إبقاء `branchName` من الطلب). |
| B8 | `src/App.tsx:5389-5397` | B2B: الفحص عبر `getAvailableStockForBranch` بدل `matchedProd.stock`. |
| B9 | `src/App.tsx:5446-5454` | فاتورة B2B تحمل `branchId`. |

**لماذا:** `updateProductBranchEntry` يجعل `product.stock` = رصيد الفرع الذي تداول أخيرًا (`inventoryService.ts:260-266`)، بينما بدون فرع يجعله مجموع الفروع (`:269-295`). أي قارئ لـ`product.stock` كان يقرأ رقمًا مختلف الدلالة. والأسوأ: `deductProductStock` كانت تطرح من `product.stock` ثم تكتب الناتج في فرع آخر — مثال: ب1=5، ب2=40، `stock`=40 → صرف 2 من ب1 يجعل ب1=38.

---

## 3) ما تم تنفيذه — A1 (البيع السريع)

| # | الملف | التغيير |
|---|---|---|
| A1 | `src/types/QuickItem.ts` (جديد) | عقد `QuickItemInput`: `source?` موجود ⇒ صنف كتالوج؛ غائب ⇒ خدمة صريحة. |
| A2 | `src/types/Product.ts:128-136` | `costSource` يقبل `'service_line'`، و`trackStock?: boolean`. |
| A3 | `src/types/Invoice.ts:170-172` | `CartItem.isService?: boolean`. |
| A4 | `src/services/posService.ts:239-245,300` | `addItemToCart` يتجاوز بوابة المخزون فقط عندما `trackStock === false` أو عندما يمرّر البيع السريع `skipStockCap` بعد فحص رصيد الفرع. |
| A5 | `src/services/quickItemService.ts` (جديد) | `addQuickItemToCart` دالة نقية: تتحقق من الصنف والكمية ورصيد الفرع، وتعيد السلة الجديدة أو خطأ صريحًا. لا `stock: 999`، ولا `price` ميت. |
| A6 | `src/components/PosView.tsx:1305-1321` | المعالج يستخدم الدالة النقية، ويعرض الخطأ في شريط تنبيه (لا فشل صامت). |
| A7 | `src/components/PosView.tsx:2239-2257` | شريط خطأ البيع السريع (خلفية error-container + زر إغلاق). |
| A8 | `src/sectors/electrical_hardware/ElectricalPosWorkspace.tsx:123-149,237,474-484` | قص الكابل (زر الحاسبة + أزرار الأمتار) والسيريال: `source` مع الصنف الحقيقي. الكمية بوحدة المخزون (متر/100 = لفة). |
| A9 | `src/components/GeneralCommercialPanel.tsx:36-42` | أول 6 أصناف: `source` بالصنف الحقيقي بدل سطر خدمة. |
| A10 | أنواع المسارات | توسيع نوع `onAddQuickItemToCart` إلى `QuickItemInput` في: `ElectricalPosWorkspace`, `GeneralCommercialPanel`, `GeneralCommercialHub`, `GeneralCommercialPosWorkspace`. |

**السلوك الآن:**

- **صنف حقيقي:** يمر بنفس فحص/خصم الفاتورة، ويحمل تكلفته الفعلية → COGS صحيح، والمخزون ينقص على الفرع.
- **خدمة/تصنيع:** `trackStock: false`, `stock: 0`, `cost: 0`, `costEstimated: true`, `isService: true` → لا حركة مخزون، ولا هامش مخترع.
- **صنف مصدر غير موجود / كمية > المتاح:** خطأ ظاهر في شريط التنبيه، والسلة لا تتغير.

### المواقع الـ25 للبيع السريع بعد التغيير

| التصنيف | العدد | المواقع |
|---|---|---|
| **صنف حقيقي (A1)** | 4 | كهرباء: قص ×2 + سيريال ×1 (`ElectricalPosWorkspace`)، تجاري عام ×1 (`GeneralCommercialPanel:42`) |
| **خدمة صريحة — صحيحة** | 12 | جيم 3، صالون 2، عطور 2، مكتبة 3، باتيسري تحصيل عربون/متبقي 2 |
| **تحتاج كتالوج/BOM (A2)** | 9 | عدة كهرباء 1 (اسم حر)، خضار 1 (أسماء لا تطابق البذور)، باتيسري 7 (علب/سبوع/موسم/جيلاتو/تدوير) |

> ملاحظة: `PatisserieStudioHub` فيه 8 مواقع + `PatisseriePosWorkspace` موقع = 9، منها 2 تحصيل مالي (خدمة مشروعة) و7 تصنيع.

---

## 4) ما تم اختباره فعليًا

| الأمر | النتيجة | التاريخ |
|---|---|---|
| `bun x tsc --noEmit` | EXIT=0 | 2026-12-13 |
| `bun tests/branch-scope.test.ts` | 6/6 | 2026-12-13 |
| `bun tests/quick-item.test.ts` | 7/7 | 2026-12-13 |
| `bun run test` (كامل) | كل المجموعات خضراء | 2026-12-13 |

**أهم ما يثبته الاختبار:**

1. `deductProductStock` في ب1 لا يكتب 38 في ب1 (كان يفعل) — بل 3، ويترك ب2=40.
2. `validateOrderStockAvailability` يمنع 10 من ب1 (رصيدها 5) ويسمح من ب2 (40)، ويحافظ على سلوك البيانات القديمة بلا خرائط فروع.
3. فاتورة `buildCompletedInvoice({branchId:'b2'})` تحمل `branchId`.
4. قص 10 متر من لفة 45: السطر 0.1 لفة بسعر 1650/لفة، المخزون 44.9، COGS = 142.
5. بيع 50 لفة من 45 يُرفض برسالة، وصنف مصدر مجهول يُرفض (`unknown_product`) ولا يتحول لخدمة.
6. سطر الخدمة: `isService`, `trackStock:false`, `stock:0`, `cost:0`, COGS=0، ولا يحرّك المخزون.
7. فرع b2 رصيده 40 و`product.stock=0` (رقم فرع آخر): بيع 10 لفات من b2 ينجح ويخصم من b2 فقط (30)، مع أن سقف `addItemToCart` العام 0 — لأن البيع السريع يفحص رصيد الفرع ويتجاوز السقف العام صراحةً (`skipStockCap`).
8. حارس مصدري: كل `validateOrderStockAvailability` و`buildCompletedInvoice` في `App.tsx` يحمل `branchId`.

**حدود الاختبار:** `tests/branch-scope.test.ts:114-130` حارس **نصي** على `App.tsx`، يثبت وجود `branchId` في الكود لا سلوك الواجهة.

---

## 5) ما لم يُختبر (مهم)

| البند | الحالة |
|---|---|
| تقفيل طاولة فعلي من الواجهة (React) | **لم يُختبر** — لا E2E في المستودع |
| طلب QR فعلي من شاشة الضيف | **لم يُختبر** |
| إضافة قص كابل/سيريال من شاشة الكهرباء | **لم يُختبر** تفاعليًا (اختبار الدالة فقط) |
| بيع B2B من واجهة الجملة | **لم يُختبر** |
| `bun run build` / بناء قطاع | **لم يُشغَّل** — `dist/` ما زال قديمًا، و`dist-sectors/` غير موجود |
| أكثر من فرع ببيانات حقيقية | **لم يُختبر** — لا توجد بيانات فروع متعددة في المستودع |
| طباعة إيصال فيه سطر خدمة (وحدة «خدمة») | **لم يُختبر** |
| ثبات حارس `phase7` | فشل **مرة واحدة** في تشغيل كامل، ثم نجح في 7 تشغيلات متتالية (5 منفردة + 2 كامل). الاشتباه: تأكيد عدم تصادم `shortId` عشوائي (~0.57% لكل تشغيل لـ5000 معرّف) وليس له علاقة بهذه الجولة. **لم يُصلح**. |

---

## 6) ما يجب أن يُعمل (مؤجّل — A2 وما بعده)

1. **عدة الكهرباء** (`HardwareElectricalPanel.tsx:146`): اسم السلك حقل حر (`:48-53`)؛ يجب تحويله لقائمة أصناف من الكتالوج مع خيار «غير مسجل = خدمة». حالته الآن: سطر خدمة (لا يخصم مخزونًا).
2. **الخضار** (`ProducePanel.tsx:271`): أسماء اللوحة لا تطابق أسماء البذور؛ يحتاج خريطة `productId` صريحة.
3. **الباتيسري/المخبوزات (7 مواقع)**: التصحيح الحقيقي BOM (دقيق/سكر/زبدة/كريمة حسب الوصفة) وليس صنفًا واحدًا. علب «شرقي مشكل» و«سبوع» و«موسم» تحتاج خصم مكونات متعددة.
4. **تقارير الهامش**: `hasUnknownOrderCost` موجود (`accountingEngine.ts:37-46`) و**لا مستهلك له**. يجب إظهار تحذير «تكلفة غير معروفة/سطر خدمة» أو استثناء سطور الخدمة من هامش المنتجات.
5. **السيريالات**: بيع السيريال يخصم المخزون الآن، لكن `product.serialNumbers` لا يُحدَّث (لا إزالة للسيريال المباع). يحتاج دعمًا في `inventoryService`.
6. **دلالة `product.stock` المزدوجة**: مع فرع = رصيد الفرع، بدونه = مجموع الفروع (`inventoryService.ts:260-295`). إصلاح جذري (فصل `companyStock` عن `branchStocks`) يحتاج قرارًا وترحيلًا.
7. **B2B غير ذرّي**: الخصم يحدث قبل بناء الفاتورة/حفظها (`App.tsx:5396-5467`)، بلا rollback عند فشل الحفظ — يختلف عن `commitOrderStockDeduction` الذرّي.
8. **`CartItem.price` الميت**: أُزيل من مسار البيع السريع، لكنه غير معرّف أصلًا في `Invoice.ts:157-173`؛ لا مستهلك.
9. **بذور الخدمات ما زالت `stock: 999`**: `gym_fitness/seedData.ts` (6)، `beauty_salon/seedData.ts` (15)، `bookstore_stationary/seedData.ts` (1) — لم تُمس في A1، وهي مسارات منتجات عادية لا البيع السريع. الحل الصحيح `trackStock: false` لهذه الأصناف عند توحيد بيانات الخدمات.
10. **استيراد المنيو** (`AggregatorImportModal.tsx:154`, `dataImportExport.ts:310,325`) يعطي `stock: 999` افتراضيًا — سلوك مقصود لتجنّب منع البيع قبل الجرد، لكنه يعني عدم تتبّع مخزون؛ يحتاج قرارًا.

---

## 7) إعادة التحقق

```bash
bun x tsc --noEmit
bun tests/branch-scope.test.ts
bun tests/quick-item.test.ts
bun run test
```

---

## 8) الملفات المتغيرة في هذه الجولة

- `src/services/inventoryService.ts`
- `src/services/posService.ts`
- `src/services/quickItemService.ts` (جديد)
- `src/types/QuickItem.ts` (جديد)
- `src/types/Product.ts`
- `src/types/Invoice.ts`
- `src/types/index.ts`
- `src/App.tsx`
- `src/components/PosView.tsx`
- `src/components/GeneralCommercialPanel.tsx`
- `src/components/GeneralCommercialHub.tsx`
- `src/sectors/general_commercial/GeneralCommercialPosWorkspace.tsx`
- `src/sectors/electrical_hardware/ElectricalPosWorkspace.tsx`
- `tests/branch-scope.test.ts` (جديد)
- `tests/quick-item.test.ts` (جديد)
- `tests/phase7-split-guard.test.ts`
- `package.json`

---

## 9) استكمال A2 (2026-12-13)

### ما تم تنفيذه في A2

1. **تتبع السيريال (`serialNumber`) في السلة والمخزون:**
   - إضافة `serialNumber?: string` إلى `CartItem` وتضمينه في `getCartItemLineKey` (`src/types/Invoice.ts`) حتى لا تندمج سطور السيريالات المختلفة.
   - تمرير `source.serialNumber` عبر `posService.ts` و`quickItemService.ts`.
   - في `src/services/inventoryService.ts`: `commitOrderStockDeduction` يزيل السيريالات المباعة من `product.serialNumbers` ويعيد المحرّرة عند تعديل الفاتورة، و`restoreStockFromRefund` يعيدها عند الاسترجاع للمخزن.
2. **جعل مسار الجملة B2B ذرّيًا مع خصم المخزون:**
   - في `src/App.tsx` (`handleRecordWholesaleInvoice`): التحقق من الرصيد بـ`getAvailableStockForBranch`، وبناء `b2bOrder` مع تمييز البند اليدوي غير المسجل بـ`trackStock: false, costEstimated: true, costSource: 'service_line', isService: true`، وتنفيذ `commitOrderStockDeduction` قبل تحديث الحالة أو حفظ الفاتورة (مع استدعاء `releaseReservedInvoiceNumber` عند الفشل).
3. **ربط لوحات القطاعات السريعة بالكتالوج عبر `QuickItemInput.source`:**
   - `PatisseriePosWorkspace.tsx` و`PatisserieStudioHub.tsx`: ربط الأصناف الموزونة، العلب المشكّلة، التدوير، الكحك الموسمي، والجيلاتو بأصناف الكتالوج مع إبقاء تحصيل العربون والمتبقي والسبوع اليدوي كأسطر خدمة صريحة.
   - `HardwareElectricalPanel.tsx`: تحويل اختيار السلك لقائمة أصناف الكتالوج مع تحويل اللفة `100` متر وخيار «غير مسجل (خدمة)».
   - `ProducePanel.tsx`: مطابقة الأصناف مع الكتالوج عبر `matchedCatalogProduct` مع خيار السطر اليدوي.
   - `PerfumeryPanel.tsx`: ربط الخلطات وإعادة التعبئة بصنف الزيت الخام (`PRF-OIL-GRAM`) بخصم الجرامات الفعلية.
4. **تنبيه دقة هامش الربح (`hasUnknownOrderCost`):**
   - في `ReportsView.tsx` و`ReportsPanel.tsx`: حساب `unknownCostOrdersCount` عبر `hasUnknownOrderCost` وإظهار شريط تنبيه أصفر عند وجود فواتير فيها خدمات أو تكلفة غير مسجلة، مع وسم الفاتورة بشارة «تكلفة تقديرية» في جدول الفواتير.
5. **استبدال `stock: 999` في بذور الخدمات بـ `trackStock: false, stock: 0`:**
   - تحديث `src/sectors/gym_fitness/seedData.ts` (`gym-1`..`gym-6`) و`src/sectors/beauty_salon/seedData.ts` (`sln-m1`..`sln-m7`, `sln-w1`..`sln-w8`) و`src/sectors/bookstore_stationary/seedData.ts` (`book-2`).
   - حماية جميع بوابات الواجهة والمحركات (`PosView`, `ProductGrid`, `InventoryTable`, `InventoryView`, `DashboardView`, `SmartQrMenuModal`, `PartialRefundModal`, `App.tsx`, `businessAdvisorEngine`, `advancedAnalyticsEngine`, `inventoryService`) كي لا تعامل الخدمات (`trackStock === false`) كأصناف نافدة.

### ما تم التحقق منه آليًا في A2

- `bun x tsc --noEmit` → `EXIT=0`
- `bun run test` → كل المجموعات خضراء (`inventory core: 15/15`, `quick item: 9/9`, `branch scope: 6/6`, `sector isolation: 11/11`)

### ما لم يُختبر أو ما زال مؤجلًا

- **لم يُختبر في المتصفح/الميدان:** التجربة التفاعلية في واجهات الباتيسري والكهرباء والخضار والعطور والجملة B2B والتقارير، ولا شاشات التاتش والطابعة الحرارية وقارئ الباركود.
- **مؤجل لمرحلة لاحقة:** تفكيك BOM متعدد المكونات لعلب الباتيسري المركّبة، وقرار استيراد المنيو (`AggregatorImportModal`/`dataImportExport`)، والإصلاحات الأمنية للسيرفر (`C + E` في `docs/deep-analysis-2026-12-12.md`) التي لم يُعرض لها تنفيذ بعد.

