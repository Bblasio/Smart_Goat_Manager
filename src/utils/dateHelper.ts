/**
 * Date and duration formatting utilities for Smart Goat Farm
 */

/**
 * Format days active into a realistic human-friendly string in years, months, and days.
 * E.g., 500 days -> "1 yr, 4 mos, 15 days"
 * E.g., 75 days -> "2 mos, 15 days"
 * E.g., 18 days -> "18 days"
 * E.g., 1 day -> "1 day"
 */
export function formatActiveDuration(days: number): string {
  if (!days || days <= 0) return '0days';
  if (days === 1) return '1day';

  const years = Math.floor(days / 365);
  const remDaysAfterYears = days % 365;
  const months = Math.floor(remDaysAfterYears / 30);
  const remDays = remDaysAfterYears % 30;

  const parts: string[] = [];

  if (years > 0) {
    parts.push(`${years}${years === 1 ? 'yr' : 'yrs'}`);
  }
  if (months > 0) {
    parts.push(`${months}${months === 1 ? 'month' : 'months'}`);
  }
  if (parts.length === 0) {
    parts.push(`${remDays}${remDays === 1 ? 'day' : 'days'}`);
  }

  return parts.join(', ');
}

/**
 * Format days active into a compact badge string in years, months, and days.
 * E.g., 500 days -> "1y 4m 15d"
 * E.g., 75 days -> "2m 15d"
 * E.g., 18 days -> "18d"
 */
export function formatActiveDurationCompact(days: number): string {
  if (!days || days <= 0) return '0d';
  if (days === 1) return '1d';

  const years = Math.floor(days / 365);
  const remDaysAfterYears = days % 365;
  const months = Math.floor(remDaysAfterYears / 30);
  const remDays = remDaysAfterYears % 30;

  const parts: string[] = [];

  if (years > 0) {
    parts.push(`${years}y`);
  }
  if (months > 0) {
    parts.push(`${months}m`);
  }
  if (remDays > 0 || parts.length === 0) {
    parts.push(`${remDays}d`);
  }

  return parts.join(' ');
}

/**
 * Calculates goat age in full months from a DOB string.
 * Returns null if dob is missing or invalid.
 */
export function getGoatAgeInMonths(dobString?: string): number | null {
  if (!dobString) return null;
  const birth = new Date(dobString);
  if (isNaN(birth.getTime())) return null;
  const now = new Date();
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) months--;
  return Math.max(0, months);
}

/**
 * Formats a goat's age into human-readable label: e.g. "45 days (Kid)", "7 mos", "1.5 yrs"
 */
export function formatGoatAge(dobString?: string): string {
  if (!dobString) return 'Age unknown';
  const birth = new Date(dobString);
  if (isNaN(birth.getTime())) return 'Age unknown';
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - birth.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'Newborn';
  if (diffDays < 60) return `${Math.max(1, diffDays)}d (Kid)`;
  const months = getGoatAgeInMonths(dobString) ?? 0;
  if (months < 12) return `${months} mos`;
  const yrs = (months / 12).toFixed(1);
  return `${yrs.endsWith('.0') ? yrs.slice(0, -2) : yrs} yrs`;
}

/**
 * Minimum recommended breeding ages for caprine welfare:
 * - Does: >= 8 months (to prevent stunted maternal growth, dystocia, and fetal death)
 * - Bucks: >= 7-8 months (for mature sperm morphology and adequate mounting vigor)
 */
export const MIN_DOE_BREEDING_AGE_MONTHS = 8;
export const MIN_BUCK_BREEDING_AGE_MONTHS = 8;

/**
 * Checks whether a goat is classified as an underage kid (under 8 months).
 */
export function isGoatKid(dobString?: string, thresholdMonths = 8): boolean {
  if (!dobString) return false;
  const months = getGoatAgeInMonths(dobString);
  if (months === null) return false;
  return months < thresholdMonths;
}

export interface BreedingAgeEligibility {
  eligible: boolean;
  isKid: boolean;
  ageMonths: number | null;
  ageLabel: string;
  minAgeRequired: number;
  warningMessage?: string;
}

/**
 * Evaluates whether an animal has reached the minimum safe breeding age.
 */
export function checkBreedingAgeEligibility(
  dobString?: string,
  gender: 'Male' | 'Female' = 'Female'
): BreedingAgeEligibility {
  const ageMonths = getGoatAgeInMonths(dobString);
  const ageLabel = formatGoatAge(dobString);
  const minAgeRequired = gender === 'Female' ? MIN_DOE_BREEDING_AGE_MONTHS : MIN_BUCK_BREEDING_AGE_MONTHS;

  if (ageMonths === null) {
    return {
      eligible: true,
      isKid: false,
      ageMonths: null,
      ageLabel: 'Age unknown',
      minAgeRequired,
    };
  }

  const isKid = ageMonths < minAgeRequired;
  const eligible = !isKid;

  let warningMessage: string | undefined;
  if (isKid) {
    warningMessage = `Underage Kid: This ${gender === 'Female' ? 'doe (doeling)' : 'buck (buck kid)'} is only ${ageLabel} (< ${minAgeRequired} months minimum). Subjecting young kids to breeding or flushing can cause stunted growth, reproductive trauma, and dystocia.`;
  }

  return {
    eligible,
    isKid,
    ageMonths,
    ageLabel,
    minAgeRequired,
    warningMessage,
  };
}
