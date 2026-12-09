const fs = require('fs');
const f = 'src/App.tsx';
let s = fs.readFileSync(f, 'utf8');
let n = 0;
const count = (re) => (s.match(re) || []).length;
// 1) 3-line gate blocks: if (!require...) { return { ok:false, errorMessage:'يرجى تفعيل...' }; }
{
  const re = /    if \(!requireActivatedLicenseForOperation\(\)\) \{\n      return \{ ok: false, errorMessage: 'يرجى تفعيل نسخة النظام أولاً\.' \};\n    \}\n/g;
  n += count(re);
  s = s.replace(re, '');
}
// 2) one-line gates
{
  const a = /    if \(!requireActivatedLicenseForOperation\(\)\) return;\n/g;
  const b = /    if \(!requireActivatedLicenseForOperation\(\)\) return false;\n/g;
  n += count(a) + count(b);
  s = s.replace(a, '').replace(b, '');
}
// 3) inline gate in onUpdateOrderPaymentMethod (16 spaces indent)
{
  const re = /                if \(!requireActivatedLicenseForOperation\(\)\) return false;\n/g;
  n += count(re);
  s = s.replace(re, '');
}
// 4) prop passes
{
  const re = /        onRequireActivatedLicense=\{requireActivatedLicenseForOperation\}\n/g;
  const re2 = /          onRequireActivatedLicense=\{requireActivatedLicenseForOperation\}\n/g;
  n += count(re) + count(re2);
  s = s.replace(re, '').replace(re2, '');
}
// 5) the gate function itself (+ its comment)
{
  const re = /  \/\/ Central license gate used by every mutating handler \(declared before the state block so all\n  \/\/ handlers below can guard uniformly — it only opens the activation modal and returns false\)\.\n  const requireActivatedLicenseForOperation = \(\)[^}]*\n  \};\n\n/s;
  const c = count(re);
  n += c;
  if (c === 0) console.log('WARN: gate fn regex miss');
  s = s.replace(re, '');
}
fs.writeFileSync(f, s);
console.log('removed gate passes:', n);
console.log('requireActivatedLicense remaining:', (s.match(/requireActivatedLicenseForOperation/g) || []).length);
