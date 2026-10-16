import { GoatRecord, KidGrowthRecord, BreedingRecord } from '../types';

/**
 * Minimum breeding maturity threshold in commercial goat farming.
 * Goats under 8 months (~240 days) are biologically immature doelings and bucklings.
 * Enrolling immature animals causes stunted growth, dystocia, or reproductive failure.
 */
export const MIN_BREEDING_AGE_MONTHS = 8;
export const MIN_BREEDING_AGE_DAYS = 240;
export const MIN_DOE_BREEDING_AGE_MONTHS = 8;
export const MIN_BUCK_BREEDING_AGE_MONTHS = 8;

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
 * Determine if an animal is eligible for breeding management.
 * Must be active, match required gender, and not be an underage kid (< 8 months).
 */
export function isBreedingEligible(
  goat: GoatRecord,
  expectedGender?: 'Female' | 'Male',
  kidGrowthRecords?: KidGrowthRecord[]
): boolean {
  if (!goat) return false;

  const status = goat.status || 'Active';
  if (status !== 'Active' && status !== 'Pregnant') {
    return false;
  }

  if (expectedGender) {
    const gGender = (goat.gender || (goat as any).sex || '').toLowerCase();
    if (gGender !== expectedGender.toLowerCase()) {
      return false;
    }
  }

  if (isGoatKid(goat, kidGrowthRecords)) {
    return false;
  }

  return true;
}

/**
 * Return human-readable reason why an animal cannot be enrolled into breeding.
 */
export function getBreedingIneligibilityMessage(
  goat: GoatRecord,
  expectedGender?: 'Female' | 'Male',
  kidGrowthRecords?: KidGrowthRecord[]
): string | null {
  if (!goat) return 'Animal record not found.';

  const gGender = (goat.gender || (goat as any).sex || '').toLowerCase();
  if (expectedGender && gGender !== expectedGender.toLowerCase()) {
    return `Animal is ${goat.gender}, but a ${expectedGender} is required.`;
  }

  if (goat.status && goat.status !== 'Active' && goat.status !== 'Pregnant') {
    return `Animal has status "${goat.status}". Only Active animals can be bred.`;
  }

  if (isGoatKid(goat, kidGrowthRecords)) {
    const ageDays = getGoatAgeDays(goat.dob);
    const ageLabel = ageDays !== null ? formatGoatAgeShort(goat.dob) : 'Kid';
    return `Tag ${goat.tag_number} is immature (${ageLabel}). Goats must be at least 8 months old to breed.`;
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

export type GoatGroup = 'A' | 'B' | 'C' | 'D';

/**
 * Returns the permitted mating partner group for a given group.
 * Rule: Group A can only mate with Group D (and D with A).
 *       Group B can only mate with Group C (and C with B).
 */
export function getCompatibleMatingGroup(group?: string | null): GoatGroup | null {
  if (!group) return null;
  const g = group.trim().toUpperCase();
  if (g === 'A') return 'D';
  if (g === 'D') return 'A';
  if (g === 'B') return 'C';
  if (g === 'C') return 'B';
  return null;
}

/**
 * Validates whether two goats can mate based on their genetic lineage groups.
 */
export function checkGroupMatingCompatibility(
  groupFemale?: string | null,
  groupMale?: string | null
): { compatible: boolean; message?: string } {
  if (!groupFemale || !groupMale) {
    return { compatible: true };
  }
  const f = groupFemale.trim().toUpperCase();
  const m = groupMale.trim().toUpperCase();

  const isAD = (f === 'A' && m === 'D') || (f === 'D' && m === 'A');
  const isBC = (f === 'B' && m === 'C') || (f === 'C' && m === 'B');

  if (isAD || isBC) {
    return { compatible: true };
  }

  const expectedPartner = getCompatibleMatingGroup(f);
  return {
    compatible: false,
    message: `Incompatible Mating Groups: Doe is in Group ${f} and Buck is in Group ${m}. Group ${f} is restricted to mating only with Group ${expectedPartner || 'D'}.`,
  };
}

