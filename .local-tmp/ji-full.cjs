const fs = require('fs');
const pos = fs.readFileSync('dist/assets/PosViewHost-Dx_1SOM-.js', 'utf8');
const j = pos.indexOf('Ji=e=>{');
console.log(JSON.stringify(pos.slice(j, j + 900)));
