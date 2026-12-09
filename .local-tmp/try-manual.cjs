const fs = require('fs');
let c = fs.readFileSync('vite.config.ts', 'utf8');
const needle = "      rollupOptions: {\n";
const add = "      rollupOptions: {\n        output: {\n          manualChunks: {\n            'react-vendor': ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'],\n          },\n        },\n";
if (!c.includes('manualChunks')) {
  c = c.replace(needle, add);
  fs.writeFileSync('vite.config.ts', c);
  console.log('added manualChunks');
} else console.log('already there');
console.log(c.slice(c.indexOf('rollupOptions'), c.indexOf('rollupOptions') + 500));
