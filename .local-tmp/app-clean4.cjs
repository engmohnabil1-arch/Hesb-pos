const fs = require('fs');
const f = 'src/App.tsx';
let L = fs.readFileSync(f, 'utf8').split('\n');
const findLine = (sub, from = 0) => L.findIndex((l, i) => i >= from && l.includes(sub));

// 1) storage listener branch: cut whole license else-if block
{
  const i = findLine("e.key === 'hisba_license_record_v2'");
  if (i < 0) throw new Error('storage listener branch NF');
  // block: from `} else if (` line (i-1) through the closing `}` after handleSelectBusinessType(nextAct);
  let end = i;
  while (end < L.length && !L[end].includes('handleSelectBusinessType(nextAct)')) end++;
  end++; // the `if` close line
  end++; // the `}` closing the else-if
  console.log('cut storage branch lines', i, '->', end);
  L.splice(i - 1, end - (i - 1) + 1);
}

// 2) refreshLicense effect: keep body-class only
{
  const i = findLine('const refreshLicense = () => {');
  if (i < 0) throw new Error('refreshLicense NF');
  let end = i;
  while (end < L.length && !L[end].includes("removeEventListener('hesba-license-updated'")) end++;
  console.log('cut refreshLicense lines', i, '->', end);
  L.splice(i, end - i + 1);
}

// 3) bridge then(): drop setLicenseState line only
{
  const i = findLine('setLicenseState(getSavedLicenseState(bridgeRes.businessType));');
  if (i < 0) throw new Error('bridge setLicenseState NF');
  L.splice(i, 1);
  console.log('cut bridge setLicenseState');
}

// 4) handleSelectBusinessType: drop setLicenseState line only
{
  const i = findLine('setLicenseState(getSavedLicenseState(businessType));');
  if (i < 0) throw new Error('selectBusinessType setLicenseState NF');
  L.splice(i, 1);
  console.log('cut selectBusinessType setLicenseState');
}

fs.writeFileSync(f, L.join('\n'));
const hits = L.filter((l) => l.includes('licenseState') || l.includes('getSavedLicenseState') || l.includes('getActivatedDeviceActivity') || l.includes('pullDeviceState'));
console.log('remaining hits:', hits.length);
hits.forEach((h) => console.log('  ', h.trim().slice(0, 120)));
