import { GoatRecord, KidGrowthRecord, BreedingRecord } from '../types';
import { getGoatAgeInMonths } from './dateHelper';

/**
 * Commercial goat breeding conditioning rules:
 * - Age: 12 months or more (1 year)
 * - Live weight: 35 kg or more for Bucks, 25 kg or more for Does
 */
export const MIN_BREEDING_AGE_MONTHS = 12;
export const MIN_BREEDING_AGE_DAYS = 365;
export const MIN_DOE_BREEDING_AGE_MONTHS = 12;
export const MIN_BUCK_BREEDING_AGE_MONTHS = 12;
export const MIN_DOE_BREEDING_WEIGHT_KG = 25;
export const MIN_BUCK_BREEDING_WEIGHT_KG = 35;

/**
 * Calculate age in days from a date string (YYYY-MM-DD or ISO).
 */
export function getGoatAgeDays(dob?: string | null): number | null {
  if (!dob) return null;
  try {
    const birth = new Date(dob);
    if (isNaN(birth.getTime())) return null;
    const now = new Date();
    const diffMs = now.getTime() - birth.getTime();
    if (diffMs < 0) return 0;
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
  } catch {
    return null;
  }
}

/**
 * Format goat age into concise string (e.g., "1yr 4mos", "6 mos", "3 wks").
 */
export function formatGoatAgeShort(dob?: string | null): string {
  const days = getGoatAgeDays(dob);
  if (days === null) return 'Adult';
  if (days < 7) return `${days}d`;
  if (days < 30) return `${Math.floor(days / 7)}wks`;
  if (days < 365) return `${Math.floor(days / 30.4)}mos`;
  const yrs = Math.floor(days / 365.25);
  const remMos = Math.floor((days % 365.25) / 30.4);
  return remMos > 0 ? `${yrs}y ${remMos}m` : `${yrs}y`;
}

/**
 * Check if a goat is considered a young kid (under minimum breeding age of 8 months).
 * Uses multiple safeguards:
 * 1. Explicit age from date of birth (< 240 days / 8 months)
 * 2. Presence in active nursery / kid growth records (un-graduated)
 * 3. Tag conventions (e.g. prefix KD- or nursery status)
 */
export function isGoatKid(
  goatOrDob: GoatRecord | string | null | undefined,
  kidGrowthRecordsOrThreshold?: KidGrowthRecord[] | number
): boolean {
  if (!goatOrDob) return false;

  const thresholdDays = typeof kidGrowthRecordsOrThreshold === 'number'
    ? kidGrowthRecordsOrThreshold * 30.4
    : MIN_BREEDING_AGE_DAYS;
  const kidGrowthRecords = Array.isArray(kidGrowthRecordsOrThreshold) ? kidGrowthRecordsOrThreshold : undefined;

  // Case 1: String DOB passed directly
  if (typeof goatOrDob === 'string') {
    const days = getGoatAgeDays(goatOrDob);
    if (days !== null && days < thresholdDays) {
      return true;
    }
    return false;
  }

  // Case 2: GoatRecord passed
  const goat = goatOrDob as GoatRecord;
  const tagClean = (goat.tag_number || '').trim().toUpperCase();

  // 1. Check if DOB confirms age under 8 months (240 days)
  if (goat.dob) {
    const days = getGoatAgeDays(goat.dob);
    if (days !== null && days < MIN_BREEDING_AGE_DAYS) {
      return true;
    }
  }

  // 2. Check if goat exists in active kid growth tracking records
  if (kidGrowthRecords && kidGrowthRecords.length > 0) {
    const match = kidGrowthRecords.find(k => {
      const kidTag = (k.kid_tag || '').trim().toUpperCase();
      return kidTag === tagClean || (k.id && k.id === goat.id);
    });
    if (match) {
      if (match.status === 'Nursing' || match.status === 'Weaned') {
        return true;
      }
      if (match.dob) {
        const days = getGoatAgeDays(match.dob);
        if (days !== null && days < MIN_BREEDING_AGE_DAYS) {
          return true;
        }
      }
    }
  }

  // 3. Status checks
  const statusLower = (goat.status || '').toLowerCase();
  if (statusLower === 'kid' || statusLower === 'nursing' || statusLower === 'weaned') {
    return true;
  }

  // 4. Tag prefix indicator when DOB is unspecified but tag is KD-
  if (!goat.dob && tagClean.startsWith('KD-')) {
    return true;
  }

  return false;
}

