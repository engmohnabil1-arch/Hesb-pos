const fs = require('fs');
const v = fs.readFileSync('dist/assets/react-vendor-4QyXaBFt.js', 'utf8');
console.log('vendor len', v.length);
console.log('has useState def:', v.includes('.useState='));
console.log('has CI assign:', (v.match(/__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE=/g) || []).length);
console.log('has jsx:', v.includes('.jsx=') || v.includes('jsx'));
console.log('has createRoot:', v.includes('createRoot'));
const files = fs.readdirSync('dist/assets').filter(function(f){ return f.endsWith('.js'); });
for (const f of files) {
  if (f.startsWith('react-vendor')) continue;
  const b = fs.readFileSync('dist/assets/' + f, 'utf8');
  if (b.includes('.useState=')) console.log('EXTRA useState in', f);
  if (b.includes('from"./react-vendor')) { /* ok */ }
}
console.log('checked all, vendor imports:', JSON.stringify(v.slice(v.indexOf('import{') >= 0 ? v.indexOf('import{') : 0, (v.indexOf('import{') >= 0 ? v.indexOf('import{') : 0) + 200)));
