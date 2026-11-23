import {
  GoatRecord,
  BreedingRecord,
  HealthRecord,
  FarmTaskItem,
  FarmActivity,
  WorkerRecord,
  SaleRecord,
  MortalityRecord,
  KidGrowthRecord,
  VaccinationEvent,
} from '../types';
import { getSoldOrDeadIdentifiers, isGoatStatusExited, isIdentifierSoldOrDead } from './healthMetricsHelper';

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

// =============================================================================
// SHARED DAILY TASKS SNAPSHOT & STAFF/VET TEAM HELPERS (Matches TasksView.tsx)
// =============================================================================

export function isOwnerOrAdminRole(role?: string | null): boolean {
  const r = (role || '').trim().toLowerCase();
  return r === 'owner' || r === 'admin' || r === 'administrator' || r === 'farm owner';
}

export function isDailyTaskRole(role?: string | null): boolean {
  const r = (role || '').trim().toLowerCase();
  return r === 'staff' || r === 'vet' || r === 'veterinarian';
}

export function isAutoDailyChoreId(taskId?: string | null): boolean {
  const id = (taskId || '').toLowerCase();
  return id.startsWith('daily-chore-') || id.startsWith('daily-quarantine-');
}

export function isPlaceholderTaskTitle(title?: string | null): boolean {
  const t = (title || '').trim().toLowerCase();
  return t === 'farm task' || t === 'sample task' || t === 'test task';
}

export function isVetTaskItem(t: FarmTaskItem): boolean {
  if (t.assigned_to_role === 'Vet') return true;
  if (t.assigned_to_role === 'Staff') return false;
  const cat = (t.category || '').toLowerCase();
  if (cat === 'vaccination' || cat === 'medical' || cat === 'deworming' || cat === 'clinical' || cat === 'health') {
    return true;
  }
  const title = (t.title || '').toLowerCase();
  const desc = (t.description || '').toLowerCase();
  return (
    title.includes('vaccin') ||
    title.includes('necropsy') ||
    title.includes('post-mortem') ||
    title.includes('clinical') ||
    title.includes('booster') ||
    title.includes('treatment') ||
    title.includes('deworm') ||
    title.includes('examination') ||
    desc.includes('clinical') ||
    desc.includes('veterinary') ||
    t.tag === 'Health Check'
  );
}

export function isStaffTaskItem(t: FarmTaskItem): boolean {
  if (t.assigned_to_role === 'Staff' || t.assigned_to_role === 'All') return true;
  if (t.assigned_to_role === 'Vet') return false;
  return !isVetTaskItem(t);
}

export function isAuthNoiseActivity(a: FarmActivity): boolean {
  const actLower = (a.action || '').toLowerCase();
  return (
    actLower.includes('signed in') ||
    actLower.includes('successful login') ||
    actLower.includes('login failed') ||
    actLower.includes('failed login') ||
    actLower.includes('signed out') ||
    actLower.includes('logged out')
  );
}

export function isOwnerActivityItem(a: FarmActivity, ownerName?: string, workers?: WorkerRecord[]): boolean {
  if (isOwnerOrAdminRole(a.user_role)) return true;
  const uName = (a.user_name || '').trim().toLowerCase();
  const ownerNorm = (ownerName || '').trim().toLowerCase();
  if (ownerNorm && uName === ownerNorm) return true;
  if (uName === 'lula' || uName === 'farm administrator' || uName === 'owner' || uName === 'admin' || uName === 'farm owner') {
    return true;
  }
  if (workers && workers.length > 0 && uName) {
    const matchedWorker = workers.find(
      w =>
        (w.full_name || '').trim().toLowerCase() === uName ||
        (w.username || '').trim().toLowerCase() === uName
    );
    if (matchedWorker && isOwnerOrAdminRole(matchedWorker.role)) {
      return true;
    }
  }
  const actLower = (a.action || '').toLowerCase();
  if (
    actLower.includes('added medication') ||
    actLower.includes('added feed') ||
    actLower.includes('added input') ||
    actLower.includes('added inventory') ||
    actLower.includes('restocked ')
  ) {
    if (a.user_role !== 'Staff' && a.user_role !== 'Vet') return true;
  }
  return false;
}

