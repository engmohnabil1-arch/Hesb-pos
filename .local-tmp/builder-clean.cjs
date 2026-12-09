const fs = require('fs');
const f = 'src/utils/standaloneKeygenBuilder.ts';
let L = fs.readFileSync(f, 'utf8').split('\n');
const cutWhere = (pred, label) => {
  const before = L.length;
  for (let i = L.length - 1; i >= 0; i--) if (pred(L[i])) L.splice(i, 1);
  console.log(label, 'removed', before - L.length);
};
const cutRange = (startSub, endLineSub, label) => {
  const i = L.findIndex((l) => l.includes(startSub));
  if (i < 0) throw new Error('NF start ' + startSub.slice(0, 50));
  let j = i;
  while (j < L.length && !L[j].includes(endLineSub)) j++;
  if (j >= L.length) throw new Error('NF end ' + endLineSub);
  L.splice(i, j - i + 1);
  console.log(label, 'lines', i + 1, '->', j + 1);
};
// imports
cutWhere((l) => l.includes('getActiveLicensePublicKeyHex') || l.includes('inspectSignedLicenseToken') || l.includes('embeddedLicenseToken?: string;'), 'imports/option');
// embed block: from comment to the closing `}` after JSON.stringify block
cutRange('Only embed serial + license if Owner explicitly supplies', 'customerName: inspected.customerName', 'embed block (head)');
{
  // remaining: `});` then `}` then blank — drop the two closers + keep blank handling simple
  const i = L.findIndex((l) => l.includes('const baseMeta'));
  if (i < 0) throw new Error('baseMeta NF');
  console.log('context:', L.slice(i - 4, i).map((l) => JSON.stringify(l)));
  // remove up to 3 non-baseMeta lines before baseMeta (closers + blank)
  let k = i - 1;
  while (k >= 0 && (L[k].trim() === '' || L[k].trim() === '});' || L[k].trim() === '}')) k--;
  L.splice(k + 1, i - (k + 1));
  console.log('dropped closers before baseMeta');
}
// bootSignature fallback uses embeddedSerial
{
  const i = L.findIndex((l) => l.includes('resolvedActivity || embeddedSerial'));
  if (i >= 0) { L[i] = L[i].replace('resolvedActivity || embeddedSerial ||', 'resolvedActivity ||'); console.log('fixed bootSignature fallback'); }
}
cutWhere((l) => l.includes('const activeLicensePubKeyHex'), 'pubkey const');
// boot script lines
cutWhere((l) => l.includes("'  var embeddedSerial = '") || l.includes("'  var embeddedLic = '") || l.includes("'  window.__HESBA_LICENSE_PUBLIC_KEY__"), 'boot vars');
// memStore serial line
cutWhere((l) => l.includes("'  if (embeddedSerial) memStore"), 'memStore serial');
// memStore license if-block (head + 2 lines + close)
cutRange("    '  if (embeddedLic) {',", "'  }',", 'memStore license if');
// seed try: embeddedSerial if-block
cutRange("    '    if (embeddedSerial) {',", "'    }',", 'seed serial if');
// seed try: embeddedLic if-block (lines with localStorage.setItem license)
{
  const i = L.findIndex((l) => l.includes("'    if (embeddedLic) {',"));
  if (i < 0) throw new Error('seed lic if NF');
  let j = i;
  while (j < L.length && !L[j].includes("'    }',")) j++;
  L.splice(i, j - i + 1);
  console.log('seed license if removed');
}
fs.writeFileSync(f, L.join('\n'));
const hits = L.filter((l) => /inspectSignedLicense|getActiveLicense|embeddedLic|embeddedSerial|__HESBA_LICENSE_PUBLIC_KEY__|embeddedLicenseToken|hisba_license_record/.test(l));
console.log('remaining hits:', hits.length);
hits.forEach((h) => console.log('  ', h.trim().slice(0, 130)));
