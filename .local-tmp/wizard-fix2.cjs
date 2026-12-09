const fs = require('fs');
const f = 'src/components/DeviceSetupWizardModal.tsx';
let L = fs.readFileSync(f, 'utf8').split('\n');
// 1) stray `);` at line 74 (1-based)
{
  const i = L.findIndex((l, ix) => ix > 70 && l.trim() === ');' && L[ix + 1] && L[ix + 1].includes('const [copiedSerial'));
  if (i < 0) throw new Error('stray ); NF');
  L.splice(i, 1);
  console.log('removed stray ); at', i + 1);
}
// 2) serial-bar seam: lines 262(blank) 263(</div>) 264(</div>) -> keep ONE </div> (bar close); remove the extra
{
  const i = L.findIndex((l) => l.includes('<span>إعادة اختيار القطاع</span>'));
  if (i < 0) throw new Error('span NF');
  console.log('seam:', L.slice(i + 1, i + 8).map((l) => JSON.stringify(l.trim())).join(' | '));
  // target after span: </button>, )}, </div>(actions), </div>(flex row), blank, </div>(bar)
  // current: </button>, )}, </div>, </div>, blank, </div>, </div>  -> drop ONE of the last two </div>
  L.splice(i + 7, 1);
  console.log('dropped one extra </div>');
}
// 3) tail: insert `{errorMsg && (` before the rose div; drop the extra `</div>` before </form>
{
  const i = L.findIndex((l) => l.includes('bg-rose-50') && l.includes('AlertCircle') === false && l.includes('errorMsg') === false);
  // the rose div line itself:
  const j = L.findIndex((l) => l.includes('rounded-2xl bg-rose-50'));
  if (j < 0) throw new Error('rose div NF');
  L.splice(j, 0, '            {errorMsg && (');
  console.log('inserted errorMsg opener');
  const k = L.findIndex((l) => l.trim() === '</form>');
  if (k < 0) throw new Error('form close NF');
  if (L[k - 1] && L[k - 1].trim() === '</div>') {
    L.splice(k - 1, 1);
    console.log('dropped extra tail </div>');
  }
}
fs.writeFileSync(f, L.join('\n'));
console.log('done');
