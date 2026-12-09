const fs = require('fs');
const s = fs.readFileSync('src/components/PosView.tsx', 'utf8');
const i = s.indexOf('const handleOpenRefundModal');
const seg = s.slice(i, i + 700);
console.log(JSON.stringify(seg));
const lines = seg.split('\n');
lines.forEach(function(l, k){ console.log(k + '|' + JSON.stringify(l)); });
