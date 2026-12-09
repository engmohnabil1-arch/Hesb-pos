const fs = require('fs');
for (const f of ['src/components/PosView.tsx', 'src/components/pos/Cart.tsx', 'src/components/pos/ProductGrid.tsx', 'src/components/pos/Payment.tsx']) {
  try {
    const s = fs.readFileSync(f, 'utf8');
    const lines = s.split('\n');
    let depth = 0;
    console.log('=== ' + f);
    lines.forEach(function(l, idx) {
      const before = depth;
      let d = depth;
      let inStr = null;
      for (let k = 0; k < l.length; k++) {
        const ch = l[k];
        if (inStr) { if (ch === inStr) inStr = null; continue; }
        if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
        if (ch === '{') d++;
        else if (ch === '}') d--;
      }
      const isHook = /\buse(State|Effect|Ref|Memo|Callback|Context|SyncExternalStore|Reducer)\b/.test(l) && !l.trim().startsWith('import');
      if (isHook && before > 2) console.log('line ' + (idx + 1) + ' depth=' + before + ': ' + l.trim().slice(0, 110));
      depth = d;
    });
  } catch(e) { console.log(f + ' ERR ' + e.message); }
}
