const fs = require('fs');
// patch ErrorBoundary to log stack to console + window
const eb = 'src/components/ErrorBoundary.tsx';
let s = fs.readFileSync(eb, 'utf8');
console.log(s.slice(0, 2500));
