// Hardware proxy routes (LAN printer, biometric device, access gate) + token guard middleware.
// Extracted verbatim from server.ts (Phase 7, step 24) — socket behaviour unchanged.
// Deps are injected: the per-boot hardware token and the CORS origin checker.
import type { Express, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import net from 'net';
import { validateHardwareLanTarget } from './hardwareLanTarget.ts';

// SECURITY (audit H-02): the per-boot hardware token is readable by anyone who loads the app,
// so the token alone is not an access control. Hardware proxying is a LAN-only capability:
// requests that arrive from a public address are rejected before the token is even compared.
// Set HESBA_ALLOW_REMOTE_HARDWARE=1 only for a deployment that is intentionally internet-facing
// (e.g. a reverse tunnel for a single shop) and understands that the token is public.
export function isPrivateOrLoopbackAddress(raw: string | undefined | null): boolean {
  let addr = String(raw || '').trim().toLowerCase();
  if (!addr) return false;
  if (addr.startsWith('::ffff:')) addr = addr.slice('::ffff:'.length);
  if (addr === '::1' || addr.startsWith('127.')) return true;
  if (addr.startsWith('10.') || addr.startsWith('192.168.')) return true;
  if (addr.startsWith('169.254.')) return true;
  const m = /^172\.(\d{1,3})\./.exec(addr);
  if (m) {
    const second = Number(m[1]);
    if (second >= 16 && second <= 31) return true;
  }
  if (addr.startsWith('fe80:') || addr.startsWith('fc') || addr.startsWith('fd')) return true;
  return false;
}

export function registerHardwareRoutes(
  app: Express,
  deps: {
    hardwareToken: string;
    isAllowedAppCorsOrigin: (origin: string, req: Request) => boolean;
  },
) {
  const LOCAL_HARDWARE_TOKEN = deps.hardwareToken;
  const isAllowedAppCorsOrigin = deps.isAllowedAppCorsOrigin;

  app.use('/api/hardware', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.get('origin');
    const secFetchSite = String(req.get('sec-fetch-site') || '').toLowerCase();
    if (origin && !isAllowedAppCorsOrigin(origin, req)) {
      res.status(403).json({ ok: false, error: 'Cross-origin hardware access denied' });
      return;
    }
    if (secFetchSite === 'cross-site' && !origin) {
      res.status(403).json({ ok: false, error: 'Cross-site hardware request denied' });
      return;
    }
    if (req.method === 'OPTIONS') {
      next();
      return;
    }
    if (
      process.env.HESBA_ALLOW_REMOTE_HARDWARE !== '1' &&
      !isPrivateOrLoopbackAddress(req.socket?.remoteAddress)
    ) {
      res.status(403).json({ ok: false, error: 'Hardware access is restricted to the local network' });
      return;
    }
    const hwToken = String(req.get('x-hesba-hw-token') || '').trim();
    const expectedBuf = Buffer.from(LOCAL_HARDWARE_TOKEN, 'utf8');
    const receivedBuf = Buffer.from(hwToken, 'utf8');
    if (
      !hwToken ||
      receivedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(receivedBuf, expectedBuf)
    ) {
      res.status(403).json({ ok: false, error: 'Hardware session token missing or invalid' });
      return;
    }
    next();
  });

  // 2. HARDWARE PROXY API ROUTES (LAN Printer, Biometric, Access Gate)
  app.post('/api/hardware/print-network', (req: Request, res: Response) => {
    try {
      const target = validateHardwareLanTarget(req.body?.ip, req.body?.port, 9100, [
        9100, 9101, 9102, 515, 631,
      ]);
      const rawData = typeof req.body?.data === 'string' ? req.body.data.trim() : '';

      if (!target.ok || !rawData || rawData.length > 750_000) {
        res.status(400).json({
          ok: false,
          error: !target.ok ? target.error : 'Invalid IPv4 address or payload',
        });
        return;
      }
      const { ip, port } = target;

      const buffer = Buffer.from(rawData, 'base64');
      if (!buffer.length || buffer.length > 524_288) {
        res.status(400).json({ ok: false, error: 'Invalid or oversized print buffer' });
        return;
      }

      const socket = new net.Socket();
      let settled = false;
      const finish = (status: number, payload: object) => {
        if (settled) return;
        settled = true;
        try {
          socket.destroy();
        } catch {}
        res.status(status).json(payload);
      };
      socket.setTimeout(3200);
      socket.connect(port, ip, () => {
        socket.write(buffer, (err) => {
          if (err) finish(502, { ok: false, error: err.message });
          else setTimeout(() => finish(200, { ok: true, ip, port }), 80);
        });
      });
      socket.on('timeout', () =>
        finish(504, { ok: false, error: `Timeout connecting to ${ip}:${port}` })
      );
      socket.on('error', (err) => finish(502, { ok: false, error: err.message }));
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Error';
      res.status(500).json({ ok: false, error: msg });
    }
  });

  app.post('/api/hardware/biometric-test', (req: Request, res: Response) => {
    try {
      const target = validateHardwareLanTarget(
        req.body?.ip || '192.168.1.201',
        req.body?.port ?? 4370,
        4370,
        [4370, 80, 443]
      );
      if (!target.ok) {
        res.status(400).json({ ok: false, error: target.error, message: target.error });
        return;
      }
      const { ip, port } = target;
      const socket = new net.Socket();
      let settled = false;
      const finish = (ok: boolean, msg: string) => {
        if (settled) return;
        settled = true;
        try {
          socket.destroy();
        } catch {}
        res.status(200).json({ ok, ip, port, message: msg });
      };
      socket.setTimeout(1800);
      socket.connect(port, ip, () => {
        finish(true, `متصل فعلياً بجهاز البصمة ${ip}:${port}`);
      });
      socket.on('timeout', () => finish(false, 'timeout'));
      socket.on('error', () => finish(false, 'unreachable'));
    } catch {
      res.status(200).json({ ok: false });
    }
  });

  app.post('/api/hardware/gate-test', (req: Request, res: Response) => {
    try {
      const target = validateHardwareLanTarget(
        req.body?.ip || '192.168.1.205',
        req.body?.port ?? 80,
        80,
        [80, 443, 4370, 8000, 8080]
      );
      if (!target.ok) {
        res.status(400).json({ ok: false, error: target.error, message: target.error });
        return;
      }
      const { ip, port } = target;
      const socket = new net.Socket();
      let settled = false;
      const finish = (ok: boolean, msg: string) => {
        if (settled) return;
        settled = true;
        try {
          socket.destroy();
        } catch {}
        res.status(200).json({ ok, ip, port, message: msg });
      };
      socket.setTimeout(1600);
      socket.connect(port, ip, () => {
        finish(true, `متصل فعلياً بمتحكم بوابة الأكسس كنترول ${ip}:${port}`);
      });
      socket.on('timeout', () => finish(false, 'timeout'));
      socket.on('error', () => finish(false, 'unreachable'));
    } catch {
      res.status(200).json({ ok: false });
    }
  });
}