/**
 * Returns strictly Staff and Vet team members who belong on the Daily Tasks page.
 * Owners and Admins are strictly excluded.
 */
export function getDailyTaskWorkers(workers: WorkerRecord[]): {
  staffWorkers: WorkerRecord[];
  vetWorkers: WorkerRecord[];
  dailyTaskWorkers: WorkerRecord[];
} {
  const list = workers || [];
  const staffWorkers = list.filter(w => {
    const r = (w.role || '').trim().toLowerCase();
    return r === 'staff';
  });
  const vetWorkers = list.filter(w => {
    const r = (w.role || '').trim().toLowerCase();
    return r === 'vet' || r === 'veterinarian';
  });
  return {
    staffWorkers,
    vetWorkers,
    dailyTaskWorkers: [...staffWorkers, ...vetWorkers],
  };
}

export interface DailyTasksSnapshotInput {
  goats: GoatRecord[];
  breeding: BreedingRecord[];
  health: HealthRecord[];
  sales: SaleRecord[];
  mortalities: MortalityRecord[];
  kidGrowthRecords: KidGrowthRecord[];
  farmTasks: FarmTaskItem[];
  vaccinationEvents: VaccinationEvent[];
  activities: FarmActivity[];
  workers: WorkerRecord[];
  ownerName?: string;
}

export interface DailyTasksSnapshot {
  todayStr: string;
  staffWorkers: WorkerRecord[];
  vetWorkers: WorkerRecord[];
  dailyTaskWorkers: WorkerRecord[];
  systemGeneratedTasks: FarmTaskItem[];
  allDailyBoardTasks: FarmTaskItem[];
  todayStaffTasks: FarmTaskItem[];
  todayVetTasks: FarmTaskItem[];
  todayAllTasks: FarmTaskItem[];
  getTodayTasksForWorker: (worker: WorkerRecord) => FarmTaskItem[];
  getOpenTasksForWorker: (worker: WorkerRecord, includeNonTodayAssigned?: boolean) => FarmTaskItem[];
  getTaskCompletedByName: (task: FarmTaskItem) => string;
  getOperationalActivities: (dateFilter?: (isoDate: string) => boolean, includeTaskToggles?: boolean) => FarmActivity[];
}