/**
 * Determine if an animal is eligible for pre-breeding / breeding management:
 * 1. Alive on farm (not Dead, Sold, or Deceased)
 * 2. Matches required gender ('Female' or 'Male')
 * 3. Age: 12 months (1 year) or more (from DOB if provided)
 * 4. Weight: 35 kg+ for Bucks, 25 kg+ for Does (if weight recorded)
 */
export function isBreedingEligible(
  goat: GoatRecord,
  expectedGender?: 'Female' | 'Male',
  _kidGrowthRecords?: KidGrowthRecord[]
): boolean {
  if (!goat) return false;

  const st = (goat.status || 'Active').toLowerCase();
  // Strictly enforce Active status only (Sick, Quarantine, Under Treatment, Dead, Sold, Pregnant are excluded)
  if (st !== 'active') {
    return false;
  }

  const gGender = (goat.gender || (goat as any).sex || '').toLowerCase();
  if (expectedGender && gGender !== expectedGender.toLowerCase()) {
    return false;
  }

  const isFemale = gGender === 'female';

  // 1. Age condition: 12 months (1 year) or more
  if (goat.dob) {
    const ageMonths = getGoatAgeInMonths(goat.dob);
    if (ageMonths !== null && ageMonths < 12) {
      return false;
    }
  }

  // 2. Weight condition: 35 kg+ for males (Bucks), 25 kg+ for females (Does)
  const rawWeight = goat.weight_kg ?? (goat as any).weight;
  const numWeight = typeof rawWeight === 'string' ? parseFloat(rawWeight) : typeof rawWeight === 'number' ? rawWeight : null;
  if (numWeight !== null && !isNaN(numWeight)) {
    const minWeight = isFemale ? 25 : 35;
    if (numWeight < minWeight) {
      return false;
    }
  }

  return true;
}

/**
 * Return human-readable reason why an animal cannot be enrolled into breeding.
 */
export function getBreedingIneligibilityMessage(
  goat: GoatRecord,
  expectedGender?: 'Female' | 'Male',
  _kidGrowthRecords?: KidGrowthRecord[]
): string | null {
  if (!goat) return 'Animal record not found.';

  const gGender = (goat.gender || (goat as any).sex || '').toLowerCase();
  if (expectedGender && gGender !== expectedGender.toLowerCase()) {
    return `Animal is ${goat.gender}, but a ${expectedGender} is required.`;
  }

  const st = (goat.status || 'Active').toLowerCase();
  if (st === 'dead' || st === 'sold' || st === 'deceased') {
    return `Animal is marked as ${goat.status}.`;
  }

  const isFemale = gGender === 'female';
  if (goat.dob) {
    const ageMonths = getGoatAgeInMonths(goat.dob);
    if (ageMonths !== null && ageMonths < 12) {
      return `Tag ${goat.tag_number} is only ${ageMonths} months old. Minimum breeding age is 12 months (1 year).`;
    }
  }

  const rawWeight = goat.weight_kg ?? (goat as any).weight;
  const numWeight = typeof rawWeight === 'string' ? parseFloat(rawWeight) : typeof rawWeight === 'number' ? rawWeight : null;
  const minWeight = isFemale ? 25 : 35;
  if (numWeight !== null && !isNaN(numWeight) && numWeight < minWeight) {
    return `Tag ${goat.tag_number} weighs ${numWeight}kg. Minimum breeding weight is ${minWeight}kg (${isFemale ? 'Doe' : 'Buck'}).`;
  }

  return null;
}

/**
 * Returns the definitive list of active confirmed pregnant records matching the
 * Pregnancy & Kidding module in Breeding.
 *
 * Mating records confirmed from mating (conception_status === 'Confirmed' or pregnancy_status === 'Confirmed')
 * that have not yet delivered (status !== 'Delivered') and have not failed (status !== 'Failed', status !== 'Aborted', conception_status !== 'Failed').
 * Strictly only confirmed does on Pregnancy & Kidding.
 */
