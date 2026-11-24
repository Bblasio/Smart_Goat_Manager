import { AppView } from '../types';
import { addDaysIso, FarmAdvisorDataset, normalizeTag, toIsoDate } from './farmAdvisorEngine';
import { buildDailyTasksSnapshot, isAutoDailyChoreId } from './taskHelper';

export interface ParsedDateWindow {
  label: string;
  start?: string;
  end?: string;
  isFuture?: boolean;
  hasExplicitRange?: boolean;
}

export interface AmountFilter {
  op: 'gte' | 'lte' | 'between';
  min?: number;
  max?: number;
  label: string;
}

export interface BreedFilterResult {
  /** Normalized search phrases (e.g. ['boer'], ['boer cross'], ['boer', 'galla']) */
  terms: string[];
  /** Human-readable display labels */
  labels: string[];
}

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const MONTH_DISPLAY = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_REGEX_PART =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function makeIsoSafe(year: number, monthIndex: number, day: number): string | null {
  if (year < 2000 || year > 2100 || monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) {
    return null;
  }
  const d = new Date(year, monthIndex, day);
  if (d.getFullYear() !== year || d.getMonth() !== monthIndex || d.getDate() !== day) {
    return null;
  }
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function monthBounds(year: number, monthIndex: number): { start: string; end: string } {
  const first = new Date(year, monthIndex, 1);
  const last = new Date(year, monthIndex + 1, 0);
  return { start: toIsoDate(first), end: toIsoDate(last) };
}

function parseSlashDate(raw: string): string | null {
  const m = raw.trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](20\d{2})$/);
  if (!m) return null;
  const a = parseInt(m[1], 10);
  const b = parseInt(m[2], 10);
  const year = parseInt(m[3], 10);
  // Default DD/MM/YYYY unless second number > 12 (MM/DD/YYYY)
  if (b > 12 && a <= 12) {
    return makeIsoSafe(year, a - 1, b);
  }
  return makeIsoSafe(year, b - 1, a);
}

function resolveImplicitYear(monthIndex: number, todayStr: string, isFutureIntent: boolean): number {
  const todayYear = parseInt(todayStr.slice(0, 4), 10);
  const todayMonth = parseInt(todayStr.slice(5, 7), 10) - 1;
  if (!isFutureIntent && monthIndex > todayMonth) {
    return todayYear - 1;
  }
  return todayYear;
}

function parseSingleNaturalDate(
  phrase: string,
  todayStr: string,
  isFutureIntent: boolean
): string | null {
  const clean = phrase.trim().toLowerCase();
  const iso = clean.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (iso) return iso[1];

  const slash = parseSlashDate(clean);
  if (slash) return slash;

  // "15 Nov 2026" / "15th November"
  const dayFirst = clean.match(new RegExp(`^(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_REGEX_PART})(?:,?\\s*(20\\d{2}))?$`));
  if (dayFirst) {
    const day = parseInt(dayFirst[1], 10);
    const monthIndex = MONTH_NAME_MAP[dayFirst[2]];
    const year = dayFirst[3]
      ? parseInt(dayFirst[3], 10)
      : resolveImplicitYear(monthIndex, todayStr, isFutureIntent);
    return makeIsoSafe(year, monthIndex, day);
  }

  // "Nov 15 2026" / "November 15, 2026" / "Oct 5"
  const monthFirst = clean.match(new RegExp(`^(${MONTH_REGEX_PART})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(20\\d{2}))?$`));
  if (monthFirst) {
    const monthIndex = MONTH_NAME_MAP[monthFirst[1]];
    const day = parseInt(monthFirst[2], 10);
    const year = monthFirst[3]
      ? parseInt(monthFirst[3], 10)
      : resolveImplicitYear(monthIndex, todayStr, isFutureIntent);
    return makeIsoSafe(year, monthIndex, day);
  }

  return null;
}

/**
 * Rich natural-language date & time period parser supporting:
 * - today / todays / today's, yesterday / yesterdays, tomorrow
 * - explicit ISO & DD/MM/YYYY ranges and single dates
 * - natural dates & ranges ("Oct 1 to Oct 15", "1 Nov - 15 Nov 2026", "Nov 15")
 * - named months & month ranges ("in October", "Oct 2026", "Jan to Mar 2026")
 * - relative days / weeks / months / quarters / years ("last 2 weeks", "past 3 months", "Q3 2026", "last year")
 * - open-ended boundaries ("since Oct 1", "after 2026-10-01", "before 2026-11-01")
 */