function readDismissedTaskIds(): string[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const saved = localStorage.getItem('sgm_dismissed_tasks');
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function addDaysIsoLocal(dateStr: string, days: number): string {
  try {
    const d = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  } catch {
    return dateStr;
  }
}

function diffDaysLocal(targetDateStr: string, baseDateStr: string): number {
  try {
    const t = new Date(`${targetDateStr.slice(0, 10)}T00:00:00`).getTime();
    const b = new Date(`${baseDateStr.slice(0, 10)}T00:00:00`).getTime();
    return Math.round((t - b) / (1000 * 60 * 60 * 24));
  } catch {
    return 0;
  }
}

/**
 * Builds the exact Daily Tasks snapshot shown on TasksView.tsx (Daily Tasks page),
 * unifying standard daily farm operations, active quarantine daily protocols,
 * system-generated breeding/clinical/necropsy tasks, today's vaccinations,
 * active sick/awaiting-vet clinical cases, and saved farmTasks — while strictly
 * excluding sold/dead goats, dismissed tasks, stale quarantine tasks, and Owners/Admins.
 */
export function buildDailyTasksSnapshot(
  input: DailyTasksSnapshotInput,
  todayStr: string = new Date().toISOString().split('T')[0]
): DailyTasksSnapshot {
  const {
    goats = [],
    breeding = [],
    health = [],
    sales = [],
    mortalities = [],
    kidGrowthRecords = [],
    farmTasks = [],
    vaccinationEvents = [],
    activities = [],
    workers = [],
    ownerName,
  } = input;

  const { staffWorkers, vetWorkers, dailyTaskWorkers } = getDailyTaskWorkers(workers);
  const dismissedTaskIds = readDismissedTaskIds();
  const soldGoatKeys = getSoldOrDeadIdentifiers(goats, sales, mortalities, kidGrowthRecords);

  const isTaskForSoldGoat = (t: FarmTaskItem): boolean => {
    if (t.goat_id && isIdentifierSoldOrDead(t.goat_id, soldGoatKeys)) return true;
    const text = `${t.title || ''} ${t.description || ''}`.toUpperCase();
    for (const key of soldGoatKeys) {
      if (key && key.length >= 3) {
        const regex = new RegExp(`(^|[^A-Z0-9])#?${key.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}([^A-Z0-9]|$)`, 'i');
        if (regex.test(text)) return true;
      }
    }
    return false;
  };

  const getTaskCompletedByName = (task: FarmTaskItem): string => {
    if (
      task.completed_by &&
      task.completed_by !== 'Lula' &&
      task.completed_by !== 'Farm Administrator' &&
      (!ownerName || task.completed_by.trim().toLowerCase() !== ownerName.trim().toLowerCase())
    ) {
      return task.completed_by;
    }
    const match = activities.find(
      a =>
        a.category === 'Task' &&
        !isOwnerActivityItem(a, ownerName, workers) &&
        (a.action.includes(task.title) || (a.details && a.details.includes(task.title)))
    );
    if (match?.user_name) {
      return match.user_name;
    }
    if (task.completed_by && task.completed_by !== 'Lula' && task.completed_by !== 'Farm Administrator') {
      return task.completed_by;
    }
    return '';
  };

  // Build goat lookup map
  const goatMap = new Map<string, GoatRecord>();
  goats.forEach(g => {
    goatMap.set(g.tag_number, g);
    goatMap.set((g.tag_number || '').replace(/^#+/, '').trim().toUpperCase(), g);
  });

  // Active quarantined living goats
  const activeQuarantined = goats.filter(g => {
    if (isGoatStatusExited(g.status, g.death_date)) return false;
    if (isIdentifierSoldOrDead(g.tag_number, soldGoatKeys) || isIdentifierSoldOrDead(g.id, soldGoatKeys)) return false;
    return g.status === 'Quarantine';
  });

  // 1. System-generated tasks (mirrors TasksView.tsx systemGeneratedTasks)
  const systemGeneratedTasks: FarmTaskItem[] = [];

  // 1a. Awaiting Vet Necropsy
  goats
    .filter(
      g =>
        (g.status === 'Awaiting Vet' || Boolean(g.awaiting_vet_confirmation)) &&
        !isGoatStatusExited(g.status, g.death_date) &&
        !isIdentifierSoldOrDead(g.tag_number, soldGoatKeys) &&
        !isIdentifierSoldOrDead(g.id, soldGoatKeys)
    )
    .forEach(g => {
      const cleanTag = (g.tag_number || '').replace(/^#+/, '');
      systemGeneratedTasks.push({
        id: `task-mortality-${g.id}`,
        title: `Post-Mortem Necropsy & Death Verification: #${cleanTag}`,
        goat_id: cleanTag,
        goat_name: g.name,
        tag: 'Health Check',
        category: 'medical',
        assigned_to_role: 'Vet',
        due_date: g.death_reported_at ? g.death_reported_at.split('T')[0] : todayStr,
        days_remaining: 0,
        urgency: 'overdue',
        description: `Reported by ${g.death_reported_by || 'Staff'}. Requires veterinary clinical post-mortem examination.`,
        is_important: true,
        is_completed: false,
        created_at: g.death_reported_at || todayStr,
      });
    });

  // 1b. Pre-Kidding CD/T Booster & Maternity Pen Prep
  breeding.forEach(b => {
    if (b.status === 'Delivered' || b.status === 'Failed' || !b.expected_birth) return;
    if (isIdentifierSoldOrDead(b.female_id, soldGoatKeys)) return;
    const doeMatch = goatMap.get(b.female_id) || goatMap.get((b.female_id || '').replace(/^#+/, '').trim().toUpperCase());
    if (doeMatch && isGoatStatusExited(doeMatch.status, doeMatch.death_date)) return;

    const dueInDays = diffDaysLocal(b.expected_birth, todayStr);
    if (dueInDays <= 35 && dueInDays >= -10) {
      const cdtDueDate = addDaysIsoLocal(b.expected_birth, -30);
      const diff = diffDaysLocal(cdtDueDate, todayStr);
      const hasRecentVaccine = health.some(
        h =>
          h.goat_id === b.female_id &&
          (h.checkup_type === 'Vaccination' || (h.treatment || '').toLowerCase().includes('cd/t') || (h.treatment || '').toLowerCase().includes('cdt')) &&
          diffDaysLocal(h.checkup_date, todayStr) >= -60
      );
      if (!hasRecentVaccine) {
        systemGeneratedTasks.push({
          id: `task-cdt-${b.female_id}-${b.id}`,
          title: `Administer Pre-Kidding CD/T Booster (${b.female_id})`,
          goat_id: b.female_id,
          goat_name: doeMatch?.name,
          tag: 'Gestation',
          category: 'vaccination',
          assigned_to_role: 'Vet',
          due_date: cdtDueDate,
          days_remaining: diff,
          urgency: diff < 0 ? 'overdue' : diff === 0 ? 'due_today' : diff <= 7 ? 'upcoming' : 'routine',
          description: `Boost colostrum maternal antibodies before delivery date ${b.expected_birth}.`,
          is_important: true,
          is_completed: false,
          created_at: b.mating_date || todayStr,
        });
      }
    }

    if (dueInDays <= 7 && dueInDays >= -3) {
      const prepDueDate = addDaysIsoLocal(b.expected_birth, -5);
      const diff = diffDaysLocal(prepDueDate, todayStr);
      systemGeneratedTasks.push({
        id: `task-maternity-prep-${b.female_id}-${b.id}`,
        title: `Prepare Clean Maternity Pen for Doe ${b.female_id}`,
        goat_id: b.female_id,
        goat_name: doeMatch?.name,
        tag: 'Gestation',
        category: 'breeding',
        assigned_to_role: 'Staff',
        due_date: prepDueDate,
        days_remaining: diff,
        urgency: diff < 0 ? 'overdue' : diff === 0 ? 'due_today' : diff <= 3 ? 'upcoming' : 'routine',
        description: `Disinfect kidding stall and prepare clean bedding. Expected delivery: ${b.expected_birth}.`,
        is_important: true,
        is_completed: false,
        created_at: b.mating_date || todayStr,
      });
    }
  });

  // 1c. Clinical follow-ups on Under Treatment or Critical cases within 14 days
  health.forEach(h => {
    if (isIdentifierSoldOrDead(h.goat_id, soldGoatKeys)) return;
    const matchedG = goatMap.get(h.goat_id) || goatMap.get((h.goat_id || '').replace(/^#+/, '').trim().toUpperCase());
    if (matchedG && isGoatStatusExited(matchedG.status, matchedG.death_date)) return;
    const cond = (h.condition || '').toLowerCase();
    const isCriticalOrTreating = h.status === 'Critical' || h.status === 'Under Treatment';
    const hasActiveIllness = cond.includes('sick') || cond.includes('mastitis') || cond.includes('foot rot') || cond.includes('fever') || cond.includes('wound');
    if (isCriticalOrTreating || hasActiveIllness) {
      const daysSince = -diffDaysLocal(h.checkup_date, todayStr);
      if (daysSince >= 0 && daysSince <= 14) {
        const nextCheckDate = addDaysIsoLocal(h.checkup_date, 5);
        const diff = diffDaysLocal(nextCheckDate, todayStr);
        systemGeneratedTasks.push({
          id: `task-health-followup-${h.id}`,
          title: `Follow-up Clinical Check: ${h.goat_id} (${h.condition || 'Under Treatment'})`,
          goat_id: h.goat_id,
          tag: 'Health Check',
          category: 'medical',
          assigned_to_role: 'Vet',
          due_date: nextCheckDate,
          days_remaining: diff,
          urgency: diff < 0 ? 'overdue' : diff === 0 ? 'due_today' : 'upcoming',
          description: `Follow up on clinical treatment: "${h.treatment}".`,
          is_important: true,
          is_completed: false,
          created_at: h.checkup_date,
        });
      }
    }
  });

  // 1d. Today's daily farm operations (5 chores + active quarantine daily protocol)
  const standardDailyChoresToday = getDailyFarmOperationTasks(todayStr, activeQuarantined).map(c => ({
    ...c,
    assigned_to_role: (c.assigned_to_role || 'Staff') as 'Staff' | 'Vet' | 'All',
  }));

  // 2. Unified deduplicated board tasks (mirrors TasksView.tsx allTasks)
  const rawBoard = [...farmTasks, ...systemGeneratedTasks, ...standardDailyChoresToday];
  const seenBoardIds = new Set<string>();
  const seenBoardSigs = new Set<string>();
  const allDailyBoardTasks: FarmTaskItem[] = [];

  for (const t of rawBoard) {
    if (!t || dismissedTaskIds.includes(t.id) || isTaskForSoldGoat(t) || isPlaceholderTaskTitle(t.title)) continue;
    const titleLower = (t.title || '').toLowerCase();
    const descLower = (t.description || '').toLowerCase();
    const isAnyQuar =
      titleLower.includes('quarantine') ||
      descLower.includes('quarantine') ||
      (t.id || '').includes('quarantine') ||
      (t.id || '').startsWith('tsk-q-');
    if (isAnyQuar) {
      const isUnifiedToday = (t.title || '').startsWith('Quarantine activity day ') && t.due_date === todayStr;
      if (!isUnifiedToday) continue;
    }

    const normSig = `${(t.title || '').trim().toLowerCase()}::${t.due_date}::${(t.goat_id || '').trim().toLowerCase()}`;
    if (seenBoardIds.has(t.id) || seenBoardSigs.has(normSig)) continue;
    seenBoardIds.add(t.id);
    seenBoardSigs.add(normSig);
    allDailyBoardTasks.push(t);
  }

  // Helper to match a worker record against a name/username string
  const matchesWorkerRecord = (worker: WorkerRecord, rawName?: string | null): boolean => {
    if (!rawName) return false;
    const v = rawName.trim().toLowerCase();
    if (!v) return false;
    const full = (worker.full_name || '').trim().toLowerCase();
    const uname = (worker.username || '').trim().toLowerCase();
    if (full && v === full) return true;
    if (uname && v === uname) return true;
    if (full.length >= 3 && (v.includes(full) || full.includes(v)) && v.length >= 3) return true;
    return false;
  };

  // 3. Today's Staff tasks (mirrors TasksView.tsx todayStaffTasks)
  const buildStaffTasksMap = (specificWorker?: WorkerRecord): FarmTaskItem[] => {
    const taskMap = new Map<string, FarmTaskItem>();
    for (const c of standardDailyChoresToday) {
      if (dismissedTaskIds.includes(c.id)) continue;
      taskMap.set((c.title || '').trim().toLowerCase(), c);
    }

    // Include today's Staff tasks from allDailyBoardTasks (farmTasks + systemGeneratedTasks)
    allDailyBoardTasks
      .filter(t => {
        if (!isStaffTaskItem(t)) return false;
        if (t.due_date && t.due_date !== todayStr) return false;

        if (specificWorker) {
          if (t.is_completed) {
            const completedBy = getTaskCompletedByName(t);
            if (completedBy && matchesWorkerRecord(specificWorker, completedBy)) return true;
            if (staffWorkers.length <= 1) return true;
            return false;
          }
          if (t.assigned_to_name) {
            return matchesWorkerRecord(specificWorker, t.assigned_to_name) || staffWorkers.length <= 1;
          }
          return true;
        }
        return true;
      })
      .forEach(t => {
        const norm = (t.title || '').trim().toLowerCase();
        if (!taskMap.has(norm)) {
          taskMap.set(norm, t);
        } else if (t.is_completed) {
          taskMap.set(norm, t);
        }
      });

    return Array.from(taskMap.values());
  };

  // 4. Today's Vet tasks (mirrors TasksView.tsx getVetTasksForWorker)
  const livingGoats = goats.filter(
    g => !isGoatStatusExited(g.status, g.death_date) && !isIdentifierSoldOrDead(g.tag_number, soldGoatKeys) && !isIdentifierSoldOrDead(g.id, soldGoatKeys)
  );

  const buildVetTasksMap = (specificWorker?: WorkerRecord): FarmTaskItem[] => {
    const taskMap = new Map<string, FarmTaskItem>();

    // 4a. Scheduled vaccinations for today
    vaccinationEvents
      .filter(v => {
        if (v.date !== todayStr || (v.status !== 'Scheduled' && v.status !== 'Overdue')) return false;
        if (v.goat_ids && v.goat_ids.length > 0) {
          return v.goat_ids.some(id => !isIdentifierSoldOrDead(id, soldGoatKeys));
        }
        if (v.target_group && v.scope !== 'all') {
          return goats.length === 0 || livingGoats.some(g => (g.group || '').toLowerCase() === v.target_group!.toLowerCase());
        }
        if (v.scope === 'all' || (v.target_label || '').toLowerCase().includes('all')) {
          return goats.length === 0 || livingGoats.length > 0;
        }
        return !isIdentifierSoldOrDead(v.target_label, soldGoatKeys);
      })
      .forEach(v => {
        const title = `Vaccination: ${v.vaccine_name} (${v.target_label || 'Herd'})`;
        taskMap.set(title.toLowerCase(), {
          id: v.id,
          title,
          category: 'vaccination',
          due_date: todayStr,
          urgency: 'due_today',
          is_important: true,
          is_completed: false,
          created_at: v.date,
          assigned_to_role: 'Vet',
        });
      });

    // 4b. Active clinical cases / awaiting vet confirmation
    goats
      .filter(g => {
        if (isGoatStatusExited(g.status, g.death_date) || isIdentifierSoldOrDead(g.tag_number, soldGoatKeys) || isIdentifierSoldOrDead(g.id, soldGoatKeys)) return false;
        const st = (g.status || '').toLowerCase().trim();
        return (
          st === 'sick' ||
          st === 'critical' ||
          st === 'under treatment' ||
          st === 'under observation' ||
          st === 'observation' ||
          st === 'awaiting vet' ||
          Boolean(g.awaiting_vet_confirmation)
        );
      })
      .forEach(g => {
        const isAwaitingDeath = g.status === 'Awaiting Vet' || g.awaiting_vet_confirmation;
        const cleanTag = (g.tag_number || '').replace(/^#+/, '');
        const title = isAwaitingDeath
          ? `Clinical Necropsy Verification: #${cleanTag}`
          : `Clinical Health Examination: #${cleanTag} (${g.status})`;
        taskMap.set(title.toLowerCase(), {
          id: `vet-case-${g.id}`,
          title,
          goat_id: cleanTag,
          category: 'medical',
          due_date: todayStr,
          urgency: 'urgent',
          is_important: true,
          is_completed: false,
          created_at: todayStr,
          assigned_to_role: 'Vet',
        });
      });

    // 4c. Active unresolved health records reported by staff
    health
      .filter(h => {
        if (isIdentifierSoldOrDead(h.goat_id, soldGoatKeys)) return false;
        const st = (h.status || '').toLowerCase().trim();
        if (st === 'recovered' || st === 'healthy' || st === 'deceased' || st === 'culled') return false;
        return Boolean(h.reported_by) || st === 'observation' || st === 'under treatment' || h.checkup_type === 'Illness';
      })
      .forEach(h => {
        const cleanTag = (h.goat_id || '').replace(/^#+/, '');
        const title = `Clinical Health Examination: #${cleanTag} (${h.condition || 'Illness'})`;
        if (!taskMap.has(title.toLowerCase())) {
          taskMap.set(title.toLowerCase(), {
            id: `vet-health-${h.id}`,
            title,
            goat_id: cleanTag,
            category: 'medical',
            due_date: todayStr,
            urgency: 'urgent',
            is_important: true,
            is_completed: false,
            created_at: todayStr,
            assigned_to_role: 'Vet',
          });
        }
      });

    // 4d. Today's Vet tasks from allDailyBoardTasks (completions override auto-generated items)
    allDailyBoardTasks
      .filter(t => {
        if (!isVetTaskItem(t)) return false;
        if (t.due_date && t.due_date !== todayStr) return false;

        if (specificWorker) {
          if (t.is_completed) {
            const completedBy = getTaskCompletedByName(t);
            if (completedBy && matchesWorkerRecord(specificWorker, completedBy)) return true;
            if (vetWorkers.length <= 1) return true;
            return false;
          }
          if (t.assigned_to_name) {
            return matchesWorkerRecord(specificWorker, t.assigned_to_name) || vetWorkers.length <= 1;
          }
          return true;
        }
        return true;
      })
      .forEach(t => {
        const norm = (t.title || '').trim().toLowerCase();
        if (!taskMap.has(norm)) {
          taskMap.set(norm, t);
        } else if (t.is_completed) {
          taskMap.set(norm, t);
        }
      });

    return Array.from(taskMap.values());
  };

  const todayStaffTasks = buildStaffTasksMap();
  const todayVetTasks = buildVetTasksMap();

  // Deduplicated union of all today's Daily Tasks (Staff + Vet)
  const todayAllMap = new Map<string, FarmTaskItem>();
  [...todayStaffTasks, ...todayVetTasks].forEach(t => {
    const key = `${(t.title || '').trim().toLowerCase()}::${isVetTaskItem(t) ? 'vet' : 'staff'}`;
    if (!todayAllMap.has(key) || t.is_completed) {
      todayAllMap.set(key, t);
    }
  });
  const todayAllTasks = Array.from(todayAllMap.values());

  const getTodayTasksForWorker = (worker: WorkerRecord): FarmTaskItem[] => {
    const r = (worker.role || '').trim().toLowerCase();
    if (r === 'vet' || r === 'veterinarian') {
      return buildVetTasksMap(worker);
    }
    if (r === 'staff') {
      return buildStaffTasksMap(worker);
    }
    return [];
  };

  const getOpenTasksForWorker = (worker: WorkerRecord, includeNonTodayAssigned = true): FarmTaskItem[] => {
    const todayOpen = getTodayTasksForWorker(worker).filter(t => !t.is_completed);
    if (!includeNonTodayAssigned) return todayOpen;

    const seen = new Set(todayOpen.map(t => `${t.id}::${(t.title || '').trim().toLowerCase()}`));
    const seenTitleDate = new Set(todayOpen.map(t => `${(t.title || '').trim().toLowerCase()}::${t.due_date}`));
    const result = [...todayOpen];

    // Also include any specifically-assigned open non-daily-chore tasks (e.g., overdue or scheduled tasks assigned directly to this worker)
    allDailyBoardTasks.forEach(t => {
      if (t.is_completed) return;
      if (isAutoDailyChoreId(t.id) && t.due_date !== todayStr) return;
      if (!t.assigned_to_name || !matchesWorkerRecord(worker, t.assigned_to_name)) return;
      const key = `${t.id}::${(t.title || '').trim().toLowerCase()}`;
      const tdKey = `${(t.title || '').trim().toLowerCase()}::${t.due_date}`;
      if (!seen.has(key) && !seenTitleDate.has(tdKey)) {
        seen.add(key);
        seenTitleDate.add(tdKey);
        result.push(t);
      }
    });

    return result.sort((a, b) => (a.due_date || todayStr).localeCompare(b.due_date || todayStr));
  };

  const getOperationalActivities = (
    dateFilter?: (isoDate: string) => boolean,
    includeTaskToggles = true
  ): FarmActivity[] => {
    return activities.filter(a => {
      if (!a || !a.timestamp) return false;
      const isoDate = a.timestamp.slice(0, 10);
      if (dateFilter && !dateFilter(isoDate)) return false;
      if (isAuthNoiseActivity(a)) return false;
      if (isOwnerActivityItem(a, ownerName, workers)) return false;
      if (!includeTaskToggles) {
        const actLower = (a.action || '').toLowerCase();
        if (actLower.startsWith('completed task:') || actLower.startsWith('reopened task:')) return false;
      }
      return true;
    });
  };

  return {
    todayStr,
    staffWorkers,
    vetWorkers,
    dailyTaskWorkers,
    systemGeneratedTasks,
    allDailyBoardTasks,
    todayStaffTasks,
    todayVetTasks,
    todayAllTasks,
    getTodayTasksForWorker,
    getOpenTasksForWorker,
    getTaskCompletedByName,
    getOperationalActivities,
  };
}


