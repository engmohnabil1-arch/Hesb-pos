// SaaS subscription plans + records (Phase 7 extraction from server.ts).
// Pure data/types: the catalogue and the record shapes shared by the
// checkout, webhook and device-lifecycle routes. No IO lives here.

export interface SaasPlanDef {
  id: 'monthly_30' | 'quarterly_90' | 'annual_365' | 'lifetime';
  labelAr: string;
  days: number | null;
  priceEgp: number;
}

export const SAAS_PLANS: SaasPlanDef[] = [
  { id: 'monthly_30', labelAr: 'الباقة الشهرية (30 يوم)', days: 30, priceEgp: 350 },
  { id: 'quarterly_90', labelAr: 'الباقة الربع سنوية (90 يوم)', days: 90, priceEgp: 900 },
  { id: 'annual_365', labelAr: 'الباقة السنوية الاحترافية (365 يوم)', days: 365, priceEgp: 2900 },
  { id: 'lifetime', labelAr: 'رخصة الملكية الدائمة (مدى الحياة)', days: null, priceEgp: 5900 },
];

export interface SaasOrderRecord {
  id: string;
  deviceSerial: string;
  activityCode: string;
  customerName: string;
  phone?: string;
  planId: SaasPlanDef['id'];
  planLabel: string;
  amountEgp: number;
  gateway: 'paymob' | 'fawry' | 'instapay' | 'vodafone_cash';
  status: 'pending_payment' | 'awaiting_verification' | 'paid' | 'failed';
  transferReference?: string;
  externalTransactionId?: string;
  // SECURITY (audit H-04): the Paymob order id created at checkout. The signed webhook does NOT
  // cover merchant_order_id, so binding the callback to the order id we created is what stops a
  // paid cheap order from being re-pointed at an expensive pending one.
  paymobOrderId?: string;
  signedToken?: string;
  claimTokenHash?: string;
  // Set once the customer says the transfer was sent. Only an order still waiting for
  // payment may be moved to `awaiting_verification`, and only while this window is open.
  transferProofSubmittedAtIso?: string;
  transferProofAttempts?: number;
  createdAtIso: string;
  paidAtIso?: string;
}

export interface SaasDeviceRecord {
  deviceSerial: string;
  activityCode: string;
  customerName: string;
  planId: SaasPlanDef['id'];
  planLabel: string;
  status: 'active' | 'suspended';
  revoked: boolean;
  expiresAtIso: string | null;
  signedToken: string;
  claimTokenHashes?: string[];
  updatedAtIso: string;
}

export interface SaasPortalStore {
  orders: SaasOrderRecord[];
  devices: Record<string, SaasDeviceRecord>;
}
