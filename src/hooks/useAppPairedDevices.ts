// Paired-device handlers: persist the device list and reactivate a cashier POS by code.
// Extracted verbatim from App.tsx (Phase 7, step 14) — state setter injected, no behaviour change.
import type { Dispatch, SetStateAction } from 'react';
import type { PairedPosDevice } from '../types';

export interface AppPairedDevicesOptions {
  pairedDevices: PairedPosDevice[];
  setPairedDevices: Dispatch<SetStateAction<PairedPosDevice[]>>;
}

export function useAppPairedDevices(options: AppPairedDevicesOptions) {
  const { pairedDevices, setPairedDevices } = options;

  const handleUpdatePairedDevices = (nextDevices: PairedPosDevice[]) => {
    setPairedDevices(nextDevices);
    try {
      localStorage.setItem('hisba_paired_devices_v1', JSON.stringify(nextDevices));
    } catch (_e) {}
  };

  const handleReactivateDeviceWithCode = (code: string): boolean => {
    const cleanCode = code.trim();
    const matched = pairedDevices.find(
      (d) => d.deviceType === 'cashier_pos' && d.activationCode === cleanCode
    );
    if (!matched) return false;
    const next = pairedDevices.map((d) =>
      d.id === matched.id
        ? { ...d, status: 'active' as const, isOnline: true, lastSyncIso: new Date().toISOString() }
        : d
    );
    handleUpdatePairedDevices(next);
    return true;
  };

  return { handleUpdatePairedDevices, handleReactivateDeviceWithCode };
}
