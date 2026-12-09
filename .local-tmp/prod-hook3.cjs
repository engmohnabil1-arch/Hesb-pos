const fs = require('fs');
const v = fs.readFileSync('dist/assets/react-vendor-4QyXaBFt.js', 'utf8');
const i = v.indexOf('function I(){throw Error(o(321))}');
console.log(JSON.stringify(v.slice(i - 300, i + 400)));
