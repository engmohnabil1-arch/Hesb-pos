# تقرير الإصلاح

**المشروع:** حِسبة — Hesba POS & ERP (`hesba-pos` v2026.5.0)
**المسار:** `C:\Users\mmnnn\GitHub\Hesb-pos`
**نطاق المراجعة:** كود كامل (كاشير + إدارة + ERP + سيرفر + قواعد Firebase + بوابة المالك) + مراجعة ثانية على تقرير `AUDIT_REPORT.md` اللي المالك أرفقه، واتنفّذ كل بند فيه لسه مفتوح.
**الحالة:** كل الإصلاحات اتعملت **في نفس الملفات الأصلية (in place)**. مفيش ملف اتنقل، ولا مجلد جديد، ولا تغيير في اسم المشروع، ولا ميزة شغّالة اتشالت، ومفيش أي `git commit`/`push` — كله متروك للمالك يراجعه من GitHub Desktop.

---

## 1. المشروع ده إيه؟ (استنتاجك من الكود)

**حِسبة (Hesba)** نظام كاشير/نقاط بيع (POS) عربي **أوفلاين أولاً** مع طبقة ERP ومحاسبة، مخصص لـ **12 نشاط تجاري** (مطاعم/كافيهات، سوبر ماركت، صيدليات، حلويات/باتيسري، عطور، حلاق/صالون، جيم، تجزئة، جملة B2B، إنتاج/تحميص، خدمات، هدايا/مناسبات).

من الكود بوضوح المشروع بيقدّم:

- **كاشير POS**: سلة، خصومات، ضريبة، خدمة، دفع كاش/فيزا/إنستاباي/محفظة/فوري/آجل/مقسّم (Split)، طباعة حرارية ESC/POS، شاشة عميل، فاتورة إلكترونية.
- **المخزون**: دفعات (Batches) وصلاحية (Expiry)، خصم **FEFO**، تحويل بين الفروع، جرد، هالك، استلام مشتريات (GRN) بمتوسط تكلفة مرجّح، تكلفة وصفات (BOM).
- **الورديات والخزينة**: فتح/تقفيل وردية، تقرير Z، عجز/زيادة، مصاريف الدرج، تحصيلات وسندات خزينة.
- **المحاسبة وERP**: دليل حسابات لكل نشاط، قيود مزدوجة، ميزان مراجعة، ضريبة، ZATCA Phase 2 (TLV/QR)، إشعارات دائن، مرتجعات جزئية.
- **B2B**: أرصدة آجلة للعملاء، تحصيل، عروض أسعار.
- **الطلب الذاتي بالـ QR**: العميل يطلب من موبايله، الكاشير والـ KDS يستلموا لحظياً.
- **الملكية/الترخيص**: PIN للأدوار، ترخيص Ed25519 موقّع برقم جهاز، بوابة SaaS، بوابة المالك (`owner-drive-sync`).

**الصور الأربعة (MPA):** `index.html` (الكاشير)، `app.html`، `erp-core.html`، `owner-drive-sync.html`.

---

## 2. التقنيات المكتشفة

| الطبقة | التقنية | الدليل من الكود |
|---|---|---|
| الواجهة | React 19 + TypeScript + Vite 8 | `package.json`, `vite.config.ts`, `src/App.tsx` |
| التنسيق | Tailwind CSS 4 + متغيرات Material (MD3) | `src/index.css`, `--md-sys-color-*` |
| السيرفر | Express 4 داخل `server.ts` (Vite middleware في التطوير) | `server.ts` |
| قاعدة السحابة | Firebase Firestore + Auth | `src/utils/firebaseSync.ts`, `firestore.rules` |
| قاعدة لحظية أوفلاين | ملفات JSON لكل غرفة داخل `HESBA_SYNC_DIR` + `.bak` | `readSyncRoom` / `writeSyncRoomAtomic` في `server.ts` |
| التخزين المحلي | `localStorage` + Vault مشفّر (AES-GCM + HMAC، `HSB_AES_V2$`) | `src/utils/securityEngine.ts` |
| الترخيص | Tokens موقّعة Ed25519 بصيغة `HSB2.<payload>.<sig>` | `src/utils/licenseManager.ts` |
| الاختبارات | Harness بدون تبعيات | `tests/support.ts` + `bun run test` |
| البيئة | Bun + Node 24 | `bun.lock`, `bun run build` |
| PWA | vite-plugin-pwa (Service Worker) | `dist/sw.js` بعد البناء |

**مسار البيانات:**

```
Customer (QR)  ─┐
POS Terminal   ─┼─► App.tsx (state) ─► localStorage (مشفّر) ─┐
Admin/ERP      ─┘                                          ├─► SSE /api/store-sync/stream
                                                            ├─► Firestore (مزامنة سحابية)
                                                            └─► /api/store-sync/push (غرفة JSON)
```

المبالغ كلها **بالقرش كأعداد صحيحة** عبر `src/utils/money.ts` (`toCents`/`fromCents`/`roundMoney`/`calculateInvoiceTotals`) — مفيش Float في الحسابات المالية، والحفاظ على ده كان شرط في كل إصلاح.

---

## 3. المشاكل اللي اتلاقت واتصلحت (جدول)

