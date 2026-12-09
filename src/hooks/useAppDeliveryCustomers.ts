// Delivery-customer handlers: save/upsert, import-merge by phone, start POS order for customer.
// Extracted verbatim from App.tsx (Phase 7, step 52) — state setters injected, no behaviour change.
import type { Dispatch, SetStateAction } from 'react';
import type { DeliveryCustomer, ActiveTab } from '../types';

export interface AppDeliveryCustomersOptions {
  setDeliveryCustomers: Dispatch<SetStateAction<DeliveryCustomer[]>>;
  setSelectedDeliveryCustomerForPos: Dispatch<
    SetStateAction<{ customer: DeliveryCustomer; repeatLastOrder?: boolean; targetBranchName?: string } | null>
  >;
  setActiveTab: Dispatch<SetStateAction<ActiveTab>>;
}

export function useAppDeliveryCustomers(options: AppDeliveryCustomersOptions) {
  const { setDeliveryCustomers, setSelectedDeliveryCustomerForPos, setActiveTab } = options;

  const handleSaveDeliveryCustomer = (customer: DeliveryCustomer) => {
    setDeliveryCustomers((prev) => {
      const idx = prev.findIndex(
        (c) => c.id === customer.id || c.phone === customer.phone
      );
      if (idx > -1) {
        return prev.map((c, i) => (i === idx ? customer : c));
      }
      return [customer, ...prev];
    });
  };

  const handleImportDeliveryCustomers = (imported: DeliveryCustomer[]) => {
    setDeliveryCustomers((prev) => {
      const map = new Map<string, DeliveryCustomer>();
      prev.forEach((c) => map.set(c.phone, c));
      imported.forEach((c) => {
        if (c.phone) {
          const existing = map.get(c.phone);
          map.set(c.phone, existing ? { ...existing, ...c, id: existing.id } : c);
        }
      });
      return Array.from(map.values());
    });
  };

  const handleStartOrderForDeliveryCustomer = (
    customer: DeliveryCustomer,
    repeatLastOrder?: boolean,
    targetBranchName?: string
  ) => {
    setSelectedDeliveryCustomerForPos({
      customer,
      repeatLastOrder,
      targetBranchName,
    });
    setActiveTab('pos');
  };

  return { handleSaveDeliveryCustomer, handleImportDeliveryCustomers, handleStartOrderForDeliveryCustomer };
}
