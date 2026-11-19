import { describe, it, expect, beforeEach, vi, afterAll } from 'vitest';
import { ErrorReporter, fingerprintError } from '../errorReporter';

// The suite runs in node, where there is no localStorage. A minimal
// implementation is enough to exercise the store.
class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() { return this.map.size; }
  clear() { this.map.clear(); }
  getItem(k: string) { return this.map.has(k) ? this.map.get(k)! : null; }
  key(i: number) { return [...this.map.keys()][i] ?? null; }
  removeItem(k: string) { this.map.delete(k); }
  setItem(k: string, v: string) { this.map.set(k, String(v)); }
}

vi.stubGlobal('localStorage', new MemoryStorage());
afterAll(() => vi.unstubAllGlobals());

describe('the fingerprint', () => {
  it('is stable for the same error', () => {
    const a = fingerprintError('boom', 'Error: boom\n  at a.ts:12:3\n  at b.ts:4:5');
    const b = fingerprintError('boom', 'Error: boom\n  at a.ts:12:3\n  at b.ts:4:5');
    expect(a).toBe(b);
  });

  it('is different for a different message', () => {
    const a = fingerprintError('boom', 'at a.ts:1:1');
    const b = fingerprintError('other', 'at a.ts:1:1');
    expect(a).not.toBe(b);
  });

  it('survives a line number change', () => {
    // a one line edit must not create a brand new error in the dashboard
    const a = fingerprintError('boom', 'Error: boom\n  at a.ts:12:3');
    const b = fingerprintError('boom', 'Error: boom\n  at a.ts:99:3');
    expect(a).toBe(b);
  });

  it('is different for the same message in two places', () => {
    const a = fingerprintError('boom', 'at a.ts:1:1\nat x.ts:2:2');
    const b = fingerprintError('boom', 'at b.ts:1:1\nat y.ts:2:2');
    expect(a).not.toBe(b);
  });
});

describe('the reporter', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('stores a report on the machine', () => {
    const reporter = new ErrorReporter();
    const report = reporter.capture('boom', 'Error: boom\n  at a.ts:1:1');
    expect(report).not.toBeNull();
    expect(report!.message).toBe('boom');
    expect(reporter.storedReports().length).toBe(1);
  });

  it('counts the repeats of the same error instead of piling them up', () => {
    const reporter = new ErrorReporter();
    reporter.capture('boom', 'Error: boom\n  at a.ts:1:1');
    reporter.capture('boom', 'Error: boom\n  at a.ts:1:1');
    reporter.capture('boom', 'Error: boom\n  at a.ts:1:1');
    const stored = reporter.storedReports();
    expect(stored.length).toBe(1);
    expect(stored[0].count).toBe(3);
  });

  it('keeps different errors apart', () => {
    const reporter = new ErrorReporter();
    reporter.capture('boom', 'at a.ts:1:1');
    reporter.capture('other', 'at b.ts:1:1');
    expect(reporter.storedReports().length).toBe(2);
  });

  it('never throws when the storage is unavailable', () => {
    const reporter = new ErrorReporter();
    const storage = (globalThis as { localStorage: Storage }).localStorage;
    const original = storage.setItem.bind(storage);
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    try {
      expect(() => reporter.capture('boom', 'at a.ts:1:1')).not.toThrow();
    } finally {
      storage.setItem = original;
    }
  });

  it('does nothing when it is disabled', () => {
    const reporter = new ErrorReporter({ disabled: true });
    expect(reporter.capture('boom', 'at a.ts:1:1')).toBeNull();
    expect(reporter.storedReports().length).toBe(0);
  });

  it('calls the hook for every report', () => {
    const seen: string[] = [];
    const reporter = new ErrorReporter({ onReport: (r) => seen.push(r.message) });
    reporter.capture('one', 'at a.ts:1:1');
    reporter.capture('two', 'at b.ts:1:1');
    expect(seen).toEqual(['one', 'two']);
  });

  it('clears the store', () => {
    const reporter = new ErrorReporter();
    reporter.capture('boom', 'at a.ts:1:1');
    reporter.clear();
    expect(reporter.storedReports().length).toBe(0);
  });
});
