// Bounded per-IP bucket limiter for the public QR order endpoint.
// Extracted from server.ts (Phase 7, step 17) — same window (60s), cap (25), eviction and prune triggers.

export const QR_ORDER_WINDOW_MS = 60_000;
export const QR_ORDER_MAX_PER_WINDOW = 25;
export const QR_RATE_LIMITER_MAX_ENTRIES = 10_000;

export interface QrOrderBucket {
  count: number;
  resetAt: number;
}

export class QrOrderRateLimiter {
  private buckets = new Map<string, QrOrderBucket>();

  get size(): number {
    return this.buckets.size;
  }

  prune(nowMs: number): void {
    for (const [ip, bucket] of this.buckets) {
      if (nowMs >= bucket.resetAt) this.buckets.delete(ip);
    }
    while (this.buckets.size > QR_RATE_LIMITER_MAX_ENTRIES) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey === undefined) break;
      this.buckets.delete(oldestKey);
    }
  }

  /**
   * Same opportunistic prune cadence as the inline code: prune when the map is
   * large (>512) or roughly every 97ms tick (nowMs % 97 === 0).
   */
  consume(clientIp: string, nowMs: number): boolean {
    if (this.buckets.size > 0 && (this.buckets.size > 512 || nowMs % 97 === 0)) {
      this.prune(nowMs);
    }
    const bucket = this.buckets.get(clientIp);
    if (bucket && nowMs < bucket.resetAt && bucket.count >= QR_ORDER_MAX_PER_WINDOW) {
      return false;
    }
    if (!bucket || nowMs >= bucket.resetAt) {
      this.buckets.set(clientIp, { count: 1, resetAt: nowMs + QR_ORDER_WINDOW_MS });
    } else {
      bucket.count += 1;
    }
    return true;
  }
}
