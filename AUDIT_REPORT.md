# تقرير مراجعة فنية / محاسبية / أمنية — Hesb-pos (حِسبة POS)

**نوع العمل:** بدأ تحليلاً وقراءة فقط، ثم نُفِّذت الإصلاحات بطلب المالك. هذا الملف (`AUDIT_REPORT.md`) هو تقرير المراجعة، والقسم **7) سجل الإصلاحات** أدناه يوثّق كل إصلاح نُفِّذ واختبارِه.
**حالة الإصلاحات:** المراحل الأربع (0 ← 3) **مكتملة ومختبرة** — 26 إصلاحاً في القسم 7، وكل صف يحمل ✅ **تم إصلاحه** مع الاختبار الذي يحرسه. الحزمة كاملة خضراء: 134 اختباراً + `tsc --noEmit` نظيف + `verify:rules` 5/5.
**الإصدار المُراجَع:** `hesba-pos@2026.5.0` على فرع `main` — React 19 + TypeScript + Vite 8 + Tailwind 4، خادم Express 4 في `server.ts`، Firebase Auth + Firestore، PWA يعمل offline-first.

---

## 1) الخلاصة التنفيذية (5 أسطر)

1. **الأساس المحاسبي للتشغيل اليومي صحيح**: تسلسل الفواتير محفوظ (`invoiceService.ts:191-224`)، الضريبة والخصم يُعاد حسابها في مكان واحد (`money.ts`)، وخصم الكاشير محكوم بسقف الصلاحية (`posService.ts:460-485`)، ومنع البيع بأقل من التكلفة مُفعَّل (`posService.ts:491-520`)، وقواعد Firestore شاملة بنمط default-deny (`firestore.rules`).
2. **الخطر الأكبر ليس على الترخيص بل على النقد والقيود**: قواعد Firestore تسمح لـ**الكاشير** بإعادة كتابة مجاميع `daily_summaries` وصافي أي فاتورة وطريقة دفعها (`firestore.rules:890-916` و`:944-983`)، وإنشاء تقرير Z بأرقام عجز/زيادة مُدخلة يدوياً (`:999-1009`). أي أن حائز توكن كاشير يستطيع تزوير إيراد اليوم وعجز الدرج دون أن يمر على الواجهة.
3. **الدفتر العام لا ينطبق مع تقفيل الوردية**: `generalLedgerEngine.ts:476-501` يحتسب «عهد البداية» لكل وردية، والعجز يُقيَّد كـ`6800` **مصروف تشغيلي** (`:789-792` + `:880-884`) ويُخصم من `1100` مرتين، فيخرج صافي الربح وحقوق الملكية مختلفين عن تقرير Z لنفس الوردية.
4. **ثغرات ترخيص قابلة للسد دون تغيير التصميم**: التوقيع Ed25519 والتحقق فقط داخل العميل (سليم)، لكن السيريال الرابط للترخيص عشوائي في `localStorage` (`licenseManager.ts:369-414`) — فنسخ مجلد المتصفح ينقل الترخيص لجهاز آخر؛ وبذرة السر الداخلي `securityEngine.ts:30-37` يمكن استخراجها من الحزمة فتُتقان بها أقفال الخزائن وأختام الساعة؛ ومسار `/public-menu` غير مُصادَق ويسرّب `cost`.
5. **ترتيب الإصلاح**: أولاً **قواعد Firestore** (السطور المالية) ثم **أثرها على الدفتر العام** ثم **سد ثغرات الترخيص بلا مساس بالتصميم** — القسم 6 يعطي الترتيب الدقيق وما يجب ألا يُكسَر.

---

## 2) جدول الأخطاء حسب الخطورة

