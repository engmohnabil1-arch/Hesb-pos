// SECURITY (audit ANDROID-PHASE3): Android LAN client mode. The tablet app never runs its own
// server; it points at the shop PC (the Electron/Node POS server) over the shop Wi-Fi/LAN. This
// module owns the saved shop-server origin, its validation (private/LAN hosts only), and
// resolveApiUrl(), the single place that prefixes relative /api paths when (and only when)
// running inside the Android shell with a saved shop-PC origin. Web and Electron shells are
// returned untouched.
import { isAndroidApp } from './platformBridge';

export const LAN_SERVER_ORIGIN_KEY = 'hisba_lan_server_origin_v1';
export const LAN_SERVER_CHANGED_EVENT = 'hisba-lan-origin-changed';

const DEFAULT_LAN_PORT = '3000';

export function isPrivateIpv4(hostname: string): boolean {
  const h = String(hostname || '').trim().toLowerCase();
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (!m) return false;
  const octets = m.slice(1).map((o) => Number(o));
  if (octets.some((o) => !Number.isInteger(o) || o < 0 || o > 255)) return false;
  const [a, b] = octets;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 169 && b === 254) return true;
  return false;
}

export function isPrivateLanHostname(hostname: string): boolean {
  const h = String(hostname || '').trim().toLowerCase();
  if (!h || /\s/.test(h)) return false;
  if (h === 'localhost' || h === '::1') return true;
  if (h.endsWith('.local')) return true;
  if (isPrivateIpv4(h)) return true;
  if (/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(h)) return true;
  return false;
}

export interface LanOriginValidation {
  origin: string | null;
  errorAr?: string;
}

const PUBLIC_HOST_ERROR_AR =
  'العنوان غير مسموح: وضع التابلت يتصل بكمبيوتر المحل على الشبكة الداخلية فقط (مثل 192.168.1.5).';

export function validateLanServerOrigin(rawInput: string): LanOriginValidation {
  const raw = String(rawInput || '').trim();
  if (!raw) return { origin: null, errorAr: 'اكتب عنوان كمبيوتر المحل أولاً (مثل 192.168.1.5).' };
  if (/\s/.test(raw)) return { origin: null, errorAr: 'العنوان يحتوي على مسافات — صحّحه وحاول مجدداً.' };
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `http://${raw}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { origin: null, errorAr: 'العنوان غير مفهوم — جرّب صيغة مثل 192.168.1.5 أو 192.168.1.5:3000.' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { origin: null, errorAr: 'البروتوكول غير مسموح — استخدم http أو https فقط.' };
  }
  if (url.username || url.password) {
    return { origin: null, errorAr: 'لا تضع اسم مستخدم أو كلمة مرور داخل العنوان.' };
  }
  if ((url.pathname || '/') !== '/' || url.search || url.hash) {
    return { origin: null, errorAr: 'اكتب العنوان فقط (IP أو اسم الجهاز والمنفذ) بدون مسار إضافي.' };
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  if (!isPrivateLanHostname(hostname)) {
    return { origin: null, errorAr: PUBLIC_HOST_ERROR_AR };
  }
  if (!url.port && url.protocol === 'http:') url.port = DEFAULT_LAN_PORT;
  const hostForOrigin = hostname.includes(':') ? `[${hostname}]` : hostname;
  return { origin: `${url.protocol}//${hostForOrigin}${url.port ? `:${url.port}` : ''}` };
}

export function getSavedLanServerOrigin(): string | null {
  try {
    const raw = (localStorage.getItem(LAN_SERVER_ORIGIN_KEY) || '').trim();
    if (!raw) return null;
    return validateLanServerOrigin(raw).origin;
  } catch {
    return null;
  }
}

export function saveLanServerOrigin(origin: string): void {
  const v = validateLanServerOrigin(origin);
  if (!v.origin) return;
  try {
    localStorage.setItem(LAN_SERVER_ORIGIN_KEY, v.origin);
    window.dispatchEvent(new CustomEvent(LAN_SERVER_CHANGED_EVENT, { detail: v.origin }));
  } catch {
    // storage unavailable
  }
}

export function clearLanServerOrigin(): void {
  try {
    localStorage.removeItem(LAN_SERVER_ORIGIN_KEY);
    window.dispatchEvent(new CustomEvent(LAN_SERVER_CHANGED_EVENT, { detail: null }));
  } catch {
    // ignore
  }
}

export function resolveApiUrl(path: string, explicitOrigin?: string | null): string {
  const p = String(path || '');
  if (!p.startsWith('/api/') && p !== '/api') return p;
  if (!isAndroidApp()) return p;
  const origin = explicitOrigin ? validateLanServerOrigin(explicitOrigin).origin : getSavedLanServerOrigin();
  if (!origin) return p;
  return `${origin}${p}`;
}

export interface LanConnectionTestResult {
  ok: boolean;
  origin: string | null;
  status?: number;
  serverMode?: string;
  messageAr: string;
}

export async function testLanServerConnection(candidate?: string): Promise<LanConnectionTestResult> {
  const raw = candidate && candidate.trim() ? candidate : getSavedLanServerOrigin() || '';
  const v = validateLanServerOrigin(raw);
  if (!v.origin) {
    return { ok: false, origin: null, messageAr: v.errorAr || 'لا يوجد عنوان خادم محفوظ بعد.' };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch(`${v.origin}/api/health`, { cache: 'no-store', signal: controller.signal });
    if (!resp.ok) {
      return {
        ok: false,
        origin: v.origin,
        status: resp.status,
        messageAr: `الخادم ردّ برقم ${resp.status} — تأكد أن برنامج حِسبة يعمل على كمبيوتر المحل.`,
      };
    }
    const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; mode?: string };
    if (!data?.ok) {
      return { ok: false, origin: v.origin, status: resp.status, messageAr: 'العنوان يردّ لكنه ليس خادم حِسبة POS.' };
    }
    return {
      ok: true,
      origin: v.origin,
      status: resp.status,
      serverMode: typeof data.mode === 'string' ? data.mode : undefined,
      messageAr: `الاتصال بخادم المحل يعمل (${v.origin}) — جاهز للربط.`,
    };
  } catch (err) {
    const aborted = err instanceof DOMException && err.name === 'AbortError';
    return {
      ok: false,
      origin: v.origin,
      messageAr: aborted
        ? 'انتهت مهلة الاتصال — تأكد أن التابلت وكمبيوتر المحل على نفس شبكة الواي فاي وأن البرنامج يعمل على الكمبيوتر.'
        : 'تعذّر الوصول إلى خادم المحل — تأكد من عنوان IP وأن التابلت والكمبيوتر على نفس الشبكة.',
    };
  } finally {
    clearTimeout(timer);
  }
}
