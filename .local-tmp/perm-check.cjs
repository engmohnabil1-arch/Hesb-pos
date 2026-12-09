const fs = require('fs');
const src = fs.readFileSync('dist/assets/src-C9s65Y2e.js', 'utf8');
console.log('src len', src.length);
const i = src.indexOf('posService');
console.log('has posService ref:', i >= 0);
