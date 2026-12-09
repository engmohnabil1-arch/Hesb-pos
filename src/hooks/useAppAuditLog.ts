// Audit-log append: builds the entry (id + locale timestamp), prepends to state,
// and pushes to the store realtime feed. Extracted verbatim from App.tsx (Phase 7, step 13).
import type { Dispatch, SetStateAction } from 'react';
import { shortId } from '../utils/generateId';
import { pushStoreAuditLogRealtime } from '../utils/firebaseSync';
import type { User } from '../utils/firebaseSync';
import type { AuditLogEntry, Branch, ReceiptSettings, SystemSetupConfig } from '../types';

export interface AppAuditLogOptions {
  activeBranch: Branch;
  cloudUser: User | null;
  receiptSettings: ReceiptSettings;
  systemSetup: SystemSetupConfig;
  setAuditLogs: Dispatch<SetStateAction<AuditLogEntry[]>>;
}

export function useAppAuditLog(options: AppAuditLogOptions) {
  const { activeBranch, cloudUser, receiptSettings, systemSetup, setAuditLogs } = options;

  const handleAddAuditLog = (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => {
    const newEntry: AuditLogEntry = {
      ...entry,
      branch: entry.branch || activeBranch.name,
      title: entry.title || entry.description || 'حركة رقابية',
      description: entry.description || entry.title || 'حركة رقابية',
      id: shortId('aud'),
      timestamp: new Date().toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }),
    };
    setAuditLogs((prev) => [newEntry, ...prev]);
    pushStoreAuditLogRealtime({
      user: cloudUser,
      brandName: receiptSettings.cafeName || 'حِسبة POS',
      businessType: systemSetup.businessType || 'restaurant_cafe',
      entry: newEntry,
    }).catch(() => {});
  };

  return { handleAddAuditLog };
}
