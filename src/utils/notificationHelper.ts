import {
  GoatRecord,
  BreedingRecord,
  HealthRecord,
  FeedRecord,
  MedicationRecord,
  FodderRecord,
  AppView,
  VaccinationEvent,
  SaleRecord,
  ExpenseRecord,
  QuarantineRecord,
  QuarantineRoutineItem,
  UserRole,
  FarmInputRecord,
} from '../types';
import {
  getSoldOrDeadIdentifiers,
  isIdentifierSoldOrDead,
  isGoatStatusExited,
  normalizeAnimalKey,
} from './healthMetricsHelper';

export interface RoleFarmAlert {
  id: string;
  category: string;
  title: string;
  description: string;
  timestamp: string;
  color: 'red' | 'green' | 'blue' | 'amber';
  rawDate: string;
}

export interface FarmNotification {
  id: string;
  category: 'feed_supply' | 'tasks' | 'health_vet' | 'breeding_estimator';
  type: 'feed' | 'task' | 'health' | 'vaccination' | 'breeding';
  priority: 'urgent' | 'high' | 'normal';
  title: string;
  message: string;
  date: string;
  isToday: boolean;
  daysDiff: number; // 0 for today, < 0 for overdue, > 0 for upcoming
  goatId?: string;
  goatName?: string;
  details?: string;
  badge: string;
  actionView: AppView;
  actionSubTab?: string;
  actionLabel: string;
}

export interface TaskLikeItem {
  id: string;
  title: string;
  due_date: string;
  is_completed?: boolean;
  description?: string;
  category?: string;
  goat_id?: string;
}

/**
 * Get current system date in ISO format YYYY-MM-DD
 */
export function getSystemDateStr(): string {
  return new Date().toISOString().split('T')[0];
}

/**
 * Helper to compute day difference between target date and today
 */
function getDaysDiff(targetDateStr: string, baseDateStr: string): number {
  try {
    const target = new Date(targetDateStr);
    const base = new Date(baseDateStr);
    const diffTime = target.getTime() - base.getTime();
    return Math.round(diffTime / (1000 * 60 * 60 * 24));
  } catch {
    return 0;
  }
}

/**
 * Adds days to a date string and returns YYYY-MM-DD
 */
function addDays(dateStr: string, days: number): string {
  try {
    const d = new Date(dateStr);
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  } catch {
    return dateStr;
  }
}

/**
 * Evaluates herd data, feed inventory, tasks, health, and breeding schedules.
 * Generates unified farm notifications with direct intended actions.
 */
