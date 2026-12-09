const { execSync } = require('child_process');
console.log(execSync('npx vite build --outDir /tmp/dist-rebuild 2>&1 | tail -2', { encoding: 'utf8', shell: 'bash' }));
const fs = require('fs');
const dir = 'C:/Users/mmnnn/AppData/Local/Temp/dist-rebuild/assets';
const files = fs.readdirSync(dir).filter(function(f){ return f.startsWith('jsx'); });
console.log(files);
for (const f of files) {
  const b = fs.readFileSync(dir + '/' + f, 'utf8');
  console.log(f, 'tail:', b.slice(b.lastIndexOf('export{')));
}
