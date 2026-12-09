const fs = require('fs');
const eb = 'src/components/ErrorBoundary.tsx';
let s = fs.readFileSync(eb, 'utf8');
const oldLine = "try { (window as any).__hesbaErr = String(error && (error as any).stack || error); (window as any).__hesbaComp = String(errorInfo && errorInfo.componentStack || ''); } catch {}";
const newLine = "try { const d = document.createElement('div'); d.id = '__hesbaErrBox'; d.textContent = 'STACK>>> ' + String(error && (error as any).stack || error) + ' COMP>>> ' + String(errorInfo && errorInfo.componentStack || ''); document.body.appendChild(d); } catch {}";
if (s.includes(oldLine)) { s = s.replace(oldLine, newLine); fs.writeFileSync(eb, s); console.log('patched to DOM'); }
else console.log('line not found; has __hesbaErr:', s.includes('__hesbaErr'));
