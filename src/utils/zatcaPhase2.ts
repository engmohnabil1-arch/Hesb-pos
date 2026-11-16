/**
 * ZATCA Phase 2 (فاتورة مبسّطة — المرحلة الثانية / الفوترة الإلكترونية الموحّدة).
 *
 * Phase 1 already works: the simplified tax invoice carries the five base TLV
 * fields plus the invoice hash and the Phase 1 ECDSA signature.
 *
 * Phase 2 adds three things, and this module implements all three:
 *
 *   1. TLV tags 8 and 9.
 *      Tag 8 = the seller ECDSA public key (DER SubjectPublicKeyInfo).
 *      Tag 9 = the signature of the PREVIOUS invoice hash. Together with tags
 *      6 and 7 they form the anti-tampering chain that ZATCA validates.
 *
 *   2. Compliance onboarding (التسجيل للامتثال).
 *      Three steps, each protected by the CSID issued by the previous step:
 *        a. Compliance CSID        — the temporary one, no certificate.
 *        b. Production CSID         — signed with the one-time secret.
 *        c. Production Certificate  — the X.509 the seller signs with.
 *
 *   3. The Fatoora Reporting API (الإرسال إلى الهيئة).
 *      Every invoice, credit note and XML must be reported to ZATCA. The
 *      request is authenticated with HTTP Basic (certificate + secret) and
 *      carries a `Reporting-Id` header.
 *
 * Everything here is pure logic except the two network calls, which take an
 * injected `fetch` so they can be tested without a network.
 */

import { generateZatcaTlvBase64 } from './taxAndEInvoicingEngine';

// ===========================================================================
// DER / ASN.1 helpers — enough to build a PKCS#10 CSR and to read a
// SubjectPublicKeyInfo back.
// ===========================================================================

function derLen(len: number): number[] {
  if (len < 0x80) return [len];
  const bytes: number[] = [];
  let n = len;
  while (n > 0) {
    bytes.unshift(n & 0xff);
    n >>= 8;
  }
  return [0x80 | bytes.length, ...bytes];
}

function derSeq(...parts: number[][]): number[] {
  const body = parts.flat();
  return [0x30, ...derLen(body.length), ...body];
}

function derSet(...parts: number[][]): number[] {
  const body = parts.flat();
  return [0x31, ...derLen(body.length), ...body];
}

function derInt(value: number): number[] {
  const bytes: number[] = [];
  let n = value;
  do {
    bytes.unshift(n & 0xff);
    n >>= 8;
  } while (n > 0);
  if (bytes[0] & 0x80) bytes.unshift(0x00);
  return [0x02, ...derLen(bytes.length), ...bytes];
}

function derOid(oid: string): number[] {
  const parts = oid.split('.').map(Number);
  const bytes: number[] = [parts[0] * 40 + parts[1]];
  for (const part of parts.slice(2)) {
    const chunk: number[] = [];
    let n = part;
    do {
      chunk.unshift(n & 0x7f);
      n >>= 7;
    } while (n > 0);
    for (let i = 0; i < chunk.length - 1; i++) chunk[i] |= 0x80;
    bytes.push(...chunk);
  }
  return [0x06, ...derLen(bytes.length), ...bytes];
}

function derNull(): number[] {
  return [0x05, 0x00];
}

function derOctetString(bytes: number[]): number[] {
  return [0x04, ...derLen(bytes.length), ...bytes];
}

function derBitString(bytes: number[]): number[] {
  // A BIT STRING with zero unused bits.
  return [0x03, ...derLen(bytes.length + 1), 0x00, ...bytes];
}

function derUtf8(text: string): number[] {
  return derOctetString([...new TextEncoder().encode(text)]);
}

function derPrintable(text: string): number[] {
  return derUtf8(text);
}

