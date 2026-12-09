const fs = require('fs');
const dir = 'dist/assets';
const files = fs.readdirSync(dir).filter(function(f){ return f.endsWith('.js'); });
let changed = 0;
for (const f of files) {
  const p = dir + '/' + f;
  let b = fs.readFileSync(p, 'utf8');
  const orig = b;
  b = b.split('import{').join('import{');
  while (b.includes('from"./jsx-runtime')) {
    const m = b.match(/import\{([^}]*)\}from"\.\/jsx-runtime[^"]*"/);
    if (!m) break;
    let seg = m[1];
    const fixed1 = seg.replace(/(^|,)i as /, '$1q as ');
    const fixed2 = fixed1.replace(/(^|,)t as /, '$1u as ');
    if (fixed2 === seg) break;
    b = b.replace(m[0], 'import{' + fixed2 + '}' + m[0].slice(m[0].indexOf('}from') + 1));
    changed++;
    console.log(f + ' fixed seg');
  }
  if (b !== orig) fs.writeFileSync(p, b);
}
console.log('chunks changed:', changed);
