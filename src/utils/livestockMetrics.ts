import { GoatRecord, BreedingRecord, HealthRecord, SaleRecord, MortalityRecord, KidGrowthRecord } from '../types';

export interface LivestockMetricsResult {
  totalRegistered: number;
  remainingCount: number; // Animals remaining on the herd (Does + Bucks + Kids remaining)
  onFarmCount: number;    // All living livestock on farm
  activeCount: number;    // Active healthy animals in herd registry
  doesCount: number;      // Does (female goats remaining in herd registry)
  bucksCount: number;     // Bucks (male goats remaining in herd registry)
  kidsCount: number;      // Kids (kids remaining in herd registry / nursery)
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
  quarantine = [],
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

  // Confirmed active breeding does directly from confirmed pregnancy list
  const activeConfirmedDams = new Set<string>();
  const activeBreedingMap = new Map<string, BreedingRecord>();
  (breeding || []).forEach(b => {
    const isConfirmed = b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed';
    const notDelivered = b.status !== 'Delivered' && b.status !== 'Failed';
    const damId = (b.female_id || '').trim().toUpperCase();
    if (isConfirmed && notDelivered && damId) {
      activeConfirmedDams.add(damId);
      activeBreedingMap.set(damId, b);
    }
  });

  // Mortalities map from Health & Vet mortality logs
  const mortalitiesMap = new Map<string, MortalityRecord>();
  (mortalities || []).forEach(m => {
    if (m.goat_id) {
      mortalitiesMap.set(m.goat_id.trim().toUpperCase(), m);
    }
  });

  // Kid nursery tags lookup
  const livingKidTags = new Set<string>();
  (kidGrowthRecords || []).forEach(k => {
    const kTag = (k.kid_tag || '').trim().toUpperCase();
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
  let pregnantCount = 0;
  let activeCount = 0;
  let malesCount = 0;
  let doesCount = 0;
  let bucksCount = 0;
  let kidsInGoatsCount = 0;

  const nowMs = Date.now();
  const SIX_MONTHS_MS = 180 * 24 * 60 * 60 * 1000;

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
    // 4. Pregnant: confirmed active gestation from confirmed pregnancy list
    else {
      const isConfirmedDam =
        (cleanTag && activeConfirmedDams.has(cleanTag)) ||
        (cleanId && activeConfirmedDams.has(cleanId)) ||
        g.status === 'Pregnant';
      if (isConfirmedDam && g.gender?.toLowerCase().startsWith('f')) {
        effectiveStatus = 'Pregnant';
        if (cleanTag) activeConfirmedDams.add(cleanTag);
      } else {
        effectiveStatus = (g.status as any) || 'Active';
      }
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
      if (effectiveStatus === 'Quarantine') quarantineCount++;
      else if (effectiveStatus === 'Pregnant') pregnantCount++;
      else activeCount++;

      // Distinguish Does, Bucks, and Kids in Herd Registry
      const isKidByAge = g.dob ? (nowMs - new Date(g.dob).getTime()) < SIX_MONTHS_MS : false;
      const isKnownKid = (cleanTag && livingKidTags.has(cleanTag)) || isKidByAge;

      if (isKnownKid) {
        kidsInGoatsCount++;
        if (cleanTag) livingKidTags.add(cleanTag);
      } else if ((g.gender || '').toLowerCase().startsWith('m')) {
        bucksCount++;
        malesCount++;
      } else {
        doesCount++;
      }
    }
  }

  // Ensure total deceased count matches Health mortality logs exactly
  const totalDeceased = Math.max(deceasedCount, (mortalities || []).length);

  // Total living kids = all kids in livingKidTags set, or kidsInGoatsCount + remaining nursery kids
  const totalKidsCount = livingKidTags.size > 0 ? livingKidTags.size : kidsInGoatsCount;

  // The BIGGER on Live stock: animals remaining on the herd = Does + Bucks + Kids
  const remainingCount = doesCount + bucksCount + totalKidsCount;

  // Total living on farm including quarantine
  const onFarmCount = remainingCount;
  const femalesCount = doesCount;

  // Confirmed active pregnancies count directly from confirmed pregnancy list
  const confirmedPregnanciesCount = activeConfirmedDams.size > 0 ? activeConfirmedDams.size : pregnantCount;

  return {
    totalRegistered: goats.length,
    remainingCount,
    onFarmCount,
    activeCount,
    doesCount,
    bucksCount,
    kidsCount: totalKidsCount,
    pregnantCount: confirmedPregnanciesCount,
    quarantineCount,
    soldCount,
    deceasedCount: totalDeceased,
    malesCount,
    femalesCount,
    metaMap,
  };
}
