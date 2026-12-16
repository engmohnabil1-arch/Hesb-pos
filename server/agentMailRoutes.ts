// AgentMail inbox/send routes (owner-gated).
// Extracted verbatim from server.ts (Phase 7, step 23) — limiter injected by caller.
import type { Express, Request, Response, NextFunction } from 'express';
import { ensureAgentMailInbox, isAgentMailConfigured, isAgentMailWebhookConfigured, sendAgentMail } from '../agentMail.ts';

export function registerAgentMailRoutes(
  app: Express,
  opts: {
    requireVerifiedOwner: (req: Request, res: Response, next: NextFunction) => unknown;
    requireBootstrapOwner?: (req: Request, res: Response, next: NextFunction) => unknown;
    rateLimitAgentMailSend: (req: Request, res: Response, next: NextFunction) => void;
  }
) {
  const { requireVerifiedOwner, rateLimitAgentMailSend } = opts;
  // SECURITY (audit F): Outbound email sending requires bootstrap owner; inbox GET is read-only.
  const requireBootstrapOwner = opts.requireBootstrapOwner || requireVerifiedOwner;

  app.get('/api/agentmail/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      agentMailConfigured: isAgentMailConfigured(),
      webhookConfigured: isAgentMailWebhookConfigured(),
    });
  });

  app.get('/api/agentmail/inbox', requireVerifiedOwner, async (_req: Request, res: Response) => {
    if (!isAgentMailConfigured()) {
      res.status(503).json({
        ok: false,
        code: 'AGENTMAIL_KEY_MISSING',
        error:
          'مفتاح AGENTMAIL_API_KEY غير مهيأ في متغيرات الخادم (Settings > Secrets). أضفه ثم أعد المحاولة.',
      });
      return;
    }
    try {
      const inbox = await ensureAgentMailInbox();
      res.json({ ok: true, inboxId: inbox.inboxId, email: inbox.email });
    } catch (err) {
      console.error('[Hesba AgentMail] inbox lookup failed:', err);
      res.status(502).json({
        ok: false,
        code: 'AGENTMAIL_INBOX_FAILED',
        error: 'تعذر الوصول إلى صندوق بريد الوكيل. راجع المفتاح ثم أعد المحاولة.',
      });
    }
  });

  app.post('/api/agentmail/send', requireBootstrapOwner, rateLimitAgentMailSend, async (req: Request, res: Response) => {
    if (!isAgentMailConfigured()) {
      res.status(503).json({
        ok: false,
        code: 'AGENTMAIL_KEY_MISSING',
        error:
          'مفتاح AGENTMAIL_API_KEY غير مهيأ في متغيرات الخادم (Settings > Secrets). أضفه ثم أعد المحاولة.',
      });
      return;
    }
    const to = String(req.body?.to || '').trim();
    const subject = String(req.body?.subject || '').trim();
    const text = String(req.body?.text || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      res.status(400).json({ ok: false, code: 'INVALID_RECIPIENT', error: 'بريد المستلم غير صالح.' });
      return;
    }
    if (!subject || !text) {
      res.status(400).json({
        ok: false,
        code: 'EMPTY_MESSAGE',
        error: 'يجب إدخال موضوع الرسالة ونصها.',
      });
      return;
    }
    try {
      const sent = await sendAgentMail({ to, subject, text });
      res.json({ ok: true, ...sent });
    } catch (err) {
      console.error('[Hesba AgentMail] send failed:', err);
      res.status(502).json({
        ok: false,
        code: 'AGENTMAIL_SEND_FAILED',
        error: 'تعذر إرسال الرسالة من صندوق بريد الوكيل. راجع إعدادات AgentMail ثم أعد المحاولة.',
      });
    }
  });
}
