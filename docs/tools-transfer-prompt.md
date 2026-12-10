# برومبت نقل أدوات AlphaCode — لأي AI تاني

> الفكرة ببساطة: الأدوات الـ91 دول **مش ملفات بتتنزّل كوبي**. دي قدرات مسجلة جوه برنامج AlphaCode (البيئة اللي المساعد الأول شغال بيها)، وكل أداة وراها برنامج حقيقي على الجهاز: أدوات سكان وبايثون ومتصفح وغيره.
> فأي AI تاني **مش هياخد الأدوات كوبي** — لكنه يقدر يعمل نفس القدرات عنده بأحد طريقتين:
> 1. يثبت نفس البرامج اللي ورا الأدوات على جهازه ويستعملها من التيرمينال.
> 2. لو بيئته بتدعم MCP أو أدوات مخصصة، يرفع كل أداة كخادم MCP أو سكربت غلاف (wrapper) بنفس الاسم والسلوك.
> أو أبسط حل: يشغّل نفس برنامج AlphaCode من الأساس.

---

## البرومبت الجاهز للنسخ (انسخ كل اللي تحت الخطين)

You are an autonomous AI coding/security agent. I need you to reproduce, on your own machine and inside your own runtime, a set of 91 tools that exist in another agent harness (AlphaCode). These tool names are registrations in that harness — copying the names alone does nothing. For each tool, determine what actually powers it (a real CLI binary, a Python library, a browser bridge, or a host-built-in capability) and recreate that capability in your environment.

HARD RULES:
1. Never claim a tool works until you installed its backend AND ran one real smoke test (e.g. `--version` or one tiny safe invocation). Print the actual output.
2. If a capability is built into your host (file read/write, shell, search, todo, memory...), mark it NATIVE. If it is AlphaCode-proprietary with no public equivalent (browser bridge, engagement-state engine), mark it IMPOSSIBLE-TO-COPY and say what you will use instead.
3. Do not download anything from untrusted sources. Prefer: winget/scoop/choco (Windows), `go install` for Go tools, `pip install` for Python tools, and official GitHub releases.
4. Finish with a final table: tool name | status (native / binary installed / wrapper script / MCP server / impossible) | how installed or emulated | smoke-test result.

STEP 1 — Inventory yourself: list every tool/capability you already have. Map the 91 names below against it.

STEP 2 — Host built-ins (expect these from your runtime; if missing, emulate with the closest built-in and say so):
alphagrep, apply_patch, bash, batch, bg, edit, ls, multiedit, patch, read, write, todo, plan, swarm, schedule, cron, memory, session_search, conversation_search, skill_manage, tool_help, discover_tools, doctor, mcp, initiative, self_improve, selfdev, side_panel, invalid, open, clipboard, desktop, webfetch, websearch.

STEP 3 — Installable CLI binaries. Install each, verify `--version`/`-version`/`-V`, and note the exact command that worked:
amass, assetfinder, subfinder, dnsx, httpx, httprobe, naabu, nmap, nuclei, nikto, katana, gospider, hakrawler, cariddi, gau, waybackurls, ffuf, feroxbuster, gobuster, meg, gf, anew, qsreplace, unfurl, kxss, dalfox, sqlmap, corsy, crlfuzz, tshark, exiftool, binwalk, steghide, hashcat, john, radare2, ghidra.

STEP 4 — Python libraries. `pip install` and smoke-test an import plus one tiny task:
angr, pwntools, z3, volatility3 (tool name: volatility), scrapling, jwt (install a JWT cracking/decoding tool such as jwt_tool, or recreate decode/verify/weak-secret brute-force in Python), ezdxf (support library for the CAD tools in STEP 5, not a separate tool).

STEP 5 — Recreate as your own wrapper scripts or MCP servers (same names, same behaviour):
http (one raw HTTP request with full header control), httpflow (stateful sessions with cookie jar + CSRF extraction), flag_scanner (regex scan for flag{...}/CTF{...}), challenge_classifier (file-type based CTF category guess), ctf_auto_solver (file → strings → flag scan pipeline), ctf_web_recon (headers fingerprint + missing-page control), cad_dxf (generate ASCII DXF), cad_inspect (parse DXF facts), hunt_reasoning (structured hypothesis/challenger prompts saved as notes), authorization_review (offline evidence table template), investigation (persistent engagement state file with hypotheses, attempts, oracles).

STEP 6 — API-key services (only if keys exist; otherwise mark unavailable, never fake it):
browser (needs a Firefox bridge extension — if your harness has none, say so and use fetch/scraping instead), gmail, image_generation.

STEP 7 — Report back: the table from rule 4, plus (a) anything you could not reproduce and why, (b) the exact install commands used, (c) how to invoke each recreated tool from now on.

If your runtime is itself AlphaCode, say so — then the correct reproduction is simply registering/loading the same tools in this session, not reinstalling binaries.

---

## ملحوظة مهمة للمالك

- لو الـ AI التاني **هو كمان AlphaCode** (نفس البرنامج)، فالأدوات غالبًا تظهر عنده تلقائيًا بنفس التسجيل — مفيش تنزيل أصلًا، بس تأكد من `tool_help inventory` عنده.
- لو هو برنامج تاني (Claude Code / Cursor / غيره)، فالبرومبت اللي فوق يخليه يثبت نفس البرامج الحقيقية واحد واحد ويثبت نجاحه بأمر فعلي لكل أداة.
- أدوات زي `browser` و`investigation` دي قدرات خاصة بـ AlphaCode نفسه (جسر متصفح ومحرك حالة اختراق) — دي بالذات مبتتنسخش كوبي، فالبرومبت بيطلب منه يقول ده صراحة ويقدّم بديل.
- الأسرار ومفاتيح API لأي أداة سحابية (Gmail، توليد صور) لازم تبقى مفاتيح المالك نفسه — ممنوع نسخ مفاتيح من جهاز تاني.
