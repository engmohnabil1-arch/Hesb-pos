const fs = require('fs');
const jx = fs.readFileSync('dist/assets/jsx-runtime-ipt3OSal.js', 'utf8');
const ex = jx.slice(jx.lastIndexOf('export{') + 7, -2).split(',').map(function(s){ return s.trim().split(' as '); });
const map = {};
for (const [local, exp] of ex) map[exp] = local;
function describeLocal(local) {
  const re = new RegExp('(?:var |,|^)' + local + '=');
  const m = jx.match(re);
  if (!m) return 'NF';
  return jx.slice(m.index, m.index + 90);
}
for (const exp of ['a','i','n','o','r','s','t']) {
  console.log('export ' + exp + ' <= ' + map[exp] + ' : ' + describeLocal(map[exp]));
}
console.log('--- pos imports i,n,r,s,t');
for (const [exp2, loc2] of [['i','e'],['n','t'],['r','n'],['s','r'],['t','i']]) {
  console.log('pos ' + loc2 + ' <= export ' + exp2 + ' <= jsx local ' + map[exp2] + ' : ' + describeLocal(map[exp2]));
}
console.log('--- src imports a,i,n,o,r,s,t');
for (const [exp2, loc2] of [['a','e'],['i','t'],['n','n'],['o','r'],['r','i'],['s','a'],['t','o']]) {
  console.log('src ' + loc2 + ' <= export ' + exp2 + ' <= jsx local ' + map[exp2] + ' : ' + describeLocal(map[exp2]));
}
