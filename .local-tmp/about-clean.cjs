const fs = require('fs');
const f = 'src/components/AboutSoftwareView.tsx';
let L = fs.readFileSync(f, 'utf8').split('\n');
// Verify anchors before cutting (1-based, from sed read of the restored file)
function expectLine(n, sub) {
  if (!L[n - 1].includes(sub)) throw new Error(`line ${n} expected '${sub}' got '${L[n - 1]}'`);
}
expectLine(17, 'DeviceLicenseState, getActivityArabicTitle');
expectLine(24, 'licenseState?: DeviceLicenseState');
expectLine(44, 'licenseState,');
expectLine(79, 'formatLicenseDurationText');
expectLine(92, '};');
expectLine(120, '{licenseState && (');
expectLine(125, ')}');
expectLine(207, 'LIVE DEVICE LICENSE');
expectLine(276, ')}');
// Cut from bottom up so earlier indices stay valid.
L.splice(206, 276 - 207 + 1); // lines 207..276 (idx 206..275)
L.splice(119, 125 - 120 + 1); // lines 120..125
L.splice(78, 92 - 79 + 1); // lines 79..92
// single lines
L = L.filter((l, i) => {
  const t = l.trim();
  if (t === 'import { DeviceLicenseState, getActivityArabicTitle } from \'../utils/licenseManager\';') return false;
  if (t === 'licenseState?: DeviceLicenseState;') return false;
  if (t === 'onOpenLicenseModal?: () => void;') return false;
  if (t === 'onOpenSaasPortal?: () => void;') return false;
  if (t === 'licenseState,') return false;
  if (t === 'onOpenLicenseModal,') return false;
  if (t === 'onOpenSaasPortal,') return false;
  return true;
});
fs.writeFileSync(f, L.join('\n'));
const s = L.join('\n');
console.log('remaining licenseState:', (s.match(/licenseState/g) || []).length);
console.log('remaining licenseState-type:', (s.match(/DeviceLicenseState/g) || []).length);
