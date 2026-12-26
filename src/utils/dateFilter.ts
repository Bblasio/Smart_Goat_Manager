export type PeriodFilterMode = 'all' | 'daily' | 'weekly' | 'monthly' | 'custom';

export interface DateFilterState {
  mode: PeriodFilterMode;
  date: string;      // YYYY-MM-DD (used for daily & weekly anchor)
  month: string;     // YYYY-MM (used for monthly)
  startDate: string; // YYYY-MM-DD (used for custom range start)
  endDate: string;   // YYYY-MM-DD (used for custom range end)
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export const toLocalDateKey = (date: Date): string => {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
};

export const getTodayDateKey = (): string => toLocalDateKey(new Date());

export const getCurrentMonthKey = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
};

export const getMonthStartDateKey = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-01`;
};

export const createDefaultDateFilter = (mode: PeriodFilterMode = 'all'): DateFilterState => ({
  mode,
  date: getTodayDateKey(),
  month: getCurrentMonthKey(),
  startDate: getMonthStartDateKey(),
  endDate: getTodayDateKey(),
});

/**
 * Safely parses common date strings (YYYY-MM-DD, ISO timestamps, DD/MM/YYYY, epoch ms)
 * into a normalized local YYYY-MM-DD key.
 */
export const normalizeToDateKey = (raw: string | number | Date | undefined | null): string | null => {
  if (raw === undefined || raw === null || raw === '') return null;

  if (raw instanceof Date) {
    return isNaN(raw.getTime()) ? null : toLocalDateKey(raw);
  }

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return null;
    const d = new Date(raw);
    return isNaN(d.getTime()) ? null : toLocalDateKey(d);
  }

  const s = String(raw).trim();
  if (!s || s === '—' || s.toLowerCase() === 'not recorded') return null;

  // Fast path: YYYY-MM-DD or ISO starting with YYYY-MM-DD
  const isoDateMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T|\s)/);
  if (isoDateMatch) {
    // If full ISO timestamp with timezone offset/Z, convert to local date only when time component exists
    if (/[TZ+\-]\d{2}:?\d{2}$|Z$/i.test(s) && s.includes('T')) {
      const parsed = new Date(s);
      if (!isNaN(parsed.getTime())) {
        return toLocalDateKey(parsed);
      }
    }
    return `${isoDateMatch[1]}-${isoDateMatch[2]}-${isoDateMatch[3]}`;
  }

  // DD/MM/YYYY or D/M/YYYY
  const dmyMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${pad2(Number(dmyMatch[2]))}-${pad2(Number(dmyMatch[1]))}`;
  }

  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    return toLocalDateKey(parsed);
  }

  return null;
};

const parseDateKeyLocal = (key: string): Date | null => {
  const m = key.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isNaN(d.getTime()) ? null : d;
};

/**
 * Computes Monday–Sunday week range containing the given YYYY-MM-DD date key.
 */
export const getWeekBounds = (dateKey: string): { start: string; end: string } | null => {
  const d = parseDateKeyLocal(dateKey);
  if (!d) return null;
  const day = d.getDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return {
    start: toLocalDateKey(monday),
    end: toLocalDateKey(sunday),
  };
};

export const matchesDateFilter = (
  rawDate: string | number | Date | undefined | null,
  filter: DateFilterState
): boolean => {
  if (!filter || filter.mode === 'all') return true;

  const itemKey = normalizeToDateKey(rawDate);
  if (!itemKey) return false;

  if (filter.mode === 'daily') {
    const target = normalizeToDateKey(filter.date);
    return target ? itemKey === target : true;
  }

  if (filter.mode === 'weekly') {
    const anchor = normalizeToDateKey(filter.date) || getTodayDateKey();
    const bounds = getWeekBounds(anchor);
    if (!bounds) return true;
    return itemKey >= bounds.start && itemKey <= bounds.end;
  }

  if (filter.mode === 'monthly') {
    const targetMonth = (filter.month || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(targetMonth)) return true;
    return itemKey.slice(0, 7) === targetMonth;
  }

  if (filter.mode === 'custom') {
    let start = normalizeToDateKey(filter.startDate);
    let end = normalizeToDateKey(filter.endDate);
    if (start && end && start > end) {
      const tmp = start;
      start = end;
      end = tmp;
    }
    if (start && itemKey < start) return false;
    if (end && itemKey > end) return false;
    return true;
  }

  return true;
};

export const formatDateFilterLabel = (filter: DateFilterState): string => {
  if (!filter || filter.mode === 'all') return 'All Dates';

  const fmtShort = (key: string) => {
    const d = parseDateKeyLocal(key);
    if (!d) return key;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  if (filter.mode === 'daily') {
    return filter.date ? fmtShort(filter.date) : 'Daily';
  }

  if (filter.mode === 'weekly') {
    const bounds = getWeekBounds(filter.date || getTodayDateKey());
    if (!bounds) return 'Weekly';
    return `${fmtShort(bounds.start)} – ${fmtShort(bounds.end)}`;
  }

  if (filter.mode === 'monthly') {
    const m = (filter.month || getCurrentMonthKey()).match(/^(\d{4})-(\d{2})$/);
    if (!m) return 'Monthly';
    const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
    return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  }

  if (filter.mode === 'custom') {
    if (filter.startDate && filter.endDate) {
      const s = filter.startDate <= filter.endDate ? filter.startDate : filter.endDate;
      const e = filter.startDate <= filter.endDate ? filter.endDate : filter.startDate;
      return `${fmtShort(s)} – ${fmtShort(e)}`;
    }
    if (filter.startDate) return `From ${fmtShort(filter.startDate)}`;
    if (filter.endDate) return `Until ${fmtShort(filter.endDate)}`;
    return 'Custom Range';
  }

  return 'All Dates';
};

export const generateInvoiceNumber = (saleDate?: string, seq?: number): string => {
  const key = normalizeToDateKey(saleDate) || getTodayDateKey();
  const compactDate = key.replace(/-/g, '');
  if (seq !== undefined && seq > 0) {
    return `INV-${compactDate}-${String(seq).padStart(3, '0')}`;
  }
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `INV-${compactDate}-${suffix}`;
};
