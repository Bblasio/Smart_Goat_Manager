import { GoatRecord, BreedingRecord, SaleRecord, MortalityRecord, KidGrowthRecord } from '../types';
import { getActiveConfirmedPregnancies } from './breedingHelper';

export interface LivestockMetricsResult {
  totalRegistered: number;
  remainingCount: number; // Animals remaining on the herd (Does + Bucks + Kids remaining)
  onFarmCount: number;    // All living livestock on farm
  activeCount: number;    // Active healthy animals in herd registry
  doesCount: number;      // Does (female goats remaining in herd registry)
  bucksCount: number;     // Bucks (male goats remaining in herd registry)
  kidsCount: number;      // Kids (kids remaining in nursery / herd)
  pregnantCount: number;  // Confirmed active pregnancies from confirmed pregnancy list
  quarantineCount: number;// Isolated in quarantine bay
  soldCount: number;      // Animals sold
  deceasedCount: number;  // Animals dead/deceased
  malesCount: number;     // Remaining bucks/males
  femalesCount: number;   // Remaining does/females
  metaMap: Map<string, {
    effectiveStatus: 'Active' | 'Pregnant' | 'Quarantine' | 'Sold' | 'Dead';
    saleRecord?: SaleRecord;
  }>;
}

/**
 * Shared, precise livestock status & census calculator.
 * Harmonized 100% with Animal Record Registry (RecordsView) and Firebase Realtime Database.
 */
export function calculateLivestockMetrics({
  goats = [],
  sales = [],
  mortalities = [],
  breeding = [],
  kidGrowthRecords = [],
}: {
  goats: GoatRecord[];
  sales?: SaleRecord[];
  mortalities?: MortalityRecord[];
  breeding?: BreedingRecord[];
  quarantine?: any[];
  kidGrowthRecords?: KidGrowthRecord[];
}): LivestockMetricsResult {
  // Sales map for quick lookup by tag, id, or name
  const salesMap = new Map<string, SaleRecord>();
  (sales || []).forEach(s => {
    if (s.goat_id) {
      salesMap.set(s.goat_id.trim().toUpperCase(), s);
    }
  });

  // Mortalities map from Health & Vet mortality logs
  const mortalitiesMap = new Map<string, MortalityRecord>();
  (mortalities || []).forEach(m => {
    if (m.goat_id) {
      mortalitiesMap.set(m.goat_id.trim().toUpperCase(), m);
    }
  });

  // Confirmed active breeding does fetched directly from Pregnancy & Kidding module
  // Strictly only confirmed does on Pregnancy & Kidding that are not sold or dead
  const activeConfirmedDams = new Set<string>();
  const activeBreedingMap = new Map<string, BreedingRecord>();
  const confirmedPregnanciesList = getActiveConfirmedPregnancies(breeding, goats, kidGrowthRecords);
  confirmedPregnanciesList.forEach((b: BreedingRecord) => {
    const damId = (b.female_id || '').trim().toUpperCase();
    if (damId && !salesMap.has(damId) && !mortalitiesMap.has(damId)) {
      activeConfirmedDams.add(damId);
      activeBreedingMap.set(damId, b);
    }
  });

  // Kid nursery tags lookup: Strictly living kids from actual kid records, no prepopulated data
  const livingKidTags = new Set<string>();
  (kidGrowthRecords || []).forEach(k => {
    const kTag = (k.kid_tag || k.id || '').trim().toUpperCase();
    const isDead = mortalitiesMap.has(kTag);
    if (k.status !== 'Sold' && !isDead && kTag) {
      livingKidTags.add(kTag);
    }
  });

  const metaMap = new Map<string, {
    effectiveStatus: 'Active' | 'Pregnant' | 'Quarantine' | 'Sold' | 'Dead';
    saleRecord?: SaleRecord;
  }>();

  let soldCount = 0;
  let deceasedCount = 0;
  let quarantineCount = 0;
  let activeCount = 0;
  let doesCount = 0;
  let bucksCount = 0;

  for (const g of goats) {
    const cleanTag = (g.tag_number || '').trim().toUpperCase();
    const cleanId = (g.id || '').trim().toUpperCase();
    const cleanName = (g.name || '').trim().toUpperCase();

    let effectiveStatus: 'Active' | 'Pregnant' | 'Quarantine' | 'Sold' | 'Dead' = 'Active';

    // 1. Matched in Health & Vet mortality logs or Direct Dead status on goat
    const isMortalityLog = Boolean(
      (cleanTag && mortalitiesMap.has(cleanTag)) ||
      (cleanId && mortalitiesMap.has(cleanId)) ||
      (cleanName && mortalitiesMap.has(cleanName))
    );

    if (g.status === 'Dead' || (g.status as any) === 'Deceased' || isMortalityLog) {
      effectiveStatus = 'Dead';
    }
    // 2. Direct Sold status on goat or matched in Sales transactions
    else if (
      g.status === 'Sold' ||
      (cleanTag && salesMap.has(cleanTag)) ||
      (cleanId && salesMap.has(cleanId)) ||
      (cleanName && salesMap.has(cleanName))
    ) {
      effectiveStatus = 'Sold';
    }
    // 3. Quarantine status on goat
    else if (g.status === 'Quarantine') {
      effectiveStatus = 'Quarantine';
    }
    // 4. Pregnant: strictly confirmed active does from Pregnancy & Kidding records
    else if (
      (cleanTag && activeConfirmedDams.has(cleanTag)) ||
      (cleanId && activeConfirmedDams.has(cleanId))
    ) {
      effectiveStatus = 'Pregnant';
    } else {
      effectiveStatus = (g.status as any) || 'Active';
    }

    const saleRecord =
      (cleanTag && salesMap.get(cleanTag)) ||
      (cleanId && salesMap.get(cleanId)) ||
      (cleanName ? salesMap.get(cleanName) : undefined);

    metaMap.set(g.id, { effectiveStatus, saleRecord });

    if (effectiveStatus === 'Sold') {
      soldCount++;
    } else if (effectiveStatus === 'Dead') {
      deceasedCount++;
    } else {
      // Animal is living on the herd (not dead, not sold)
      if (effectiveStatus === 'Quarantine') {
        quarantineCount++;
      } else {
        activeCount++;
      }

      // Distinguish Does and Bucks in herd
      const isMale = (g.gender || '').toLowerCase().startsWith('m');
      if (isMale) {
        bucksCount++;
      } else {
        doesCount++;
      }
    }
  }

  // Ensure total deceased count matches Health mortality logs
  const totalDeceased = (mortalities || []).length || deceasedCount;

  // Total living kids = only real registered kids from Nursery / kid records
  const totalKidsCount = livingKidTags.size;

  // Total animals remaining on the herd = Does + Bucks + Kids
  const remainingCount = doesCount + bucksCount + totalKidsCount;

  // Pregnancy count: strictly confirmed active does that are on Pregnancy & Kidding
  const confirmedPregnanciesCount = activeConfirmedDams.size;

  return {
    totalRegistered: goats.length + totalKidsCount,
    remainingCount,
    onFarmCount: remainingCount,
    activeCount,
    doesCount,
    bucksCount,
    kidsCount: totalKidsCount,
    pregnantCount: confirmedPregnanciesCount,
    quarantineCount,
    soldCount,
    deceasedCount: totalDeceased,
    malesCount: bucksCount,
    femalesCount: doesCount,
    metaMap,
  };
}
