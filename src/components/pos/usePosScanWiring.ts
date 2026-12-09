// POS scan/search wiring: Enter-in-search lookup + hardware scanner bursts.
// Extracted verbatim from PosView.tsx (Phase 7, step 12) — callbacks injected, no behaviour change.
import type { RefObject } from 'react';
import { useBarcodeScanner } from '../../hooks/useBarcodeScanner';
import {
  findProductByBarcodeOrSku,
  parseScaleBarcodeEan13Fast,
} from '../../utils/barcode';
import type { BarcodeIndex } from '../../utils/barcode';
import type { Product } from '../../types';

export interface PosScanWiringOptions {
  products: Product[];
  barcodeIndex: BarcodeIndex;
  searchQuery: string;
  searchInputRef: RefObject<HTMLInputElement | null>;
  addToCart: (product: Product) => void;
  handleProductTileActivate: (product: Product) => void;
  showScanFeedback: (type: 'success' | 'error', message: string) => void;
  setSearchQuery: (value: string) => void;
}

export function usePosScanWiring(options: PosScanWiringOptions) {
  const {
    products,
    barcodeIndex,
    searchQuery,
    searchInputRef,
    addToCart,
    handleProductTileActivate,
    showScanFeedback,
    setSearchQuery,
  } = options;

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && searchQuery.trim().length > 0) {
      const rawCode = searchQuery.trim();
      const scaleMatch = parseScaleBarcodeEan13Fast(rawCode, products, barcodeIndex);
      if (scaleMatch) {
        event.preventDefault();
        addToCart(scaleMatch.scaledProduct);
        showScanFeedback('success', `تمت إضافة: ${scaleMatch.scaledProduct.nameEg}`);
        setSearchQuery('');
        searchInputRef.current?.focus();
        return;
      }
      const exactProduct = findProductByBarcodeOrSku(rawCode, products, barcodeIndex);
      if (exactProduct) {
        event.preventDefault();
        handleProductTileActivate(exactProduct);
        showScanFeedback('success', `تمت إضافة: ${exactProduct.nameEg}`);
        setSearchQuery('');
        searchInputRef.current?.focus();
        return;
      }
      if (/^\d{4,}$/.test(rawCode)) {
        event.preventDefault();
        showScanFeedback('error', `صنف غير معرف — الباركود (${rawCode}) غير مسجل في قائمة الأصناف`);
        setSearchQuery('');
      }
    }
  };


  useBarcodeScanner({
    onScan: (scannedCode) => {
      const isFocusedInSearch =
        typeof document !== 'undefined' && document.activeElement === searchInputRef.current;

      const scaleMatch = parseScaleBarcodeEan13Fast(scannedCode, products, barcodeIndex);
      if (scaleMatch) {
        addToCart(scaleMatch.scaledProduct);
        showScanFeedback('success', `تم مسح الباركود: ${scaleMatch.scaledProduct.nameEg}`);
        if (isFocusedInSearch) setSearchQuery('');
        return;
      }
      const matched = findProductByBarcodeOrSku(scannedCode, products, barcodeIndex);
      if (matched) {
        handleProductTileActivate(matched);
        showScanFeedback('success', `تم مسح الباركود: ${matched.nameEg}`);
        if (isFocusedInSearch) setSearchQuery('');
        return;
      }
      showScanFeedback('error', `صنف غير معرف — الباركود (${scannedCode}) غير مسجل في قائمة الأصناف`);
      if (isFocusedInSearch) setSearchQuery('');
    },
  });
  return { handleSearchKeyDown };
}
