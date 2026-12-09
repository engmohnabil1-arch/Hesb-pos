const fs = require('fs');
const s = fs.readFileSync('src/components/PosView.tsx', 'utf8');
const lines = s.split('\n');
const fnStart = lines.findIndex(function(l){ return /export function PosView|function PosView/.test(l); });
console.log('PosView fn at line', fnStart + 1);
let depth = 0, started = false;
for (let i = fnStart; i < lines.length; i++) {
  const l = lines[i];
  for (const ch of l) { if (ch === '{') { depth++; started = true; } else if (ch === '}') depth--; }
  if (started && depth === 0) { console.log('fn ends line', i + 1); break; }
  const t = l.trim();
  if (/^\s*return\b/.test(l) && !/return\s+\{|return\s+\(|=>|return\s+\w+\(|return\s+true|return\s+false|return\s+null|return\s+0|return\s+\[/.test(t)) {
    console.log('RETURN line ' + (i + 1) + ': ' + t.slice(0, 130));
  }
  if (/^\s*return\s+</.test(l)) console.log('JSX-RETURN line ' + (i + 1) + ': ' + t.slice(0, 130));
}
