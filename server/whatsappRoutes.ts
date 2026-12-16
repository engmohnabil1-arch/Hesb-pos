// WhatsApp outbound queue routes (owner-gated, provider-optional).
// Extracted verbatim from server.ts (Phase 7, step 23) — queue + limiter created inside register.
import type { Express, Request, Response, NextFunction } from 'express';
import { createSlidingWindowRateLimiter, requestIp } from './httpGuards.ts';
import { WhatsappQueueStore, normalizeE164, isValidE164, whatsappProviderConfigured } from './whatsappQueue.ts';

export function registerWhatsappRoutes(app: Express, opts: {
  syncDir: string;
  requireVerifiedOwner: (req: Request, res: Response, next: NextFunction) => unknown;
  requireBootstrapOwner?: (req: Request, res: Response, next: NextFunction) => unknown;
}) {
  const { requireVerifiedOwner } = opts;
  // SECURITY (audit F): Outbound WhatsApp sending requires bootstrap owner; queue GET is read-only.
  const requireBootstrapOwner = opts.requireBootstrapOwner || requireVerifiedOwner;
  const whatsappQueue = new WhatsappQueueStore(opts.syncDir);
  const rateLimitWhatsappSend = createSlidingWindowRateLimiter({
    windowMs: 60 * 60 * 1000,
    maxRequests: 60,
    keyForRequest: (req) => requestIp(req),
    errorMessage: 'تم تجاوز الحد المسموح لإرسال رسائل واتساب مؤقتاً. انتظر وحاول مجدداً.',
  });

  app.get('/api/whatsapp/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      providerConfigured: whatsappProviderConfigured(),
      pending: whatsappQueue.list(500).filter((m) => m.status === 'queued' || m.status === 'awaiting_provider').length,
    });
  });

  app.get('/api/whatsapp/queue', requireVerifiedOwner, (req: Request, res: Response) => {
    const limit = Number(req.query.limit || 100);
    res.json({ ok: true, messages: whatsappQueue.list(Number.isFinite(limit) ? limit : 100) });
  });

  app.post('/api/whatsapp/send', requireBootstrapOwner, rateLimitWhatsappSend, async (req: Request, res: Response) => {
    const to = normalizeE164(String(req.body?.to || ''));
    const body = String(req.body?.body || req.body?.message || '').trim();
    const templateName = String(req.body?.templateName || '').trim().slice(0, 80) || undefined;
    if (!isValidE164(to)) {
      res.status(400).json({ ok: false, code: 'INVALID_PHONE', error: 'رقم الهاتف غير صالح (يجب أن يكون بصيغة دولية).' });
      return;
    }
    if (!body && !templateName) {
      res.status(400).json({ ok: false, code: 'EMPTY_MESSAGE', error: 'نص الرسالة فارغ.' });
      return;
    }
    const msg = whatsappQueue.enqueue({ to, body, templateName });
    const sent = await whatsappQueue.processPending().catch(() => 0);
    res.json({
      ok: true,
      id: msg.id,
      status: msg.status,
      providerConfigured: whatsappProviderConfigured(),
      attemptedNow: sent > 0,
    });
  });
}
