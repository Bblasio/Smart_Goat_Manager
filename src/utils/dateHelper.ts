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
  if (!days || days <= 0) return '0 days';
  if (days === 1) return '1 day';

  const years = Math.floor(days / 365);
  const remDaysAfterYears = days % 365;
  const months = Math.floor(remDaysAfterYears / 30);
  const remDays = remDaysAfterYears % 30;

  const parts: string[] = [];

  if (years > 0) {
    parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
  }
  if (months > 0) {
    parts.push(`${months} ${months === 1 ? 'month' : 'months'}`);
  }
  if (remDays > 0 || parts.length === 0) {
    parts.push(`${remDays} ${remDays === 1 ? 'day' : 'days'}`);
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
