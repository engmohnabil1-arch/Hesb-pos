const fs = require('fs');
const f = 'src/components/DevicesAndAppsModal.tsx';
let L = fs.readFileSync(f, 'utf8').split('\n');
const exp = (n, sub) => {
  if (!L[n - 1].includes(sub)) throw new Error(`line ${n}: expected '${sub}' got '${L[n - 1]}'`);
};
exp(964, 'Right side: 5-Digit Code');
exp(975, '</div>');
exp(976, '</div>');
exp(986, '</button>');
exp(257, 'code5Digit');
exp(290, 'handleRegenerateCode');
exp(296, '};');
// bottom-up cuts
L.splice(963, 986 - 964 + 1); // 964..986 chip+regen (keep outer div open, closes later)
L.splice(289, 296 - 290 + 1); // handler 290..296
L.splice(264, 1); // activationCode: code5Digit property line 265
L.splice(255, 2); // comment+const 256..257
let s = L.join('\n');
s = s.split('الأجهزة المربوطة وأكواد التفعيل').join('الأجهزة المربوطة');
s = s.split('<span>توليد كود جهاز (5 أرقام)</span>').join('<span>إضافة جهاز</span>');
fs.writeFileSync(f, s);
console.log('activationCode remaining:', (s.match(/activationCode/g) || []).length);
