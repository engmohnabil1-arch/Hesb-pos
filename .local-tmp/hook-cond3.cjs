const fs = require('fs');
function check(f) {
  const s = fs.readFileSync(f, 'utf8');
  const lines = s.split('\n');
  let depth = 0;
  let bad = [];
  lines.forEach(function(l, idx) {
    const before = depth;
    let d = depth, inStr = null;
    for (let k = 0; k < l.length; k++) {
      const ch = l[k];
      if (inStr) { if (ch === inStr) inStr = null; continue; }
      if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
      if (ch === '{') d++; else if (ch === '}') d--;
    }
    if (/\buse(State|Effect|Ref|Memo|Callback)\s*\(/.test(l) && before >= 2 && !l.trim().startsWith('import') && !l.includes('=>')) {
      bad.push((idx + 1) + ' d' + before + ': ' + l.trim().slice(0, 100));
    }
    depth = d;
  });
  console.log(f + ' nested=' + bad.length);
  bad.slice(0, 6).forEach(function(x){ console.log('  ' + x); });
}
check('src/components/PosViewHost.tsx');
check('src/components/pos/usePosFinalize.ts');
check('src/components/pos/usePosScanWiring.ts');
check('src/components/pos/usePosSplitPayment.ts');