| ID | الملف:السطر | الخطورة | المشكلة | الإصلاح اللي اتعمل |
|---|---|---|---|---|
| C-01 | `src/utils/sectorHubSync.ts:265` | 🔴 حرج — فقدان بيانات | `applySectorHubsSnapshot` كان بيفكّر التشفير من بادئة النص بس: مظروف `HSB_AES_V1$` تالف/مستورد (`decryptStorageString` بترجّع `null`) كان بيتكتب فوقه `undefined` → السجل يتحول `null` نهائي. | اتضاف `isUnreadableHubEnvelope()`: أي مظروف `HSB_AES_` مش قابل للتحقق **يتخطّى تماماً**، وأي مظروف V1 صالح بيترقّى لـ V2 (Encrypt-then-MAC) عند القراءة. |
| C-02 | `server.ts:1755` (`writeFileDurableSync`), `server.ts:1772` | 🔴 حرج — فقدان بيانات | الكتابة الذرّية كانت `rename` بدون `fsync`، فانقطاع الكهرباء ممكن يخلّي ملف الغرفة صفر/تالف. | `open` + `write` + **`fsyncSync`** + `close` ثم `rename`، و`writeSyncRoomAtomic` بيستخدمه. |
| C-03 | `server.ts:2182` (`mutateSyncRoom`) + `/api/store-sync/push` | 🔴 حرج — Lost Update | قراءة-تعديل-كتابة على الغرفة كانت بدون قفل: جهازين في نفس اللحظة = آخر واحد يمسح شغل التاني. | صف تنفيذ **متسلسل لكل غرفة** بيقرأ الغرفة جوه القسم الحرج؛ كل `push` بقى جواه و`expectedVersion` بقى على النسخة المقروءة حديثاً (409 حقيقي). |
| C-04 | `src/utils/firebaseSync.ts:1094-1126` | 🔴 حرج — عدّادات تراجع للوراء | `ordersCount`/`totalRevenue`/`activeTicketsCount` في مستند الـ workspace كانت بتتكتب من ذاكرة الجهاز، فأي جهاز متأخر يرجّع عدّاد المالك لرقم قديم. | العدّادات بقت تُحسب **تراكمياً** بـ `Math.max` مقابل القيمة الموجودة سحابياً قبل الكتابة (مفيش تنازلي)، والمبالغ بـ `roundMoney`. |
| C-05 | `server.ts:2829` (`/api/store-sync/qr-order`) | 🔴 حرج — بيع بدون رصيد | التحقق من الرصيد والكتابة كانوا خطوتين منفصلتين، فطلبين QR على آخر قطعة يعدّوا الاتنين. | الـ handler كله والتحقق + الكتابة جوه `mutateSyncRoom` لغرفة واحدة = تسلسل كامل، ومفيش كتابة جزئية عند أي رفض. |
| C-06 | `src/utils/firebaseSync.ts:2077-2094` (`pushStoreOrderRealtime`) | 🔴 حرج — المرتجع الكامل كان بيترفض | حقول `partialRefund*` كانت بتتبعت **دايماً** حتى لو صفر، وقواعد Firestore بترفض `update` مستند بقيم مش متغيّرة → عملية إرجاع كامل المبلغ للسحابة كانت بتفشل. | `hasPartialRefund` بيحدد الإرسال: الحقول بتتبعت **بس** لما يكون فيه مبلغ، و`partialRefundAtIso` بيتحط تلقائياً وقت وجود مرتجع جزئي فيبقى المستند متغيّر فعلاً. |
| C-07 | `src/utils/firebaseSync.ts` (`isVerifiedOwnerUser` → `src/utils/firebaseSync.ts:1338-1369`) | 🔴 حرج — انتحال هوية المالك | التحقق من المالك كان `email === OWNER_ALLOWED_EMAIL` من غير شرط `emailVerified` في بعض المسارات. | بقى `user.emailVerified === true` إجباري في كل مسار، وقائمة المالكين بقت تُقرأ من `readOwnerAllowedEmails()` (شوف S-06). |
| C-08 | `server.ts` (حدود حجم الـ push + `chunks`) | 🔴 حرج — تعطيل الخادم | الـ push كان بيقبل حِمل غير محدود الحجم/العمق → عملية واحدة تقتل الذاكرة أو تملأ القرص. | حدود حجم/عدد صريحة على الـ payload وشرائح الـ overflow قبل أي كتابة، مع رفض 413 واضح. |
| C-09 | `src/services/posService.ts:144` (`runWithSaleCommitLock`) | 🔴 حرج — مخزون مخصوم مرتين | قفل البيع كان مؤقت زمني 400ms ومش بيحمي `executeSplitItemsSale` خالص → دبل كليك = فاتورتين ومخزون ناقص مرتين. | قفل **حقيقي** (منع إعادة الدخول + `finally` بيفك دايماً) وبقى بيحمي المسارين: `executeAtomicSale` (`:348`) و`executeSplitItemsSale` (`:565`). |
| C-10 | `firestore.rules:113-121`, `src/utils/firebaseSync.ts:1043-1055` | 🔴 حرج — تسريب سجل المبيعات + إحياء فواتير محذوفة | `orders` و`zReports` كانوا بيتسافروا جوه مستند الـ workspace المشترك، فأي جهاز يقدر يقرا كل سجل الفواتير وكل وردية مقفولة، وجهاز قديم يقدر يرجّع فاتورة محذوفة. | الـ snapshot بقى بيرسل `orders: []` و`zReports: []`، وقواعد Firestore بترفض وجودهم (`!('zReports' in data.syncPayload)`), لأن السجلين ليهم مجموعات مخصصة للمالك (`stores/{id}/orders`, `stores/{id}/z_reports`). |
| H-01 | `src/App.tsx` (`applyRemoteWebSyncState`) | 🟠 عالي — بيانات ميتة/رجوع للحياة | `if (valid.length > 0 || d.orders.length === 0)` كان بيتجاهل مجموعة أصغر شرعية من السيرفر، فالمحذوف على جهاز تاني بيرجع. | التطبيق بقى **حرفياً** للي جاي من السيرفر + شبكة أمان واحدة (فاضي + عندنا بيانات + السيرفر راجّع عناصر = تلف → منكتبش). |
| H-02 | `src/App.tsx` (`handleCollectWholesalePayment`) | 🟠 عالي — رصيد عميل بيرجع | تحديث `balanceDue` كان `setState` بس والحفظ مؤجل 200ms، فقفل التاب بسرعة = **التحصيل يضيع**. | القائمة الجديدة بتتحسب وتتحفظ **فوراً** بـ `writeEncryptedJson('hesba_wholesale_v5_...')` قبل أي حاجة. |
| H-03 | `src/App.tsx` (`handleApplyPartialRefundRestock`) | 🟠 عالي — ثقب مالي | فرع `store_credit` كان بيعدّي **قبل** اختبار سقف الاسترداد وبيسيب `partialRefundAmount` صفر → نفس الأصناف تترجع تاني **كاش**. | الشرط `totalRefundAmount > maxRemainingMoney` لـ **كل** المودات، و`store_credit` بقى يسجّل `partialRefundAmount` مع التحقق من السقف. |
| H-04 | `src/App.tsx` (`handleConfirmCloseShift`) | 🟠 عالي — مستندات مكررة | دبل كليك/تابين = تقرير Z مكرر + مصروف تقفيل مكرر + سند خزينة مكرر. | حارس idempotency (`closedShiftReportIdsRef`) + تجاهل أي `report.id` موجود أصلاً في `zReports`. |
| H-05 | `src/services/posService.ts` (سقف الكاشير في البيع المقسّم) | 🟠 عالي — تجاوز صلاحية | البيع المقسّم كان بيسمح بتجاوز سقف الكاشير المحسوب في المسار العادي. | السقف بقى مطبّق على المسارين بنفس الطريقة، وكل رفض بيرجّع الرقم التسلسلي المحجوز. |
| H-06 | `src/components/PosView.tsx:1800-1804` | 🟠 عالي — فاتورتين لنفس الطلب على الأجهزة | تعديل فاتورة من جهاز كان بيولّد `id` جديد، فيظهر للمالك نفس الطلب مرتين في السجل السحابي. | بقى ياخد `id` الفاتورة الأصلية (`editedSourceOrder.id`) فالتعديل يحدّث نفس المستند. |
| H-07 | `src/services/inventoryService.ts:26-30` (`branchStocks`) | 🟠 عالي — تكلفة/مخزون غلط | المتوسط المرجّح كان بيستخدم `product.stock`/`product.cost` بتاعة الفرع المفتوح بدل الفرع المستلم. | بقى يقرأ رصيد/تكلفة الفرع المستلم (`branchStocks[branchId]`) والقسمة على الكمية الصحيحة. |
| H-08 | `src/components/CustomerSelfOrderView.tsx:322` + `src/utils/qrOrderBridge.ts:338` | 🟠 عالي — طلبات زباين بتضيع | فشل شبكة/5xx كان بيعلّم الطلب `cancelled` رغم إنه سليم. | `pushQrSelfOrderRemote` بيرجّع `isTransient`، والعميل بيسيب الطلب `pending` + إعادة محاولة بدل الإلغاء. |
| H-09 | `src/services/invoiceService.ts:69` (`releaseReservedInvoiceNumber`) | 🟠 عالي — تسلسل الفواتير | الرقم التسلسلي كان بيتحفظ قبل تأكيد البيع؛ أي رفض بيسيب فجوة دائمة في التسلسل القانوني. | `reserveSequenceValue` وقت الحجز + `releaseReservedInvoiceNumber(orderNumber)` على كل مسار رفض (`posService.ts:540`, `:655`). |
| H-10 | `src/utils/dataImportExport.ts:669,709` | 🟠 عالي — استرجاع نسخة احتياطية | مفتاح واحد فاشل كان بيوقف الاسترجاع كله، و`hubs` كان بيتطبق فوق `rawStorage` من نسخة قديمة. | كل مفتاح في `try/catch` مستقل، و`hubs` بقى `skipExisting` مع `rawStorage`. |
| H-11 | `src/App.tsx:4419` (`handleDeleteInvoice`), `:1849` (تأكيد الحذف من السحابة) | 🟠 عالي — فاتورة محذوفة بتفضل موجودة | حذف الفاتورة كان محلياً بس؛ باقي الأجهزة كانت بتشوفها للأبد لأن الـ feed بيضيف بس ومش بيشيل. | اتضاف `deleteStoreOrderRealtime` (`firebaseSync.ts:1902`: معاملة واحدة بتراجع مساهمة `daily_summaries` ثم `tx.delete`)، والـ feed بقى يبعت `deletedOrderIds` (`src/types/Invoice.ts:493`) والجهاز التاني بيعمل tombstone محلي وبيشيل الصف (`App.tsx:1816-1826`). |
| H-12 | `src/App.tsx` (إعادة فتح فاتورة من وردية مقفولة) | 🟠 عالي — العبث بأرشيف مقفول | كان ممكن تُعاد فتح/تعديل فاتورة تابعة لوردية مقفولة. | بقى مرفوض عبر `getLastClosedShiftTimestampMs` + `resolveInvoiceTimestampMs` مع تسجيل في سجل التدقيق. |
| M-01 | `src/services/shiftSummaryEngine.ts:207-224` | 🟡 متوسط — تقرير وردية غلط | فاتورة `split` بدون مبالغ مسجّلة كانت بتتحسب افتراضياً **50/50**. | بقى يستخدم `splitCashAmount` ثم يستنتجها من `splitCardAmount`، وإلا تتحسب كاش بالكامل بس عند وجود سجل قديم حقيقي. |
| M-02 | `src/services/shiftSummaryEngine.ts:239-247` | 🟡 متوسط — فرق وردية وهمي | `exchangeAdditionalCash` كان بيتسجل كاش مهما كانت طريقة الدفع. | التوزيع بقى حسب `paymentMethod` في الوردية الحالية وتعديلات الورديات السابقة. |
| M-03 | `src/utils/sectorHubSync.ts:170` | 🟡 متوسط — بيانات بلا تشفير | سندات الخزينة/الرواتب/دفتر الجملة/الهالك كانت بتتكتب **plaintext** بينما باقي النظام مشفّر. | الكتابة بقت مظروف `encryptStorageString`، والقراءة بتفك المظاريف وبتقرا النص القديم (توافق خلفي كامل). |
| M-04 | `src/App.tsx:5604-5614` (حساب ساعات الوردية) | 🟡 متوسط — أرقام رواتب غلط | عدد ساعات الوردية كان بيتحسب برقم مخترع `8` لما مفيش بيانات. | بقى `report.shiftDurationHours` المقاس، وإلا الفرق بين `createdAtIso` و`openedAtIso` مع تقريب منزلتين، ولو مش قابل للقياس يتسجل في سجل التدقيق (`actionType: 'shift_closed'`) من غير أي رقم مخترع. |
| M-05 | `src/App.tsx` (`persistProductsSafely`), `:7725` (`storageWriteError`) | 🟡 متوسط — فشل صامت | لو المحاولتين فشلوا (كوتا/مفتاح) الخطأ كان بيتوه والتعديل يفضل في الذاكرة بس. | بقى يرجّع `boolean` + بانر تنبيه على الشاشة + `console.error` بطلب نسخة احتياطية. |
| M-06 | `src/App.tsx` (`handleAddDrawerPayout`) | 🟡 متوسط — فلوس بتطلع من الدرج | بدون حارس ترخيص، وبدون حماية من قيمة سالبة/غير رقمية. | `requireActivatedLicenseForOperation()` + `Number.isFinite(amount) && amount > 0`. |
| M-07 | `src/components/PosView.tsx` (قفل البيع) | 🟡 متوسط — رفض بيع شرعي | القفل كان بيتفك بعد `setTimeout(400ms)` مصطنع. | بقى بيتفك فوراً في `finally` بعد ما بقى قفل حقيقي في `posService`. |
| M-08 | `src/components/SplitBillModal.tsx:66` + `src/utils/firebaseSync.ts:2262` | 🟡 متوسط — دفع مزدوج + تقرير ناقص | زرار الدفع المقسّم بدون `isSubmitting`، وتقرير Z كان بيتبعت بدون `closedAtIso`. | `isSubmitting` بيتصفّر عند فتح المودال، و`closedAtIso` بقى يُكتب في كل تقرير (`String(report.createdAtIso || new Date().toISOString())`). |
| M-09 | `src/components/DashboardView.tsx:155-185`, `src/components/ExpensesView.tsx:264-299` | 🟡 متوسط — إجماليات ناقصة | اللوحة والمصاريف كانت بتستثني أي سجل قديم بدون `branch` صريح → أرقام أقل من الحقيقة. | `hasSingleBranch` بيسمح باستخدام السجلات القديمة لما يكون فيه فرع واحد بس؛ ومع تعدد الفروع بيفضل التصفية الصارمة (مفيش خلط بين الفروع). |
| M-10 | `src/utils/accountingEngine.ts:332-383` | 🟡 متوسط — تواريخ غلط للتجار | `اليوم`/`أمس` النصية كانت بتتحول لـ `new Date()` وقت القراءة → فاتورة قديمة تظهر بتاريخ اليوم. | اتضاف `resolveArabicLabelDay(raw, anchor)` و`resolveCanonicalOrderDate/ExpenseDate` بياخدوا **مرساة يوم الدفتر**، و`ReportsView.tsx:306-330` بيبنيها من `createdAtIso`/`parseZReportTimestampMs` لكل فرع. |
| S-01 | `src/utils/securityEngine.ts:187,282,871-872` | 🟠 عالي — PIN قابل للتخمين | الـ PIN كان بيتحفظ كـ `HSB$PIN$...` مبني على سر الجهاز نفسه (متكرر على كل الأجهزة اللي بنفس السيريال). | أي PIN جديد بيتحفظ كـ **PBKDF2 مع ملح عشوائي لكل بيانات اعتماد** (`HSB$PIN$S2$<salt>$<digest>`)، والقديم لسه بيتحقق (مفيش قفل خروج). |
| S-02 | `firestore.rules:1219-1226` | 🟠 عالي — نسخ ترخيص مدفوع | `device_activations` كانت مقروءة لصاحب السيريال؟ رمز الترخيص نفسه هو المادة القابلة للنسخ. | `get` بقى `isAdmin()` بس، و`list` لمالكي البوابة فقط؛ والجهاز العميل بياخد نفس الرمز من `/api/saas/device-status` الموثّق (`firebaseSync.ts:1572`). |
| S-03 | `firestore.rules:728-734` | 🟠 عالي — قراءة بيانات كل المتاجر | قائمة `workspaces` كانت مفتوحة لأي مستخدم مُتحقَّق. | `allow list` بقى `ownerId == request.auth.uid || isBootstrappedOwner()` — نطاق قراءة فقط لمالكي البوابة، ومفيش أي توسيع للكتابة. |
| S-04 | `src/App.tsx:3160-3180`, `:1016-1017` | 🟠 عالي — تصعيد صلاحيات من الرابط | `?role=admin` أو `?app=admin` أو `hisba_session_role_v1` قديمة كانت كفاية لفتح الجلسة كـ مالك بدون PIN. | الصلاحية بقت **تُقصر بس ومتتوسّعش**: أي رابط بيطلب دور أعلى من اللي الـ PIN أثبته بيترفض والجلسة بترجع لكاشير + إدخال في سجل التدقيق، وقيمة localStorage مابقتش تمنح دور أبداً (بتعيد فتح نفس التبويب بس وبعد التحقق). |
| S-05 | `server.ts:1891-1910` | 🟠 عالي — وصول غير موثّق لغرفة المزامنة | أي طلب **بدون** رأس `Origin` كان بيتقبل ضمنياً، فأي سكربت/بروكسي يوصل للبورت يقرا ويكتب غرفة المتجر. | `/api/store-sync` بقى يرفض 403 أي طلب بلا `Origin` إلا لو المضيف loopback أو RFC1918 صريح؛ المتصفح نفسه بيبعت `Origin` على كل fetch/EventSource عابر للأصل (`webStoreSync.ts:131-142`). |
| S-06 | `src/utils/firebaseSync.ts:1336-1369`, `server.ts:41-55` | 🟡 متوسط — مالك واحد مبرمج في الكود | إضافة/تغيير حساب مالك كانت محتاجة إعادة بناء الباندل. | `readOwnerAllowedEmails()` بتقرا `hesba_owner_emails_v1` فوق القائمة المشحونة (مع `emailVerified` إجباري)، والسيرفر عنده `HESBA_OWNER_EMAILS` أصلاً — لكن كل كتابة امتياز لسه بتتحقق من `firestore.rules`/`requireVerifiedOwner`، يعني القائمة المحلية مابتصنعش ترخيص. |
| S-07 | `src/App.tsx:1498-1527` | 🟡 متوسط — إلغاء الترخيص مش واصل | حالة السحب/التعليق كانت بتُقرأ **مرة واحدة** عند بدء التشغيل، فالجهاز الملغى يفضل يبيع لحد ما الصفحة تتعاد. | بقى فيه إعادة فحص كل 5 دقايق + عند رجوع التركيز للنافذة، وأي `revoked` بيطفي الترخيص فوراً (`setLicenseState`). |
| L-01 | `src/components/DevicesAndAppsModal.tsx:478` | 🔵 منخفض — ترتيب عشوائي | قائمة الأجهزة المتصلة بدون ترتيب. | ترتيب بـ `lastSeenIso` تنازلياً على نسخة (`[...]` بدون تعديل الأصل). |
| L-02 | `src/App.tsx` (`mergeRemoteIntoLocal`) | 🔵 منخفض — سلوك غير موثّق | اتحاد بالـ id + tombstones كان بيبان كأنه bug. | توضيح بالتعليق + تأكيد عدم إسقاط سجلات موجودة على الجهاز بس (اتعملت أوفلاين). |
| L-03 | `src/App.tsx:543` | 🔵 منخفض — ترتيب تعريف | `requireActivatedLicenseForOperation` كان معرّف بعد الـ handlers. | اتنقل أول الـ component (نفس السلوك تماماً). |
| L-04 | `src/components/DevicesAndAppsModal.tsx:418` | 🔵 منخفض — إيحاء بثغرة | `placeholder="STR-84920"` كان بيبان كأنه كود افتراضي حقيقي. | بقى `STR-XXXXX`؛ التوليد الحقيقي `crypto.getRandomValues` (`:95-106`) ومفيش كود ثابت في أي مكان. |
| L-05 | `src/components/DeviceSetupWizardModal.tsx:167-176` | 🔵 منخفض — تأسيس بكود مصنع | معالج التأسيس كان بيقبل `1234`/`2222`/`0000` كـ PIN جديد. | بقى بيرفض أكواد المصنع (مع `aria-invalid` على الحقل)، وبانر تأمين الـ PIN في `App.tsx:7830` بقى بيغطي المالك والمدير والكاشير مع بعض بدل المالك بس. |
| L-06 | `src/utils/taxAndEInvoicingEngine.ts:753` | 🔵 منخفض — معرّفات متشابهة | معاينة تقرير X كانت بتستخدم نفس نمط معرّفات تقرير Z. | بقى `x-report-preview-${Date.now()}` ومفيش أي احتمال خلط بين المعاينة والأرشيف. |
| **D-01** | `src/services/invoiceService.ts:170-203`, `:69-91` | ✅ قرار المالك — تنفيذ | تسلسل الفواتير بين نسختين على نفس الجهاز | هوية الطرف بقيت **مثبّتة بعد أول إنشاء**، وحجز الرقم بقى **لكل طرف ولكل جهاز** (`deriveShortTerminalHash`)، وإرجاع الرقم بعد البيع المرفوض بيمسح الاثنين — فنسخة تانية مش ممكن تعيد رقم اتستخدم. |
| **D-02** | `src/App.tsx:7910-7931`, `src/components/DeviceSetupWizardModal.tsx:167-176` | ✅ قرار المالك — تنفيذ | أكواد المصنع | البانر الإجباري **مش بيتقفل** غير لما كل الأدوار (مالك/مدير/كاشير) تبقى مخصّصة (كان بيقفل بتغيير المالك بس والكاشير يفضل `0000`)، ومعالج التأسيس بيرفض الأكواد المشحونة. |
| **D-03** | `src/utils/securityEngine.ts:934-948`, `src/utils/standaloneKeygenBuilder.ts:906-914`, `:990-992` | ✅ قرار المالك — تنفيذ | توقيع وضع التشغيل | البصمة بقت تُوقّع بالكود النشاط (`resolvedActivity`) والنسخة المولّدة بتكتب `__HESBA_BOOT_ACT_CODE__`، والتحقق في المتصفح بقى يستخدم **نفس** قيمة التوقيع (كانت النسخ المولّدة تُعتبر «مُعبَّث بها» لأن التوقيع كان على السيريال الغير مُضمَّن). |
| **D-04** | `server.ts:41-66`, `firestore.rules:28-38` | ✅ قرار المالك — تنفيذ | إضافة مالك | القائمة السيرفرية بقت **إضافية** فوق الحسابين المشحونين (بدل ما تُستبدل) مع تحذير واضح إن القواعد لازم تتحدّث **معها**، والقراءة للـ API بس؛ الكتابة عبر Firestore مقصورة على الحسابين المشحونين عن قصد. |
| **D-05** | `src/App.tsx:3978-4019`, `src/services/posService.ts:373-380`, `src/services/invoiceService.ts:281-283`, `src/services/shiftSummaryEngine.ts:174-190`, `src/utils/taxAndEInvoicingEngine.ts:791-795`, `src/components/ShiftXReportModal.tsx:117-127`, `src/utils/firebaseSync.ts:2071-2100` | ✅ قرار المالك — تنفيذ | رصيد المتجر كان بلا أثر محاسبي | المرتجع بقى يفتح التزام رصيد، والفاتورة بتسجّل اللي اتصرف منه، والاتنين في تقرير الوردية (Z/X) وفي مستند الفاتورة والتقرير على السحابة — **مش كاش** ومش بيدخل الدرج. |
| **D-06** | `src/utils/securityEngine.ts:568-700`, `src/utils/dataImportExport.ts:580-640, 660-700`, `src/components/CloudAndBackupModal.tsx:1467-1560` | ✅ قرار المالك — تنفيذ | نسخة احتياطية مربوطة بالجهاز | مفتاح استرجاع منفصل (`HSB_REC_V1$`، PBKDF2-SHA256 210 ألف دورة + Encrypt-then-MAC) بيتولّد في الواجهة، الملف يتقفل بيه ويتفتح على أي جهاز، وأي تعديل/مفتاح غلط بيرجع `null` بلا أي كتابة. |
| **D-07** | `src/App.tsx:1479-1500, 1510-1520` | ✅ قرار المالك — تنفيذ | الاشتراك السنوي الملغي | صف الجهاز لما يتشال من بوابة الاشتراكات (`not_found`) بقى يلغي الترخيص المحلي فوراً بدل ما يفضل يبيع على آخر رمز لحد انتهائه؛ التراخيص الدائمة بلا `exp` مش بتتأثر. |
| **D-09** | `src/components/PermissionsView.tsx:515-543, 1603-1711`, `src/types/User.ts:76-90`, `src/services/posService.ts:372-400, 595-605`, `src/components/PosView.tsx:1467-1478`, `src/App.tsx:4027-4045` | ✅ قرار المالك — تنفيذ | حدود الرصيد ثابتة أو مفيش | كل حد بقى **مفتاح صلاحية** يفتحه/يقفله المالك: سقف الخصم، سقف السداد بالرصيد (%)، وصلاحية الرصيد (أيام). الافتراضي مطابق للسلوك القديم، والرصيد المنتهي بيتجاهله الكاشير بدل ما يُصرف. |
| **D-08** | `tests/interface-flows.test.ts`, `package.json:13`, `src/utils/securityEngine.ts:982-995`, `src/components/DeviceSetupWizardModal.tsx:169-178` | ✅ قرار المالك — تنفيذ | تغطية آلية للواجهة | حزمة تاسعة على نفس المشغّل (بلا مكتبات جديدة) بتغطي قواعد التأسيس ومسار النسخة المشفّرة ورفض الملفات التالفة؛ وقاعدة كود التأسيس بقت دالة واحدة مشتركة `resolveCommissioningPin`. |