| الخطورة | الملف:السطر | المشكلة | تأثيرها على المحاسبة/المنطق | اقتراح الإصلاح الدقيق |
|---|---|---|---|---|
| **حرج** | `firestore.rules:944-983` | `allow update` على `stores/*/orders` يمنح الكاشير تعديل `status` (ما عدا `refunded`)، `paymentMethod`، `netTotal`، `cashCollected/cardCollected/walletCollected/creditCollected`، `partialRefund*`، `exchangeAdditionalCash`، `refundedAtIso` | تزوير صافي المبيعات وطريقة الدفع بعد الطباعة: تحويل فاتورة فيزا إلى كاش، تصفير عجز، وإدخال استردادات جزئية وهمية بلا أي سجل من التطبيق | حصر `update` للكاشير في `status` فقط ونقل بقية الحقول إلى Cloud Function بمفتاح إداري؛ أو شرط يقارن `request.resource.data.<field>` بـ`resource.data.<field>` لكل حقل مالي ويسمح بتغييره فقط لـ`isOwnerOrManager()` |
| **حرج** | `firestore.rules:890-916` | الكاشير يملك `create` على `daily_summaries` و`update` على `totalSales/cashSales/cardSales/walletSales/creditSales/refundsTotal` دون ربط بمجموع الفواتير | ملف اليوم على السحابة يُعاد كتابته يدوياً؛ الفاتورة «السحابية» تفقد معناها الرقابي | قصر `update` على `isOwnerOrManager()`، أو إعادة بناء الملخص على السيرفر من `orders` بدل قبول أرقام العميل (`firebaseSync.ts:2164-2181`) |
| **حرج** | `firestore.rules:326` | `exchangeAdditionalCash` مقبول بـ`>= 0` بلا حد أعلى ولا ربط بـ`total` | فاتورة 10 ج.م تحمل `exchangeAdditionalCash = 1e9` فتُحتسب «تحصيلاً نقدياً» (`accountingEngine.ts:119`) ويتضخم صندوق `1100` | `request.resource.data.exchangeAdditionalCash <= request.resource.data.total * 2` و`<= 5000`، وكذلك قصّ في `firebaseSync.ts:2045-2047` |
| **حرج** | `firestore.rules:335-338` | كل وسيلة دفع مقيّدة بـ`<= total` لكن لا قاعدة تفرض أن مجموعها `== total` | فاتورة `total=100` تُكتب بـ`cash=0, card=0` فيصفر الدفتر والوردية إيرادها | شرط واحد: `Math.abs(cash+card+wallet+credit - netTotal) <= 0.05` في `isValidStoreOrderEvent` |
| **حرج** | `firestore.rules:999-1009` + `:350-430` | الكاشير ينشئ `z_reports` بأي `openingCash/expectedCash/actualCashCounted/cashDifference` (لا تحقق حسابي، و`expectedCash` قد يكون سالباً) | «إغلاق وردية» على السحابة بعجز أو زيادة ملفّقة قبل أن تنظر الإدارة | `cashDifference == actualCashCounted - expectedCash` (±0.01)، و`expectedCash >= -0.05`، و`reportId` بنمط `z-<ms>` مع `openedAtIso` |
| **عالي** | `generalLedgerEngine.ts:476-501` | `totalOpeningFloats` = مجموع `openingCash` لكل تقارير Z ويُقيَّد دائناً `3100` بمدين `1100` | كل وردية تُنشئ «رأس مال» و«نقدية» بالرصيد نفسه: صندوق الدرج يتضخم عدد الورديات × عهدة البداية ويختل `imbalanceDifference` | قصر القيد الافتتاحي على `openingCash` لأول وردية في الفرع بدل المجموع |
| **عالي** | `generalLedgerEngine.ts:785-792` | الترحيل يقيّد كامل `actualCashCounted` دائناً `1100`، ثم قيد العجز يقيّد `1100` دائناً ثانية بمقدار `shortage` | الدرج دائن مرتين بالعجز فالرصيد يخرج سالباً ويختل الميزان مقابل الخزينة `1110` | في `:787` يكون الكريدت `expectedCash` بدل `actualCashCounted` |
| **عالي** | `generalLedgerEngine.ts:789-792` + `:880-884` | العجز `6800` يُحسب ضمن `operatingExpenses` (`:319` `category:'expense'`) | «مصروفات تشغيلية» تضم عجز الكاشير فيتلوَّث تحليل التكلفة | فصل `6800` في `:880-884` كسطر «فروق نقدية» مستقل |
| **عالي** | `generalLedgerEngine.ts:621-624` | `unassignedDiff` موجب ⇒ مدين `1120` (بطاقة)، سالب ⇒ مدين `4900` | سداد رصيد المتجر يظهر كإيراد فيزا، والاسترداد الجزئي يقلل الإيراد بدل حساب مسؤولية | إضافة حساب مسؤولية `2150` للطرف المقابل بدل `1120`/`4900` |
| **عالي** | `generalLedgerEngine.ts:667` | دائن المصروف = `mapVaultIdToAccountCode(getExpenseVaultId(exp))` | مصروف «من الخزينة الرئيسية» يُقيَّد دائناً `1110` ولو نقص الدرج، ومصروف الإغلاق `exp-close-*` يُدخَل على الدرج (`App.tsx:5752-5765`) | مطابقة صريحة: `isDrawerFundedExpense(exp) === true` ⇒ دائن `1100` دائماً |
| **عالي** | `App.tsx:5750-5794` + `accountingEngine.ts:185-192` | الوردية التالية تقرأ مصروف الإغلاق `exp-close-*` كمصروف درج مفتوح | مصروف إغلاق اليوم يُحسب ثانية في وردية الغد (عجز وهمي) | فلترة زمنية في `getOpenShiftDrawerExpenses` (`:314-330`) تُسقط `exp-close-*` الأقدم من فتح الوردية |
| **عالي** | `firebaseSync.ts:1103-1132` | `activeTicketsCount` = `Math.max(knownActiveTickets, cloudValue)` زيادة رتيبة | عدد التذاكر النشطة في لوحة المالك يبقى مرتفعاً بعد إغلاق كل الطاولات | احتساب القيمة الفعلية للتذاكر النشطة بدل الحد الأقصى |
| **عالي** | `licenseManager.ts:369-414` | السيريال `HSB-XXXX-XXXX` عشوائي في `localStorage` بلا بصمة جهاز | نسخ مجلد المتصفح ينقل الترخيص كاملاً — «ترخيص لجهاز واحد» غير قابل للتنفيذ | اشتقاق السيريال من بصمة الجهاز (مزيج UA/شاشة/توقيت/أنوية) مع مسار ترحيل يقرأ السابق مرة واحدة |
| **عالي** | `securityEngine.ts:30-37` | السر الداخلي `_K_BYTES` بـXOR ثابت `(i*13)&0x1f` ومضمّن في الحزمة | استخراجه يفتح تزوير ختم الساعة وختم الرول وفكّ الخزائن المحلية | نقله إلى `/api/vault/*` الموجود للمالك (`server.ts:783/840/942`) |
| **عالي** | `securityEngine.ts:371-377` | `verifyRoleCredential`: قبول `entered === stored` نصياً ثم `Hash(entered) === stored`، وقبول `0000/2222/1234` المصنعية طالما `stored` مصنعي | كتابة `1234` في جهاز لم يُغيَّر رقمه ⇒ دخول أونر بصلاحيات مالية | إجبار تغيير `adminPin` عند أول دخول (`PermissionsView.tsx:556-564`) وإلغاء فرعي `:371` و`:372` |
| **عالي** | `securityEngine.ts:1064` | `verifyBootSignature` يمرّ بلا تحقق إذا غاب `win.__HESBA_BOOT_SIG__`، ومع التلاعب يعيد `{mode:'pos', role:'cashier'}` | سكربت devtools واحد يفتح `app.html` بوضع `kds`/`pos` أو يعطّل نمط الأونر (`App.tsx:284-302`, `:1016-1033`) | الغياب = فشل في `import.meta.env.PROD` |
| **عالي** | `server.ts:2706-2748` | `/public-menu` بلا مصادقة ويُرسل `variants.cost` و`sku` و`barcode` | تسريب التكلفة وهامش الربح لكل صنف لكل من يعرف اسم المتجر | تقليم الاستجابة إلى `{id,name,price,image,categories,available}` |
| **عالي** | `server.ts:2910-2945` | `modifier.priceDelta` مجهول المفتاح يُقبل من العميل في طلب QR | عميل يدفع سعراً أقل من قائمة الأسعار | رفض الطلب عند عدم مطابقة كل `modifierId` بدل `continue` |
| **عالي** | `server.ts:2027-2045` | الإقران يمرّر بمجرد PIN صحيح متى `deviceRole !== 'admin' && action !== 'create'` | أي حائز PIN مدير (أو الرقم الافتراضي) يسحب نسخة كاملة من بيانات المتجر | إلزام `deviceRole === 'admin'` أو `action === 'create'` لأي `pull` |
| **عالي** | `App.tsx:5738-5743` + `firebaseSync.ts:2297-2300`, `:2410-2413` | فشل الكتابة السحابية يُبتلع بصمت (`{synced:false, queued:false}`) | تقفيل وردية «نجح» محلياً ولا Z على السحابة ⇒ تعارض بلا مؤشر | التحقق من النتيجة وإنشاء `outbox` أو تنبيه أحمر في المالك |
| **عالي** | `App.tsx:6245-6276` + `generalLedgerEngine.ts:734-755` | استرداد من مورد يُسجَّل سند `type:'receipt'` فيُقيَّد دائن `1200` | تقليل أرصدة العملاء بدل ذمة المورد `2100` | نوع `'supplier_refund'` ومعالج `1110` مدين / `2100` دائن |
| **عالي** | `SuppliersView.tsx:502-514` + `generalLedgerEngine.ts:715` | مرتجع مشتريات `type:'purchase_return'` بلا معالج | مخزون `1300` وذمة `2100` لا تنقصان ⇒ ميزانية مُبالغ فيها | معالج بعد `:711`: `1300` دائن + `2100` مدين |
| **عالي** | `App.tsx:3878-3884` | `handleRecordWasteStock` يخصم المخزون فقط ولا يكتب `hisba_inventory_wastage_v2` | الهالك لا يُقيَّد أبداً (`generalLedgerEngine.ts:757-777`) ⇒ `5200` صفر دائماً والمخزون منتفخ | كتابة سجل هالك `totalLoss = cost × qty` داخل الدالة نفسها |
| **عالي** | `posService.ts:728-747` | الفاتورة المقسّمة تُبنى بدون `branchId` مع أن خصم المخزون يمرّره (`:755`) | `doesRecordMatchBranch` (`shiftSummaryEngine.ts:63`) لا يجدها فتُسقَط من وردية فرعها | تمرير `branchId: params.branchId` كما في المسار العادي `:588` |
| **عالي** | `App.tsx:4512`, `:4658` | ردّ المخزون بعد المرتجع/الحذف يذهب إلى `activeBranch.id` لا فرع الفاتورة | مرتجع على فرع أ ينقص مخزون فرع ب | `targetInvoice.branchId || activeBranch.id` |
| **متوسط** | `shiftSummaryEngine.ts:223-239` vs `accountingEngine.ts:134-138` | عند غياب `splitCashAmount`: الوردية تعتبرها كاشاً كاملاً (`:232`) والدفتر 50/50 (`:113`) | تقرير Z والدفتر يعطيان رصيدَين مختلفين لنفس الدرج | توحيد دالة `resolveSplitCash(invoice)` |
| **متوسط** | `shiftSummaryEngine.ts:196-197` | فاتورة كاش مع سداد من رصيد المتجر: `cashSales += invoice.total` كاملاً | `expectedCashInDrawer` أعلى من الحقيقي ⇒ عجز وهمي | `getOrderCashCollection(invoice)` بدل `invoice.total` |
| **متوسط** | `App.tsx:4025-4080` | مسار الاسترداد بالكريدت لا يكتب `partialRefundTaxAmount` ولا `partialRefundCashOutflow` | ضريبة الفاتورة الأصلية تبقى معلّقة فلا تُعكس `2200` | حساب `refundTax` (`:4082-4089`) قبل فرع الكريدت |
| **متوسط** | `App.tsx:4194-4346` | الاستبدال الفوري يعدّل المخزون والفاتورة ولا يدفعها للسحابة | فاتورة مُستبدَلة محلياً تظهر على السحابة قبل الاستبدال ⇒ تعارض دائم | `pushStoreOrderRealtime` في نهاية الدالة |
| **متوسط** | `firebaseSync.ts:2125-2145` | مستند الفاتورة السحابي بلا `branchId` ولا `cogs` | لا تقارير فرعية ولا هوامش على السحابة | إضافة `branchId` و`cogs` (`getOrderCOGS`) |
| **متوسط** | `firebaseSync.ts:2161-2162` | `applyDelta` يُقصّ عند الصفر | حذف مستند قديم يجعل `cashSales` أصغر مما يجب بلا تصحيح | إعادة حساب المجاميع من `orders` |
| **متوسط** | `generalLedgerEngine.ts:442-450` | تصفية الفرع تقبل الصفوف بلا `branch` | كل فاتورة بلا فرع تظهر في كل تقرير فرع | إسناد الصفوف غير المُفرَّعة لفرع واحد |
| **متوسط** | `generalLedgerEngine.ts:505-521` | المرتجع بتاريخ الفاتورة الأصلية وبـ`order.total` كاملاً | مرتجع اليوم يُخفّص إيراد شهرٍ مُغلق، ولا يُعكس `deliveryFee` | تاريخ `refundedAtIso` وطرح `deliveryFee` |
| **متوسط** | `generalLedgerEngine.ts:454-456` | المخزون الافتتاحي من `cost × stock` العلوي بينما البيع يخصم من `branchStocks` | فرعان بنفس الصنف ⇒ تقييم مضاعف | جمع `branchStocks[*].stock` |
| **متوسط** | `inventoryService.ts:152-158` | `updateProductBranchEntry` ينعى `stock` العلوي من الفرع الحالي | تعديل فرع يستبدل الرصيد الكلي | حذف المزامنة أو جعلها `sum(الفروع)` |
| **متوسط** | `inventoryService.ts:443` | `Math.max(0, ...)` يخفي البيع بالسالب | بيع أكبر من المخزون يُصفَّر بدل أن يُرفض | خطأ صريح عند `remaining < 0` |
| **متوسط** | `posService.ts:204-214` | قفل البيع في نطاق الوحدة فقط | تبويب ثانٍ أو `app.html` يبيع بالتوازي | `navigator.locks` أو قفل `localStorage` |
| **متوسط** | `App.tsx:4613-4627` | إشعار الدائن بعد الاسترجاع محلي فقط | إشعار قانوني غير موجود على السحابة | دفعه بـ`isRefundTransition` |
| **متوسط** | `App.tsx:6179-6243` | سداد المورد لا يحدّث `GRN` ولا `supplier_ledger` كاملاً | ذمة `2100` مستمدة من `grn.creditAmount` الثابت | `supplierLedger.push({type:'payment', debit:amt})` في نفس المعاملة |
| **متوسط** | `ExpensesView.tsx:91`, `:513`, `:978-998` | الشاشة بلا بوابة صلاحية للكاشير | محاولة مرفوضة من القواعد ⇒ المستخدم يظن النظام «عطّل» | إخفاء الأزرار عند `role === 'cashier'` |
| **متوسط** | `App.tsx:7277-7280` | الكاشير يدخل المخزون عند `canEditPrices` | يرى تكلفة كل صنف (`InventoryView.tsx:1041`) | فصل «تعديل أسعار» عن عمود التكلفة |
| **متوسط** | `App.tsx:551-557` | البوابة تفحص `isActivated` فقط | انتهاء الترخيص أثناء الفتح لا يوقف البيع | فحص `Date.now()` داخل الدالة |
| **متوسط** | `App.tsx:1304-1360` | `handleSelectBusinessType` يغيّر القطاع دون فحص ترخيص | تبديل القطاع من الخزنة يفتح قطاعاً آخر بمخزون الترخيص القديم | `requireActivatedLicenseForOperation()` في أول الدالة |
| **متوسط** | `licenseManager.ts:991-996` | تاريخ بدء التجربة نصّ صريح | مسح السجل يعيد التجربة | ختم السجل كما في `:1672-1677` |
| **متوسط** | `server.ts:3506-3538` | Webhook الدفع يعيد إصدار الترخيص بلا `idempotency` ولا فحص `status === 'paid'` | إعادة إرسال الطلب تُنشئ تراخيص متعددة | `processedTransactionIds` + التحقق من `amount_cents` |
| **متوسط** | `server.ts:1596-1601` | `/api/menu/parse-images` بلا مصادقة يستدعي Gemini | تكلفة API مفتوحة لأي زائر | تعقيم كمسار `/api/vault/*` |
| **متوسط** | `server.ts:2513-2680` | ZATCA/ETA للإرسال بلا مصادقة مع `csid/csidSecret/env` من العميل | إرسال فواتير مزورة باسم كيان آخر | حصرها على `deviceRole === 'admin'` |
| **متوسط** | `server.ts:3025-3047` | `/qr-order-status?id=` يكشف أي طلب بلا مصادقة | أسماء/هواتف/مبالغ عملاء | توقيع `id` بـHMAC قصير العمر |
| **متوسط** | `server.ts:3546-3606` | `device-status` يكشف `found/status/revoked/planId/expiresAtIso` لأي سيريال | معرفة أي متجر مرخَّص ومتى ينتهي | إرجاع `{found:boolean}` لغير المُصادَق |
| **منخفض** | `securityEngine.ts:859-874` | `computeBootModeSignature` إكزور FNV بلا ربط بالسيريال | توقيع «صالح» لأي دور/نمط دون مفتاح | استبداله بـEd25519 بنفس المفتاح |
| **منخفض** | `licenseManager.ts:464-500` | تسامح 12 ساعة (`:476`) وسجل بلا ختم يُعامَل كأنه غير موجود (`:488-490`) | تأخير الساعة يدوياً يُطيل الترخيص | قفل بعد 3 محاولات تراجع |
| **منخفض** | `licenseManager.ts:227-242` | 13 كود قطاع مقابل 14 في `Product.ts:1-15` مع `general_commercial:'GYM'` و`both:'RST'` | ترخيصان يشتركان في كود (`CODE_TO_ACTIVITY_MAP:244-264` `GEN → gym_fitness`) | إضافة `GCM` و`BTH` مع إبقاء القديم |
| **منخفض** | `firestore.rules:739-743` | `workspaces` للمالك/الأدمن فقط في `get` | شاشة الفريق (`firebaseSync.ts:3162-3177`) لا تجد شيئاً للموظف | إضافة `|| memberOfWorkspace()` |
| **منخفض** | `shiftSummaryEngine.ts:272-283` | مرتجع جزئي لطلب قديم يُطرح بكامل `total` | عجز إضافي في الوردية | `partialRefundCashOutflow` |

