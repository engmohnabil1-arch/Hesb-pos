import { describe, it, expect } from 'vitest';
import {
  generateSellerKeyPair,
  signHashWithSellerKey,
  verifyHashSignature,
  computeInvoiceHash,
  buildCsr,
  buildPhase2Tlv,
  decodeTlv,
  hmacSha256Base64,
} from '../zatcaPhase2';

const INVOICE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2">
  <ID>INV-1</ID>
  <UBLDocumentReference><ID>INV-1</ID></UBLDocumentReference>
  <AccountingSupplierParty><Party><PartyName><Name>شركة Hesba</Name></PartyName></Party></AccountingSupplierParty>
  <AccountingCustomerParty><Party><PartyName><Name>عميل</Name></PartyName></Party></AccountingCustomerParty>
  <TaxTotal><TaxAmount currencyID="SAR">15.00</TaxAmount></TaxTotal>
  <LegalMonetaryTotal>
    <LineExtensionAmount currencyID="SAR">100.00</LineExtensionAmount>
    <TaxExclusiveAmount currencyID="SAR">100.00</TaxExclusiveAmount>
    <TaxInclusiveAmount currencyID="SAR">115.00</TaxInclusiveAmount>
    <PayableAmount currencyID="SAR">115.00</PayableAmount>
  </LegalMonetaryTotal>
  <ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent>ignored</ext:ExtensionContent></ext:UBLExtension></ext:UBLExtensions>
</Invoice>`;

describe('the seller key pair', () => {
  it('generates a P-256 key pair', async () => {
    const pair = await generateSellerKeyPair();
    expect(pair.privateKeyPkcs8Base64.length).toBeGreaterThan(100);
    expect(pair.publicKeySpkiBase64.length).toBeGreaterThan(100);
  });

  it('generates a different key every time', async () => {
    const a = await generateSellerKeyPair();
    const b = await generateSellerKeyPair();
    expect(a.privateKeyPkcs8Base64).not.toBe(b.privateKeyPkcs8Base64);
  });
});

describe('the invoice hash', () => {
  it('is a hex sha256', async () => {
    const hash = await computeInvoiceHash(INVOICE_XML);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is stable for the same invoice', async () => {
    expect(await computeInvoiceHash(INVOICE_XML)).toBe(await computeInvoiceHash(INVOICE_XML));
  });

  it('changes when the invoice changes', async () => {
    const other = await computeInvoiceHash(INVOICE_XML.replace('115.00', '120.00'));
    expect(other).not.toBe(await computeInvoiceHash(INVOICE_XML));
  });

  it('ignores the UBLExtensions block, as ZATCA requires', async () => {
    const stripped = INVOICE_XML.replace(
      /<ext:UBLExtensions>[\s\S]*?<\/ext:UBLExtensions>/,
      ''
    );
    expect(await computeInvoiceHash(stripped)).toBe(
      await computeInvoiceHash(INVOICE_XML)
    );
  });
});

describe('the signature', () => {
  it('verifies against the public key', async () => {
    const pair = await generateSellerKeyPair();
    const hash = await computeInvoiceHash(INVOICE_XML);
    const signature = await signHashWithSellerKey(hash, pair.privateKeyPkcs8Base64);
    const ok = await verifyHashSignature(
      hash,
      signature,
      pair.publicKeySpkiBase64
    );
    expect(ok).toBe(true);
  });

  it('rejects a signature made with another key', async () => {
    const pair = await generateSellerKeyPair();
    const other = await generateSellerKeyPair();
    const hash = await computeInvoiceHash(INVOICE_XML);
    const signature = await signHashWithSellerKey(hash, other.privateKeyPkcs8Base64);
    expect(await verifyHashSignature(hash, signature, pair.publicKeySpkiBase64)).toBe(false);
  });

  it('rejects a tampered hash', async () => {
    const pair = await generateSellerKeyPair();
    const hash = await computeInvoiceHash(INVOICE_XML);
    const signature = await signHashWithSellerKey(hash, pair.privateKeyPkcs8Base64);
    const tampered = 'f'.repeat(64);
    expect(await verifyHashSignature(tampered, signature, pair.publicKeySpkiBase64)).toBe(false);
  });
});

describe('the certificate signing request', () => {
  it('is a base64 PEM request', async () => {
    const pair = await generateSellerKeyPair();
    const csr = await buildCsr({
      subject: {
        commonName: 'Hesba POS Seller',
        organizationName: 'Hesba',
        countryName: 'EG',
      },
      privateKeyPkcs8Base64: pair.privateKeyPkcs8Base64,
      publicKeySpkiBase64: pair.publicKeySpkiBase64,
      deviceMetadata: {
        serialNumber: 'SN-001',
        macAddress: 'AA:BB:CC:DD:EE:FF',
        model: 'Hesba POS',
        environment: 2,
      },
    });
    expect(csr).toContain('-----BEGIN CERTIFICATE REQUEST-----');
  });
});

describe('the TLV payload', () => {
  const tlv = () =>
    buildPhase2Tlv({
      sellerName: 'شركة Hesba',
      vatNumber: '300000000000003',
      timestampIso: '2026-01-01T10:00:00Z',
      totalWithVat: 115,
      vatAmount: 15,
      invoiceHashHex: 'a'.repeat(64),
      invoiceSignature: 'sig-value',
      publicKeySpkiBase64: 'AAAA',
      previousInvoiceHashSignature: 'prev-sig',
    });

  it('is base64', () => {
    expect(tlv()).toMatch(/^[A-Za-z0-9+/=]+$/);
  });

  it('carries every required tag', () => {
    const decoded = decodeTlv(tlv());
    expect(decoded[1]).toBeTruthy(); // seller name
    expect(decoded[2]).toBeTruthy(); // VAT number
    expect(decoded[3]).toBeTruthy(); // timestamp
    expect(decoded[4]).toBeTruthy(); // total with VAT
    expect(decoded[5]).toBeTruthy(); // VAT amount
    expect(decoded[6]).toBeTruthy(); // invoice hash
    expect(decoded[7]).toBeTruthy(); // ECDSA signature
    expect(decoded[8]).toBeTruthy(); // public key
    expect(decoded[9]).toBeTruthy(); // previous hash signature
  });

  it('round trips through the decoder', () => {
    const decoded = decodeTlv(tlv());
    expect(decoded[2]).toBe('300000000000003');
  });
});

describe('the onboarding HMAC', () => {
  it('is a base64 sha256', async () => {
    const mac = await hmacSha256Base64('payload', 'secret');
    expect(mac).toMatch(/^[A-Za-z0-9+/=]+$/);
  });

  it('changes with the secret', async () => {
    const a = await hmacSha256Base64('payload', 'secret');
    const b = await hmacSha256Base64('payload', 'other');
    expect(a).not.toBe(b);
  });
});
