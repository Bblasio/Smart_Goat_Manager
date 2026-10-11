import { GoatRecord, HealthRecord, SaleRecord, MortalityRecord, KidGrowthRecord } from '../types';

/**
 * Returns a Set of uppercase goat identifiers (tag numbers and IDs) that are either sold or deceased.
 */
export function getSoldOrDeadIdentifiers(
  goats: GoatRecord[] = [],
  sales: SaleRecord[] = [],
  mortalities: MortalityRecord[] = [],
  kidGrowthRecords: KidGrowthRecord[] = []
): Set<string> {
  const set = new Set<string>();

  goats.forEach(g => {
    if (g.status === 'Sold' || g.status === 'Dead') {
      if (g.tag_number) set.add(g.tag_number.trim().toUpperCase());
      if (g.id) set.add(g.id.trim().toUpperCase());
    }
  });

  sales.forEach(s => {
    if (s.goat_id) set.add(s.goat_id.trim().toUpperCase());
  });

  mortalities.forEach(m => {
    if (m.goat_id) set.add(m.goat_id.trim().toUpperCase());
  });

  kidGrowthRecords.forEach(k => {
    if (k.status === 'Sold' || (k as any).status === 'Dead') {
      if (k.kid_tag) set.add(k.kid_tag.trim().toUpperCase());
      if (k.id) set.add(k.id.trim().toUpperCase());
    }
  });

  return set;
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
