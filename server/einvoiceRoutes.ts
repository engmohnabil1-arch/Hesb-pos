// E-invoicing submit routes: health probe + ZATCA/ETA submission (forwarding only).
// Extracted verbatim from server.ts (Phase 7, step 22) — fetch behaviour unchanged.
import type { Express, Request, Response } from 'express';

export function registerEinvoiceRoutes(app: Express) {
  app.get('/api/einvoice/health', (_req: Request, res: Response) => {
    const zatcaEnv = (process.env.ZATCA_ENV || 'sandbox').toLowerCase();
    const etaEnv = (process.env.ETA_ENV || 'preprod').toLowerCase();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      zatcaEnv,
      etaEnv,
      etaCredentialsConfigured: Boolean(process.env.ETA_CLIENT_ID && process.env.ETA_CLIENT_SECRET),
      etaLocalSignerUrl: process.env.ETA_LOCAL_SIGNER_URL || 'http://127.0.0.1:8765/sign',
    });
  });

  app.post('/api/einvoice/zatca/submit', async (req: Request, res: Response) => {
    try {
      const { uuid, invoiceHashBase64, xmlBase64, mode, csid, csidSecret, env } = req.body || {};
      if (!uuid || !invoiceHashBase64 || !xmlBase64) {
        res.status(400).json({
          ok: false,
          status: 'rejected',
          errorMessage: 'بيانات الفاتورة XML / Hash / UUID غير مكتملة.',
        });
        return;
      }
      if (!csid || !csidSecret) {
        res.status(412).json({
          ok: false,
          status: 'retry_scheduled',
          code: 'ZATCA_CSID_MISSING',
          errorMessage:
            'شهادة ZATCA CSID والـ Secret غير مهيأة في الإعدادات — تم إبقاء الفاتورة في طابور الإرسال لإعادة المحاولة تلقائياً.',
        });
        return;
      }

      const targetEnv =
        env === 'production' || env === 'core'
          ? 'core'
          : env === 'simulation'
          ? 'simulation'
          : 'developer-portal';
      const endpointPath = mode === 'clearance' ? 'invoices/clearance/single' : 'invoices/reporting/single';
      const url = `https://gw-fatoora.zatca.gov.sa/e-invoicing/${targetEnv}/${endpointPath}`;
      const authB64 = Buffer.from(`${String(csid)}:${String(csidSecret)}`).toString('base64');

      const upstream = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Accept-Version': 'V2',
          'Accept-Language': 'ar',
          'Clearance-Status': mode === 'clearance' ? '1' : '0',
          Authorization: `Basic ${authB64}`,
        },
        body: JSON.stringify({
          invoiceHash: invoiceHashBase64,
          uuid,
          invoice: xmlBase64,
        }),
      });
      const data = (await upstream.json().catch(() => ({}))) as Record<string, unknown>;
      if (upstream.ok) {
        res.json({
          ok: true,
          status: mode === 'clearance' ? 'cleared' : 'reported',
          zatcaResponse: data,
        });
        return;
      }
      res.status(upstream.status).json({
        ok: false,
        status: upstream.status >= 500 || upstream.status === 429 ? 'retry_scheduled' : 'rejected',
        errorMessage:
          (typeof data?.message === 'string' && data.message) ||
          `رفض/خطأ من بوابة ZATCA (HTTP ${upstream.status})`,
        zatcaResponse: data,
      });
    } catch (err: unknown) {
      res.status(502).json({
        ok: false,
        status: 'retry_scheduled',
        errorMessage: err instanceof Error ? err.message : 'تعذر الاتصال ببوابة ZATCA Fatoora.',
      });
    }
  });

  app.post('/api/einvoice/eta/submit', async (req: Request, res: Response) => {
    try {
      const { receiptPayload, signatureBase64, env } = req.body || {};
      const clientId = (process.env.ETA_CLIENT_ID || '').trim();
      const clientSecret = (process.env.ETA_CLIENT_SECRET || '').trim();
      if (!clientId || !clientSecret) {
        res.status(412).json({
          ok: false,
          status: 'retry_scheduled',
          code: 'ETA_CREDENTIALS_MISSING',
          errorMessage:
            'بيانات الربط (ETA_CLIENT_ID / ETA_CLIENT_SECRET) غير مضافة في متغيرات الخادم — تم حفظ الإيصال في طابور الإرسال.',
        });
        return;
      }
      if (!signatureBase64) {
        res.status(412).json({
          ok: false,
          status: 'retry_scheduled',
          code: 'ETA_USB_SIGNATURE_MISSING',
          errorMessage:
            'التوقيع الرقمي من وكيل الـ USB Token المحلي غير متوفر — شغّل وكيل التوقيع ثم أعد المحاولة.',
        });
        return;
      }

      const isProd = env === 'production' || (process.env.ETA_ENV || '').toLowerCase() === 'production';
      const idHost = isProd ? 'https://id.eta.gov.eg' : 'https://id.preprod.eta.gov.eg';
      const apiHost = isProd ? 'https://api.invoicing.eta.gov.eg' : 'https://api.preprod.eta.gov.eg';

      const tokenResp = await fetch(`${idHost}/connect/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: clientId,
          client_secret: clientSecret,
          scope: 'InvoicingAPI',
        }),
      });
      if (!tokenResp.ok) {
        res.status(502).json({
          ok: false,
          status: 'retry_scheduled',
          errorMessage: `فشل مصادقة OAuth مع مصلحة الضرائب المصرية (HTTP ${tokenResp.status}).`,
        });
        return;
      }
      const tokenJson = (await tokenResp.json()) as { access_token?: string };
      if (!tokenJson.access_token) {
        res.status(502).json({
          ok: false,
          status: 'retry_scheduled',
          errorMessage: 'لم يتم استلام رمز دخول صالح من بوابة ETA.',
        });
        return;
      }

      const submitResp = await fetch(`${apiHost}/api/v1/receiptsubmissions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenJson.access_token}`,
        },
        body: JSON.stringify({
          receipts: [
            {
              ...(receiptPayload && typeof receiptPayload === 'object' ? receiptPayload : {}),
              signature: signatureBase64,
            },
          ],
        }),
      });
      const submitData = (await submitResp.json().catch(() => ({}))) as Record<string, unknown>;
      if (submitResp.ok) {
        res.json({
          ok: true,
          status: 'reported',
          etaSubmissionUuid: submitData.submissionUuid || undefined,
          etaResponse: submitData,
        });
        return;
      }
      res.status(submitResp.status).json({
        ok: false,
        status: submitResp.status >= 500 || submitResp.status === 429 ? 'retry_scheduled' : 'rejected',
        errorMessage:
          (typeof submitData?.error === 'string' && submitData.error) ||
          `خطأ من بوابة الضرائب المصرية ETA (HTTP ${submitResp.status})`,
        etaResponse: submitData,
      });
    } catch (err: unknown) {
      res.status(502).json({
        ok: false,
        status: 'retry_scheduled',
        errorMessage: err instanceof Error ? err.message : 'تعذر الاتصال ببوابة مصلحة الضرائب المصرية.',
      });
    }
  });
}