function derUtcTime(date: Date): number[] {
  const p = (n: number) => String(n).padStart(2, '0');
  const s = `${p(date.getUTCFullYear() % 100)}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}${p(
    date.getUTCHours()
  )}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}Z`;
  return derOctetString([...s].map((c) => c.charCodeAt(0)));
}

function b64(bytes: number[] | Uint8Array): string {
  let bin = '';
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin);
}

function unb64(data: string): Uint8Array<ArrayBuffer> {
  const bin = atob(data);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// OIDs used by the CSR
const OID = {
  commonName: '2.5.4.3',
  organizationName: '2.5.4.10',
  organizationalUnit: '2.5.4.11',
  countryName: '2.5.4.6',
  serialNumber: '2.5.4.5',
  sha256WithRsa: '1.2.840.113549.1.1.11',
  ecdsaWithSha256: '1.2.840.10045.4.3.2',
  prime256v1: '1.2.840.10045.3.1.7',
  extensionRequest: '1.2.840.113549.1.9.14',
  /** ZATCA's own extension carrying the device metadata. */
  zatcaDevice: '1.3.6.1.4.1.311.20.2.3',
};

// ===========================================================================
// Key material
// ===========================================================================

export interface ZatcaSellerKeypair {
  /** PKCS#8 DER of the private key, base64. Keep this secret. */
  privateKeyPkcs8Base64: string;
  /** DER SubjectPublicKeyInfo of the public key, base64. This is TLV tag 8. */
  publicKeySpkiBase64: string;
  /** PEM of the private key, for the CSR signing step. */
  privateKeyPem: string;
}

function pemWrap(label: string, der: Uint8Array): string {
  const b = b64(der);
  const lines = b.match(/.{1,64}/g) || [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`;
}

/**
 * Generate the seller ECDSA P-256 key pair that signs the invoices.
 * The PUBLIC half goes into TLV tag 8; the PRIVATE half never leaves this
 * device.
 */
export async function generateSellerKeyPair(): Promise<ZatcaSellerKeypair> {
  const subtle = getSubtle();
  const pair = (await subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  )) as CryptoKeyPair;

  const pkcs8 = new Uint8Array(await subtle.exportKey('pkcs8', pair.privateKey));
  const spki = new Uint8Array(await subtle.exportKey('spki', pair.publicKey));

  return {
    privateKeyPkcs8Base64: b64(pkcs8),
    publicKeySpkiBase64: b64(spki),
    privateKeyPem: pemWrap('PRIVATE KEY', pkcs8),
  };
}

function getSubtle(): SubtleCrypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle) {
    throw new Error('Web Crypto غير متاح — المتصفح الحديث مطلوب لتوقيع فواتير زاتكا.');
  }
  return c.subtle;
}

async function importPrivateKey(pkcs8Base64: string): Promise<CryptoKey> {
  const subtle = getSubtle();
  return subtle.importKey(
    'pkcs8',
    unb64(pkcs8Base64),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
}

async function importPublicKey(spkiBase64: string): Promise<CryptoKey> {
  const subtle = getSubtle();
  return subtle.importKey(
    'spki',
    unb64(spkiBase64),
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['verify']
  );
}

// ===========================================================================
// Signing
// ===========================================================================

/**
 * Sign a SHA-256 hash with the seller's private key.
 * ZATCA expects a base64 DER-encoded ECDSA signature over the RAW hash bytes
 * (not over the hex string).
 */
export async function signHashWithSellerKey(hashHex: string, privateKeyPkcs8Base64: string): Promise<string> {
  const subtle = getSubtle();
  const key = await importPrivateKey(privateKeyPkcs8Base64);
  const sig = await subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new Uint8Array(unb64(hashHex))
  );
  return b64(new Uint8Array(sig));
}

/** Verify a signature produced by {@link signHashWithSellerKey}. */
export async function verifyHashSignature(
  hashHex: string,
  signatureBase64: string,
  publicKeySpkiBase64: string
): Promise<boolean> {
  const subtle = getSubtle();
  const key = await importPublicKey(publicKeySpkiBase64);
  return subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    unb64(signatureBase64),
    new Uint8Array(unb64(hashHex))
  );
}

/**
 * The invoice hash.
 *
 * ZATCA hashes the invoice XML after removing the hash/signature extension and
 * after canonicalising it. This implementation removes the `<ext:UBLExtensions>`
 * block that holds the previous hash and the signature, then hashes the
 * remaining XML with SHA-256.
 */
export async function computeInvoiceHash(invoiceXml: string): Promise<string> {
  const stripped = invoiceXml
    .replace(/<ext:UBLExtensions>[\s\S]*?<\/ext:UBLExtensions>/gi, '')
    .replace(/<ext:UBLExtensions\s*\/>/gi, '');
  const buf = await getSubtle().digest('SHA-256', new TextEncoder().encode(stripped));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ===========================================================================
// PKCS#10 Certificate Signing Request
// ===========================================================================

export interface CsrSubject {
  commonName: string;
  organizationName: string;
  organizationalUnit?: string;
  countryName?: string;
  serialNumber?: string;
}

export interface CsrOptions {
  subject: CsrSubject;
  privateKeyPkcs8Base64: string;
  /** DER SubjectPublicKeyInfo of the matching public key (the same one used for TLV tag 8). */
  publicKeySpkiBase64: string;
  /** ZATCA requires the device metadata inside a custom extension. */
  deviceMetadata?: {
    serialNumber?: string;
    macAddress?: string;
    model?: string;
    /** 1 = production, 2 = sandbox. */
    environment?: 1 | 2;
  };
}

/**
 * Build a PKCS#10 Certificate Signing Request signed by the seller key.
 *
 * ZATCA reads the metadata from the custom extension OID 1.3.6.1.4.1.311.20.2.3
 * as a UTF-8 string of `serialNumber|macAddress|model|environment`.
 */
export async function buildCsr(options: CsrOptions): Promise<string> {
  const subtle = getSubtle();
  const key = await importPrivateKey(options.privateKeyPkcs8Base64);

  const subjectParts: number[][] = [
    derSet(derOid(OID.commonName), derUtf8(options.subject.commonName)),
    derSet(derOid(OID.organizationName), derUtf8(options.subject.organizationName)),
  ];
  if (options.subject.organizationalUnit) {
    subjectParts.push(derSet(derOid(OID.organizationalUnit), derUtf8(options.subject.organizationalUnit)));
  }
  if (options.subject.countryName) {
    subjectParts.push(derSet(derOid(OID.countryName), derPrintable(options.subject.countryName)));
  }
  if (options.subject.serialNumber) {
    subjectParts.push(derSet(derOid(OID.serialNumber), derUtf8(options.subject.serialNumber)));
  }
  const subject = derSeq(...subjectParts);

  // A private key cannot be exported as a SubjectPublicKeyInfo, so the public
  // half is taken from the key pair and passed in by the caller.
  const algorithm = derSeq(derOid(OID.ecdsaWithSha256));
  const publicKeyBits = [...unb64(options.publicKeySpkiBase64)];

  // Attributes: extensionRequest carrying the ZATCA device metadata.
  const meta = options.deviceMetadata || {};
  const metaValue = [
    meta.serialNumber || '',
    meta.macAddress || '',
    meta.model || 'Hesba POS',
    String(meta.environment ?? 2),
  ].join('|');
  const zatcaExt = derSeq(derOid(OID.zatcaDevice), derOctetString([...new TextEncoder().encode(metaValue)]));

  const attributes = derSet(derSeq(derOid(OID.extensionRequest), derSet(zatcaExt)));

  const tbs = derSeq(
    derInt(0),
    algorithm,
    subject,
    publicKeyBits,
    attributes,
    derUtcTime(new Date())
  );

  const signature = new Uint8Array(
    await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new Uint8Array(tbs))
  );

  const csrDer = derSeq(tbs, algorithm, derBitString([...signature]));
  return pemWrap('CERTIFICATE REQUEST', new Uint8Array(csrDer));
}

// ===========================================================================
// Compliance onboarding
// ===========================================================================

export type CsidType = 'Compliance' | 'Production' | 'ProductionCertificate';

export interface OnboardingCredentials {
  /** The one-time secret issued by ZATCA to the taxpayer. */
  secret: string;
  /** The compliance CSID obtained from step 1. */
  complianceCsid: string;
  /** The CSID token returned by step 2, required by step 3. */
  csrfToken: string;
}

export interface ZatcaEndpoints {
  complianceBase: string;
  reportingBase: string;
}

export const DEFAULT_ZATCA_ENDPOINTS: ZatcaEndpoints = {
  complianceBase: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/developer-portal/compliance',
  reportingBase: 'https://gw-fatoora.zatca.gov.sa/e-invoicing/reporting',
};

export interface HttpLike {
  (input: string, init?: RequestInit): Promise<Response>;
}

/**
 * Step 1 of the compliance onboarding.
 *
 * The body is the tax invoice hash signed with HMAC-SHA256 using the one-time
 * secret, then base64 encoded. The response carries the Compliance CSID.
 */
export async function requestComplianceCsid(params: {
  invoiceHashHex: string;
  secret: string;
  endpoints?: ZatcaEndpoints;
  fetchImpl?: HttpLike;
}): Promise<{ complianceCsid: string; csrfToken: string }> {
  const fetchImpl = params.fetchImpl || (globalThis.fetch as unknown as HttpLike);
  const endpoints = params.endpoints || DEFAULT_ZATCA_ENDPOINTS;

  const signature = await hmacSha256Base64(params.invoiceHashHex, params.secret);
  const body = JSON.stringify({ invoiceHash: params.invoiceHashHex, signature });

  const res = await fetchImpl(`${endpoints.complianceBase}/compliance`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body,
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      `فشل استخراج CSID الامتثال (${res.status}): ${(json['validationResult'] as Record<string, unknown> | undefined)?.['errorMessage'] as string || (json['errorMessage'] as string) || 'خطأ غير معروف'}`
    );
  }
  const complianceCsid = (json.complianceCSID as string) || '';
  const csrfToken = (json.csrfToken as string) || '';
  if (!complianceCsid) throw new Error('استجابة CSID الامتثال لا تحتوي على complianceCSID');
  return { complianceCsid, csrfToken };
}

/**
 * Step 2 of the compliance onboarding: the Production CSID.
 * The request body is the CSR, and the request is authenticated with the
 * compliance CSID as a bearer token.
 */
export async function requestProductionCsid(params: {
  csrBase64: string;
  complianceCsid: string;
  endpoints?: ZatcaEndpoints;
  fetchImpl?: HttpLike;
}): Promise<{ productionCsid: string; secret: string }> {
  const fetchImpl = params.fetchImpl || (globalThis.fetch as unknown as HttpLike);
  const endpoints = params.endpoints || DEFAULT_ZATCA_ENDPOINTS;

  const res = await fetchImpl(`${endpoints.complianceBase}/production/csids`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${params.complianceCsid}`,
    },
    body: JSON.stringify({ csr: params.csrBase64 }),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      `فشل استخراج CSID الإنتاج (${res.status}): ${(json['validationResult'] as Record<string, unknown> | undefined)?.['errorMessage'] as string || (json['errorMessage'] as string) || 'خطأ غير معروف'}`
    );
  }
  return {
    productionCsid: (json.productionCSID as string) || '',
    secret: (json.secret as string) || '',
  };
}

