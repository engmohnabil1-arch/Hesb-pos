const fs = require('fs');
const s = fs.readFileSync('src/components/PosView.tsx', 'utf8');
const lines = s.split('\n');
let depth = 0;
const fnLine = 180;
for (let i = fnLine; i < lines.length; i++) {
  const l = lines[i];
  const before = depth;
  let d = depth;
  for (const ch of l) { if (ch === '{') d++; else if (ch === '}') d--; }
  const isHook = /\buse(State|Effect|Ref|Memo|Callback|Context)\s*\(|useKeyboardShortcuts\(|usePosFinalize\(|usePosSplitPayment\(|usePosScanWiring\(/.test(l);
  if (isHook && before > 1) {
    console.log('NESTED HOOK line ' + (i + 1) + ' depth=' + before + ': ' + l.trim().slice(0, 120));
  }
  depth = d;
  if (i > 1905 && depth <= 1) { console.log('component body closed near', i + 1, 'depth', depth); break; }
}
console.log('final depth', depth);
