const fs = require('fs');
function patch(file, pairs) {
  let b = fs.readFileSync(file, 'utf8');
  const before = b.length;
  for (const [oldStr, newStr] of pairs) {
    const n = b.split(oldStr).length - 1;
    console.log(file + ' :: ' + oldStr + ' x' + n + ' -> ' + newStr);
    b = b.split(oldStr).join(newStr);
  }
  fs.writeFileSync(file, b);
  console.log(file + ' len ' + before + ' -> ' + b.length);
}
const srcF = 'dist/assets/src-Dh_nRhIU.js';
const posF = 'dist/assets/PosViewHost-DN5pDskn.js';
const mainF = 'dist/assets/main-DGx7Ztva.js';
patch(srcF, [['i as t}', 'q as t}'], ['t as o}', 'u as o}']]);
patch(posF, [['i as e}', 'q as e}'], ['t as i}', 'u as i}']]);
patch(mainF, [['i as r}', 'q as r}'], ['t as a}', 'u as a}']]);
console.log('done');
