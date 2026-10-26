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
