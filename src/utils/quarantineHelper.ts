import { GoatRecord, QuarantineRecord, QuarantineRoutineItem, SaleRecord } from '../types';

export const ensureArray = <T>(val: any): T[] => {
  if (!val) return [];
  if (Array.isArray(val)) return val.filter(Boolean);
  if (typeof val === 'object') return Object.values(val).filter(Boolean) as T[];
  return [];
};

export const DEFAULT_QUARANTINE_ROUTINES: QuarantineRoutineItem[] = [
  {
    id: 'q-deworm-1',
    name: 'Day 1: Broad-Spectrum Deworming (Anthelmintic)',
    dayOffset: 1,
    category: 'deworming',
    completed: false,
  },
  {
    id: 'q-screen-3',
    name: 'Day 3: Baseline Clinical Screening & Temperature Check',
    dayOffset: 3,
    category: 'checkup',
    completed: false,
  },
  {
    id: 'q-vacc-7',
    name: 'Day 7: Core Herd Vaccination (CD&T Clostridial)',
    dayOffset: 7,
    category: 'vaccine',
    completed: false,
  },
  {
    id: 'q-booster-14',
    name: 'Day 14: Deworming Efficacy & FAMACHA Check',
    dayOffset: 14,
    category: 'deworming',
    completed: false,
  },
  {
    id: 'q-hoof-21',
    name: 'Day 21: Hoof Trimming, Disinfection & Skin Inspection',
    dayOffset: 21,
    category: 'hoof',
    completed: false,
  },
  {
    id: 'q-clear-30',
    name: 'Day 30: Final Clinical Biosecurity Assessment',
    dayOffset: 30,
    category: 'clearance',
    completed: false,
  },
];

export const createInitialQuarantineRoutines = (startDateStr: string): QuarantineRoutineItem[] => {
  const start = new Date(startDateStr);
  return DEFAULT_QUARANTINE_ROUTINES.map(r => {
    const routineDate = new Date(start);
    routineDate.setDate(routineDate.getDate() + r.dayOffset);
    return {
      ...r,
      notes: `Scheduled for Day ${r.dayOffset} (${routineDate.toISOString().split('T')[0]})`,
    };
  });
};

export const getQuarantineProgressPercentage = (completedCount: number, totalCount: number = 6): number => {
  if (completedCount <= 0) return 0;
  if (completedCount >= totalCount) return 100;
  if (totalCount === 6) {
    const table: Record<number, number> = {
      1: 15,
      2: 25,
      3: 45,
      4: 60,
      5: 85,
      6: 100,
    };
    return table[completedCount] ?? Math.round((completedCount / totalCount) * 100);
  }
  return Math.min(100, Math.round((completedCount / totalCount) * 100));
};

export const getQuarantineStatus = (
  completedCount: number,
  totalCount: number = 6
): 'In progress' | 'Under review' | 'Ready for clearance' => {
  if (completedCount >= totalCount) {
    return 'Ready for clearance';
  }
  if (completedCount === totalCount - 1) {
    return 'Under review';
  }
  return 'In progress';
};

/**
 * Realistic daily activities map for each day of the 30-day quarantine biosecurity protocol.
 * Divided per day so that each day displays its specific activity on daily tasks.
 */
export const DAILY_QUARANTINE_SCHEDULE: Record<number, string> = {
  1: 'Broad-Spectrum Deworming & Intake Health Exam',
  2: 'Vital Signs & Rectal Temperature Monitoring',
  3: 'Baseline Clinical Screening & Temperature Check',
  4: 'Respiratory Sounds & Appetite Evaluation',
  5: 'Biosecurity Pen Disinfection & Footbath Refresh',
  6: 'Fecal Sample & External Parasite Screening',
  7: 'Core Herd Vaccination (CD&T Clostridial)',
  8: 'Post-Vaccine Reaction & Wellness Observation',
  9: 'Nutritional Adaptation & Rumen Function Audit',
  10: 'Cudding Rhythm & Hydration Inspection',
  11: 'Body Condition Scoring & Mucous Membrane Audit',
  12: 'Isolation Pen Deep Cleaning & Bedding Renewal',
  13: 'Mid-Protocol Clinical Health Evaluation',
  14: 'Deworming Efficacy & FAMACHA Check',
  15: 'Post-Treatment Recovery & Vital Signs Check',
  16: 'Skin, Coat & Dermatitis Screening',
  17: 'Mineral Lick & Clean Water Intake Audit',
  18: 'Locomotion & Gait Analysis',
  19: 'Biosecurity Ward Disinfection & Paddock Sanitation',
  20: 'Pre-Trimming Hoof Wall & Sole Examination',
  21: 'Hoof Trimming, Disinfection & Skin Inspection',
  22: 'Post-Trimming Mobility Assessment',
  23: 'Secondary Contagious Infection Screening',
  24: 'Supplementary Protein & Forage Ration Audit',
  25: 'Follow-Up Temperature & Clinical Observation',
  26: 'Isolation Paddock Hygiene & Barrier Check',
  27: 'Pre-Clearance Weight & Vital Signs Assessment',
  28: 'Final Parasite Screening & Clinical Health Audit',
  29: 'Discharge Preparation & Herd Pen Allocation',
  30: 'Final Clinical Biosecurity Assessment',
};

export const getQuarantineActionForDay = (day: number): string => {
  return DAILY_QUARANTINE_SCHEDULE[day] || (day > 30 ? 'Post-Clearance Health Follow-up' : 'Clinical Biosecurity Observation');
};

/**
 * Single source of truth for the active Quarantine List (shared by QuarantineMonitorWidget and Farm Advisor).
 * Strictly includes living, unsold goats whose status is 'Quarantine' and excludes ghost tags.
 */
