const fs = require('fs');
const f = 'src/components/PosView.tsx';
let s = fs.readFileSync(f, 'utf8');
const bad = "    } else {\n      openRefundModal();\n    }\n\n  return (";
const good = "    } else {\n      openRefundModal();\n    }\n  };\n\n  return (";
if (!s.includes(bad)) { console.log('BAD PATTERN NOT FOUND'); process.exit(1); }
s = s.replace(bad, good);
fs.writeFileSync(f, s);
console.log('brace fixed');
const i = s.indexOf('const handleOpenRefundModal');
console.log(s.slice(i, i + 850));
