import { GoatRecord, BreedingRecord, HealthRecord, SaleRecord, MortalityRecord, KidGrowthRecord } from '../types';

export interface LivestockMetricsResult {
  totalRegistered: number;
  remainingCount: number; // Livestock remaining on farm (not sold, not dead, not quarantine)
  onFarmCount: number;    // All living livestock on farm (Active + Pregnant + Quarantine)
  activeCount: number;    // Healthy active in pasture/barns
  pregnantCount: number;  // Confirmed pregnant does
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

  // Confirmed active breeding does
  const activeBreedingMap = new Map<string, BreedingRecord>();
  (breeding || []).forEach(b => {
    const isConfirmed = b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed';
    const isActive = b.status === 'Active' || !b.status;
    const notDelivered = b.status !== 'Delivered' && b.status !== 'Failed';
    const damId = (b.female_id || '').trim().toUpperCase();
    if (isConfirmed && isActive && notDelivered && damId) {
      activeBreedingMap.set(damId, b);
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

  for (const g of goats) {
    const cleanTag = (g.tag_number || '').trim().toUpperCase();
    const cleanId = (g.id || '').trim().toUpperCase();
    const cleanName = (g.name || '').trim().toUpperCase();

    let effectiveStatus: 'Active' | 'Pregnant' | 'Quarantine' | 'Sold' | 'Dead' = 'Active';

    // 1. Direct Dead status on goat
    if (g.status === 'Dead' || (g.status as any) === 'Deceased') {
      effectiveStatus = 'Dead';
    }
    // 2. Direct Sold status on goat
    else if (g.status === 'Sold') {
      effectiveStatus = 'Sold';
    }
    // 3. Matched in Sales transactions
    else if (
      (cleanTag && salesMap.has(cleanTag)) ||
      (cleanId && salesMap.has(cleanId)) ||
      (cleanName && salesMap.has(cleanName))
    ) {
      effectiveStatus = 'Sold';
    }
    // 4. Quarantine status on goat
    else if (g.status === 'Quarantine') {
      effectiveStatus = 'Quarantine';
    }
    // 5. Pregnant: confirmed active gestation on female doe
    else {
      const isCurrentlyBreeding =
        (cleanTag && activeBreedingMap.has(cleanTag)) ||
        (cleanId && activeBreedingMap.has(cleanId));
      if (isCurrentlyBreeding && g.gender?.toLowerCase().startsWith('f')) {
        effectiveStatus = 'Pregnant';
      } else if (g.status === 'Pregnant') {
        effectiveStatus = 'Pregnant';
      } else {
        effectiveStatus = (g.status as any) || 'Active';
      }
    }

    const saleRecord =
      (cleanTag && salesMap.get(cleanTag)) ||
      (cleanId && salesMap.get(cleanId)) ||
      (cleanName ? salesMap.get(cleanName) : undefined);

    metaMap.set(g.id, { effectiveStatus, saleRecord });

    if (effectiveStatus === 'Sold') soldCount++;
    else if (effectiveStatus === 'Dead') deceasedCount++;
    else if (effectiveStatus === 'Quarantine') quarantineCount++;
    else if (effectiveStatus === 'Pregnant') pregnantCount++;
    else activeCount++;

    // Track gender for remaining living animals
    if (effectiveStatus !== 'Sold' && effectiveStatus !== 'Dead') {
      if ((g.gender || '').toLowerCase().startsWith('m')) {
        malesCount++;
      }
    }
  }

  // Remaining: strictly livestock remaining on farm excluding sold, dead, or in quarantine
  const remainingCount = activeCount + pregnantCount;
  // Total living on farm: all living animals physically on the property
  const onFarmCount = activeCount + pregnantCount + quarantineCount;
  const femalesCount = Math.max(0, onFarmCount - malesCount);

  return {
    totalRegistered: goats.length,
    remainingCount,
    onFarmCount,
    activeCount,
    pregnantCount,
    quarantineCount,
    soldCount,
    deceasedCount,
    malesCount,
    femalesCount,
    metaMap,
  };
}
