// Per-IP sliding-window rate limiters for menu parsing and AgentMail sends.
// Extracted from server.ts (Phase 7, step 16) — same windows, caps and 429 messages.
import type { Request, Response, NextFunction } from 'express';

type IpWindowMiddleware = (req: Request, res: Response, next: NextFunction) => void;

function createIpWindowLimiter(hitsByIp: Map<string, number[]>, windowMs: number, maxRequests: number, errorMessage: string): IpWindowMiddleware {
  return (req: Request, res: Response, next: NextFunction) => {
    const clientIp = String(req.ip || req.socket?.remoteAddress || 'unknown');
    const now = Date.now();
    const recent = (hitsByIp.get(clientIp) || []).filter(
      (ts: number) => now - ts < windowMs
    );
    if (recent.length >= maxRequests) {
      res.status(429).json({ ok: false, code: 'RATE_LIMITED', error: errorMessage });
      return;
    }
    recent.push(now);
    hitsByIp.set(clientIp, recent);
    next();
  };
}

export const MENU_PARSE_WINDOW_MS = 10 * 60 * 1000;
export const MENU_PARSE_MAX_REQUESTS = 10;
export const AGENTMAIL_SEND_WINDOW_MS = 60 * 60 * 1000;
export const AGENTMAIL_MAX_SENDS = 20;

export const rateLimitMenuParse: IpWindowMiddleware = createIpWindowLimiter(
  new Map<string, number[]>(),
  MENU_PARSE_WINDOW_MS,
  MENU_PARSE_MAX_REQUESTS,
  'تم تجاوز الحد الأقصى لطلبات تحليل المنيو مؤقتاً. انتظر بضع دقائق وحاول مجدداً.'
);

export const rateLimitAgentMailSend: IpWindowMiddleware = createIpWindowLimiter(
  new Map<string, number[]>(),
  AGENTMAIL_SEND_WINDOW_MS,
  AGENTMAIL_MAX_SENDS,
  `تم تجاوز الحد الأقصى لإرسال البريد (${AGENTMAIL_MAX_SENDS} رسالة في الساعة). حاول لاحقاً.`
);
