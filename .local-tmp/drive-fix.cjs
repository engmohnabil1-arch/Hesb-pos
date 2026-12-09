const fs = require('fs');
const f = 'src/drive-sync/OwnerDriveSyncApp.tsx';
let L = fs.readFileSync(f, 'utf8').split('\n');
const find = (sub, from = 0) => L.findIndex((l, i) => i >= from && l.includes(sub));
// 1) remove the stray inserted/opener `)}` before activePreloadedMenu banner in drive tab
{
  const i = find('            {activePreloadedMenu && (');
  if (i < 0) throw new Error('banner NF');
  // preceding lines: blank, </div>, }  -> drop the `}` line and one </div> (grid/Card A already closed by card-B cut's restored close? verify by shape)
  console.log('pre-banner:', L.slice(i - 3, i).map((l) => JSON.stringify(l.trim())).join(' | '));
  // expected: `</div>` (card A), `</div>`? Actually shape seen: blank, `</div>`, `}` -- the brace is stray from card-B cutRange end (included banner line, leaving its opener's close mismatched). Remove the stray `}` line only.
  let j = i - 1;
  while (L[j].trim() === '') j--;
  if (L[j].trim() === ')}' || L[j].trim() === '}') { L.splice(j, 1); console.log('removed stray brace line', j + 1); }
}
// 2) tail of drive tab: extra </div> before )}
{
  const i = find("        {/* ================= TAB 2: SINGLE CUSTOMER CUSTOM PACKAGER ================= */}");
  if (i < 0) throw new Error('tab2 NF');
  console.log('tab2 pre:', L.slice(i - 5, i).map((l) => JSON.stringify(l.trim())).join(' | '));
  // shape: </div>, </div>, </div>, )}  -> drop one </div>
  const j = i - 1;
  if (L[j].trim() === ')}' && L[j - 1].trim() === '</div>') { L.splice(j - 1, 1); console.log('dropped extra tail </div>'); }
}
// 3) packager tab: remove stray `</div>` between header close and banner
{
  const i = find('            {activePreloadedMenu && (', find('{activeTab === \'single_packager\' && ('));
  if (i < 0) throw new Error('packager banner NF');
  console.log('packager pre:', L.slice(i - 3, i).map((l) => JSON.stringify(l.trim())).join(' | '));
  let j = i - 1;
  while (L[j].trim() === '') j--;
  if (L[j].trim() === '</div>') { L.splice(j, 1); console.log('removed stray packager </div>'); }
}
fs.writeFileSync(f, L.join('\n'));
console.log('done');
