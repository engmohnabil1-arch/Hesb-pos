import type { BusinessActivityMode, OrderType } from '../types';

export type DedicatedSectorId = Exclude<BusinessActivityMode, 'both'>;

export type PosSellingEngineId =
  | 'electrical_measure_serial'
  | 'patisserie_scale_studio'
  | 'gym_membership_gate'
  | 'fast_barcode_retail'
  | 'fnb_kitchen_service'
  | 'produce_scale'
  | 'bakery_oven'
  | 'fashion_variant_matrix'
  | 'perfumery_formula'
  | 'bookstore_print'
  | 'salon_chair_booking';

export type DeviceLayoutProfile =
  | 'desktop'
  | 'tablet-landscape'
  | 'tablet-portrait'
  | 'touch-pos';

export type TouchDensityMode = 'touch' | 'compact';

export interface SectorCapabilities {
  hasKds: boolean;
  kdsLabelAr?: string;
  kdsLabelEn?: string;
  hasTables: boolean;
  hasDelivery: boolean;
  hasScaleWeight: boolean;
  hasSerialWarranty: boolean;
  hasVariantsMatrix: boolean;
  hasQrSelfOrder: boolean;
  hasSalonStylistStrip: boolean;
  allowedOrderTypes: readonly OrderType[];
  defaultOrderType: OrderType;
}

export interface SectorLabels {
  ar: string;
  en: string;
  posTabAr: string;
  posTabEn: string;
  inventoryTabAr: string;
  inventoryTabEn: string;
  deliveryTabAr: string;
  deliveryTabEn: string;
  searchPlaceholderAr: string;
  searchPlaceholderEn: string;
  appShortTitleAr: string;
  appDescriptionAr: string;
}

export interface SectorManifest {
  id: DedicatedSectorId;
  code: string;
  emoji: string;
  idPrefix: string;
  skuPrefix: string;
  sellingEngine: PosSellingEngineId;
  capabilities: SectorCapabilities;
  labels: SectorLabels;
}