export function getFarmNotifications(
  goats: GoatRecord[] = [],
  breeding: BreedingRecord[] = [],
  health: HealthRecord[] = [],
  feeds: FeedRecord[] = [],
  medications: MedicationRecord[] = [],
  tasks: TaskLikeItem[] = [],
  customToday?: string,
  fodder: FodderRecord[] = [],
  vaccinationEvents: VaccinationEvent[] = [],
  sales: SaleRecord[] = [],
  quarantineRecords: QuarantineRecord[] = []
): {
  all: FarmNotification[];
  todayNotifications: FarmNotification[];
  upcomingNotifications: FarmNotification[];
  todayBreedingCount: number;
  todayVaccineCount: number;
  dueGoatsCount: number;
  alertingCategoriesCount: number;
  alertingCategories: string[];
} {
  const todayStr = customToday || getSystemDateStr();

  // Set of sold goat tags / IDs (from sales records and status 'Sold')
  const soldGoatKeys = new Set<string>();
  (sales || []).forEach(s => {
    const t = (s.goat_id || '').toUpperCase().trim();
    if (t) {
      soldGoatKeys.add(t);
      soldGoatKeys.add(t.replace(/^#/, ''));
    }
    const tagNum = ((s as any).tag_number || '').toUpperCase().trim();
    if (tagNum) {
      soldGoatKeys.add(tagNum);
      soldGoatKeys.add(tagNum.replace(/^#/, ''));
    }
  });

  // Set of dead/deceased goat tags / IDs
  const deadGoatKeys = new Set<string>();
  goats.forEach(g => {
    const st = (g.status || '').toLowerCase().trim();
    if (st === 'sold') {
      const t = (g.tag_number || '').toUpperCase().trim();
      soldGoatKeys.add(t);
      soldGoatKeys.add(t.replace(/^#/, ''));
      soldGoatKeys.add((g.id || '').toUpperCase().trim());
    }
    if (st === 'dead' || st === 'deceased' || Boolean(g.death_date)) {
      const t = (g.tag_number || '').toUpperCase().trim();
      deadGoatKeys.add(t);
      deadGoatKeys.add(t.replace(/^#/, ''));
      deadGoatKeys.add((g.id || '').toUpperCase().trim());
    }
  });

  const goatMap = new Map<string, GoatRecord>();
  goats.forEach(g => {
    goatMap.set(g.tag_number, g);
    goatMap.set(g.tag_number.toUpperCase(), g);
    goatMap.set(g.id, g);
  });

  const notifications: FarmNotification[] = [];

  // =========================================================================
  // 1. FEED & SUPPLY NOTIFICATIONS: Low inventory, Depleted rations, Expiry
  // =========================================================================
  feeds.forEach(f => {
    if (f.quantity <= f.min_threshold) {
      const isOut = f.quantity <= 0;
      notifications.push({
        id: `notif-feed-${f.id}`,
        category: 'feed_supply',
        type: 'feed',
        priority: isOut ? 'urgent' : 'high',
        title: isOut ? `Out of Stock: ${f.name}` : `Low Feed Inventory: ${f.name}`,
        message: `${f.name} (${f.category}) has only ${f.quantity} ${f.unit} in store. Safe minimum reorder threshold is ${f.min_threshold} ${f.unit}. Reorder now to maintain nutrition balance.`,
        date: f.last_restocked || todayStr,
        isToday: true,
        daysDiff: 0,
        details: `Remaining: ${f.quantity} ${f.unit} • Threshold: ${f.min_threshold} ${f.unit}`,
        badge: isOut ? 'Out of Stock' : 'Low Feed Stock',
        actionView: 'feed_supply',
        actionSubTab: 'feeds',
        actionLabel: 'Restock Feeds Inventory',
      });
    }
  });

  // Fodder & Forage reserves (Napier, Silage, Hay, Lucerne)
  fodder.forEach(f => {
    if (f.quantity <= f.min_threshold) {
      const isOut = f.quantity <= 0;
      notifications.push({
        id: `notif-fodder-${f.id}`,
        category: 'feed_supply',
        type: 'feed',
        priority: isOut ? 'urgent' : 'high',
        title: isOut ? `Out of Fodder: ${f.name}` : `Low Fodder Reserve: ${f.name}`,
        message: `Forage inventory "${f.name}" (${f.fodder_type}) has only ${f.quantity} ${f.unit} left at ${f.storage_location}. Minimum safety reserve is ${f.min_threshold} ${f.unit}. Harvest or chop more roughage to prevent herd rumen stress.`,
        date: f.harvest_date || todayStr,
        isToday: true,
        daysDiff: 0,
        details: `Location: ${f.storage_location} • Current: ${f.quantity} ${f.unit} • Threshold: ${f.min_threshold} ${f.unit}`,
        badge: isOut ? 'Fodder Depleted' : 'Low Fodder Stock',
        actionView: 'feed_supply',
        actionSubTab: 'fodder',
        actionLabel: 'Manage Fodder & Harvest',
      });
    }
  });

  medications.forEach(m => {
    const isOut = m.quantity <= 0;
    const isLow = m.quantity <= m.min_threshold;
    if (isLow) {
      notifications.push({
        id: `notif-med-${m.id}`,
        category: 'feed_supply',
        type: 'feed',
        priority: isOut ? 'urgent' : 'high',
        title: isOut ? `Depleted Medication: ${m.name}` : `Low Medication Stock: ${m.name}`,
        message: `Veterinary supply "${m.name}" has only ${m.quantity} ${m.unit} in dispensary (threshold: ${m.min_threshold} ${m.unit}). Order replenishment for herd biosecurity.`,
        date: m.last_restocked || todayStr,
        isToday: true,
        daysDiff: 0,
        details: `Category: ${m.category} • Current: ${m.quantity} ${m.unit}`,
        badge: isOut ? 'Med Depleted' : 'Low Meds Stock',
        actionView: 'feed_supply',
        actionSubTab: 'medications',
        actionLabel: 'Restock Veterinary Supply',
      });
    }

    if (m.expiry_date) {
      const expDiff = getDaysDiff(m.expiry_date, todayStr);
      if (expDiff <= 14 && !isLow) {
        notifications.push({
          id: `notif-med-exp-${m.id}`,
          category: 'feed_supply',
          type: 'feed',
          priority: expDiff <= 0 ? 'urgent' : 'normal',
          title: expDiff <= 0 ? `Expired Veterinary Supply: ${m.name}` : `Medication Expiring in ${expDiff}d: ${m.name}`,
          message: `${m.name} ${expDiff <= 0 ? 'expired on' : 'will expire on'} ${m.expiry_date}. Inspect medical cabinet and dispose of expired bottles safely.`,
          date: m.expiry_date,
          isToday: expDiff <= 0,
          daysDiff: expDiff,
          details: `Batch: ${m.batch_number || 'Standard'} • Expiry: ${m.expiry_date}`,
          badge: expDiff <= 0 ? '⚠️ Expired Meds' : '⏳ Expiring Soon',
          actionView: 'feed_supply',
          actionSubTab: 'medications',
          actionLabel: 'Review Medical Cabinet',
        });
      }
    }
  });

  // =========================================================================
  // 2. DAILY TASKS & SCHEDULES NOTIFICATIONS: Due today or overdue tasks
  // =========================================================================
  let effectiveTasks = [...tasks];
  if (effectiveTasks.length === 0) {
    try {
      const savedTasks = localStorage.getItem('sgm_farm_custom_tasks');
      if (savedTasks) {
        effectiveTasks = JSON.parse(savedTasks);
      }
    } catch {
      // ignore
    }
  }

  let completedTasksMap: Record<string, any> = {};
  try {
    const savedCompleted = localStorage.getItem('sgm_farm_tasks_completed_map');
    if (savedCompleted) {
      completedTasksMap = JSON.parse(savedCompleted);
    }
  } catch {
    // ignore
  }

  effectiveTasks.forEach(t => {
    if (t.is_completed || completedTasksMap[t.id]) return;

    // Strictly exclude tasks for sold or dead animals
    if (t.goat_id) {
      const gid = t.goat_id.toUpperCase().trim();
      const gidClean = gid.replace(/^#/, '');
      if (soldGoatKeys.has(gid) || soldGoatKeys.has(gidClean) || deadGoatKeys.has(gid) || deadGoatKeys.has(gidClean)) {
        return;
      }
    }
    const taskText = `${t.title || ''} ${t.description || ''}`.toUpperCase();
    let matchesInactive = false;
    for (const key of soldGoatKeys) {
      if (key && key.length >= 3) {
        const regex = new RegExp(`(^|[^A-Z0-9])#?${key.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}([^A-Z0-9]|$)`, 'i');
        if (regex.test(taskText)) {
          matchesInactive = true;
          break;
        }
      }
    }
    if (!matchesInactive) {
      for (const key of deadGoatKeys) {
        if (key && key.length >= 3) {
          const regex = new RegExp(`(^|[^A-Z0-9])#?${key.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}([^A-Z0-9]|$)`, 'i');
          if (regex.test(taskText)) {
            matchesInactive = true;
            break;
          }
        }
      }
    }
    if (matchesInactive) return;

    const diff = getDaysDiff(t.due_date, todayStr);
    if (diff <= 0) {
      notifications.push({
        id: `notif-task-${t.id}`,
        category: 'tasks',
        type: 'task',
        priority: diff < 0 ? 'urgent' : 'high',
        title: diff < 0 ? `Overdue Task: ${t.title}` : `Task Due Today: ${t.title}`,
        message: t.description || `Scheduled daily farm task "${t.title}" is ${diff < 0 ? `overdue by ${Math.abs(diff)} days` : 'due for execution today'}.`,
        date: t.due_date,
        isToday: diff === 0,
        daysDiff: diff,
        details: diff < 0 ? `Overdue since ${t.due_date}` : 'Scheduled for today',
        badge: diff < 0 ? 'Overdue Task' : 'Task Due Today',
        actionView: 'tasks',
        actionLabel: 'Open Tasks & Complete',
      });
    }
  });

  // Active quarantine records keys
  const activeQuarantineGoatTags = new Set(
    (quarantineRecords || [])
      .filter(q => q.status === 'Active')
      .flatMap(q => [
        (q.goat_id || '').toUpperCase().trim(),
        (q.goat_id || '').toUpperCase().trim().replace(/^#/, ''),
      ])
  );

  // Quarantine biosecurity daily health checks (strictly for living, on-farm, non-sold herd members)
  goats.forEach(g => {
    const gTag = (g.tag_number || '').toUpperCase().trim();
    const gTagClean = gTag.replace(/^#/, '');
    const gId = (g.id || '').toUpperCase().trim();

    // STRICT: Any animal sold MUST NOT have quarantine alerts or appear in quarantine
    if (soldGoatKeys.has(gTag) || soldGoatKeys.has(gTagClean) || soldGoatKeys.has(gId)) return;
    if (deadGoatKeys.has(gTag) || deadGoatKeys.has(gTagClean) || deadGoatKeys.has(gId)) return;
    if (g.status === 'Sold' || g.status === 'Dead' || g.status === 'Deceased' || Boolean(g.death_date)) return;
    if (/^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(gTag)) return;

    const isQuarantined =
      g.status === 'Quarantine' ||
      activeQuarantineGoatTags.has(gTag) ||
      activeQuarantineGoatTags.has(gTagClean) ||
      activeQuarantineGoatTags.has(gId);

    if (isQuarantined) {
      notifications.push({
        id: `notif-quarantine-${g.id}`,
        category: 'health_vet',
        type: 'task',
        priority: 'urgent',
        title: `Quarantine Protocol: #${gTagClean}${g.name && g.name !== g.tag_number ? ` (${g.name})` : ''}`,
        message: `Biosecurity isolation in progress. Daily clinical inspection, pen disinfection, and quarantine SOP routines required.`,
        date: todayStr,
        isToday: true,
        daysDiff: 0,
        goatId: gTagClean,
        goatName: g.name,
        details: 'Daily isolation observation & biosecurity protocol',
        badge: 'Quarantine SOP',
        actionView: 'health_vet',
        actionSubTab: 'quarantine',
        actionLabel: 'Open Quarantine Monitor',
      });
    }
  });

  // =========================================================================
  // 3. BREEDING NOTIFICATIONS: Kidding Deliveries & Mating
  // =========================================================================
  breeding.forEach(b => {
    if (b.status === 'Delivered' || b.status === 'Failed') return;

    const damTag = (b.female_id || '').toUpperCase().trim();
    const damTagClean = damTag.replace(/^#/, '');
    if (soldGoatKeys.has(damTag) || soldGoatKeys.has(damTagClean)) return;
    if (deadGoatKeys.has(damTag) || deadGoatKeys.has(damTagClean)) return;

    const femaleGoat = goatMap.get(b.female_id) || goatMap.get((b.female_id || '').toUpperCase());
    if (femaleGoat && (femaleGoat.status === 'Sold' || femaleGoat.status === 'Dead' || femaleGoat.status === 'Deceased')) return;

    const femaleName = femaleGoat?.name ? `${femaleGoat.name} (${b.female_id})` : b.female_id;

    // Check Expected Kidding Date
    if (b.expected_birth) {
      const diff = getDaysDiff(b.expected_birth, todayStr);

      if (diff === 0) {
        notifications.push({
          id: `notif-kidding-today-${b.id}`,
          category: 'breeding_estimator',
          type: 'breeding',
          priority: 'urgent',
          title: `Expected Kidding Due Today (0d): ${femaleName}`,
          message: `Doe ${femaleName} has reached her projected kidding date (${b.expected_birth}). Monitor closely for contractions, vulva relaxation, and prepare sterile kidding supplies.`,
          date: b.expected_birth,
          isToday: true,
          daysDiff: 0,
          goatId: b.female_id,
          goatName: femaleGoat?.name,
          details: b.notes || 'Ultrasound/natural gestation tracking',
          badge: 'Kidding Due Today',
          actionView: 'breeding_estimator',
          actionSubTab: 'pregnancy_kidding',
          actionLabel: 'Go to Kidding Watchlist',
        });
      } else if (diff === 1) {
        notifications.push({
          id: `notif-kidding-tomorrow-${b.id}`,
          category: 'breeding_estimator',
          type: 'breeding',
          priority: 'high',
          title: `Expected Kidding Tomorrow (1d): ${femaleName}`,
          message: `Doe ${femaleName} is due for kidding tomorrow on ${b.expected_birth}. Prepare clean dry bedding and separate into maternity stall.`,
          date: b.expected_birth,
          isToday: false,
          daysDiff: 1,
          goatId: b.female_id,
          goatName: femaleGoat?.name,
          details: b.notes,
          badge: 'Due Tomorrow (1d)',
          actionView: 'breeding_estimator',
          actionSubTab: 'pregnancy_kidding',
          actionLabel: 'Inspect Expectant Doe',
        });
      }

      // Pre-Kidding CD/T Booster (30 days before birth)
      const cdtDueDate = addDays(b.expected_birth, -30);
      const cdtDiff = getDaysDiff(cdtDueDate, todayStr);
      if (cdtDiff === 0) {
        notifications.push({
          id: `notif-prekidding-cdt-${b.id}`,
          category: 'health_vet',
          type: 'vaccination',
          priority: 'urgent',
          title: `Pre-Kidding CD/T Booster Due Today: ${femaleName}`,
          message: `Administer CD/T toxoid vaccine to doe ${femaleName} today (4 weeks prior to kidding ${b.expected_birth}) to maximize protective colostral antibodies for newborns.`,
          date: cdtDueDate,
          isToday: true,
          daysDiff: 0,
          goatId: b.female_id,
          goatName: femaleGoat?.name,
          details: 'Clostridium perfringens Types C & D + Tetanus Booster',
          badge: 'CD/T Booster Due',
          actionView: 'health_vet',
          actionSubTab: 'vaccinations',
          actionLabel: 'Administer CD/T Vaccine',
        });
      }
    }

    // Check Scheduled Mating Today
    if (b.mating_date) {
      const matingDiff = getDaysDiff(b.mating_date, todayStr);
      if (matingDiff === 0 && b.status === 'Active') {
        notifications.push({
          id: `notif-mating-today-${b.id}`,
          category: 'breeding_estimator',
          type: 'breeding',
          priority: 'high',
          title: `Breeding Service Scheduled Today: ${femaleName}`,
          message: `Scheduled mating for doe ${femaleName} with Sire ${b.male_id} recorded for today. Verify buck turnout and observe mating acceptance.`,
          date: b.mating_date,
          isToday: true,
          daysDiff: 0,
          goatId: b.female_id,
          goatName: femaleGoat?.name,
          details: `Sire: ${b.male_id}`,
          badge: 'Mating Scheduled Today',
          actionView: 'breeding_estimator',
          actionSubTab: 'mating_breeding',
          actionLabel: 'View Mating Service',
        });
      }
    }
  });

  // =========================================================================
  // 4. VACCINATION & HEALTH NOTIFICATIONS
  // =========================================================================
  health.forEach(h => {
    const hTag = (h.goat_id || '').toUpperCase().trim();
    const hTagClean = hTag.replace(/^#/, '');
    if (soldGoatKeys.has(hTag) || soldGoatKeys.has(hTagClean)) return;
    if (deadGoatKeys.has(hTag) || deadGoatKeys.has(hTagClean)) return;

    const goat = goatMap.get(h.goat_id) || goatMap.get((h.goat_id || '').toUpperCase());
    if (goat && (goat.status === 'Sold' || goat.status === 'Dead' || goat.status === 'Deceased' || Boolean(goat.death_date))) return;

    const goatDisplayName = goat?.name ? `${goat.name} (${h.goat_id})` : h.goat_id;
    const isVaccine =
      h.checkup_type === 'Vaccination' ||
      h.treatment.toLowerCase().includes('vaccin') ||
      h.treatment.toLowerCase().includes('booster') ||
      h.treatment.toLowerCase().includes('toxoid') ||
      h.treatment.toLowerCase().includes('bar-vac') ||
      h.treatment.toLowerCase().includes('cd/t') ||
      h.treatment.toLowerCase().includes('cdt') ||
      h.treatment.toLowerCase().includes('ccpp') ||
      h.treatment.toLowerCase().includes('anthrax');

    if (h.checkup_date) {
      const diff = getDaysDiff(h.checkup_date, todayStr);

      if (diff === 0) {
        if (isVaccine) {
          notifications.push({
            id: `notif-vaccine-today-${h.id}`,
            category: 'health_vet',
            type: 'vaccination',
            priority: 'urgent',
            title: `Vaccination Reminder: ${goatDisplayName}`,
            message: `Vaccine treatment scheduled for today: "${h.treatment}". Administer according to protocol (subcutaneous / intramuscular) and record batch info.`,
            date: h.checkup_date,
            isToday: true,
            daysDiff: 0,
            goatId: h.goat_id,
            goatName: goat?.name,
            details: `Veterinarian / Administrator: ${h.vet_name || 'Farm Staff'}`,
            badge: 'Vaccination Due Today',
            actionView: 'health_vet',
            actionSubTab: 'vaccinations',
            actionLabel: 'Administer Vaccination',
          });
        } else if (h.status === 'Under Treatment' || h.checkup_type === 'Illness') {
          notifications.push({
            id: `notif-treatment-today-${h.id}`,
            category: 'health_vet',
            type: 'health',
            priority: 'high',
            title: `Medical Follow-Up Scheduled Today: ${goatDisplayName}`,
            message: `Follow-up evaluation for condition "${h.condition}". Prescribed treatment: ${h.treatment}.`,
            date: h.checkup_date,
            isToday: true,
            daysDiff: 0,
            goatId: h.goat_id,
            goatName: goat?.name,
            details: `Attending Vet: ${h.vet_name || 'Unassigned'}`,
            badge: 'Checkup Due Today',
            actionView: 'health_vet',
            actionSubTab: 'treatments',
            actionLabel: 'Open Health Records',
          });
        }
      } else if (diff > 0 && diff <= 3 && isVaccine) {
        notifications.push({
          id: `notif-vaccine-upcoming-${h.id}`,
          category: 'health_vet',
          type: 'vaccination',
          priority: 'high',
          title: `Upcoming Vaccination in ${diff} Day${diff > 1 ? 's' : ''}: ${goatDisplayName}`,
          message: `Vaccine "${h.treatment}" is scheduled for ${h.checkup_date}. Check cold-chain storage and syringe supply.`,
          date: h.checkup_date,
          isToday: false,
          daysDiff: diff,
          goatId: h.goat_id,
          goatName: goat?.name,
          details: `Vet: ${h.vet_name || 'Staff'}`,
          badge: `Vaccine in ${diff}d`,
          actionView: 'health_vet',
          actionSubTab: 'vaccinations',
          actionLabel: 'View Vaccination Schedule',
        });
      }
    }
  });

  // =========================================================================
  // VACCINATION SCHEDULE NOTIFICATIONS (Due within 7 days, today, or overdue)
  // =========================================================================
  const isGoatLivingOnFarm = (g: GoatRecord) => {
    const tag = (g.tag_number || '').toUpperCase().trim();
    const clean = tag.replace(/^#/, '');
    const id = (g.id || '').toUpperCase().trim();
    if (soldGoatKeys.has(tag) || soldGoatKeys.has(clean) || soldGoatKeys.has(id)) return false;
    if (deadGoatKeys.has(tag) || deadGoatKeys.has(clean) || deadGoatKeys.has(id)) return false;
    return !isGoatStatusExited(g.status, g.death_date);
  };
  const livingGoatsOnFarm = goats.filter(isGoatLivingOnFarm);

  vaccinationEvents.forEach(evt => {
    // Only notify for scheduled or overdue events that are not completed
    if (evt.status === 'Completed') return;

    let effectiveCount = evt.animal_count || 0;
    if (evt.goat_ids && evt.goat_ids.length > 0) {
      const livingTargeted = evt.goat_ids.filter(rawId => {
        const clean = normalizeAnimalKey(rawId);
        if (!clean) return false;
        if (soldGoatKeys.has(rawId.toUpperCase().trim()) || soldGoatKeys.has(clean)) return false;
        if (deadGoatKeys.has(rawId.toUpperCase().trim()) || deadGoatKeys.has(clean)) return false;
        const matched = goatMap.get(rawId) || goatMap.get(rawId.toUpperCase()) || goatMap.get(clean);
        if (matched && !isGoatLivingOnFarm(matched)) return false;
        return true;
      });
      if (livingTargeted.length === 0) return;
      effectiveCount = livingTargeted.length;
    } else if (evt.target_group && evt.scope !== 'all') {
      const groupLiving = livingGoatsOnFarm.filter(
        g => (g.group || '').toLowerCase() === evt.target_group!.toLowerCase()
      );
      if (goats.length > 0 && groupLiving.length === 0) return;
      if (groupLiving.length > 0) effectiveCount = groupLiving.length;
    } else if (evt.scope === 'all' || (evt.target_label || '').toLowerCase().includes('all')) {
      if (goats.length > 0 && livingGoatsOnFarm.length === 0) return;
      if (livingGoatsOnFarm.length > 0) effectiveCount = livingGoatsOnFarm.length;
    } else if (evt.target_label) {
      const cleanTarget = normalizeAnimalKey(evt.target_label);
      if (soldGoatKeys.has(cleanTarget) || deadGoatKeys.has(cleanTarget)) return;
    }

    const diff = getDaysDiff(evt.date, todayStr);

    // Overdue or Due Today
    if (diff <= 0) {
      const isDueToday = diff === 0;
      notifications.push({
        id: `notif-vac-evt-due-${evt.id}`,
        category: 'health_vet',
        type: 'vaccination',
        priority: 'urgent',
        title: isDueToday
          ? `Vaccination Due Today: ${evt.vaccine_name}`
          : `Overdue Vaccination (${Math.abs(diff)}d ago): ${evt.vaccine_name}`,
        message: isDueToday
          ? `${evt.vaccine_name} is scheduled for today for ${evt.target_label} (${effectiveCount} animal${effectiveCount === 1 ? '' : 's'}). Dose: ${evt.dose || '2 ml SQ'}.`
          : `${evt.vaccine_name} scheduled for ${evt.date} was not administered yet. Please review and administer to ${evt.target_label}.`,
        date: evt.date,
        isToday: isDueToday,
        daysDiff: diff,
        details: `Target: ${evt.target_label} • ${effectiveCount} animal(s) • Admin: ${evt.administrator || 'Farm Vet'}`,
        badge: isDueToday ? 'Vaccination Due Today' : `Overdue ${Math.abs(diff)}d`,
        actionView: 'health_vet',
        actionSubTab: 'vaccinations',
        actionLabel: 'Administer Vaccination',
      });
    }
    // Due within 1 week (1 to 7 days ahead)
    else if (diff > 0 && diff <= 7) {
      notifications.push({
        id: `notif-vac-evt-upcoming-${evt.id}`,
        category: 'health_vet',
        type: 'vaccination',
        priority: diff <= 3 ? 'high' : 'normal',
        title: diff === 1
          ? `Vaccination Due Tomorrow: ${evt.vaccine_name}`
          : `Vaccination Due in ${diff} Days: ${evt.vaccine_name}`,
        message: `${evt.vaccine_name} for ${evt.target_label} (${effectiveCount} animal${effectiveCount === 1 ? '' : 's'}) is scheduled for ${evt.date}. Verify vaccine supplies and cold-chain storage.`,
        date: evt.date,
        isToday: false,
        daysDiff: diff,
        details: `Target: ${evt.target_label} • Dose: ${evt.dose || '2 ml SQ'} • Admin: ${evt.administrator || 'Farm Vet'}`,
        badge: `Vaccine in ${diff}d`,
        actionView: 'health_vet',
        actionSubTab: 'vaccinations',
        actionLabel: 'View Vaccination Schedule',
      });
    }
  });

    // Sort: Overdue/Today items first (urgent -> high -> normal), then upcoming by daysDiff ascending
  notifications.sort((a, b) => {
    if (a.isToday && !b.isToday) return -1;
    if (!a.isToday && b.isToday) return 1;
    if (a.isToday && b.isToday) {
      const prioOrder = { urgent: 0, high: 1, normal: 2 };
      return prioOrder[a.priority] - prioOrder[b.priority];
    }
    return a.daysDiff - b.daysDiff;
  });

  const todayNotifications = notifications.filter(n => n.isToday || n.daysDiff <= 0);
  const upcomingNotifications = notifications
    .filter(n => !n.isToday && n.daysDiff > 0)
    .sort((a, b) => a.daysDiff - b.daysDiff);

  const todayBreedingCount = todayNotifications.filter(n => n.type === 'breeding').length;
  const todayVaccineCount = todayNotifications.filter(n => n.type === 'vaccination').length;

  // Distinct count of pregnant does due today (0) or a day after today (1)
  const dueDoeTags = new Set<string>();
  breeding.forEach(b => {
    if (b.status === 'Delivered' || b.status === 'Failed' || !b.expected_birth) return;
    const femaleGoat = goatMap.get(b.female_id) || goatMap.get((b.female_id || '').toUpperCase());
    if (femaleGoat && (femaleGoat.status === 'Sold' || femaleGoat.status === 'Dead')) return;
    const diff = getDaysDiff(b.expected_birth, todayStr);
    if (diff === 0 || diff === 1) {
      dueDoeTags.add(b.female_id);
    }
  });
  const dueGoatsCount = dueDoeTags.size;

  // Compute distinct alerting categories (pages) that have active notifications
  const alertingCategoriesSet = new Set<string>();
  todayNotifications.forEach(n => {
    alertingCategoriesSet.add(n.category);
  });
  const alertingCategories = Array.from(alertingCategoriesSet);
  const alertingCategoriesCount = alertingCategories.length;

  return {
    all: notifications,
    todayNotifications,
    upcomingNotifications,
    todayBreedingCount,
    todayVaccineCount,
    dueGoatsCount,
    alertingCategoriesCount,
    alertingCategories,
  };
}

/**
 * Web Audio API synthesizer for native device notification ringtone chime.
 * Generates a clean, harmonious two-tone chime (880Hz -> 1320Hz) without external audio file dependencies.
 */
export function playNotificationChime(): void {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    const audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    const now = audioCtx.currentTime;

    // Note 1: E5 (659.25 Hz)
    const osc1 = audioCtx.createOscillator();
    const gain1 = audioCtx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(659.25, now);
    gain1.gain.setValueAtTime(0, now);
    gain1.gain.linearRampToValueAtTime(0.2, now + 0.02);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(audioCtx.destination);
    osc1.start(now);
    osc1.stop(now + 0.35);

    // Note 2: A5 (880 Hz) - slightly delayed for bell chime feel
    const osc2 = audioCtx.createOscillator();
    const gain2 = audioCtx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.12);
    gain2.gain.setValueAtTime(0, now + 0.12);
    gain2.gain.linearRampToValueAtTime(0.25, now + 0.14);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc2.connect(gain2);
    gain2.connect(audioCtx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.65);

    // Note 3: High harmonic shimmer (1318.5 Hz)
    const osc3 = audioCtx.createOscillator();
    const gain3 = audioCtx.createGain();
    osc3.type = 'triangle';
    osc3.frequency.setValueAtTime(1318.5, now + 0.22);
    gain3.gain.setValueAtTime(0, now + 0.22);
    gain3.gain.linearRampToValueAtTime(0.15, now + 0.24);
    gain3.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    osc3.connect(gain3);
    gain3.connect(audioCtx.destination);
    osc3.start(now + 0.22);
    osc3.stop(now + 0.85);
  } catch {
    // Audio context not allowed or not supported; fail gracefully
  }
}

/**
 * Requests device notification permissions from the browser.
 */
export async function requestDevicePushPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission === 'granted') {
    return true;
  }
  if (Notification.permission !== 'denied') {
    try {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Dispatches an audible and visual device push notification.
 */
export function triggerDeviceNotification(title: string, body: string): void {
  // Play device chime
  playNotificationChime();

  // Push native browser notification if granted
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: '/favicon.ico',
        badge: '/favicon.ico',
      });
    } catch {
      // ignore
    }
  }
}

/**
 * Formats alert date into clean date-only format: "Nov 14, 2026"
 */
export function formatAlertTimestamp(dateStr?: string, _defaultHour: number = 8, _defaultMinute: number = 20): string {
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const formatLocalToday = () => {
    const now = new Date();
    return `${monthNames[now.getMonth()] || 'Nov'} ${now.getDate()}, ${now.getFullYear()}`;
  };

  try {
    if (!dateStr) return formatLocalToday();

    // Parse YYYY-MM-DD directly to avoid timezone day shifts
    const ymdOnly = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymdOnly) {
      const year = Number(ymdOnly[1]);
      const monthIdx = Number(ymdOnly[2]) - 1;
      const day = Number(ymdOnly[3]);
      if (monthIdx >= 0 && monthIdx < 12 && day >= 1 && day <= 31) {
        return `${monthNames[monthIdx]} ${day}, ${year}`;
      }
    }

    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return formatLocalToday();

    const month = monthNames[d.getMonth()] || 'Nov';
    const day = d.getDate();
    const year = d.getFullYear();

    return `${month} ${day}, ${year}`;
  } catch {
    return formatLocalToday();
  }
}

/**
 * Generates tailored role-specific farm alerts for Owner, Veterinarian, and Staff.
 * Strictly adheres to the template, colors, and content rules:
 * - Owner: System updates (Staff routines, New goats, Confirmations, Low stock, Expenses, Missed quarantine summary "3 Quarantine routine missed")
 * - Vet: Clinical cases, Vaccinations due, Treatment follow-ups, Quarantine assessments
 * - Staff: Assigned duties, Daily feeding/cleaning, Quarantine observations, Stock checks, Expense logging
 * - STRICTLY NO action links/buttons inside notification items.
 */
export function getRoleSpecificAlerts(
  role: UserRole = 'Owner',
  goats: GoatRecord[] = [],
  breeding: BreedingRecord[] = [],
  health: HealthRecord[] = [],
  feeds: FeedRecord[] = [],
  medications: MedicationRecord[] = [],
  fodder: FodderRecord[] = [],
  tasks: TaskLikeItem[] = [],
  vaccinationEvents: VaccinationEvent[] = [],
  sales: SaleRecord[] = [],
  expenses: ExpenseRecord[] = [],
  quarantineRecords: QuarantineRecord[] = [],
  farmInputs: FarmInputRecord[] = [],
  customToday?: string
): RoleFarmAlert[] {
  const alerts: RoleFarmAlert[] = [];
  const todayStr = customToday || getSystemDateStr();

  const soldOrDeadKeys = getSoldOrDeadIdentifiers(goats, sales);

  // Active goats mapping (exclude deceased or sold)
  const activeGoats = goats.filter(
    g =>
      !isGoatStatusExited(g.status, g.death_date) &&
      !isIdentifierSoldOrDead(g.tag_number, soldOrDeadKeys) &&
      !isIdentifierSoldOrDead(g.id, soldOrDeadKeys)
  );

  // =========================================================================
  // Accurate Stock Overview Low-Stock Checks (mirrors StockOverviewTab.tsx)
  // =========================================================================
  const lowStockFeeds = feeds.filter(f => f.quantity <= (f.min_threshold || 10));
  const lowStockInputs = farmInputs.filter(i => i.quantity <= (i.min_threshold || 5));
  const lowStockMeds = medications.filter(m => m.quantity <= (m.min_threshold || 5));
  const lowStockFodder = fodder.filter(f => f.quantity <= (f.min_threshold || 100));

  // =========================================================================
  // 1. OWNER ALERTS (Today only; static quarantine summary)
  // Categories: All, Health & Vet, Herd, Breeding, Inventory, Finance
  // =========================================================================
  if (role === 'Owner') {
    // 1.1 Quarantine routine missed: Static for owner as requested
    alerts.push({
      id: 'owner-quarantine-static',
      category: 'Health & Vet',
      title: 'Quarantine routines missed',
      description: '3 Quarantine routine missed',
      timestamp: formatAlertTimestamp(todayStr, 8, 45),
      color: 'amber',
      rawDate: todayStr,
    });

    // 1.2 Sick goat reported: ONLY if reported TODAY and animal is still on farm
    const sickToday = health.filter(
      h => h.checkup_date === todayStr &&
           (h.status === 'Under Treatment' || h.checkup_type === 'Illness') &&
           h.status !== 'Recovered' && h.status !== 'Healthy' && h.status !== 'Deceased' &&
           !isIdentifierSoldOrDead(h.goat_id, soldOrDeadKeys)
    );
    sickToday.forEach(sickGoat => {
      if (sickGoat.goat_id) {
        const sickGoatTag = sickGoat.goat_id.replace(/^#/, '');
        alerts.push({
          id: `owner-sick-${sickGoat.id}`,
          category: 'Health & Vet',
          title: `Sick goat reported – ${sickGoatTag}`,
          description: sickGoat.condition
            ? `Farm staff reported ${sickGoat.condition.toLowerCase()} requiring veterinary attention.`
            : 'Farm staff reported illness requiring veterinary attention.',
          timestamp: formatAlertTimestamp(todayStr, 8, 20),
          color: 'red',
          rawDate: todayStr,
        });
      }
    });

    // 1.3 New goat registered: ONLY if registered TODAY
    const goatsRegisteredToday = activeGoats.filter(
      g => g.created_at && g.created_at.startsWith(todayStr)
    );
    goatsRegisteredToday.forEach(g => {
      const tag = g.tag_number.replace(/^#/, '');
      const group = g.group ? `Group ${g.group}` : 'Group C';
      alerts.push({
        id: `owner-new-goat-${g.id}`,
        category: 'Herd',
        title: `New goat registered – ${tag}`,
        description: `A new goat was added to the herd and assigned to ${group}.`,
        timestamp: formatAlertTimestamp(g.created_at || todayStr, 9, 5),
        color: 'green',
        rawDate: todayStr,
      });
    });

    // 1.4 Pregnancy confirmed: ONLY if confirmed TODAY and doe is still on farm
    const pregConfirmedToday = breeding.filter(
      b => b.status === 'Active' &&
           Boolean(b.expected_birth) &&
           (b.mating_date === todayStr || b.confirmation_date === todayStr) &&
           !isIdentifierSoldOrDead(b.female_id, soldOrDeadKeys)
    );
    pregConfirmedToday.forEach(b => {
      if (b.female_id) {
        const damTag = b.female_id.replace(/^#/, '');
        const expectedKiddingStr = new Date(b.expected_birth!).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });
        alerts.push({
          id: `owner-preg-${b.id}`,
          category: 'Breeding',
          title: `Pregnancy confirmed – ${damTag}`,
          description: `Pregnancy confirmed. Expected kidding: ${expectedKiddingStr}.`,
          timestamp: formatAlertTimestamp(todayStr, 10, 24),
          color: 'blue',
          rawDate: todayStr,
        });
      }
    });

    // 1.5 Low stock from Stock Overview page (Feeds, Fodder, Meds, Farm Inputs)
    lowStockFeeds.forEach(f => {
      alerts.push({
        id: `owner-low-feed-${f.id}`,
        category: 'Inventory',
        title: 'Feed stock running low',
        description: `${f.name} has fallen below the minimum stock level (${f.quantity} ${f.unit || 'kg'} remaining).`,
        timestamp: formatAlertTimestamp(todayStr, 16, 35),
        color: 'amber',
        rawDate: todayStr,
      });
    });

    lowStockFodder.forEach(f => {
      alerts.push({
        id: `owner-low-fodder-${f.id}`,
        category: 'Inventory',
        title: 'Fodder stock running low',
        description: `${f.name} has fallen below the safety reserve (${f.quantity} ${f.unit || 'kg'} remaining).`,
        timestamp: formatAlertTimestamp(todayStr, 16, 35),
        color: 'amber',
        rawDate: todayStr,
      });
    });

    lowStockMeds.forEach(m => {
      alerts.push({
        id: `owner-low-med-${m.id}`,
        category: 'Inventory',
        title: 'Medication stock running low',
        description: `${m.name} dispensary inventory has fallen below minimum stock (${m.quantity} ${m.unit || 'bottles'} remaining).`,
        timestamp: formatAlertTimestamp(todayStr, 16, 35),
        color: 'amber',
        rawDate: todayStr,
      });
    });

    lowStockInputs.forEach(i => {
      alerts.push({
        id: `owner-low-input-${i.id}`,
        category: 'Inventory',
        title: 'Farm input stock running low',
        description: `${i.name} has fallen below minimum threshold (${i.quantity} ${i.unit || 'units'} remaining).`,
        timestamp: formatAlertTimestamp(todayStr, 16, 35),
        color: 'amber',
        rawDate: todayStr,
      });
    });

    // 1.6 Expenses recorded TODAY
    const expensesToday = expenses.filter(e => e.date === todayStr);
    expensesToday.forEach(e => {
      alerts.push({
        id: `owner-expense-${e.id}`,
        category: 'Finance',
        title: `Expense recorded – ${e.category || 'Farm supplies'}`,
        description: `Staff recorded an expense of Ksh ${e.amount.toLocaleString()}.`,
        timestamp: formatAlertTimestamp(todayStr, 11, 15),
        color: 'amber',
        rawDate: todayStr,
      });
    });
  }

  // =========================================================================
  // 2. VETERINARIAN ALERTS (Today only)
  // Categories: All, Health Cases, Vaccinations, Treatments, Quarantine
  // =========================================================================
  else if (role === 'Vet') {
    // 2.1 Health cases recorded TODAY
    const casesToday = health.filter(
      h => h.checkup_date === todayStr &&
           (h.checkup_type === 'Illness' || h.status === 'Under Treatment') &&
           h.status !== 'Recovered' && h.status !== 'Healthy' && h.status !== 'Deceased' &&
           !isIdentifierSoldOrDead(h.goat_id, soldOrDeadKeys)
    );
    casesToday.forEach(h => {
      if (h.goat_id) {
        const caseTag = h.goat_id.replace(/^#/, '');
        alerts.push({
          id: `vet-case-${h.id}`,
          category: 'Health Cases',
          title: `New health case – ${caseTag}`,
          description: h.condition
            ? `Goat reported with ${h.condition.toLowerCase()}; assessment required.`
            : 'Goat reported with loss of appetite; assessment required.',
          timestamp: formatAlertTimestamp(todayStr, 8, 20),
          color: 'red',
          rawDate: todayStr,
        });
      }
    });

    // 2.2 Vaccinations scheduled for TODAY (only if living target animals remain)
    const vacsToday = vaccinationEvents.filter(v => {
      if (v.date !== todayStr || v.status !== 'Scheduled') return false;
      if (v.goat_ids && v.goat_ids.length > 0) {
        return v.goat_ids.some(id => !isIdentifierSoldOrDead(id, soldOrDeadKeys));
      }
      if (v.target_group && v.scope !== 'all') {
        return goats.length === 0 || activeGoats.some(g => (g.group || '').toLowerCase() === v.target_group!.toLowerCase());
      }
      if (v.scope === 'all' || (v.target_label || '').toLowerCase().includes('all')) {
        return goats.length === 0 || activeGoats.length > 0;
      }
      return !isIdentifierSoldOrDead(v.target_label, soldOrDeadKeys);
    });
    vacsToday.forEach(v => {
      const vacTarget = v.target_label || 'Group B';
      alerts.push({
        id: `vet-vac-due-${v.id}`,
        category: 'Vaccinations',
        title: `Vaccination due – ${vacTarget}`,
        description: `Scheduled vaccination for ${vacTarget} is due today.`,
        timestamp: formatAlertTimestamp(todayStr, 9, 0),
        color: 'amber',
        rawDate: todayStr,
      });
    });

    // 2.3 Treatments scheduled for TODAY
    const treatmentsToday = health.filter(
      h => h.checkup_date === todayStr &&
           h.status === 'Under Treatment' &&
           !isIdentifierSoldOrDead(h.goat_id, soldOrDeadKeys)
    );
    treatmentsToday.forEach(h => {
      if (h.goat_id) {
        const treatTag = h.goat_id.replace(/^#/, '');
        alerts.push({
          id: `vet-treatment-${h.id}`,
          category: 'Treatments',
          title: `Treatment follow-up – ${treatTag}`,
          description: 'Review progress following treatment protocol.',
          timestamp: formatAlertTimestamp(todayStr, 10, 15),
          color: 'blue',
          rawDate: todayStr,
        });
      }
    });

    // 2.4 Quarantine assessment for active quarantine animals today
    const activeQuar = activeGoats.filter(g => g.status === 'Quarantine');
    activeQuar.forEach(g => {
      const quarTag = g.tag_number.replace(/^#/, '');
      alerts.push({
        id: `vet-quar-assess-${g.id}`,
        category: 'Quarantine',
        title: `Quarantine assessment – ${quarTag}`,
        description: 'Clinical examination required for quarantine monitoring.',
        timestamp: formatAlertTimestamp(todayStr, 14, 10),
        color: 'amber',
        rawDate: todayStr,
      });
    });
  }

  // =========================================================================
  // 3. STAFF ALERTS (Today only)
  // Categories: All, My Tasks, Herd Care, Feed & Supply, Inventory, Expenses
  // =========================================================================
  else if (role === 'Staff') {
    // 3.1 Tasks due TODAY
    const tasksDueToday = tasks.filter(t => !t.is_completed && t.due_date === todayStr);
    tasksDueToday.forEach((task, idx) => {
      alerts.push({
        id: `staff-task-${task.id}`,
        category: 'My Tasks',
        title: task.title,
        description: task.description || 'Assigned farm duty scheduled for today.',
        timestamp: formatAlertTimestamp(todayStr, 6 + idx * 2, 30),
        color: idx % 2 === 0 ? 'blue' : 'amber',
        rawDate: todayStr,
      });
    });

    // 3.2 Quarantine observations for active quarantine animals today
    const activeQuar = activeGoats.filter(g => g.status === 'Quarantine');
    activeQuar.forEach(g => {
      const quarTag = g.tag_number.replace(/^#/, '');
      alerts.push({
        id: `staff-quar-obs-${g.id}`,
        category: 'Herd Care',
        title: `Quarantine observations – ${quarTag}`,
        description: 'Record appetite, temperature and daily observations.',
        timestamp: formatAlertTimestamp(todayStr, 10, 30),
        color: 'green',
        rawDate: todayStr,
      });
    });

    // 3.3 Feed / Supply stock check from Stock Overview page
    lowStockFeeds.forEach(f => {
      alerts.push({
        id: `staff-feed-check-${f.id}`,
        category: 'Feed & Supply',
        title: `Feed stock check – ${f.name}`,
        description: `Verify remaining quantity (${f.quantity} ${f.unit || 'kg'}) and record stock usage.`,
        timestamp: formatAlertTimestamp(todayStr, 13, 0),
        color: 'amber',
        rawDate: todayStr,
      });
    });

    // 3.4 Expenses recorded TODAY
    const expensesToday = expenses.filter(e => e.date === todayStr);
    expensesToday.forEach(e => {
      alerts.push({
        id: `staff-exp-${e.id}`,
        category: 'Expenses',
        title: `Record expense – ${e.category || 'Farm supplies'}`,
        description: `Purchase cost of ${(e.category || 'supplies').toLowerCase()} recorded today.`,
        timestamp: formatAlertTimestamp(todayStr, 14, 0),
        color: 'blue',
        rawDate: todayStr,
      });
    });
  }

  return alerts;
}

