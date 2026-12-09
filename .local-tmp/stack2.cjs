const fs = require('fs');
const eb = 'src/components/ErrorBoundary.tsx';
let s = fs.readFileSync(eb, 'utf8');
const marker = "console.error('Hesba UI ErrorBoundary caught error:', error, errorInfo);";
const add = "console.error('Hesba UI ErrorBoundary caught error:', error, errorInfo);\n      try { (window as any).__hesbaErr = String(error && (error as any).stack || error); (window as any).__hesbaComp = String(errorInfo && errorInfo.componentStack || ''); } catch {}";
if (s.includes(marker)) {
  s = s.replace(marker, add);
  fs.writeFileSync(eb, s);
  console.log('patched EB');
} else console.log('marker not found');
