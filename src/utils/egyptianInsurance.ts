// Egyptian social insurance (Law 148/2019) payroll helper — phase 5.
//
// Legal basis (verified 2025-12-09):
// - Employee share 11%, employer share 18.75% of the insurable wage
//   (Deloitte Egypt tax alert, 12 Dec 2024; PwC Tax Summaries Egypt).
// - Insurable-wage caps rise 15%/year 2020→2027 per the 2019 instructions.
//   2025: min EGP 2,300 / max EGP 14,500 (Deloitte).
//   2026: min EGP 2,700 / max EGP 16,700 — National Social Insurance
//   Authority announcement, nosi.gov.eg News 2025-11-30 ("يرتفع الحد الأدنى
//   من 2300 إلى 2700، والحد الأقصى من 14500 إلى 16700" from 1 Jan 2026).
//
// `insurableWage` is the gross wage the employer declares for insurance
// purposes; it is clamped into [minCap, maxCap] when positive. Zero/negative
// wage → zero contributions (no insured wage, no deduction).

export const EG_INSURANCE_RATES = {
  employeeRate: 0.11,
  employerRate: 0.1875,
} as const;

export interface EgInsurableCaps {
  minWage: number;
  maxWage: number;
}

/** Caps effective 1 Jan 2026 (NOSI announcement 2025-11-30). */
export const EG_INSURABLE_CAPS_2026: EgInsurableCaps = {
  minWage: 2700,
  maxWage: 16700,
};

/** Caps effective during 2025 (Deloitte alert 12 Dec 2024). */
export const EG_INSURABLE_CAPS_2025: EgInsurableCaps = {
  minWage: 2300,
  maxWage: 14500,
};

export function egInsurableCapsForYear(year: number): EgInsurableCaps {
  if (year >= 2026) return EG_INSURABLE_CAPS_2026;
  return EG_INSURABLE_CAPS_2025;
}

export interface EgInsuranceBreakdown {
  /** Wage actually used for contributions after clamping into the caps. */
  insurableWage: number;
  /** Deducted from the employee's pay (11%). */
  employeeShare: number;
  /** Employer's own cost (18.75%) — expense to the business, not a deduction. */
  employerShare: number;
  total: number;
}

/**
 * Compute Egyptian social-insurance contributions for one employee/month.
 * - `grossWage` is the declared insurable wage (e.g. base salary).
 * - Caps clamp the wage; shares are rounded to whole EGP.
 * - Non-positive or non-finite wage → all zeros.
 */
export function computeEgyptianInsurance(
  grossWage: number,
  caps: EgInsurableCaps = EG_INSURABLE_CAPS_2026
): EgInsuranceBreakdown {
  const wage = Number.isFinite(grossWage) ? grossWage : 0;
  if (wage <= 0) {
    return { insurableWage: 0, employeeShare: 0, employerShare: 0, total: 0 };
  }
  const insurableWage = Math.min(Math.max(wage, caps.minWage), caps.maxWage);
  const employeeShare = Math.round(insurableWage * EG_INSURANCE_RATES.employeeRate);
  const employerShare = Math.round(insurableWage * EG_INSURANCE_RATES.employerRate);
  return {
    insurableWage,
    employeeShare,
    employerShare,
    total: employeeShare + employerShare,
  };
}