export const getActiveQuarantineGoats = (
  goats: GoatRecord[],
  sales: SaleRecord[] = []
): GoatRecord[] => {
  const soldGoatKeys = new Set<string>();
  (sales || []).forEach(s => {
    const gTag = (s.goat_id || '').toUpperCase().trim();
    if (gTag) {
      soldGoatKeys.add(gTag);
      soldGoatKeys.add(gTag.replace(/^#/, ''));
    }
    const tagNum = ((s as any).tag_number || '').toUpperCase().trim();
    if (tagNum) {
      soldGoatKeys.add(tagNum);
      soldGoatKeys.add(tagNum.replace(/^#/, ''));
    }
  });

  return (goats || []).filter(g => {
    const st = (g.status || '').toLowerCase().trim();
    if (st === 'sold' || st === 'dead' || st === 'deceased' || Boolean(g.death_date)) return false;

    // STRICT RULE: Only animals explicitly in Quarantine status belong on the Quarantine List
    if (g.status !== 'Quarantine') return false;

    const gTag = (g.tag_number || '').toUpperCase().trim();
    const gTagClean = gTag.replace(/^#/, '');
    const gId = (g.id || '').toUpperCase().trim();

    // STRICT RULE: Any sold animal must never appear on the Quarantine List
    if (soldGoatKeys.has(gTag) || soldGoatKeys.has(gTagClean) || soldGoatKeys.has(gId)) return false;

    // Exclude ghost auto-generated IDs
    if (/^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(gTag)) return false;

    return true;
  });
};

export interface ActiveQuarantineEntry {
  goat: GoatRecord;
  matchingRecord?: QuarantineRecord;
  tag: string;
  cleanTag: string;
  penLocation: string;
  reason: string;
  startDate: string;
  expectedEndDate: string;
  totalDays: number;
  daysElapsed: number;
  daysRemaining: number;
  completedRoutines: number;
  totalRoutines: number;
  progressPercent: number;
  protocolStatus: 'In progress' | 'Under review' | 'Ready for clearance';
  isOverdueRelease: boolean;
}

const addIsoDays = (isoDate: string, days: number): string => {
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  if (isNaN(d.getTime())) return isoDate;
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

/**
 * Returns enriched active quarantine entries matching the Quarantine List 1-to-1.
 */
export const getActiveQuarantineEntries = (
  goats: GoatRecord[],
  quarantineRecords: QuarantineRecord[] = [],
  sales: SaleRecord[] = [],
  todayStr: string = new Date().toISOString().split('T')[0]
): ActiveQuarantineEntry[] => {
  const activeGoats = getActiveQuarantineGoats(goats, sales);
  const todayMidnight = new Date(`${todayStr.slice(0, 10)}T00:00:00`).getTime();

  return activeGoats.map(goat => {
    const rawTag = (goat.tag_number || '').toUpperCase().trim();
    const cleanTag = rawTag.replace(/^#/, '');
    const tag = rawTag.startsWith('#') ? rawTag : `#${cleanTag}`;

    const matchingRecord = (quarantineRecords || []).find(
      q =>
        q.status === 'Active' &&
        ((q.goat_id || '').toUpperCase().trim().replace(/^#/, '') === cleanTag ||
          q.goat_id === goat.id)
    );

    const penLocation = matchingRecord?.pen_location || 'Isolation Pen 1';
    const reason = matchingRecord?.reason || goat.quarantine_reason || 'Biosecurity Isolation';
    const startDate = (
      goat.quarantine_start_date?.split('T')[0] ||
      matchingRecord?.start_date?.split('T')[0] ||
      todayStr
    );
    const totalDays = Math.max(1, goat.quarantine_days || matchingRecord?.quarantine_days || 30);
    const expectedEndDate = (
      matchingRecord?.expected_end_date?.split('T')[0] ||
      goat.quarantine_end_date?.split('T')[0] ||
      addIsoDays(startDate, totalDays)
    );

    const startMidnight = new Date(`${startDate.slice(0, 10)}T00:00:00`).getTime();
    const daysDiff = isNaN(startMidnight) || isNaN(todayMidnight)
      ? 0
      : Math.floor((todayMidnight - startMidnight) / (1000 * 60 * 60 * 24));
    const daysElapsed = Math.max(1, Math.min(totalDays, daysDiff + 1));
    const daysRemaining = Math.max(0, totalDays - daysElapsed);

    const rawGoatRoutines = ensureArray<QuarantineRoutineItem>(goat.quarantine_routines);
    const rawRecordRoutines = ensureArray<QuarantineRoutineItem>(matchingRecord?.routines);
    const routines: QuarantineRoutineItem[] =
      rawGoatRoutines.length > 0
        ? rawGoatRoutines
        : rawRecordRoutines.length > 0
        ? rawRecordRoutines
        : createInitialQuarantineRoutines(startDate);

    const completedRoutines = routines.filter(r => r.completed).length;
    const totalRoutines = routines.length;
    const progressPercent = getQuarantineProgressPercentage(completedRoutines, totalRoutines);
    const protocolStatus = getQuarantineStatus(completedRoutines, totalRoutines);
    const isOverdueRelease = Boolean(expectedEndDate && expectedEndDate < todayStr);

    return {
      goat,
      matchingRecord,
      tag,
      cleanTag,
      penLocation,
      reason,
      startDate,
      expectedEndDate,
      totalDays,
      daysElapsed,
      daysRemaining,
      completedRoutines,
      totalRoutines,
      progressPercent,
      protocolStatus,
      isOverdueRelease,
    };
  });
};