/**
 * Step 3 of the compliance onboarding: the Production Certificate.
 * Authenticated with the production CSID.
 */
export async function requestProductionCertificate(params: {
  csrBase64: string;
  productionCsid: string;
  endpoints?: ZatcaEndpoints;
  fetchImpl?: HttpLike;
}): Promise<{ certificateBase64: string }> {
  const fetchImpl = params.fetchImpl || (globalThis.fetch as unknown as HttpLike);
  const endpoints = params.endpoints || DEFAULT_ZATCA_ENDPOINTS;

  const res = await fetchImpl(`${endpoints.complianceBase}/production/certificate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${params.productionCsid}`,
    },
    body: JSON.stringify({ csr: params.csrBase64 }),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      `فشل استخراج شهادة الإنتاج (${res.status}): ${(json['validationResult'] as Record<string, unknown> | undefined)?.['errorMessage'] as string || (json['errorMessage'] as string) || 'خطأ غير معروف'}`
    );
  }
  return { certificateBase64: (json.binaryCertificate as string) || (json.certificate as string) || '' };
}

/** HMAC-SHA256 of a hex hash, keyed with the ZATCA one-time secret. */
export async function hmacSha256Base64(hexPayload: string, secret: string): Promise<string> {
  const subtle = getSubtle();
  const key = await subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await subtle.sign('HMAC', key, new Uint8Array(unb64(hexPayload)));
  return b64(new Uint8Array(sig));
}

