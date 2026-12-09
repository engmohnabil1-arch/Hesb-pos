import type { NextFunction, Request, Response } from 'express';

export const DEFAULT_JSON_BODY_LIMIT = '10mb';
export const MENU_PARSE_JSON_BODY_LIMIT = '25mb';

const MENU_PARSE_PATHS = new Set(['/api/menu/parse-images', '/api/vault/parse-menu']);

const SERVER_ERROR_MESSAGE = 'حدث خطأ غير متوقع في الخادم. راجع سجل الخادم أو أعد المحاولة.';

export function jsonBodyLimitForPath(rawPath: string | undefined): string {
  const path = String(rawPath || '').split('?')[0].toLowerCase();
  const normalized = path.startsWith('/api/v1/') ? path.slice('/api/v1'.length) : path;
  return MENU_PARSE_PATHS.has(normalized) ? MENU_PARSE_JSON_BODY_LIMIT : DEFAULT_JSON_BODY_LIMIT;
}

type HttpErrorShape = {
  status?: unknown;
  statusCode?: unknown;
  type?: unknown;
  code?: unknown;
  message?: unknown;
  expose?: unknown;
};

function firstFiniteStatus(error: HttpErrorShape): number | undefined {
  for (const value of [error.status, error.statusCode]) {
    const status = Number(value);
    if (Number.isInteger(status) && status >= 400 && status <= 599) return status;
  }
  return undefined;
}

export function apiErrorDetails(error: unknown): { status: number; code: string; message: string } {
  const shape = (error && typeof error === 'object' ? error : {}) as HttpErrorShape;
  const message = typeof shape.message === 'string' && shape.message.trim()
    ? shape.message.trim()
    : 'حدث خطأ غير متوقع في الخادم.';

  if (shape.type === 'entity.too.large' || shape.code === 'PAYLOAD_TOO_LARGE') {
    return {
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'حجم البيانات المرسلة أكبر من الحد المسموح لهذا المسار.',
    };
  }

  if (
    shape.type === 'entity.parse.failed' ||
    shape.code === 'INVALID_JSON' ||
    /unexpected token|in json at position|entity parse failed/i.test(message)
  ) {
    return {
      status: 400,
      code: 'INVALID_JSON',
      message: 'صيغة JSON المرسلة غير صحيحة.',
    };
  }

  const status = firstFiniteStatus(shape);
  if (status !== undefined) {
    // SECURITY (audit M-11): 5xx messages used to be forwarded verbatim. A thrown fs/network
    // error carries absolute paths, host names and upstream payloads to the caller. Only a
    // message explicitly marked expose:true is ever shown for a server-side failure; the real
    // error is still logged by apiErrorHandler.
    if (status >= 500 && shape.expose !== true) {
      return { status, code: typeof shape.code === 'string' && shape.code.trim() ? shape.code : 'HTTP_ERROR', message: SERVER_ERROR_MESSAGE };
    }
    return {
      status,
      code: typeof shape.code === 'string' && shape.code.trim() ? shape.code : 'HTTP_ERROR',
      message,
    };
  }

  return { status: 500, code: 'INTERNAL_ERROR', message: SERVER_ERROR_MESSAGE };
}

export function apiErrorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  void next;
  if (res.headersSent) {
    next(error);
    return;
  }

  const details = apiErrorDetails(error);
  const requestPath = String(req.path || req.originalUrl || '').toLowerCase();
  const isApiRequest =
    requestPath === '/api' ||
    requestPath.startsWith('/api/') ||
    String(req.get('accept') || '').toLowerCase().includes('application/json');

  if (!isApiRequest) {
    res.status(details.status).type('text/plain').send(details.message);
    return;
  }

  if (details.status >= 500) {
    console.error('[Hesba API] Unhandled error:', req.method, req.path, error);
  }

  res.status(details.status).json({
    ok: false,
    code: details.code,
    error: details.message,
  });
}

export interface SlidingWindowLimiterOptions {
  windowMs: number;
  maxRequests: number;
  maxTrackedKeys?: number;
  keyForRequest: (req: Request) => string;
  errorMessage: string;
}

const DEFAULT_MAX_TRACKED_KEYS = 10_000;

export function createSlidingWindowRateLimiter(options: SlidingWindowLimiterOptions) {
  const hitsByKey = new Map<string, number[]>();
  const maxTrackedKeys = options.maxTrackedKeys ?? DEFAULT_MAX_TRACKED_KEYS;

  const pruneExpired = (now: number): void => {
    for (const [key, hits] of hitsByKey) {
      const recent = hits.filter((ts) => now - ts < options.windowMs);
      if (recent.length === 0) hitsByKey.delete(key);
      else hitsByKey.set(key, recent);
    }
  };

  const pruneToCapacity = (): void => {
    while (hitsByKey.size > maxTrackedKeys) {
      const oldestKey = hitsByKey.keys().next().value;
      if (oldestKey === undefined) break;
      hitsByKey.delete(oldestKey);
    }
  };

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = options.keyForRequest(req) || req.ip || req.socket?.remoteAddress || 'unknown';
    const recent = (hitsByKey.get(key) || []).filter((ts) => now - ts < options.windowMs);

    if (recent.length >= options.maxRequests) {
      // Re-store the pruned list so stale timestamps do not accumulate.
      if (recent.length > 0) hitsByKey.set(key, recent);
      else hitsByKey.delete(key);
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        error: options.errorMessage,
      });
      return;
    }

    recent.push(now);
    hitsByKey.set(key, recent);
    pruneToCapacity();
    if (hitsByKey.size > maxTrackedKeys || now % 97 === 0) pruneExpired(now);
    next();
  };
}

export function requestIp(req: Request): string {
  return String(req.ip || req.socket?.remoteAddress || 'unknown').trim() || 'unknown';
}
