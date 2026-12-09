const fs = require('fs');
const pos = fs.readFileSync('dist/assets/PosViewHost-Dx_1SOM-.js', 'utf8');
for (const pat of ['qn=', 'qn =', ',qn=', ';qn=', ' qn=']) {
  let idx = 0, hits = [];
  while (true) {
    const i = pos.indexOf(pat, idx);
    if (i < 0) break;
    hits.push(i);
    idx = i + pat.length;
  }
  if (hits.length) console.log(JSON.stringify(pat), hits.slice(0, 3).map(function(i){ return JSON.stringify(pos.slice(i, i + 100)); }).join(' || '));
}
const i = pos.indexOf('useState');
console.log('first useState area:', JSON.stringify(pos.slice(Math.max(0, i - 300), i + 120)));
