# فيديو «حِسبة» التعريفي — سكربت التسجيل

فيديو تعريفي بيتسجل **من الموقع الحقيقي** (مش رسومات): بطاقة بداية، جولة على الأقسام،
تجربة الكاشير التفاعلي، بطاقة نهاية بالدومين والواتساب. 1280×720، 30fps، بدون صوت.

## اللي محتاجه
- `npm i -D --no-save --legacy-peer-deps puppeteer-core @sparticuz/chromium ffmpeg-static`
  (كروميوم `@sparticuz/chromium` بيجي معاه مكتباته، و`ffmpeg-static` فيه `libx264`)
- سيرفر الموقع شغّال على `http://127.0.0.1:3000` (`npx vite --port=3000 --host=0.0.0.0`)

## مصاعب البيئة (اتحلت مرة واحدة — متضيّعهاش)
1. **كروميوم السيرفر ناقص مكتبات نظام** (`libnspr4.so`, `libnss3.so`, `libnssutil3.so`)
   ومفيش root لتثبيت `apt`. الحل: منزل الـ`.deb` من `deb.debian.org` ومتفكوك في
   `/tmp/chlibs/root`، وبعدها:
   ```bash
   export LD_LIBRARY_PATH=/tmp/chlibs/root/usr/lib/x86_64-linux-gnu:/tmp/chlibs/root/lib/x86_64-linux-gnu:/tmp
   ```
2. **مفيش خطوط في الكونتينر** → كل النصوص العربية بتطلع فاضية (الصفحة بترسم والكلام مش باين).
   الحل: `fonts.css` (خط Tajawal عربي base64) بيتحقن بـ `addStyleTag`، وكروت البداية/النهاية
   بتستخدم `'Cairo'` من خطوط الموقع نفسها (لأن `Tajawal` بتاع الموقع بيتعارض مع المستورد).
3. **التسجيل بيستخدم CDP Screencast** (`Page.startScreencast`) مش لقطات متقطعة، والفريمات
   بتتحول لـ30fps ثابت بقائمة روابط ثم `ffmpeg -framerate 30`.

## التشغيل
```bash
export LD_LIBRARY_PATH=/tmp/chlibs/root/usr/lib/x86_64-linux-gnu:/tmp/chlibs/root/lib/x86_64-linux-gnu:/tmp
node tools/promo-video/record.cjs     # بيسجل ٥٣٠+ فريم في /tmp/frames + frames.json
# بعدها: بناء سلسلة 30fps من /tmp/frames/frames.json ثم:
node_modules/ffmpeg-static/ffmpeg -framerate 30 -i /tmp/seq/%05d.jpg \
  -vf "scale=1280:720,format=yuv420p" -c:v libx264 -preset medium -crf 20 \
  -movflags +faststart -an hesba-promo.mp4
```

## ملاحظات
- الفيديو **بدون صوت** — لو محتاج تعليق صوتي أو موسيقى، تتضاف على نفس الملف في مونتاج.
- محتاج نسخة رأسية (9:16) للسوشيال؟ غيّر `setViewport` لـ`720×1280` وأعد التسجيل.
- الفيديو مش متتبّع في git (ثنائي 3.6MB) — بيتسلّم كملف أو يترفع على يوتيوب/فيسبوك، والموقع
  ممكن يشاور عليه من قسم في اللاندنج لما تقرر مكان الاستضافة.
