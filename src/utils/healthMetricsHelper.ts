import { GoatRecord, HealthRecord, SaleRecord, MortalityRecord, KidGrowthRecord } from '../types';

function addNormalizedKey(set: Set<string>, val?: string) {
  if (!val) return;
  const upper = val.trim().toUpperCase();
  if (!upper) return;
  set.add(upper);
  const noHash = upper.replace(/^#+/, '').trim();
  if (noHash) set.add(noHash);
}

export function normalizeAnimalKey(val?: string): string {
  return (val || '').replace(/^#+/, '').trim().toUpperCase();
}

export function isGoatStatusExited(status?: string, deathDate?: string): boolean {
  const st = (status || '').trim().toLowerCase();
  return st === 'sold' || st === 'dead' || st === 'deceased' || Boolean(deathDate);
}

/**
 * Returns a Set of uppercase goat identifiers (both raw and `#`-stripped tag numbers and IDs)
 * that are either sold or deceased.
 */
export function getSoldOrDeadIdentifiers(
  goats: GoatRecord[] = [],
  sales: SaleRecord[] = [],
  mortalities: MortalityRecord[] = [],
  kidGrowthRecords: KidGrowthRecord[] = []
): Set<string> {
  const set = new Set<string>();

  goats.forEach(g => {
    if (isGoatStatusExited(g.status, g.death_date)) {
      addNormalizedKey(set, g.tag_number);
      addNormalizedKey(set, g.id);
    }
  });

  sales.forEach(s => {
    addNormalizedKey(set, s.goat_id);
    addNormalizedKey(set, (s as any).tag_number);
  });

  mortalities.forEach(m => {
    addNormalizedKey(set, m.goat_id);
  });

  kidGrowthRecords.forEach(k => {
    if (isGoatStatusExited(k.status)) {
      addNormalizedKey(set, k.kid_tag);
      addNormalizedKey(set, k.id);
    }
  });

  return set;
}

export function isIdentifierSoldOrDead(identifier: string | undefined, soldOrDeadSet: Set<string>): boolean {
  if (!identifier) return false;
  const upper = identifier.trim().toUpperCase();
  const clean = upper.replace(/^#+/, '').trim();
  return soldOrDeadSet.has(upper) || (Boolean(clean) && soldOrDeadSet.has(clean));
}

export function getAnimalExitDateMap(
  goats: GoatRecord[] = [],
  sales: SaleRecord[] = [],
  mortalities: MortalityRecord[] = []
): Map<string, string> {
  const map = new Map<string, string>();
  const setDate = (key: string | undefined, dateStr: string | undefined) => {
    if (!key || !dateStr) return;
    const clean = normalizeAnimalKey(key);
    const iso = dateStr.split('T')[0];
    if (!clean || !iso) return;
    const existing = map.get(clean);
    if (!existing || iso < existing) {
      map.set(clean, iso);
    }
  };

  goats.forEach(g => {
    if (g.death_date) {
      setDate(g.tag_number, g.death_date);
      setDate(g.id, g.death_date);
    }
  });
  mortalities.forEach(m => {
    if (m.death_date) setDate(m.goat_id, m.death_date);
  });
  sales.forEach(s => {
    if (s.sale_date) {
      setDate(s.goat_id, s.sale_date);
      setDate((s as any).tag_number, s.sale_date);
    }
  });

  return map;
}

export interface UnifiedMedicalTreatmentSummary {
  activeTreatmentRecords: HealthRecord[];
  quarantinedGoats: GoatRecord[];
  combinedCareLabels: string[];
}

/**
 * Computes unified clinical summary of animals currently needing medical attention,
 * under treatment, or in isolation / quarantine pen.
 */
export function getUnifiedMedicalTreatmentSummary(
  goats: GoatRecord[] = [],
  health: HealthRecord[] = [],
  sales: SaleRecord[] = [],
  mortalities: MortalityRecord[] = [],
  kidGrowthRecords: KidGrowthRecord[] = []
): UnifiedMedicalTreatmentSummary {
  const soldOrDead = getSoldOrDeadIdentifiers(goats, sales, mortalities, kidGrowthRecords);

  // Active health treatment records (excluding records for animals that have been sold or died)
  const activeTreatmentRecords = health.filter(h => {
    const cleanTag = (h.goat_id || '').trim().toUpperCase();
    if (soldOrDead.has(cleanTag)) return false;
    const s = h.status || '';
    return s === 'Under Treatment' || s === 'Critical' || s === 'Observation';
  });

  // Quarantined goats that are active on farm
  const quarantinedGoats = goats.filter(g => {
    const cleanTag = (g.tag_number || '').trim().toUpperCase();
    const cleanId = (g.id || '').trim().toUpperCase();
    if (soldOrDead.has(cleanTag) || soldOrDead.has(cleanId)) return false;
    return g.status === 'Quarantine';
  });

  const careLabelsSet = new Set<string>();
  activeTreatmentRecords.forEach(h => {
    if (h.goat_id) careLabelsSet.add(h.goat_id.trim());
  });
  quarantinedGoats.forEach(g => {
    if (g.tag_number) careLabelsSet.add(g.tag_number.trim());
  });

  return {
    activeTreatmentRecords,
    quarantinedGoats,
    combinedCareLabels: Array.from(careLabelsSet),
  };
}
