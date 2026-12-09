const fs = require('fs');
const v = fs.readFileSync('dist/assets/react-vendor-4QyXaBFt.js', 'utf8');
let idx = 0;
while (true) {
  const i = v.indexOf('321', idx);
  if (i < 0) break;
  console.log(i, JSON.stringify(v.slice(Math.max(0, i - 160), i + 120)));
  idx = i + 3;
}
