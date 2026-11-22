import { Currency, ReceiptSettings } from '../types/Invoice';

export interface StoreTaxDefaults {
  taxRatePercent: number;
  taxPricingMode: 'tax_inclusive' | 'tax_exclusive';
  serviceChargePercent: number;
  enableServiceCharge: boolean;
  eInvoiceSystem: 'eta_egypt' | 'zatca_sa' | 'standard';
}

export interface StoreCurrencyConfig {
  code: Currency;
  symbolAr: string;
  unitLabelAr: string;
  symbolEn: string;
  rateFromBaseEgp: number;
}

export interface StoreConfig {
  storeName: string;
  storeSubName: string;
  branchName: string;
  branchCode: string;
  address: string;
  phone: string;
  taxNumber: string;
  commercialRecord: string;
  currency: Currency;
  invoicePrefix: string;
  shiftPrefix: string;
  paperWidth: '80mm' | '58mm';
  defaultDeliveryFee: number;
  defaultOpeningFloat: number;
  tax: StoreTaxDefaults;
}

export const STORE_CURRENCIES: Record<Currency, StoreCurrencyConfig> = {
  EGP: { code: 'EGP', symbolAr: 'ج.م', unitLabelAr: 'جنيه', symbolEn: 'EGP', rateFromBaseEgp: 1 },
  SAR: { code: 'SAR', symbolAr: 'ر.س', unitLabelAr: 'ريال', symbolEn: 'SAR', rateFromBaseEgp: 0.077 },
  AED: { code: 'AED', symbolAr: 'د.إ', unitLabelAr: 'درهم', symbolEn: 'AED', rateFromBaseEgp: 0.075 },
  KWD: { code: 'KWD', symbolAr: 'د.ك', unitLabelAr: 'دينار', symbolEn: 'KWD', rateFromBaseEgp: 0.0063 },
};

export const DEFAULT_STORE_CONFIG: StoreConfig = {
  storeName: 'حِسبة POS',
  storeSubName: 'نقطة بيع وإدارة فروع',
  branchName: 'الفرع الرئيسي',
  branchCode: 'MAIN-01',
  address: 'جمهورية مصر العربية',
  phone: '01000000000',
  taxNumber: '300000000000003',
  commercialRecord: '104892',
  currency: 'EGP',
  invoicePrefix: 'INV',
  shiftPrefix: 'SH',
  paperWidth: '80mm',
  defaultDeliveryFee: 25,
  defaultOpeningFloat: 500,
  tax: {
    taxRatePercent: 14,
    taxPricingMode: 'tax_exclusive',
    serviceChargePercent: 12,
    enableServiceCharge: false,
    eInvoiceSystem: 'eta_egypt',
  },
};

export function resolveStoreConfig(
  receiptSettings?: Partial<ReceiptSettings>,
  overrides?: Partial<StoreConfig>
): StoreConfig {
  const eInvoiceSystem =
    receiptSettings?.eInvoiceSystem ||
    overrides?.tax?.eInvoiceSystem ||
    DEFAULT_STORE_CONFIG.tax.eInvoiceSystem;

  const defaultTaxForSystem = eInvoiceSystem === 'zatca_sa' ? 15 : 14;

  return {
    ...DEFAULT_STORE_CONFIG,
    ...overrides,
    storeName: receiptSettings?.cafeName || overrides?.storeName || DEFAULT_STORE_CONFIG.storeName,
    storeSubName:
      receiptSettings?.cafeSubName || overrides?.storeSubName || DEFAULT_STORE_CONFIG.storeSubName,
    branchCode: receiptSettings?.etaBranchCode || overrides?.branchCode || DEFAULT_STORE_CONFIG.branchCode,
    address: receiptSettings?.storeAddress || overrides?.address || DEFAULT_STORE_CONFIG.address,
    phone: receiptSettings?.storePhone || overrides?.phone || DEFAULT_STORE_CONFIG.phone,
    taxNumber: receiptSettings?.taxNumber || overrides?.taxNumber || DEFAULT_STORE_CONFIG.taxNumber,
    commercialRecord:
      receiptSettings?.commercialRecord ||
      overrides?.commercialRecord ||
      DEFAULT_STORE_CONFIG.commercialRecord,
    paperWidth: receiptSettings?.paperWidth || overrides?.paperWidth || DEFAULT_STORE_CONFIG.paperWidth,
    tax: {
      taxRatePercent:
        receiptSettings?.taxRatePercent ?? overrides?.tax?.taxRatePercent ?? defaultTaxForSystem,
      taxPricingMode:
        receiptSettings?.taxPricingMode ??
        overrides?.tax?.taxPricingMode ??
        DEFAULT_STORE_CONFIG.tax.taxPricingMode,
      serviceChargePercent:
        receiptSettings?.serviceChargePercent ??
        overrides?.tax?.serviceChargePercent ??
        DEFAULT_STORE_CONFIG.tax.serviceChargePercent,
      enableServiceCharge:
        receiptSettings?.enableServiceCharge ??
        overrides?.tax?.enableServiceCharge ??
        DEFAULT_STORE_CONFIG.tax.enableServiceCharge,
      eInvoiceSystem,
    },
  };
}
