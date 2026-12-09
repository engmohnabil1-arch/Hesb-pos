# مراجعة أمنية للكود — Hesba POS API (Static Audit)

- **التاريخ:** 2025 (مراجعة قراءة فقط)
- **النطاق:** `server.ts` (4,093 سطر) + `agentMail.ts` (225 سطر)
- **المنهج:** قراءة الكود وتتبع قرارات المصادقة/التخويل — **بدون أي طلبات شبكة وبدون أي تعديل في السلوك**
- **هذا التقرير:** لا يدّعي نتائج اختبار ديناميكي. كل بند موسوم بحالته الصريحة.

## ملخص تنفيذي

السيرفر منضبط أمنيًا أكثر من المتوقع: مصادقة المالك عبر Firebase ID Token، توكنات جلسة مخزّنة كهاش SHA-256 مع `timingSafeEqual`، PIN للمزامنة مخزّن عبر scrypt مع قفل بعد 5 محاولات (15 دقيقة)، تذاكر SSE أحادية الاستخدام، تتبّع QR محمي بتوكن، Paymob HMAC-SHA512 مع idempotency بمفتاح معاملة البوابة، وAgentMail Webhook موقّع بـ Svix مع dedup.

لا توجد **ثغرة مؤكدة** من قراءة الكود وحده. البنود أدناه إما **ملاحظات/confirmations** أو **فرضيات تحتاج اختبارًا ديناميكيًا** — ولا يُبلَّغ عنها كثغرات مثبتة.

---

## 1) توزيع المصادقة على المسارات

