# خزنة المطور الخاصة — سلطة توقيع التراخيص (Ed25519)

هذا المجلد معزول تماماً خارج تطبيق العملاء (`src/`, `public/`, `dist/`) ولا يُرفع ضمن حزم الويب أو الكاشير.

## آلية الأمان (Zero-Secret Client Bundle)
- **تطبيق العميل** يحتوي فقط على **المفتاح العام (Public Key)** للتحقق من صحة التوقيع (`verify`)، ولا يمكنه رياضياً توليد أي ترخيص أو توكن فك قفل.
- **المفتاح الخاص (Private Key)** محفوظ فقط داخل `hesba-private-key.local.json` (مُدرج في `.gitignore`) على جهاز المطور.

## طرق الاستخدام
1. **النسخة الرسومية المستقلة (أوفلاين 100% أو مع السحابة)**:
   - افتح الملف `Hesba-Private-Authority.html` مباشرة في المتصفح (أو انقله لفلاشة USB / الهاتف).
   - أو شغّله محلياً لتمكين النشر السحابي المباشر لعملاء Firestore:
     ```bash
     node developer-vault/start-authority.mjs
     ```
     ثم افتح `http://127.0.0.1:4545/` وسجّل الدخول بحساب Google المعتمد (`engmohnabil1@gmail.com`).
2. **أداة سطر الأوامر (CLI)**:
   - إصدار كود وملف `.hesbalic`:
     ```bash
     node developer-vault/issue-license.mjs issue --serial HSB-XXXX-XXXX --activity RST --days 365 --name "اسم المحل" --out ./client.hesbalic
     ```
   - إصدار توكن فك قفل قطاع / طوارئ (`HSB2U`):
     ```bash
     node developer-vault/issue-license.mjs unlock --serial HSB-XXXX-XXXX --days 7
     ```
