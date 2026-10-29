import { GoatRecord, BreedingRecord, HealthRecord, FarmTaskItem } from '../types';

export interface GoatTaskSuggestion {
  suggestedTag: 'Health Check' | 'Gestation' | null;
  suggestedCategory: 'breeding' | 'medical' | 'vaccination' | 'hoof' | 'deworming' | 'farm_record';
  suggestedTitle: string;
  reason: string;
  matchedGoat: GoatRecord | null;
  details?: {
    isPregnant?: boolean;
    expectedDueDate?: string;
    healthCondition?: string;
    healthStatus?: string;
    isQuarantined?: boolean;
  };
}

/**
 * Automatically suggests a 'Health Check' or 'Gestation' tag when a user creates
 * a task related to a specific goat ID, simplifying the task logging process.
 */
export function suggestTaskTagAndCategory(
  goatIdOrTag: string,
  goats: GoatRecord[],
  breedingRecords: BreedingRecord[] = [],
  healthRecords: HealthRecord[] = []
): GoatTaskSuggestion | null {
  if (!goatIdOrTag || !goatIdOrTag.trim()) {
    return null;
  }

  const query = goatIdOrTag.trim().toLowerCase();

  // Find goat by id or tag_number or name
  const matchedGoat = goats.find(
    g =>
      g.id.toLowerCase() === query ||
      g.tag_number.toLowerCase() === query ||
      (g.name && g.name.toLowerCase() === query)
  );

  if (!matchedGoat) {
    return null;
  }

  const goatIdentifier = matchedGoat.tag_number + (matchedGoat.name ? ` (${matchedGoat.name})` : '');

  // 1. Check for Gestation / Pregnancy status
  const isStatusPregnant = matchedGoat.status === 'Pregnant';
  const activeBreeding = breedingRecords.find(
    b =>
      (b.female_id === matchedGoat.id ||
        b.female_id === matchedGoat.tag_number ||
        (b as any).female_tag?.toLowerCase() === matchedGoat.tag_number.toLowerCase()) &&
      b.status !== 'Delivered' &&
      b.status !== 'Failed'
  );

  // Check health records for pregnancy check flags
  const pregnancyHealthCheck = healthRecords.find(
    h =>
      (h.goat_id === matchedGoat.id || h.goat_id === matchedGoat.tag_number) &&
      (h.is_pregnant || h.checkup_type === 'Pregnancy Check')
  );

  if (isStatusPregnant || activeBreeding || pregnancyHealthCheck?.is_pregnant) {
    const dueDate = activeBreeding?.expected_birth;
    return {
      suggestedTag: 'Gestation',
      suggestedCategory: 'breeding',
      suggestedTitle: `Gestation Monitoring & Maternity Care - ${matchedGoat.tag_number}`,
      reason: `Expectant Doe: ${goatIdentifier} is in gestation${dueDate ? ` (Expected delivery: ${dueDate})` : ''}.`,
      matchedGoat,
      details: {
        isPregnant: true,
        expectedDueDate: dueDate,
      },
    };
  }

  // 2. Check for Clinical Health / Quarantine / Sick conditions
  const isQuarantine = matchedGoat.status === 'Quarantine';
  const isUnderTreatment = (matchedGoat as any).health_status === 'Under Treatment' || (matchedGoat as any).health_status === 'Critical';

  // Find recent health records
  const recentHealth = healthRecords
    .filter(h => h.goat_id === matchedGoat.id || h.goat_id === matchedGoat.tag_number)
    .sort((a, b) => (b.checkup_date || '').localeCompare(a.checkup_date || ''))[0];

  const hasActiveHealthIssue =
    recentHealth &&
    (recentHealth.status === 'Under Treatment' ||
      recentHealth.status === 'Observation' ||
      recentHealth.status === 'Critical' ||
      recentHealth.condition ||
      recentHealth.treatment);

  if (isQuarantine || isUnderTreatment || hasActiveHealthIssue) {
    const condition = recentHealth?.condition || (isQuarantine ? 'Quarantine Isolation' : 'Medical Care');
    return {
      suggestedTag: 'Health Check',
      suggestedCategory: 'medical',
      suggestedTitle: `Health Check & Treatment Follow-up - ${matchedGoat.tag_number}`,
      reason: `Medical Attention: ${goatIdentifier} is ${isQuarantine ? 'in quarantine' : 'under clinical care'} (${condition}).`,
      matchedGoat,
      details: {
        healthCondition: condition,
        healthStatus: recentHealth?.status || (isQuarantine ? 'Quarantine' : 'Under Treatment'),
        isQuarantined: isQuarantine,
      },
    };
  }

  // 3. If Female without active gestation: check if due for reproductive check or general health check
  if (matchedGoat.gender === 'Female') {
    return {
      suggestedTag: 'Health Check',
      suggestedCategory: 'medical',
      suggestedTitle: `Health & Wellness Check - ${matchedGoat.tag_number}`,
      reason: `Routine evaluation for doe ${goatIdentifier}.`,
      matchedGoat,
    };
  }

  // Default for bucks or general herd members
  return {
    suggestedTag: 'Health Check',
    suggestedCategory: 'medical',
    suggestedTitle: `Health & Vitality Check - ${matchedGoat.tag_number}`,
    reason: `Routine clinical evaluation for ${goatIdentifier}.`,
    matchedGoat,
  };
}

