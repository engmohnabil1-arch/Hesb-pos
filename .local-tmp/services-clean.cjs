const fs = require('fs');
// --- activityCatalog: drop getActivatedDeviceActivity (no licence kept) ---
{
  const f = 'src/services/activityCatalog.ts';
  let L = fs.readFileSync(f, 'utf8').split('\n');
  const cut = (sub) => {
    const i = L.findIndex((l) => l.includes(sub));
    if (i < 0) throw new Error('NF ' + sub);
    L.splice(i, 1);
    console.log(f, 'cut:', sub.trim().slice(0, 50));
  };
  cut('  getActivatedDeviceActivity,');
  // remove the licensed-boot block (comment + if)
  const i = L.findIndex((l) => l.includes('If this device has an activated license'));
  if (i < 0) throw new Error('licensed boot comment NF');
  let end = i;
  while (end < L.length && !L[end].includes('return activatedAct')) end++;
  end += 2; // closing } of if + (blank?) -> lines: if {, return, }  => end points at return line; +1 = }, so splice i..welcome
  L.splice(i, end - i + 1);
  console.log(f, 'cut licensed boot block');
  fs.writeFileSync(f, L.join('\n'));
}
// --- resetService: drop clearLocalActivationForFactoryReset call ---
{
  const f = 'src/services/resetService.ts';
  let L = fs.readFileSync(f, 'utf8').split('\n');
  const cut = (sub) => {
    const i = L.findIndex((l) => l.includes(sub));
    if (i < 0) throw new Error('NF ' + sub);
    L.splice(i, 1);
    console.log(f, 'cut:', sub.trim().slice(0, 50));
  };
  cut('  clearLocalActivationForFactoryReset,');
  cut('  clearLocalActivationForFactoryReset();');
  // fix the doc comment mention
  const i = L.findIndex((l) => l.includes('Clears local activation & device lock via'));
  if (i >= 0) { L[i] = ' * - Clears the device sector lock and notifies the Print Bridge.'; console.log(f, 'fixed comment'); }
  fs.writeFileSync(f, L.join('\n'));
}
// --- standaloneKeygenBuilder: remove embedded license token + public-key injection ---
{
  const f = 'src/utils/standaloneKeygenBuilder.ts';
  let L = fs.readFileSync(f, 'utf8').split('\n');
  const cut = (sub, from = 0) => {
    const i = L.findIndex((l, ix) => ix >= from && l.includes(sub));
    if (i < 0) throw new Error('NF ' + sub.slice(0, 60));
    L.splice(i, 1);
    console.log(f, 'cut:', sub.trim().slice(0, 55));
    return i;
  };
  cut('  getActiveLicensePublicKeyHex,');
  cut('  inspectSignedLicenseToken,');
  // remove the supplied-token validation block
  {
    const i = L.findIndex((l) => l.includes('Only embed serial + license if Owner explicitly supplies'));
    if (i < 0) throw new Error('embed block NF');
    let end = i;
    while (end < L.length && !L[end].includes('embeddedSerial = inspected.deviceSerial')) end++;
    end += 8; // remaining lines of the JSON.stringify block + closing brace: licenseKey..customerName, });, }
    // verify: lines after deviceSerial: licenseKey, provisionedActivity, activatedAt, expiresAt, durationLabelAr, customerName, });, }
    console.log(f, 'embed block spans to:', JSON.stringify(L[end]));
    L.splice(i, end - i + 1);
    console.log(f, 'cut embed block');
    // drop the now-dead declarations
    cut('  let embeddedSerial = \'\';');
    cut('  let embeddedLicRaw = \'\';');
    cut('  const activeLicensePubKeyHex = getActiveLicensePublicKeyHex();');
    cut("    '  if (embeddedLic) {',");
    // the two memStore license lines + closing brace of that if
    cut('    \'    memStore["hisba_license_record_v2"] = embeddedLic;\',');
    cut('    \'    memStore["hisba_license_record_v2_\' + resolvedActivity + \'"] = embeddedLic;\',');
    cut("    '  }',");
    cut("    '    if (embeddedLic) {',");
    cut('      localStorage.setItem("hisba_license_record_v2", embeddedLic);');
    cut('      localStorage.setItem("hisba_license_record_v2_\' + resolvedActivity + \'"] = embeddedLic);');
    cut("    '      localStorage.setItem(\"hisba_license_record_v2\", embeddedLic);',");
    cut("    '    }',");
    cut("  '  var embeddedSerial = ' + JSON.stringify(embeddedSerial) + ';',");
    cut("  '  var embeddedLic = ' + JSON.stringify(embeddedLicRaw) + ';',");
    cut("  '  window.__HESBA_LICENSE_PUBLIC_KEY__ = ' + JSON.stringify(activeLicensePubKeyHex) + ';',");
    cut("  '  if (embeddedSerial) memStore[\"hisba_device_serial_v1\"] = embeddedSerial;',");
    cut("  '    if (embeddedSerial) {',");
    cut("  '      localStorage.setItem(\"hisba_device_serial_v1\", embeddedSerial);',");
    cut("    '    }',");
    cut("  embeddedLicenseToken?: string;");
  }
  fs.writeFileSync(f, L.join('\n'));
  const hits = L.filter((l) => /inspectSignedLicense|getActiveLicense|embeddedLic|__HESBA_LICENSE_PUBLIC_KEY__/.test(l));
  console.log(f, 'remaining hits:', hits.length);
  hits.forEach((h) => console.log('  ', h.trim().slice(0, 120)));
}
console.log('services phase done');
