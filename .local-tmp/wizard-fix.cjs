const fs = require('fs');
const f = 'src/components/DeviceSetupWizardModal.tsx';
let L = fs.readFileSync(f, 'utf8').split('\n');
const find = (sub, from = 0) => L.findIndex((l, i) => i >= from && l.includes(sub));
// 1) restore missing `);` after selectedSector init (line index of 'currentBusinessType' first occurrence)
{
  const i = find('    currentBusinessType', 0);
  if (i < 0 || L[i + 1] && L[i + 1].includes('const [salonGender')) L.splice(i + 1, 0, '  );');
  console.log('fixed selectedSector');
}
// 2) remove stray `);` left by licenseKeyInput cut (the line after newCashierPinInput)
{
  const i = find("const [newCashierPinInput, setNewCashierPinInput] = useState<string>('');");
  if (i >= 0 && L[i + 1] && L[i + 1].trim() === ');' && L[i + 2] && L[i + 2].includes('const [copiedSerial')) {
    L.splice(i + 1, 1);
    console.log('removed stray );');
  }
}
// 3) remove leftover unlock-handler body (from the blank after finalize `};` to its `};`)
{
  const start = find("    setErrorMsg('');", 0);
  // find the one followed by verifySignedUnlockToken
  let s = -1;
  for (let i = 0; i < L.length; i++) {
    if (L[i].includes('verifySignedUnlockToken')) { s = i - 2; break; }
  }
  if (s < 0) throw new Error('leftover unlock body NF');
  let end = s;
  while (end < L.length && L[end].trim() !== '};') end++;
  console.log('cut leftover unlock body', s + 1, '->', end + 1);
  L.splice(s, end - s + 2); // include following blank line
}
// 4) fix duplicated `)}` + orphan div closers at serial bar seam
{
  const i = find('<span>إعادة اختيار القطاع</span>');
  if (i < 0) throw new Error('reconfigure span NF');
  // after span: </button>, )}, )}, </div>, </div>, blank, </div>, )} , </div>
  console.log('seam lines:', L.slice(i + 1, i + 9).map((l) => JSON.stringify(l)).join(' | '));
  // expected: i+1 </button>, i+2 ")},", i+3 ")},", i+4 "</div>", i+5 "</div>", i+6 "", i+7 "</div>", i+8 ")}"
  // target: </button>, )}, </div>, </div>, blank, </div>
  const need = [L[i + 4], L[i + 5], L[i + 6], L[i + 7]];
  if (!need.every(Boolean)) throw new Error('seam shape unexpected');
  L.splice(i + 1, 8, L[i + 1], '              )}', L[i + 4], L[i + 5], '', L[i + 7]);
  console.log('fixed seam');
}
fs.writeFileSync(f, L.join('\n'));
console.log('done');