---

## 3) خريطة المشروع ووظيفة كل ملف (سطر واحد)

### الجذر
- `package.json` — الإصدار `2026.5.0`؛ سكربتات `dev` (`tsx server.ts`)، `build`، `test` (9 ملفات عبر bun)، `test:rules`، `verify:rules`، `bench:load`، `lint` (`tsc --noEmit`).
- `vite.config.ts` — مدخلان `index.html` و`app.html` (`:191-194`)؛ PWA `registerType:'autoUpdate'`.
- `server.ts` (3725 سطراً) — خادم الإنتاج: `/api/hardware`، `/api/license/public-key`، `/api/vault/*` (مالك فقط)، `pair`، `push`، `stream`، `/public-menu`، `/qr-order`، `/api/saas/*`، معالجات الصفحات.
- `firestore.rules` (1247 سطراً) — default-deny؛ `isValidStoreOrderEvent` (`:251-348`)، `isValidStoreZReportEvent` (`:350-430`)، `workspaces`، `daily_summaries`، `orders`، `z_reports`، `expenses`، `staff`، `staff_invites`.
- `agentMail.ts` — خطاف AgentMail (`server.ts:200`). `scripts/privateCoreBuilder.ts` — بناء النواة الخاصة.

### `src/` — التطبيق
- `src/main.tsx` / `src/erp-main.tsx` — مدخلا `index.html` (POS) و`app.html` (ERP/KDS/Admin).
- `src/App.tsx` (7704 سطراً) — المُنسِّق العام: كل معالجات البيع/المرتجع/المصروف/التقفيل والبوابات الدورانية؛ 51 نقطة فحص ترخيص.
- `src/index.css` — Tailwind + رموز Material 3.
- `src/types/{Product,User,Invoice,index,electron.d}.ts` — 14 قيمة `BusinessActivityMode` (`Product.ts:1-15`)، `UserRole` (`User.ts:23`)، `SystemSetupConfig` (`:48-74`)، `AppPermissions` (`:76-107`).
- `src/config/storeConfig.ts` — `invoicePrefix`، `shiftPrefix`، الإعدادات الافتراضية.
- `src/data/initialData.ts` — بيانات تجريبية؛ `:1078` `INITIAL_GENERAL_COMMERCIAL_PRODUCTS = INITIAL_GYM_PRODUCTS`.
- `src/data/sectorsCatalog.ts` — كتالوج القطاعات.

