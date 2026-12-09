const fs = require('fs');
const s = fs.readFileSync('src/components/PosView.tsx', 'utf8');
const lines = s.split('\n');
let inFunc = 0;
lines.forEach(function(l, idx) {
  const t = l.trim();
  if (/^\s*(if|for|while)\s*\(/.test(l) && /return/.test(l.slice(l.indexOf(')') + 1))) {
    console.log((idx + 1) + ': ' + t.slice(0, 120));
  }
  if (/\breturn\s+(null|<\w)/.test(t) && idx < 1900) {
    console.log('EARLY-RET ' + (idx + 1) + ': ' + t.slice(0, 120));
  }
});
console.log('--- conditional hooks search');
lines.forEach(function(l, idx) {
  if (/\bif\s*\(/.test(l) && idx > 0) {
    const ctx = lines.slice(Math.max(0, idx - 2), idx + 4).join(' ');
    if (/\buse(State|Effect|Ref|Memo|Callback)\b/.test(ctx)) console.log((idx + 1) + ': ' + l.trim().slice(0, 120));
  }
});
