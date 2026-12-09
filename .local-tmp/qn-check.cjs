const fs = require('fs');
const pos = fs.readFileSync('dist/assets/PosViewHost-Dx_1SOM-.js', 'utf8');
const j = pos.indexOf('Ji=e=>{');
const seg = pos.slice(j, j + 700);
const qm = seg.match(/qn\(/);
const qi = qm ? j + qm.index : -1;
console.log('qn at', qi, JSON.stringify(pos.slice(qi - 40, qi + 120)));
let idx = 0, defs = [];
while (true) {
  const i = pos.indexOf('qn=', idx);
  if (i < 0) break;
  defs.push(i);
  idx = i + 3;
}
console.log('qn= defs:', defs.slice(0, 4).map(function(i){ return i + ' ' + JSON.stringify(pos.slice(i, i + 110)); }).join(' || '));
