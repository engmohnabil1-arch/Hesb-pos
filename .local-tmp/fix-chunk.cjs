const fs = require('fs');
const p = 'dist/assets/jsx-runtime-ipt3OSal.js';
let j = fs.readFileSync(p, 'utf8');
const checks = [
  ['d react factory', j.includes('d=o(((e,t)=>{t.exports=u()})')],
  ['C jsx factory', j.includes('C=o(((e,t)=>{t.exports=S()})')],
  ['export line', j.includes('export{o as a,d as i,x as n,s as o,b as r,l as s,C as t}')],
];
console.log(JSON.stringify(checks));
j = j.replace('C as t', 'C as u');
j = j.replace('d as i', 'd as q');
console.log('new export tail:', j.slice(j.lastIndexOf('export{')));
fs.writeFileSync(p, j);
console.log('patched; verify:', j.slice(j.lastIndexOf('export{')));
