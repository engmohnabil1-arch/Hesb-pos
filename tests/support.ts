import { strict as assert } from 'node:assert';

type Case = { name: string; fn: () => void };

export interface Suite {
  test: (name: string, fn: () => void) => void;
  assertMoney: (actual: number, expected: number, label: string) => void;
  assertEqual: <T>(actual: T, expected: T, label: string) => void;
  run: () => void;
}

/**
 * Tiny dependency-free test harness so the project can start testing financial
 * logic without adding a test framework. Run with `bun run test`.
 */
export function createSuite(title: string): Suite {
  const cases: Case[] = [];

  return {
    test(name, fn) {
      cases.push({ name, fn });
    },
    assertMoney(actual, expected, label) {
      assert.ok(Number.isFinite(actual), `${label}: expected a finite number, got ${actual}`);
      assert.ok(
        Math.abs(actual - expected) < 1e-9,
        `${label}: expected ${expected}, got ${actual}`
      );
    },
    assertEqual(actual, expected, label) {
      assert.deepEqual(actual, expected, `${label}: expected ${String(expected)}, got ${String(actual)}`);
    },
    run() {
      let passed = 0;
      const failures: string[] = [];
      for (const item of cases) {
        try {
          item.fn();
          passed++;
          console.log(`  ok   ${item.name}`);
        } catch (err) {
          failures.push(`${item.name}\n       ${err instanceof Error ? err.message : String(err)}`);
          console.log(`  FAIL ${item.name}`);
        }
      }
      console.log(`\n${title}: ${passed}/${cases.length} passed`);
      if (failures.length > 0) {
        console.error(`\n${failures.length} failing:\n${failures.map((f) => `  - ${f}`).join('\n\n')}`);
        throw new Error(`${failures.length} test(s) failed in ${title}`);
      }
    },
  };
}