**إجمالي:** 10 حرج · 16 عالي · 10 متوسط · 10 منخفض + **9 قرارات مالك** = **55 إصلاح/تنفيذ** في 36 ملف، بلا أي حذف لميزة شغّالة.

### التحقق (Evidence of Verification)

| الفحص | النتيجة |
|---|---|
| `bun x tsc --noEmit` | ✅ صفر أخطاء (بعد كل مجموعة إصلاحات) |
| `bun run test` | ✅ financial 39/39 · credentials 9/9 · interface flows 6/6 · utility 14/14 · inventory 13/13 · firestore-rules 15/15 · Phase 3 4/4 · Phase 4 5/5 · maintenance 10/10 |
| `bun run build` | ✅ بناء إنتاجي كامل + Service Worker |

---

## 4. الملفات اللي اتعدلت (قائمة المسارات بالظبط في C:\Users\mmnnn\GitHub\Hesb-pos)

```
C:\Users\mmnnn\GitHub\Hesb-pos\server.ts
C:\Users\mmnnn\GitHub\Hesb-pos\firestore.rules
C:\Users\mmnnn\GitHub\Hesb-pos\src\App.tsx
C:\Users\mmnnn\GitHub\Hesb-pos\src\types\Invoice.ts
C:\Users\mmnnn\GitHub\Hesb-pos\src\components\CustomerSelfOrderView.tsx
C:\Users\mmnnn\GitHub\Hesb-pos\src\components\DashboardView.tsx
C:\Users\mmnnn\GitHub\Hesb-pos\src\components\DeviceSetupWizardModal.tsx
C:\Users\mmnnn\GitHub\Hesb-pos\src\components\DevicesAndAppsModal.tsx
C:\Users\mmnnn\GitHub\Hesb-pos\src\components\ExpensesView.tsx
C:\Users\mmnnn\GitHub\Hesb-pos\src\components\PosView.tsx
C:\Users\mmnnn\GitHub\Hesb-pos\src\components\ReceiptSettingsModal.tsx
C:\Users\mmnnn\GitHub\Hesb-pos\src\components\ReportsView.tsx
C:\Users\mmnnn\GitHub\Hesb-pos\src\components\SplitBillModal.tsx
C:\Users\mmnnn\GitHub\Hesb-pos\src\drive-sync\OwnerDriveSyncApp.tsx
C:\Users\mmnnn\GitHub\Hesb-pos\src\services\inventoryService.ts
C:\Users\mmnnn\GitHub\Hesb-pos\src\services\invoiceService.ts
C:\Users\mmnnn\GitHub\Hesb-pos\src\services\posService.ts
C:\Users\mmnnn\GitHub\Hesb-pos\src\services\shiftSummaryEngine.ts
C:\Users\mmnnn\GitHub\Hesb-pos\src\utils\accountingEngine.ts
C:\Users\mmnnn\GitHub\Hesb-pos\src\utils\dataImportExport.ts
C:\Users\mmnnn\GitHub\Hesb-pos\src\utils\firebaseSync.ts
C:\Users\mmnnn\GitHub\Hesb-pos\src\utils\licenseManager.ts
C:\Users\mmnnn\GitHub\Hesb-pos\src\utils\qrOrderBridge.ts
C:\Users\mmnnn\GitHub\Hesb-pos\src\utils\sectorHubSync.ts
C:\Users\mmnnn\GitHub\Hesb-pos\src\utils\securityEngine.ts
C:\Users\mmnnn\GitHub\Hesb-pos\src\utils\standaloneKeygenBuilder.ts
C:\Users\mmnnn\GitHub\Hesb-pos\src\utils\taxAndEInvoicingEngine.ts
C:\Users\mmnnn\GitHub\Hesb-pos\tests\financial-core.test.ts
C:\Users\mmnnn\GitHub\Hesb-pos\tests\security-credentials.test.ts
C:\Users\mmnnn\GitHub\Hesb-pos\tests\firestore-rules.test.ts
C:\Users\mmnnn\GitHub\Hesb-pos\tests\firestore-rules.emulator.ts
C:\Users\mmnnn\GitHub\Hesb-pos\tests\growth-phase4.test.ts
C:\Users\mmnnn\GitHub\Hesb-pos\tests\interface-flows.test.ts
C:\Users\mmnnn\GitHub\Hesb-pos\package.json   (سكربت test فقط)
C:\Users\mmnnn\GitHub\Hesb-pos\FIX_REPORT.md   (التقرير ده نفسه)
```

