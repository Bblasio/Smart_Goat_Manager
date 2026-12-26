/**
 * Date and duration formatting utilities for Smart Goat Farm
 */

/**
 * Resolves a local-midnight Date from a YYYY-MM-DD string or legacy 4-digit year string.
 * Returns null if missing, invalid, or in the future.
 */
export function parseLocalDateString(value?: string): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const fullMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (fullMatch) {
    const year = parseInt(fullMatch[1], 10);
    const month = parseInt(fullMatch[2], 10);
    const day = parseInt(fullMatch[3], 10);
    const parsed = new Date(year, month - 1, day);
    if (
      parsed.getFullYear() === year &&
      parsed.getMonth() === month - 1 &&
      parsed.getDate() === day
    ) {
      return parsed;
    }
    return null;
  }

  if (/^\d{4}$/.test(trimmed)) {
    const year = parseInt(trimmed, 10);
    if (year > 1900 && year <= new Date().getFullYear()) {
      return new Date(year, 0, 1);
    }
    return null;
  }

  const fallback = new Date(trimmed);
  if (isNaN(fallback.getTime())) return null;
  return new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate());
}

/**
 * Resolves the farm's best available establishment date string (YYYY-MM-DD or legacy YYYY).
 */
export function resolveEstablishmentDateString(source?: {
  established_date?: string;
  established_year?: string;
  founded_year?: string;
} | null): string {
  if (!source) return '';
  if (source.established_date?.trim()) return source.established_date.trim();
  const legacy = source.established_year?.trim() || source.founded_year?.trim() || '';
  if (/^\d{4}-\d{2}-\d{2}/.test(legacy)) return legacy.slice(0, 10);
  if (/^\d{4}$/.test(legacy)) return `${legacy}-01-01`;
  return '';
}

/**
 * Computes exact calendar years, months, and days between two local dates.
 */
export function getCalendarElapsed(
  start: Date,
  end: Date = new Date()
): { years: number; months: number; days: number } {
  const s = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const e = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  if (e < s) return { years: 0, months: 0, days: 0 };

  let years = e.getFullYear() - s.getFullYear();
  let months = e.getMonth() - s.getMonth();
  let days = e.getDate() - s.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonthEnd = new Date(e.getFullYear(), e.getMonth(), 0);
    days += prevMonthEnd.getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
  };
}

/**
 * Formats a farm's establishment date for display (e.g., "Mar 15, 2021" or "Year 2021").
 */
export function formatEstablishmentDate(source?: {
  established_date?: string;
  established_year?: string;
  founded_year?: string;
} | null): string {
  if (!source) return '';
  const full = source.established_date?.trim();
  if (full) {
    const parsed = parseLocalDateString(full);
    if (parsed) {
      return parsed.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }
  const legacy = source.established_year?.trim() || source.founded_year?.trim() || '';
  if (/^\d{4}-\d{2}-\d{2}/.test(legacy)) {
    const parsed = parseLocalDateString(legacy);
    if (parsed) {
      return parsed.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }
  if (/^\d{4}$/.test(legacy)) {
    return `Year ${legacy}`;
  }
  return '';
}

/**
 * Format active duration into a human-friendly string in years, months, and days.
 * When startDate is provided, uses exact calendar math (accounting for real month lengths & leap years).
 */
export function formatActiveDuration(days: number, startDate?: string): string {
  const parsedStart = parseLocalDateString(startDate);
  let years = 0;
  let months = 0;
  let remDays = 0;

  if (parsedStart) {
    const elapsed = getCalendarElapsed(parsedStart, new Date());
    years = elapsed.years;
    months = elapsed.months;
    remDays = elapsed.days;
  } else {
    if (!days || days <= 0) return '0days';
    if (days === 1) return '1day';
    years = Math.floor(days / 365);
    const remDaysAfterYears = days % 365;
    months = Math.floor(remDaysAfterYears / 30);
    remDays = remDaysAfterYears % 30;
  }

  const parts: string[] = [];

  if (years > 0) {
    parts.push(`${years}${years === 1 ? 'yr' : 'yrs'}`);
  }
  if (months > 0) {
    parts.push(`${months}${months === 1 ? 'month' : 'months'}`);
  }
  if (parts.length === 0) {
    const safeDays = Math.max(0, remDays);
    parts.push(`${safeDays}${safeDays === 1 ? 'day' : 'days'}`);
  }

  return parts.join(', ');
}

/**
 * Format active duration into a compact badge string in years, months, and days.
 * When startDate is provided, uses exact calendar math.
 */
export function formatActiveDurationCompact(days: number, startDate?: string): string {
  const parsedStart = parseLocalDateString(startDate);
  let years = 0;
  let months = 0;
  let remDays = 0;

  if (parsedStart) {
    const elapsed = getCalendarElapsed(parsedStart, new Date());
    years = elapsed.years;
    months = elapsed.months;
    remDays = elapsed.days;
  } else {
    if (!days || days <= 0) return '0d';
    if (days === 1) return '1d';
    years = Math.floor(days / 365);
    const remDaysAfterYears = days % 365;
    months = Math.floor(remDaysAfterYears / 30);
    remDays = remDaysAfterYears % 30;
  }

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
  if (diffDays < 60) return `${Math.max(1, diffDays)}d`;
  const months = getGoatAgeInMonths(dobString) ?? 0;
  if (months < 12) return `${months} mos`;
  const yrs = (months / 12).toFixed(1);
  return `${yrs.endsWith('.0') ? yrs.slice(0, -2) : yrs} yrs`;
}

export const MIN_DOE_BREEDING_AGE_MONTHS = 12;
export const MIN_BUCK_BREEDING_AGE_MONTHS = 12;
export const MIN_DOE_BREEDING_WEIGHT_KG = 25;
export const MIN_BUCK_BREEDING_WEIGHT_KG = 35;

/**
 * Checks whether a goat is classified as an underage kid (under 12 months / 1 year).
 */
export function isGoatKid(dobString?: string, thresholdMonths = 12): boolean {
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
