const fs = require('fs');
// Phase 1 of license removal in src/App.tsx. All line anchors verified against the restored file (pre-cleanup).
const lines = fs.readFileSync('src/App.tsx', 'utf8').split(/\r?\n/);
// Rejoin preserving original CRLF is fine; git normalizes. Keep LF output.
const expect = (n, needle) => {
  const l = lines[n - 1] || '';
  if (!l.includes(needle)) {
    console.error(`ANCHOR MISMATCH line ${n}: expected ${JSON.stringify(needle)}\n  got: ${JSON.stringify(l)}`);
    process.exit(1);
  }
};
// Bounds verified: state 279-285ish, boot 290ish?, effects 1478-1552, scene 1250ish.
expect(107, 'import {');
expect(108, 'DeviceLicenseState');
expect(109, 'getActivatedDeviceActivity');
expect(113, 'getSavedLicenseState');
expect(114, 'clearActivatedCustomerLicense');
expect(115, 'pullDeviceStateFromLocalBridge');
expect(116, 'pushDeviceStateToLocalBridge');
expect(117, 'refreshLicensePublicKeyFromServer');
expect(118, 'syncCloudActivationForDevice');
expect(119, "from './utils/licenseManager'");
expect(280, 'const [licenseState');
expect(283, 'isLicenseModalOpen');
expect(284, 'isSaasPortalOpen');
expect(285, 'isSetupWizardOpen');
expect(1478, 'useEffect(() => {');
expect(1491, 'setLicenseState(res.state)');
expect(1552, '}, [licenseState.deviceSerial');

// Replace import block (107..119) with device-only helpers (getOrCreateDeviceSerial added).
lines.splice(106, 13, "import {", "  DeviceLicenseState,", "  getOrCreateDeviceSerial,", "  getLockedDeviceActivity,", "  getCustomStoreNameForActivity,", "  setCustomStoreNameForActivity,", "  pushDeviceStateToLocalBridge,", "} from './utils/licenseManager';");

// Replace state block (279..285 -> after splice offset: splice removed 13, inserted 8 => -5; original 279 -> 274)
const stateStart = 279 - 5 - 1; // 0-based index of line 279 -> 273
lines[stateStart] = '  // Hidden internal device serial — binds encrypted local storage; not a licence.';
lines.splice(stateStart + 1, 7,
  "  const [deviceSerial] = useState<string>(() => getOrCreateDeviceSerial());",
  "  const [isSetupWizardOpen, setIsSetupWizardOpen] = useState<boolean>(false);"
);
// total now -5 -5 = -10 vs original

const effStart = 1478 - 10 - 1;
lines.splice(effStart, lineCount(1478, lines));
function lineCount(start, arr) {
  for (let i = start - 1; i < arr.length; i++) {
    if (arr[i] === '  }, [licenseState.deviceSerial, systemSetup.businessType]);') return i - (start - 1) + 1;
  }
  console.error('effect end not found'); process.exit(1);
}
console.log('phase1 done (state/imports/effects); scenes next');
fs.writeFileSync('src/App.tsx', lines.join('\n'));