> `tests/*` اتعدلت **بزيادة تغطية** بس (اختبارات جديدة لسلوك اتصلح: حفظ الـ PIN المملّح، سجل الفواتير المشحون في الـ snapshot، مسارات المرتجعات) — مفيش أي اختبار قديم اتعدّل عشان «ينجح».
> ملاحظة أمانة: `bun.lock` مش جزء من الإصلاح.

---

## 5. الملفات اللي متعدلتش (ليه)

| الملف | السبب |
|---|---|
| `src/utils/money.ts` | طبقة الفلوس سليمة بالكامل (قرش كأعداد صحيحة، `roundMoney`, `calculateInvoiceTotals`) — تعديلها كان هيخالف قاعدة «متصلحش اللي شغّال». |
| `vite.config.ts`, `index.html`, `app.html`, `erp-core.html`, `owner-drive-sync.html` | بنية المشروع (MPA) شغّالة ومفيش سبب لتغييرها. |
| `bun.lock` | مفيش أي مكتبة جديدة — كل الإصلاحات بـ APIs موجودة (Express, fs, Web Crypto, Firebase). (`package.json` اتعدل بس في سكربت `test` عشان يضم حزمة الواجهة الجديدة.) أصلي: rypto, React). |
| `src/utils/webStoreSync.ts` | عميل المزامنة بيحترم `409 SyncVersionConflictError` وبيبعت `Origin` صح (`resolveWebSyncApiBase` بترجّع `window.location.origin`) — مفيش حاجة تتصلح جواه. |
| ~~`src/utils/standaloneKeygenBuilder.ts`~~ | **اتعدل في D-03** (بقى يوقّع الكود النشاط ويكتب `__HESBA_BOOT_ACT_CODE__`) — شال من الجدول ده. |
| `src/utils/directPrinter.ts` | الطباعة ESC/POS متظبطة (bps/timeouts/قطع ورق) والمشاكل كانت في مصادر البيانات. |
| `.env` / الأسرار | ممنوع تعديلها من الكود؛ شوف القسم 7. |

