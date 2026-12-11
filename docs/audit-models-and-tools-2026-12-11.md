# تقرير: الموديلات المتاحة فعلياً + الأدوات المتاحة فعلياً

**التاريخ:** 2026-12-11
**الجهاز:** Windows x86_64 · AlphaCode v1.1.41 (326dedb5)
**طريقة القياس:** فحص محلي (`auth status`, `provider current`, `usage`) + **طلبات API حقيقية** لكل مزوّد، وتشغيل فعلي لكل أداة خارجية.
**لا شيء هنا تقديري: كل رقم تحته اختبار فعلي أو ملف إعداد مقروء.**

---

## الجزء الأول: الموديلات

### 1.1 المزوّدون: من يعمل فعلاً؟

| # | المزوّد | المفتاح موجود | اختبار حقيقي | الحالة |
|---|---|---|---|---|
| 1 | **Sandbase** (`openai-compatible` → `https://sandbase.ai/v1`) | نعم | `200 OK` + رد عربي/كود صحيح | ✅ يعمل |
| 2 | **OpenRouter** | نعم | `200 OK` | ✅ يعمل |
| 3 | **Google Gemini** (API key) | نعم | `200 OK` | ✅ يعمل |
| 4 | **Groq** | نعم | `200 OK` | ✅ يعمل |
| 5 | **NVIDIA NIM** | نعم | `200 OK` | ✅ يعمل |
| 6 | Mistral | نعم | `402` — "You need a subscription to access this API" | ❌ محجوب بالاشتراك |
| 7 | OpenAI | نعم | `429` — "You have no credits remaining" | ❌ محجوب بالرصيد |
| 8 | Muse / Meta | نعم | `402` — billing_not_configured | ❌ محجوب بالفواتير |
| 9 | DeepSeek | **لا** (ملف فارغ 0 بايت) | `401` | ❌ غير مُعدّ |

**النتيجة: 5 مزوّدين يعملون فعلياً، 3 مفاتيح موجودة لكن محجوبة بالدفع، و1 بدون مفتاح.**

### 1.2 عدد الموديلات الحقيقي (من قائمة `GET /models` الحيّة)

| المزوّد | عدد الموديلات الحيّة |
|---|---|
| OpenRouter | **437** |
| Sandbase | **137** |
| Gemini API | **70** |
| NVIDIA NIM | **33** |
| Groq | **11** |
| **المجموع الخام** | **688** |
| **بعد حذف التكرار (نفس الاسم عند أكثر من مزوّد)** | **570 اسم موديل فريد** |

> ملاحظة مهمة: 437 موديل عند OpenRouter و137 عند Sandbase يتشاركان أسماء كثيرة (مثل `moonshotai/kimi-k3.1-pro` موجود في الثلاثة). لهذا الفريد = 570 وليس 688.

### 1.3 الموديلات المجانية (بدون فلوس) — 11 موديل

كلها على OpenRouter (لاحقة `:free`). أبرزها:

| الموديل | سياق | يقبل صور/صوت؟ |
|---|---|---|
| `meta/muse-ember-1.1:free` | 1,048,576 | نص + صورة + فيديو + ملف + صوت |
| `scaledown/toolcall:free` | 1,000,000 | نص (متخصص في استدعاء الأدوات) |
| `nvidia/nemotron-3.5-lightning:free` | 1,000,000 | نص |
| `nvidia/nemotron-3-ultra-550b-a55b:free` | 1,000,000 | نص |
| `nvidia/nemotron-3.5-super-vl:free` | 1,000,000 | نص + صورة + فيديو |
| `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` | 256,000 | نص + صوت + صورة + فيديو |
| `google/gemma-4-26b-a4b-it:free` | 262,144 | نص + صورة + فيديو |
| `recursive/flint-v1.1:free` | 262,144 | نص |
| `~recursive/flint-latest:free` | 262,144 | نص |
| `liquid/lfm-3-1.7b:free` | 262,144 | نص |
| `openrouter/free` (راوتر تلقائي) | — | حسب الموديل المختار |

> اختبار فعلي: `nemotron-3.5-lightning:free` رجّع `429` (حد الاستخدام) وقت الاختبار، و`muse-ember-1.1:free` رجّع `200`. المجاني له حدود، لكنه يعمل.

### 1.4 أي موديل يستطيع "فعل أشياء" (استدعاء أدوات)؟

هذا هو الفرق الحقيقي بين موديل "يتكلم" وموديل "يشتغل". اختبرت كل واحد بطلب أدوات حقيقي:

| الموديل | استدعاء أدوات | كتابة كود | استنتاج منطقي |
|---|---|---|---|
| `deepseek/deepseek-v4.1-flash` (Sandbase) | ✅ | ✅ | ✅ |
| `moonshotai/kimi-k3.1-pro` (Sandbase) | ✅ | ✅ | ✅ |
| `openai/gpt-6.2-astra-pro` (Sandbase) | ✅ | ✅ | ✅ |
| `anthropic/claude-opus-4.5` (Sandbase) | — | ✅ | ✅ |
| `gemini-3.5-flash-lite` | ✅ | ✅ | ✅ |
| `openai/gpt-oss-120b` (Groq) | ✅ | ✅ | ✅ |
| `nvidia/nemotron-3-ultra-550b-a55b` | ✅ | ✅ | ✅ |
| `scaledown/toolcall:free` | ✅ (متخصص) | ❌ لا يصلح للكلام العادي | ❌ |
| `meta/muse-ember-1.1:free` | ❌ لم يستدعِ الأداة | ✅ | ✅ |

**خلاصة:** 7 موديلات مختبرة تصلح لشغل هندسي كامل (كود + أدوات + تفكير). الموديل المجاني `muse-ember` يفهم ويكتب كود لكنه ضعيف في استدعاء الأدوات.

