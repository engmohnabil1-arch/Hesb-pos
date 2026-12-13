/**
 * eInvoiceQueueEngine.ts
 * طابور الفوترة الإلكترونية الحية:
 * - ZATCA Phase 2 (CSID + ECDSA P-256 / PIH Hash Chaining / ICV / TLV Tags 1–9)
 * - Egypt ETA E-Receipt v1.2 + Local USB Token Signer Bridge (http://127.0.0.1:8765/sign)
 * - سجل حالة الإرسال وإعادة المحاولة وتفادي التكرار
 */

import { BusinessActivityMode, Order, ReceiptSettings } from '../types';
import { getCloudApiAuthHeaders } from './directPrinter';
import { resolveApiUrl } from './lanClient';
import {
  readSectorScopedHubState,
  writeSectorScopedHubState,
} from './sectorHubSync';
import {
  computeSha256Hex,
  generateEtaReceiptJson,
  generateUuidV4,
  generateZatcaTlvBase64,
  generateZatcaUblXml,
} from './taxAndEInvoicingEngine';

export type EInvoiceAuthority = 'zatca_sa' | 'eta_egypt';
export type EInvoiceDispatchStatus =
  | 'draft'
  | 'queued'
  | 'signed'
  | 'submitted'
  | 'valid'
  | 'rejected'
  | 'retry_scheduled';

export interface EInvoiceQueueConfig {
  authority: EInvoiceAuthority;
  zatcaEnvironment: 'sandbox' | 'simulation' | 'production';
  zatcaCsidPresent: boolean;
  zatcaComplianceCsid?: string;
  zatcaProductionCsid?: string;
  zatcaSecret?: string;
  zatcaPublicKeyBase64?: string;
  zatcaPrivateKeyPem?: string;
  etaEnvironment: 'preprod' | 'production';
  etaLocalSignerUrl: string;
  etaTokenPinConfigured: boolean;
  autoSignOnInvoice: boolean;
}

export interface EInvoiceQueueItem {
  id: string;
  authority: EInvoiceAuthority;
  orderId: string;
  orderNumber: string;
  branchName: string;
  isCreditNote: boolean;
  totalAmount: number;
  taxAmount: number;
  uuid: string;
  icv: number;
  previousInvoiceHash: string;
  invoiceHashBase64: string;
  digitalSignatureBase64?: string;
  zatcaPhase2QrBase64?: string;
  payloadPreview: string;
  status: EInvoiceDispatchStatus;
  attempts: number;
  createdAtIso: string;
  lastAttemptIso?: string;
  submittedAtIso?: string;
  authorityReferenceId?: string;
  statusMessageAr: string;
  errorCode?: string;
}

const QUEUE_KEY = 'hisba_einvoice_queue_v1';
const CONFIG_KEY = 'hisba_einvoice_config_v1';
// Official ZATCA genesis PIH = Base64(SHA256("0"))
export const ZATCA_GENESIS_PIH_BASE64 =
  'NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ==';

export function getDefaultEInvoiceConfig(
  settings?: ReceiptSettings
): EInvoiceQueueConfig {
  const defaultAuthority: EInvoiceAuthority =
    settings?.eInvoiceSystem === 'zatca_sa' ? 'zatca_sa' : 'eta_egypt';
  return {
    authority: defaultAuthority,
    zatcaEnvironment: 'sandbox',
    zatcaCsidPresent: false,
    etaEnvironment: 'preprod',
    etaLocalSignerUrl: 'http://127.0.0.1:8765/sign',
    etaTokenPinConfigured: false,
    autoSignOnInvoice: true,
  };
}

export function readEInvoiceConfig(
  businessType: BusinessActivityMode = 'restaurant_cafe',
  salonGenderMode?: string,
  settings?: ReceiptSettings
): EInvoiceQueueConfig {
  const saved = readSectorScopedHubState<Partial<EInvoiceQueueConfig> | null>(
    CONFIG_KEY,
    businessType,
    null,
    salonGenderMode
  );
  return {
    ...getDefaultEInvoiceConfig(settings),
    ...(saved && typeof saved === 'object' ? saved : {}),
  };
}