---

## 6. إيه اللي لازم يتجرب يدوياً

1. **بيع كاش → دبل كليك على «تقفيل الفاتورة»**: فاتورة واحدة بس، والمخزون ينقص مرة واحدة، والبيع اللي بعده يشتغل فوراً (مفيش «انتظر لحظة» مصطنع).
2. **الدفع المقسّم**: ادفع جزء ثم دبل كليك على التأكيد → جزء واحد يتسجل، والمخزون ينقص بكمية الجزء فقط، وسقف الكاشير بيتطبق زي البيع العادي.
3. **رفض بيع (رصيد مش كافي)** ثم تقارير الفواتير: تسلسل أرقام الفواتير **مفيش فيه فجوة**.
4. **مرتجع جزئي كاش** ثم **إرجاع كامل المبلغ**: في الحالة التانية تأكد إن الفاتورة اتقفلت فعلاً (كانت بتفشل قبل C-06) — راجع التاب على جهاز تاني كمان.
5. **مرتجع بـ رصيد المتجر (store_credit)**: لازم يحترم السقف ويسجّل `partialRefundAmount`، ومابيتسجّلش كاش لاحقاً. وبعدين اخصم الرصيد في فاتورة → تقرير الوردية يقول «رصيد استبدال مُصدر» و«مُستخدم»، والاتنين **مش جزء من الكاش**.
6. **تقفيل وردية**: اضغط مرة، وافتح/اقفل بسرعة أو دبل كليك → تقرير Z واحد، مصروف تقفيل واحد، سند خزينة واحد، والتقرير فيه `closedAtIso`.
7. **وردية فيها فواتير Split و Exchange مدفوعة فيزا**: «الكاش المتوقع» مطابق للموجود في الدرج.
8. **استلام مشتريات (GRN) في فرع غير المفتوح**: رصيد/تكلفة الفرع المستلم بس اللي يتغيروا، والمتوسط المرجّح يتغير صح.
9. **الطلب الذاتي بالـ QR** مع قطع الشبكة → الطلب يظهر للكاشير بعد عودة الاتصال وميبقاش `cancelled`.
10. **التحصيل الآجل B2B**: حصّل ثم اقفل التاب فوراً → الرصيد مخفّض بالفعل بعد إعادة الفتح.
11. **نسخة احتياطية كاملة** ثم استرجاع: كل السجلات (سندات الخزينة، دفتر الجملة، مواعيد الصالون، مخزون الجيم...) ترجع، وميوقفش الاسترجاع عند أي مفتاح تالف.
12. **جهازين**: احذف فاتورة من جهاز → لازم تختفي من الجهاز التاني (H-11)، واسجّل بيع من الجهاز التاني → يظهر من غير ما يرجّع المحذوف (C-10).
13. **الصلاحيات**: افتح `/?role=admin` أو `/?app=admin` على جهاز كاشير **بدون** إدخال PIN → لازم يفتح كاشير عادي، وسجل التدقيق فيه محاولة توسيع صلاحيات.
14. **ترخيص**: من بوابة المالك اضغط «إلغاء الترخيص» لجهاز شغّال → الجهاز لازم يقفل خلال 5 دقايق أو عند رجوع التركيز للنافذة (مش محتاج إعادة تحميل).
15. **بوابة المالك**: قائمة التراخيص — الحالة بقت من سجل الترخيص نفسه، والتأكد إن قائمة الأجهزة لسه بتظهر كل الأجهزة اللي ليها ترخيص.
16. **`/api/store-sync`**: من سكربت خارجي بدون `Origin` → لازم يرجع **403** (الأجهزة والمتصفح بيبعتوا الـ header، فالمزامنة العادية ماتتأثرش).
17. **تأسيس جهاز جديد**: جرّب تدخل `1234` كـ PIN → لازم يترفض، و`9087` يعدّي.
18. **بوابة الدفع SaaS** (لو مفعّلة): إرسال إثبات تحويل مرتين بنفس المرجع (يعدّي مرة) ثم بعد القبول → 409.
19. **بانر أكواد المصنع**: غيّر رمز المالك بس → البانر **يفضل ظاهر** ويقول «باقي تأمين: المدير و الكاشير»؛ غيّرهم التلاتة → البانر يختفي و`markInitialPinHardened` يتسجل.
20. **أرقام الفواتير**: اعمل بيع، ارفض بيع بعده → الرقم بيُستخدم تاني (مفيش فجوة). وبعدين افتح نفس المتصفح في نافذة تانية (بعد مسح `hisba_web_sync_device_id_v1`) → الرقم يبدأ من جديد في سلوت مستقل ومش بيعيد رقم موجود.
21. **نسخة مستقلة مولّدة** (`standaloneKeygenBuilder`): افتح الملف المولّد على `file://` → مش المفروض يقول «boot مُعبَّث به» ولا يقفل على وضع الكاشير (ده كان بيحصل قبل D-03).

