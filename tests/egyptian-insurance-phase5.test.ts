// Phase 5 guard: Egyptian social insurance (Law 148/2019).
// Employee 11%, employer 18.75% of the insurable wage; caps clamp the wage.
// 2025 caps 2,300/14,500 (Deloitte 12 Dec 2024); 2026 caps 2,700/16,700
// (NOSI announcement 2025-11-30). The old flat 5% must never come back.
import { readFileSync } from 'node:fs';
import {
  computeEgyptianInsurance,
  EG_INSURABLE_CAPS_2025,
  EG_INSURABLE_CAPS_2026,
  egInsurableCapsForYear,
} from '../src/utils/egyptianInsurance.ts';

const failures: string[] = [];
function check(name: string, cond: boolean, detail = '') {
  if (!cond) failures.push(detail ? `${name} — ${detail}` : name);
}
function eq(name: string, got: number, want: number) {
  check(name, got === want, `got ${got}, want ${want}`);
}

// mid-range salary: no clamping (2026 caps)
const mid = computeEgyptianInsurance(6000);
eq('insurable wage passthrough', mid.insurableWage, 6000);
eq('employee share 11% of 6000', mid.employeeShare, 660);
eq('employer share 18.75% of 6000', mid.employerShare, 1125);
eq('total', mid.total, 1785);

// above max cap (2026): clamped to 16700
const high = computeEgyptianInsurance(50000);
eq('clamped at max 16700', high.insurableWage, 16700);
eq('employee share at cap', high.employeeShare, 1837); // 16700*0.11=1837
eq('employer share at cap', high.employerShare, 3131); // round(16700*0.1875)=3131.25→3131

// below min cap (2026): clamped up to 2700
const low = computeEgyptianInsurance(1000);
eq('clamped up at min 2700', low.insurableWage, 2700);
eq('employee share at min', low.employeeShare, 297);
eq('employer share at min', low.employerShare, 506); // 2700*0.1875=506.25→506

// zero / negative / NaN → no contributions
for (const w of [0, -500, Number.NaN]) {
  const z = computeEgyptianInsurance(w);
  check(`zero-wage ${w}`, z.insurableWage === 0 && z.employeeShare === 0 && z.employerShare === 0);
}

// 2025 caps
const mid25 = computeEgyptianInsurance(20000, EG_INSURABLE_CAPS_2025);
eq('2025 max clamp 14500', mid25.insurableWage, 14500);
eq('2025 employee at cap', mid25.employeeShare, 1595);
eq('2025 employer at cap', mid25.employerShare, 2719); // 14500*0.1875=2718.75→2719

// year selector
eq('year 2025 min', egInsurableCapsForYear(2025).minWage, EG_INSURABLE_CAPS_2025.minWage);
eq('year 2026 max', egInsurableCapsForYear(2026).maxWage, EG_INSURABLE_CAPS_2026.maxWage);
eq('year 2030 uses 2026 caps', egInsurableCapsForYear(2030).minWage, 2700);

// StaffView must use the helper, not the old flat 5%
const staff = readFileSync(new URL('../src/components/StaffView.tsx', import.meta.url), 'utf8');
check('StaffView uses computeEgyptianInsurance', staff.includes('computeEgyptianInsurance'));
check('no flat 5% remains', !staff.includes('* 0.05'));
check('no "(5%)" label remains', !staff.includes('التأمينات (5%)'));

if (failures.length) {
  console.error('egyptian insurance phase5: FAIL\n' + failures.join('\n'));
  process.exit(1);
}
console.log('egyptian insurance phase5: 22/22 passed');