// PRINTER LAB (packaging phase): a shop owner rarely knows their printer's IP address, and a
// failed print with no explanation is the most common support call. These two helpers let the
// UI discover a printer on the shop's own subnet and explain a failure, without turning the
// endpoint into a general purpose port scanner: only private ranges, only the raw-print ports,
// and a hard cap on how many hosts can be probed.
const PRINTER_LAB_PORTS = [9100, 9101, 9102, 631, 515];
const PRINTER_LAB_MAX_HOSTS = 254;
const PRINTER_LAB_CONCURRENCY = 48;

export function parsePrivateSubnetPrefix(raw: unknown): string | null {
  const text = String(raw ?? '').trim();
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text);
  if (!match) return null;
  const a = Number(match[1]);
  const b = Number(match[2]);
  const c = Number(match[3]);
  if (![a, b, c].every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) return null;
  if (a === 10) return `${a}.${b}.${c}`;
  if (a === 192 && b === 168) return `${a}.${b}.${c}`;
  if (a === 172 && b >= 16 && b <= 31) return `${a}.${b}.${c}`;
  if (a === 169 && b === 254) return `${a}.${b}.${c}`;
  return null;
}

function probeTcpOnce(ip: string, port: number, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (value: boolean) => {
      if (settled) return;
      settled = true;
      try {
        socket.destroy();
      } catch {}
      resolve(value);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    try {
      socket.connect(port, ip);
    } catch {
      finish(false);
    }
  });
}

export function registerPrinterLabRoutes(app: Express) {
  app.post('/api/hardware/probe', async (req: Request, res: Response) => {
    const target = validateHardwareLanTarget(req.body?.ip, req.body?.port ?? 9100, 9100, PRINTER_LAB_PORTS);
    if (!target.ok) {
      res.status(400).json({ ok: false, code: 'INVALID_TARGET', error: target.error });
      return;
    }
    const reachable = await probeTcpOnce(target.ip, target.port, 1200);
    res.status(200).json({
      ok: reachable,
      ip: target.ip,
      port: target.port,
      code: reachable ? 'REACHABLE' : 'UNREACHABLE',
    });
  });

  app.post('/api/hardware/scan', async (req: Request, res: Response) => {
    const prefix = parsePrivateSubnetPrefix(req.body?.subnet);
    const port = Number(req.body?.port ?? 9100);
    if (!prefix || !PRINTER_LAB_PORTS.includes(port)) {
      res.status(400).json({ ok: false, code: 'INVALID_SUBNET', error: 'Private subnet and printer port required' });
      return;
    }
    const hosts = Array.from({ length: PRINTER_LAB_MAX_HOSTS }, (_, index) => `${prefix}.${index + 1}`);
    const found: string[] = [];
    let cursor = 0;
    const worker = async () => {
      while (cursor < hosts.length) {
        const ip = hosts[cursor];
        cursor += 1;
        if (await probeTcpOnce(ip, port, 320)) found.push(ip);
      }
    };
    await Promise.all(Array.from({ length: PRINTER_LAB_CONCURRENCY }, worker));
    found.sort((a, b) => {
      const tail = (ip: string) => Number(ip.split('.').pop());
      return tail(a) - tail(b);
    });
    res.status(200).json({ ok: true, port, subnet: prefix, hosts: found });
  });
}
