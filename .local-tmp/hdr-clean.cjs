const fs = require('fs');
// Cut JSX conditional blocks in Header.tsx license UI (BraceBalance-free: use
// explicit start/end line anchors that are unique).
const f = 'src/components/Header.tsx';
let L = fs.readFileSync(f, 'utf8').split('\n');

function find(sub, from) {
  for (let i = from || 0; i < L.length; i++) if (L[i].includes(sub)) return i;
  throw new Error('NF ' + sub);
}
// 1) Admin pill: from "{userRole === 'admin' && (" through licenseLabel span +2
{
  const i = find("userRole === 'admin' && (");
  let j = find('licenseLabel', i) + 2;
  L.splice(i, j - i + 1);
  console.log('pill cut');
}
// 2) Tools-menu button
{
  const i = find('!isCashier && onOpenLicenseModal');
  let j = find('</button>', i) + 1;
  L.splice(i, j - i + 1);
  console.log('tools cut');
}
// 3) Mobile button
{
  const i = find('onOpenLicenseModal && (');
  let j = find('</button>', i) + 1;
  L.splice(i, j - i + 1);
  console.log('mobile cut');
}
let s = L.join('\n');
const kill = [
  '  onOpenLicenseModal?: () => void;\n',
  '  licenseTrialDaysLeft?: number | null;\n',
  '  isLicenseActivated?: boolean;\n',
  '  isLicenseLifetime?: boolean;\n',
  '  licenseExpiresAt?: string | null;\n',
  '  onOpenLicenseModal,\n',
  '  licenseTrialDaysLeft = null,\n',
  '  isLicenseActivated = true,\n',
  '  isLicenseLifetime = false,\n',
  '  licenseExpiresAt = null,\n',
  '  Key,\n',
];
for (const k of kill) {
  if (!s.includes(k)) console.log('MISS:', JSON.stringify(k));
  s = s.split(k).join('');
}
{
  const lines = s.split('\n');
  const i = lines.findIndex((l) => l.includes('const licenseLabel'));
  if (i < 0) throw new Error('licenseLabel NF');
  let j = i;
  while (!lines[j].trim().endsWith(';')) j++;
  lines.splice(i, j - i + 1);
  s = lines.join('\n');
  console.log('label cut');
}
fs.writeFileSync(f, s);
console.log('done. remaining license mentions:', (s.match(/license/gi) || []).length);
