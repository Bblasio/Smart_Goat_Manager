import { GoatRecord, HealthRecord, MortalityRecord, SaleRecord, KidGrowthRecord } from '../types';

/**
 * Returns a Set of uppercase identifiers (ID, tag_number, name, kid_tag)
 * for all animals that are Sold or Dead so they are never counted as active on-farm clinical cases.
 */
export function getSoldOrDeadIdentifiers(
  goats: GoatRecord[] = [],
  sales: SaleRecord[] = [],
  mortalities: MortalityRecord[] = [],
  kidGrowthRecords: KidGrowthRecord[] = []
): Set<string> {
  const soldOrDead = new Set<string>();

  goats
    .filter(g => g.status === 'Sold' || g.status === 'Dead' || (g as any).status === 'Deceased')
    .forEach(g => {
      if (g.id) soldOrDead.add(g.id.trim().toUpperCase());
      if (g.tag_number) soldOrDead.add(g.tag_number.trim().toUpperCase());
      if (g.name) soldOrDead.add(g.name.trim().toUpperCase());
    });

  sales.forEach(s => {
    if (s.goat_id) soldOrDead.add(s.goat_id.trim().toUpperCase());
  });

  mortalities.forEach(m => {
    if (m.goat_id) soldOrDead.add(m.goat_id.trim().toUpperCase());
    if (m.goat_name) soldOrDead.add(m.goat_name.trim().toUpperCase());
  });

  kidGrowthRecords
    .filter(k => k.status === 'Sold' || (k as any).status === 'Dead')
    .forEach(k => {
      if (k.id) soldOrDead.add(k.id.trim().toUpperCase());
      if (k.kid_tag) soldOrDead.add(k.kid_tag.trim().toUpperCase());
      if (k.kid_name) soldOrDead.add(k.kid_name.trim().toUpperCase());
    });

  return soldOrDead;
}

/**
 * Determines whether a single HealthRecord represents an active Medical Treatment
 * for an animal currently on the farm.
 *
 * Rules:
 * 1. Excludes any animal that is Sold or Deceased.
 * 2. Excludes records explicitly marked as 'Recovered' or 'Healthy'.
 * 3. Includes records with status 'Under Treatment', 'Critical', 'Observation', 'Quarantined',
 *    or checkup_type 'Illness', 'Emergency', 'Treatment', or non-routine clinical conditions.
 */
export function isActiveMedicalTreatmentRecord(
  record: HealthRecord,
  soldOrDeadSet: Set<string>
): boolean {
  const cleanGoatId = (record.goat_id || '').trim().toUpperCase();
  if (!cleanGoatId || soldOrDeadSet.has(cleanGoatId)) {
    return false;
  }

  const statusLower = (record.status || '').trim().toLowerCase();
  const typeLower = (record.checkup_type || '').trim().toLowerCase();
  const condLower = (record.condition || '').trim().toLowerCase();
  const treatLower = (record.treatment || '').trim().toLowerCase();

  // Resolved or explicitly healthy routine records are not active treatments
  if (statusLower === 'recovered' || statusLower === 'healthy') {
    return false;
  }

  // Active clinical statuses or illness checkup types
  if (
    statusLower === 'under treatment' ||
    statusLower === 'critical' ||
    statusLower === 'observation' ||
    statusLower === 'quarantined' ||
    typeLower === 'illness' ||
    typeLower === 'emergency' ||
    typeLower === 'treatment'
  ) {
    return true;
  }

  // Exclude routine checkups, routine vaccinations, or routine preventive deworming without illness status
  const isRoutineOrVaccine =
    typeLower === 'routine' ||
    typeLower === 'vaccination' ||
    typeLower === 'deworming' ||
    typeLower === 'pregnancy check' ||
    condLower.includes('routine') ||
    condLower.includes('healthy') ||
    condLower.includes('normal') ||
    condLower.includes('general check') ||
    condLower.includes('preventive') ||
    treatLower.includes('vaccin') ||
    treatLower.includes('cd/t') ||
    treatLower.includes('booster');

  return !isRoutineOrVaccine && Boolean(condLower);
}

