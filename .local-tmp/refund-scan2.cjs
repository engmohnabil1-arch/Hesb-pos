const fs = require('fs');
const pos = fs.readFileSync('dist/assets/PosViewHost-DD9wJwEY.js', 'utf8');
console.log('pos len', pos.length);
for (const s of ['باسورد المدير لفتح شاشة المرتجع', 'handleOpenRefundModal', 'استرجاع جزئي']) {
  console.log(JSON.stringify(s), pos.includes(s));
}
const i = pos.indexOf('باسورد المدير لفتح شاشة المرتجع');
if (i >= 0) console.log(JSON.stringify(pos.slice(Math.max(0, i - 600), i + 300)));
