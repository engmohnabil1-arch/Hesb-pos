# مراجعة الفلوس للواجهات الجديدة (T13)

> التاريخ: 2026-12-11 · النطاق: ملفات شاشة الكاشير الجديدة (T5)، شاشة المخزون الجديدة (T6)، ومداخل الربط المالية الحالية المرتبطة بها. لم يتم إصلاح أي كود ضمن هذه المهمة.
> الخلاصة (محدّثة 2026-12-11): **أُصلح F-01** — `CartPanel` الآن يستخدم `multiplyMoney(getCartItemUnitPrice(item), quantity)` من `src/utils/money.ts` بدل الضرب المباشر. مراجعة T5b الجديدة: صفر حساب مالي (السعر يُعرض/يُفرز/يُسلَّم كما ورد). باقي الملفات تعرض قيمًا محسوبة من الأعلى أو تصنف حالة مخزون للعرض فقط.
> لم يتم تشغيل اختبارات مالية جديدة هنا؛ الأدلة سطرية من الكود الحالي وملف الاختبارات الموجود `tests/financial-core.test.ts`.

## 1) جدول النتائج

| # | الملف | السطر | المشكلة | الأثر بالجنيه | الإصلاح المطلوب | من ينفّذه |
|---|---|---:|---|---|---|---|
| F-01 | `src/components/pos/screens/CartPanel.tsx` | 53–54 | إجمالي السطر يُحسب `unitPrice * item.quantity` ثم يُنسَّق بـ `toFixed(2)` عند غياب `formatMoney`. يتجاوز `multiplyMoney` الحالي في `src/utils/money.ts` (سطر 74) الذي يحوّل إلى سنتات قبل الضرب ثم يقرّب. | فرق عرض بحدود قرش في حالات كمية × سعر عشري، وقد يظهر مبلغ سطر لا يطابق مجموع الأسطر بمحرك المال. لا يغيّر إجمالي الفاتورة النهائي لأن `TotalsPanel` يعرض قيمة من الأعلى. **الحالة: أُصلح 2026-12-11** — `CartPanel.tsx:53` الآن `multiplyMoney(unitPrice, item.quantity)` حيث `unitPrice` من `getCartItemUnitPrice(item)`، والعرض الاحتياطي عبر `roundMoney(...).toFixed(2)`. | عند ربط CartPanel فعليًا: `multiplyMoney(getCartItemUnitPrice(item), item.quantity)` ثم `formatMoney/formatCurrency` الحاليان. لا تغيير في `TotalsPanel` أو `calculateInvoiceTotals`. | البنّاء (T5 ربط) |
| F-02 | `src/components/pos/screens/TotalsPanel.tsx` | 14–44 | **ليست مشكلة.** يعرض props فقط ولا يجمع ولا يضرب ولا يقرّب. | لا أثر. | لا إجراء. | — |
| F-03 | `src/components/pos/screens/ProductTileGrid.tsx` | — | **ليست مشكلة مالية.** يعرض السعر والمخزون كما هما؛ البحث/الفلترة للعرض فقط. | لا أثر. | لا إجراء. | — |
| F-04 | `src/components/inventory/screens/InventoryTable.tsx` | `getInventoryStatus` | **ليست خصم مخزون.** مقارنة `stock` والحد الأدنى وتاريخ الانتهاء للعرض فقط. | لا أثر بالجنيه. | لا إجراء مالي. | — |
| F-05 | `src/components/inventory/screens/InventoryProductDialog.tsx` | 86 | **ليست مشكلة حساب.** الحقول نصية وتُسلَّم عبر `onSave(draft)`. لا تحويل مالي ولا خصم داخل الحوار. | لا أثر داخل الواجهة. | عند الربط: الشاشة الأم تحوّل بالطريقة الحالية وتمر عبر محرك المال. | الشاشة الأم عند الربط |
| F-06 | `src/components/reports/ReportsPanel.tsx` | 27–29 | **ليست مشكلة تجميع.** `totalSales/ordersCount/averageTicket` تُعرض كـ props، ولا قسمة متوسط داخل المكوّن. | لا أثر. | لا إجراء. | — |
| F-07 | `src/components/kds/KdsBoard.tsx` | — | **ليست مشكلة مالية.** زمن الانتظار للعرض والتصنيف اللوني فقط. | لا أثر. | لا إجراء. | — |
| F-08 | `src/components/settings/SettingsPanel.tsx` + ربط `PermissionsView` | — | **ليست مشكلة ضريبة.** النسبة والرقم الضريبي للعرض فقط من `currentSetup`/`draftReceipt`. | لا أثر. | لا إجراء. | — |

## 2) حالات حافة تم فحصها سطريًا

- **كمية 0/سالبة:** منطق الكمية في الشاشة الأم الحالية. عند الربط يجب ألا تعرض الواجهة رقمًا سالبًا.
- **خصم > 100%:** لا يحسب في `TotalsPanel`؛ الحد يبقى في `calculateInvoiceTotals` الحالي (`Math.min(100, …)`).
- **ضريبة على الخصم أو العكس:** الترتيب محسوب في `calculateInvoiceTotals` الحالي (خصم ثم خدمة ثم ضريبة مع أوضاع الشامل/المعفى).
- **تقريب السطر:** هذه هي F-01، ضرب float مباشر بدل سنتات.
- **خصم المخزون:** لا خصم في الواجهات الجديدة؛ يبقى في المسارات الحالية.
- **متوسط الفاتورة:** محسوب من الأعلى وليس بقسمة داخل مكوّن التقارير.

## 3) توصية التنفيذ

أُصلح F-01 في `CartPanel.tsx` كما هو موثق في الجدول. لا تغيير في `calculateInvoiceTotals` أو `taxAndEInvoicingEngine` أو `money.ts`. ما زال يلزم اختبار يدوي بسلة عشرية على جهاز حقيقي عند الربط.

## 4) حدود المراجعة

مراجعة سطرية فقط. لم يُشغَّل اختبار مالي حي ضمن هذه المهمة ولم تُصلَح أي أكواد.

## 5) تحديث T5b + إعادة تشغيل — 2026-12-11

| # | الملف | النتيجة |
|---|---|---|
| F-09 | `src/components/products/ProductCard.tsx` | يعرض `formatMoney(product.price)` كما ورد — لا ضرب/جمع/ضريبة |
| F-10 | `src/components/products/ProductCatalog.tsx` | فرز السعر ترتيب مقارنة للعرض فقط (`a.price - b.price`) — لا حساب مالي |
| F-11 | `src/components/products/ProductFormDialog.tsx` | حقل رقم يُسلَّم `onSave(draft, editingId)` كما كُتب — التحويل المالي عند الشاشة الأم |
| F-12 | `src/components/products/ProductFilters.tsx` + `CategoryChips.tsx` | بحث/فلتر عرض فقط — صفر أرقام مالية |

أدلة التشغيل الفعلية (2026-12-11): `financial-core 45/45` · `security-credentials 16/16` · `utility-core 14/14` · `inventory-core 13/13` — كلها خضراء بعد إصلاح F-01 وإضافة T5b. `bun x tsc --noEmit` EXIT=0.
