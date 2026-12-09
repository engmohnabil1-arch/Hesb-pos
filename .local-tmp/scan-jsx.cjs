const fs = require('fs');
const j = fs.readFileSync('dist/assets/jsx-runtime-ipt3OSal.js', 'utf8');
const start = j.indexOf('u=o((');
let depth = 0, end = -1;
for (let i = start; i < j.length; i++) {
  const c = j[i];
  if (c === '(') depth++;
  else if (c === ')') { depth--; if (depth === 0) { end = i; break; } }
}
console.log('factory', start, end);
let inStr = null, esc = false;
let d = 1;
const events = [];
const bstart = j.indexOf('{', start);
let brace = 0;
for (let i = bstart; i < end; i++) {
  const c = j[i];
  if (inStr) {
    if (esc) esc = false;
    else if (c === '\\') esc = true;
    else if (c === inStr) inStr = null;
    continue;
  }
  if (c === '"' || c === "'" || c === '`') { inStr = c; continue; }
  if (c === '{') brace++;
  else if (c === '}') brace--;
  else if (c === ';' && brace === 1) events.push(i);
}
console.log('top semis', events.length);
for (const e of events) {
  console.log(e, JSON.stringify(j.slice(Math.max(0, e - 70), e + 30)));
}
const seg = j.slice(start, end);
console.log('CArray inside:', seg.includes('var C=Array'));
console.log('var T inside:', seg.includes('var T={H:null'));
console.log('useState inside:', seg.includes('e.useState='));
console.log('fragment inside:', seg.includes('e.Fragment='));
