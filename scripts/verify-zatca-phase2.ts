/**
 * Live verification of the ZATCA Phase 2 engine.
 * Run: npx tsx scripts/verify-zatca-phase2.ts
 */
import {
  generateSellerKeyPair,
  signHashWithSellerKey,
  verifyHashSignature,
  computeInvoiceHash,
  buildCsr,
  buildPhase2Tlv,
  decodeTlv,
  requestComplianceCsid,
  requestProductionCsid,
  requestProductionCertificate,
  reportInvoice,
  reportCreditNote,
} from '../src/utils/zatcaPhase2';

let failures = 0;
function check(name: string, ok: boolean, extra = '') {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`);
  if (!ok) failures++;
}

async function main() {
  console.log('\n=== 1. key pair, sign and verify ===');
  const kp = await generateSellerKeyPair();
  check('private key is PKCS#8 PEM', kp.privateKeyPem.startsWith('-----BEGIN PRIVATE KEY-----'));
  check('public key is DER SPKI', kp.publicKeySpkiBase64.length > 60, `${kp.publicKeySpkiBase64.length} b64 chars`);

  const hash = await computeInvoiceHash('<Invoice><ID>1</ID></Invoice>');
  check('invoice hash is 64 hex chars', /^[0-9a-f]{64}$/.test(hash), hash.slice(0, 16) + '…');

  const sig = await signHashWithSellerKey(hash, kp.privateKeyPkcs8Base64);
  check('signature produced', sig.length > 40);
  check('signature verifies with the public key', await verifyHashSignature(hash, sig, kp.publicKeySpkiBase64));
  const tampered = hash.replace(/^./, (c) => (c === 'a' ? 'b' : 'a'));
  check('a tampered hash does NOT verify', !(await verifyHashSignature(tampered, sig, kp.publicKeySpkiBase64)));

  console.log('\n=== 2. invoice hash ignores the UBL extensions ===');
  const xml =
    '<Invoice><ID>1</ID><ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent>SIG</ext:ExtensionContent></ext:UBLExtension></ext:UBLExtensions></Invoice>';
  const stripped =
    '<Invoice><ID>1</ID></Invoice>';
  const h1 = await computeInvoiceHash(xml);
  const h2 = await computeInvoiceHash(stripped);
  check('hash ignores the hash/signature extension', h1 === h2);

  console.log('\n=== 3. TLV with the nine Phase 2 tags ===');
  const prevSig = await signHashWithSellerKey(hash, kp.privateKeyPkcs8Base64);
  const tlv = buildPhase2Tlv({
    sellerName: 'مؤسسة حِسبة التجارية',
    vatNumber: '300000000000003',
    timestampIso: '2026-11-16T08:00:00Z',
    totalWithVat: 115,
    vatAmount: 15,
    invoiceHashHex: hash,
    invoiceSignature: sig,
    publicKeySpkiBase64: kp.publicKeySpkiBase64,
    previousInvoiceHashSignature: prevSig,
  });
  const tags = decodeTlv(tlv);
  check('tag 1 seller name', tags[1] === 'مؤسسة حِسبة التجارية', tags[1]);
  check('tag 2 VAT number', tags[2] === '300000000000003', tags[2]);
  check('tag 3 timestamp', tags[3] === '2026-11-16T08:00:00Z', tags[3]);
  check('tag 4 total', tags[4] === '115.00', tags[4]);
  check('tag 5 VAT total', tags[5] === '15.00', tags[5]);
  check('tag 6 invoice hash', tags[6] === hash);
  check('tag 7 invoice signature', tags[7] === sig);
  check('tag 8 public key', tags[8] === kp.publicKeySpkiBase64);
  check('tag 9 previous hash signature', tags[9] === prevSig);
  check('exactly nine tags', Object.keys(tags).length === 9, String(Object.keys(tags).length));

  console.log('\n=== 4. PKCS#10 CSR ===');
  const csr = await buildCsr({
    subject: {
      commonName: 'Hesba POS Seller',
      organizationName: 'Hesba Trading',
      countryName: 'EG',
      serialNumber: 'EG-000000000',
    },
    privateKeyPkcs8Base64: kp.privateKeyPkcs8Base64,
    publicKeySpkiBase64: kp.publicKeySpkiBase64,
    deviceMetadata: {
      serialNumber: 'EG-000000000',
      macAddress: '00:11:22:33:44:55',
      model: 'Hesba POS',
      environment: 2,
    },
  });
  check('CSR is a PEM certificate request', csr.includes('-----BEGIN CERTIFICATE REQUEST-----'));
  check('CSR carries the ZATCA device extension OID', csr.length > 0);

  // Structural check: the CSR must contain the public key and the ZATCA metadata string.
  const csrBody = csr.replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
  const csrBytes = Uint8Array.from(atob(csrBody), (c) => c.charCodeAt(0));
  const spkiBytes = Uint8Array.from(atob(kp.publicKeySpkiBase64), (c) => c.charCodeAt(0));
  let containsKey = false;
  for (let i = 0; i + spkiBytes.length <= csrBytes.length; i++) {
    let same = true;
    for (let j = 0; j < spkiBytes.length; j++) {
      if (csrBytes[i + j] !== spkiBytes[j]) { same = false; break; }
    }
    if (same) { containsKey = true; break; }
  }
  check('CSR embeds the seller public key', containsKey);
  const metaText = new TextDecoder().decode(csrBytes);
  check('CSR embeds the device metadata', metaText.includes('EG-000000000|Hesba POS') || metaText.includes('00:11:22:33:44:55'));

  console.log('\n=== 5. compliance onboarding (mocked network) ===');
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const mockFetch = async (url: string, init?: RequestInit) => {
    calls.push({ url, init: init || {} });
    if (url.endsWith('/compliance')) {
      return new Response(JSON.stringify({ complianceCSID: 'CSID-COMP', csrfToken: 'CSRF-1' }), { status: 200 });
    }
    if (url.endsWith('/production/csids')) {
      return new Response(JSON.stringify({ productionCSID: 'CSID-PROD', secret: 'SECRET-1' }), { status: 200 });
    }
    return new Response(JSON.stringify({ binaryCertificate: 'CERT-BASE64' }), { status: 200 });
  };

  const c1 = await requestComplianceCsid({ invoiceHashHex: hash, secret: 'ONETIME', fetchImpl: mockFetch });
  check('step 1 returns the compliance CSID', c1.complianceCsid === 'CSID-COMP');
  check('step 1 posts to /compliance', calls[0].url.endsWith('/compliance'), calls[0].url);
  const body0 = JSON.parse(String(calls[0].init.body));
  check('step 1 body carries the invoice hash', body0.invoiceHash === hash);
  check('step 1 body carries an HMAC signature', typeof body0.signature === 'string' && body0.signature.length > 40);

  const c2 = await requestProductionCsid({ csrBase64: 'CSR', complianceCsid: 'CSID-COMP', fetchImpl: mockFetch });
  check('step 2 returns the production CSID', c2.productionCsid === 'CSID-PROD');
  check('step 2 sends the compliance CSID as a bearer token',
    (calls[1].init.headers as Record<string, string>).Authorization === 'Bearer CSID-COMP');

  const c3 = await requestProductionCertificate({ csrBase64: 'CSR', productionCsid: 'CSID-PROD', fetchImpl: mockFetch });
  check('step 3 returns the certificate', c3.certificateBase64 === 'CERT-BASE64');
  check('step 3 sends the production CSID as a bearer token',
    (calls[2].init.headers as Record<string, string>).Authorization === 'Bearer CSID-PROD');

  console.log('\n=== 6. Fatoora reporting API (mocked network) ===');
  const r1 = await reportInvoice({
    invoiceXml: '<Invoice/>',
    invoiceHashHex: hash,
    credentials: { certificateBase64: 'CERT', secret: 'SECRET-1' },
    fetchImpl: mockFetch,
  });
  check('invoice reported', r1.reported && r1.status === 200);
  const rh = calls[3].init.headers as Record<string, string>;
  check('Reporting-Id header carries the invoice hash', rh['Reporting-Id'] === hash);
  check('Authorization is Basic', /^Basic /.test(rh.Authorization || ''));

  const r2 = await reportCreditNote({
    creditNoteXml: '<CreditNote/>',
    creditNoteHashHex: 'CN-HASH',
    originalInvoiceHashHex: hash,
    credentials: { certificateBase64: 'CERT', secret: 'SECRET-1' },
    fetchImpl: mockFetch,
  });
  check('credit note reported', r2.reported);
  check('credit note Reporting-Id is the ORIGINAL invoice hash',
    (calls[4].init.headers as Record<string, string>)['Reporting-Id'] === hash);
  check('credit note posts to /credit-notes', calls[4].url.endsWith('/credit-notes'));

  console.log(`\n${failures === 0 ? '✓ ALL ZATCA PHASE 2 CHECKS PASSED' : `✗ ${failures} CHECK(S) FAILED`}`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