export function writeEInvoiceConfig(
  businessType: BusinessActivityMode,
  config: EInvoiceQueueConfig,
  salonGenderMode?: string
): void {
  writeSectorScopedHubState(CONFIG_KEY, businessType, config, salonGenderMode);
}

export function readEInvoiceQueue(
  businessType: BusinessActivityMode = 'restaurant_cafe',
  salonGenderMode?: string
): EInvoiceQueueItem[] {
  const saved = readSectorScopedHubState<EInvoiceQueueItem[] | null>(
    QUEUE_KEY,
    businessType,
    null,
    salonGenderMode
  );
  return Array.isArray(saved) ? saved : [];
}

export function writeEInvoiceQueue(
  businessType: BusinessActivityMode,
  queue: EInvoiceQueueItem[],
  salonGenderMode?: string
): void {
  writeSectorScopedHubState(QUEUE_KEY, businessType, queue.slice(0, 1500), salonGenderMode);
}

function hexToBase64(hex: string): string {
  const clean = hex.replace(/[^0-9a-f]/gi, '');
  let binary = '';
  for (let i = 0; i < clean.length; i += 2) {
    binary += String.fromCharCode(parseInt(clean.slice(i, i + 2), 16));
  }
  try {
    return btoa(binary);
  } catch {
    return hex;
  }
}

export function generateZatcaPhase2QrTags1To9(params: {
  sellerName: string;
  vatNumber: string;
  timestampIso: string;
  totalWithVat: number;
  vatAmount: number;
  invoiceHashBase64: string;
  ecdsaSignatureBase64: string;
  publicKeyBase64?: string;
  csidStampBase64?: string;
}): string {
  const encoder = new TextEncoder();
  const baseTags: { tag: number; bytes: Uint8Array }[] = [
    { tag: 1, bytes: encoder.encode((params.sellerName || 'متجر معتمد').trim()) },
    { tag: 2, bytes: encoder.encode((params.vatNumber || '').replace(/\D/g, '') || '000000000000000') },
    { tag: 3, bytes: encoder.encode(params.timestampIso || new Date().toISOString()) },
    { tag: 4, bytes: encoder.encode(Number(params.totalWithVat || 0).toFixed(2)) },
    { tag: 5, bytes: encoder.encode(Number(params.vatAmount || 0).toFixed(2)) },
    { tag: 6, bytes: encoder.encode(params.invoiceHashBase64.trim()) },
    { tag: 7, bytes: encoder.encode(params.ecdsaSignatureBase64.trim()) },
  ];
  if (params.publicKeyBase64) {
    baseTags.push({ tag: 8, bytes: encoder.encode(params.publicKeyBase64.trim()) });
  }
  if (params.csidStampBase64) {
    baseTags.push({ tag: 9, bytes: encoder.encode(params.csidStampBase64.trim()) });
  }

  const out: number[] = [];
  for (const t of baseTags) {
    out.push(t.tag);
    // Support standard TLV length up to 255 bytes safely
    const capped = t.bytes.slice(0, 250);
    out.push(capped.length);
    for (let i = 0; i < capped.length; i++) {
      out.push(capped[i]);
    }
  }
  let bin = '';
  for (let i = 0; i < out.length; i++) bin += String.fromCharCode(out[i]);
  return btoa(bin);
}

/**
 * Generates an ECDSA P-256 cryptographic keypair in browser SubtleCrypto (for ZATCA Sandbox/CSR testing)
 */
export async function generateBrowserEcdsaKeypair(): Promise<{
  publicKeyBase64: string;
  privateKeyPkcs8Base64: string;
}> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('المتصفح الحالي لا يدعم التشفير القياسي WebCrypto.');
  }
  const kp = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
  const spki = await crypto.subtle.exportKey('spki', kp.publicKey);
  const pkcs8 = await crypto.subtle.exportKey('pkcs8', kp.privateKey);
  const toB64 = (buf: ArrayBuffer) => {
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  };
  return {
    publicKeyBase64: toB64(spki),
    privateKeyPkcs8Base64: toB64(pkcs8),
  };
}

