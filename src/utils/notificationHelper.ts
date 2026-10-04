import { GoatRecord, BreedingRecord, HealthRecord, FeedRecord, MedicationRecord, AppView } from '../types';

export interface FarmNotification {
  id: string;
  type: 'breeding' | 'vaccination' | 'health' | 'feed' | 'medicine' | 'task';
  priority: 'urgent' | 'high' | 'normal';
  title: string;
  message: string;
  date: string;
  isToday: boolean;
  daysDiff: number; // 0 for today, > 0 for upcoming, < 0 for overdue
  goatId?: string;
  goatName?: string;
  details?: string;
  badge: string;
  targetView: AppView;
  targetSubTab?: string;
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
 * Evaluates herd, health, feed, and medication data to return all relevant notifications,
 * with exact page & sub-tab target destinations.
 */
export function getFarmNotifications(
  goats: GoatRecord[] = [],
  breeding: BreedingRecord[] = [],
  health: HealthRecord[] = [],
  feeds: FeedRecord[] = [],
  medications: MedicationRecord[] = [],
  customToday?: string
): {
  all: FarmNotification[];
  todayNotifications: FarmNotification[];
  upcomingNotifications: FarmNotification[];
  todayBreedingCount: number;
  todayVaccineCount: number;
  dueGoatsCount: number;
  alertsByView: Record<string, number>;
  alertsBySubTab: Record<string, number>;
} {
  const todayStr = customToday || getSystemDateStr();
  const goatMap = new Map<string, GoatRecord>();
  goats.forEach(g => {
    goatMap.set(g.tag_number, g);
    goatMap.set(g.tag_number.toUpperCase(), g);
    goatMap.set(g.id, g);
  });

  const notifications: FarmNotification[] = [];

  // Track counts per view and per sub-tab
  const alertsByView: Record<string, number> = {
    breeding_estimator: 0,
    health_vet: 0,
    feed_supply: 0,
    tasks: 0,
  };

  const alertsBySubTab: Record<string, number> = {
    pre_breeding: 0,
    mating_breeding: 0,
    pregnancy_kidding: 0,
    checkups: 0,
    vaccinations: 0,
    treatments: 0,
    mortality: 0,
    feeds: 0,
    meds: 0,
    tasks: 0,
  };

  const addAlert = (notif: FarmNotification) => {
    notifications.push(notif);
    if (alertsByView[notif.targetView] !== undefined) {
      alertsByView[notif.targetView]++;
    }
    if (notif.targetSubTab && alertsBySubTab[notif.targetSubTab] !== undefined) {
      alertsBySubTab[notif.targetSubTab]++;
    }
  };

  // =========================================================================
  // 1. BREEDING NOTIFICATIONS: Kidding Deliveries & Mating
  // =========================================================================
  breeding.forEach(b => {
    if (b.status === 'Delivered' || b.status === 'Failed') return;

    const femaleGoat = goatMap.get(b.female_id) || goatMap.get((b.female_id || '').toUpperCase());
    if (femaleGoat && (femaleGoat.status === 'Sold' || femaleGoat.status === 'Dead')) return;

    const femaleName = femaleGoat?.name ? `${femaleGoat.name} (${b.female_id})` : b.female_id;

    // Check Expected Kidding Date
    if (b.expected_birth) {
      const diff = getDaysDiff(b.expected_birth, todayStr);

      if (diff === 0) {
        // DUE TODAY (0 days remaining)
        addAlert({
          id: `notif-kidding-today-${b.id}`,
          type: 'breeding',
          priority: 'urgent',
          title: `Expected Kidding Due Today: ${femaleName}`,
          message: `Doe ${femaleName} has reached her projected delivery date (${b.expected_birth}). Monitor closely for labor contractions, vulva relaxation, and prepare sterile kidding supplies.`,
          date: b.expected_birth,
          isToday: true,
          daysDiff: 0,
          goatId: b.female_id,
          goatName: femaleGoat?.name,
          details: b.notes || 'Ultrasound/natural gestation tracking',
          badge: '🍼 Due Today (0d)',
          targetView: 'breeding_estimator',
          targetSubTab: 'pregnancy_kidding',
        });
      } else if (diff === 1) {
        // DUE TOMORROW (1 day remaining)
        addAlert({
          id: `notif-kidding-tomorrow-${b.id}`,
          type: 'breeding',
          priority: 'urgent',
          title: `Expected Kidding Due Tomorrow: ${femaleName}`,
          message: `Doe ${femaleName} is due for kidding tomorrow on ${b.expected_birth}. Prepare clean dry straw bedding and separate into maternity stall.`,
          date: b.expected_birth,
          isToday: false,
          daysDiff: 1,
          goatId: b.female_id,
          goatName: femaleGoat?.name,
          details: b.notes,
          badge: '🍼 Due Tomorrow (1d)',
          targetView: 'breeding_estimator',
          targetSubTab: 'pregnancy_kidding',
        });
      } else if (diff > 1 && diff <= 7) {
        // DUE WITHIN 7 DAYS
        addAlert({
          id: `notif-kidding-soon-${b.id}`,
          type: 'breeding',
          priority: 'high',
          title: `Kidding Due in ${diff} Days: ${femaleName}`,
          message: `Doe ${femaleName} is due on ${b.expected_birth} (${diff} days remaining). Check maternity pen readiness.`,
          date: b.expected_birth,
          isToday: false,
          daysDiff: diff,
          goatId: b.female_id,
          goatName: femaleGoat?.name,
          details: b.notes,
          badge: `🍼 Due in ${diff}d`,
          targetView: 'breeding_estimator',
          targetSubTab: 'pregnancy_kidding',
        });
      } else if (diff < 0) {
        // OVERDUE
        addAlert({
          id: `notif-kidding-overdue-${b.id}`,
          type: 'breeding',
          priority: 'urgent',
          title: `Kidding Overdue (${Math.abs(diff)}d past expected): ${femaleName}`,
          message: `Doe ${femaleName} was expected to deliver on ${b.expected_birth}. Verify doe condition or record kidding outcome.`,
          date: b.expected_birth,
          isToday: true,
          daysDiff: diff,
          goatId: b.female_id,
          goatName: femaleGoat?.name,
          details: b.notes,
          badge: `⚠️ Overdue ${Math.abs(diff)}d`,
          targetView: 'breeding_estimator',
          targetSubTab: 'pregnancy_kidding',
        });
      }

      // Pre-Kidding CD/T Booster (30 days before birth)
      const cdtDueDate = addDays(b.expected_birth, -30);
      const cdtDiff = getDaysDiff(cdtDueDate, todayStr);
      if (cdtDiff === 0) {
        addAlert({
          id: `notif-prekidding-cdt-${b.id}`,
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
          badge: '💉 CD/T Vaccine Due Today',
          targetView: 'health_vet',
          targetSubTab: 'vaccinations',
        });
      }
    }

    // Check Scheduled Mating Today
    if (b.mating_date) {
      const matingDiff = getDaysDiff(b.mating_date, todayStr);
      if (matingDiff === 0 && b.status === 'Active') {
        addAlert({
          id: `notif-mating-today-${b.id}`,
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
          targetView: 'breeding_estimator',
          targetSubTab: 'mating_breeding',
        });
      }
    }
  });

  // =========================================================================
  // 2. VACCINATION & HEALTH NOTIFICATIONS
  // =========================================================================
  health.forEach(h => {
    const goat = goatMap.get(h.goat_id) || goatMap.get((h.goat_id || '').toUpperCase());
    if (goat && (goat.status === 'Sold' || goat.status === 'Dead')) return;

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
          addAlert({
            id: `notif-vaccine-today-${h.id}`,
            type: 'vaccination',
            priority: 'urgent',
            title: `Vaccination Due Today: ${goatDisplayName}`,
            message: `Vaccine treatment scheduled for today: "${h.treatment}". Administer according to protocol and record batch info.`,
            date: h.checkup_date,
            isToday: true,
            daysDiff: 0,
            goatId: h.goat_id,
            goatName: goat?.name,
            details: `Veterinarian / Administrator: ${h.vet_name || 'Farm Staff'}`,
            badge: '💉 Vaccine Due Today',
            targetView: 'health_vet',
            targetSubTab: 'vaccinations',
          });
        } else if (h.status === 'Under Treatment' || h.checkup_type === 'Illness') {
          addAlert({
            id: `notif-treatment-today-${h.id}`,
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
            targetView: 'health_vet',
            targetSubTab: 'checkups',
          });
        }
      } else if (diff > 0 && diff <= 3 && isVaccine) {
        addAlert({
          id: `notif-vaccine-upcoming-${h.id}`,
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
          targetView: 'health_vet',
          targetSubTab: 'vaccinations',
        });
      }
    }