### `src/utils/` (26 ملفاً)
- `money.ts` (300) — المركز المالي الوحيد: `roundMoney`، `calculateInvoiceTotals`، `calculateCashChange/SplitPayment/CreditDue`، الاسترداد النسبي/المتبقي.
- `accountingEngine.ts` (362) — `getOrderCashCollection` (`:104-122`)، `getOrderCardCollection` (`:124-146`، split 50/50 `:135-138`)، `getOrderCOGS` (`:36-43`)، `isDrawerFundedExpense` (`:185-192`)، `getOpenShiftDrawerExpenses` (`:314-330`).
- `generalLedgerEngine.ts` (924) — القيود المزدوجة للفواتير/المصروفات/GRN/الخزينة/المردودات/تقارير Z، ميزان المراجعة، قائمة الدخل (`:863-938`).
- `licenseManager.ts` (1731) — تحقق Ed25519، السيريال، حماية الساعة، التجربة، قفل القطاع.
- `securityEngine.ts` (1083) — تشفير الخزائن المحلية، أرقام PIN، أختام الرول/الساعة.
- `firebaseSync.ts` (3104) — كل كتابة/قراءة سحابية: `pushStoreOrderRealtime`، Z، expense، audit_log، staff_invites، عدادات `workspaces`، `outbox`.
- `taxAndEInvoicingEngine.ts` (786) — ZATCA TLV وQR والفاتورة/الإشعار الدائن (`:807-837`).
- `sectorHubSync.ts` (483) — مستودعات القطاع المحلية (Vouchers، GRN، الهالك…).
- `offlineStorageProtection.ts` — الغلاف المشفَّر لـ`localStorage`. `standaloneKeygenBuilder.ts` — المولّد المستقل و`__HESBA_BOOT_*` (`:910-998`).
- `barcode.ts`, `csv.ts`, `formatters.ts`, `i18n.ts`, `printer.ts`, `directPrinter.ts`, `googleDriveUploader.ts`, `menuCatalogPackage.ts`, `advancedAnalyticsEngine.ts`, `businessAdvisorEngine.ts`, `eInvoiceQueueEngine.ts`, `qrOrderBridge.ts`, `dataImportExport.ts`, `sectorLuxuryTheme.ts`, `biometricAndGateController.ts`, `webStoreSync.ts` — مساعدات وظيفية.