/**
 * Computes unified, synchronized Medical Treatment and Quarantine metrics across:
 * - Dashboard Executive Summary Badges
 * - Health & Vet -> Medical Treatment Record Tab
 * - Herd Records Header Badges
 * - Reports & Analytics -> Smart Recommendations & Duration Report Modal
 */
export function getUnifiedMedicalTreatmentSummary(
  goats: GoatRecord[] = [],
  health: HealthRecord[] = [],
  sales: SaleRecord[] = [],
  mortalities: MortalityRecord[] = [],
  kidGrowthRecords: KidGrowthRecord[] = []
) {
  const soldOrDeadSet = getSoldOrDeadIdentifiers(goats, sales, mortalities, kidGrowthRecords);

  // All active medical treatment records for living on-farm animals
  const activeTreatmentRecords = health.filter(h =>
    isActiveMedicalTreatmentRecord(h, soldOrDeadSet)
  );

  // Map of unique goat tag -> latest active treatment record
  const uniqueTreatedGoatsMap = new Map<string, HealthRecord>();
  activeTreatmentRecords.forEach(h => {
    const tag = (h.goat_id || '').trim().toUpperCase();
    if (!tag) return;
    const existing = uniqueTreatedGoatsMap.get(tag);
    if (!existing || new Date(h.checkup_date).getTime() >= new Date(existing.checkup_date).getTime()) {
      uniqueTreatedGoatsMap.set(tag, h);
    }
  });

  // Living on-farm goats in Quarantine status
  const quarantinedGoats = goats.filter(g => {
    const tag = (g.tag_number || '').trim().toUpperCase();
    const id = (g.id || '').trim().toUpperCase();
    if (g.status === 'Sold' || g.status === 'Dead' || soldOrDeadSet.has(tag) || soldOrDeadSet.has(id)) {
      return false;
    }
    return g.status === 'Quarantine';
  });

  const quarantinedTagSet = new Set<string>(
    quarantinedGoats.map(g => (g.tag_number || g.id || '').trim().toUpperCase()).filter(Boolean)
  );

  // Combined unique animals under medical care or quarantine
  const allCareAnimalsMap = new Map<string, { tag: string; label: string; condition: string; status: string }>();

  uniqueTreatedGoatsMap.forEach((rec, tag) => {
    allCareAnimalsMap.set(tag, {
      tag: rec.goat_id,
      label: `${rec.goat_id} (${rec.condition || rec.status || 'Under Treatment'})`,
      condition: rec.condition || 'Under Treatment',
      status: rec.status || 'Under Treatment',
    });
  });

  quarantinedGoats.forEach(g => {
    const tag = (g.tag_number || g.id || '').trim().toUpperCase();
    if (tag && !allCareAnimalsMap.has(tag)) {
      allCareAnimalsMap.set(tag, {
        tag: g.tag_number || g.id,
        label: `${g.tag_number || g.id} (Quarantine)`,
        condition: g.quarantine_reason || g.health_notes || 'Biosecurity Quarantine',
        status: 'Quarantine',
      });
    }
  });

  return {
    soldOrDeadSet,
    /** All active clinical treatment records (matches Medical Treatment tab in HealthCareView) */
    activeTreatmentRecords,
    /** Number of active medical treatment records */
    underTreatmentRecordsCount: activeTreatmentRecords.length,
    /** Number of unique living animals under medical treatment */
    underTreatmentAnimalsCount: uniqueTreatedGoatsMap.size,
    /** Unique goat tags currently under medical treatment */
    underTreatmentTagSet: new Set(uniqueTreatedGoatsMap.keys()),
    /** Living on-farm goats in Quarantine */
    quarantinedGoats,
    quarantinedCount: quarantinedGoats.length,
    quarantinedTagSet,
    /** Combined unique animals either Under Treatment or in Quarantine */
    combinedCareCount: allCareAnimalsMap.size,
    combinedCareLabels: Array.from(allCareAnimalsMap.values()).map(v => v.label),
    combinedCareItems: Array.from(allCareAnimalsMap.values()),
  };
}