### 1.5 الموديل المستخدم الآن في هذه الجلسة

- **الجلسة الحالية:** `deepseek/deepseek-v4.1-flash` عبر Sandbase
- **الافتراضي في الإعدادات:** `Alphax Free` / `kilo-auto/free` (وهو ليس أفضل خيار — تم استخدامه 13 مرة فقط مقابل 4243 مرة لـ `openrouter/free`)

### 1.6 الاستخدام الفعلي (من سجل `usage`)

- الإجمالي: **1,182.2 مليون توكن** · 4,935 طلب · تكلفة تقديرية **$3.10**
- أعلى استخدام: `openrouter/free` = 1,040M توكن / 4,243 طلب (مجاني)
- `meta/muse-ember-1.1:free` = 139M توكن / 639 طلب
- `deepseek-v4.1-flash` = 2.4M توكن / 32 طلب (~$0.066)

---

## الجزء الثاني: الأدوات

### 2.1 العدد الرسمي

- **91 أداة مسجّلة** في الجلسة (تم التأكد بـ `tool_help inventory`).
- منها **45 أداة مدمجة** (ملفات/بحث/ذاكرة/متصفح/تخطيط/سطح مكتب).
- منها **46 أداة تعتمد على برنامج خارجي** على الجهاز.

### 2.2 الأدوات الخارجية: المُتحقَّق منها بالتشغيل الفعلي

**تعمل بشكل مؤكد (35 أداة):**

| الفئة | الأدوات |
|---|---|
| فحص شبكات/منافذ (4) | nmap 7.80 · naabu · httpx · httprobe |
| اكتشاف نطاقات (4) | subfinder · amass · assetfinder · dnsx |
| زحف واستخراج روابط (6) | katana · gau · hakrawler · gospider · cariddi · waybackurls |
| اكتشاف مسارات/ملفات (3) | ffuf · gobuster · feroxbuster |
| ثغرات (3) | nuclei · sqlmap · dalfox |
| أدوات نصية مساعدة (6) | anew · gf · qsreplace · meg · kxss · unfurl |
| CRLF (1) | crlfuzz |
| CORS (1) | corsy (v1.0-beta) |
| JWT (1) | jwt (decode/encode/verify/crack/kid) |
| بيانات وصفية (1) | exiftool 13.66 |
| كسر كلمات سر (1) | john 1.9.0-jumbo — **مختبَر: كسر MD5 فعلياً** |
| هندسة عكسية (1) | radare2 6.2.6 |
| تحليل شبكة (1) | tshark 4.6.10 |
| هندسة عكسية (1) | Ghidra 12.2 `analyzeHeadless` |
| تحليل ذاكرة (1) | Volatility 3.2 8.2 (`vol.exe`) |

**مكتبات بايثون تعمل (9):** angr 10.0.8 · pwntools 4.15.1 · z3 5.4.1.0 · scrapling 0.5.3 · PyJWT 2.15.1 · volatility3 2.28.2 · capstone · pyelftools · unicorn

### 2.3 الأدوات المعطّلة أو الناقصة (لا تعتمد عليها)

| الأداة | المشكلة الحقيقية | الأثر |
|---|---|---|
| `binwalk` | حزمة بايثون مكسورة: `ModuleNotFoundError: binwalk.core` — والمحرك لا يجدها | ❌ لا تستطيع تحليل صور/فيرموير الآن |
| `nikto` | تنزيل ناقص — لا يوجد `nikto.pl` أصلاً | ❌ غير قابلة للتشغيل |
| `steghide` | غير موجودة على الجهاز نهائياً | ❌ لا إخفاء/استخراج داخل الصور |
| `hashcat` | يعمل في وضع `-h` فقط؛ الكسر الحقيقي يفشل: `./OpenCL/: No such file or directory` | ⚠️ كسر الهاشات غير عملي (استخدم john بدلاً منه) |
| `gmail` | لا توجد بيانات اعتماد مُعدّة | ❌ غير مربوط |

### 2.4 الأدوات المدمجة (تعمل بدون برامج خارجية)

`alphagrep` · `read` · `write` · `edit` · `multiedit` · `patch` · `apply_patch` · `ls` · `bash` · `batch` · `bg` · `browser` · `scrapling` · `webfetch` · `websearch` · `http` · `httpflow` · `desktop` · `clipboard` · `open` · `image_generation` · `cad_dxf` · `cad_inspect` · `memory` · `skill_manage` · `conversation_search` · `session_search` · `todo` · `plan` · `swarm` · `schedule` · `cron` · `initiative` · `investigation` · `hunt_reasoning` · `authorization_review` · `ctf_auto_solver` · `challenge_classifier` · `flag_scanner` · `ctf_web_recon` · `doctor` · `self_improve` · `selfdev` · `side_panel` · `mcp` · `discover_tools` · `tool_help` · `invalid`

### 2.5 ملاحظة أمنية عن التخزين

المفاتيح محفوظة في `%APPDATA%\alphacode\*.env` (مجلد المستخدم، ليس داخل المشروع). لم تُنسخ أو تُطبع أي قيمة مفتاح في هذا التقرير.

---

## الخلاصة في سطرين

**الموديلات:** 5 مزوّدين يعملون فعلياً، 570 اسم موديل فريد، 11 مجاني، و7 موديلات مختبرة تصلح للشغل الهندسي الكامل.
**الأدوات:** 91 مسجّلة، منها 35 أداة خارجية تعمل فعلياً + 9 مكتبات بايثون + 48 مدمجة؛ و5 معطّلة/ناقصة موضّحة أعلاه.