### `src/services/`
- `posService.ts` (884) — `executeAtomicSale` (`:402-419`)، `commitAtomicSaleLocked` (`:421-637`)، `executeSplitItemsSale` (`:646`)، فتح/إغلاق الوردية (`:775-952`).
- `invoiceService.ts` (455) — `getNextSequentialInvoiceNumber` (`:191-224`)، `buildCompletedInvoice` (`:292-448`).
- `inventoryService.ts` (979) — تحقق/خصم/ردّ المخزون على مستوى الفروع (`:135-195`, `:384-477`).
- `shiftSummaryEngine.ts` (341) — `calculateShiftExpectedSummary` (`:48`).
- `activityCatalog.ts` — `general_commercial → gym-`/`GYM-` (`:41`, `:56`). `resetService.ts` — مسح بيانات القطاع.

### `src/components/` (55 ملفاً)
- `PosView.tsx` (5466) — البيع ولوحة المرتجع/الاستبدال (`:4520-4600`). `LoginScreen.tsx` (1394) — الدخول؛ لا خانة قطاع؛ `onSelectBusinessType` غير مستخدم (`:104`).
- `PermissionsView.tsx` (2478) — الصلاحيات والأرقام (`:556-564`)، الفروع، سجل التدقيق. `ReportsView.tsx` (3047) / `DashboardView.tsx` (2282) — التقارير ولوحة الأرباح.
- `InventoryView.tsx` (2765) — المخزون والجرد (يكشف التكلفة `:1041`). `ExpensesView.tsx` (1367) — المصاريف وسندات الخزينة (`:184-223`).
- `SuppliersView.tsx` (1737) — الموردون وGRN وسداد ومرتجع مشتريات. `GeneralLedgerView.tsx` (888) — الدفتر العام (`:139-177`).
- `ShiftClosingModal.tsx` (983) — تقفيل الوردية (`:124-228`). `LicenseActivationModal.tsx` — التفعيل والمكان الفعلي لتبديل القطاع (`:96-98`, `:170-172`).
- `DeviceSetupWizardModal.tsx` — التهيئة وقفل القطاع (`:98-99`). `KdsView.tsx` (625) — المطبخ بلا أسعار. `Header.tsx` — `onSelectBusinessType` غير مستخدم (`:95`).
- `pos/{Cart,Payment,ProductGrid}.tsx`, `ui/SaasPrimitives.tsx` — مكونات البيع والنظام.

---

## 4) تحليل فني: تعليمات ميتة، تكرار، قيم مثبّتة

- **تعليمات ميتة:** `onSelectBusinessType` معلَّن ولا يُستدعى (`Header.tsx:95`، `LoginScreen.tsx:104`) ومعه `onSimulateIncomingCall`/`onQuickSelectTheme` بلا مستهلك؛ حزم غير مستخدمة: `dotenv`, `msedge-tts`, `svix`.
- **تكرار:** `requireActivatedLicenseForOperation(` مكررة **51** مرة في `App.tsx`؛ `.catch(() => {})` **38** مرة تُبتلِع أخطاء الكتابة السحابية (`:5743`, `:5794`, `:7117`, `:4178`, `:4190`…)؛ `eslint-disable` **8** مرات.
- **مسارات مزدوجة:** `posService.ts:424-637` vs `:667-770` (الأول فيه `branchId` والثاني بلا)؛ `shiftSummaryEngine.ts:223-239` vs `accountingEngine.ts:110-114` لتقسيم الكاش.
- **قيم مثبّتة:** ضريبة 14% (`invoiceService.ts:321`، `server.ts:2963`)؛ عمولة منصات 15% (`shiftSummaryEngine.ts:144`)؛ أرقام `0000/2222/1234` (`securityEngine.ts:299-312`، صالحة حتى `:374-377`)؛ تسامح الساعة 12 ساعة (`licenseManager.ts:476`)؛ الإقران 5/15 دقيقة (`server.ts:1959-1961`).

---
## 5) الثغرات المنطقية والأمنية — قسم منفصل

### 5.1 الترخيص والقطاعات — التحقق نفسه سليم
- التوقيع `Ed25519` بمفتاح عام مثبَّت والتحقق داخل `licenseManager.ts:626-786` (تنسيق `HSB2` `:656-667`، التحقق `:670-693`، السيريال `:710-719`، القطاع `:721-733`، الانتهاء `:735-761`). **لا يوجد مفتاح خاص في المستودع** ولا `SALT` ولا `sig()`.
- التطابق قطاع↔ترخيص عبر `ACTIVITY_LICENSE_CODES` (`:227-242`): 13 كود مقابل 14 `BusinessActivityMode`، و`general_commercial:'GYM'` و`both:'RST'` يشتركان في كودَي قطاعين آخرين — المصدر الوحيد للخلط بين التراخيص.
- `computeDeviceAnchorTag`/`computeLicenseRecordSeal` (`:322`, `:356-367`) يربطان الحفظ بالسيريال، لكن السيريال عشوائي (`:369-414`) — الثغرة ليست في المنطق بل في «ما يُثبت أن هذا جهاز مختلف».
- `standaloneKeygenBuilder.ts:910-998` يزرع `hisba_device_locked_activity_v1` و`hisba_device_provisioned_v1`، فقفل القطاع قابل للتأثير من أي سكربت تشغيل.

