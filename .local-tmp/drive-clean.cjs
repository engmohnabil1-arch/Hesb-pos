const fs = require('fs');
const f = 'src/drive-sync/OwnerDriveSyncApp.tsx';
let L = fs.readFileSync(f, 'utf8').split('\n');
const find = (sub, from = 0) => L.findIndex((l, i) => i >= from && l.includes(sub));
const cutLine = (sub) => {
  const i = find(sub);
  if (i < 0) throw new Error('NF line: ' + sub.slice(0, 60));
  L.splice(i, 1);
  console.log('cut line:', sub.trim().slice(0, 55));
};
const cutRange = (startSub, endSub, label) => {
  const i = find(startSub);
  if (i < 0) throw new Error('NF start: ' + startSub.slice(0, 60));
  let j = i;
  while (j < L.length && !L[j].includes(endSub)) j++;
  if (j >= L.length) throw new Error('NF end: ' + endSub);
  L.splice(i, j - i + 1);
  console.log('cut range:', label, i + 1, '->', j + 1);
};
const repl = (from, to, label) => {
  const i = find(from);
  if (i < 0) throw new Error('NF repl: ' + from.slice(0, 60));
  L[i] = to;
  console.log('replaced:', label);
};

// 1) imports
cutLine('  ACTIVITY_LICENSE_CODES,');
cutLine('  DEFAULT_HESBA_LICENSE_PUBLIC_KEY_HEX,');
cutLine('  getActiveLicensePublicKeyHex,');
cutLine('  inspectSignedLicenseToken,');
cutLine('  setActiveLicensePublicKeyHex,');
cutLine('  type InspectedSignedLicense,');

// 2) StudioTab
repl("type StudioTab = 'drive_sync' | 'single_packager' | 'cloud_licenses' | 'menu_vision';",
     "type StudioTab = 'drive_sync' | 'single_packager' | 'menu_vision';", 'StudioTab');

// 3) manifest type: publicKeyHex optional (old Drive manifests still carry it)
{
  const i = find('  publicKeyHex: string;');
  if (i >= 0) { L[i] = '  publicKeyHex?: string;'; console.log('manifest publicKeyHex optional'); }
}

// 4) embedded token state + memo
{
  const i = find("const [embeddedHsb2Input, setEmbeddedHsb2Input] = useState<string>('');");
  if (i >= 0) { L.splice(i, 1); console.log('cut embeddedHsb2Input state'); }
}
cutRange('  const inspectedEmbeddedToken: InspectedSignedLicense | null = useMemo(() => {', '  }, [embeddedHsb2Input]);', 'inspectedEmbeddedToken memo');

// 5) vault-status public key publishing (single-line ifs)
cutWherePub('status.publicKeyHex');
function cutWherePub(needle) {
  for (let i = L.length - 1; i >= 0; i--) {
    if (L[i].includes('setActiveLicensePublicKeyHex') && L[i - 1] && L[i - 1].includes(`if (${needle})`)) {
      L.splice(i - 1, 3);
      console.log('cut pubkey if-block at', i);
    } else if (L[i].includes('setActiveLicensePublicKeyHex') && L[i - 1] && L[i - 1].includes('if (') && L[i - 1].includes('publicKeyHex')) {
      L.splice(i - 1, 3);
      console.log('cut pubkey if-block at', i);
    }
  }
}
// any remaining bare setter calls (issue/import): drop the line only
{
  let n = 0;
  for (let i = L.length - 1; i >= 0; i--) if (L[i].includes('setActiveLicensePublicKeyHex')) { L.splice(i, 1); n++; }
  console.log('dropped bare setter lines:', n);
}
// activePublicKeyHex + shortPublicKey
cutRange('  const activePublicKeyHex =', '  const shortPublicKey =', 'activePublicKeyHex/shortPublicKey');
// expectedPk/keyMismatch
cutRange('        const expectedPkForCheck =', '        const keyMismatch =', 'expectedPk lines');
// livePublicKeyHex block in upload flow
{
  const i = find('      const livePublicKeyHex =');
  if (i >= 0) {
    console.log('live block:', L.slice(i, i + 6).map((l) => JSON.stringify(l.trim().slice(0, 60))).join(' | '));
    L.splice(i, 6);
    console.log('cut livePublicKeyHex block');
  }
}
// finalPublicKeyHex + manifest field
{
  const i = find('        const finalPublicKeyHex =');
  if (i >= 0) { L.splice(i, 2); console.log('cut finalPublicKeyHex'); }
  const j = find('          publicKeyHex: finalPublicKeyHex,');
  if (j >= 0) { L.splice(j, 1); console.log('cut manifest field'); }
}

// 6) refreshCloudLedger + tab effect
cutRange('  const refreshCloudLedger = useCallback(async () => {', '  }, [authUser, showToast]);', 'refreshCloudLedger');
cutRange("      if (activeTab === 'cloud_licenses') {", '      }', 'cloud tab effect');

// 7) vault generator state + handlers (1275-ish block to AUTH GATE comment)
cutRange('  // ---------------- SERVER VAULT DIRECT LICENSE GENERATOR & SIGNING KEY INIT ----------------', '  // ---------------- AUTH GATE (GOOGLE SIGN-IN WITH DRIVE SCOPE) ----------------', 'vault generator + cloud helpers');
// the cutRange above removed through the AUTH GATE comment line itself; restore it
{
  const i = find('  if (!authReady) {');
  if (i >= 0) { L.splice(i, 0, '  // ---------------- AUTH GATE (GOOGLE SIGN-IN WITH DRIVE SCOPE) ----------------'); console.log('restored AUTH GATE comment'); }
}

// 8) nav entry
cutLine("            { id: 'cloud_licenses' as StudioTab, label: '٣. نشر وإدارة التراخيص السحابية', icon: CloudUpload },");

fs.writeFileSync(f, L.join(String.fromCharCode(10)));
console.log('phase A done');
