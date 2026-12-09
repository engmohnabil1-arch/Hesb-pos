const fs = require('fs');
const L = fs.readFileSync('src/App.tsx', 'utf8').split('\n');
let end = -1;
for (let i = 0; i < L.length; i++) {
  if (L[i].trim() === '}, [licenseState.deviceSerial, systemSetup.businessType]);') { end = i; break; }
}
if (end < 0) { console.error('end not found'); process.exit(1); }
console.log('orphan ends at line', end + 1, JSON.stringify(L[end]));
// Walk backwards from `end` to the start of the orphaned tail: find the line "const onFocus = () => {" whose body mentions recheckRevocation, then include preceding timer setup lines until we hit a line that looks like an effect header. The orphan left by phase-1 starts with "    const onFocus = () => {" (4-space indent). Preceding lines (recheckRevocation body, timer) were already removed. So cut from that onFocus line through `end` inclusive, but first verify the line right before onFocus is the selectBusinessTypeRef assignment (1465-1466) meaning tail begins exactly at onFocus.
let start = -1;
for (let i = end; i >= 0; i--) {
  if (L[i].includes('const onFocus') && L[i + 1] && L[i + 1].includes('recheckRevocation')) { start = i; break; }
  if (L[i].includes('selectBusinessTypeRef.current')) { break; }
}
if (start < 0) { console.error('orphan start not found'); process.exit(1); }
console.log('cutting orphan lines', start + 1, '->', end + 1);
console.log(JSON.stringify(L[start - 1]), '|', JSON.stringify(L[start]));
L.splice(start, end - start + 2); // include trailing blank line after end
fs.writeFileSync('src/App.tsx', L.join('\n'));
console.log('done');
