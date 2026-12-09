const fs = require('fs');
const jx = fs.readFileSync('dist/assets/jsx-runtime-ipt3OSal.js', 'utf8');
function allDefs(v) {
  const out = [];
  let idx = 0;
  while (true) {
    const i = jx.indexOf(v + '=', idx);
    if (i < 0) break;
    const before = jx.slice(Math.max(0, i - 4), i);
    if (/(var |,|;|\()\s*$/.test(before) || before.endsWith(',') || before.endsWith('(')) out.push(i);
    idx = i + 2;
  }
  return out;
}
for (const v of ['d','C','s','l','o','b','x','u']) {
  const defs = allDefs(v);
  console.log(v + ' defs: ' + defs.map(function(i){ return i + ' ' + JSON.stringify(jx.slice(i, i + 70)); }).join(' || '));
}
console.log('---');
const cIdx = jx.indexOf('C=o((', 9000);
console.log('C factory2 at', cIdx, JSON.stringify(jx.slice(cIdx, cIdx + 120)));
const dIdx = jx.indexOf('d=o((', 8000);
console.log('d factory at', dIdx, JSON.stringify(jx.slice(dIdx, dIdx + 120)));
