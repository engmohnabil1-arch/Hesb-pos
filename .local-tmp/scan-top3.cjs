const fs = require('fs');
const list = fs.readFileSync('.local-tmp/files.txt', 'utf8').trim().split('\n');
let bad = 0;
for (const f of list) {
  let s;
  try { s = fs.readFileSync(f.trim(), 'utf8'); } catch(e) { continue; }
  const lines = s.split('\n');
  let depth = 0;
  lines.forEach(function(l, idx) {
    const t = l.trim();
    const isTop = /^const \[.*\] = use(State|Effect|Ref|Memo|Callback)\(|^const .* = use(State|Effect|Ref|Memo|Callback)\(/.test(t);
    if (isTop && depth === 0) { console.log('TOP ' + f + ':' + (idx + 1) + ': ' + t.slice(0, 110)); bad++; }
    let d = depth, inStr = null;
    for (let k = 0; k < l.length; k++) {
      const ch = l[k];
      if (inStr) { if (ch === inStr) inStr = null; continue; }
      if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
      if (ch === '{') d++; else if (ch === '}') d--;
    }
    depth = d;
  });
}
console.log('total:', bad);
