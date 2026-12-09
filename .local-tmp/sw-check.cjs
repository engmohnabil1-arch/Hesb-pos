const fs = require('fs');
const sw = fs.readFileSync('dist/sw.js', 'utf8');
const m = sw.match(/PosViewHost-[^"]+/);
console.log('SW precache PosViewHost:', m ? m[0] : 'not in precache');
const idx = fs.readFileSync('dist/index.html', 'utf8');
console.log('index.html scripts:', (idx.match(/src="[^"]+"/g) || []).join(' '));
