const fs = require('fs');
const pos = fs.readFileSync('dist/assets/PosViewHost-Dx_1SOM-.js', 'utf8');
let idx = 0, hits = [];
while (true) {
  const i = pos.indexOf('qn', idx);
  if (i < 0) break;
  const around = pos.slice(Math.max(0, i - 3), i + 30);
  if (/\[.{0,80}=X\.useState\(/.test(pos.slice(Math.max(0, i - 200), i + 60))) hits.push(i);
  idx = i + 2;
}
console.log('hits near useState:', hits.length);
for (const h of hits.slice(0, 3)) console.log(h, JSON.stringify(pos.slice(Math.max(0, h - 120), h + 80)));
