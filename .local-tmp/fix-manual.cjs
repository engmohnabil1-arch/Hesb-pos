const fs = require('fs');
let c = fs.readFileSync('vite.config.ts', 'utf8');
console.log('has manualChunks:', c.includes('manualChunks'));
console.log('rollupOptions count:', (c.match(/rollupOptions/g) || []).length);
const i = c.indexOf('rollupOptions');
console.log(JSON.stringify(c.slice(i - 200, i + 600)));
