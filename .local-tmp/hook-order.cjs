const fs = require('fs');
const files = ['src/components/PosView.tsx', 'src/components/PosViewHost.tsx'];
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  const lines = s.split('\n');
  console.log('=== ' + f + ' lines=' + lines.length);
  lines.forEach(function(l, idx) {
    if (/\buse(State|Effect|Ref|Memo|Callback|Context|Reducer|SyncExternalStore|Transition|Id|ImperativeHandle|InsertionEffect|LayoutEffect|DeferredValue|DebugValue|Transition)\s*\(/.test(l) || /\buse[A-Z]\w+\(/.test(l)) {
      const t = l.trim();
      if (t.startsWith('import') || t.startsWith('*') || t.startsWith('//')) return;
      console.log((idx + 1) + ': ' + t.slice(0, 110));
    }
  });
}
