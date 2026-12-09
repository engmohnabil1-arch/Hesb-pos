const fs = require('fs');

// ---- DevicesAndAppsModal: drop 5-digit activation codes entirely ----
{
  const f = 'src/components/DevicesAndAppsModal.tsx';
  let L = fs.readFileSync(f, 'utf8').split('\n');
  const find = (sub, from) => {
    for (let i = from || 0; i < L.length; i++) if (L[i].includes(sub)) return i;
    throw new Error('NF ' + sub);
  };
  // 1) code generation in add handler
  {
    const i = find('code5Digit');
    // remove the const line + comment above it
    let j = i;
    L.splice(j - 1, 2); // comment + const
    console.log('gen comment remove attempt');
  }
  fs.writeFileSync(f, L.join('\n'));
}
