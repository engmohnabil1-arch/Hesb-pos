const fs = require('fs');
const pos = fs.readFileSync('dist/assets/PosViewHost-Dx_1SOM-.js', 'utf8');
console.log('pos len', pos.length);
const i = pos.indexOf('باسورد المدير لفتح شاشة المرتجع');
console.log('idx', i);
if (i >= 0) console.log(JSON.stringify(pos.slice(Math.max(0, i - 700), i + 350)));