    // Active Illness requiring isolation or observation
    const isIllness =
      h.status === 'Critical' ||
      (h.status === 'Under Treatment' && h.checkup_type !== 'Vaccination') ||
      h.condition.toLowerCase().includes('fever') ||
      h.condition.toLowerCase().includes('mastitis') ||
      h.condition.toLowerCase().includes('pneumonia');

    if (isIllness && !notifications.some(n => n.id === `notif-illness-active-${h.id}`)) {
      addAlert({
        id: `notif-illness-active-${h.id}`,
        type: 'health',
        priority: 'urgent',
        title: `Clinical Health Alert: ${goatDisplayName} (${h.condition})`,
        message: `Goat ${goatDisplayName} is recorded with active illness "${h.condition}". Treatment: ${h.treatment}. Ensure quarantine and daily vitals monitoring.`,
        date: h.checkup_date || todayStr,
        isToday: true,
        daysDiff: 0,
        goatId: h.goat_id,
        goatName: goat?.name,
        details: `Status: ${h.status}`,
        badge: '🚨 Active Illness',
        targetView: 'health_vet',
        targetSubTab: 'checkups',
      });
    }
  });

  // =========================================================================
  // 3. FEED STOCKPILE NOTIFICATIONS (LOW STOCK)
  // =========================================================================
  feeds.forEach(f => {
    if (f.quantity <= f.min_threshold) {
      addAlert({
        id: `notif-feed-low-${f.id}`,
        type: 'feed',
        priority: 'high',
        title: `Low Feed Stockpile: ${f.name}`,
        message: `${f.name} inventory is at ${f.quantity} ${f.unit} (minimum threshold: ${f.min_threshold} ${f.unit}). Place order with supplier to avoid ration shortage.`,
        date: todayStr,
        isToday: true,
        daysDiff: 0,
        details: `Category: ${f.category} | Storage: ${f.storage_location || 'Main Barn'}`,
        badge: `⚠️ Low Feed (${f.quantity} ${f.unit})`,
        targetView: 'feed_supply',
        targetSubTab: 'feeds',
      });
    }
  });

  // =========================================================================
  // 4. VETERINARY MEDICATION NOTIFICATIONS (EXPIRED & EXPIRING SOON)
  // =========================================================================
  medications.forEach(m => {
    if (m.expiry_date) {
      const diff = getDaysDiff(m.expiry_date, todayStr);
      if (diff <= 0) {
        // EXPIRED
        addAlert({
          id: `notif-med-expired-${m.id}`,
          type: 'medicine',
          priority: 'urgent',
          title: `Expired Medication Alert: ${m.name}`,
          message: `${m.name} (Batch: ${m.batch_number || 'N/A'}) expired on ${m.expiry_date} (${Math.abs(diff)} days ago). Safely dispose and restock.`,
          date: m.expiry_date,
          isToday: true,
          daysDiff: diff,
          details: `Type: ${m.category} | Location: ${m.storage_location || 'Med Cabinet'}`,
          badge: '❌ Expired Med',
          targetView: 'feed_supply',
          targetSubTab: 'meds',
        });
      } else if (diff <= 60) {
        // EXPIRING WITHIN 60 DAYS
        addAlert({
          id: `notif-med-expiring-${m.id}`,
          type: 'medicine',
          priority: 'high',
          title: `Medication Expiring in ${diff} Days: ${m.name}`,
          message: `${m.name} expires on ${m.expiry_date}. Verify remaining dosage vials and schedule administration or restock.`,
          date: m.expiry_date,
          isToday: diff <= 7,
          daysDiff: diff,
          details: `Batch: ${m.batch_number || 'N/A'}`,
          badge: `⚠️ Expires in ${diff}d`,
          targetView: 'feed_supply',
          targetSubTab: 'meds',
        });
      }
    }

    if (m.quantity <= m.min_threshold) {
      addAlert({
        id: `notif-med-low-${m.id}`,
        type: 'medicine',
        priority: 'high',
        title: `Low Medicine Stock: ${m.name}`,
        message: `${m.name} stock level is ${m.quantity} ${m.unit} (minimum threshold: ${m.min_threshold} ${m.unit}). Order replenishment.`,
        date: todayStr,
        isToday: true,
        daysDiff: 0,
        details: `Category: ${m.category}`,
        badge: `⚠️ Low Stock (${m.quantity} ${m.unit})`,
        targetView: 'feed_supply',
        targetSubTab: 'meds',
      });
    }
  });

  // Sort: Urgent items first, then today items, then by daysDiff
  notifications.sort((a, b) => {
    const prioOrder = { urgent: 0, high: 1, normal: 2 };
    if (prioOrder[a.priority] !== prioOrder[b.priority]) {
      return prioOrder[a.priority] - prioOrder[b.priority];
    }
    if (a.isToday && !b.isToday) return -1;
    if (!a.isToday && b.isToday) return 1;
    return a.daysDiff - b.daysDiff;
  });

  const todayNotifications = notifications.filter(n => n.isToday);
  const upcomingNotifications = notifications
    .filter(n => !n.isToday)
    .sort((a, b) => a.daysDiff - b.daysDiff);

  const todayBreedingCount = todayNotifications.filter(n => n.type === 'breeding').length;
  const todayVaccineCount = todayNotifications.filter(n => n.type === 'vaccination').length;

  // Distinct count of pregnant does due today or within 7 days
  const dueDoeTags = new Set<string>();
  breeding.forEach(b => {
    if (b.status === 'Delivered' || b.status === 'Failed' || !b.expected_birth) return;
    const femaleGoat = goatMap.get(b.female_id) || goatMap.get((b.female_id || '').toUpperCase());
    if (femaleGoat && (femaleGoat.status === 'Sold' || femaleGoat.status === 'Dead')) return;
    const diff = getDaysDiff(b.expected_birth, todayStr);
    if (diff <= 7) {
      dueDoeTags.add(b.female_id);
    }
  });
  const dueGoatsCount = dueDoeTags.size;

  return {
    all: notifications,
    todayNotifications,
    upcomingNotifications,
    todayBreedingCount,
    todayVaccineCount,
    dueGoatsCount,
    alertsByView,
    alertsBySubTab,
  };
}
