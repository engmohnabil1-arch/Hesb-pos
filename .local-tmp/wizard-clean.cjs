const fs = require('fs');
const f = 'src/components/DeviceSetupWizardModal.tsx';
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
  console.log('cut range:', label);
};
const repl = (from, to, label) => {
  const i = find(from);
  if (i < 0) throw new Error('NF repl: ' + from.slice(0, 60));
  L[i] = to;
  console.log('replaced:', label);
};

// imports: drop license-only names + unused icons, keep setup helpers
cutLine('  DeviceLicenseState,');
cutLine('  verifyCustomerLicenseKey,');
cutLine('  verifySignedUnlockToken,');
cutLine('  saveActivatedCustomerLicense,');
cutLine('  getSavedLicenseState,');
cutLine('  syncCloudActivationForDevice,');
cutLine('  Unlock,');
cutLine('  Upload,');
cutLine('  CloudDownload,');
cutLine('  Loader2,');

// props: drop licenseState + nextLicenseState
cutLine('  licenseState: DeviceLicenseState;');
cutLine('    nextLicenseState: DeviceLicenseState;');
cutLine('  licenseState,');

// state: drop license/unlock/cloud state
cutLine('  const [licenseKeyInput, setLicenseKeyInput] = useState<string>(');
cutLine("    licenseState.licenseKey || ''");
cutLine('  );');
cutLine('  const [showUnlockPanel, setShowUnlockPanel] = useState<boolean>(false);');
cutLine('  const [unlockTokenInput, setUnlockTokenInput] = useState<string>(\'\');');
cutLine('  const [isSyncingCloud, setIsSyncingCloud] = useState<boolean>(false);');
cutLine('  const fileInputRef = useRef<HTMLInputElement | null>(null);');

// effect: drop license resets + dep
cutLine('      setLicenseKeyInput(licenseState.licenseKey || \'\');');
cutLine('      setShowUnlockPanel(false);');
cutLine('      setUnlockTokenInput(\'\');');
cutLine('    licenseState.licenseKey,');

// finalize: rename + strip license bits
repl('  const finalizeSetupWithVerifiedLicense = (', '  const finalizeSetup = (', 'finalize name');
cutLine('    durationLabelAr: string,');
cutLine('    customerNameFromToken?: string,');
repl('    const cleanStore = storeNameInput.trim() || customerNameFromToken || \'\';', '    const cleanStore = storeNameInput.trim() || \'\';', 'cleanStore');
cutLine('    const nextLicense = getSavedLicenseState(verifiedActivity);');
cutLine('    nextLicenseState: nextLicense,');
{
  const i = find("`تم تفعيل الترخيص وقفل هذا الجهاز نهائياً على قطاع «${getActivityArabicTitle(");
  if (i < 0) throw new Error('successMsg NF');
  // spans 3 lines: template start, verifiedActivity, `)}`
  L[i] = "      `تم حفظ إعداد هذا الجهاز على قطاع «${getActivityArabicTitle(verifiedActivity)}»`";
  L.splice(i + 1, 2);
  console.log('replaced successMsg');
}

// handlers: replace confirm/cloud/file/unlock with plain setup handlers
cutRange('  const handleConfirmSetupAndLock = (e: React.FormEvent) => {', '  const handleUnlockDeviceWithToken', 'confirm-to-unlock handlers');


{
  const i = find('  return (');
  if (i < 0) throw new Error('return NF');
  const block = [
    '  const handleConfirmSetup = (e: React.FormEvent) => {',
    '    e.preventDefault();',
    "    finalizeSetup(selectedSector, salonGender);",
    '  };',
    '',
    '  const handleUnlockDevice = () => {',
    '    unlockDeviceSetupForReconfiguration();',
    "    setSuccessMsg('تم فك قفل القطاع — يمكنك الآن اختيار قطاع جديد وحفظه.');",
    '  };',
    '',
  ];
  L.splice(i, 0, ...block);
  console.log('inserted plain handlers');
}

// subtitle + footer
repl('      subtitle="اربط الجهاز برخصة معتمدة وحدد وظيفة الشاشة لتثبيت المنظومة على نشاطك التجاري"', '      subtitle="حدد قطاع نشاطك ووظيفة الشاشة لتجهيز المنظومة على هذا الجهاز"', 'subtitle');
repl('            <span>تفعيل الشهادة وتثبيت الجهاز الآن</span>', '            <span>حفظ الإعداد وتثبيت الجهاز الآن</span>', 'footer btn');
repl('        onSubmit={handleConfirmSetupAndLock}', '        onSubmit={handleConfirmSetup}', 'form submit');

// serial bar: label + unlock button -> always-available reconfigure
repl('                  سيريال هذا الجهاز (الرقم التعريفي للترخيص):', '                  سيريال هذا الجهاز (رقم تعريفي داخلي):', 'serial label');
{
  const i = find('              {isProvisioned && (');
  if (i < 0) throw new Error('unlock btn NF');
  let j = i;
  while (j < L.length && !L[j].includes('</button>')) j++;
  L.splice(i, j - i + 1);
  const block = [
    '              {isProvisioned && (',
    '                <button',
    '                  type="button"',
    '                  onClick={handleUnlockDevice}',
    '                  className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"',
    '                  title="إلغاء تثبيت القطاع الحالي لاختيار قطاع آخر"',
    '                >',
    '                  <span>إعادة اختيار القطاع</span>',
    '                </button>',
    '              )}',
  ];
  L.splice(i, 0, ...block);
  console.log('replaced unlock button');
}
cutRange('          {showUnlockPanel && isProvisioned && (', '        </div>', 'unlock panel');

// step 3 card -> remove whole activation section (from its opening div to the errorMsg block)
cutRange('          <div className="md3-card border-emerald-600/40 dark:border-emerald-500/40 p-4 space-y-4">', '            {errorMsg && (', 'activation card');

fs.writeFileSync(f, L.join('\n'));
const hits = L.filter((l) => /license|License|verifyCustomer|verifySigned|syncCloud|saveActivated|getSavedLicense/.test(l));
console.log('remaining license hits:', hits.length);
hits.forEach((h) => console.log('  ', h.trim().slice(0, 120)));
