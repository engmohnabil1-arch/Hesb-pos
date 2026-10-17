/**
 * HESBA POS - THIRD-PARTY DELIVERY AGGREGATOR INTEGRATION DRAFT
 * =============================================================
 * Proposed approaches for integrating Jahez, Hungerstation, and Talabat:
 * 1. Webhooks / Cloud API Integration
 * 2. Smart Barcode / QR Receipt Parsing
 * 3. Android Notification Listener Bridge
 */
export const DELIVERY_AGGREGATOR_DRAFT = {
  status: 'draft',
  methods: ['api_webhook', 'barcode_ocr_scan', 'android_notification_bridge'],
  targetPlatforms: ['Jahez', 'Hungerstation', 'Talabat', 'Deliverect'],
};
