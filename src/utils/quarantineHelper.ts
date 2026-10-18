import { GoatRecord, QuarantineRecord, QuarantineRoutineItem } from '../types';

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