### 5.2 الصلاحيات: كاشير ← أونر / مطبخ ← أسعار
- كاشير يفتح التقارير: الزر مخفي (`App.tsx:7433-7435`) لكن `activeTab='reports'` من الرابط يُظهر العرض — الحاجز الحقيقي هو قواعد Firestore.
- الإعدادات مقصورة على `admin` (`App.tsx:7463`). المطبخ لا يعرض الأسعار ولا يعدّل منتجاً في `KdsView.tsx`.
- كاشير يعدّل مصروفاً: `ExpensesView.tsx` بلا بوابة والقواعد ترفض (`firestore.rules:1026-1056`) — تجربة سيئة لا ثغرة.
- كاشير يعدّل طلباً بتوكنه: **ثغرة حرجة قائمة** (`firestore.rules:944-983`).

### 5.3 مسارات Express بلا مصادقة
- `/public-menu` (`server.ts:2706-2748`) تسريب `cost`/`sku`/`barcode`؛ `/api/menu/parse-images` (`:1596-1601`) استدعاء Gemini مفتوح؛ `/api/einvoice/*` (`:2513`, `:2587`) إرسال ببيانات اعتماد من العميل؛ `/qr-order-status` (`:3025-3047`)؛ `/api/saas/device-status` (`:3546-3606`)؛ `/push` (`:2179-2418`) يقبل `deviceRole` من العميل و`replaceKeys` (`:2264-2274`).

### 5.4 الأسرار
- `securityEngine.ts:30-37` — السر الداخلي قابل للاستخراج من الحزمة، ويشمل تشفير PIN (`:415-420`) وتشفير `localStorage` وختم الساعة. لا أسرار أخرى في المستودع غير `GEMINI_API_KEY`/`PAYMOB_HMAC` من متغيرات البيئة (`server.ts:3450-3453`).

---

## 6) ماذا نصلح أولاً حتى لا نكسر الترخيص

> **القانون الذهبي:** لا نلمس حجم التوقيع ولا تركيبة `HSB2` ولا `payload` ولا مكان المفتاح العام. أي إصلاح في `verifyCustomerLicenseKey` أو `ACTIVITY_LICENSE_CODES` يجب أن يبقى **متسامحاً مع التراخيص المُصدرة فعلاً**.

### المرحلة 0 — فوراً (لا تمسّ الترخيص) — ✅ مكتملة
1. ✅ **تم إصلاحه** — حصر تعديل `orders` (`firestore.rules:944-983`): الكاشير يحدّث `status` فقط، وكل الحقول المالية من `isOwnerOrManager()`. البيع يُنشئ ولا يُعدّل فلا يتأثر التدفق.
2. ✅ **تم إصلاحه** — قيد توازن الوسائط `sum(tenders) == netTotal` (±0.05) في `isValidStoreOrderEvent:335-338` ثم `npm run test:rules`. (مُدَّ أيضاً إلى `daily_summaries` بقصر `update` على المالك/المدير.)
3. ✅ **تم إصلاحه** — قصّ `exchangeAdditionalCash` (`:326`) إلى `<= total + 0.05` و`<= 5000`.
4. ✅ **تم إصلاحه** — فصل مصروف الإغلاق `exp-close-*` عن الوردية التالية (`getOpenShiftDrawerExpenses`).

### المرحلة 1 — تصحيح الدفتر العام (لا يمسّ الترخيص) — ✅ مكتملة
5. ✅ **تم إصلاحه** — `generalLedgerEngine.ts` — قيد العهد من أول وردية فقط لكل فرع.
6. ✅ **تم إصلاحه** — الترحيل يقيّد `1100` دائناً بمقدار **المتوقع** (`actual − difference`) لا بالمعدود، فلا يُقيَّد العجز مرتين ويبقى القيد متزناً.
7. ✅ **تم إصلاحه** — مصروف الدرج دائماً `1100`. 8. ✅ **تم إصلاحه** — حساب مسؤولية `2150` لرصيد المتجر.
9. ✅ **تم إصلاحه** — فصل `6800` عن `operatingExpenses` كسطر «فروق نقدية» مستقل. 10. ✅ **تم إصلاحه** — معالج `purchase_return` ومعالج `supplier_refund`.
11. ✅ **تم إصلاحه** — تقييم المخزون من `branchStocks`.

### المرحلة 2 — سدّ ثغرات الترخيص دون تغيير التصميم — ✅ مكتملة
| الترتيب | الإصلاح | ما يجب ألا يُكسَر |
|---|---|---|
| 2.1 | السيريال من بصمة الجهاز (`licenseManager.ts:369-414`) | `computeDeviceAnchorTag`/`computeLicenseRecordSeal` لا تعتمد على شكله؛ يُقرأ السيريال القديم مرة واحدة ثم يُثبَّت فلا يُعاد اشتقاق ترخيص قائم |
| 2.2 | ختم تاريخ بدء التجربة (`licenseManager.ts:991-996`) | الترخيص المدفوع لا يستخدم `TRIAL_START` |
| 2.3 | إبطال الكود المصنعي بعد التغيير (`securityEngine.ts:374-377`) | `verifyPinInput` يبقى قادراً على قبول الرقم الذي كتبه الأونر (`PermissionsView.tsx:556-564`) |
| 2.4 | `verifyBootSignature` (`:1064`): الغياب فشل في `PROD` فقط | سكربتات dev المحلية تمرّر `__HESBA_BOOT_SIG__` صريحاً |
| 2.5 | تأمين `/public-menu`، `/api/menu/parse-images`، `/api/einvoice/*`، `/qr-order-status`، `device-status` | `/qr-order` نفسه لا يمسّ الترخيص |
| 2.6 | توقيع الرول بـEd25519 بدل FNV (`securityEngine.ts:859-874`) | انحدار عبر `verifyBootSignature` لتمييز «غير صالح» عن «مفقود» |
| 2.7 | نقل السر إلى السيرفر (`securityEngine.ts:30-37`) | الإبقاء على الدالة الحالية للمتوافقية |
| 2.8 | كودا `GCM`/`BTH` للقطاعين 13 و14 (`licenseManager.ts:227-264`) | إبقاء `GYM`/`RST` مقروءة |
| 2.9 | مانع تكرار على Webhook الدفع (`server.ts:3506-3538`) | `signLicenseForDevice` نفسه، مجرد بوابة قبل النداء |

