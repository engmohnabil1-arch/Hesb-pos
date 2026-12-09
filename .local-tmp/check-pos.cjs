const fs = require('fs');
const p = fs.readFileSync('dist/assets/PosViewHost-DN5pDskn.js', 'utf8');
const im = p.slice(p.indexOf('import{'), p.indexOf('import{') + 2000).split(';')[0];
console.log('imports:', im);
const jPos = p.indexOf('J=r(e()');
console.log('J def:', JSON.stringify(p.slice(Math.max(0, jPos - 120), jPos + 60)));
const jx = fs.readFileSync('dist/assets/jsx-runtime-ipt3OSal.js', 'utf8');
const ex = jx.slice(jx.lastIndexOf('export{'));
console.log('jsx exports:', ex);
