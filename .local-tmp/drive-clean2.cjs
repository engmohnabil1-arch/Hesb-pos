const fs = require('fs');
const f = 'src/drive-sync/OwnerDriveSyncApp.tsx';
let L = fs.readFileSync(f, 'utf8').split('\n');
const find = (sub, from = 0) => L.findIndex((l, i) => i >= from && l.includes(sub));
const cutRange = (startSub, endSub, label, from = 0) => {
  const i = find(startSub, from);
  if (i < 0) throw new Error('NF start: ' + startSub.slice(0, 60));
  let j = i;
  while (j < L.length && !L[j].includes(endSub)) j++;
  if (j >= L.length) throw new Error('NF end: ' + endSub.slice(0, 60));
  L.splice(i, j - i + 1);
  console.log('cut range:', label, i + 1, '->', j + 1);
};

// 1) vault generator + cloud helpers block (state+handlers)
cutRange('  // ---------------- SERVER VAULT DIRECT LICENSE GENERATOR & SIGNING KEY INIT ----------------', '  // ---------------- AUTH GATE (GOOGLE SIGN-IN WITH DRIVE SCOPE) ----------------', 'vault+cloud helpers');
{
  const i = find('  if (!authReady) {');
  if (i < 0) throw new Error('authReady NF');
  L.splice(i, 0, '  // ---------------- AUTH GATE (GOOGLE SIGN-IN WITH DRIVE SCOPE) ----------------');
  console.log('restored AUTH GATE comment');
}
// 2) embedded token input + banner
{
  const i = find('value={embeddedHsb2Input}');
  if (i < 0) throw new Error('embedded input NF');
  let s = i - 4; // <input line is 4 above value line
  if (!L[s].includes('<input')) throw new Error('input head mismatch: ' + JSON.stringify(L[s]));
  let e = i;
  while (e < L.length && !L[e].includes('{/* CLOUD MONITOR LINK & OFFLINE PACKAGE DELIVERY */}')) e++;
  // e-1 is blank before comment; cut s..e-2 (keep blank+comment)
  L.splice(s, e - 1 - s);
  console.log('cut embedded token input+banner', s + 1, '->', e - 1);
}
// 3) embeddedLicenseToken option lines in packager calls
{
  let n = 0;
  for (let i = L.length - 1; i >= 0; i--) if (L[i].includes('embeddedLicenseToken: embeddedHsb2Input')) { L.splice(i, 1); n++; }
  console.log('cut embeddedLicenseToken lines:', n);
}
// 4) header card B (owner activation tools) — from comment to its closing before grid close
cutRange('              {/* B. Owner Activation Tool & Private Key Card */}', '            {activePreloadedMenu && (', 'header card B');
{
  const i = find('            {activePreloadedMenu && (');
  if (i >= 0) L.splice(i, 0, '            </div>');
  console.log('closed grid after card B removal');
}
// 5) now-unreferenced imports/state for the removed tooling
{
  const dropImport = (sub) => {
    const i = find(sub);
    if (i >= 0) { L.splice(i, 1); console.log('dropped import line:', sub.trim()); }
  };
  dropImport('  downloadOwnerPrivateKeyJson,');
  dropImport('  downloadPrivateAuthorityConsole,');
  let n = 0;
  for (let i = L.length - 1; i >= 0; i--) if (L[i].includes('const [ownerKeyDownloaded')) { L.splice(i, 1); n++; }
  console.log('dropped ownerKeyDownloaded state:', n);
}
// 6) cloud JSX tab
cutRange("        {/* ================= TAB 3: CLOUD LICENSING & KILL SWITCH ================= */}", "        {/* ================= TAB 4: SMART MENU VISION STUDIO ================= */}", 'cloud JSX tab');
{
  const i = find("        {/* ================= TAB 4: SMART MENU VISION STUDIO ================= */}");
  if (i >= 0) L.splice(i, 0, "        {/* ================= TAB 3: SMART MENU VISION STUDIO ================= */}");
  console.log('renumbered menu tab comment');
}
// 7) nav labels renumber (٣ removed already? ensure menu is ٣)
{
  const i = find("label: '٤. تحويل المنيو الورقي بالذكاء الاصطناعي'");
  if (i >= 0) { L[i] = L[i].replace('٤.', '٣.'); console.log('renumbered menu nav label'); }
}

fs.writeFileSync(f, L.join('\n'));
const hits = L.filter((l) => /cloud_licenses|inspectedToken|inspectedEmbeddedToken|embeddedHsb2Input|handleInitSigningKey|handleIssueLicenseFromVault|downloadOwnerPrivateKeyJson\(|downloadPrivateAuthorityConsole\(|ACTIVITY_LICENSE_CODES|inspectSignedLicenseToken|InspectedSignedLicense|setActiveLicensePublicKeyHex|getActiveLicensePublicKeyHex/.test(l));
console.log('remaining hits:', hits.length);
hits.forEach((h) => console.log('  ', h.trim().slice(0, 130)));