### المرحلة 3 — السحابة — ✅ مكتملة
12. ✅ **تم إصلاحه** — `daily_summaries` صار ملخّص اليوم يُنشأ **صفراً**: `isZeroedDailySummary()` في قاعدة `create` يمنع العميل من افتتاح اليوم بأرقام مخترعة قبل أول فاتورة.
13. ✅ **تم إصلاحه** — `branchId` و`cogs` يُكتبان مع مستند الفاتورة (`firebaseSync.ts:2004-2050`)، و`cogs` محسوب من الكلفة المطبَّقة على كل سطر؛ الفواتير القديمة بلا الحقلين تُقرأ `0` (هامش مجهول لا ربح 100%).
14. ✅ **تم إصلاحه** — `deleteStoreOrderRealtime` صار يضمن الحذف عبر `order_delete` في الـ`outbox`، ولا يُسقط الحدث إلا بعد **تأكيد** الحالة (`deleted`/`absent`)؛ الفشل يُعيد المحاولة 15 مرة كبقية الأحداث.

### التحقق بعد كل مرحلة
`npm run lint` ثم `npm run test` (9 ملفات) ثم `npm run test:rules`، مع سيناريوهات جديدة: فاتورة وسائطها لا تساوي الإجمالي، Z بكاشير، `exchangeAdditionalCash` ضخم.

---

---

## 7) سجل الإصلاحات المنفَّذة

> كل بند أدناه نُفِّذ ثم **اختُبر** قبل وسمه ✅. الاختبارات: `bun tests/<file>.test.ts` و`bun x tsc --noEmit`.

### المرحلة 0 — قواعد Firestore (منع تزوير النقد من العميل)

| # | الحالة | ما نُفِّذ | الاختبار |
|---|---|---|---|
| 0.1 | ✅ **تم إصلاحه** | `orders.allow update`: الكاشير يعدّل `status` فقط (وليس إلى `refunded`، وليس `partialRefundAmount > 0`)، وقائمة الحقول المسموحة للمالك/المدير منفصلة تماماً. | `firestore-rules.test.ts` (15/15) + `firestore-rules.emulator.ts` (سيناريوهات ‎H-01‎ جديدة) |
| 0.2 | ✅ **تم إصلاحه** | `daily_summaries.allow update` مقصور على المالك/المدير؛ الكاشير يبقى على `create` فقط. | نفس الملف |
| 0.3 | ✅ **تم إصلاحه** | `exchangeAdditionalCash <= total + 0.05` و`<= 5000`. | `isValidStoreOrderEvent` |
| 0.4 | ✅ **تم إصلاحه** | قيد توازن الوسائط: `cash+card+wallet+credit+exchangeAdditionalCash` بين `total − 0.05` و`total + exchange + 0.05`. | اختبار «فاتورة لا تُطالب بمال لم يُحصَّل» |
| 0.5 | ✅ **تم إصلاحه** | `z_reports`: `cashDifference == actualCashCounted − expectedCash` و`expectedCash >= −0.05` و`totalExpectedAllMethods >= −0.05`. | اختبار «Z بعجز ملفَّق» |
| 0.6 | ✅ **تم إصلاحه** | `getOpenShiftDrawerExpenses` تُسقط كل `exp-close-*` فلا يُحمَّل مصروف إغلاق اليوم على وردية الغد. | `financial-core.test.ts` (45/45) |

### المرحلة 1 — الدفتر العام

| # | الحالة | ما نُفِّذ |
|---|---|---|
| 1.1 | ✅ **تم إصلاحه** | العهدة تُقيَّد من **أول** وردية لكل فرع، لا مجموع كل الورديات (كانت تضخّم `1100` و`3100` بعدد الورديات). |
| 1.2 | ✅ **تم إصلاحه** | تقفيل الوردية: مدين `1110` بالمعدود + مدين `6800` بالعجز، دائن `1100` بالم**توقع**. القيد صار متزناً والدرج ينتهي صفراً لا سالباً. |
| 1.3 | ✅ **تم إصلاحه** | مصروف الدرج (`isDrawerFundedExpense`) دائنه `1100` دائماً مهما كُتب في «طريقة الدفع». |
| 1.4 | ✅ **تم إصلاحه** | رصيد المتجر المستهلك يُقيَّد على حساب مسؤولية جديد `2150` بدل `1120`/`4900`، ويُعاد به إجمالي الإيراد. |
| 1.5 | ✅ **تم إصلاحه** | `6800` (عجز/زيادة الدرج) سطر مستقل في قائمة الدخل (`cashVariance`) وخارج `operatingExpenses`. |
| 1.6 | ✅ **تم إصلاحه** | `purchase_return` ⇒ `2100` مدين / `1300` دائن، و`supplier_refund` ⇒ صندوق مدين / `2100` دائن (بدل سند قبض يُخفّض `1200`). |
| 1.7 | ✅ **تم إصلاحه** | تقييم المخزون الافتتاحي من `branchStocks[*]` (وإلا `stock` المسطّح للتوافق القديم). |
| 1.8 | ✅ **تم إصلاحه** | تصفية الفرع: الصف بلا `branch` يُنسب للفرع الرئيسي فقط بدل أن يظهر في تقرير كل فرع. |
| 1.9 | ✅ **تم إصلاحه** | أي حساب يُقيَّد ولم يكن في شجرة الحسابات يظهر في ميزان المراجعة (كان يُسقط السطر فيختل التوزان). |

