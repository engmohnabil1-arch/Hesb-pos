/**
 * ERROR REPORTING — the observability layer.
 *
 * Before this file existed, a crash in the POS was invisible. The owner
 * only learned about it when a customer called to say the screen went
 * blank, and by then the data of that moment was gone.
 *
 * What this does:
 *
 *   1. collects every unhandled error and every rejected promise;
 *   2. FINGERPRINTS it, so the same crash is one entry and not two hundred;
 *   3. keeps the last reports on the machine, so the error survives a
 *      reload and the owner can read it;
 *   4. ships it to an endpoint when one is configured, and stays silent
 *      when it is not — the app never fails because monitoring failed.
 *
 * Everything is best effort. Reporting must never break the product.
 */

// ===========================================================================
// The shape
// ===========================================================================

export interface ErrorReport {
  id: string;
  /** Stable identity of the error, so the same crash counts once. */
  fingerprint: string;
  message: string;
  stack: string;
  /** Where it happened, when we can tell. */
  component?: string;
  /** The route or screen. */
  screen?: string;
  /** The browser and the device. */
  userAgent: string;
  /** ISO timestamp. */
  at: string;
  /** Extra context the caller added. */
  context?: Record<string, unknown>;
  /** How many times this fingerprint was seen. */
  count: number;
}

export interface ErrorReporterOptions {
  /** Where the reports are posted. Nothing is sent when it is empty. */
  endpoint?: string;
  /** How many reports are kept on the machine. */
  maxStored?: number;
  /** Extra headers for the endpoint. */
  headers?: Record<string, string>;
  /** Called for every report, whatever happens to the network. */
  onReport?: (report: ErrorReport) => void;
  /** Disable everything. */
  disabled?: boolean;
}

const STORAGE_KEY = 'hesba_error_reports_v1';
const DEFAULT_MAX_STORED = 100;

// ===========================================================================
// The fingerprint
// ===========================================================================

/**
 * A stable identity for an error.
 *
 * The message alone is not enough: the same message happens in two places.
 * The top frames of the stack are what make it unique, so the fingerprint is
 * the message plus the first few frames, with the line numbers stripped.
 * Stripping the numbers matters because a one-line edit should not create a
 * brand new error in the dashboard.
 */
export function fingerprintError(message: string, stack: string): string {
  const frames = (stack || '')
    .split('\n')
    .slice(1, 4)
    .map((line) => line.replace(/:\d+:\d+/g, ':?:?').trim())
    .join('|');
  const raw = `${message}::${frames}`;
  // FNV-1a: short, fast, and good enough for a de-duplication key.
  let hash = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

// ===========================================================================
// The reporter
// ===========================================================================

export class ErrorReporter {
  private options: ErrorReporterOptions;
  private installed = false;
  private seen = new Map<string, number>();

  constructor(options: ErrorReporterOptions = {}) {
    this.options = {
      maxStored: DEFAULT_MAX_STORED,
      ...options,
    };
  }

  configure(options: ErrorReporterOptions): void {
    this.options = { ...this.options, ...options };
  }

  /** Attach the global handlers. Safe to call more than once. */
  install(): void {
    if (this.installed || this.options.disabled) return;
    if (typeof window === 'undefined') return;
    this.installed = true;

    window.addEventListener('error', (event) => {
      const error = event.error as Error | undefined;
      this.capture(
        String(error?.message ?? event.message ?? 'unknown error'),
        error?.stack ?? '',
        { source: event.filename, line: event.lineno, column: event.colno }
      );
    });

    window.addEventListener('unhandledrejection', (event) => {
      const reason = event.reason as unknown;
      const message =
        reason instanceof Error ? reason.message : `unhandled rejection: ${String(reason)}`;
      const stack = reason instanceof Error ? (reason.stack ?? '') : '';
      this.capture(message, stack, { source: 'unhandledrejection' });
    });
  }

  /** Record an error. Returns the report that was stored. */
  capture(
    message: string,
    stack: string,
    context?: Record<string, unknown>
  ): ErrorReport | null {
    if (this.options.disabled) return null;

    const fingerprint = fingerprintError(message, stack);
    const count = (this.seen.get(fingerprint) || 0) + 1;
    this.seen.set(fingerprint, count);

    const report: ErrorReport = {
      id: `${Date.now().toString(36)}-${fingerprint}`,
      fingerprint,
      message: String(message || 'unknown error'),
      stack: String(stack || ''),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
      at: new Date().toISOString(),
      count,
      ...(context ? { context } : {}),
    };

    this.store(report);
    this.options.onReport?.(report);
    this.send(report);
    return report;
  }

  /** Record an Error object. */
  captureError(error: Error, context?: Record<string, unknown>): ErrorReport | null {
    return this.capture(error.message, error.stack || '', context);
  }

  // --- the local store -----------------------------------------------------

  private store(report: ErrorReport): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const list = this.readStore();
      const existing = list.findIndex((r) => r.fingerprint === report.fingerprint);
      if (existing >= 0) {
        list[existing] = { ...list[existing], count: report.count, at: report.at };
      } else {
        list.unshift(report);
      }
      const max = this.options.maxStored ?? DEFAULT_MAX_STORED;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, max)));
    } catch {
      // storage may be full or disabled; monitoring must never break the app
    }
  }

  private readStore(): ErrorReport[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /** The reports kept on the machine, newest first. */
  storedReports(): ErrorReport[] {
    return this.readStore();
  }

  /** Remove the stored reports. */
  clear(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  // --- the network ---------------------------------------------------------

  private send(report: ErrorReport): void {
    const endpoint = this.options.endpoint;
    if (!endpoint) return;
    try {
      const body = JSON.stringify(report);
      if (typeof navigator !== 'undefined' && 'sendBeacon' in navigator) {
        const blob = new Blob([body], { type: 'application/json' });
        (navigator as Navigator & { sendBeacon(url: string, data: Blob): boolean }).sendBeacon(
          endpoint,
          blob
        );
        return;
      }
      void fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(this.options.headers || {}) },
        body,
        keepalive: true,
      }).catch(() => {
        // the report stays on the machine; the next crash will try again
      });
    } catch {
      // never throw from the reporter
    }
  }
}

// ===========================================================================
// The instance the app uses
// ===========================================================================

export const errorReporter = new ErrorReporter({
  endpoint:
    typeof window !== 'undefined' && window.location
      ? (window as unknown as { __HESBA_ERROR_ENDPOINT__?: string }).__HESBA_ERROR_ENDPOINT__
      : undefined,
});

/** Point the reporter at a collector. */
export function configureErrorReporting(options: ErrorReporterOptions): void {
  errorReporter.configure(options);
  errorReporter.install();
}

/** A short Arabic summary of a report, for the screen and for the clipboard. */
export function describeReport(report: ErrorReport): string {
  const lines = [
    `خطأ: ${report.message}`,
    `التاريخ: ${new Date(report.at).toLocaleString('ar-EG')}`,
    `التكرار: ${report.count} مرة`,
  ];
  if (report.screen) lines.push(`الشاشة: ${report.screen}`);
  if (report.component) lines.push(`المكوّن: ${report.component}`);
  lines.push(`البصمة: ${report.fingerprint}`);
  return lines.join('\n');
}
