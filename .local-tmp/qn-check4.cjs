const fs = require('fs');
const pos = fs.readFileSync('dist/assets/PosViewHost-Dx_1SOM-.js', 'utf8');
let idx = 0, occ = [];
while (true) {
  const i = pos.indexOf('qn', idx);
  if (i < 0) break;
  occ.push(i);
  idx = i + 2;
}
console.log('qn total:', occ.length);
for (const h of occ.slice(0, 25)) console.log(h, JSON.stringify(pos.slice(Math.max(0, h - 60), h + 60)));
