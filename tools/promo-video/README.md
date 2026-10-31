# فيديو «حِسبة» التعريفي — سكربت التسجيل والصوت

فيديو تعريفي بيتسجل **من الموقع الحقيقي** (مش رسومات) ومعاه تعليق صوتي مصري: بطاقة بداية، جولة على
الأقسام، تجربة الكاشير (بإضافة أصناف + **تفعيل خصم ١٠٪** + بيع)، حاسبة التوفير، الأسئلة، وبطاقة نهاية.

المواصفات: 1280×720 · 30fps · H.264 + AAC · `+faststart` · بدون موسيقى خلفية.

## اللي محتاجه
- `npm i -D --no-save --legacy-peer-deps puppeteer-core @sparticuz/chromium ffmpeg-static`
  (`@sparticuz/chromium` بيجي بمكتباته، و`ffmpeg-static` فيه `libx264`)
- سيرفر الموقع على `http://127.0.0.1:3000` (`npx vite --port=3000 --host=0.0.0.0`)
- الصوت: `pip install --target /tmp/pylibs edge-tts` (اقرأ `voiceover.md` للسطور والتفاصيل)

## مصاعب البيئة (اتحلت مرة واحدة — متضيّعهاش)
1. **كروميوم السيرفر ناقص مكتبات نظام** (`libnspr4.so`, `libnss3.so`, `libnssutil3.so`) ومفيش root
   لتثبيت `apt`. الحل: تنزيل `.deb` من `deb.debian.org` وفكّهم في `/tmp/chlibs/root`، وبعدها:
   ```bash
   export LD_LIBRARY_PATH=/tmp/chlibs/root/usr/lib/x86_64-linux-gnu:/tmp/chlibs/root/lib/x86_64-linux-gnu:/tmp
   ```
2. **مفيش خطوط في الكونتينر** → كل النصوص العربية بتطلع فاضية (الصفحة بترسم والكلام مش باين).
   الحل: `fonts.css` (Tajawal عربي base64) بيتحقن بـ`addStyleTag`، وكروت البداية/النهاية بتستخدم
   `'Cairo'` من خطوط الموقع (لأن `Tajawal` بتاع الموقع بيتعارض مع المستورد).
3. **زرار الخصم في المحاكي مش زرار نص**: النص بيبدأ بـ«خصم ١٠٪» وبيطول، فالبحث بالنص بيفشل.
   الصح: `document.querySelector('button[aria-pressed]')` (الزرار ده هو مفتاح الخصم).
4. **التسجيل CDP Screencast** (`Page.startScreencast`) مش لقطات متقطعة، والفريمات بتتحول لـ30fps
   ثابت بسلسلة روابط ثم `ffmpeg -framerate 30`.

## التشغيل
```bash
export LD_LIBRARY_PATH=/tmp/chlibs/root/usr/lib/x86_64-linux-gnu:/tmp/chlibs/root/lib/x86_64-linux-gnu:/tmp
node tools/promo-video/record.cjs      # فريمات في /tmp/frames + frames.json + scenes.json
# بعدها: بناء سلسلة 30fps من frames.json ثم:
node_modules/ffmpeg-static/ffmpeg -framerate 30 -i /tmp/seq/%05d.jpg \
  -vf "scale=1280:720,format=yuv420p" -c:v libx264 -preset medium -crf 20 \
  -movflags +faststart -an hesba-promo-silent.mp4
# ثم تركيب الصوت على scenes.json بـ adelay + amix (التفاصيل في voiceover.md)
```

## ملاحظات
- الفيديو النهائي مش متتبّع في git (ثنائي ~4MB) — بيتسلّم كملف أو يترفع على يوتيوب/فيسبوك.
- عايز نسخة رأسية 9:16 للسوشيال؟ غيّر `setViewport` لـ`720×1280` وأعد التسجيل وأعد تركيب الصوت.
- الموسيقى الخلفية مش مضافة عن قصد (حقوق استخدام) — لو المالك جاب مقطوعة مرخّصة تتضاف في مونتاج.
