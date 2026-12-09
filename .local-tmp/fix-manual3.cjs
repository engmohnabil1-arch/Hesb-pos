const fs = require('fs');
let c = fs.readFileSync('vite.config.ts', 'utf8');
const oldBlock = "        output: {\r\n          manualChunks: {\r\n            'react-vendor': ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'],\r\n          },\r\n        },\r\n";
const newBlock = "        output: {\r\n          manualChunks(id: string) {\r\n            if (id.includes('node_modules/react/') || id.includes('node_modules\\react\\') || id.includes('node_modules/react-dom/') || id.includes('node_modules\\react-dom\\')) return 'react-vendor';\r\n            return undefined;\r\n          },\r\n        },\r\n";
if (c.includes(oldBlock)) { c = c.replace(oldBlock, newBlock); fs.writeFileSync('vite.config.ts', c); console.log('fn manualChunks inserted'); }
else console.log('old block NOT found');
console.log(c.slice(c.indexOf('output:'), c.indexOf('output:') + 500));