export interface QuarantineTaskDefinition {
  id: string;
  title: string;
  goat_id: string;
  goat_name?: string;
  tag: 'Health Check';
  category: 'medical';
  due_date: string;
  days_from_start: number;
  description: string;
  is_important: boolean;
}

/**
 * Suppressed pre-population of future 7-day and 14-day quarantine milestones.
 * Daily quarantine activities are divided per day and displayed strictly on that specific day
 * (e.g. Day 1 on day 1, Day 2 on day 2) via getDailyFarmOperationTasks.
 */
export function createQuarantineBiosecurityTasks(
  _goat: GoatRecord,
  _startDateStr: string = new Date().toISOString().split('T')[0]
): QuarantineTaskDefinition[] {
  return [];
}

import { getQuarantineActionForDay } from './quarantineHelper';

/**
 * Standard daily operational farm tasks automatically populated for staff each morning:
 * - Morning Feeding & Fresh Water
 * - Cleaning Pens & Barn Sanitation
 * - Feeding Kids & Creep Area Care
 * - Evening Feeding & Pen Lockdown
 * Plus realistic quarantine daily activities divided for each day (Day 1 up to Day 30)
 * formatted strictly as: "Quarantine activity day X( action) for N animals".
 */
export function getDailyFarmOperationTasks(
  todayStr: string = new Date().toISOString().split('T')[0],
  quarantinedGoatsInput: GoatRecord[] | boolean = []
): FarmTaskItem[] {
  const tasks: FarmTaskItem[] = [
    {
      id: `daily-chore-morning-feeding-${todayStr}`,
      title: 'Morning Feeding & Fresh Water',
      category: 'feeding',
      description: 'Distribute morning forage, roughage, and mineral lick rations. Verify and refill clean drinking water troughs across all pens.',
      due_date: todayStr,
      urgency: 'due_today',
      is_important: true,
      is_completed: false,
      created_by: 'Daily Operations',
      created_at: todayStr,
    },
    {
      id: `daily-chore-pen-cleaning-${todayStr}`,
      title: 'Cleaning Pens & Barn Sanitation',
      category: 'routine',
      description: 'Muck out dung and soiled bedding from pens, sweep paddock runs, spread agricultural lime on damp areas, and lay fresh dry straw.',
      due_date: todayStr,
      urgency: 'due_today',
      is_important: true,
      is_completed: false,
      created_by: 'Daily Operations',
      created_at: todayStr,
    },
    {
      id: `daily-chore-kid-feeding-${todayStr}`,
      title: 'Feeding Kids & Creep Area Care',
      category: 'feeding',
      description: 'Prepare milk replacer rations and bottle-feed / creep-feed nursery kids, monitor suckling vigor, and ensure dry warm bedding.',
      due_date: todayStr,
      urgency: 'due_today',
      is_important: true,
      is_completed: false,
      created_by: 'Daily Operations',
      created_at: todayStr,
    },
    {
      id: `daily-chore-health-inspection-${todayStr}`,
      title: 'Daily Herd Health & Vital Signs Inspection',
      category: 'routine',
      description: 'Conduct morning pen walk-through, observe herd behavior, check for off-feed or limping animals, and verify eye/FAMACHA scores.',
      due_date: todayStr,
      urgency: 'due_today',
      is_important: true,
      is_completed: false,
      created_by: 'Daily Operations',
      created_at: todayStr,
    },
    {
      id: `daily-chore-evening-lockdown-${todayStr}`,
      title: 'Evening Feeding & Pen Lockdown',
      category: 'feeding',
      description: 'Distribute evening silage/fodder supplements, perform herd evening headcount, and securely latch all barn doors for the night.',
      due_date: todayStr,
      urgency: 'routine',
      is_important: false,
      is_completed: false,
      created_by: 'Daily Operations',
      created_at: todayStr,
    },
  ];

  // Derive per-day realistic quarantine activity tasks for today
  if (Array.isArray(quarantinedGoatsInput) && quarantinedGoatsInput.length > 0) {
    const todayMidnight = new Date(todayStr).getTime();
    const dayGroups = new Map<number, GoatRecord[]>();

    quarantinedGoatsInput.forEach(goat => {
      // Exclude dead or sold goats
      const st = (goat.status || '').toLowerCase().trim();
      if (st === 'sold' || st === 'dead' || st === 'deceased' || Boolean(goat.death_date)) return;

      const startDateStr = goat.quarantine_start_date?.split('T')[0] || todayStr;
      const startMidnight = new Date(startDateStr).getTime();
      const daysDiff = Math.floor((todayMidnight - startMidnight) / (1000 * 60 * 60 * 24));
      const dayElapsed = Math.max(1, daysDiff + 1);

      const existing = dayGroups.get(dayElapsed) || [];
      existing.push(goat);
      dayGroups.set(dayElapsed, existing);
    });

    // Generate individual daily task for each active quarantine day group
    Array.from(dayGroups.entries())
      .sort(([a], [b]) => a - b)
      .forEach(([dayNumber, groupGoats]) => {
        const action = getQuarantineActionForDay(dayNumber);
        const count = groupGoats.length;
        const animalLabel = count === 1 ? '1 animal' : `${count} animals`;
        const tagList = groupGoats.map(g => `#${g.tag_number.replace(/^#+/, '')}`).join(', ');

        tasks.push({
          id: `daily-quarantine-day${dayNumber}-${todayStr}`,
          title: `Quarantine activity day ${dayNumber}( ${action}) for ${animalLabel}`,
          category: 'routine',
          description: `Quarantine Day ${dayNumber} protocol: ${action}. Animals: ${tagList}. Dedicated feeding utensils and biosecurity sanitation required.`,
          due_date: todayStr,
          urgency: 'due_today',
          is_important: true,
          is_completed: false,
          created_by: 'Daily Operations',
          created_at: todayStr,
        });
      });
  } else if (quarantinedGoatsInput === true) {
    // Backward compatibility fallback
    const action = getQuarantineActionForDay(1);
    tasks.push({
      id: `daily-quarantine-day1-${todayStr}`,
      title: `Quarantine activity day 1( ${action}) for 1 animal`,
      category: 'routine',
      description: `Quarantine Day 1 protocol: ${action}. Biosecurity footbath refresh and separate feeding utensils required.`,
      due_date: todayStr,
      urgency: 'due_today',
      is_important: true,
      is_completed: false,
      created_by: 'Daily Operations',
      created_at: todayStr,
    });
  }

  return tasks;
}

