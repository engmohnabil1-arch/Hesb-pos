const fs = require('fs');
const f = 'src/components/AppModals.tsx';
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

// imports
cutLine("import { LicenseActivationModal } from './LicenseActivationModal';");
cutLine("import { SaasSubscriptionPortalModal } from './SaasSubscriptionPortalModal';");
cutLine("import type { DeviceLicenseState } from '../utils/licenseManager';");
// interface
cutLine('  isLicenseModalOpen: boolean;');
cutLine('  onCloseLicense: () => void;');
cutLine('  licenseState: DeviceLicenseState;');
cutLine('  onUpdateLicenseState: (state: DeviceLicenseState) => void;');
cutLine('  onOpenSaasPortal: () => void;');
cutLine('  isSaasPortalOpen: boolean;');
cutLine('  onCloseSaasPortal: () => void;');
cutLine('  onRequireActivatedLicense: () => boolean;');
repl("  onCompleteSetup: (setup: { activityMode: BusinessActivityMode; salonGenderMode: SystemSetupConfig['salonGenderMode']; dedicatedMode: import('../types').AppDedicatedMode | null; customStoreName?: string; nextLicenseState: DeviceLicenseState }) => void;",
     "  onCompleteSetup: (setup: { activityMode: BusinessActivityMode; salonGenderMode: SystemSetupConfig['salonGenderMode']; dedicatedMode: import('../types').AppDedicatedMode | null; customStoreName?: string }) => void;",
     'onCompleteSetup type');
// add deviceSerial prop (needed by wizard) after liquid line in interface
{
  const i = find('  handleOrderCompleted: (order: Order) => { ok: boolean; errorMessage?: string };');
  if (i < 0) throw new Error('handleOrderCompleted type NF');
  L.splice(i + 1, 0, '  deviceSerial: string;');
  console.log('added deviceSerial prop');
}
// destructure
repl('    isReceiptSettingsOpen, isLicenseModalOpen, licenseState, isSaasPortalOpen,', '    isReceiptSettingsOpen, deviceSerial,', 'destructure');
// aliases
cutLine('  const setIsLicenseModalOpen = (open: boolean) => { if (!open) props.onCloseLicense(); };');
cutLine('  const setDeviceLicenseState = props.onUpdateLicenseState;');
cutLine('  const setIsSaasPortalOpen = (open: boolean) => { if (open) props.onOpenSaasPortal(); else props.onCloseSaasPortal(); };');
repl('  const requireActivatedLicenseForOperation = props.onRequireActivatedLicense;', '  const requireActivatedLicenseForOperation = () => true;', 'local gate');
// modal blocks
cutRange('      {/* Device Serial Licensing Modal */}', '      {/* Barcode Scanner Modal */}', 'license+saas modals (incl comment)');
{
  const i = find('      {/* Barcode Scanner Modal */}');
  if (i >= 0) L.splice(i, 0, '      {/* Barcode Scanner Modal */}'), console.log('restored barcode comment');
}
// wizard props
repl('        deviceSerial={licenseState.deviceSerial}', '        deviceSerial={deviceSerial}', 'wizard serial');
cutLine('        licenseState={licenseState}');
cutLine('          nextLicenseState,');
cutLine('          setDeviceLicenseState(nextLicenseState);');

fs.writeFileSync(f, L.join('\n'));
const hits = L.filter((l) => /LicenseActivation|SaasSubscription|isLicense|onCloseLicense|onUpdateLicense|onOpenSaas|nextLicenseState|setLicenseState/.test(l));
console.log('remaining hits:', hits.length);
hits.forEach((h) => console.log('  ', h.trim().slice(0, 120)));