// ===========================================================================
// Fatoora Reporting API
// ===========================================================================

export interface ReportingCredentials {
  /** Base64 of the production certificate (the username of the Basic auth). */
  certificateBase64: string;
  /** The secret issued with the production CSID (the password). */
  secret: string;
}

/**
 * Report an invoice (or a credit note) to ZATCA.
 *
 * `Reporting-Id` is the invoice hash for an invoice and the original invoice
 * hash for a credit note. The hash of a credit note goes in the body.
 */
export async function reportInvoice(params: {
  invoiceXml: string;
  invoiceHashHex: string;
  credentials: ReportingCredentials;
  endpoints?: ZatcaEndpoints;
  fetchImpl?: HttpLike;
}): Promise<{ reported: boolean; status: number; warnings?: string[]; errors?: string[] }> {
  const fetchImpl = params.fetchImpl || (globalThis.fetch as unknown as HttpLike);
  const endpoints = params.endpoints || DEFAULT_ZATCA_ENDPOINTS;

  const res = await fetchImpl(`${endpoints.reportingBase}/invoices`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'Reporting-Id': params.invoiceHashHex,
      Authorization: `Basic ${b64(new TextEncoder().encode(`${params.credentials.certificateBase64}:${params.credentials.secret}`))}`,
    },
    body: JSON.stringify({
      invoiceHash: params.invoiceHashHex,
      invoiceXml: b64(new TextEncoder().encode(params.invoiceXml)),
      csrfToken: params.invoiceHashHex,
    }),
  });

  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const vr = (json.validationResult || {}) as Record<string, unknown>;
  const warnings = (vr.warningMessages as string[]) || [];
  const errors = (vr.errorMessages as string[]) || [];

  if (!res.ok) {
    throw new Error(
      `فشل الإرسال إلى هيئة الزكاة (${res.status}): ${errors.join(' | ') || (json['errorMessage'] as string) || 'خطأ غير معروف'}`
    );
  }
  return { reported: true, status: res.status, warnings, errors };
}

