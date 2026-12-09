const fs = require('fs');
const eb = 'src/components/ErrorBoundary.tsx';
let s = fs.readFileSync(eb, 'utf8');
const line = "try { const d = document.createElement('div'); d.id = '__hesbaErrBox'; d.textContent = 'STACK>>> ' + String(error && (error as any).stack || error) + ' COMP>>> ' + String(errorInfo && errorInfo.componentStack || ''); document.body.appendChild(d); } catch {}";
if (s.includes(line)) { s = s.replace(line + '\n', ''); fs.writeFileSync(eb, s); console.log('cleaned EB debug'); }
else console.log('line not found, __hesbaErrBox present:', s.includes('__hesbaErrBox'));