| الفئة | المسارات | الآلية |
|---|---|---|
| **مالك فقط** (`requireVerifiedOwner`) | vault/*، agentmail (inbox/send)، store-sync/health، saas/admin/*، vault/parse-menu | Firebase ID Token + allowlist إيميلات المالك |
| **صاحب/جهاز** (`requireDeviceOrOwner`) | einvoice/zatca/submit، einvoice/eta/submit، menu/parse-images | Bridge token (32–128 حرف) أو owner token |
| **جلسة متجر** (`authenticateStoreRequest`) | store-sync/state، push، sse-ticket | `x-hesba-sync-token` مقابل هاش SHA-256 |
| **توكن هاردوير محلي** | hardware/print-network، biometric-test، gate-test | `x-hesba-hw-token` + CORS Origin + قائمة وجهات LAN |
| **Webhook موقّع** | saas/webhook/paymob (HMAC-SHA512)، AgentMail (Svix) | توقيع البوابة + idempotency |
| **Public-by-design** | health (عام/منيو/einvoice)، license/public-key (للأونر فقط فعليًا)، saas/plans، store-sync/public-menu، qr-order، qr-order-status (محمي بـ tracking token) | بلا مصادقة أو بتوكن تتبع |

## 2) نقاط قوة مثبتة بالكود

1. **Vault:** كل `/api/vault/*` وراء `requireVerifiedOwner`، مع حظر إنتاجي كامل تحت `IS_PROD` (المسار `'/api/vault'` في الـ blocklist). المفتاح الخاص لا يُرسَل عبر أي مسار ظاهر في الجرد.
2. **Einvoice:** الـ submit للخارجين (ZATCA/ETA) وراء `requireDeviceOrOwner` — تاريخيًا كان مفتوحًا، وتم إصلاحه (تعليق audit 2.5).
3. **Store-sync pairing:** جهاز جديد (غير admin) يحتاج session token قائم **أو** جلسة مالك — منع حقن جهاز "full" بمعرفة PIN فقط؛ وهناك قفل 5 محاولات/15 دقيقة عبر scrypt + salt.
4. **Hardware:** الوجهة مُقيَّدة بـ RFC1918 + allowlist منافذ، والتوكن المحلي يُقارن بـ `timingSafeEqual`.
5. **Paymob webhook:** HMAC-SHA512 (timingSafeEqual)، idempotency بمفتاح `externalTransactionId`، وطلب مدفوع لا يهبط لـ failed أبدًا. غياب السر يعيد 503 (fail-closed).
6. **Device-status:** إجابة موحّدة للمجهول (`found:false, authenticated:false`) — لا أوراكل عدّ تراخيص؛ التوكن الموقّع يظهر فقط للمالك للحيازة (claim-token hash) أو الأونر.
7. **QR tracking:** يتطلب `trackingToken` إلزاميًا مع مقارنة توقيت ثابتة؛ الـ orderId وحده لا يكفي، والرد يعيد السجل كاملًا **فقط** بعد تطابق التوكن.
8. **Public menu:** إزالة stock levels وbarcodes وthresholds (audit C-03) — تُبقي الاسم/السعر/الصورة/التوافر فقط.
9. **AgentMail:** تحقق Svix قبل أي معالجة، dedup بـ `event_id` (حد 10k)، وraw body قبل `express.json()`.

## 3) فرضيات تستحق اختبارًا ديناميكيًا (غير مؤكدة)

| الفرضية | لماذا قد تكون مشكلة | الاختبار الحاسم (لا يُنفَّذ هنا) |
|---|---|---|
| طلبات store-sync من **غير-المتصفح** (لا Origin) تُقبل على loopback/RFC1918 host | أي عملية محلية/سكربت على نفس الشبكة يمكنه دفع الحالة لو عرف الـ storeCode | تجربة محلية بـ device token مجهول + غياب Origin على host RFC1918 |
| `qr-order` بلا مصادقة مع rate-limit 25/min/IP | spam في غرف حقيقية عبر عناوين IP متفرقة | اختبار flood محسوب على fixture محلي فقط |
| `checkout` بلا مصادقة يخلق طلبات بمعرفة serial فقط | إغراق طلبات SaaS وهمية | fuzz محدود على بيئة معزولة |
| `store-sync/push` يعتمد `deviceId` يُرسله العميل | انتحال هوية جهاز داخل الغرفة لو عُرف توكن الجلسة | اختبار بتوكنين مملوكين |
| فجوات إرسال public-menu لـ variants/modifiers | قد تسرّب أسعارًا/توافرًا أعمق من المقصود | مقارنة حقل-بحقل مع كتالوج داخلي |

**ملاحظة منهجية:** هذه فرضيات وليست نتائج. أي ادعاء ثغرة يحتاج دليلًا ديناميكيًا بـ positive/negative control على fixture مملوك.

## 4) ملاحظات كود/صيانة

- **لا يوجد global error handler** في Express: الاستثناءات غير الملتقطة داخل handlers غير الـ async قد تنتهي بـ HTML عام أو hang. يُفضَّل error middleware بـ `{ok:false, code, error}` موحّد.
- **(مُصلَح في المرحلة ٣)** حدود الجسم: 10mb افتراضيًا لكل المسارات و25mb فقط على menu parse؛ JSON فاسد يصل للـerror handler الموحّد (400 `INVALID_JSON`) بدل HTML.
- **(مُصلَح في المرحلة ٣)** rate-limit جديد: checkout ‏20/ساعة لكل (IP+serial) وstore-sync/push ‏120/دقيقة لكل (IP+room+sector)، إضافة للموجود (menu parse، agentmail send، store-sync pin، qr-order، transfer-proof).
- **(مُصلَح في المرحلة ٣)** مسارات متوازية `/api/v1/*` عبر إعادة كتابة قبل التوجيه، مع هيدر `X-Hesba-Api-Version: v1`؛ السطح القديم بلا إصدار ما زال يعمل.

## 5) حدود التغطية

- المراجعة **ساكنة فقط**: لم تُبثّ أي طلبات، ولم تُختبر Firebase Rules (`firestore.rules` 1,375 سطر) ولا سلوك العميل (React) ولا السيرفر المشغّل فعليًا.
- لم تُفحص `scripts/privateCoreBuilder.ts` ولا أدوات `developer-vault/` خارجيًا beyond ما كُشف في الكود.
- حالة **INCONCLUSIVE** على كل فرضية في القسم 3 إلى أن يُنفَّذ اختبار ديناميكي مأذون.

## 6) توصيات مرتبة

1. **(أمان) ✅ تم في المرحلة ٣** — Global error handler أخير + حدود جسم (10mb افتراضي، 25mb menu parse فقط).
2. **(أمان) ✅ تم في المرحلة ٣** — Rate-limit على checkout (20/ساعة IP+serial) وstore-sync/push (120/دقيقة IP+room+sector).
3. **(أمان)** اختبار ديناميكي مأذون للفرضيات الخمس على fixture محلي (بيانات وهمية بلا إنتاج).
4. **(قابلية صيانة) ✅ تم في المرحلة ٣** — `/api/v1/*` متوازية عبر إعادة كتابة؛ القديم بلا إصدار ما زال مدعومًا (لا كسر للعملاء).
5. **(تشغيل)** الـ push للـ commits المحليين (OpenAPI) ينتظر موافقتك — لا علاقة له بهذه المراجعة.
