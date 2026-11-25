# خزنة المطور الخاصة — سلطة توقيع التراخيص (Ed25519)

هذا المجلد معزول تماماً خارج تطبيق العملاء (`src/`, `public/`, `dist/`) ولا يُرفع ضمن حزم الويب أو الكاشير.

## آلية الأمان (Zero-Secret Client Bundle)
- **تطبيق العميل** يحتوي فقط على **المفتاح العام (Public Key)** للتحقق من صحة التوقيع (`verify`)، ولا يمكنه رياضياً توليد أي ترخيص أو توكن فك قفل.
- **المفتاح الخاص (Private Key)** يُحفظ فقط إما في:
  1. متغير البيئة المحمي على الخادم **`HESBA_LICENSE_PRIVATE_KEY_HEX`** (من `Settings > Secrets` في الإنتاج).
  2. أو الملف المحلي **`developer-vault/hesba-private-key.local.json`** (مُدرج في `.gitignore` بصلاحيات `0600` ولا يُرفع إلى Git أو Google Drive).

## تهيئة وتوليد أو استيراد مفتاح التوقيع (Ed25519)
### الطريقة 1 — بضغطة زر من استوديو المطور (Owner Drive Sync)
1. افتح تبويب **«التراخيص السحابية وإيقاف الأجهزة»** داخل الاستوديو.
2. اضغط **«تهيئة وتوليد مفتاح توقيع Ed25519 الآن على السيرفر»** أو اختر **«لديّ مفتاح خاص سابق»** لاستيراد ملف `hesba-private-key.local.json` أو لصق نص الـ Hex (64 حرفاً).
3. عند الضغط على زر **«توليد كود التفعيل وملف (.hesbalic) الآن»** يقوم الخادم تلقائياً بتهيئة المفتاح إن لم يكن موجوداً ثم يوقّع الترخيص فوراً.
4. إذا أنشأت مفتاحاً جديداً يختلف عن المفتاح الافتراضي، احرص على تنزيل نسخة احتياطية (`hesba-private-key.local.json`) وإعادة مزامنة حزم Drive/الأوفلاين لتضمين المفتاح العام المطابق.

### الطريقة 2 — من سطر الأوامر (CLI)
- توليد مفتاح Ed25519 محلي جديد وحفظه في `developer-vault/hesba-private-key.local.json`:
  ```bash
  node developer-vault/issue-license.mjs keygen
  ```
- استيراد مفتاح خاص موجود (نص Hex أو مسار ملف JSON):
  ```bash
  node developer-vault/issue-license.mjs import-key --key <64_HEX_OR_PATH> --force
  ```
- فحص حالة المفتاح الفعلي والمفتاح العام (`publicKeyHex`):
  ```bash
  node developer-vault/issue-license.mjs status
  ```

## أكواد القطاعات المعتمدة (بما في ذلك الصالونات الموحدة والمفصولة)
`RST`, `CAF`, `SWT`, `MIL`, `MKT`, `FAS`, `GYM`, `ELC`, `BKS`, `PRF`, `VEG`, بالإضافة إلى:
- `SLN`: صالون وتجميل (موحد)
- `SAL-MEN`: صالون حلاقة رجالي مستقل
- `SAL-WOMEN`: كوافير وبيوتي سنتر حريمي مستقل

## طرق إصدار التراخيص
1. **النسخة الرسومية المستقلة (أوفلاين 100% أو مع السحابة)**:
   - افتح الملف `Hesba-Private-Authority.html` مباشرة في المتصفح (أو انقله لفلاشة USB / الهاتف).
   - أو شغّله محلياً لتمكين النشر السحابي المباشر لعملاء Firestore:
     ```bash
     node developer-vault/start-authority.mjs
     ```
     ثم افتح `http://127.0.0.1:4545/` وسجّل الدخول بحساب Google المعتمد (`engmohnabil1@gmail.com`).
   - لإعادة بناء `Hesba-Private-Authority.html` بعد أي تعديل:
     ```bash
     node developer-vault/build-authority-html.mjs
     ```
2. **أداة سطر الأوامر (CLI)**:
   - إصدار كود وملف `.hesbalic`:
     ```bash
     node developer-vault/issue-license.mjs issue --serial HSB-XXXX-XXXX --activity SAL-MEN --days 365 --name "صالون جنتلمان" --out ./client.hesbalic
     ```
   - إصدار توكن فك قفل قطاع / طوارئ (`HSB2U`):
     ```bash
     node developer-vault/issue-license.mjs unlock --serial HSB-XXXX-XXXX --days 7
     ```