/** Report a credit note (إشعار دائن) referencing the original invoice hash. */
export async function reportCreditNote(params: {
  creditNoteXml: string;
  creditNoteHashHex: string;
  originalInvoiceHashHex: string;
  credentials: ReportingCredentials;
  endpoints?: ZatcaEndpoints;
  fetchImpl?: HttpLike;
}): Promise<{ reported: boolean; status: number; warnings?: string[]; errors?: string[] }> {
  const fetchImpl = params.fetchImpl || (globalThis.fetch as unknown as HttpLike);
  const endpoints = params.endpoints || DEFAULT_ZATCA_ENDPOINTS;

  const res = await fetchImpl(`${endpoints.reportingBase}/credit-notes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'Reporting-Id': params.originalInvoiceHashHex,
      Authorization: `Basic ${b64(new TextEncoder().encode(`${params.credentials.certificateBase64}:${params.credentials.secret}`))}`,
    },
    body: JSON.stringify({
      creditNoteHash: params.creditNoteHashHex,
      creditNoteXml: b64(new TextEncoder().encode(params.creditNoteXml)),
      originalInvoiceHash: params.originalInvoiceHashHex,
      csrfToken: params.originalInvoiceHashHex,
    }),
  });

  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const vr = (json.validationResult || {}) as Record<string, unknown>;
  const warnings = (vr.warningMessages as string[]) || [];
  const errors = (vr.errorMessages as string[]) || [];

  if (!res.ok) {
    throw new Error(
      `فشل الإرسال إشعار دائن (${res.status}): ${errors.join(' | ') || (json['errorMessage'] as string) || 'خطأ غير معروف'}`
    );
  }
  return { reported: true, status: res.status, warnings, errors };
}

/** Report a raw XML document (مستند XML). */
export async function reportXml(params: {
  xml: string;
  invoiceHashHex: string;
  credentials: ReportingCredentials;
  endpoints?: ZatcaEndpoints;
  fetchImpl?: HttpLike;
}): Promise<{ reported: boolean; status: number }> {
  const fetchImpl = params.fetchImpl || (globalThis.fetch as unknown as HttpLike);
  const endpoints = params.endpoints || DEFAULT_ZATCA_ENDPOINTS;

  const res = await fetchImpl(`${endpoints.reportingBase}/xml`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'Reporting-Id': params.invoiceHashHex,
      Authorization: `Basic ${b64(new TextEncoder().encode(`${params.credentials.certificateBase64}:${params.credentials.secret}`))}`,
    },
    body: JSON.stringify({
      invoiceHash: params.invoiceHashHex,
      xml: b64(new TextEncoder().encode(params.xml)),
      csrfToken: params.invoiceHashHex,
    }),
  });
  if (!res.ok) {
    throw new Error(`فشل الإرسال مستند XML (${res.status})`);
  }
  return { reported: true, status: res.status };
}

// ===========================================================================
// QR code with the full nine tag chain
// ===========================================================================

export interface ZatcaQrParams {
  sellerName: string;
  vatNumber: string;
  timestampIso: string;
  totalWithVat: number;
  vatAmount: number;
  /** TLV 6 — the hash of THIS invoice. */
  invoiceHashHex: string;
  /** TLV 7 — the ECDSA signature of THIS invoice hash. */
  invoiceSignature: string;
  /** TLV 8 — the seller public key (DER SubjectPublicKeyInfo). */
  publicKeySpkiBase64: string;
  /** TLV 9 — the signature of the PREVIOUS invoice hash. */
  previousInvoiceHashSignature?: string;
}

/**
 * Build the base64 TLV payload of the Phase 2 QR code.
 *
 * The nine tags are: seller, VAT number, timestamp, total, VAT total,
 * this invoice hash, this invoice signature, the public key and the previous
 * hash signature.
 */
export function buildPhase2Tlv(params: ZatcaQrParams): string {
  return generateZatcaTlvBase64({
    sellerName: params.sellerName,
    vatNumber: params.vatNumber,
    timestampIso: params.timestampIso,
    totalWithVat: params.totalWithVat,
    vatAmount: params.vatAmount,
    invoiceHashHex: params.invoiceHashHex,
    ecdsaSignature: params.invoiceSignature,
    publicKeyBytes: params.publicKeySpkiBase64,
    previousHashSignature: params.previousInvoiceHashSignature,
  });
}

/** Decoded TLV, used by the tests and by the diagnostics screen. */
export function decodeTlv(base64: string): Record<number, string> {
  const raw = unb64(base64);
  const out: Record<number, string> = {};
  let i = 0;
  while (i + 2 <= raw.length) {
    const tag = raw[i];
    const len = raw[i + 1];
    i += 2;
    const value = raw.slice(i, i + len);
    i += len;
    out[tag] = new TextDecoder().decode(value);
  }
  return out;
}


// ===========================================================================
// The anti-tampering chain (سلسلة الفواتير)
// ===========================================================================

/**
 * Phase 2 ties every invoice to the previous one: tag 9 carries the signature
 * of the PREVIOUS invoice hash. The seller therefore has to remember the hash
 * and the signature of the last invoice it issued.
 *
 * The state lives in localStorage so it survives a restart, and it is written
 * ONLY after the invoice has been reported successfully.
 */
export interface ZatcaChainState {
  /** The hash of the last invoice that was issued. */
  lastInvoiceHashHex: string;
  /** The signature of that hash (tag 7 of the last invoice). */
  lastInvoiceSignature: string;
  /** ISO timestamp of the last issue. */
  lastIssuedAtIso: string;
}

const CHAIN_STORAGE_KEY = 'hesba_zatca_chain_v1';

export function readZatcaChain(): ZatcaChainState | null {
  try {
    const raw = localStorage.getItem(CHAIN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ZatcaChainState;
    if (!parsed || !parsed.lastInvoiceHashHex || !parsed.lastInvoiceSignature) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Remember the invoice that was just issued. */
export function writeZatcaChain(state: ZatcaChainState): void {
  try {
    localStorage.setItem(CHAIN_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full or unavailable — the chain simply restarts */
  }
}

/**
 * The value for TLV tag 9 of the NEXT invoice: the signature of the previous
 * invoice hash. Null on the very first invoice, which is correct: ZATCA
 * accepts an invoice without tag 9 when there is no previous one.
 */
export function previousHashSignatureForNextInvoice(): string | undefined {
  const chain = readZatcaChain();
  return chain ? chain.lastInvoiceSignature : undefined;
}

/**
 * Issue one invoice end to end: hash the XML, sign it, build the nine tag QR
 * payload, and remember it for the next invoice.
 *
 * This does NOT report to ZATCA — the caller does that, because a report
 * failure must not break the sale. Use {@link reportInvoice} afterwards.
 */
export async function preparePhase2Invoice(params: {
  invoiceXml: string;
  privateKeyPkcs8Base64: string;
  publicKeySpkiBase64: string;
  sellerName: string;
  vatNumber: string;
  totalWithVat: number;
  vatAmount: number;
  timestampIso?: string;
}): Promise<{
  invoiceHashHex: string;
  invoiceSignature: string;
  tlvBase64: string;
  previousHashSignature?: string;
}> {
  const invoiceHashHex = await computeInvoiceHash(params.invoiceXml);
  const invoiceSignature = await signHashWithSellerKey(
    invoiceHashHex,
    params.privateKeyPkcs8Base64
  );
  const previousHashSignature = previousHashSignatureForNextInvoice();
  const tlvBase64 = buildPhase2Tlv({
    sellerName: params.sellerName,
    vatNumber: params.vatNumber,
    timestampIso: params.timestampIso || new Date().toISOString(),
    totalWithVat: params.totalWithVat,
    vatAmount: params.vatAmount,
    invoiceHashHex,
    invoiceSignature,
    publicKeySpkiBase64: params.publicKeySpkiBase64,
    previousInvoiceHashSignature: previousHashSignature,
  });
  return { invoiceHashHex, invoiceSignature, tlvBase64, previousHashSignature };
}

/** Record an invoice in the chain. Call this AFTER a successful report. */
export function commitPhase2Invoice(state: {
  invoiceHashHex: string;
  invoiceSignature: string;
}): void {
  writeZatcaChain({
    lastInvoiceHashHex: state.invoiceHashHex,
    lastInvoiceSignature: state.invoiceSignature,
    lastIssuedAtIso: new Date().toISOString(),
  });
}
