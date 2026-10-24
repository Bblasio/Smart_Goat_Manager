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
  QuarantineRecord,
} from '../types';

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
        badge: isOut ? '🚨 Out of Stock' : '🌾 Low Feed Stock',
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
        badge: isOut ? '🚨 Fodder Depleted' : '🌿 Low Fodder Stock',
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
        badge: isOut ? '🚨 Med Depleted' : '💊 Low Meds Stock',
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
        badge: diff < 0 ? '⚠️ Overdue Task' : '📋 Task Due Today',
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
        badge: '🛡️ Quarantine SOP',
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
          badge: '🍼 Kidding Due Today',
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
          badge: '🍼 Due Tomorrow (1d)',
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
          badge: '💉 CD/T Booster Due',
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
            badge: '💉 Vaccination Due Today',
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
            badge: '🩺 Checkup Due Today',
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
          badge: `💉 Vaccine in ${diff}d`,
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
  vaccinationEvents.forEach(evt => {
    // Only notify for scheduled or overdue events that are not completed
    if (evt.status === 'Completed') return;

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
          ? `${evt.vaccine_name} is scheduled for today for ${evt.target_label} (${evt.animal_count} animal${evt.animal_count === 1 ? '' : 's'}). Dose: ${evt.dose || '2 ml SQ'}.`
          : `${evt.vaccine_name} scheduled for ${evt.date} was not administered yet. Please review and administer to ${evt.target_label}.`,
        date: evt.date,
        isToday: isDueToday,
        daysDiff: diff,
        details: `Target: ${evt.target_label} • ${evt.animal_count} animal(s) • Admin: ${evt.administrator || 'Farm Vet'}`,
        badge: isDueToday ? '💉 Vaccination Due Today' : `⚠️ Overdue ${Math.abs(diff)}d`,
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
        message: `${evt.vaccine_name} for ${evt.target_label} (${evt.animal_count} animal${evt.animal_count === 1 ? '' : 's'}) is scheduled for ${evt.date}. Verify vaccine supplies and cold-chain storage.`,
        date: evt.date,
        isToday: false,
        daysDiff: diff,
        details: `Target: ${evt.target_label} • Dose: ${evt.dose || '2 ml SQ'} • Admin: ${evt.administrator || 'Farm Vet'}`,
        badge: `💉 Vaccine in ${diff}d`,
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
