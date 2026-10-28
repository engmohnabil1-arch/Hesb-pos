# HESBA Bench — اختبارات الحمّل والتكامل بعد الاستخدام الفعلي

سكربتات قياس حقيقية (كود الإنتاج نفسه، مش محاكاة) للإصلاحات P1–P3 واختبارات التزام المزامنة P2 على **Firestore emulator محلي** — مفيش أي لمسة على الإنتاج ومفيش مفاتيح مطلوبة.

## التشغيل السريع

```bash
npm ci                    # مرة واحدة
npm run bench:load        # اختبارات الحمّل الثلاثة (بدون أي خدمات خارجية)
npm run bench:emulator    # اختبارات المزامنة على emulator (محتاج Java 21 — شوف تحت)
```

## 1) `npm run bench:load`

| السكربت | بيقيس إيه | النتيجة المقاسة وقت كتابتها |
|---|---|---|
| `bench/invoice-idempotency.mjs` | تصادم أرقام الفواتير `HSB-#####` على 1000 فاتورة + قفل الدفع المزدوج | قبل: **9 فواتير مكررة اتبدلت (خسارة 1777 ج)** و7 نقرات = 7 عمليات → بعد: **0 ونقرة واحدة** |
| `bench/filter-render.mjs` | فلترة + رسم جدول المخزون على 10k منتج (قبل: كل keystroke / بعد: memo + نافذة 100) | جلسة بحث: **3620ms → 14.7ms** — فتح الصفحة: **181.6ms → 1.6ms (110x)** |
| `bench/persist-burst.mjs` | دورة الكتابة المشفرة في `App.tsx` (17 عملية تشفير) على 10k منتج + 1000 فاتورة | **182ms تجميد main thread لكل تغيير حالة قبل الإصلاح** — والـ debounce بيجمّع الـ bursts ويوّجلها 200ms |

ملاحظات صدق القياس:
- القياس جوه Node بـ `localStorage` polyfill — أسرع من متصفح حقيقي (localStorage بيعمل sync disk I/O) → الأرقام **حد أدنى**.
- الرسم بـ `renderToString` (أرخص من DOM حقيقي + layout + hydration).

## 2) `npm run bench:emulator`

لازم **Java 21+** (JRE كفاية). لو مفيش:

```bash
curl -sL -o /tmp/jre.tar.gz "https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jre/hotspot/normal/eclipse"
mkdir -p ~/.jre && tar -xzf /tmp/jre.tar.gz -C ~/.jre --strip-components=1
export PATH="$HOME/.jre/bin:$PATH"
```

الاختبارات (session واحدة، كل واحد بيرجع non-zero عند الفشل):

| الاختبار | بيمنع إيه |
|---|---|
| `seed` | يولّد كتالوج 10 منتجات أونلاين |
| `fresh-wipe` | push من عميل unreachable بـ cache فاضي **ما يمسحش** مستند السحابة (كان بيمسح 10 → 1 قبل تصحيح الـ phantom-empty baseline) |
| `offline` | الـ offline push ما يسيبش حالة جزئية، وبعد reconnect الـ payload كامل |
| `race-after` | السباق: push متزامن لفرعين ما يمسحش كتالوج الأونر (كان بيتكرّر على الكود القديم `getDoc → setDoc`) |

### إعادة اختبار السباق على الكود القديم (قبل الإصلاح)

```bash
mkdir -p /tmp/hesba-before && git show b3aac4e8:src/utils/firebaseSync.ts > /tmp/hesba-before/firebaseSync.old.ts
STORE_CODE=benchbefore TREE_MOD=/tmp/hesba-before/firebaseSync.old.ts npx tsx bench/emulator/fresh-wipe.mjs
```

(شجرة السباق القديمة `getDoc → setDoc` كانت بتعيد إنتاج فقدان الكتالوج 10 → 1 على الـ emulator.)

## إعدادات

- `STORE_CODE` — يعزل مستند كل عملية اختبار (الافتراضي `benchstore01`).
- قواعد `bench/emulator/firestore.rules` مفتوحة **للمحاكي المحلي فقط** — مش للإنتاج.
- المشروع المحاكي: `basic-grid-msmzh` (نفس `projectId` في `firebase-applet-config.json`) — بيانات وهمية جوّه emulator، مفيش أي كتابة على إنتاج.
