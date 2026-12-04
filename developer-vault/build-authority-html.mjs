#!/usr/bin/env node
/**
 * Compiles `developer-vault/authority-core.ts` into a self-contained single-file
 * Private Developer Console (`developer-vault/Hesba-Private-Authority.html`).
 * ZERO Private Key is embedded inside the generated HTML!
 */

import fs from 'fs';
import path from 'path';
import * as esbuild from 'esbuild';

const vaultDir = path.resolve(process.cwd(), 'developer-vault');
const corePath = path.join(vaultDir, 'authority-core.ts');
const outHtmlPath = path.join(vaultDir, 'Hesba-Private-Authority.html');

const bundle = esbuild.buildSync({
  entryPoints: [corePath],
  bundle: true,
  minify: true,
  format: 'iife',
  write: false,
  target: ['es2020'],
});

const bundledJs = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>سلطة التراخيص الخاصة (Ed25519) — حِسبة POS</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif; }
  body { background: #F8FAFC; color: #0F172A; min-height: 100vh; padding-bottom: 48px; direction: rtl; text-align: right; }
  .topbar { background: #0F172A; color: #FFF; padding: 14px 20px; border-bottom: 3px solid #059669; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }
  .brand { display: flex; align-items: center; gap: 12px; }
  .logo { width: 38px; height: 38px; border-radius: 10px; background: #059669; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 18px; color: #FFF; }
  .title { font-size: 15px; font-weight: 700; }
  .sub { font-size: 12px; color: #94A3B8; margin-top: 2px; }
  .wrap { max-width: 960px; margin: 20px auto; padding: 0 16px; }
  .tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
  .tab { padding: 10px 16px; border-radius: 8px; border: 1px solid #E2E8F0; background: #FFF; color: #475569; font-size: 13px; font-weight: 700; cursor: pointer; }
  .tab.active { background: #0F172A; color: #FFF; border-color: #0F172A; }
  .card { background: #FFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 20px; margin-bottom: 16px; }
  .card-title { font-size: 15px; font-weight: 700; color: #0F172A; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px solid #F1F5F9; display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  @media (max-width: 680px) { .grid-2 { grid-template-columns: 1fr; } }
  .lbl { display: block; font-size: 12px; font-weight: 700; color: #334155; margin-bottom: 6px; margin-top: 10px; }
  .inp, select, textarea { width: 100%; padding: 10px 12px; border-radius: 8px; border: 1px solid #CBD5E1; background: #F8FAFC; font-size: 13px; font-weight: 600; color: #0F172A; outline: none; }
  .inp:focus, select:focus, textarea:focus { border-color: #059669; background: #FFF; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; direction: ltr; text-align: left; font-variant-numeric: tabular-nums; }
  .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 11px 16px; border-radius: 8px; border: none; font-size: 13px; font-weight: 700; cursor: pointer; text-decoration: none; white-space: nowrap; }
  .btn-primary { background: #059669; color: #FFF; }
  .btn-primary:hover { background: #047857; }
  .btn-dark { background: #0F172A; color: #FFF; }
  .btn-dark:hover { background: #1E293B; }
  .btn-outline { background: #FFF; color: #0F172A; border: 1px solid #CBD5E1; }
  .btn-outline:hover { background: #F1F5F9; }
  .btn-danger { background: #DC2626; color: #FFF; }
  .sectors { display: grid; grid-template-columns: repeat(auto-fill, minmax(145px, 1fr)); gap: 8px; margin-top: 8px; }
  .sector { padding: 10px; border-radius: 8px; border: 1px solid #E2E8F0; background: #F8FAFC; cursor: pointer; text-align: center; }
  .sector.selected { border-color: #059669; background: #ECFDF5; color: #065F46; }
  .sector-name { font-size: 12px; font-weight: 700; }
  .sector-code { font-size: 11px; font-family: monospace; color: #059669; font-weight: 700; margin-top: 2px; }
  .token-out { background: #0F172A; color: #34D399; border: 1px solid #059669; border-radius: 10px; padding: 14px; font-family: monospace; font-size: 12px; word-break: break-all; direction: ltr; text-align: left; line-height: 1.6; margin: 12px 0; }
  .status-ok { background: #ECFDF5; border: 1px solid #A7F3D0; color: #065F46; padding: 10px 12px; border-radius: 8px; font-size: 12px; font-weight: 700; }
  .status-warn { background: #FFFBEB; border: 1px solid #FDE68A; color: #92400E; padding: 10px 12px; border-radius: 8px; font-size: 12px; font-weight: 700; }
  .status-err { background: #FEF2F2; border: 1px solid #FECACA; color: #991B1B; padding: 10px 12px; border-radius: 8px; font-size: 12px; font-weight: 700; }
  .crm-row { border: 1px solid #E2E8F0; border-radius: 10px; padding: 12px; margin-bottom: 10px; background: #FFF; display: flex; flex-direction: column; gap: 6px; }
  .toast { position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); background: #0F172A; color: #FFF; padding: 10px 18px; border-radius: 8px; font-size: 13px; font-weight: 700; display: none; z-index: 999; }
</style>
</head>
<body>

<header class="topbar">
  <div class="brand">
    <div class="logo">ح</div>
    <div>
      <div class="title">سلطة التراخيص الخاصة (Ed25519) — منظومة حِسبة</div>
      <div class="sub">أداة المطور المعزولة لتوقيع التراخيص أوفلاين وسحابياً بدون أي سر في كود العملاء</div>
    </div>
  </div>
  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
    <span id="keyStatusBadge" style="font-size:12px;font-weight:700;color:#FBBF24;">المفتاح الخاص غير محمّل</span>
    <span id="cloudAuthBadge" style="font-size:12px;font-weight:700;color:#94A3B8;"></span>
    <button type="button" id="cloudSignInBtn" class="btn btn-primary" style="padding:7px 12px;font-size:12px;display:none;" onclick="handleCloudLogin()">دخول سحابة المطور (Google)</button>
    <button type="button" id="cloudSignOutBtn" class="btn btn-outline" style="padding:7px 12px;font-size:12px;display:none;" onclick="handleCloudLogout()">خروج السحابة</button>
    <button type="button" class="btn btn-outline" style="padding:7px 12px;font-size:12px;" onclick="lockVault()">قفل الجلسة</button>
  </div>
</header>

<div class="wrap">
  <!-- PRIVATE KEY LOADER -->
  <div class="card" id="keyVaultCard">
    <div class="card-title">
      <span>1. تحميل مفتاح التوقيع الخاص (Ed25519 Private Key)</span>
      <span id="publicKeyBadge" class="mono" style="font-size:11px;color:#64748B;">Public Key: 8e662f...b6be</span>
    </div>
    <p style="font-size:12px;color:#475569;line-height:1.7;margin-bottom:12px;">
      هذا الملف لا يحتوي على أي مفتاح سري مدمج. قم باستيراد ملف <code>hesba-private-key.local.json</code> أو لصق المفتاح الخاص (64 حرفاً Hex) للتحقق من مطابقته مع المفتاح العام وتفعيل التوقيع.
    </p>
    <div class="grid-2">
      <div>
        <label class="lbl">استيراد ملف المفتاح الخاص (.json):</label>
        <input type="file" accept=".json" class="inp" onchange="handleImportKeyFile(event)" />
      </div>
      <div>
        <label class="lbl">أو لصق المفتاح الخاص يدوياً (Hex):</label>
        <div style="display:flex;gap:8px;">
          <input type="password" id="privKeyInput" class="inp mono" placeholder="64 hex chars..." />
          <button type="button" class="btn btn-dark" onclick="applyManualPrivateKey()">تفعيل</button>
        </div>
      </div>
    </div>
    <div id="keyCheckMsg" style="margin-top:10px;"></div>
  </div>

  <!-- MAIN WORKSPACE -->
  <div id="vaultWorkspace" style="display:none;">
    <div class="tabs">
      <button type="button" class="tab active" onclick="switchTab('issue', this)">إصدار ترخيص عميل (HSB2)</button>
      <button type="button" class="tab" onclick="switchTab('unlock', this)">توكن فك القفل / الطوارئ (HSB2U)</button>
      <button type="button" class="tab" onclick="switchTab('inspect', this)">فحص وتدقيق أي ترخيص</button>
      <button type="button" class="tab" onclick="switchTab('crm', this)">سجل العملاء والاشتراكات</button>
    </div>

    <!-- TAB: ISSUE -->
    <div id="pane-issue" class="pane">
      <div class="card">
        <div class="card-title">بيانات المنشأة وجهاز العميل</div>
        <div class="grid-2">
          <div>
            <label class="lbl">سيريال جهاز العميل (Device Serial):</label>
            <input type="text" id="serialInp" class="inp mono" value="HSB-2026-PRO1" placeholder="HSB-XXXX-XXXX" oninput="generateSignedLicense()" />
          </div>
          <div>
            <label class="lbl">اسم المنشأة / العميل:</label>
            <input type="text" id="customerInp" class="inp" placeholder="مثال: مطعم وكافيه السلطان" oninput="generateSignedLicense()" />
          </div>
          <div>
            <label class="lbl">رقم واتساب العميل:</label>
            <input type="tel" id="phoneInp" class="inp mono" placeholder="010xxxxxxxx" />
          </div>
          <div>
            <label class="lbl">مدة الترخيص:</label>
            <select id="durationSel" onchange="onDurationChange()">
              <option value="3">تجريبي 3 أيام</option>
              <option value="7">تجريبي 7 أيام</option>
              <option value="14">تجريبي 14 يوم</option>
              <option value="30">اشتراك شهري (30 يوم)</option>
              <option value="90">اشتراك ربع سنوي (90 يوم)</option>
              <option value="180">اشتراك نصف سنوي (180 يوم)</option>
              <option value="365" selected>اشتراك سنوي كامل (365 يوم)</option>
              <option value="LIFETIME">ترخيص دائم مدى الحياة</option>
              <option value="CUSTOM">تحديد عدد أيام مخصص</option>
            </select>
          </div>
        </div>
        <div id="customDaysWrap" style="display:none;margin-top:10px;">
          <label class="lbl">عدد الأيام المخصص:</label>
          <input type="number" id="customDaysInp" class="inp mono" value="45" min="1" max="3650" oninput="generateSignedLicense()" />
        </div>

        <label class="lbl" style="margin-top:16px;">اختر النشاط التجاري (الـ 13 نسخة قطاع):</label>
        <div class="sectors" id="sectorsGrid"></div>
      </div>

      <div class="card">
        <div class="card-title">
          <span>شهادة الترخيص الموقّعة رقمياً (Ed25519)</span>
          <span id="expirySummaryBadge" style="font-size:12px;color:#059669;"></span>
        </div>
        <div id="issueErrBox" class="status-err" style="display:none;margin-bottom:10px;"></div>
        <div id="signedTokenOut" class="token-out">—</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" onclick="copySignedToken()">نسخ كود التفعيل</button>
          <button type="button" class="btn btn-dark" onclick="downloadHesbalic()">تحميل ملف ترخيص (.hesbalic)</button>
          <button type="button" class="btn btn-outline" onclick="sendWhatsApp()">إرسال للعميل عبر واتساب</button>
          <button type="button" class="btn btn-outline" onclick="saveToLocalCrm()">حفظ في سجل العملاء</button>
          <button type="button" id="pushCloudBtn" class="btn btn-primary" style="display:none;background:#0F172A;" onclick="pushToCloud()">نشر التفعيل السحابي للعميل (Firestore)</button>
        </div>
      </div>
    </div>

    <!-- TAB: UNLOCK -->
    <div id="pane-unlock" class="pane" style="display:none;">
      <div class="card">
        <div class="card-title">إصدار توكن طوارئ / فك قفل قطاع الجهاز (HSB2U)</div>
        <p style="font-size:12px;color:#475569;line-height:1.7;margin-bottom:10px;">
          يُستخدم هذا التوكن المؤقت والمقيد بسيريال الجهاز فقط لفك قفل القطاع في معالج الإعداد أو إعادة ضبط ساعة الحماية عند العميل (صالح لمدة 7 أيام فقط).
        </p>
        <div class="grid-2">
          <div>
            <label class="lbl">سيريال جهاز العميل:</label>
            <input type="text" id="unlockSerialInp" class="inp mono" value="HSB-2026-PRO1" />
          </div>
          <div>
            <label class="lbl">صلاحية التوكن (أيام):</label>
            <input type="number" id="unlockDaysInp" class="inp mono" value="7" min="1" max="30" />
          </div>
        </div>
        <button type="button" class="btn btn-dark" style="margin-top:12px;" onclick="generateUnlockToken()">توليد توكن فك القفل الموقّع</button>
        <div id="unlockTokenOut" class="token-out" style="display:none;"></div>
        <button type="button" id="copyUnlockBtn" class="btn btn-primary" style="display:none;" onclick="copyUnlockToken()">نسخ توكن فك القفل</button>
      </div>
    </div>

    <!-- TAB: INSPECT -->
    <div id="pane-inspect" class="pane" style="display:none;">
      <div class="card">
        <div class="card-title">فحص والتحقق من أي كود أو ملف ترخيص</div>
        <label class="lbl">الصق كود HSB2 أو محتوى ملف .hesbalic:</label>
        <textarea id="inspectInp" rows="4" class="mono" placeholder="HSB2...." oninput="runInspect()"></textarea>
        <div id="inspectOut" style="margin-top:12px;"></div>
      </div>
    </div>

    <!-- TAB: CRM -->
    <div id="pane-crm" class="pane" style="display:none;">
      <div class="card">
        <div class="card-title">
          <span>سجل التراخيص الصادرة (<span id="crmCount">0</span>)</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline" style="padding:6px 12px;font-size:12px;" onclick="exportCrm()">تصدير JSON</button>
            <label class="btn btn-outline" style="padding:6px 12px;font-size:12px;cursor:pointer;">
              استيراد JSON
              <input type="file" accept=".json" style="display:none;" onchange="importCrm(event)" />
            </label>
          </div>
        </div>
        <input type="text" id="crmSearch" class="inp" placeholder="بحث بالاسم أو السيريال أو الهاتف..." oninput="renderCrm()" style="margin-bottom:12px;" />
        <div id="crmList"></div>
      </div>
    </div>
  </div>
</div>

<div id="toast" class="toast"></div>

<script>${bundledJs}</script>
<script>
(function() {
  var SECTORS = [
    { code: 'RST', name: 'مطعم ومشويات' },
    { code: 'CAF', name: 'كافيه ومحمصة بن' },
    { code: 'SWT', name: 'حلواني وباتيسري' },
    { code: 'MIL', name: 'مخبوزات وبيكري' },
    { code: 'MKT', name: 'سوبر ماركت وهايبر' },
    { code: 'FAS', name: 'ملابس وأحذية' },
    { code: 'GYM', name: 'جيم واشتراكات' },
    { code: 'ELC', name: 'أدوات كهربائية' },
    { code: 'BKS', name: 'مكتبة وطباعة' },
    { code: 'PRF', name: 'عطور وبرفانات' },
    { code: 'VEG', name: 'خضار وفاكهة' },
    { code: 'SLN', name: 'صالون وتجميل (موحد)' },
    { code: 'SAL-MEN', name: 'صالون حلاقة رجالي' },
    { code: 'SAL-WOMEN', name: 'كوافير وبيوتي سنتر حريمي' }
  ];

  var selectedSector = 'RST';
  var activePrivateKeyHex = '';
  var lastIssued = null;
  var cloudUser = null;
  var PRIV_STORAGE = 'hesba_private_vault_key_hex_v2';
  var CRM_STORAGE = 'hesba_private_crm_v2';

  var core = window.HesbaAuthorityCore;
  try {
    var activePk = core.getExpectedPublicKeyHex ? core.getExpectedPublicKeyHex() : core.EXPECTED_PUBLIC_KEY_HEX;
    var pkBadgeEl = document.getElementById('publicKeyBadge');
    if (pkBadgeEl && activePk && activePk.length >= 10) {
      pkBadgeEl.textContent = 'Public Key: ' + activePk.slice(0, 6) + '...' + activePk.slice(-4);
    }
  } catch (e) {}

  function showToast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg;
    t.style.display = 'block';
    setTimeout(function() { t.style.display = 'none'; }, 2600);
  }

  function safeCopyText(text, successMsg) {
    var clean = String(text || '');
    if (!clean) { showToast('لا يوجد كود للنسخ'); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(clean).then(function() {
        showToast(successMsg || 'تم النسخ بنجاح');
      }).catch(function() {
        fallbackCopy(clean, successMsg);
      });
    } else {
      fallbackCopy(clean, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(ok ? (successMsg || 'تم النسخ بنجاح') : 'تعذر النسخ التلقائي — حدد النص واضغط Ctrl+C');
    } catch (e) {
      showToast('تعذر النسخ التلقائي — حدد النص واضغط Ctrl+C');
    }
  }

  function safeDownloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function() {
      try { document.body.removeChild(a); } catch (e) {}
      try { URL.revokeObjectURL(url); } catch (e) {}
    }, 1500);
  }

  function renderSectors() {
    var g = document.getElementById('sectorsGrid');
    g.innerHTML = SECTORS.map(function(s) {
      return '<div class="sector ' + (s.code === selectedSector ? 'selected' : '') + '" onclick="window.__selSec(\\'' + s.code + '\\')">' +
        '<div class="sector-name">' + s.name + '</div>' +
        '<div class="sector-code">' + s.code + '</div>' +
      '</div>';
    }).join('');
  }
  window.__selSec = function(code) {
    selectedSector = code;
    renderSectors();
    window.generateSignedLicense();
  };

  function activatePrivateKey(hex, persist) {
    var res = core.verifyPrivateKeyMatchesPublic(hex);
    var msgEl = document.getElementById('keyCheckMsg');
    if (!res.ok) {
      msgEl.innerHTML = '<div class="status-err">' + (res.error || 'مفتاح غير مطابق') + '</div>';
      return false;
    }
    activePrivateKeyHex = hex.trim().toLowerCase();
    if (persist) {
      try { localStorage.setItem(PRIV_STORAGE, activePrivateKeyHex); } catch(e) {}
    }
    document.getElementById('keyStatusBadge').textContent = 'مفتاح التوقيع مفعّل ومطابق';
    document.getElementById('keyStatusBadge').style.color = '#34D399';
    document.getElementById('keyVaultCard').style.display = 'none';
    document.getElementById('vaultWorkspace').style.display = 'block';
    renderSectors();
    window.generateSignedLicense();
    renderCrm();
    return true;
  }

  window.handleImportKeyFile = function(ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function() {
      try {
        var obj = JSON.parse(String(reader.result || '{}'));
        if (obj && obj.privateKeyHex) {
          if (activatePrivateKey(obj.privateKeyHex, true)) {
            showToast('تم تحميل مفتاح التوقيع الخاص بنجاح');
          }
        } else if (obj && (obj.publicKeyHex || obj.sectorsCount !== undefined)) {
          document.getElementById('keyCheckMsg').innerHTML =
            '<div class="status-err">تنبيه: هذا الملف (مثل hesba-release-manifest.json) هو ملف بيان عام للمنظومة ولا يحتوي على المفتاح الخاص السري (privateKeyHex). يرجى تنزيل ملف <b>hesba-private-key.local.json</b> من استوديو المالك في المنصة ثم رفعه هنا.</div>';
        } else {
          document.getElementById('keyCheckMsg').innerHTML =
            '<div class="status-err">الملف لا يحتوي على privateKeyHex — تأكد من اختيار ملف hesba-private-key.local.json الصحيح.</div>';
        }
      } catch (e) {
        document.getElementById('keyCheckMsg').innerHTML = '<div class="status-err">فشل قراءة ملف JSON</div>';
      }
    };
    reader.readAsText(file);
  };

  window.applyManualPrivateKey = function() {
    var hex = (document.getElementById('privKeyInput').value || '').trim();
    if (activatePrivateKey(hex, true)) {
      document.getElementById('privKeyInput').value = '';
      showToast('تم تفعيل مفتاح التوقيع بنجاح');
    }
  };

  window.lockVault = function() {
    activePrivateKeyHex = '';
    try { localStorage.removeItem(PRIV_STORAGE); } catch(e) {}
    document.getElementById('keyVaultCard').style.display = 'block';
    document.getElementById('vaultWorkspace').style.display = 'none';
    document.getElementById('keyStatusBadge').textContent = 'المفتاح الخاص غير محمّل';
    document.getElementById('keyStatusBadge').style.color = '#FBBF24';
    showToast('تم مسح المفتاح من الذاكرة وقفل الكونسول');
  };

  window.switchTab = function(name, btn) {
    document.querySelectorAll('.pane').forEach(function(p) { p.style.display = 'none'; });
    document.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
    document.getElementById('pane-' + name).style.display = 'block';
    if (btn) btn.classList.add('active');
    if (name === 'crm') renderCrm();
  };

  window.onDurationChange = function() {
    var v = document.getElementById('durationSel').value;
    document.getElementById('customDaysWrap').style.display = v === 'CUSTOM' ? 'block' : 'none';
    window.generateSignedLicense();
  };

  function resolveExpiry() {
    var v = document.getElementById('durationSel').value;
    if (v === 'LIFETIME') return { iso: null, label: 'مدى الحياة' };
    var days = v === 'CUSTOM' ? (parseInt(document.getElementById('customDaysInp').value, 10) || 30) : parseInt(v, 10);
    var d = new Date();
    d.setDate(d.getDate() + days);
    var iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return { iso: iso, label: days + ' يوم (حتى ' + iso + ')' };
  }

  window.generateSignedLicense = function() {
    if (!activePrivateKeyHex) return;
    var errBox = document.getElementById('issueErrBox');
    errBox.style.display = 'none';
    try {
      var serial = (document.getElementById('serialInp').value || '').trim().toUpperCase();
      var cname = (document.getElementById('customerInp').value || '').trim();
      var exp = resolveExpiry();
      var signed = core.signLicensePayload({
        privateKeyHex: activePrivateKeyHex,
        deviceSerial: serial,
        activityCode: selectedSector,
        expiresAtIso: exp.iso,
        customerName: cname
      });
      lastIssued = {
        token: signed.token,
        hesbalicJson: signed.hesbalicJson,
        payload: signed.payload,
        expLabel: exp.label,
        customerName: cname || 'عميل حِسبة',
        customerPhone: (document.getElementById('phoneInp').value || '').trim()
      };
      document.getElementById('signedTokenOut').textContent = signed.token;
      document.getElementById('expirySummaryBadge').textContent = exp.label;
    } catch (e) {
      errBox.textContent = e.message || String(e);
      errBox.style.display = 'block';
      document.getElementById('signedTokenOut').textContent = '—';
      lastIssued = null;
    }
  };

  window.copySignedToken = function() {
    if (!lastIssued) { showToast('أدخل سيريال الجهاز الصحيح أولاً لتوليد الكود'); return; }
    safeCopyText(lastIssued.token, 'تم نسخ كود التفعيل الموقّع بنجاح');
  };

  window.downloadHesbalic = function() {
    if (!lastIssued) { showToast('أدخل سيريال الجهاز الصحيح أولاً لتنزيل ملف .hesbalic'); return; }
    var blob = new Blob([lastIssued.hesbalicJson], { type: 'application/json;charset=utf-8' });
    safeDownloadBlob(blob, 'Hesba-License-' + lastIssued.payload.ser + '-' + lastIssued.payload.act + '.hesbalic');
    showToast('تم تحميل ملف الترخيص الموقّع .hesbalic');
  };

  window.sendWhatsApp = function() {
    if (!lastIssued) return;
    var phone = (document.getElementById('phoneInp').value || '').replace(/\\D/g, '');
    if (phone.indexOf('00') === 0) phone = phone.slice(2);
    if (phone.indexOf('01') === 0 && phone.length === 11) {
      phone = '2' + phone;
    } else if (phone.indexOf('0') === 0) {
      phone = phone.replace(/^0+/, '');
    }
    var msg = '*بطاقة ترخيص منظومة حِسبة POS*\\n' +
      'العميل: ' + lastIssued.customerName + '\\n' +
      'سيريال الجهاز: ' + lastIssued.payload.ser + '\\n' +
      'القطاع: ' + lastIssued.payload.act + '\\n' +
      'الصلاحية: ' + lastIssued.expLabel + '\\n\\n' +
      'كود التفعيل الرسمي الموقّع:\\n' + lastIssued.token + '\\n\\n' +
      'الدعم الفني: م. محمد نبيل (01151586158)';
    var a = document.createElement('a');
    a.href = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(msg);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    setTimeout(function() { if (a.parentNode) a.parentNode.removeChild(a); }, 500);
  };

  function getCrm() {
    try { return JSON.parse(localStorage.getItem(CRM_STORAGE) || '[]') || []; } catch(e) { return []; }
  }
  function saveCrm(arr) {
    try { localStorage.setItem(CRM_STORAGE, JSON.stringify(arr)); } catch(e) {}
  }

  window.saveToLocalCrm = function() {
    if (!lastIssued) return;
    var list = getCrm().filter(function(x) { return x.token !== lastIssued.token; });
    list.unshift({
      id: lastIssued.payload.id,
      customerName: lastIssued.customerName,
      customerPhone: (document.getElementById('phoneInp').value || '').trim(),
      deviceSerial: lastIssued.payload.ser,
      activityCode: lastIssued.payload.act,
      expiresAt: lastIssued.payload.exp,
      expLabel: lastIssued.expLabel,
      token: lastIssued.token,
      createdAt: new Date().toISOString()
    });
    saveCrm(list);
    renderCrm();
    showToast('تم الحفظ في سجل العملاء');
  };

  window.renderCrm = function() {
    var list = getCrm();
    document.getElementById('crmCount').textContent = String(list.length);
    var q = (document.getElementById('crmSearch').value || '').trim().toLowerCase();
    if (q) {
      list = list.filter(function(x) {
        return (x.customerName || '').toLowerCase().includes(q) ||
          (x.deviceSerial || '').toLowerCase().includes(q) ||
          (x.customerPhone || '').includes(q);
      });
    }
    var box = document.getElementById('crmList');
    if (!list.length) {
      box.innerHTML = '<div style="font-size:13px;color:#64748B;text-align:center;padding:24px;">لا توجد تراخيص مسجلة بعد</div>';
      return;
    }
    box.innerHTML = list.map(function(item) {
      return '<div class="crm-row">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<strong>' + item.customerName + ' (' + item.activityCode + ')</strong>' +
          '<span class="mono" style="font-size:12px;color:#059669;font-weight:700;">' + item.deviceSerial + ' · ' + (item.expiresAt || 'LIFETIME') + '</span>' +
        '</div>' +
        '<div style="font-size:11px;color:#64748B;font-family:monospace;word-break:break-all;">' + item.token + '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-outline" style="padding:5px 10px;font-size:11px;" onclick="window.__copyAny(\\'' + item.token + '\\')">نسخ التوكن</button>' +
          (cloudUser ? '<button type="button" class="btn btn-danger" style="padding:5px 10px;font-size:11px;" onclick="window.__revokeCloud(\\'' + item.deviceSerial + '\\', \\'' + item.id + '\\')">إيقاف/سحب سحابياً</button>' : '') +
        '</div>' +
      '</div>';
    }).join('');
  };
  window.__copyAny = function(t) { safeCopyText(t, 'تم النسخ'); };
  window.__revokeCloud = async function(ser, id) {
    try {
      await core.revokeDeviceActivationInCloud(ser, id);
      showToast('تم إيقاف الترخيص على السحابة بنجاح');
    } catch (e) {
      showToast(e.message || 'تعذر الإيقاف السحابي');
    }
  };

  window.exportCrm = function() {
    var blob = new Blob([JSON.stringify(getCrm(), null, 2)], { type: 'application/json;charset=utf-8' });
    safeDownloadBlob(blob, 'Hesba-CRM-Backup-' + new Date().toISOString().slice(0, 10) + '.json');
  };

  window.importCrm = function(ev) {
    var f = ev.target.files && ev.target.files[0];
    if (!f) return;
    var r = new FileReader();
    r.onload = function() {
      try {
        var arr = JSON.parse(String(r.result || '[]'));
        if (Array.isArray(arr)) {
          saveCrm(arr);
          renderCrm();
          showToast('تم استيراد السجل بنجاح');
        }
      } catch(e) { showToast('ملف غير صالح'); }
    };
    r.readAsText(f);
  };

  window.generateUnlockToken = function() {
    try {
      var ser = document.getElementById('unlockSerialInp').value;
      var days = parseInt(document.getElementById('unlockDaysInp').value, 10) || 7;
      var res = core.signUnlockPayload({ privateKeyHex: activePrivateKeyHex, deviceSerial: ser, validDays: days });
      var out = document.getElementById('unlockTokenOut');
      out.textContent = res.token;
      out.style.display = 'block';
      document.getElementById('copyUnlockBtn').style.display = 'inline-flex';
    } catch (e) {
      showToast(e.message || 'خطأ');
    }
  };

  window.copyUnlockToken = function() {
    var t = document.getElementById('unlockTokenOut').textContent;
    safeCopyText(t, 'تم نسخ توكن فك القفل');
  };

  window.runInspect = function() {
    var raw = document.getElementById('inspectInp').value;
    var box = document.getElementById('inspectOut');
    if (!raw.trim()) { box.innerHTML = ''; return; }
    var res = core.inspectSignedToken(raw);
    if (!res.validSignature) {
      box.innerHTML = '<div class="status-err">التوقيع الرقمي غير صالح أو تم التلاعب بالكود!</div>';
      return;
    }
    box.innerHTML = '<div class="status-ok">توقيع Ed25519 سليم وموثوق 100% (' + res.kind + ')</div>' +
      '<pre class="mono" style="margin-top:8px;padding:10px;background:#F1F5F9;border-radius:8px;font-size:12px;">' +
      JSON.stringify(res.payload, null, 2) + '</pre>';
  };

  // Cloud integration init
  var cloud = core.initCloudAuthority();
  if (cloud.supported) {
    document.getElementById('cloudSignInBtn').style.display = 'inline-flex';
    cloud.onUserChange(function(u) {
      cloudUser = u;
      var badge = document.getElementById('cloudAuthBadge');
      var inBtn = document.getElementById('cloudSignInBtn');
      var outBtn = document.getElementById('cloudSignOutBtn');
      var pushBtn = document.getElementById('pushCloudBtn');
      if (u) {
        badge.textContent = u.email || 'متصل بالسحابة';
        badge.style.color = '#34D399';
        inBtn.style.display = 'none';
        outBtn.style.display = 'inline-flex';
        pushBtn.style.display = 'inline-flex';
      } else {
        badge.textContent = 'السحابة غير متصلة';
        badge.style.color = '#94A3B8';
        inBtn.style.display = 'inline-flex';
        outBtn.style.display = 'none';
        pushBtn.style.display = 'none';
      }
      renderCrm();
    });
  }

  window.handleCloudLogin = async function() {
    try {
      await core.signInAuthorityAdmin();
      showToast('تم تسجيل الدخول لسحابة المطور');
    } catch (e) { showToast(e.message || 'فشل الدخول'); }
  };
  window.handleCloudLogout = async function() {
    await core.signOutAuthorityAdmin();
    showToast('تم الخروج من السحابة');
  };
  window.pushToCloud = async function() {
    if (!lastIssued) return;
    try {
      await core.publishSignedLicenseToCloud({
        licenseId: lastIssued.payload.id,
        deviceSerial: lastIssued.payload.ser,
        activityCode: lastIssued.payload.act,
        signedToken: lastIssued.token,
        customerName: lastIssued.customerName,
        customerPhone: (document.getElementById('phoneInp').value || '').trim(),
        expiresAt: lastIssued.payload.exp
      });
      window.saveToLocalCrm();
      showToast('تم نشر الترخيص سحابياً! يمكن للعميل التفعيل الآن بضغطة زر');
    } catch (e) {
      showToast(e.message || 'فشل النشر السحابي');
    }
  };

  // Auto-load saved key from developer's own browser vault if valid
  try {
    var savedHex = localStorage.getItem(PRIV_STORAGE);
    if (savedHex) activatePrivateKey(savedHex, false);
  } catch(e) {}
})();
</script>
</body>
</html>`;

fs.writeFileSync(outHtmlPath, html, 'utf8');
console.log('Built isolated Private Developer Console:', outHtmlPath);