---
## 7. المخاطر المتبقية / محتاجة قرار من صاحب المشروع

### 7.1 اتنفّذت خلاص (قرارات المالك) ✅

| القرار | اللي اتعمل |
|---|---|
| **أكواد المصنع** | المعالج بيرفضها، والبانر الإجباري مش بيتقفل غير لما الأدوار التلاتة (مالك/مدير/كاشير) تبقى مخصّصة. الأكواد المشحونة نفسها (`1234`/`2222`/`0000`) لسه موجودة في الكود كحالة أولية للتأهيل، لكن مستحيل تكمل معاها — ده اللي كان مطلوب. |
| **إضافة حساب مالك** | القائمة السيرفرية بقت إضافية (الحسابين المشحونين ثابتين) + تحذير إن `firestore.rules` لازم تتحدّث معاها. أي حساب إضافي بياخد قراءة الـ API، والكتابة على Firestore مقصورة على الحسابين المشحونين عن قصد (أضيق نطاق صالح). |
| **دوران مفتاح Ed25519** | **مش بيتعمل** عن قصد: تدوير = بناء نسخة جديدة بـ `HESBA_LICENSE_PUBLIC_KEY_HEX` جديد + إعادة إصدار كل الرموز. أي حل تاني كان هيرفض تراخيص العملاء الحاليين. |
| **تسلسل الفواتير بين النسخ** | اتحل بلا ما نكسر ترقيم موجود: هوية الطرف مثبّتة، والحجز بقى لكل جهاز (D-01). لو حبيت ترقيم مشترك على كل الأجهزة، احتاج `terminalCode` موحّد — قولّي وأعمله. |
| **رصيد المتجر (`store_credit`)** | بقى **دفتر التزامات** كامل: المرتجع بيسجّل `storeCreditOpenedAmount` (اللحظة اللي المتجر بقى مدين فيها) والفاتورة اللي بتستهلك الرصيد بتسجّل `storeCreditRedeemedAmount`، والاتنين بيتجمّعوا في تقرير الوردية (`storeCreditOpenedTotal`/`storeCreditRedeemedTotal`) وبيوصلوا السحابة على مستوى الفاتورة والتقرير. **مش بيتحوّلوا كاش** — الرصيد بيفضل رصيد ويخصم من مشتريات جاية. |
| **مفتاح استرجاع النسخة الاحتياطية (D-06)** | النسخة الكاملة كانت بتتفتح **على نفس الجهاز بس** (السيريال هو ملح التشفير)، يعني لو الجهاز ضاع أو المتصفح اتمسح البيانات المشفرة تضيع معاه. بقى فيه مفتاح استرجاع (12 حرف) بيتولّد ويُحفظ على ورق/فلاشة: الملف بيتقفل بـ `HSB_REC_V1$` (PBKDF2-SHA256 210k + Encrypt-then-MAC) ويتفتح **على أي جهاز** بالمفتاح، وبيرفض أي تعديل. من غيره سلوك النسخة زي ما كان. |
| **التجديد التلقائي للترخيص (D-07)** | بما إنك بتبيع **بالاشتراك السنوي وكمان الدائم**: التجديد نفسه بيتعمل من بوابة الاشتراكات (بترجع رمز موقّع جديد). اللي اتصلح: لو اشتراك سنوي **اتلغى** وصف الجهاز اتشال من البوابة، الجهاز كان بيفضل يبيع على آخر رمز محفوظ لحد تاريخ انتهائه — دلوقتي `not_found` بيلغي الترخيص المحلي فوراً، والتراخيص الدائمة (`LIFETIME` بلا `exp`) عمرها ما بتتأثر. |
| **تغطية آلية للواجهة (D-08)** | اتضاف `tests/interface-flows.test.ts` على نفس المشغّل الموجود (مفيش أي مكتبة جديدة): بيختبر قواعد التأسيس (رفض أكواد المصنع)، مسار النسخة الاحتياطية المشفّرة (رفض بدون مفتاح + عدم كتابة أي حاجة)، ورفض أي ملف فارغ/تالف بدل مسح البيانات. `bun run test` بقى 9 حزم. |
| **حدود الرصيد كمفاتيح صلاحية (D-09)** | المالك قال إنه عايز **يحدد** بأي نظام: كل حد بقى مفتاح في «سقف نسبة الخصم» و«سقف نسبه السداد من رصيد الاستبدال (%)» و«صلاحية رصيد الاستبدال (ايام)». مقفول = بدون حد / ما بينتهيش، مفتوح = الرقم بيتطبق. الافتراضي زي القديم، والرصيد المنتهي بيتشال من الكاشير أوتوماتيك. |

