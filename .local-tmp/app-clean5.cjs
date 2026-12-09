const fs = require('fs');
// Phase 2: remove the mandatory license-gate prop; pass an always-true gate locally so leaf components keep working.
function cutLinesWhere(file, pred, label) {
  const L = fs.readFileSync(file, 'utf8').split('\n');
  const before = L.length;
  for (let i = L.length - 1; i >= 0; i--) if (pred(L[i])) L.splice(i, 1);
  fs.writeFileSync(file, L.join('\n'));
  console.log(file, label, 'removed', before - L.length);
}
function replaceInFile(file, from, to, label) {
  let s = fs.readFileSync(file, 'utf8');
  if (!s.includes(from)) { console.log('MISS', file, label); return; }
  s = s.split(from).join(to);
  fs.writeFileSync(file, s);
  console.log(file, label);
}

// OperationsViews: mandatory prop -> local always-true
replaceInFile('src/components/OperationsViews.tsx', '  onRequireActivatedLicense: () => boolean;\n', '', 'prop def');
replaceInFile('src/components/OperationsViews.tsx', '  const onRequireActivatedLicense = props.onRequireActivatedLicense;', '  const onRequireActivatedLicense = () => true;', 'local gate');
// FinanceViews
replaceInFile('src/components/FinanceViews.tsx', '  onRequireActivatedLicense: () => boolean;\n', '', 'prop def');
replaceInFile('src/components/FinanceViews.tsx', '  const onRequireActivatedLicense = props.onRequireActivatedLicense;', '  const onRequireActivatedLicense = () => true;', 'local gate');
// App.tsx: pass deviceSerial to AdminViews
{
  const L = fs.readFileSync('src/App.tsx', 'utf8').split('\n');
  const i = L.findIndex((l) => l.includes('<AdminViewsLazy'));
  if (i < 0) throw new Error('AdminViewsLazy NF');
  L.splice(i + 1, 0, '          deviceSerial={deviceSerial}');
  fs.writeFileSync('src/App.tsx', L.join('\n'));
  console.log('src/App.tsx deviceSerial prop added');
}
console.log('phase2 done');
