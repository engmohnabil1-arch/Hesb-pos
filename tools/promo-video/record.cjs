const puppeteer = require('puppeteer-core');
const Chromium = require('@sparticuz/chromium').default;
const fs = require('fs');
const path = require('path');
const FONT_CSS = fs.readFileSync(path.join(__dirname, 'fonts.css'), 'utf8');
const DIR = '/tmp/frames';
const W = 1280, H = 720;
const TIMINGS = fs.existsSync('/tmp/vo/timings.json') ? JSON.parse(fs.readFileSync('/tmp/vo/timings.json', 'utf8')) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hold = (k, extra = 500, fallback = 3200) => Math.round((TIMINGS[k] ? TIMINGS[k] * 1000 : fallback) + extra);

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

  const client = await page.createCDPSession();
  const frames = [];
  const marks = {};
  let writing = Promise.resolve();
  client.on('Page.screencastFrame', (ev) => {
    const meta = ev.metadata || {};
    const file = path.join(DIR, 'f' + String(frames.length).padStart(5, '0') + '.jpg');
    frames.push({ file, ts: meta.timestamp || Date.now() / 1000 });
    writing = writing.then(() => fs.promises.writeFile(file, Buffer.from(ev.data, 'base64'))).catch(() => {});
    client.send('Page.screencastFrameAck', { sessionId: ev.sessionId }).catch(() => {});
  });
  const t0 = Date.now() / 1000;
  await client.send('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  await sleep(250);

  const mark = (k) => { marks[k] = +(Date.now() / 1000 - t0).toFixed(3); };
  const fill = async (k) => {
    const spent = Date.now() / 1000 - t0 - marks[k];
    const target = hold(k) / 1000;
    if (target > spent) await sleep((target - spent) * 1000);
  };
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
    await sleep(200);
    await page.mouse.click(box.x, box.y);
    return true;
  };

  mark('intro');
  await showCard(CARD1, hold('intro'));

  mark('hero');
  await scrollTo(await top('story') - 40, 2000);
  await fill('hero');

  mark('features');
  await scrollTo(await top('features') - 40, 1500);
  await fill('features');

  mark('sectors');
  await scrollTo(await top('sectors') - 40, 1400);
  await sleep(500);
  await clickText('ملابس وأحذية');
  await fill('sectors');

  mark('sim');
  await scrollTo(await top('try') - 30, 1500);
  await clickText('شوربة عدس'); await sleep(650);
  await clickText('شاي بالنعناع'); await sleep(650);
  await clickText('مخلل'); await sleep(750);
  const discountClicked = await page.evaluate(() => {
    const btn = document.querySelector('button[aria-pressed]');
    if (!btn) return false;
    btn.scrollIntoView({ block: 'center' });
    const r = btn.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, pressed: btn.getAttribute('aria-pressed') };
  });
  if (discountClicked && typeof discountClicked === 'object') {
    await page.mouse.move(discountClicked.x, discountClicked.y, { steps: 12 });
    await sleep(220);
    await page.mouse.click(discountClicked.x, discountClicked.y);
    await sleep(400);
    const state = await page.evaluate(() => {
      const b = document.querySelector('button[aria-pressed]');
      return b ? b.getAttribute('aria-pressed') : 'missing';
    });
    console.log('DISCOUNT_STATE:', state);
  } else { console.log('DISCOUNT_NOT_FOUND'); }
  await sleep(1100);
  await clickText('اطبع و بيع');
  await fill('sim');

  mark('calc');
  await scrollTo(await top('calculator') - 40, 1400);
  await fill('calc');

  await scrollTo(await top('faq') - 40, 1300);
  await sleep(1200);

  mark('outro');
  await showCard(CARD2, hold('outro'));
  await sleep(400);

  await client.send('Page.stopScreencast').catch(() => {});
  await sleep(300);
  await writing;
  await browser.close();

  fs.writeFileSync(DIR + '/frames.json', JSON.stringify({ frames }));
  fs.writeFileSync(DIR + '/scenes.json', JSON.stringify({ t0, marks, timings: TIMINGS }, null, 1));
  const last = frames[frames.length - 1].ts;
  console.log('FRAMES:', frames.length, '| المدة:', (last - frames[0].ts).toFixed(1), 'ثانية');
  console.log('SCENES:', JSON.stringify(marks));
})().catch((e) => { console.log('REC_FAIL:', e.message.split('\n').slice(0, 3).join(' | ')); process.exit(1); });
