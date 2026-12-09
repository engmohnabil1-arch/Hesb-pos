const fs = require('fs');
const f = 'src/App.tsx';
let L = fs.readFileSync(f, 'utf8').split('\n');
const idx = (sub, from = 0) => L.findIndex((l, i) => i >= from && l.includes(sub));
const cutLine = (sub) => {
  const i = idx(sub);
  if (i < 0) throw new Error('NF: ' + sub);
  L.splice(i, 1);
  console.log('cut line:', sub.trim().slice(0, 50));
};
const cutRange = (startSub, endSub, label) => {
  const i = idx(startSub);
  if (i < 0) throw new Error('NF start ' + startSub);
  let j = i;
  while (j < L.length && !L[j].includes(endSub)) j++;
  if (j >= L.length) throw new Error('NF end ' + endSub);
  L.splice(i, j - i + 1);
  console.log('cut range:', label || startSub.trim().slice(0, 40));
};

// 1) paired-devices hook: drop removed reactivate handler
{
  const i = idx('const { handleUpdatePairedDevices, handleReactivateDeviceWithCode }');
  if (i < 0) throw new Error('paired hook line NF');
  L[i] = '  const { handleUpdatePairedDevices } = useAppPairedDevices({';
  console.log('fixed paired hook destructure');
}

// 2) LoginScreen props (scene 1)
cutLine('isDeviceActivated={licenseState.isActivated}');
cutLine('licenseState={licenseState}'); // scene-1 first occurrence (now earliest)
cutRange('onOpenLicenseModal={() => {', '}}', 'login onOpenLicenseModal');
cutLine('onReactivateDeviceWithCode={handleReactivateDeviceWithCode}');

// 3) scene-1 DeviceSetupWizardModal: drop licenseState prop + nextLicenseState destructure/set
cutLine('licenseState={licenseState}'); // wizard (now earliest remaining is wizard? modals later) -- verify by context below
cutLine('nextLicenseState,');
cutLine('setLicenseState(nextLicenseState);');

// 4) scene-1 LicenseActivationModal + SaasSubscriptionPortalModal whole blocks
cutRange('<LicenseActivationModal', '/>', 'scene1 LicenseActivationModal');
cutRange('<SaasSubscriptionPortalModal', '/>', 'scene1 SaasSubscriptionPortalModal');

// 5) AppTopBar props
cutLine('licenseState={licenseState}');
cutLine('onOpenLicenseModal={() => setIsLicenseModalOpen(true)}');

// 6) PosViewHost prop
cutLine('isLicenseActivated={licenseState.isActivated}');

// 7) AdminViews props
cutLine('licenseState={licenseState}');
cutLine('onOpenLicenseModal={() => setIsLicenseModalOpen(true)}');
cutLine('onOpenSaasPortal={() => setIsSaasPortalOpen(true)}');

// 8) AppModals props
cutLine('isLicenseModalOpen={isLicenseModalOpen}');
cutLine('onCloseLicense={() => setIsLicenseModalOpen(false)}');
cutLine('licenseState={licenseState}');
cutLine('onUpdateLicenseState={setLicenseState}');
cutLine('onOpenSaasPortal={() => setIsSaasPortalOpen(true)}');
cutLine('isSaasPortalOpen={isSaasPortalOpen}');
cutLine('onCloseSaasPortal={() => setIsSaasPortalOpen(false)}');
{ const i=L.findIndex(l=>l.includes('onRequireActivatedLicense')); if(i>=0){L.splice(i,1); console.log('cut onRequireActivatedLicense line');} }
// wizard callback destructure + set
{
  const i = idx('onCompleteSetup={({ activityMode, salonGenderMode, dedicatedMode: nextDedicated, customStoreName, nextLicenseState }) => {');
  if (i < 0) throw new Error('AppModals onCompleteSetup NF');
  L[i] = '          onCompleteSetup={({ activityMode, salonGenderMode, dedicatedMode: nextDedicated, customStoreName }) => {';
  console.log('fixed AppModals onCompleteSetup destructure');
}
cutLine('setLicenseState(nextLicenseState);');

// 9) FactoryPinGate: PIN save must work with no licence
cutLine('licenseState.isActivated &&');

// 10) leftover comment mention
{
  const i = L.findIndex((l) => l.includes('Sync body class and sector-isolated licenseState'));
  if (i >= 0) { L[i] = '  // Sync body class with active Business Activity'; console.log('fixed comment'); }
}

fs.writeFileSync(f, L.join('\n'));
console.log('remaining licenseState refs:', L.filter((l) => l.includes('licenseState')).length);
L.forEach((l, i) => { if (l.includes('licenseState') || l.includes('isActivated') || l.includes('setLicenseState')) console.log(i + 1, l.trim().slice(0, 110)); });
