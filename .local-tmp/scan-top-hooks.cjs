const fs = require('fs');
const glob = require('child_process').execSync('ls src/components/pos/*.tsx src/components/*.tsx src/hooks/*.ts 2>/dev/null', {encoding:'utf8'}).trim().split('\n');
let bad = 0;
for (const f of glob) {
  let s;
  try { s = fs.readFileSync(f, 'utf8'); } catch(e) { continue; }
  const lines = s.split('\n');
  let depth = 0;
  lines.forEach(function(l, idx) {
    const t = l.trim();
    const isTopHook = /^const \[.*\] = use(State|Effect|Ref|Memo|Callback)\(|^const .* = use(State|Effect|Ref|Memo|Callback)\(/.test(t);
    if (isTopHook && depth === 0) {
      console.log('TOP-LEVEL HOOK ' + f + ':' + (idx + 1) + ': ' + t.slice(0, 110));
      bad++;
    }
    let d = depth, inStr = null, inLine = false;
    for (let k = 0; k < l.length; k++) {
      const ch = l[k];
      if (inStr) { if (ch === inStr) inStr = null; continue; }
      if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
      if (ch === '{') d++; else if (ch === '}') d--;
    }
    depth = d;
  });
}
console.log('total top-level hooks:', bad);
