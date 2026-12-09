const fs = require('fs');
const s = fs.readFileSync('src/components/PosView.tsx', 'utf8');
const i = s.indexOf('const handleOpenRefundModal');
console.log(s.slice(i, i + 900));
console.log('=== requestManagerOverride ===');
const j = s.indexOf('const requestManagerOverride');
console.log(s.slice(j, j + 1200));