async function signDigestWithPkcs8Base64(
  pkcs8Base64: string,
  payloadText: string
): Promise<string> {
  const bin = atob(pkcs8Base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const privKey = await crypto.subtle.importKey(
    'pkcs8',
    bytes.buffer,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privKey,
    new TextEncoder().encode(payloadText)
  );
  const sigBytes = new Uint8Array(sigBuf);
  let sigBin = '';
  for (let i = 0; i < sigBytes.length; i++) sigBin += String.fromCharCode(sigBytes[i]);
  return btoa(sigBin);
}

/**
 * Prepares a cryptographic queue entry for a completed order or credit note.
 */
export async function buildEInvoiceQueueItem(params: {
  order: Order;
  settings: ReceiptSettings;
  existingQueue: readonly EInvoiceQueueItem[];
  authorityOverride?: EInvoiceAuthority;
  config?: EInvoiceQueueConfig;
}): Promise<EInvoiceQueueItem> {
  const { order, settings, existingQueue } = params;
  const authority: EInvoiceAuthority =
    params.authorityOverride ||
    params.config?.authority ||
    (settings.eInvoiceSystem === 'zatca_sa' ? 'zatca_sa' : 'eta_egypt');

  const sameBranchItems = existingQueue.filter(
    (q) => q.authority === authority && q.branchName === (order.branch || 'الفرع الرئيسي')
  );
  const nextIcv = sameBranchItems.reduce((mx, q) => Math.max(mx, q.icv), 0) + 1;
  const prevItem = sameBranchItems[0];
  const previousInvoiceHash =
    prevItem?.invoiceHashBase64 ||
    (authority === 'zatca_sa' ? ZATCA_GENESIS_PIH_BASE64 : '');

  const uuid = order.eInvoiceUuid || generateUuidV4();
  let payloadPreview = '';
  if (authority === 'zatca_sa') {
    payloadPreview = generateZatcaUblXml({ ...order, eInvoiceUuid: uuid }, settings);
  } else {
    const etaJson = generateEtaReceiptJson(
      { ...order, eInvoiceUuid: uuid },
      settings,
      prevItem?.uuid || ''
    );
    payloadPreview = JSON.stringify(etaJson, null, 2);
  }

  const hashHex = await computeSha256Hex(`${previousInvoiceHash}|${payloadPreview}`);
  const invoiceHashBase64 = hexToBase64(hashHex);

  let digitalSignatureBase64: string | undefined;
  let zatcaPhase2QrBase64: string | undefined;
  let status: EInvoiceDispatchStatus = 'queued';
  let statusMessageAr =
    authority === 'zatca_sa'
      ? 'جاهزة في الطابور — بانتظار التوقيع والإرسال لبوابة فاتورة (ZATCA Phase 2)'
      : 'جاهزة في الطابور — بانتظار توقيع التوكن المحلي وإرسال الإيصال لـ ETA';

  if (authority === 'zatca_sa') {
    if (params.config?.zatcaPrivateKeyPem && params.config.zatcaPrivateKeyPem.length > 30) {
      try {
        digitalSignatureBase64 = await signDigestWithPkcs8Base64(
          params.config.zatcaPrivateKeyPem,
          payloadPreview
        );
        status = 'signed';
        statusMessageAr = 'موقعة برمجياً بـ ECDSA SHA-256 — جاهزة للإرسال لـ ZATCA';
      } catch {
        // fallback to basic TLV Phase 1
      }
    }
    zatcaPhase2QrBase64 = digitalSignatureBase64
      ? generateZatcaPhase2QrTags1To9({
          sellerName: settings.zatcaSellerName || settings.cafeName || 'متجر معتمد',
          vatNumber: settings.zatcaVatNumber || settings.taxNumber || '',
          timestampIso: order.createdAtIso || new Date().toISOString(),
          totalWithVat: order.total || 0,
          vatAmount: order.taxAmount || 0,
          invoiceHashBase64,
          ecdsaSignatureBase64: digitalSignatureBase64,
          publicKeyBase64: params.config?.zatcaPublicKeyBase64,
        })
      : generateZatcaTlvBase64({
          sellerName: settings.zatcaSellerName || settings.cafeName || 'متجر معتمد',
          vatNumber: settings.zatcaVatNumber || settings.taxNumber || '',
          timestampIso: order.createdAtIso || new Date().toISOString(),
          totalWithVat: order.total || 0,
          vatAmount: order.taxAmount || 0,
          invoiceHashHex: hashHex,
        });
  }

  return {
    id: `einv-${order.id}-${Date.now()}`,
    authority,
    orderId: order.id,
    orderNumber: order.orderNumber,
    branchName: order.branch || 'الفرع الرئيسي',
    isCreditNote: Boolean(order.isRefundCreditNote || order.creditNoteNumber),
    totalAmount: order.total || 0,
    taxAmount: order.taxAmount || 0,
    uuid,
    icv: nextIcv,
    previousInvoiceHash,
    invoiceHashBase64,
    digitalSignatureBase64,
    zatcaPhase2QrBase64,
    payloadPreview,
    status,
    attempts: 0,
    createdAtIso: new Date().toISOString(),
    statusMessageAr,
  };
}

/**
 * Calls the customer's local USB Token Signer Bridge (running on Windows next to ePass2003/WD Proxy)
 * to obtain a real CAdES-BES cryptographic signature over the ETA document/receipt hash.
 */
export async function signWithLocalEtaUsbBridge(params: {
  signerUrl: string;
  documentJson: string;
  uuid: string;
  tokenPin?: string;
}): Promise<{ ok: boolean; signatureBase64?: string; certificateSubject?: string; errorMessage?: string }> {
  const cleanUrl = (params.signerUrl || 'http://127.0.0.1:8765/sign').trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const resp = await fetch(cleanUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        uuid: params.uuid,
        payload: params.documentJson,
        pin: params.tokenPin || undefined,
        algorithm: 'CAdES-BES-SHA256',
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      signature?: string;
      signatureBase64?: string;
      certificateSubject?: string;
      error?: string;
    };
    const sig = data.signatureBase64 || data.signature;
    if (!resp.ok || !sig) {
      return {
        ok: false,
        errorMessage:
          data.error || `وكيل التوقيع المحلي ردّ بحالة HTTP ${resp.status} بدون توقيع صالح.`,
      };
    }
    return {
      ok: true,
      signatureBase64: sig,
      certificateSubject: data.certificateSubject,
    };
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    return {
      ok: false,
      errorMessage: isAbort
        ? `انتهت مهلة الاتصال بوكيل التوقيع المحلي (${cleanUrl}). تأكد من توصيل USB Token وتشغيل وكيل التوقيع.`
        : `وكيل توقيع الـ USB Token غير متصل على (${cleanUrl}). وصّل التوكن وشغّل وكيل التوقيع المحلي ثم أعد المحاولة.`,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Dispatches an E-Invoice queue item through the server proxy (ZATCA / ETA)
 * cleanly tracking attempts, errors, and retry scheduling.
 */
export async function dispatchEInvoiceItemToServer(params: {
  item: EInvoiceQueueItem;
  config: EInvoiceQueueConfig;
  usbTokenSignatureBase64?: string;
}): Promise<EInvoiceQueueItem> {
  const { item, config, usbTokenSignatureBase64 } = params;
  const nowIso = new Date().toISOString();

  try {
    if (item.authority === 'zatca_sa') {
      // SECURITY (audit E-01): e-invoice cloud endpoints require owner/store-sync auth (or bridge secret).
      const cloudHeaders = await getCloudApiAuthHeaders();
      const resp = await fetch(resolveApiUrl('/api/einvoice/zatca/submit'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...cloudHeaders },
        body: JSON.stringify({
          environment: config.zatcaEnvironment,
          uuid: item.uuid,
          icv: item.icv,
          previousInvoiceHash: item.previousInvoiceHash,
          invoiceHashBase64: item.invoiceHashBase64,
          invoiceXml: item.payloadPreview,
          digitalSignatureBase64: item.digitalSignatureBase64,
          csid: config.zatcaProductionCsid || config.zatcaComplianceCsid,
          csidSecret: config.zatcaSecret,
          isCreditNote: item.isCreditNote,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        status?: EInvoiceDispatchStatus;
        authorityReferenceId?: string;
        signatureBase64?: string;
        messageAr?: string;
        error?: string;
        code?: string;
      };
      return {
        ...item,
        status: data.status || (resp.ok && data.ok ? 'valid' : 'retry_scheduled'),
        attempts: item.attempts + 1,
        lastAttemptIso: nowIso,
        submittedAtIso: resp.ok && data.ok ? nowIso : item.submittedAtIso,
        digitalSignatureBase64: data.signatureBase64 || item.digitalSignatureBase64,
        authorityReferenceId: data.authorityReferenceId || item.authorityReferenceId,
        statusMessageAr:
          data.messageAr ||
          data.error ||
          (resp.ok ? 'تمت المعالجة والربط بنجاح' : `تعذر الإرسال (HTTP ${resp.status})`),
        errorCode: data.code,
      };
    }

    // ETA Egypt flow: require local USB Token bridge signature if not already signed
    let finalSig = usbTokenSignatureBase64 || item.digitalSignatureBase64;
    if (!finalSig) {
      const usbRes = await signWithLocalEtaUsbBridge({
        signerUrl: config.etaLocalSignerUrl,
        documentJson: item.payloadPreview,
        uuid: item.uuid,
      });
      if (!usbRes.ok) {
        return {
          ...item,
          status: 'retry_scheduled',
          attempts: item.attempts + 1,
          lastAttemptIso: nowIso,
          statusMessageAr: usbRes.errorMessage || 'تعذر التوقيع عبر USB Token المحلي.',
          errorCode: 'ETA_LOCAL_SIGNER_OFFLINE',
        };
      }
      finalSig = usbRes.signatureBase64;
    }

    const etaHeaders = await getCloudApiAuthHeaders();
    const resp = await fetch(resolveApiUrl('/api/einvoice/eta/submit'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...etaHeaders },
      body: JSON.stringify({
        environment: config.etaEnvironment,
        uuid: item.uuid,
        receiptJson: item.payloadPreview,
        signatureBase64: finalSig,
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      status?: EInvoiceDispatchStatus;
      authorityReferenceId?: string;
      messageAr?: string;
      error?: string;
      code?: string;
    };

    return {
      ...item,
      status: data.status || (resp.ok && data.ok ? 'submitted' : 'retry_scheduled'),
      attempts: item.attempts + 1,
      lastAttemptIso: nowIso,
      submittedAtIso: resp.ok && data.ok ? nowIso : item.submittedAtIso,
      digitalSignatureBase64: finalSig,
      authorityReferenceId: data.authorityReferenceId || item.authorityReferenceId,
      statusMessageAr:
        data.messageAr ||
        data.error ||
        (resp.ok ? 'تم إرسال الإيصال لمصلحة الضرائب المصرية' : `تعذر الإرسال (HTTP ${resp.status})`),
      errorCode: data.code,
    };
  } catch (err) {
    return {
      ...item,
      status: 'retry_scheduled',
      attempts: item.attempts + 1,
      lastAttemptIso: nowIso,
      statusMessageAr:
        err instanceof Error ? err.message : 'فشل الاتصال بخادم الفوترة الإلكترونية — مجدول لإعادة المحاولة.',
      errorCode: 'NETWORK_ERROR',
    };
  }
}
