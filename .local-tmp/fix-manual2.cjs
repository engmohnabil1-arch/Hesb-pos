const fs = require('fs');
let c = fs.readFileSync('vite.config.ts', 'utf8');
const anchor = '        },\r\n      },\r\n    },\r\n    server: {';
const insert = "        },\r\n        output: {\r\n          manualChunks: {\r\n            'react-vendor': ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'],\r\n          },\r\n        },\r\n      },\r\n    },\r\n    server: {";
if (c.includes(anchor)) {
  c = c.replace(anchor, insert);
  fs.writeFileSync('vite.config.ts', c);
  console.log('inserted manualChunks');
} else console.log('anchor NOT found');
console.log(c.slice(c.indexOf('rollupOptions'), c.indexOf('rollupOptions') + 600));