export function parseDateWindow(qLower: string, todayStr: string): ParsedDateWindow {
  const isFutureIntent = /\b(due|upcoming|next|expected|scheduled|forecast|plan|kidding|tomorrow)\b/.test(qLower);

  // 1. Explicit ISO range: 2026-10-01 to 2026-10-31
  const explicitIsoRange = qLower.match(
    /(\d{4}-\d{2}-\d{2})\s*(?:to|through|-|–|until|and)\s*(\d{4}-\d{2}-\d{2})/
  );
  if (explicitIsoRange) {
    const [a, b] =
      explicitIsoRange[1] <= explicitIsoRange[2]
        ? [explicitIsoRange[1], explicitIsoRange[2]]
        : [explicitIsoRange[2], explicitIsoRange[1]];
    return {
      label: `${a} to ${b}`,
      start: a,
      end: b,
      hasExplicitRange: true,
    };
  }

  // 2. Explicit DD/MM/YYYY range: 01/10/2026 to 15/10/2026
  const slashRange = qLower.match(
    /\b(\d{1,2}[/-]\d{1,2}[/-]20\d{2})\s*(?:to|through|-|–|until|and)\s*(\d{1,2}[/-]\d{1,2}[/-]20\d{2})\b/
  );
  if (slashRange) {
    const d1 = parseSlashDate(slashRange[1]);
    const d2 = parseSlashDate(slashRange[2]);
    if (d1 && d2) {
      const [a, b] = d1 <= d2 ? [d1, d2] : [d2, d1];
      return { label: `${a} to ${b}`, start: a, end: b, hasExplicitRange: true };
    }
  }

  // 3. Natural month+day range: "Oct 1 to Oct 15 2026", "1 Oct to 15 Oct", "Oct 1 - 15"
  const natMonthDayRange = qLower.match(
    new RegExp(
      `\\b(?:(?:from|between)\\s+)?(${MONTH_REGEX_PART}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*20\\d{2})?|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_REGEX_PART}(?:,?\\s*20\\d{2})?)\\s*(?:to|through|-|–|until|and)\\s*(${MONTH_REGEX_PART}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*20\\d{2})?|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_REGEX_PART}(?:,?\\s*20\\d{2})?)\\b`
    )
  );
  if (natMonthDayRange) {
    const d1 = parseSingleNaturalDate(natMonthDayRange[1], todayStr, isFutureIntent);
    const d2 = parseSingleNaturalDate(natMonthDayRange[2], todayStr, isFutureIntent);
    if (d1 && d2) {
      const [a, b] = d1 <= d2 ? [d1, d2] : [d2, d1];
      return { label: `${a} to ${b}`, start: a, end: b, hasExplicitRange: true };
    }
  }

  // Shorthand same-month day range: "Nov 1 to 15", "Nov 1 - 15 2026", "1 to 15 Nov"
  const sameMonthRange1 = qLower.match(
    new RegExp(`\\b(${MONTH_REGEX_PART})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:to|through|-|–|and)\\s*(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(20\\d{2}))?\\b`)
  );
  if (sameMonthRange1) {
    const mIdx = MONTH_NAME_MAP[sameMonthRange1[1]];
    const day1 = parseInt(sameMonthRange1[2], 10);
    const day2 = parseInt(sameMonthRange1[3], 10);
    const yr = sameMonthRange1[4]
      ? parseInt(sameMonthRange1[4], 10)
      : resolveImplicitYear(mIdx, todayStr, isFutureIntent);
    const d1 = makeIsoSafe(yr, mIdx, Math.min(day1, day2));
    const d2 = makeIsoSafe(yr, mIdx, Math.max(day1, day2));
    if (d1 && d2) {
      return { label: `${d1} to ${d2}`, start: d1, end: d2, hasExplicitRange: true };
    }
  }
  const sameMonthRange2 = qLower.match(
    new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:to|through|-|–|and)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_REGEX_PART})(?:,?\\s*(20\\d{2}))?\\b`)
  );
  if (sameMonthRange2) {
    const day1 = parseInt(sameMonthRange2[1], 10);
    const day2 = parseInt(sameMonthRange2[2], 10);
    const mIdx = MONTH_NAME_MAP[sameMonthRange2[3]];
    const yr = sameMonthRange2[4]
      ? parseInt(sameMonthRange2[4], 10)
      : resolveImplicitYear(mIdx, todayStr, isFutureIntent);
    const d1 = makeIsoSafe(yr, mIdx, Math.min(day1, day2));
    const d2 = makeIsoSafe(yr, mIdx, Math.max(day1, day2));
    if (d1 && d2) {
      return { label: `${d1} to ${d2}`, start: d1, end: d2, hasExplicitRange: true };
    }
  }

  // 4. Month-to-month range: "Jan to Mar 2026", "from October to November"
  const monthToMonth = qLower.match(
    new RegExp(`\\b(?:(?:from|between)\\s+)?(${MONTH_REGEX_PART})(?:\\s+(20\\d{2}))?\\s*(?:to|through|-|–|until|and)\\s*(${MONTH_REGEX_PART})(?:\\s+(20\\d{2}))?\\b`)
  );
  if (monthToMonth) {
    const m1 = MONTH_NAME_MAP[monthToMonth[1]];
    const m2 = MONTH_NAME_MAP[monthToMonth[3]];
    const endYr = monthToMonth[4]
      ? parseInt(monthToMonth[4], 10)
      : resolveImplicitYear(m2, todayStr, isFutureIntent);
    const startYr = monthToMonth[2]
      ? parseInt(monthToMonth[2], 10)
      : m1 > m2
      ? endYr - 1
      : endYr;
    const start = monthBounds(startYr, m1).start;
    const end = monthBounds(endYr, m2).end;
    return {
      label: `${MONTH_DISPLAY[m1]} ${startYr} to ${MONTH_DISPLAY[m2]} ${endYr}`,
      start,
      end,
      hasExplicitRange: true,
    };
  }

  // 5. Open-ended "since <date>" / "from <date>" / "after <date>" or "before <date>"
  const sinceMatch = qLower.match(
    new RegExp(
      `\\b(?:since|from|after)\\s+(\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/-]\\d{1,2}[/-]20\\d{2}|${MONTH_REGEX_PART}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*20\\d{2})?|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_REGEX_PART}(?:,?\\s*20\\d{2})?)\\b`
    )
  );
  if (sinceMatch) {
    const d = parseSingleNaturalDate(sinceMatch[1], todayStr, isFutureIntent);
    if (d) {
      return {
        label: `Since ${d} (${d} to ${todayStr})`,
        start: d,
        end: todayStr,
        hasExplicitRange: true,
      };
    }
  }
  const beforeMatch = qLower.match(
    new RegExp(
      `\\b(?:before|until|up\\s+to)\\s+(\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/-]\\d{1,2}[/-]20\\d{2}|${MONTH_REGEX_PART}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*20\\d{2})?|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_REGEX_PART}(?:,?\\s*20\\d{2})?)\\b`
    )
  );
  if (beforeMatch) {
    const d = parseSingleNaturalDate(beforeMatch[1], todayStr, isFutureIntent);
    if (d) {
      return {
        label: `Up to ${d}`,
        end: d,
        hasExplicitRange: true,
      };
    }
  }

  // 6. Single explicit ISO date or DD/MM/YYYY date
  const singleDate = qLower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (singleDate) {
    return {
      label: singleDate[1],
      start: singleDate[1],
      end: singleDate[1],
      hasExplicitRange: true,
    };
  }
  const singleSlash = qLower.match(/\b(\d{1,2}[/-]\d{1,2}[/-]20\d{2})\b/);
  if (singleSlash) {
    const d = parseSlashDate(singleSlash[1]);
    if (d) {
      return { label: d, start: d, end: d, hasExplicitRange: true };
    }
  }

  // 7. Single natural date ("Nov 15", "15 Nov 2026", "October 5")
  const singleNatDate = qLower.match(
    new RegExp(
      `\\b(${MONTH_REGEX_PART}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*20\\d{2})?|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_REGEX_PART}(?:,?\\s*20\\d{2})?)\\b`
    )
  );
  if (singleNatDate) {
    const d = parseSingleNaturalDate(singleNatDate[1], todayStr, isFutureIntent);
    if (d) {
      return { label: d, start: d, end: d, hasExplicitRange: true };
    }
  }

  // 8. Single-day keywords (handles today, today's, todays, yesterday, yesterdays, tomorrow)
  if (/\btoday(?:'?s)?\b/.test(qLower)) {
    return { label: `Today (${todayStr})`, start: todayStr, end: todayStr, hasExplicitRange: true };
  }
  if (/\byesterday(?:'?s)?\b/.test(qLower)) {
    const y = addDaysIso(todayStr, -1);
    return { label: `Yesterday (${y})`, start: y, end: y, hasExplicitRange: true };
  }
  if (/\btomorrow(?:'?s)?\b/.test(qLower)) {
    const t = addDaysIso(todayStr, 1);
    return { label: `Tomorrow (${t})`, start: t, end: t, isFuture: true, hasExplicitRange: true };
  }

  // 9. Relative N days / weeks / months / hours
  const nextDaysMatch = qLower.match(/\b(?:next|upcoming)\s+(\d+)\s*days?\b/);
  if (nextDaysMatch) {
    const n = Math.min(365, Math.max(1, parseInt(nextDaysMatch[1], 10)));
    const end = addDaysIso(todayStr, n);
    return { label: `Next ${n} days (${todayStr} to ${end})`, start: todayStr, end, isFuture: true, hasExplicitRange: true };
  }
  const nextWeeksMatch = qLower.match(/\b(?:next|upcoming)\s+(\d+)\s*weeks?\b/);
  if (nextWeeksMatch) {
    const n = Math.min(52, Math.max(1, parseInt(nextWeeksMatch[1], 10)));
    const end = addDaysIso(todayStr, n * 7);
    return { label: `Next ${n} weeks (${todayStr} to ${end})`, start: todayStr, end, isFuture: true, hasExplicitRange: true };
  }
  const nextMonthsMatch = qLower.match(/\b(?:next|upcoming)\s+(\d+)\s*months?\b/);
  if (nextMonthsMatch) {
    const n = Math.min(24, Math.max(1, parseInt(nextMonthsMatch[1], 10)));
    const end = addDaysIso(todayStr, n * 30);
    return { label: `Next ${n} months (${todayStr} to ${end})`, start: todayStr, end, isFuture: true, hasExplicitRange: true };
  }

  const lastHoursMatch = qLower.match(/\b(?:last|past|previous)\s+(\d+)\s*hours?\b/);
  if (lastHoursMatch) {
    const hrs = Math.max(1, parseInt(lastHoursMatch[1], 10));
    const days = Math.max(1, Math.ceil(hrs / 24));
    const start = addDaysIso(todayStr, -(days - 1));
    return { label: `Last ${hrs} hours (${start} to ${todayStr})`, start, end: todayStr, hasExplicitRange: true };
  }
  const lastDaysMatch = qLower.match(/\b(?:last|past|previous)\s+(\d+)\s*days?\b/);
  if (lastDaysMatch) {
    const n = Math.min(365, Math.max(1, parseInt(lastDaysMatch[1], 10)));
    const start = addDaysIso(todayStr, -(n - 1));
    return { label: `Last ${n} days (${start} to ${todayStr})`, start, end: todayStr, hasExplicitRange: true };
  }
  const lastWeeksMatch = qLower.match(/\b(?:last|past|previous)\s+(\d+)\s*weeks?\b/);
  if (lastWeeksMatch) {
    const n = Math.min(52, Math.max(1, parseInt(lastWeeksMatch[1], 10)));
    const start = addDaysIso(todayStr, -(n * 7 - 1));
    return { label: `Last ${n} weeks (${start} to ${todayStr})`, start, end: todayStr, hasExplicitRange: true };
  }
  const lastMonthsMatch = qLower.match(/\b(?:last|past|previous)\s+(\d+)\s*months?\b/);
  if (lastMonthsMatch) {
    const n = Math.min(36, Math.max(1, parseInt(lastMonthsMatch[1], 10)));
    const now = new Date(`${todayStr}T00:00:00`);
    const startDate = new Date(now.getFullYear(), now.getMonth() - n, now.getDate());
    const start = toIsoDate(startDate);
    return { label: `Last ${n} months (${start} to ${todayStr})`, start, end: todayStr, hasExplicitRange: true };
  }

  // 10. Named relative periods (week, month, quarter, year)
  if (/\b(?:this\s+week(?:'?s)?|past\s+week|weekly)\b/.test(qLower)) {
    const start = addDaysIso(todayStr, -6);
    return { label: `This week (${start} to ${todayStr})`, start, end: todayStr, hasExplicitRange: true };
  }
  if (/\b(?:last|previous)\s+week(?:'?s)?\b/.test(qLower)) {
    const end = addDaysIso(todayStr, -7);
    const start = addDaysIso(todayStr, -13);
    return { label: `Last week (${start} to ${end})`, start, end, hasExplicitRange: true };
  }
  if (/\b(?:this\s+month(?:'?s)?|monthly)\b/.test(qLower)) {
    const start = `${todayStr.slice(0, 7)}-01`;
    return { label: `This month (${start} to ${todayStr})`, start, end: todayStr, hasExplicitRange: true };
  }
  if (/\b(?:last|previous)\s+month(?:'?s)?\b/.test(qLower)) {
    const now = new Date(`${todayStr}T00:00:00`);
    const prevFirst = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevLast = new Date(now.getFullYear(), now.getMonth(), 0);
    const start = toIsoDate(prevFirst);
    const end = toIsoDate(prevLast);
    return { label: `Last month (${start} to ${end})`, start, end, hasExplicitRange: true };
  }
  if (/\bthis\s+quarter\b/.test(qLower)) {
    const now = new Date(`${todayStr}T00:00:00`);
    const qStartMonth = Math.floor(now.getMonth() / 3) * 3;
    const start = toIsoDate(new Date(now.getFullYear(), qStartMonth, 1));
    return { label: `This quarter (${start} to ${todayStr})`, start, end: todayStr, hasExplicitRange: true };
  }
  if (/\b(?:last|previous)\s+quarter\b/.test(qLower)) {
    const now = new Date(`${todayStr}T00:00:00`);
    const curQ = Math.floor(now.getMonth() / 3);
    const prevQStartMonth = (curQ - 1) * 3;
    const start = toIsoDate(new Date(now.getFullYear(), prevQStartMonth, 1));
    const end = toIsoDate(new Date(now.getFullYear(), prevQStartMonth + 3, 0));
    return { label: `Last quarter (${start} to ${end})`, start, end, hasExplicitRange: true };
  }
  const quarterMatch = qLower.match(/\bq([1-4])(?:\s*(20\d{2}))?\b/);
  if (quarterMatch) {
    const qNum = parseInt(quarterMatch[1], 10);
    const yr = quarterMatch[2] ? parseInt(quarterMatch[2], 10) : parseInt(todayStr.slice(0, 4), 10);
    const startMonth = (qNum - 1) * 3;
    const start = toIsoDate(new Date(yr, startMonth, 1));
    const end = toIsoDate(new Date(yr, startMonth + 3, 0));
    return { label: `Q${qNum} ${yr} (${start} to ${end})`, start, end, hasExplicitRange: true };
  }
  if (/\b(?:this\s+year(?:'?s)?|yearly|annual)\b/.test(qLower)) {
    const start = `${todayStr.slice(0, 4)}-01-01`;
    return { label: `This year (${start} to ${todayStr})`, start, end: todayStr, hasExplicitRange: true };
  }
  if (/\b(?:last|previous)\s+year(?:'?s)?\b/.test(qLower)) {
    const yr = parseInt(todayStr.slice(0, 4), 10) - 1;
    return { label: `Last year (${yr}-01-01 to ${yr}-12-31)`, start: `${yr}-01-01`, end: `${yr}-12-31`, hasExplicitRange: true };
  }

  // 11. Named month (with optional year), guarding "may" against modal-verb usage
  const monthWithContext = qLower.match(
    new RegExp(
      `\\b(?:(?:in|for|during|of|since|month\\s+of)\\s+)?(${MONTH_REGEX_PART})(?:\\s+(20\\d{2}))?\\b`
    )
  );
  if (monthWithContext) {
    const token = monthWithContext[1];
    const explicitYr = monthWithContext[2];
    const hasPreposition = /\b(?:in|for|during|of|since|month\s+of)\s+may\b/.test(qLower);
    const isMayModal =
      token === 'may' &&
      !explicitYr &&
      !hasPreposition &&
      !/\bmay\s+(?:report|sales?|expenses?|mortality|mortalities|deaths?|milk|health|tasks?|summary|records?)\b/.test(qLower);

    if (!isMayModal) {
      const mIdx = MONTH_NAME_MAP[token];
      const yr = explicitYr ? parseInt(explicitYr, 10) : resolveImplicitYear(mIdx, todayStr, isFutureIntent);
      const bounds = monthBounds(yr, mIdx);
      return {
        label: `${MONTH_DISPLAY[mIdx]} ${yr} (${bounds.start} to ${bounds.end})`,
        start: bounds.start,
        end: bounds.end,
        hasExplicitRange: true,
      };
    }
  }

  // 12. Explicit standalone year ("sales in 2025", "2026 report", "dead animals 2025")
  const yearMatch = qLower.match(/\b(?:(?:in|for|during|year|of)\s+)?(20\d{2})\b/);
  if (yearMatch) {
    const yr = parseInt(yearMatch[1], 10);
    const currentYr = parseInt(todayStr.slice(0, 4), 10);
    if (yr >= 2015 && yr <= currentYr + 2) {
      return {
        label: `${yr} (${yr}-01-01 to ${yr}-12-31)`,
        start: `${yr}-01-01`,
        end: `${yr}-12-31`,
        hasExplicitRange: true,
      };
    }
  }

  return { label: 'All saved dates', hasExplicitRange: false };
}

/**
 * Strips recognized date/time expressions from a query so downstream entity,
 * numeric-threshold, and keyword parsers do not confuse dates with tag numbers or keywords.
 */
export function stripDateExpressions(query: string): string {
  return query
    .replace(/\b\d{4}-\d{2}-\d{2}\s*(?:to|through|-|–|until|and)\s*\d{4}-\d{2}-\d{2}\b/gi, ' ')
    .replace(/\b\d{1,2}[/-]\d{1,2}[/-]20\d{2}\s*(?:to|through|-|–|until|and)\s*\d{1,2}[/-]\d{1,2}[/-]20\d{2}\b/gi, ' ')
    .replace(
      new RegExp(
        `\\b(?:(?:from|between)\\s+)?(?:${MONTH_REGEX_PART}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*20\\d{2})?|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_REGEX_PART}(?:,?\\s*20\\d{2})?)\\s*(?:to|through|-|–|until|and)\\s*(?:${MONTH_REGEX_PART}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*20\\d{2})?|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_REGEX_PART}(?:,?\\s*20\\d{2})?)\\b`,
        'gi'
      ),
      ' '
    )
    .replace(
      new RegExp(
        `\\b(?:${MONTH_REGEX_PART})\\s+\\d{1,2}(?:st|nd|rd|th)?\\s*(?:to|through|-|–|and)\\s*\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*20\\d{2})?\\b`,
        'gi'
      ),
      ' '
    )
    .replace(
      new RegExp(
        `\\b\\d{1,2}(?:st|nd|rd|th)?\\s*(?:to|through|-|–|and)\\s*\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTH_REGEX_PART})(?:,?\\s*20\\d{2})?\\b`,
        'gi'
      ),
      ' '
    )
    .replace(
      new RegExp(
        `\\b(?:(?:from|between)\\s+)?(?:${MONTH_REGEX_PART})(?:\\s+20\\d{2})?\\s*(?:to|through|-|–|until|and)\\s*(?:${MONTH_REGEX_PART})(?:\\s+20\\d{2})?\\b`,
        'gi'
      ),
      ' '
    )
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ')
    .replace(/\b\d{1,2}[/-]\d{1,2}[/-]20\d{2}\b/g, ' ')
    .replace(
      new RegExp(
        `\\b(?:${MONTH_REGEX_PART}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*20\\d{2})?|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_REGEX_PART}(?:,?\\s*20\\d{2})?)\\b`,
        'gi'
      ),
      ' '
    )
    .replace(/\b(?:last|past|previous|next|upcoming)\s+\d+\s*(?:days?|weeks?|months?|hours?)\b/gi, ' ')
    .replace(/\b(?:this|last|past|previous)\s+(?:week(?:'?s)?|month(?:'?s)?|quarter|year(?:'?s)?)\b/gi, ' ')
    .replace(/\b(?:today(?:'?s)?|yesterday(?:'?s)?|tomorrow(?:'?s)?|weekly|monthly|yearly|annual)\b/gi, ' ')
    .replace(/\bq[1-4](?:\s*20\d{2})?\b/gi, ' ')
    .replace(new RegExp(`\\b(?:in|for|during|of|since|from|after|before|until)\\s+${MONTH_REGEX_PART}(?:\\s+20\\d{2})?\\b`, 'gi'), ' ')
    .replace(new RegExp(`\\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\\s+20\\d{2})?\\b`, 'gi'), ' ')
    .replace(/\b(?:in|for|during|year|of)\s+20\d{2}\b/gi, ' ')
    .replace(/\b20\d{2}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts a reusable human date hint string from a user message for conversational follow-ups.
 */
export function extractDateHintFromText(qLower: string): string | undefined {
  const isoRange = qLower.match(/(\d{4}-\d{2}-\d{2}\s*(?:to|through|-|until)\s*\d{4}-\d{2}-\d{2})/);
  if (isoRange) return isoRange[1];
  const singleIso = qLower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (singleIso) return singleIso[1];
  if (/\btoday(?:'?s)?\b/.test(qLower)) return 'today';
  if (/\byesterday(?:'?s)?\b/.test(qLower)) return 'yesterday';
  if (/\btomorrow(?:'?s)?\b/.test(qLower)) return 'tomorrow';
  const lastN = qLower.match(/\b(?:last|past|previous)\s+(\d+)\s*(days?|weeks?|months?|hours?)\b/);
  if (lastN) return `last ${lastN[1]} ${lastN[2]}`;
  const nextN = qLower.match(/\b(?:next|upcoming)\s+(\d+)\s*(days?|weeks?|months?)\b/);
  if (nextN) return `next ${nextN[1]} ${nextN[2]}`;
  if (/\b(?:this\s+week(?:'?s)?|weekly)\b/.test(qLower)) return 'this week';
  if (/\b(?:last|previous)\s+week(?:'?s)?\b/.test(qLower)) return 'last week';
  if (/\b(?:this\s+month(?:'?s)?|monthly)\b/.test(qLower)) return 'this month';
  if (/\b(?:last|previous)\s+month(?:'?s)?\b/.test(qLower)) return 'last month';
  if (/\bthis\s+quarter\b/.test(qLower)) return 'this quarter';
  if (/\b(?:last|previous)\s+quarter\b/.test(qLower)) return 'last quarter';
  const qtr = qLower.match(/\b(q[1-4](?:\s*20\d{2})?)\b/);
  if (qtr) return qtr[1].toUpperCase();
  if (/\b(?:this\s+year(?:'?s)?|yearly|annual)\b/.test(qLower)) return 'this year';
  if (/\b(?:last|previous)\s+year(?:'?s)?\b/.test(qLower)) return 'last year';

  const natRange = qLower.match(
    new RegExp(
      `\\b(${MONTH_REGEX_PART}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*20\\d{2})?\\s*(?:to|-|and)\\s*${MONTH_REGEX_PART}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*20\\d{2})?)\\b`
    )
  );
  if (natRange) return natRange[1];

  const monthYr = qLower.match(new RegExp(`\\b(${MONTH_REGEX_PART}(?:\\s+20\\d{2})?)\\b`));
  if (monthYr) {
    const raw = monthYr[1];
    if (raw === 'may' && !/\b(?:in|for|during|of|since)\s+may\b/.test(qLower)) return undefined;
    return `in ${raw}`;
  }
  const yrOnly = qLower.match(/\b(?:in|for|during)\s+(20\d{2})\b/);
  if (yrOnly) return `in ${yrOnly[1]}`;
  return undefined;
}

export function inWindow(dateStr: string | undefined, win: ParsedDateWindow): boolean {
  if (!win.start && !win.end) return true;
  if (!dateStr) return false;
  const clean = String(dateStr).trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return false;
  if (win.start && clean < win.start) return false;
  if (win.end && clean > win.end) return false;
  return true;
}

const KNOWN_BREED_ROOTS = [
  'boer',
  'galla',
  'saanen',
  'toggenburg',
  'alpine',
  'german alpine',
  'kalahari',
  'kalahari red',
  'jamnapari',
  'anglo-nubian',
  'nubian',
  'small east african',
  'savanna',
  'damascus',
  'kenya dual purpose',
  'indigenous',
  'crossbreed',
];

function simpleEditDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const m = a.length;
  const n = b.length;
  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

/**
 * Extracts one or more mentioned goat breeds from the query, supporting:
 * - exact breeds recorded in the user's farm dataset (e.g. "Boer Cross", "Galla")
 * - partial/root breed mentions (e.g. "boer" matches "Boer", "Pure Boer", "Boer Cross")
 * - plural forms ("boers", "gallas", "saanens") and minor spelling typos ("togenburg")
 */
export function extractBreedFilters(query: string, data: FarmAdvisorDataset): BreedFilterResult {
  const qNoDate = stripDateExpressions(query).toLowerCase();
  const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const datasetBreeds = Array.from(
    new Set(
      [
        ...data.goats.map(g => (g.breed || '').trim()),
        ...data.kidGrowthRecords.map(k => (k.breed || '').trim()),
        ...data.mortalities.map(m => (m.breed || '').trim()),
        ...data.quarantineRecords.map(q => (q.breed || '').trim()),
      ].filter(Boolean)
    )
  ).sort((a, b) => b.length - a.length);

  const matchedTerms: string[] = [];
  const matchedLabels: string[] = [];
  const coveredTokens = new Set<string>();

  // 1. Exact full dataset breed names first (longest first so "Boer Cross" beats "Boer")
  for (const b of datasetBreeds) {
    const bl = b.toLowerCase();
    const re = new RegExp(`\\b${escapeRe(bl)}s?\\b`, 'i');
    if (re.test(qNoDate)) {
      matchedTerms.push(bl);
      matchedLabels.push(b);
      bl.split(/[\s/-]+/).forEach(tok => coveredTokens.add(tok));
    }
  }

  // 2. Partial root matches from dataset breed words & known goat breed roots
  const candidateRoots = new Set<string>(KNOWN_BREED_ROOTS);
  datasetBreeds.forEach(b => {
    b.toLowerCase()
      .split(/[\s/-]+/)
      .filter(w => w.length >= 4 && !['goat', 'pure', 'breed', 'cross', 'mixed', 'type', 'local'].includes(w))
      .forEach(w => candidateRoots.add(w));
  });

  const sortedRoots = Array.from(candidateRoots).sort((a, b) => b.length - a.length);
  for (const root of sortedRoots) {
    if (coveredTokens.has(root) || matchedTerms.some(t => t.includes(root))) continue;
    const re = new RegExp(`\\b${escapeRe(root)}s?\\b`, 'i');
    if (re.test(qNoDate)) {
      matchedTerms.push(root);
      matchedLabels.push(root.replace(/\b\w/g, c => c.toUpperCase()));
      root.split(/[\s/-]+/).forEach(tok => coveredTokens.add(tok));
    }
  }

  // 3. Mild fuzzy match (edit distance 1) for misspelled breed names >= 5 chars (e.g. "togenburg", "saanan")
  if (matchedTerms.length === 0) {
    const queryWords = qNoDate.replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(w => w.length >= 5);
    for (const qw of queryWords) {
      const singular = qw.endsWith('s') ? qw.slice(0, -1) : qw;
      for (const root of sortedRoots) {
        if (root.includes(' ') || root.length < 5) continue;
        if (simpleEditDistance(singular, root) <= 1) {
          matchedTerms.push(root);
          matchedLabels.push(root.replace(/\b\w/g, c => c.toUpperCase()));
          break;
        }
      }
      if (matchedTerms.length > 0) break;
    }
  }

  return { terms: matchedTerms, labels: matchedLabels };
}

export function matchesBreedFilters(breedValue: string | undefined | null, breedFilter: BreedFilterResult): boolean {
  if (breedFilter.terms.length === 0) return true;
  const val = (breedValue || '').trim().toLowerCase();
  if (!val) return false;
  return breedFilter.terms.some(term => {
    if (val === term || val.includes(term)) return true;
    const parts = term.split(/[\s/-]+/).filter(Boolean);
    return parts.length > 1 && parts.every(p => val.includes(p));
  });
}

/**
 * Parses numeric amount thresholds for sales/expenses queries
 * (e.g. "above 15000", "over 5,000", "under 3000", "between 10000 and 20000").
 */
export function extractAmountFilter(query: string): AmountFilter | null {
  const clean = stripDateExpressions(query)
    .toLowerCase()
    .replace(/,/g, '')
    .replace(/\b(?:kes|ksh|usd|ugx|tzs|ngn|zar|rs|inr|\$|£|€)\s*/gi, '');

  // Ignore weight/age numbers
  const noUnits = clean.replace(
    /\b\d+(?:\.\d+)?\s*(?:kg|kgs|kilos?|kilograms?|years?|yrs?|months?|mos?|weeks?|wks?|days?|liters?|litres?|l)\b/gi,
    ' '
  );

  const between = noUnits.match(/\bbetween\s+(\d+(?:\.\d+)?)\s*(?:and|to|-)\s*(\d+(?:\.\d+)?)\b/);
  if (between) {
    const a = parseFloat(between[1]);
    const b = parseFloat(between[2]);
    return { op: 'between', min: Math.min(a, b), max: Math.max(a, b), label: `${Math.min(a, b)}–${Math.max(a, b)}` };
  }

  const gte =
    noUnits.match(/\b(?:above|over|more\s+than|greater\s+than|at\s+least|minimum|min|>=)\s*(\d+(?:\.\d+)?)\b/) ||
    noUnits.match(/\b(\d+(?:\.\d+)?)\s*(?:and\s+above|or\s+above|or\s+more|\+)\b/);
  if (gte) {
    const n = parseFloat(gte[1]);
    if (n > 0) return { op: 'gte', min: n, label: `>= ${n}` };
  }

  const lte =
    noUnits.match(/\b(?:below|under|less\s+than|at\s+most|maximum|max|<=)\s*(\d+(?:\.\d+)?)\b/) ||
    noUnits.match(/\b(\d+(?:\.\d+)?)\s*(?:and\s+below|or\s+below|or\s+less)\b/);
  if (lte) {
    const n = parseFloat(lte[1]);
    if (n > 0) return { op: 'lte', max: n, label: `<= ${n}` };
  }

  return null;
}

export function matchesAmountFilter(amount: number, filter: AmountFilter | null): boolean {
  if (!filter) return true;
  if (filter.op === 'gte') return amount >= (filter.min ?? 0);
  if (filter.op === 'lte') return amount <= (filter.max ?? Infinity);
  return amount >= (filter.min ?? 0) && amount <= (filter.max ?? Infinity);
}

/**
 * Builds a comprehensive multi-module Farm Period Report for any date window
 * (Today, Yesterday, This Week, Last 7 Days, October 2026, custom date range, etc.).
 */
export function buildFarmPeriodReport(
  query: string,
  data: FarmAdvisorDataset,
  rawWin: ParsedDateWindow,
  todayStr: string,
  formatCurrency: (n: number) => string
) {
  const win: ParsedDateWindow =
    rawWin.start || rawWin.end
      ? rawWin
      : { label: `Today (${todayStr})`, start: todayStr, end: todayStr, hasExplicitRange: true };

  // 1. Sales in window
  const salesInWin = data.sales
    .filter(s => inWindow(s.sale_date, win))
    .sort((a, b) => (b.sale_date || '').localeCompare(a.sale_date || ''));
  const totalSales = salesInWin.reduce((sum, s) => sum + (Number(s.price) || 0), 0);

  // 2. Operating expenses in window (excl. synthetic mortality write-offs)
  const expensesInWin = data.expenses
    .filter(e => !e.id.startsWith('exp-mort-') && inWindow(e.date, win))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const totalExpenses = expensesInWin.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  // 3. Dead animals / mortalities in window (deduplicated across mortalities + goats)
  const deadMap = new Map<string, { id: string; tag: string; cause: string; date: string; loss: number; breed?: string }>();
  data.mortalities
    .filter(m => inWindow(m.death_date || m.created_at, win))
    .forEach(m => {
      const tag = normalizeTag(m.goat_id) || m.id;
      const g = data.goats.find(x => normalizeTag(x.tag_number) === tag);
      deadMap.set(tag, {
        id: m.id,
        tag,
        cause: m.death_cause || 'Cause unrecorded',
        date: (m.death_date || m.created_at || '').slice(0, 10),
        loss: Number(m.financial_loss ?? m.purchase_price ?? 0),
        breed: m.breed || g?.breed,
      });
    });
  data.goats
    .filter(g => (g.status === 'Dead' || g.status === 'Deceased' || Boolean(g.death_date)) && inWindow(g.death_date, win))
    .forEach(g => {
      const tag = normalizeTag(g.tag_number);
      if (tag && !deadMap.has(tag)) {
        deadMap.set(tag, {
          id: `dead-g-${g.id}`,
          tag,
          cause: g.death_cause || 'Marked Dead',
          date: (g.death_date || '').slice(0, 10),
          loss: Number(g.purchase_price || 0),
          breed: g.breed,
        });
      }
    });
  const deadInWin = Array.from(deadMap.values());

  // 4. Births / Kids born & Breeding deliveries in window
  const kidsBornInWin = data.kidGrowthRecords.filter(k => inWindow(k.dob, win));
  const deliveriesInWin = data.breeding.filter(
    b => (b.status === 'Delivered' || Boolean(b.actual_birth_date)) && inWindow(b.actual_birth_date || b.delivered_date, win)
  );
  const birthsCount = Math.max(
    kidsBornInWin.length,
    deliveriesInWin.reduce((s, b) => s + Math.max(Number(b.kids_born) || 0, b.kid_tags?.length || 0, b.registered_kids?.length || 0, 1), 0)
  );

  // 5. Health & Treatments + Vaccinations in window
  const healthInWin = data.health
    .filter(h => inWindow(h.checkup_date || h.date, win))
    .sort((a, b) => (b.checkup_date || b.date || '').localeCompare(a.checkup_date || a.date || ''));
  const vacsInWin = data.vaccinationEvents.filter(v => inWindow(v.date, win));

  // 6. Quarantine events in window (entered or released)
  const quarInWin = data.quarantineRecords.filter(
    q => inWindow(q.start_date, win) || (q.released_date ? inWindow(q.released_date, win) : false)
  );

  // 7. Milk logs in window
  const milkInWin = data.milk.filter(m => inWindow(m.date, win));
  const totalMilkLiters = milkInWin.reduce((s, m) => s + (Number(m.total_liters) || 0), 0);

  // 8. Stock movements in window
  const stockMovesInWin = data.stockMovements.filter(sm => inWindow(sm.date, win));

  // 9. Daily tasks & Team reports in window
  const tasksSnap = buildDailyTasksSnapshot(data, todayStr);
  const isSingleToday = win.start === todayStr && win.end === todayStr;
  const tasksInWin = isSingleToday
    ? tasksSnap.todayAllTasks
    : tasksSnap.allDailyBoardTasks.filter(t => !isAutoDailyChoreId(t.id) && inWindow(t.due_date, win));
  const tasksDone = tasksInWin.filter(t => t.is_completed).length;
  const tasksOpen = tasksInWin.length - tasksDone;

  const teamReportsInWin = data.dailyReports.filter(r => inWindow(r.date, win));

  const totalSalesBuyingCost = salesInWin.reduce((sum, s) => {
    const tag = normalizeTag(s.goat_id);
    const g = data.goats.find(x => normalizeTag(x.tag_number) === tag);
    return sum + Number(s.purchase_price ?? g?.purchase_price ?? 0);
  }, 0);
  const totalSalesNetProfit = salesInWin.reduce((sum, s) => {
    const tag = normalizeTag(s.goat_id);
    const g = data.goats.find(x => normalizeTag(x.tag_number) === tag);
    const bPrice = Number(s.purchase_price ?? g?.purchase_price ?? 0);
    const sPrice = Number(s.price) || 0;
    return sum + (s.profit_loss != null ? Number(s.profit_loss) : sPrice - bPrice);
  }, 0);
  const netCash = totalSalesNetProfit - totalExpenses;

  const groupedRows: Array<{ group: string; count: number; total?: string; extra?: string }> = [];
  if (salesInWin.length > 0) {
    groupedRows.push({
      group: 'Sales',
      count: salesInWin.length,
      total: formatCurrency(totalSales),
      extra: `Buying: ${formatCurrency(totalSalesBuyingCost)} · Net Profit: ${totalSalesNetProfit >= 0 ? '+' : '-'}${formatCurrency(Math.abs(totalSalesNetProfit))}`,
    });
  }
  if (expensesInWin.length > 0) {
    groupedRows.push({
      group: 'Expenses',
      count: expensesInWin.length,
      total: formatCurrency(totalExpenses),
    });
  }
  if (deadInWin.length > 0) {
    groupedRows.push({
      group: 'Dead Animals',
      count: deadInWin.length,
      extra: deadInWin.slice(0, 3).map(d => `${d.tag} (${d.cause})`).join(', '),
    });
  }
  if (birthsCount > 0 || kidsBornInWin.length > 0) {
    groupedRows.push({
      group: 'Kids Born / Deliveries',
      count: birthsCount,
      extra: kidsBornInWin.length > 0 ? kidsBornInWin.slice(0, 3).map(k => normalizeTag(k.kid_tag)).join(', ') : undefined,
    });
  }
  if (healthInWin.length > 0) {
    groupedRows.push({
      group: 'Health & Treatments',
      count: healthInWin.length,
    });
  }
  if (vacsInWin.length > 0) {
    groupedRows.push({
      group: 'Vaccinations',
      count: vacsInWin.length,
    });
  }
  if (quarInWin.length > 0) {
    groupedRows.push({
      group: 'Quarantine Activity',
      count: quarInWin.length,
    });
  }
  if (milkInWin.length > 0) {
    groupedRows.push({
      group: 'Milk Output',
      count: milkInWin.length,
      total: `${totalMilkLiters.toFixed(2)} L`,
    });
  }
  if (stockMovesInWin.length > 0) {
    groupedRows.push({
      group: 'Stock Movements',
      count: stockMovesInWin.length,
    });
  }
  if (tasksInWin.length > 0) {
    groupedRows.push({
      group: 'Daily Tasks',
      count: tasksInWin.length,
      extra: `${tasksDone} done, ${tasksOpen} open`,
    });
  }
  if (teamReportsInWin.length > 0) {
    groupedRows.push({
      group: 'Team Daily Reports',
      count: teamReportsInWin.length,
    });
  }

  // Build detailed chronological records list across all active modules
  const records: Array<{
    id: string;
    primary: string;
    secondary?: string;
    date?: string;
    value?: string;
    status?: string;
    goatTag?: string;
    route?: { tab: AppView; subTab?: string };
  }> = [];

  salesInWin.forEach(s => {
    const tag = normalizeTag(s.goat_id);
    const g = data.goats.find(x => normalizeTag(x.tag_number) === tag);
    const bPrice = Number(s.purchase_price ?? g?.purchase_price ?? 0);
    const sPrice = Number(s.price) || 0;
    const netP = s.profit_loss != null ? Number(s.profit_loss) : sPrice - bPrice;
    const profitLabel = `${netP >= 0 ? '+' : '-'}${formatCurrency(Math.abs(netP))}`;
    records.push({
      id: `rep-sale-${s.id}`,
      primary: `Sale: Goat ${tag}${g?.breed ? ` (${g.breed})` : ''} → ${s.buyer_name || 'Walk-in Buyer'}`,
      secondary: `${g ? `${g.gender} • ` : ''}Buying: ${formatCurrency(bPrice)} • Selling: ${formatCurrency(sPrice)} • Net Profit: ${profitLabel}`,
      date: s.sale_date,
      value: `Net ${profitLabel}`,
      status: 'Sold',
      goatTag: tag,
      route: { tab: 'reports', subTab: 'sales' },
    });
  });

  deadInWin.forEach(d => {
    records.push({
      id: `rep-dead-${d.id}`,
      primary: `Mortality: Goat ${d.tag}${d.breed ? ` (${d.breed})` : ''} — ${d.cause}`,
      date: d.date,
      value: d.loss > 0 ? formatCurrency(d.loss) : undefined,
      status: 'Dead',
      goatTag: d.tag,
      route: { tab: 'health_vet', subTab: 'mortality' },
    });
  });

  expensesInWin.forEach(e => {
    records.push({
      id: `rep-exp-${e.id}`,
      primary: `Expense: ${e.title}`,
      secondary: `${e.category}${e.notes ? ` • ${e.notes}` : ''}`,
      date: e.date,
      value: formatCurrency(Number(e.amount) || 0),
      status: e.category,
      route: { tab: 'reports', subTab: 'expenses' },
    });
  });

  kidsBornInWin.forEach(k => {
    records.push({
      id: `rep-kid-${k.id}`,
      primary: `Birth: Kid ${normalizeTag(k.kid_tag)} (${k.breed}, ${k.gender})`,
      secondary: `Dam: ${k.dam_tag || 'Unknown'}${k.birth_weight_kg ? ` • ${k.birth_weight_kg} kg` : ''}`,
      date: k.dob,
      status: k.status,
      goatTag: normalizeTag(k.kid_tag),
      route: { tab: 'records', subTab: 'kids' },
    });
  });

  healthInWin.forEach(h => {
    records.push({
      id: `rep-health-${h.id}`,
      primary: `Health: ${normalizeTag(h.goat_id)} — ${h.condition || h.diagnosis || 'Checkup'}`,
      secondary: `${h.treatment || 'Observation'}${h.vet_name ? ` • Vet: ${h.vet_name}` : ''}`,
      date: (h.checkup_date || h.date || '').slice(0, 10),
      status: h.status || 'Logged',
      goatTag: normalizeTag(h.goat_id),
      route: { tab: 'health_vet', subTab: 'health_records' },
    });
  });

  vacsInWin.forEach(v => {
    records.push({
      id: `rep-vac-${v.id}`,
      primary: `Vaccination: ${v.vaccine_name}`,
      secondary: `${v.target_label} (${v.animal_count} animals)`,
      date: v.date,
      status: v.status,
      route: { tab: 'health_vet', subTab: 'vaccinations' },
    });
  });

  quarInWin.forEach(q => {
    records.push({
      id: `rep-quar-${q.id}`,
      primary: `Quarantine: Goat ${normalizeTag(q.goat_id)} — ${q.reason}`,
      secondary: q.pen_location,
      date: q.start_date,
      status: q.status,
      goatTag: normalizeTag(q.goat_id),
      route: { tab: 'health_vet', subTab: 'quarantine' },
    });
  });

  stockMovesInWin.forEach(sm => {
    records.push({
      id: `rep-stk-${sm.id}`,
      primary: `Stock (${sm.movement_type}): ${sm.item_name}`,
      secondary: `${sm.inventory_category}${sm.handled_by ? ` • ${sm.handled_by}` : ''}`,
      date: sm.date,
      value: `${sm.quantity} ${sm.unit}`,
      route: { tab: 'feed_supply', subTab: 'overview' },
    });
  });

  teamReportsInWin.forEach(r => {
    records.push({
      id: `rep-dr-${r.id}`,
      primary: `${r.role} Report — ${r.reporter_name}`,
      secondary: r.reported_issues?.length ? `Issues: ${r.reported_issues.join('; ')}` : r.notes || 'Submitted',
      date: r.date,
      status: r.is_acknowledged ? 'Acknowledged' : 'Awaiting Review',
      route: { tab: 'tasks' },
    });
  });

  const openTasksList = tasksInWin.filter(t => !t.is_completed);
  openTasksList.slice(0, 10).forEach(t => {
    records.push({
      id: `rep-task-${t.id}`,
      primary: `Open Task: ${t.title}`,
      secondary: t.assigned_to_name || t.assigned_to_role || 'Staff',
      date: t.due_date,
      status: t.due_date < todayStr ? 'Overdue' : 'Open',
      route: { tab: 'tasks' },
    });
  });

  const totalEvents =
    salesInWin.length +
    expensesInWin.length +
    deadInWin.length +
    kidsBornInWin.length +
    healthInWin.length +
    vacsInWin.length +
    quarInWin.length +
    milkInWin.length +
    stockMovesInWin.length +
    teamReportsInWin.length;

  const summaryBits: string[] = [];
  summaryBits.push(
    salesInWin.length > 0
      ? `${salesInWin.length} ${salesInWin.length === 1 ? 'sale' : 'sales'} (Selling ${formatCurrency(totalSales)}, Buying ${formatCurrency(totalSalesBuyingCost)}, Net ${totalSalesNetProfit >= 0 ? '+' : '-'}${formatCurrency(Math.abs(totalSalesNetProfit))})`
      : '0 sales'
  );
  summaryBits.push(
    expensesInWin.length > 0
      ? `${expensesInWin.length} ${expensesInWin.length === 1 ? 'expense' : 'expenses'} (${formatCurrency(totalExpenses)})`
      : '0 expenses'
  );
  if (deadInWin.length > 0) {
    summaryBits.push(`${deadInWin.length} dead ${deadInWin.length === 1 ? 'animal' : 'animals'}`);
  } else {
    summaryBits.push('0 deaths');
  }
  if (birthsCount > 0) summaryBits.push(`${birthsCount} ${birthsCount === 1 ? 'kid' : 'kids'} born`);
  if (healthInWin.length > 0) summaryBits.push(`${healthInWin.length} health ${healthInWin.length === 1 ? 'log' : 'logs'}`);
  if (milkInWin.length > 0) summaryBits.push(`${totalMilkLiters.toFixed(1)} L milk`);
  if (tasksInWin.length > 0) summaryBits.push(`${tasksDone}/${tasksInWin.length} tasks done`);

  const conversationalText =
    totalEvents === 0 && tasksInWin.length === 0
      ? `No farm events, sales, expenses, mortalities, or logs were recorded for ${win.label}.`
      : `Here is your farm report for ${win.label}: ${summaryBits.join(', ')}.${
          salesInWin.length > 0 || expensesInWin.length > 0
            ? ` Overall net position (sales net profit minus expenses) is ${netCash >= 0 ? '+' : '-'}${formatCurrency(Math.abs(netCash))}.`
            : ''
        }`;

  return {
    query,
    headline: `Farm Report — ${win.label}`,
    summary: summaryBits.join(' · '),
    conversationalText,
    appliedFilters: {
      domain: 'Farm Period Report',
      dateRangeLabel: win.label,
      startDate: win.start,
      endDate: win.end,
      filters: ['All Farm Modules'],
      matchedCount: totalEvents + tasksInWin.length,
    },
    metrics: [
      { label: 'Sales (Selling)', value: `${salesInWin.length} (${formatCurrency(totalSales)})` },
      {
        label: 'Sales Net Profit',
        value: `${totalSalesNetProfit >= 0 ? '+' : '-'}${formatCurrency(Math.abs(totalSalesNetProfit))}`,
      },
      { label: 'Expenses', value: `${expensesInWin.length} (${formatCurrency(totalExpenses)})` },
      { label: 'Dead Animals', value: String(deadInWin.length) },
    ],
    groupedRows,
    records: records.slice(0, 40),
    route: { tab: 'reports' as AppView },
  };
}