### 7.2 لسه محتاج قرارك

| # | البند | الوضع الحالي ولماذا لا أُقرِّر |
|---|---|---|
| 1 | **`HESBA_ALLOWED_ORIGINS`** | ما فيش قيمة في `.env` عندي، والقيمة الفاضية = نفس الأصل + localhost + run.app، ما فيش ثقب CSRF. تعديلها لدومين غير حقيقي هيكسر المزامنة. |
| 2 | ~~**حد الصرف من رصيد المتجر**~~ → **اتنفّذ (D-09)** | المالك قال: «مفيش حد وما بينتهيش، وبكمان نعمله يكون فيه إمكانية للتحديد بين الاختيارين كصلاحية». اتعملت **3 مفاتيح صلاحية** في شاشة الصلاحيات: سقف نسبة الخصم، سقف نسبة السداد من رصيد الاستبدال، وصلاحية الرصيد (بالأيام). الافتراضي = نفس السلوك القديم بالظبط، وأي إعداد قديم مش متسجل بيتعامل كـ«زي ما كان». |

---

**ملاحظة أخيرة:** كل التعديلات اتحفظت على القرص **بس**. مفيش `git commit` ولا `push` ولا مجلد جديد — اتراجع من GitHub Desktop براحتك، ولو حصل تعارض بين قاعدتك التشغيلية وبند فوق، البند متروك لك.
