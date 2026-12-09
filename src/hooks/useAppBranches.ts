// Branch handlers: switch the active branch (rebasing per-branch stock) and add a branch.
// Extracted verbatim from App.tsx (Phase 7, step 15) — setters injected, no behaviour change.
import type { Dispatch, SetStateAction } from 'react';
import { switchActiveBranchProducts } from '../services/inventoryService';
import type { BusinessActivityMode, Branch, Product } from '../types';

export interface AppBranchesOptions {
  activeBranch: Branch;
  setActiveBranch: Dispatch<SetStateAction<Branch>>;
  setProducts: Dispatch<SetStateAction<Product[]>>;
  setBranches: Dispatch<SetStateAction<Branch[]>>;
  persistProductsSafely: (nextProducts: Product[], modeOverride?: BusinessActivityMode, salonGenderOverride?: 'men_barber' | 'women_salon' | 'both') => void;
}

export function useAppBranches(options: AppBranchesOptions) {
  const { activeBranch, setActiveBranch, setProducts, setBranches, persistProductsSafely } = options;

  const handleSelectActiveBranch = (nextBranch: Branch) => {
    if (!nextBranch || nextBranch.id === activeBranch.id) {
      setActiveBranch(nextBranch);
      return;
    }
    const prevId = activeBranch.id;
    setProducts((prev) => {
      const switched = switchActiveBranchProducts({
        products: prev,
        previousBranchId: prevId,
        nextBranchId: nextBranch.id,
      });
      persistProductsSafely(switched);
      return switched;
    });
    setActiveBranch(nextBranch);
  };

  const handleAddBranch = (name: string, city?: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setBranches((prev) => {
      if (prev.some((b) => b.name === trimmed)) return prev;
      const newBranch: Branch = {
        id: `b-${Date.now()}`,
        name: trimmed,
        city: city?.trim() || 'القاهرة الكبرى',
        taxNumber: prev[0]?.taxNumber || '300-847-921',
        phone: prev[0]?.phone || '+20 102 345 6789',
        isMainRoastery: false,
      };
      const updated = [...prev, newBranch];
      try {
        localStorage.setItem('hesba_branches_v3', JSON.stringify(updated));
      } catch (_e) {}
      return updated;
    });
  };

  return { handleSelectActiveBranch, handleAddBranch };
}
