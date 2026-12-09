const fs = require('fs');
function patch(file, pairs) {
  let b = fs.readFileSync(file, 'utf8');
  for (const [oldStr, newStr] of pairs) {
    const n = b.split(oldStr).length - 1;
    console.log(file + ' :: ' + JSON.stringify(oldStr) + ' x' + n + ' -> ' + JSON.stringify(newStr));
    b = b.split(oldStr).join(newStr);
  }
  fs.writeFileSync(file, b);
}
patch('dist/assets/src-Dh_nRhIU.js', [['import{a as e,i as t', 'import{a as e,q as t']]);
patch('dist/assets/PosViewHost-DN5pDskn.js', [['import{i as e', 'import{q as e']]);
patch('dist/assets/main-DGx7Ztva.js', [['import{i as r', 'import{q as r']]);
console.log('done');