export function getActiveConfirmedPregnancies(
  breeding: BreedingRecord[] = [],
  _goats: GoatRecord[] = [],
  _kidGrowthRecords: KidGrowthRecord[] = []
): BreedingRecord[] {
  const seenDamTags = new Set<string>();
  const list: BreedingRecord[] = [];

  (breeding || []).forEach(b => {
    const isConfirmed = b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed';
    const notDelivered = b.status !== 'Delivered' && b.status !== 'Failed' && b.conception_status !== 'Failed';

    const isActive = b.status === 'Active' || !b.status;

    if (isConfirmed && notDelivered && isActive) {
      const cleanDam = (b.female_id || '').trim().toUpperCase();
      if (cleanDam && !seenDamTags.has(cleanDam)) {
        seenDamTags.add(cleanDam);
        list.push(b);
      } else if (!cleanDam) {
        list.push(b);
      }
    }
  });

  return list;
}

/**
 * Parses any group string into standard 'A' | 'B' | 'C' | 'D' or null if unassigned.
 */
export function parseGoatGroup(raw?: string | null): ('A' | 'B' | 'C' | 'D') | null {
  if (!raw) return null;
  const clean = raw.trim().toUpperCase();
  if (clean === 'A' || clean === 'B' || clean === 'C' || clean === 'D') return clean;
  return null;
}

/**
 * Normalizes any group string into standard 'A' | 'B' | 'C' | 'D'.
 */
export function normalizeGoatGroup(raw?: string | null): 'A' | 'B' | 'C' | 'D' {
  const p = parseGoatGroup(raw);
  return p || 'A';
}

/**
 * Permitted mating groups for a given partner group.
 * Group A mates with Group B, C, and D.
 * Same-group mating (e.g. A x A) is strictly prohibited to prevent inbreeding.
 */
export function getPermittedMatingGroups(group?: string | null): ('A' | 'B' | 'C' | 'D')[] {
  const s = parseGoatGroup(group);
  if (!s) return ['A', 'B', 'C', 'D'];
  switch (s) {
    case 'A':
      return ['B', 'C', 'D'];
    case 'B':
      return ['A', 'C', 'D'];
    case 'C':
      return ['A', 'B', 'D'];
    case 'D':
      return ['A', 'B', 'C'];
  }
}

/**
 * Evaluates compatibility of a Sire and Dam group pairing.
 */
export function isMatingPairGroupCompatible(
  sireGroup?: string | null,
  damGroup?: string | null
): { compatible: boolean; reason?: string } {
  const s = normalizeGoatGroup(sireGroup);
  const d = normalizeGoatGroup(damGroup);

  if (s === d) {
    return {
      compatible: false,
      reason: `Group ${s} cannot mate with Group ${d}. Inbreeding prevention rule requires Group ${s} to mate with Group ${getPermittedMatingGroups(s).join(', ')}.`,
    };
  }

  const permitted = getPermittedMatingGroups(s);
  if (!permitted.includes(d)) {
    return {
      compatible: false,
      reason: `Sire in Group ${s} is only permitted to mate with Does in Groups ${permitted.join(', ')}.`,
    };
  }

  return { compatible: true };
}

/**
 * Visual styling classes for herd groups (A, B, C, D).
 */
export function getGroupBadgeStyle(group?: string | null): {
  badge: string;
  pill: string;
  border: string;
  text: string;
  bgLight: string;
} {
  const g = normalizeGoatGroup(group);
  switch (g) {
    case 'A':
      return {
        badge: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        pill: 'bg-[#0F6E56] text-white',
        border: 'border-emerald-300 dark:border-emerald-700',
        text: 'text-emerald-800 dark:text-emerald-300',
        bgLight: 'bg-emerald-50/70 dark:bg-emerald-950/40',
      };
    case 'B':
      return {
        badge: 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800',
        pill: 'bg-teal-600 text-white',
        border: 'border-teal-300 dark:border-teal-700',
        text: 'text-teal-800 dark:text-teal-300',
        bgLight: 'bg-teal-50/70 dark:bg-teal-950/40',
      };
    case 'C':
      return {
        badge: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        pill: 'bg-amber-600 text-white',
        border: 'border-amber-300 dark:border-amber-700',
        text: 'text-amber-700 dark:text-amber-300',
        bgLight: 'bg-amber-50/70 dark:bg-amber-950/40',
      };
    case 'D':
      return {
        badge: 'bg-emerald-100/80 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700',
        pill: 'bg-[#0e382c] text-white',
        border: 'border-emerald-400 dark:border-emerald-700',
        text: 'text-emerald-900 dark:text-emerald-200',
        bgLight: 'bg-emerald-100/60 dark:bg-emerald-950/50',
      };
  }
}


