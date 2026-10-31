const puppeteer = require('puppeteer-core');
const Chromium = require('@sparticuz/chromium').default;
const fs = require('fs');
const path = require('path');
const FONT_CSS = fs.readFileSync(path.join(__dirname, 'fonts.css'), 'utf8');
const DIR = '/tmp/frames';
const W = 1280, H = 720;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CARD1 = `
  <div style="font-family:'Cairo','Tajawal',sans-serif;text-align:center;line-height:1.4">
    <div style="font-size:86px;font-weight:800;letter-spacing:-1px">حِسبة</div>
    <div style="font-size:30px;font-weight:700;color:#F2C078;margin-top:6px">HESBA POS</div>
    <div style="font-size:27px;margin-top:26px;max-width:900px">سيستم كاشير ومخازن عربي<br>يشتغل أوفلاين ١٠٠٪ — ١٢ قطاع</div>
  </div>`;
const CARD2 = `
  <div style="font-family:'Cairo','Tajawal',sans-serif;text-align:center;line-height:1.5">
    <div style="font-size:70px;font-weight:800">حِسبة</div>
    <div style="font-size:28px;margin-top:14px;color:#F2C078;font-weight:700">hesbapos.com</div>
    <div style="font-size:26px;margin-top:22px">واتساب ‎01151586158</div>
    <div style="font-size:20px;margin-top:22px;opacity:.85">كل شغلك محسوب</div>
  </div>`;

(async () => {
  fs.rmSync(DIR, { recursive: true, force: true });
  fs.mkdirSync(DIR, { recursive: true });
  const browser = await puppeteer.launch({
    args: [...Chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--lang=ar-EG', '--force-device-scale-factor=1'],
    executablePath: await Chromium.executablePath(), headless: 'shell',
  });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle2', timeout: 60000 });
  await page.addStyleTag({ content: FONT_CSS });
  await page.evaluate(() => document.fonts.ready);
  await sleep(2000);
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important} *{scroll-behavior:auto!important} ::-webkit-scrollbar{display:none}' });

  // ---------- screencast ----------
  const client = await page.createCDPSession();
  const frames = [];
  let writing = Promise.resolve();
  client.on('Page.screencastFrame', (ev) => {
    const meta = ev.metadata || {};
    const file = path.join(DIR, 'f' + String(frames.length).padStart(5, '0') + '.jpg');
    frames.push({ file, ts: meta.timestamp || Date.now() / 1000 });
    writing = writing.then(() => fs.promises.writeFile(file, Buffer.from(ev.data, 'base64'))).catch(() => {});
    client.send('Page.screencastFrameAck', { sessionId: ev.sessionId }).catch(() => {});
  });
  await client.send('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: W, maxHeight: H, everyNthFrame: 1 });

  const showCard = async (html, ms) => {
    await page.evaluate((h) => {
      let d = document.getElementById('promo-card');
      if (!d) {
        d = document.createElement('div');
        d.id = 'promo-card';
        d.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:#0A4D2E;color:#F6F0E3;transition:opacity .45s ease;text-align:center';
        document.body.appendChild(d);
      }
      d.style.opacity = '1';
      d.innerHTML = h;
    }, html);
    await sleep(ms);
    await page.evaluate(() => { const d = document.getElementById('promo-card'); if (d) d.style.opacity = '0'; });
    await sleep(480);
    await page.evaluate(() => { const d = document.getElementById('promo-card'); if (d) d.remove(); });
  };
  const scrollTo = (y, ms) => page.evaluate(async ({ y, ms }) => {
    const startY = window.scrollY, dy = y - startY, t0 = performance.now();
    await new Promise((res) => {
      const step = (t) => {
        const k = Math.min(1, (t - t0) / ms);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        window.scrollTo(0, startY + dy * e);
        if (k < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
  }, { y, ms });
  const top = (id) => page.evaluate((i) => {
    const el = document.getElementById(i);
    return el ? el.getBoundingClientRect().top + window.scrollY : 0;
  }, id);
  const clickText = async (text) => {
    const box = await page.evaluate((t) => {
      const els = [...document.querySelectorAll('button, a, [role="button"]')];
      const el = els.find((e) => (e.innerText || '').trim().replace(/\s+/g, ' ').startsWith(t));
      if (!el) return null;
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, text);
    if (!box) { console.log('NOT_FOUND:', text); return false; }
    await page.mouse.move(box.x, box.y, { steps: 14 });
    await sleep(220);
    await page.mouse.click(box.x, box.y);
    return true;
  };

  const clickAny = async (text) => {
    const box = await page.evaluate((t) => {
      const cands = [...document.querySelectorAll('div,span,button,a,label')].filter((e) => {
        const txt = (e.innerText || '').trim().replace(/\s+/g, ' ');
        if (!txt.startsWith(t) || txt.length > t.length + 40) return false;
        const r = e.getBoundingClientRect();
        return r.width > 40 && r.height > 16 && r.height < 90;
      });
      if (!cands.length) return null;
      cands.sort((a, b) => { const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return ra.width * ra.height - rb.width * rb.height; });
      const el = cands[0];
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, text);
    if (!box) { console.log('NOT_FOUND:', text); return false; }
    await page.mouse.move(box.x, box.y, { steps: 14 });
    await sleep(200);
    await page.mouse.click(box.x, box.y);
    return true;
  };
  // ---------- 1) intro card ----------
  await showCard(CARD1, 2400);
  // ---------- 2) hero ----------
  await sleep(700);
  await scrollTo(await top('story') - 40, 2200);
  await sleep(1800);
  // ---------- 3) features ----------
  await scrollTo(await top('features') - 40, 1500);
  await sleep(1700);
  // ---------- 4) sectors ----------
  await scrollTo(await top('sectors') - 40, 1500);
  await sleep(900);
  await clickText('ملابس وأحذية');
  await sleep(1600);
  // ---------- 5) simulator ----------
  await scrollTo(await top('try') - 30, 1600);
  await sleep(1000);
  await clickText('شوربة عدس'); await sleep(700);
  await clickText('شاي بالنعناع'); await sleep(700);
  await clickText('مخلل'); await sleep(900);
  await clickAny('خصم ١٠٪'); await sleep(1400);
  await clickText('اطبع و بيع'); await sleep(2200);
  // ---------- 6) calculator ----------
  await scrollTo(await top('calculator') - 40, 1500);
  await sleep(2200);
  // ---------- 7) faq ----------
  await scrollTo(await top('faq') - 40, 1400);
  await sleep(1500);
  // ---------- 8) outro ----------
  await showCard(CARD2, 3000);
  await sleep(400);

  await client.send('Page.stopScreencast').catch(() => {});
  await sleep(300);
  await writing;
  await browser.close();

  const meta = { frames: frames.map((f) => ({ file: f.file, ts: f.ts })) };
  fs.writeFileSync(DIR + '/frames.json', JSON.stringify(meta));
  console.log('FRAMES:', frames.length, 'المدة:', (frames[frames.length - 1].ts - frames[0].ts).toFixed(1), 'ثانية');
})().catch((e) => { console.log('REC_FAIL:', e.message.split('\n').slice(0, 3).join(' | ')); process.exit(1); });