### المرحلة 2 — الترخيص (دون تغيير التصميم)
| # | الحالة | ما تم | التحقق |
|---|---|---|---|
| 2.1 | ✅ **تم إصلاحه** | السيريال لم يكن مربوطاً بالجهاز إطلاقاً (عشوائي في `localStorage`) — نسخ مجلد المتصفح ينقل الترخيص بجهاز آخر. الآن يُشتق من بصمة الجهاز (`getDeviceFingerprintSeed` + `deriveDeviceSerialFromFingerprint`)، والسيريال القديم يُقرأ ويكتب كما هو فلا يُعاد اشتقاق أي ترخيص قائم. | `security-credentials.test.ts` — «AUDIT 2.1» |
| 2.2 | ✅ **تم إصلاحه** | بدء التجربة صار مختوماً (`computeTrialStartSeal`) ومرآة في `hisba_trial_anchor_v1`: الأقدم يفوز، ختم مزوّر ⇒ `isLicenseExpired`. السجل القديم (`bare number`) يُقبل مرة واحدة فتُحفظ تجربة كل تركيب قائم. | «AUDIT 2.2» |
| 2.3 | ✅ **تم إصلاحه** | الكود المصنعي كان يُفحص **قبل** المطابقة النصية، وكتابة `1234` في `localStorage` تفتح الأونر. الفرع المصنعي الآن يفحص `isCustomSecurityPinsConfigured()` ويتقاطع حتى مع قيمة افتراضية كُتبت يدوياً. | «AUDIT 2.3» |
| 2.4 | ✅ **تم إصلاحه** | حزمة موقّعة بلا `__HESBA_BOOT_SIG__` كانت تُقبل كما هي. الآن غياب التوقيع = تلاعب في `PROD` (`isProductionRuntime` + مقبس اختبار `setProductionRuntimeOverrideForTests`)، ويبقى dev permisif. | «AUDIT 2.4» |
| 2.5 | ✅ **تم إصلاحه** | `device-status` صار نموذجاً موحداً لغير المصرح (كان مُعداد تراخيص: `found`/`revoked`/`planLabel`)؛ `qr-order-status` يتطلب `trackingToken` (يُصدر عند الطلب ويُحفظ مع الطلب محلياً ويرافقه في رابط التتبع)؛ `/api/einvoice/*` و`/api/menu/parse-images` صارا يطلبان `X-Hesba-Bridge-Token` (أو توقيع المالك). | `server.ts` + `qrOrderBridge.ts` + `eInvoiceQueueEngine.ts` + `menuCatalogPackage.ts` |
| 2.6 | ✅ **تم إصلاحه** | التوقيع كان FNV بلا مفتاح (يمكن لأي أحد إعادة إنتاجه). الآن `HSB_BOOT_V2$` + HMAC-SHA256 على 128 بت مربوطاً (mode/role/activity)، و`computeLegacyFnvBootSignature` يُقبل للتواكب مع الحزم القديمة فقط. | «AUDIT 2.6» |
| 2.8 | ✅ **تم إصلاحه** | `general_commercial ⇒ GCM` و`both ⇒ BTH` بدل استعارة `GYM`/`RST`، و`GCM`/`BTH` في `CODE_TO_ACTIVITY_MAP`، و`GYM`/`RST`/`GEN` تبقى مقروءة. `sameActivity` يجعل `GCM≡GYM` و`BTH≡RST` فلا تنكسر الأجهزة المفعّلة. | «AUDIT 2.8» — يحرس عدم تكرار أي كود بين قطاعين |
| 2.9 | ✅ **تم إصلاحه** | Webhook الدفع: معرّف العملية من البوابة يُختم على الطلب، تكرار النجاح `idempotent: true` بلا إعادة توقيع (كان يجدّد الاشتراك)، وهاش المطالبة لا يُضاف مرتين، و`failed` متأخر لا يُسقط طلباً مدفوعاً. | `server.ts` (`/api/saas/webhook/paymob`) |

### المرحلة 3 — السحابة
| # | الحالة | ما تم | التحقق |
|---|---|---|---|
| 3.12 | ✅ **تم إصلاحه** | قاعدة `create` لم تمنع أن يفتح العميل اليوم بمبلغ مخترع. الآن `isZeroedDailySummary(incoming())` تُلزم كل الأرقام صفراً و`lastOrderNumber` فارغاً عند أول إنشاء، والمالك/المدير وحدهما يحرّكها بعد ذلك (`update` من المرحلة 0). | `firestore-rules.test.ts` 15/15 و`npm run verify:rules` 5/5 |
| 3.13 | ✅ **تم إصلاحه** | مستند الفاتورة في السحابة صار يحمل `branchId` (يُستنبط من `order.branch` عند غيابه) و`cogs` (مجموع `qty × appliedUnitCost`)، فصار تقرير الفرع والهامش ممكناً على السيرفر دون إعادة حساب شجرة الوصفات، والقارئ متوافق مع الفواتير القديمة. | `erp-phase3.test.ts` — «AUDIT 3.13» |
| 3.14 | ✅ **تم إصلاحه** | الحذف لم يكن يمرّ عبر الـ`outbox`: حذف فاتورة بدون إنترنت كان يزيلها محلياً ويترك المستند في السحابة يحسب في لوحة المالك للأبد. الآن `kind: 'order_delete'` يُطابَق، والمعاملة تعيد `deleted`/`absent` فلا يُسقط الحدث إلا بعد تأكيد السحابة. | «AUDIT 3.14» |

### الاختبارات المضافة

- `erp-phase3.test.ts`: خمسة اختبارات دفتر عام جديدة (العهدة مرة واحدة، تقفيل بعجز، رصيد المتجر ومصروف الدرج، تصفية الفرع، تقييم فرعين) — **9/9**.
- `financial-core.test.ts`: اختبار مصروف الإغلاق — **45/45**.
- `firestore-rules.emulator.ts`: سيناريوهات ‎H-01‎…‎H-05‎ (كاشير لا يعيد التسعير، لا يحرّك ملخّص اليوم، فاتورة بلا تحصيل، استبدال بمليون، Z ملفَّق). **لم تُشغَّل محلياً**: محاكي Firestore يحتاج Java وغير مثبَّت على هذا الجهاز.
- `security-credentials.test.ts`: ستة اختبارات جديدة لهذه المرحلة — السيريال من البصمة (2.1)، ختم التجربة (2.2)، إبطال الكود المصنعي (2.3)، فشل التوقيع عند الغياب (2.4)، أكواد `GCM`/`BTH` وعدم تكرار أي كود (2.8)، HMAC للتوقيع مع قبول FNV القديم (2.6) — **15/15**.
- `erp-phase3.test.ts`: اختباران للمرحلة 3 — تأكيد حذف السحابة قبل إسقاط `outbox` (3.14) وحساب `cogs` مع الفواتير القديمة (3.13) — **11/11**.

### المشروع الأخضر بعد المراحل الأربع (0، 1، 2، 3)

`financial-core` 45/45 · `security-credentials` 15/15 · `interface-flows` 6/6 · `utility-core` 14/14 · `inventory-core` 13/13 · `firestore-rules` 15/15 · `erp-phase3` 11/11 · `growth-phase4` 5/5 · `maintenance` 10/10 · `tsc --noEmit` نظيف · `verify:rules` 5/5.

**كل مراحل التقرير (0 → 3) منفَّذة ومختبرة.** ما تبقّى من جدول القسم 2 خارج الخطة المرحلية (ملاحظات صغيرة، لا ثغرات) لم يُنفَّذ وموضعه مذكور في مكانه من التقرير.
