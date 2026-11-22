import {
  AppView,
  BreedingRecord,
  DailyReportRecord,
  ExpenseRecord,
  FarmActivity,
  FarmInputRecord,
  FarmTaskItem,
  FeedRecord,
  FodderRecord,
  GoatRecord,
  HealthRecord,
  KidGrowthRecord,
  MachineryRecord,
  MedicationRecord,
  MilkRecord,
  MortalityRecord,
  QuarantineRecord,
  SaleRecord,
  StockMovementRecord,
  SupplierRecord,
  SupplyTransactionRecord,
  VaccinationEvent,
  WorkerRecord,
} from '../types';
import { getSoldOrDeadIdentifiers, isGoatStatusExited, isIdentifierSoldOrDead } from './healthMetricsHelper';

export type AdvisorPeriodDays = 7 | 14 | 30 | 90;

export interface FarmAdvisorDataset {
  goats: GoatRecord[];
  breeding: BreedingRecord[];
  health: HealthRecord[];
  sales: SaleRecord[];
  expenses: ExpenseRecord[];
  workers: WorkerRecord[];
  milk: MilkRecord[];
  feeds: FeedRecord[];
  fodder: FodderRecord[];
  medications: MedicationRecord[];
  machinery: MachineryRecord[];
  farmInputs: FarmInputRecord[];
  stockMovements: StockMovementRecord[];
  kidGrowthRecords: KidGrowthRecord[];
  mortalities: MortalityRecord[];
  activities: FarmActivity[];
  quarantineRecords: QuarantineRecord[];
  farmTasks: FarmTaskItem[];
  vaccinationEvents: VaccinationEvent[];
  suppliers: SupplierRecord[];
  supplyTransactions: SupplyTransactionRecord[];
  dailyReports: DailyReportRecord[];
}

export interface AdvisorRecordRef {
  id: string;
  label: string;
  sublabel?: string;
  date?: string;
  status?: string;
  goatTag?: string;
  reportId?: string;
  route?: { tab: AppView; subTab?: string };
}

export interface AdvisorTaskDraft {
  findingKey: string;
  title: string;
  description: string;
  category: FarmTaskItem['category'];
  due_date: string;
  assigned_to_role: 'Staff' | 'Vet' | 'All';
  goat_id?: string;
  tag?: string;
  urgency?: FarmTaskItem['urgency'];
}

export interface AdvisorLinkedFollowUp {
  taskId: string;
  title: string;
  ownerLabel: string;
  dueDate: string;
  status: 'Done' | 'Overdue' | 'Pending';
  completedAt?: string;
  completedBy?: string;
  outcomeText?: string;
}

export interface AdvisorFinding {
  id: string;
  findingKey: string;
  severity: 'critical' | 'warning' | 'info';
  category:
    | 'Health'
    | 'Tasks'
    | 'Stock'
    | 'Kidding'
    | 'Reports'
    | 'Growth'
    | 'Equipment'
    | 'Milk'
    | 'Record Gaps';
  title: string;
  summary: string;
  date?: string;
  goatTag?: string;
  reportId?: string;
  canAcknowledgeReport?: boolean;
  route?: { tab: AppView; subTab?: string };
  records: AdvisorRecordRef[];
  draftTask?: AdvisorTaskDraft;
  followUp?: AdvisorLinkedFollowUp;
}

export interface RecurringIllnessItem {
  goatTag: string;
  goatName?: string;
  breed?: string;
  currentStatus: string;
  episodeCount: number;
  entryCount: number;
  conditions: string[];
  firstDate: string;
  latestDate: string;
  history: HealthRecord[];
  draftTask: AdvisorTaskDraft;
  followUp?: AdvisorLinkedFollowUp;
}

export interface InputUsageItem {
  key: string;
  itemName: string;
  category: 'Feed' | 'Fodder' | 'Medication' | 'Farm Input';
  usageCount: number;
  totalUsed: number;
  unit: string;
  unitCost?: number;
  estimatedCost?: number;
  lastUsedDate?: string;
}

export interface StockLevelItem {
  id: string;
  itemName: string;
  category: 'Feed' | 'Fodder' | 'Medication' | 'Farm Input';
  onHand: number;
  unit: string;
  minThreshold: number;
  status: 'Empty' | 'Low' | 'Healthy';
  usedLast14Days: number;
  dailyUsageRate: number | null;
  daysRemaining: number | null;
  onOrderQty: number;
  supplierName?: string;
  supplierPhone?: string;
  leadTimeDays: number;
  unitCost?: number;
  recommendedReorderQty: number;
  orderByDate: string | null;
  estimatedReorderCost?: number;
  needsReorder: boolean;
  expiryDate?: string;
  findingKey: string;
  draftTask: AdvisorTaskDraft;
  followUp?: AdvisorLinkedFollowUp;
}

export interface UpcomingKiddingItem {
  breedingId: string;
  doeTag: string;
  sireTag: string;
  breed?: string;
  expectedBirth: string;
  daysUntilDue: number;
  isOverdue: boolean;
  penPrepStatus: 'Complete' | 'Pending' | 'Missing';
  penPrepDetail: string;
  findingKey: string;
  draftTask: AdvisorTaskDraft;
  followUp?: AdvisorLinkedFollowUp;
}

export interface KidGrowthFinding {
  kidId: string;
  kidTag: string;
  breed: string;
  dob: string;
  ageDays: number;
  status: string;
  birthWeight?: number;
  latestWeight?: number;
  adgGrams: number | null;
  peerAvgAdgGrams: number | null;
  flags: ('Weight Loss' | 'Slow Growth' | 'Overdue Weigh-In' | 'Missing Birth Weight')[];
  summary: string;
  findingKey: string;
  draftTask: AdvisorTaskDraft;
  followUp?: AdvisorLinkedFollowUp;
}

export interface ExpenseCategoryTrend {
  category: string;
  currentAmount: number;
  previousAmount: number;
  deltaAmount: number;
  deltaPercent: number | null;
  currentCount: number;
}

export interface FinancialDriverItem {
  label: string;
  type: 'revenue' | 'cost';
  currentAmount: number;
  previousAmount: number;
  deltaAmount: number;
  impactOnNet: number;
  detail: string;
}

export interface MilkDropItem {
  goatTag: string;
  goatName?: string;
  recentAvgLiters: number;
  baselineAvgLiters: number;
  dropPercent: number;
  recentDaysCount: number;
  baselineDaysCount: number;
  latestDate: string;
  recentEntries: MilkRecord[];
  findingKey: string;
  draftTask: AdvisorTaskDraft;
  followUp?: AdvisorLinkedFollowUp;
}

export interface TeamReportSummary {
  awaitingReports: DailyReportRecord[];
  recentSubmittedReports: DailyReportRecord[];
  teamIssues: { date: string; role: string; reporter: string; issue: string; reportId: string }[];
  recentActivities: FarmActivity[];
  checklistStats: {
    role: 'Staff' | 'Vet' | 'All';
    total: number;
    completed: number;
    overdue: number;
    completionRate: number;
  }[];
  equipmentNeedingAttention: MachineryRecord[];
}

export interface RecordGapItem {
  id: string;
  gapType: 'Duplicate Tag' | 'Negative Stock' | 'Missing Health Outcome' | 'Missed Weigh-In' | 'Overdue Kidding Outcome';
  severity: 'critical' | 'warning';
  title: string;
  detail: string;
  goatTag?: string;
  route: { tab: AppView; subTab?: string };
  records: AdvisorRecordRef[];
  findingKey: string;
  draftTask: AdvisorTaskDraft;
  followUp?: AdvisorLinkedFollowUp;
}

export interface SevenDayPlanItem {
  id: string;
  date: string;
  dayOffset: number; // <0 overdue, 0 today, 1..7 upcoming
  priority: 'critical' | 'warning' | 'normal';
  type: 'Kidding Prep' | 'Vaccination' | 'Quarantine Review' | 'Weigh-In' | 'Likely Stockout' | 'Daily Task';
  title: string;
  detail: string;
  goatTag?: string;
  route: { tab: AppView; subTab?: string };
  findingKey: string;
  draftTask?: AdvisorTaskDraft;
  followUp?: AdvisorLinkedFollowUp;
}

export interface FarmAdvisorReport {
  generatedAt: string;
  todayStr: string;
  periodDays: AdvisorPeriodDays;
  periodStart: string;
  periodEnd: string;
  previousPeriodStart: string;
  previousPeriodEnd: string;
  needsAttention: AdvisorFinding[];
  sevenDayPlan: SevenDayPlanItem[];
  recurringIllness: RecurringIllnessItem[];
  inputUsage: InputUsageItem[];
  stockLevels: StockLevelItem[];
  reorderDraft: StockLevelItem[];
  upcomingKidding: UpcomingKiddingItem[];
  kidGrowth: KidGrowthFinding[];
  expenseTrends: {
    currentTotal: number;
    previousTotal: number;
    deltaAmount: number;
    deltaPercent: number | null;
    categories: ExpenseCategoryTrend[];
    topDriver: ExpenseCategoryTrend | null;
  };
  financialDrivers: {
    currentSales: number;
    previousSales: number;
    currentOperatingExpenses: number;
    previousOperatingExpenses: number;
    currentMortalityLoss: number;
    previousMortalityLoss: number;
    currentNet: number;
    previousNet: number;
    netDelta: number;
    drivers: FinancialDriverItem[];
  };
  milkDrops: MilkDropItem[];
  teamReports: TeamReportSummary;
  recordGaps: RecordGapItem[];
}

export function normalizeTag(tag?: string | null): string {
  return (tag || '').replace(/^#+/, '').trim().toUpperCase();
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDateOnly(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const clean = String(dateStr).trim().slice(0, 10);
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDaysIso(baseDateStr: string, days: number): string {
  const d = parseDateOnly(baseDateStr) || new Date();
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

export function diffDays(dateA: string, dateB: string): number {
  const a = parseDateOnly(dateA);
  const b = parseDateOnly(dateB);
  if (!a || !b) return 0;
  return Math.round((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

function getHealthDate(h: HealthRecord): string {
  return (h.checkup_date || h.date || '').slice(0, 10);
}

function findLinkedFollowUp(
  findingKey: string,
  farmTasks: FarmTaskItem[],
  dailyReports: DailyReportRecord[],
  todayStr: string,
  fallbackMatch?: { goatTag?: string; keywords?: string[] }
): AdvisorLinkedFollowUp | undefined {
  let matched = farmTasks.find(t => t.advisor_finding_key === findingKey);
  if (!matched && fallbackMatch) {
    const cleanTag = normalizeTag(fallbackMatch.goatTag);
    matched = farmTasks.find(t => {
      const text = `${t.title || ''} ${t.description || ''} ${t.subtitle || ''}`.toLowerCase();
      const tagHit = !cleanTag || normalizeTag(t.goat_id || t.tag) === cleanTag || text.includes(cleanTag.toLowerCase());
      const kwHit =
        !fallbackMatch.keywords ||
        fallbackMatch.keywords.length === 0 ||
        fallbackMatch.keywords.some(kw => text.includes(kw.toLowerCase()));
      return tagHit && kwHit;
    });
  }
  if (!matched) return undefined;

  const ownerLabel = matched.assigned_to_name
    ? `${matched.assigned_to_name} (${matched.assigned_to_role || 'Staff'})`
    : matched.assigned_to_role === 'All'
    ? 'Staff & Vet'
    : matched.assigned_to_role || 'Staff';

  const status: AdvisorLinkedFollowUp['status'] = matched.is_completed
    ? 'Done'
    : matched.due_date < todayStr
    ? 'Overdue'
    : 'Pending';

  // Check if any daily report logged an incomplete reason or note for this task
  let outcomeText = matched.outcome_notes;
  if (!outcomeText && matched.is_completed) {
    const byStr = matched.completed_by ? `by ${matched.completed_by}` : '';
    const atStr = matched.completed_at ? `on ${matched.completed_at.slice(0, 10)}` : '';
    outcomeText = `Completed ${[byStr, atStr].filter(Boolean).join(' ')}`.trim();
  }
  if (!outcomeText) {
    for (const rep of dailyReports) {
      if (rep.incomplete_reasons && rep.incomplete_reasons[matched.id]) {
        outcomeText = `Not done (${rep.date}): ${rep.incomplete_reasons[matched.id]}`;
        break;
      }
    }
  }

  return {
    taskId: matched.id,
    title: matched.title,
    ownerLabel,
    dueDate: matched.due_date,
    status,
    completedAt: matched.completed_at,
    completedBy: matched.completed_by,
    outcomeText,
  };
}

export function getActiveUpcomingAndOverdueKiddings(
  breeding: BreedingRecord[],
  goats: GoatRecord[],
  farmTasks: FarmTaskItem[],
  activities: FarmActivity[],
  dailyReports: DailyReportRecord[],
  todayStr: string,
  horizonDays: number = 14
): UpcomingKiddingItem[] {
  const soldOrDead = getSoldOrDeadIdentifiers(goats, [], []);
  const goatByTag = new Map<string, GoatRecord>();
  goats.forEach(g => {
    const t = normalizeTag(g.tag_number);
    if (t) goatByTag.set(t, g);
  });

  const activePregnancies: {
    id: string;
    doeTag: string;
    sireTag: string;
    breed?: string;
    expectedBirth: string;
  }[] = [];
  const seenDoes = new Set<string>();

  breeding.forEach(b => {
    if (b.status === 'Delivered' || b.status === 'Failed' || b.conception_status === 'Failed') return;
    if (!b.expected_birth) return;
    const doeTag = normalizeTag(b.female_id);
    if (!doeTag || seenDoes.has(doeTag)) return;
    const matchedGoat = goatByTag.get(doeTag);
    if (matchedGoat && isGoatStatusExited(matchedGoat.status, matchedGoat.death_date)) return;
    if (isIdentifierSoldOrDead(doeTag, soldOrDead)) return;

    // Include Confirmed pregnancies and Active matings with an expected birth within window (or overdue)
    const isConfirmed = b.conception_status === 'Confirmed' || matchedGoat?.status === 'Pregnant';
    const dUntil = diffDays(b.expected_birth, todayStr);
    if (!isConfirmed && dUntil > horizonDays) return;

    seenDoes.add(doeTag);
    activePregnancies.push({
      id: b.id,
      doeTag,
      sireTag: normalizeTag(b.male_id) || 'Unknown',
      breed: matchedGoat?.breed || b.breed,
      expectedBirth: b.expected_birth.slice(0, 10),
    });
  });

  const items: UpcomingKiddingItem[] = [];
  for (const p of activePregnancies) {
    const daysUntilDue = diffDays(p.expectedBirth, todayStr);
    if (daysUntilDue > horizonDays) continue;

    const tagLower = p.doeTag.toLowerCase();
    const prepKeywords = ['maternity', 'kidding pen', 'pen prep', 'bedding', 'delivery pen', 'birth pen'];

    const matchingPrepTasks = farmTasks.filter(t => {
      const text = `${t.title || ''} ${t.description || ''} ${t.subtitle || ''}`.toLowerCase();
      const hasPrepKw = prepKeywords.some(k => text.includes(k)) || (text.includes('pen') && text.includes('kid'));
      if (!hasPrepKw) return false;
      const tTag = normalizeTag(t.goat_id || t.tag).toLowerCase();
      return tTag === tagLower || text.includes(tagLower);
    });

    const matchingPrepActivity = activities.find(a => {
      const text = `${a.action || ''} ${a.details || ''}`.toLowerCase();
      const hasPrepKw = prepKeywords.some(k => text.includes(k)) || (text.includes('pen') && text.includes('kid'));
      if (!hasPrepKw) return false;
      const actDate = (a.timestamp || '').slice(0, 10);
      const isRecent = !actDate || Math.abs(diffDays(todayStr, actDate)) <= 30;
      return isRecent && text.includes(tagLower);
    });

    let penPrepStatus: UpcomingKiddingItem['penPrepStatus'] = 'Missing';
    let penPrepDetail = 'No maternity pen prep task or completion logged.';

    const completedPrepTask = matchingPrepTasks.find(t => t.is_completed);
    const pendingPrepTask = matchingPrepTasks.find(t => !t.is_completed);

    if (completedPrepTask || matchingPrepActivity) {
      penPrepStatus = 'Complete';
      penPrepDetail = completedPrepTask
        ? `Completed ${completedPrepTask.completed_at ? completedPrepTask.completed_at.slice(0, 10) : ''} ${completedPrepTask.completed_by ? `by ${completedPrepTask.completed_by}` : ''}`.trim()
        : `Logged in activity (${(matchingPrepActivity?.timestamp || '').slice(0, 10)})`;
    } else if (pendingPrepTask) {
      penPrepStatus = 'Pending';
      penPrepDetail = `Task "${pendingPrepTask.title}" due ${pendingPrepTask.due_date} (${pendingPrepTask.assigned_to_role || 'Staff'})`;
    }

    const findingKey = `kidding-prep-${p.doeTag}-${p.expectedBirth}`;
    const duePrepDate = daysUntilDue <= 2 ? todayStr : addDaysIso(p.expectedBirth, -2);
    const draftTask: AdvisorTaskDraft =
      daysUntilDue < 0
        ? {
            findingKey: `kidding-overdue-${p.doeTag}-${p.expectedBirth}`,
            title: `Check overdue kidding outcome for Doe ${p.doeTag}`,
            description: `Doe ${p.doeTag} was expected to kid on ${p.expectedBirth} (${Math.abs(daysUntilDue)} days ago). Examine doe and record delivery or update breeding status.`,
            category: 'breeding',
            due_date: todayStr,
            assigned_to_role: 'Vet',
            goat_id: p.doeTag,
            tag: p.doeTag,
            urgency: 'urgent',
          }
        : {
            findingKey,
            title: `Prepare maternity pen for Doe ${p.doeTag}`,
            description: `Clean and bed maternity pen for Doe ${p.doeTag} (expected kidding ${p.expectedBirth}, in ${daysUntilDue} day(s)). Stock iodine, clean towels, and warm water.`,
            category: 'breeding',
            due_date: duePrepDate < todayStr ? todayStr : duePrepDate,
            assigned_to_role: 'Staff',
            goat_id: p.doeTag,
            tag: p.doeTag,
            urgency: daysUntilDue <= 3 ? 'urgent' : 'high',
          };

    items.push({
      breedingId: p.id,
      doeTag: p.doeTag,
      sireTag: p.sireTag,
      breed: p.breed,
      expectedBirth: p.expectedBirth,
      daysUntilDue,
      isOverdue: daysUntilDue < 0,
      penPrepStatus,
      penPrepDetail,
      findingKey: draftTask.findingKey,
      draftTask,
      followUp: findLinkedFollowUp(draftTask.findingKey, farmTasks, dailyReports, todayStr, {
        goatTag: p.doeTag,
        keywords: daysUntilDue < 0 ? ['overdue', 'kidding', 'birth'] : ['maternity', 'pen'],
      }),
    });
  }

  return items.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
}

export function buildFarmAdvisorReport(
  data: FarmAdvisorDataset,
  periodDays: AdvisorPeriodDays = 30,
  defaultLeadTimeDays: number = 5
): FarmAdvisorReport {
  const now = new Date();
  const todayStr = toIsoDate(now);
  const periodEnd = todayStr;
  const periodStart = addDaysIso(todayStr, -(periodDays - 1));
  const previousPeriodEnd = addDaysIso(periodStart, -1);
  const previousPeriodStart = addDaysIso(previousPeriodEnd, -(periodDays - 1));
  const last14Start = addDaysIso(todayStr, -13);

  const soldOrDead = getSoldOrDeadIdentifiers(data.goats, data.sales, data.mortalities);
  const goatByTag = new Map<string, GoatRecord>();
  data.goats.forEach(g => {
    const t = normalizeTag(g.tag_number);
    if (t) goatByTag.set(t, g);
  });

  const isLivingGoat = (g: GoatRecord) =>
    !isGoatStatusExited(g.status, g.death_date) &&
    !isIdentifierSoldOrDead(g.tag_number, soldOrDead) &&
    !isIdentifierSoldOrDead(g.id, soldOrDead);

  const livingGoats = data.goats.filter(isLivingGoat);

  // =========================================================================
  // 1. UPCOMING KIDDING (Next 14 days + Overdue)
  // =========================================================================
  const upcomingKidding = getActiveUpcomingAndOverdueKiddings(
    data.breeding,
    data.goats,
    data.farmTasks,
    data.activities,
    data.dailyReports,
    todayStr,
    14
  );

  // =========================================================================
  // 2. RECURRING ILLNESS (Episode clustering per goat)
  // =========================================================================
  const nonRoutineHealthByGoat = new Map<string, HealthRecord[]>();
  const routineCheckupTypes = new Set(['routine', 'vaccination', 'deworming', 'pregnancy check']);

  data.health.forEach(h => {
    const tag = normalizeTag(h.goat_id);
    if (!tag) return;
    const typeLower = (h.checkup_type || h.type || '').toLowerCase();
    const condLower = (h.condition || h.diagnosis || '').toLowerCase();
    const statusLower = (h.status || '').toLowerCase();
    const isRoutineHealthy =
      routineCheckupTypes.has(typeLower) &&
      (statusLower === 'healthy' || !statusLower) &&
      !condLower.includes('sick') &&
      !condLower.includes('fever') &&
      !condLower.includes('diarr') &&
      !condLower.includes('mastitis') &&
      !condLower.includes('infection') &&
      !condLower.includes('pneumonia') &&
      !condLower.includes('bloat') &&
      !condLower.includes('foot rot') &&
      !condLower.includes('pink eye') &&
      !condLower.includes('respiratory');
    if (isRoutineHealthy) return;
    if (condLower.includes('successful kidding')) return;

    const list = nonRoutineHealthByGoat.get(tag) || [];
    list.push(h);
    nonRoutineHealthByGoat.set(tag, list);
  });

  const recurringIllness: RecurringIllnessItem[] = [];
  nonRoutineHealthByGoat.forEach((entries, goatTag) => {
    const sorted = [...entries].sort((a, b) => getHealthDate(a).localeCompare(getHealthDate(b)));
    // Cluster into illness episodes: consecutive entries > 14 days apart or clearly different condition start a new episode
    const episodes: HealthRecord[][] = [];
    for (const entry of sorted) {
      const eDate = getHealthDate(entry);
      const eCond = (entry.condition || entry.diagnosis || '').trim().toLowerCase();
      const lastEp = episodes[episodes.length - 1];
      if (!lastEp) {
        episodes.push([entry]);
      } else {
        const prev = lastEp[lastEp.length - 1];
        const prevDate = getHealthDate(prev);
        const prevCond = (prev.condition || prev.diagnosis || '').trim().toLowerCase();
        const gap = Math.abs(diffDays(eDate, prevDate));
        const sameCond =
          eCond &&
          prevCond &&
          (eCond === prevCond || eCond.includes(prevCond) || prevCond.includes(eCond));
        if (gap <= 14 && (sameCond || !eCond || !prevCond)) {
          lastEp.push(entry);
        } else {
          episodes.push([entry]);
        }
      }
    }

    if (episodes.length >= 2) {
      const matchedGoat = goatByTag.get(goatTag);
      if (matchedGoat && !isLivingGoat(matchedGoat)) return;
      const conds = Array.from(
        new Set(sorted.map(e => (e.condition || e.diagnosis || 'Illness').trim()).filter(Boolean))
      );
      const findingKey = `recurring-illness-${goatTag}`;
      const draftTask: AdvisorTaskDraft = {
        findingKey,
        title: `Veterinary review for recurring illness on Goat ${goatTag}`,
        description: `Goat ${goatTag} has ${episodes.length} illness episodes (${conds.slice(0, 3).join(', ')}). Perform full clinical review, parasite/nutrition check, and update treatment plan.`,
        category: 'medical',
        due_date: todayStr,
        assigned_to_role: 'Vet',
        goat_id: goatTag,
        tag: goatTag,
        urgency: 'high',
      };

      recurringIllness.push({
        goatTag,
        goatName: matchedGoat?.name,
        breed: matchedGoat?.breed,
        currentStatus: matchedGoat?.status || sorted[sorted.length - 1]?.status || 'Active',
        episodeCount: episodes.length,
        entryCount: sorted.length,
        conditions: conds,
        firstDate: getHealthDate(sorted[0]),
        latestDate: getHealthDate(sorted[sorted.length - 1]),
        history: [...sorted].reverse(),
        draftTask,
        followUp: findLinkedFollowUp(findingKey, data.farmTasks, data.dailyReports, todayStr, {
          goatTag,
          keywords: ['recurring', 'clinical', 'review', 'illness'],
        }),
      });
    }
  });
  recurringIllness.sort((a, b) => b.episodeCount - a.episodeCount || b.latestDate.localeCompare(a.latestDate));

  // =========================================================================
  // 3. INPUT USAGE (within selected period)
  // =========================================================================
  const inventoryMetaByKey = new Map<
    string,
    { unitCost?: number; unit: string; category: InputUsageItem['category']; name: string }
  >();
  data.feeds.forEach(f =>
    inventoryMetaByKey.set(`feed:${f.name.trim().toLowerCase()}`, {
      unitCost: f.cost_per_unit,
      unit: f.unit,
      category: 'Feed',
      name: f.name,
    })
  );
  data.fodder.forEach(f =>
    inventoryMetaByKey.set(`fodder:${f.name.trim().toLowerCase()}`, {
      unitCost: f.cost_per_unit,
      unit: f.unit,
      category: 'Fodder',
      name: f.name,
    })
  );
  data.medications.forEach(m =>
    inventoryMetaByKey.set(`med:${m.name.trim().toLowerCase()}`, {
      unitCost: m.cost_per_unit,
      unit: m.unit,
      category: 'Medication',
      name: m.name,
    })
  );
  data.farmInputs.forEach(fi =>
    inventoryMetaByKey.set(`input:${fi.name.trim().toLowerCase()}`, {
      unitCost: fi.cost_per_unit,
      unit: fi.unit,
      category: 'Farm Input',
      name: fi.name,
    })
  );

  const mapMovementCategory = (cat: StockMovementRecord['inventory_category']): InputUsageItem['category'] | null => {
    if (cat === 'Feeds & Supplements') return 'Feed';
    if (cat === 'Fodder') return 'Fodder';
    if (cat === 'Medications') return 'Medication';
    if (cat === 'Farm Inputs') return 'Farm Input';
    return null;
  };

  const usageMap = new Map<string, InputUsageItem>();
  const last14UsageByName = new Map<string, number>();

  data.stockMovements.forEach(sm => {
    if (sm.movement_type !== 'Issue' && sm.movement_type !== 'Consumption') return;
    const cat = mapMovementCategory(sm.inventory_category);
    if (!cat) return;
    const qty = Math.abs(Number(sm.quantity) || 0);
    if (qty <= 0) return;
    const dStr = (sm.date || sm.created_at || '').slice(0, 10);
    const nameKey = sm.item_name.trim().toLowerCase();

    if (dStr >= last14Start && dStr <= todayStr) {
      last14UsageByName.set(`${cat}:${nameKey}`, (last14UsageByName.get(`${cat}:${nameKey}`) || 0) + qty);
      last14UsageByName.set(`id:${sm.item_id}`, (last14UsageByName.get(`id:${sm.item_id}`) || 0) + qty);
    }

    if (dStr < periodStart || dStr > periodEnd) return;
    const key = `${cat}:${nameKey}`;
    const metaPrefix = cat === 'Feed' ? 'feed' : cat === 'Fodder' ? 'fodder' : cat === 'Medication' ? 'med' : 'input';
    const meta = inventoryMetaByKey.get(`${metaPrefix}:${nameKey}`);
    const existing = usageMap.get(key);
    if (existing) {
      existing.usageCount += 1;
      existing.totalUsed = Number((existing.totalUsed + qty).toFixed(2));
      if (existing.unitCost != null) {
        existing.estimatedCost = Number((existing.totalUsed * existing.unitCost).toFixed(2));
      }
      if (!existing.lastUsedDate || dStr > existing.lastUsedDate) {
        existing.lastUsedDate = dStr;
      }
    } else {
      const unitCost = meta?.unitCost && meta.unitCost > 0 ? meta.unitCost : undefined;
      usageMap.set(key, {
        key,
        itemName: sm.item_name,
        category: cat,
        usageCount: 1,
        totalUsed: Number(qty.toFixed(2)),
        unit: sm.unit || meta?.unit || 'units',
        unitCost,
        estimatedCost: unitCost != null ? Number((qty * unitCost).toFixed(2)) : undefined,
        lastUsedDate: dStr,
      });
    }
  });

  const inputUsage = Array.from(usageMap.values()).sort(
    (a, b) => (b.estimatedCost || 0) - (a.estimatedCost || 0) || b.usageCount - a.usageCount
  );

  // =========================================================================
  // 4. STOCK LEVELS & ACTIONABLE REORDER DRAFT
  // =========================================================================
  const supplierByName = new Map<string, SupplierRecord>();
  data.suppliers.forEach(s => {
    if (s.name) supplierByName.set(s.name.trim().toLowerCase(), s);
  });

  // Check pending supply transactions (stock already on order)
  const pendingOnOrderByName = new Map<string, number>();
  const lastSupplierByItem = new Map<string, string>();
  data.supplyTransactions.forEach(tx => {
    const key = (tx.item_name || '').trim().toLowerCase();
    if (!key) return;
    if (tx.supplier_name && !lastSupplierByItem.has(key)) {
      lastSupplierByItem.set(key, tx.supplier_name);
    }
    if (tx.payment_status === 'Pending' && diffDays(todayStr, (tx.date || '').slice(0, 10)) <= 14) {
      pendingOnOrderByName.set(key, (pendingOnOrderByName.get(key) || 0) + (Number(tx.quantity) || 0));
    }
  });

  const buildStockItem = (params: {
    id: string;
    name: string;
    category: StockLevelItem['category'];
    quantity: number;
    unit: string;
    minThreshold: number;
    supplier?: string;
    unitCost?: number;
    expiryDate?: string;
  }): StockLevelItem => {
    const qty = Number(params.quantity) || 0;
    const minT = Math.max(0, Number(params.minThreshold) || 0);
    const status: StockLevelItem['status'] = qty <= 0 ? 'Empty' : qty <= minT ? 'Low' : 'Healthy';
    const nameKey = params.name.trim().toLowerCase();
    const used14 =
      last14UsageByName.get(`id:${params.id}`) || last14UsageByName.get(`${params.category}:${nameKey}`) || 0;
    const dailyRate = used14 > 0 ? Number((used14 / 14).toFixed(2)) : null;
    const daysRemaining =
      qty <= 0 ? 0 : dailyRate && dailyRate > 0 ? Math.floor(qty / dailyRate) : null;
    const onOrderQty = pendingOnOrderByName.get(nameKey) || 0;
    const supplierName = params.supplier || lastSupplierByItem.get(nameKey);
    const supplierObj = supplierName ? supplierByName.get(supplierName.trim().toLowerCase()) : undefined;
    const leadTimeDays = defaultLeadTimeDays;

    // Recommended reorder quantity: cover (leadTime + 14 days buffer) if usage known, else 2x minThreshold (min 10)
    const targetStock =
      dailyRate && dailyRate > 0
        ? Math.ceil(dailyRate * (leadTimeDays + 14))
        : Math.max(minT > 0 ? Math.ceil(minT * 2) : 10, 5);
    const netAvailable = Math.max(0, qty) + onOrderQty;
    const rawReorder = Math.max(0, Math.ceil(targetStock - netAvailable));
    const needsReorder =
      status === 'Empty' ||
      status === 'Low' ||
      (daysRemaining !== null && daysRemaining <= leadTimeDays + 5 && rawReorder > 0);
    const recommendedReorderQty = needsReorder ? Math.max(rawReorder, minT > 0 ? Math.ceil(minT) : 5) : 0;

    let orderByDate: string | null = null;
    if (needsReorder) {
      if (qty <= 0) {
        orderByDate = todayStr;
      } else if (daysRemaining !== null) {
        const bufferDays = Math.max(0, daysRemaining - leadTimeDays);
        orderByDate = addDaysIso(todayStr, bufferDays);
      } else {
        orderByDate = addDaysIso(todayStr, status === 'Low' ? 2 : 5);
      }
    }

    const unitCost = params.unitCost && params.unitCost > 0 ? params.unitCost : undefined;
    const findingKey = `stock-reorder-${params.category.toLowerCase().replace(/\s+/g, '-')}-${params.id}`;
    const draftTask: AdvisorTaskDraft = {
      findingKey,
      title: `Reorder ${params.name} (${recommendedReorderQty || Math.max(minT, 10)} ${params.unit})`,
      description: `${params.name} (${params.category}) is ${status.toLowerCase()} with ${qty} ${params.unit} on hand${daysRemaining !== null ? ` (~${daysRemaining} days left)` : ''}${onOrderQty > 0 ? `, ${onOrderQty} ${params.unit} on order` : ''}. Order ${recommendedReorderQty || Math.max(minT, 10)} ${params.unit}${orderByDate ? ` by ${orderByDate}` : ''}${supplierName ? ` from ${supplierName}` : ''}.`,
      category: params.category === 'Medication' ? 'medical' : 'feeding',
      due_date: orderByDate || todayStr,
      assigned_to_role: params.category === 'Medication' ? 'Vet' : 'Staff',
      urgency: status === 'Empty' ? 'urgent' : 'high',
    };

    return {
      id: params.id,
      itemName: params.name,
      category: params.category,
      onHand: qty,
      unit: params.unit,
      minThreshold: minT,
      status,
      usedLast14Days: Number(used14.toFixed(2)),
      dailyUsageRate: dailyRate,
      daysRemaining,
      onOrderQty,
      supplierName,
      supplierPhone: supplierObj?.phone,
      leadTimeDays,
      unitCost,
      recommendedReorderQty,
      orderByDate,
      estimatedReorderCost:
        unitCost != null && recommendedReorderQty > 0
          ? Number((recommendedReorderQty * unitCost).toFixed(2))
          : undefined,
      needsReorder,
      expiryDate: params.expiryDate,
      findingKey,
      draftTask,
      followUp: findLinkedFollowUp(findingKey, data.farmTasks, data.dailyReports, todayStr, {
        keywords: [params.name, 'reorder', 'restock'],
      }),
    };
  };

  const stockLevels: StockLevelItem[] = [
    ...data.feeds.map(f =>
      buildStockItem({
        id: f.id,
        name: f.name,
        category: 'Feed',
        quantity: f.quantity,
        unit: f.unit,
        minThreshold: f.min_threshold,
        supplier: f.supplier,
        unitCost: f.cost_per_unit,
        expiryDate: f.expiry_date,
      })
    ),
    ...data.fodder.map(f =>
      buildStockItem({
        id: f.id,
        name: f.name,
        category: 'Fodder',
        quantity: f.quantity,
        unit: f.unit,
        minThreshold: f.min_threshold,
        unitCost: f.cost_per_unit,
      })
    ),
    ...data.medications.map(m =>
      buildStockItem({
        id: m.id,
        name: m.name,
        category: 'Medication',
        quantity: m.quantity,
        unit: m.unit,
        minThreshold: m.min_threshold,
        supplier: m.supplier,
        unitCost: m.cost_per_unit,
        expiryDate: m.expiry_date,
      })
    ),
    ...data.farmInputs.map(fi =>
      buildStockItem({
        id: fi.id,
        name: fi.name,
        category: 'Farm Input',
        quantity: fi.quantity,
        unit: fi.unit,
        minThreshold: fi.min_threshold,
        supplier: fi.supplier,
        unitCost: fi.cost_per_unit,
        expiryDate: fi.expiry_date,
      })
    ),
  ].sort((a, b) => {
    const rank = { Empty: 0, Low: 1, Healthy: 2 };
    if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
    const da = a.daysRemaining ?? 9999;
    const db = b.daysRemaining ?? 9999;
    return da - db;
  });

  const reorderDraft = stockLevels.filter(s => s.needsReorder);

  // =========================================================================
  // 5. KID GROWTH (ADG, weight loss / slower growth, overdue weigh-ins)
  // =========================================================================
  const activeKids = data.kidGrowthRecords.filter(k => k.status !== 'Sold' && k.status !== 'Dead');
  const computedKidMetrics = activeKids.map(k => {
    const ageDays = Math.max(0, diffDays(todayStr, k.dob));
    const matchedGoat = goatByTag.get(normalizeTag(k.kid_tag));
    const weightLogs = [...(matchedGoat?.weight_logs || [])].sort((a, b) => a.date.localeCompare(b.date));

    let latestWeight: number | undefined = k.weaning_weight_kg ?? k.thirty_day_weight_kg ?? k.birth_weight_kg;
    let latestWeightDate: string | undefined = k.weaning_date || (k.thirty_day_weight_kg ? addDaysIso(k.dob, 30) : k.dob);

    if (weightLogs.length > 0) {
      const lastLog = weightLogs[weightLogs.length - 1];
      if (lastLog.weight_kg > 0) {
        latestWeight = lastLog.weight_kg;
        latestWeightDate = lastLog.date;
      }
    }

    let adgGrams: number | null = k.adg_grams_per_day != null ? Number(k.adg_grams_per_day) : null;
    if (adgGrams == null && k.birth_weight_kg && latestWeight && latestWeightDate && k.dob) {
      const elapsed = diffDays(latestWeightDate, k.dob);
      if (elapsed >= 7) {
        adgGrams = Math.round(((latestWeight - k.birth_weight_kg) / elapsed) * 1000);
      }
    }

    let hasWeightLoss = false;
    if (k.birth_weight_kg && latestWeight && latestWeight < k.birth_weight_kg) {
      hasWeightLoss = true;
    }
    if (weightLogs.length >= 2) {
      const prev = weightLogs[weightLogs.length - 2];
      const last = weightLogs[weightLogs.length - 1];
      if (last.weight_kg < prev.weight_kg) hasWeightLoss = true;
    }
    if (k.thirty_day_weight_kg && k.weaning_weight_kg && k.weaning_weight_kg < k.thirty_day_weight_kg) {
      hasWeightLoss = true;
    }

    const daysSinceLastWeigh = latestWeightDate ? diffDays(todayStr, latestWeightDate) : ageDays;
    const overdueWeighIn =
      k.status === 'Nursing' &&
      ((ageDays >= 30 && !k.thirty_day_weight_kg && weightLogs.length === 0) ||
        (ageDays >= 21 && daysSinceLastWeigh > 21));

    return {
      kid: k,
      ageDays,
      latestWeight,
      adgGrams,
      hasWeightLoss,
      overdueWeighIn,
      missingBirthWeight: !k.birth_weight_kg || k.birth_weight_kg <= 0,
    };
  });

  // Peer average ADG by breed (fallback to overall average)
  const breedAdgSums = new Map<string, { sum: number; count: number }>();
  let overallAdgSum = 0;
  let overallAdgCount = 0;
  computedKidMetrics.forEach(m => {
    if (m.adgGrams != null && m.adgGrams > 0) {
      const br = (m.kid.breed || 'General').trim().toLowerCase();
      const cur = breedAdgSums.get(br) || { sum: 0, count: 0 };
      cur.sum += m.adgGrams;
      cur.count += 1;
      breedAdgSums.set(br, cur);
      overallAdgSum += m.adgGrams;
      overallAdgCount += 1;
    }
  });
  const overallAvgAdg = overallAdgCount > 0 ? Math.round(overallAdgSum / overallAdgCount) : null;

  const kidGrowth: KidGrowthFinding[] = computedKidMetrics.map(m => {
    const br = (m.kid.breed || 'General').trim().toLowerCase();
    const peerEntry = breedAdgSums.get(br);
    const peerAvg =
      peerEntry && peerEntry.count >= 2 ? Math.round(peerEntry.sum / peerEntry.count) : overallAvgAdg;

    const flags: KidGrowthFinding['flags'] = [];
    if (m.hasWeightLoss || (m.adgGrams != null && m.adgGrams < 0)) flags.push('Weight Loss');
    else if (
      m.adgGrams != null &&
      ((peerAvg != null && m.adgGrams < peerAvg * 0.75) || m.adgGrams < 70)
    ) {
      flags.push('Slow Growth');
    }
    if (m.overdueWeighIn) flags.push('Overdue Weigh-In');
    if (m.missingBirthWeight) flags.push('Missing Birth Weight');

    const parts: string[] = [];
    if (m.adgGrams != null) parts.push(`ADG ${m.adgGrams} g/day`);
    if (peerAvg != null && m.adgGrams != null) parts.push(`peer avg ${peerAvg} g/day`);
    if (m.overdueWeighIn) parts.push(`age ${m.ageDays}d, weigh-in overdue`);
    if (m.hasWeightLoss) parts.push('recorded weight drop');
    if (parts.length === 0) parts.push(`Age ${m.ageDays}d • ${m.kid.status}`);

    const findingKey = `kid-growth-${normalizeTag(m.kid.kid_tag)}`;
    const isUrgent = flags.includes('Weight Loss');
    const draftTask: AdvisorTaskDraft = {
      findingKey,
      title: flags.includes('Weight Loss')
        ? `Check weight loss for Kid ${m.kid.kid_tag}`
        : flags.includes('Slow Growth')
        ? `Review slow growth & nutrition for Kid ${m.kid.kid_tag}`
        : `Weigh nursing Kid ${m.kid.kid_tag}`,
      description: `Kid ${m.kid.kid_tag} (${m.kid.breed}, ${m.ageDays} days old): ${parts.join(', ')}. Weigh kid, check nursing/milk intake, and inspect for parasites.`,
      category: isUrgent ? 'health' : 'routine',
      due_date: todayStr,
      assigned_to_role: isUrgent ? 'Vet' : 'Staff',
      goat_id: normalizeTag(m.kid.kid_tag),
      tag: normalizeTag(m.kid.kid_tag),
      urgency: isUrgent ? 'urgent' : 'high',
    };

    return {
      kidId: m.kid.id,
      kidTag: normalizeTag(m.kid.kid_tag),
      breed: m.kid.breed || '—',
      dob: m.kid.dob,
      ageDays: m.ageDays,
      status: m.kid.status,
      birthWeight: m.kid.birth_weight_kg,
      latestWeight: m.latestWeight,
      adgGrams: m.adgGrams,
      peerAvgAdgGrams: peerAvg,
      flags,
      summary: parts.join(' • '),
      findingKey,
      draftTask,
      followUp: findLinkedFollowUp(findingKey, data.farmTasks, data.dailyReports, todayStr, {
        goatTag: m.kid.kid_tag,
        keywords: ['weigh', 'weight', 'growth'],
      }),
    };
  }).sort((a, b) => b.flags.length - a.flags.length || (a.adgGrams ?? 9999) - (b.adgGrams ?? 9999));

  // =========================================================================
  // 6. EXPENSE TRENDS & FINANCIAL DRIVERS
  // =========================================================================
  const operatingExpenses = data.expenses.filter(e => !e.id.startsWith('exp-mort-'));
  const currentExpMap = new Map<string, { amount: number; count: number }>();
  const prevExpMap = new Map<string, { amount: number; count: number }>();

  let currentOperatingExpenses = 0;
  let previousOperatingExpenses = 0;

  operatingExpenses.forEach(e => {
    const dStr = (e.date || '').slice(0, 10);
    const amt = Number(e.amount) || 0;
    const cat = e.category || 'Other';
    if (dStr >= periodStart && dStr <= periodEnd) {
      currentOperatingExpenses += amt;
      const cur = currentExpMap.get(cat) || { amount: 0, count: 0 };
      cur.amount += amt;
      cur.count += 1;
      currentExpMap.set(cat, cur);
    } else if (dStr >= previousPeriodStart && dStr <= previousPeriodEnd) {
      previousOperatingExpenses += amt;
      const prev = prevExpMap.get(cat) || { amount: 0, count: 0 };
      prev.amount += amt;
      prev.count += 1;
      prevExpMap.set(cat, prev);
    }
  });

  const allExpCats = Array.from(new Set([...currentExpMap.keys(), ...prevExpMap.keys()]));
  const categories: ExpenseCategoryTrend[] = allExpCats
    .map(cat => {
      const cur = currentExpMap.get(cat) || { amount: 0, count: 0 };
      const prev = prevExpMap.get(cat) || { amount: 0, count: 0 };
      const deltaAmount = cur.amount - prev.amount;
      const deltaPercent = prev.amount > 0 ? Number(((deltaAmount / prev.amount) * 100).toFixed(1)) : null;
      return {
        category: cat,
        currentAmount: cur.amount,
        previousAmount: prev.amount,
        deltaAmount,
        deltaPercent,
        currentCount: cur.count,
      };
    })
    .sort((a, b) => Math.abs(b.deltaAmount) - Math.abs(a.deltaAmount));

  const expDelta = currentOperatingExpenses - previousOperatingExpenses;
  const expDeltaPct =
    previousOperatingExpenses > 0 ? Number(((expDelta / previousOperatingExpenses) * 100).toFixed(1)) : null;

  // Sales & Mortality period comparison for financial drivers
  let currentSales = 0;
  let previousSales = 0;
  data.sales.forEach(s => {
    const dStr = (s.sale_date || '').slice(0, 10);
    const price = Number(s.price) || 0;
    if (dStr >= periodStart && dStr <= periodEnd) currentSales += price;
    else if (dStr >= previousPeriodStart && dStr <= previousPeriodEnd) previousSales += price;
  });

  let currentMortalityLoss = 0;
  let previousMortalityLoss = 0;
  data.mortalities.forEach(m => {
    const dStr = (m.death_date || '').slice(0, 10);
    const loss = Number(m.financial_loss ?? m.purchase_price ?? 0);
    if (dStr >= periodStart && dStr <= periodEnd) currentMortalityLoss += loss;
    else if (dStr >= previousPeriodStart && dStr <= previousPeriodEnd) previousMortalityLoss += loss;
  });

  const currentNet = currentSales - currentOperatingExpenses - currentMortalityLoss;
  const previousNet = previousSales - previousOperatingExpenses - previousMortalityLoss;

  const drivers: FinancialDriverItem[] = [
    {
      label: 'Goat Sales Revenue',
      type: 'revenue' as const,
      currentAmount: currentSales,
      previousAmount: previousSales,
      deltaAmount: currentSales - previousSales,
      impactOnNet: currentSales - previousSales,
      detail:
        currentSales >= previousSales
          ? 'Higher sales inflow improved period results.'
          : 'Lower sales volume reduced period inflow.',
    },
    ...categories.map(c => ({
      label: `${c.category} Expenses`,
      type: 'cost' as const,
      currentAmount: c.currentAmount,
      previousAmount: c.previousAmount,
      deltaAmount: c.deltaAmount,
      impactOnNet: -c.deltaAmount,
      detail:
        c.deltaAmount > 0
          ? `${c.category} spend increased vs previous ${periodDays}d.`
          : c.deltaAmount < 0
          ? `${c.category} spend decreased vs previous ${periodDays}d.`
          : `${c.category} spend remained flat.`,
    })),
    ...(currentMortalityLoss > 0 || previousMortalityLoss > 0
      ? [
          {
            label: 'Mortality Asset Loss',
            type: 'cost' as const,
            currentAmount: currentMortalityLoss,
            previousAmount: previousMortalityLoss,
            deltaAmount: currentMortalityLoss - previousMortalityLoss,
            impactOnNet: -(currentMortalityLoss - previousMortalityLoss),
            detail:
              currentMortalityLoss > previousMortalityLoss
                ? 'Increased mortality losses weighed on net performance.'
                : 'Reduced mortality losses compared to prior period.',
          },
        ]
      : []),
  ].sort((a, b) => Math.abs(b.impactOnNet) - Math.abs(a.impactOnNet));

  // =========================================================================
  // 7. SUSTAINED MILK DROPS BY GOAT
  // =========================================================================
  const milkByGoat = new Map<string, MilkRecord[]>();
  data.milk.forEach(m => {
    const tag = normalizeTag(m.goat_id);
    if (!tag || !m.date) return;
    const list = milkByGoat.get(tag) || [];
    list.push(m);
    milkByGoat.set(tag, list);
  });

  const milkDrops: MilkDropItem[] = [];
  const recentMilkStart = addDaysIso(todayStr, -6);
  const baselineMilkStart = addDaysIso(todayStr, -20);

  milkByGoat.forEach((records, goatTag) => {
    const matchedGoat = goatByTag.get(goatTag);
    if (matchedGoat && !isLivingGoat(matchedGoat)) return;

    const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
    let recent = sorted.filter(r => r.date >= recentMilkStart && r.date <= todayStr);
    let baseline = sorted.filter(r => r.date >= baselineMilkStart && r.date < recentMilkStart);

    // Fallback: if farm logged milk slightly earlier, compare last 3 entries vs prior 3+ entries within 30d
    if (recent.length < 2 || baseline.length < 2) {
      const within30 = sorted.filter(r => r.date >= addDaysIso(todayStr, -30));
      if (within30.length >= 4) {
        const split = Math.max(2, Math.floor(within30.length / 2));
        baseline = within30.slice(0, within30.length - split);
        recent = within30.slice(within30.length - split);
      }
    }

    if (recent.length >= 2 && baseline.length >= 2) {
      const recentAvg = recent.reduce((s, r) => s + (Number(r.total_liters) || 0), 0) / recent.length;
      const baseAvg = baseline.reduce((s, r) => s + (Number(r.total_liters) || 0), 0) / baseline.length;
      if (baseAvg > 0.2) {
        const dropPct = ((baseAvg - recentAvg) / baseAvg) * 100;
        // Require sustained drop (>= 15% lower AND at least 2 recent entries below 90% of baseline)
        const lowDays = recent.filter(r => (Number(r.total_liters) || 0) < baseAvg * 0.9).length;
        if (dropPct >= 15 && lowDays >= 2) {
          const findingKey = `milk-drop-${goatTag}`;
          const draftTask: AdvisorTaskDraft = {
            findingKey,
            title: `Investigate sustained milk drop for Doe ${goatTag}`,
            description: `Doe ${goatTag} milk yield dropped ${dropPct.toFixed(1)}% (from ${baseAvg.toFixed(2)} L/day to ${recentAvg.toFixed(2)} L/day over ${recent.length} days). Check udder for mastitis, feed/water intake, and health.`,
            category: 'health',
            due_date: todayStr,
            assigned_to_role: 'Vet',
            goat_id: goatTag,
            tag: goatTag,
            urgency: dropPct >= 30 ? 'urgent' : 'high',
          };

          milkDrops.push({
            goatTag,
            goatName: matchedGoat?.name,
            recentAvgLiters: Number(recentAvg.toFixed(2)),
            baselineAvgLiters: Number(baseAvg.toFixed(2)),
            dropPercent: Number(dropPct.toFixed(1)),
            recentDaysCount: recent.length,
            baselineDaysCount: baseline.length,
            latestDate: recent[recent.length - 1].date,
            recentEntries: [...recent].reverse(),
            findingKey,
            draftTask,
            followUp: findLinkedFollowUp(findingKey, data.farmTasks, data.dailyReports, todayStr, {
              goatTag,
              keywords: ['milk', 'udder', 'mastitis'],
            }),
          });
        }
      }
    }
  });
  milkDrops.sort((a, b) => b.dropPercent - a.dropPercent);

  // =========================================================================
  // 8. TEAM REPORTS, ACTIVITIES, CHECKLIST & EQUIPMENT
  // =========================================================================
  const sortedReports = [...data.dailyReports].sort((a, b) => b.date.localeCompare(a.date));
  const awaitingReports = sortedReports.filter(r => r.status === 'submitted' && !r.is_acknowledged);
  const recentSubmittedReports = sortedReports.filter(r => r.status === 'submitted').slice(0, 15);
  const teamIssues: TeamReportSummary['teamIssues'] = [];
  sortedReports
    .filter(r => r.date >= periodStart && r.date <= periodEnd)
    .forEach(rep => {
      (rep.reported_issues || []).forEach(issue => {
        if (issue && issue.trim()) {
          teamIssues.push({
            date: rep.date,
            role: rep.role,
            reporter: rep.reporter_name,
            issue: issue.trim(),
            reportId: rep.id,
          });
        }
      });
    });

  const periodTasks = data.farmTasks.filter(t => t.due_date >= periodStart && t.due_date <= todayStr);
  const checklistStats = (['Staff', 'Vet', 'All'] as const).map(role => {
    const roleTasks = periodTasks.filter(t => (t.assigned_to_role || 'Staff') === role);
    const completed = roleTasks.filter(t => t.is_completed).length;
    const overdue = roleTasks.filter(t => !t.is_completed && t.due_date < todayStr).length;
    return {
      role,
      total: roleTasks.length,
      completed,
      overdue,
      completionRate: roleTasks.length > 0 ? Math.round((completed / roleTasks.length) * 100) : 0,
    };
  });

  const recentActivities = [...data.activities]
    .filter(a => (a.timestamp || '').slice(0, 10) >= periodStart)
    .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
    .slice(0, 25);

  const equipmentNeedingAttention = data.machinery.filter(
    m => m.status === 'Needs Maintenance' || m.status === 'In Repair'
  );

  // =========================================================================
  // 9. RECORD GAPS
  // =========================================================================
  const recordGaps: RecordGapItem[] = [];

  // 9a. Duplicate ear tags
  const tagCounts = new Map<string, { source: string; id: string; label: string }[]>();
  data.goats.forEach(g => {
    const t = normalizeTag(g.tag_number);
    if (!t) return;
    const arr = tagCounts.get(t) || [];
    arr.push({ source: 'Herd Registry', id: g.id, label: `${g.tag_number} (${g.breed || 'Goat'} • ${g.status || 'Active'})` });
    tagCounts.set(t, arr);
  });
  data.kidGrowthRecords.forEach(k => {
    const t = normalizeTag(k.kid_tag);
    if (!t) return;
    const arr = tagCounts.get(t) || [];
    arr.push({ source: 'Kids Nursery', id: k.id, label: `${k.kid_tag} (Nursery • ${k.status})` });
    tagCounts.set(t, arr);
  });
  tagCounts.forEach((entries, tag) => {
    if (entries.length > 1) {
      const findingKey = `gap-dup-tag-${tag}`;
      recordGaps.push({
        id: findingKey,
        gapType: 'Duplicate Tag',
        severity: 'critical',
        title: `Duplicate ear tag ${tag} (${entries.length} records)`,
        detail: `Tag ${tag} appears in multiple records: ${entries.map(e => e.source).join(', ')}.`,
        goatTag: tag,
        route: { tab: 'records', subTab: 'goats' },
        records: entries.map(e => ({ id: e.id, label: e.label, sublabel: e.source, goatTag: tag })),
        findingKey,
        draftTask: {
          findingKey,
          title: `Resolve duplicate ear tag ${tag}`,
          description: `Audit and merge or re-tag duplicate records for ear tag ${tag} (${entries.map(e => e.source).join(', ')}).`,
          category: 'farm_record',
          due_date: todayStr,
          assigned_to_role: 'Staff',
          goat_id: tag,
          tag,
          urgency: 'high',
        },
        followUp: findLinkedFollowUp(findingKey, data.farmTasks, data.dailyReports, todayStr, { goatTag: tag, keywords: ['duplicate'] }),
      });
    }
  });

  // 9b. Negative stock
  stockLevels
    .filter(s => s.onHand < 0)
    .forEach(s => {
      const findingKey = `gap-neg-stock-${s.id}`;
      recordGaps.push({
        id: findingKey,
        gapType: 'Negative Stock',
        severity: 'critical',
        title: `Negative stock balance on ${s.itemName} (${s.onHand} ${s.unit})`,
        detail: `${s.category} item "${s.itemName}" has a negative balance. Perform physical stock count and reconcile.`,
        route: {
          tab: 'feed_supply',
          subTab: s.category === 'Feed' ? 'feeds' : s.category === 'Fodder' ? 'fodder' : s.category === 'Medication' ? 'meds' : 'farm_inputs',
        },
        records: [{ id: s.id, label: s.itemName, sublabel: `${s.onHand} ${s.unit} (${s.category})`, status: 'Negative' }],
        findingKey,
        draftTask: {
          findingKey,
          title: `Reconcile negative stock for ${s.itemName}`,
          description: `${s.itemName} currently shows ${s.onHand} ${s.unit}. Count physical store stock and correct inventory record.`,
          category: 'farm_record',
          due_date: todayStr,
          assigned_to_role: 'Staff',
          urgency: 'high',
        },
        followUp: findLinkedFollowUp(findingKey, data.farmTasks, data.dailyReports, todayStr, { keywords: [s.itemName, 'reconcile'] }),
      });
    });

  // 9c. Missing health outcomes (open illness record > 7 days old without recovery/update)
  const latestHealthByGoat = new Map<string, HealthRecord>();
  [...data.health]
    .sort((a, b) => getHealthDate(a).localeCompare(getHealthDate(b)))
    .forEach(h => {
      const t = normalizeTag(h.goat_id);
      if (t) latestHealthByGoat.set(t, h);
    });

  latestHealthByGoat.forEach((h, tag) => {
    const goat = goatByTag.get(tag);
    if (goat && !isLivingGoat(goat)) return;
    const st = (h.status || '').toLowerCase();
    const isUnresolved = st === 'under treatment' || st === 'critical' || st === 'observation' || !st;
    const hDate = getHealthDate(h);
    const daysOpen = hDate ? diffDays(todayStr, hDate) : 0;
    if (isUnresolved && daysOpen >= 7) {
      const findingKey = `gap-health-outcome-${tag}-${h.id}`;
      recordGaps.push({
        id: findingKey,
        gapType: 'Missing Health Outcome',
        severity: st === 'critical' ? 'critical' : 'warning',
        title: `Missing health outcome for Goat ${tag} (${daysOpen}d open)`,
        detail: `${h.condition || 'Treatment'} logged on ${hDate} is still marked "${h.status || 'Unspecified'}". Record recovery or follow-up exam.`,
        goatTag: tag,
        route: { tab: 'health_vet', subTab: 'health_records' },
        records: [{ id: h.id, label: `${tag} — ${h.condition}`, sublabel: h.treatment || 'No treatment noted', date: hDate, status: h.status || 'Missing', goatTag: tag }],
        findingKey,
        draftTask: {
          findingKey,
          title: `Record health outcome for Goat ${tag}`,
          description: `Follow up on "${h.condition}" logged ${hDate} for Goat ${tag} and record current clinical outcome.`,
          category: 'medical',
          due_date: todayStr,
          assigned_to_role: 'Vet',
          goat_id: tag,
          tag,
          urgency: 'high',
        },
        followUp: findLinkedFollowUp(findingKey, data.farmTasks, data.dailyReports, todayStr, { goatTag: tag, keywords: ['outcome', 'follow up'] }),
      });
    }
  });

  // 9d. Missed weigh-ins (kids overdue for weigh-in)
  const overdueWeighKids = kidGrowth.filter(k => k.flags.includes('Overdue Weigh-In'));
  if (overdueWeighKids.length > 0) {
    const findingKey = `gap-missed-weighins`;
    recordGaps.push({
      id: findingKey,
      gapType: 'Missed Weigh-In',
      severity: 'warning',
      title: `${overdueWeighKids.length} nursing kid(s) missed weigh-in`,
      detail: `Kids overdue for weight logging: ${overdueWeighKids.slice(0, 6).map(k => k.kidTag).join(', ')}${overdueWeighKids.length > 6 ? '...' : ''}.`,
      route: { tab: 'records', subTab: 'kids' },
      records: overdueWeighKids.map(k => ({
        id: k.kidId,
        label: `Kid ${k.kidTag} (${k.breed})`,
        sublabel: `Age ${k.ageDays}d • ${k.latestWeight ? `${k.latestWeight} kg` : 'No weight'}`,
        date: k.dob,
        status: k.status,
        goatTag: k.kidTag,
      })),
      findingKey,
      draftTask: {
        findingKey,
        title: `Weigh ${overdueWeighKids.length} overdue nursing kid(s)`,
        description: `Record current weights in Kids Nursery for: ${overdueWeighKids.map(k => k.kidTag).join(', ')}.`,
        category: 'routine',
        due_date: todayStr,
        assigned_to_role: 'Staff',
        urgency: 'high',
      },
      followUp: findLinkedFollowUp(findingKey, data.farmTasks, data.dailyReports, todayStr, { keywords: ['weigh', 'nursing'] }),
    });
  }

  // 9e. Overdue kidding outcomes
  upcomingKidding
    .filter(k => k.isOverdue)
    .forEach(k => {
      const findingKey = `gap-overdue-kidding-${k.doeTag}-${k.expectedBirth}`;
      recordGaps.push({
        id: findingKey,
        gapType: 'Overdue Kidding Outcome',
        severity: 'critical',
        title: `Overdue kidding outcome for Doe ${k.doeTag} (${Math.abs(k.daysUntilDue)}d past due)`,
        detail: `Expected delivery was ${k.expectedBirth} (Sire ${k.sireTag}) with no delivery recorded.`,
        goatTag: k.doeTag,
        route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
        records: [{ id: k.breedingId, label: `Doe ${k.doeTag} × Sire ${k.sireTag}`, sublabel: `Expected ${k.expectedBirth}`, date: k.expectedBirth, status: 'Overdue', goatTag: k.doeTag }],
        findingKey,
        draftTask: k.draftTask,
        followUp: k.followUp,
      });
    });

  // =========================================================================
  // 10. NEEDS ATTENTION (Unified top-level actionable queue)
  // =========================================================================
  const needsAttention: AdvisorFinding[] = [];

  // 10a. Open health cases
  const openHealthGoats = livingGoats.filter(
    g =>
      g.status === 'Critical' ||
      g.status === 'Under Treatment' ||
      g.status === 'Observation' ||
      g.status === 'Awaiting Vet'
  );
  if (openHealthGoats.length > 0) {
    const hasCritical = openHealthGoats.some(g => g.status === 'Critical' || g.status === 'Awaiting Vet');
    const findingKey = 'attention-open-health';
    needsAttention.push({
      id: findingKey,
      findingKey,
      severity: hasCritical ? 'critical' : 'warning',
      category: 'Health',
      title: `${openHealthGoats.length} open health case(s) requiring attention`,
      summary: `Animals under clinical care or observation: ${openHealthGoats.slice(0, 5).map(g => `${normalizeTag(g.tag_number)} (${g.status})`).join(', ')}${openHealthGoats.length > 5 ? ` +${openHealthGoats.length - 5} more` : ''}.`,
      route: { tab: 'health_vet', subTab: 'health_records' },
      records: openHealthGoats.map(g => {
        const latestH = latestHealthByGoat.get(normalizeTag(g.tag_number));
        return {
          id: g.id,
          label: `${normalizeTag(g.tag_number)}${g.name ? ` (${g.name})` : ''}`,
          sublabel: latestH ? `${latestH.condition} • ${latestH.treatment || 'No treatment'}` : `${g.breed} • ${g.group ? `Group ${g.group}` : ''}`,
          date: latestH ? getHealthDate(latestH) : undefined,
          status: g.status,
          goatTag: normalizeTag(g.tag_number),
          route: { tab: 'health_vet', subTab: 'health_records' },
        };
      }),
      draftTask: {
        findingKey,
        title: `Clinical follow-up on ${openHealthGoats.length} open health case(s)`,
        description: `Examine and update clinical status for: ${openHealthGoats.map(g => `${normalizeTag(g.tag_number)} (${g.status})`).join(', ')}.`,
        category: 'medical',
        due_date: todayStr,
        assigned_to_role: 'Vet',
        urgency: hasCritical ? 'urgent' : 'high',
      },
      followUp: findLinkedFollowUp(findingKey, data.farmTasks, data.dailyReports, todayStr, { keywords: ['open health', 'clinical follow-up'] }),
    });
  }

  // 10b. Tasks due today or overdue
  const dueOrOverdueTasks = data.farmTasks
    .filter(t => !t.is_completed && t.due_date <= todayStr)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  if (dueOrOverdueTasks.length > 0) {
    const overdueCount = dueOrOverdueTasks.filter(t => t.due_date < todayStr).length;
    const dueTodayCount = dueOrOverdueTasks.length - overdueCount;
    const findingKey = 'attention-overdue-tasks';
    needsAttention.push({
      id: findingKey,
      findingKey,
      severity: overdueCount > 0 ? 'critical' : 'warning',
      category: 'Tasks',
      title: `${dueOrOverdueTasks.length} task(s) due today or overdue`,
      summary: `${overdueCount} overdue and ${dueTodayCount} due today across farm operations.`,
      date: dueOrOverdueTasks[0].due_date,
      route: { tab: 'tasks' },
      records: dueOrOverdueTasks.slice(0, 12).map(t => ({
        id: t.id,
        label: t.title,
        sublabel: `${t.assigned_to_name || t.assigned_to_role || 'Staff'} • ${t.category}`,
        date: t.due_date,
        status: t.due_date < todayStr ? 'Overdue' : 'Due Today',
        goatTag: t.goat_id ? normalizeTag(t.goat_id) : undefined,
        route: { tab: 'tasks' },
      })),
    });
  }

  // 10c. Low or empty stock
  const lowOrEmptyStock = stockLevels.filter(s => s.status === 'Empty' || s.status === 'Low');
  if (lowOrEmptyStock.length > 0) {
    const emptyCount = lowOrEmptyStock.filter(s => s.status === 'Empty').length;
    const findingKey = 'attention-low-stock';
    needsAttention.push({
      id: findingKey,
      findingKey,
      severity: emptyCount > 0 ? 'critical' : 'warning',
      category: 'Stock',
      title: `${lowOrEmptyStock.length} stock item(s) low or empty`,
      summary: `${emptyCount} out of stock and ${lowOrEmptyStock.length - emptyCount} below minimum threshold (${lowOrEmptyStock.slice(0, 4).map(s => s.itemName).join(', ')}).`,
      route: { tab: 'feed_supply', subTab: 'overview' },
      records: lowOrEmptyStock.map(s => ({
        id: s.id,
        label: `${s.itemName} (${s.category})`,
        sublabel: `On hand: ${s.onHand} ${s.unit} (min ${s.minThreshold})${s.daysRemaining !== null ? ` • ~${s.daysRemaining}d left` : ''}`,
        status: s.status,
        route: {
          tab: 'feed_supply',
          subTab: s.category === 'Feed' ? 'feeds' : s.category === 'Fodder' ? 'fodder' : s.category === 'Medication' ? 'meds' : 'farm_inputs',
        },
      })),
      draftTask: {
        findingKey,
        title: `Restock ${lowOrEmptyStock.length} low/empty inventory item(s)`,
        description: `Arrange purchase/restock for: ${lowOrEmptyStock.map(s => `${s.itemName} (${s.onHand} ${s.unit} left, order ~${s.recommendedReorderQty} ${s.unit})`).join('; ')}.`,
        category: 'feeding',
        due_date: todayStr,
        assigned_to_role: 'Staff',
        urgency: emptyCount > 0 ? 'urgent' : 'high',
      },
      followUp: findLinkedFollowUp(findingKey, data.farmTasks, data.dailyReports, todayStr, { keywords: ['restock', 'reorder'] }),
    });
  }

  // 10d. Upcoming kidding with pen prep pending/missing + Overdue kidding outcomes
  upcomingKidding.forEach(k => {
    if (k.isOverdue) {
      needsAttention.push({
        id: `attention-kidding-overdue-${k.breedingId}`,
        findingKey: k.findingKey,
        severity: 'critical',
        category: 'Kidding',
        title: `Overdue kidding outcome: Doe ${k.doeTag} (${Math.abs(k.daysUntilDue)}d overdue)`,
        summary: `Expected birth on ${k.expectedBirth} (Sire ${k.sireTag}) has no delivery recorded yet.`,
        date: k.expectedBirth,
        goatTag: k.doeTag,
        route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
        records: [{ id: k.breedingId, label: `Doe ${k.doeTag} × Sire ${k.sireTag}`, sublabel: `Expected ${k.expectedBirth}`, date: k.expectedBirth, status: 'Overdue', goatTag: k.doeTag }],
        draftTask: k.draftTask,
        followUp: k.followUp,
      });
    } else if (k.penPrepStatus !== 'Complete') {
      needsAttention.push({
        id: `attention-kidding-prep-${k.breedingId}`,
        findingKey: k.findingKey,
        severity: k.daysUntilDue <= 3 ? 'critical' : 'warning',
        category: 'Kidding',
        title: `Upcoming kidding in ${k.daysUntilDue}d: Doe ${k.doeTag} (Pen prep ${k.penPrepStatus})`,
        summary: `Due ${k.expectedBirth}. ${k.penPrepDetail}`,
        date: k.expectedBirth,
        goatTag: k.doeTag,
        route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
        records: [{ id: k.breedingId, label: `Doe ${k.doeTag} × Sire ${k.sireTag}`, sublabel: k.penPrepDetail, date: k.expectedBirth, status: `Pen Prep: ${k.penPrepStatus}`, goatTag: k.doeTag }],
        draftTask: k.draftTask,
        followUp: k.followUp,
      });
    }
  });

  // 10e. Staff & Vet reports awaiting acknowledgment
  awaitingReports.forEach(rep => {
    const findingKey = `attention-report-${rep.id}`;
    const issuesSummary =
      rep.reported_issues && rep.reported_issues.length > 0
        ? ` Issues: ${rep.reported_issues.join('; ')}`
        : '';
    needsAttention.push({
      id: findingKey,
      findingKey,
      severity: rep.reported_issues && rep.reported_issues.length > 0 ? 'warning' : 'info',
      category: 'Reports',
      title: `${rep.role} daily report awaiting review (${rep.date})`,
      summary: `Submitted by ${rep.reporter_name}${rep.submitted_at ? ` at ${rep.submitted_at}` : ''}.${issuesSummary || (rep.notes ? ` Notes: ${rep.notes}` : '')}`,
      date: rep.date,
      reportId: rep.id,
      canAcknowledgeReport: true,
      route: { tab: 'tasks' },
      records: [
        {
          id: rep.id,
          label: `${rep.role} Report — ${rep.reporter_name}`,
          sublabel: issuesSummary.trim() || rep.notes || 'Submitted report awaiting Owner acknowledgment',
          date: rep.date,
          status: 'Awaiting Review',
          reportId: rep.id,
          route: { tab: 'tasks' },
        },
      ],
      draftTask: {
        findingKey: `followup-report-${rep.id}`,
        title: `Follow up on ${rep.role} report (${rep.date})`,
        description: `Review and resolve items from ${rep.reporter_name}'s ${rep.date} report.${issuesSummary || (rep.notes ? ` ${rep.notes}` : '')}`,
        category: rep.role === 'Vet' ? 'medical' : 'routine',
        due_date: todayStr,
        assigned_to_role: rep.role,
        urgency: 'normal',
      },
      followUp: findLinkedFollowUp(`followup-report-${rep.id}`, data.farmTasks, data.dailyReports, todayStr),
    });
  });

  // 10f. Sustained milk drops
  milkDrops.slice(0, 4).forEach(md => {
    needsAttention.push({
      id: `attention-${md.findingKey}`,
      findingKey: md.findingKey,
      severity: md.dropPercent >= 30 ? 'critical' : 'warning',
      category: 'Milk',
      title: `Sustained milk drop on Doe ${md.goatTag} (-${md.dropPercent}%)`,
      summary: `Dropped from ${md.baselineAvgLiters} L/day to ${md.recentAvgLiters} L/day across last ${md.recentDaysCount} recordings.`,
      date: md.latestDate,
      goatTag: md.goatTag,
      route: { tab: 'records', subTab: 'goats' },
      records: md.recentEntries.slice(0, 5).map(r => ({
        id: r.id,
        label: `${md.goatTag} — ${r.total_liters} L`,
        sublabel: `AM: ${r.morning_liters} L • PM: ${r.evening_liters} L`,
        date: r.date,
        goatTag: md.goatTag,
      })),
      draftTask: md.draftTask,
      followUp: md.followUp,
    });
  });

  const sevRank = { critical: 0, warning: 1, info: 2 };
  needsAttention.sort((a, b) => sevRank[a.severity] - sevRank[b.severity]);

  // =========================================================================
  // 11. SEVEN-DAY FARM PLAN (Unified priority-ordered 7-day operational list)
  // =========================================================================
  const sevenDayPlan: SevenDayPlanItem[] = [];
  const next7End = addDaysIso(todayStr, 7);

  // 11a. Kidding prep & expected kiddings within 7 days (or overdue)
  upcomingKidding
    .filter(k => k.daysUntilDue <= 7)
    .forEach(k => {
      sevenDayPlan.push({
        id: `plan-kid-${k.breedingId}`,
        date: k.expectedBirth,
        dayOffset: k.daysUntilDue,
        priority: k.isOverdue || k.daysUntilDue <= 2 ? 'critical' : 'warning',
        type: 'Kidding Prep',
        title: k.isOverdue
          ? `Overdue kidding: Doe ${k.doeTag} (${Math.abs(k.daysUntilDue)}d overdue)`
          : `Kidding due: Doe ${k.doeTag} (Pen prep: ${k.penPrepStatus})`,
        detail: `Sire ${k.sireTag} • Expected ${k.expectedBirth}. ${k.penPrepDetail}`,
        goatTag: k.doeTag,
        route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
        findingKey: k.findingKey,
        draftTask: k.draftTask,
        followUp: k.followUp,
      });
    });

  // 11b. Vaccination due dates (scheduled or overdue within 7 days)
  data.vaccinationEvents
    .filter(v => v.status !== 'Completed' && v.date <= next7End)
    .forEach(v => {
      const offset = diffDays(v.date, todayStr);
      const findingKey = `plan-vac-${v.id}`;
      sevenDayPlan.push({
        id: findingKey,
        date: v.date,
        dayOffset: offset,
        priority: offset <= 0 ? 'critical' : offset <= 3 ? 'warning' : 'normal',
        type: 'Vaccination',
        title: `Vaccination: ${v.vaccine_name} (${v.target_label || `${v.animal_count} goats`})`,
        detail: `${v.dose ? `Dose: ${v.dose} • ` : ''}${v.animal_count} animal(s) scheduled for ${v.date}.`,
        route: { tab: 'health_vet', subTab: 'vaccinations' },
        findingKey,
        draftTask: {
          findingKey,
          title: `Administer ${v.vaccine_name} (${v.target_label})`,
          description: `Administer scheduled ${v.vaccine_name} vaccination to ${v.target_label} (${v.animal_count} animals) due ${v.date}.`,
          category: 'vaccination',
          due_date: v.date < todayStr ? todayStr : v.date,
          assigned_to_role: 'Vet',
          urgency: offset <= 0 ? 'urgent' : 'high',
        },
        followUp: findLinkedFollowUp(findingKey, data.farmTasks, data.dailyReports, todayStr, { keywords: [v.vaccine_name] }),
      });
    });

  // 11c. Quarantine reviews (active quarantines ending within 7d or pending milestones)
  const seenQuarTags = new Set<string>();
  data.quarantineRecords
    .filter(q => q.status === 'Active')
    .forEach(q => {
      const tag = normalizeTag(q.goat_id);
      if (tag) seenQuarTags.add(tag);
      const releaseDate = q.expected_end_date || addDaysIso(q.start_date, q.quarantine_days || 14);
      const offset = diffDays(releaseDate, todayStr);
      const pendingRoutines = (q.routines || []).filter(r => !r.completed);
      if (offset <= 7 || pendingRoutines.length > 0) {
        const findingKey = `plan-quar-${q.id}`;
        sevenDayPlan.push({
          id: findingKey,
          date: offset <= 7 ? releaseDate : todayStr,
          dayOffset: Math.min(offset, 0),
          priority: offset <= 0 ? 'critical' : 'warning',
          type: 'Quarantine Review',
          title: `Quarantine review: Goat ${tag} (${q.pen_location})`,
          detail: `${q.reason} • ${pendingRoutines.length} pending routine(s) • Release target ${releaseDate}.`,
          goatTag: tag,
          route: { tab: 'health_vet', subTab: 'quarantine' },
          findingKey,
          draftTask: {
            findingKey,
            title: `Quarantine clinical review for Goat ${tag}`,
            description: `Inspect Goat ${tag} in ${q.pen_location} (${q.reason}). Complete ${pendingRoutines.length} remaining protocol step(s) before release.`,
            category: 'health',
            due_date: releaseDate < todayStr ? todayStr : releaseDate,
            assigned_to_role: 'Vet',
            goat_id: tag,
            tag,
            urgency: offset <= 0 ? 'urgent' : 'high',
          },
          followUp: findLinkedFollowUp(findingKey, data.farmTasks, data.dailyReports, todayStr, { goatTag: tag, keywords: ['quarantine'] }),
        });
      }
    });

  livingGoats
    .filter(g => g.status === 'Quarantine' && !seenQuarTags.has(normalizeTag(g.tag_number)))
    .forEach(g => {
      const tag = normalizeTag(g.tag_number);
      const releaseDate = g.quarantine_end_date || (g.quarantine_start_date ? addDaysIso(g.quarantine_start_date, g.quarantine_days || 14) : todayStr);
      const offset = diffDays(releaseDate, todayStr);
      if (offset <= 7) {
        const findingKey = `plan-quar-goat-${tag}`;
        sevenDayPlan.push({
          id: findingKey,
          date: releaseDate,
          dayOffset: offset,
          priority: offset <= 0 ? 'critical' : 'warning',
          type: 'Quarantine Review',
          title: `Quarantine clearance review: Goat ${tag}`,
          detail: `${g.quarantine_reason || 'Isolation'} • Target release ${releaseDate}.`,
          goatTag: tag,
          route: { tab: 'health_vet', subTab: 'quarantine' },
          findingKey,
          draftTask: {
            findingKey,
            title: `Review Quarantine Goat ${tag}`,
            description: `Conduct quarantine health review for Goat ${tag} (target release ${releaseDate}).`,
            category: 'health',
            due_date: releaseDate < todayStr ? todayStr : releaseDate,
            assigned_to_role: 'Vet',
            goat_id: tag,
            tag,
            urgency: offset <= 0 ? 'urgent' : 'high',
          },
          followUp: findLinkedFollowUp(findingKey, data.farmTasks, data.dailyReports, todayStr, { goatTag: tag, keywords: ['quarantine'] }),
        });
      }
    });

  // 11d. Weigh-ins (overdue or approaching 30-day milestone in next 7 days)
  kidGrowth
    .filter(k => k.flags.includes('Overdue Weigh-In') || k.flags.includes('Weight Loss') || (k.status === 'Nursing' && k.ageDays >= 23 && k.ageDays <= 30 && !k.latestWeight))
    .slice(0, 8)
    .forEach(k => {
      const targetDate = k.ageDays < 30 ? addDaysIso(k.dob, 30) : todayStr;
      const offset = diffDays(targetDate, todayStr);
      sevenDayPlan.push({
        id: `plan-weigh-${k.kidId}`,
        date: targetDate,
        dayOffset: k.flags.includes('Overdue Weigh-In') ? -1 : offset,
        priority: k.flags.includes('Weight Loss') ? 'critical' : 'warning',
        type: 'Weigh-In',
        title: `Weigh-in: Kid ${k.kidTag} (${k.flags.join(', ') || '30-day milestone'})`,
        detail: k.summary,
        goatTag: k.kidTag,
        route: { tab: 'records', subTab: 'kids' },
        findingKey: k.findingKey,
        draftTask: k.draftTask,
        followUp: k.followUp,
      });
    });

  // 11e. Likely stockouts in next 7 days
  stockLevels
    .filter(s => s.status === 'Empty' || s.status === 'Low' || (s.daysRemaining !== null && s.daysRemaining <= 7))
    .forEach(s => {
      const stockoutDate = s.daysRemaining != null ? addDaysIso(todayStr, s.daysRemaining) : todayStr;
      const offset = s.daysRemaining ?? (s.status === 'Empty' ? -1 : 1);
      sevenDayPlan.push({
        id: `plan-stock-${s.id}`,
        date: s.orderByDate || stockoutDate,
        dayOffset: offset,
        priority: s.status === 'Empty' || (s.daysRemaining !== null && s.daysRemaining <= 3) ? 'critical' : 'warning',
        type: 'Likely Stockout',
        title: `${s.status === 'Empty' ? 'Out of stock' : 'Likely stockout'}: ${s.itemName}`,
        detail: `${s.onHand} ${s.unit} left${s.daysRemaining !== null ? ` (~${s.daysRemaining}d remaining)` : ''} • Order ${s.recommendedReorderQty} ${s.unit}${s.orderByDate ? ` by ${s.orderByDate}` : ''}.`,
        route: {
          tab: 'feed_supply',
          subTab: s.category === 'Feed' ? 'feeds' : s.category === 'Fodder' ? 'fodder' : s.category === 'Medication' ? 'meds' : 'farm_inputs',
        },
        findingKey: s.findingKey,
        draftTask: s.draftTask,
        followUp: s.followUp,
      });
    });

  // 11f. Existing open Daily Tasks due within 7 days (or overdue)
  data.farmTasks
    .filter(t => !t.is_completed && t.due_date <= next7End)
    .slice(0, 15)
    .forEach(t => {
      const offset = diffDays(t.due_date, todayStr);
      sevenDayPlan.push({
        id: `plan-task-${t.id}`,
        date: t.due_date,
        dayOffset: offset,
        priority: offset < 0 ? 'critical' : offset === 0 ? 'warning' : 'normal',
        type: 'Daily Task',
        title: t.title,
        detail: `Assigned to ${t.assigned_to_name || t.assigned_to_role || 'Staff'} • Due ${t.due_date}${t.description ? ` • ${t.description.slice(0, 90)}` : ''}`,
        goatTag: t.goat_id ? normalizeTag(t.goat_id) : undefined,
        route: { tab: 'tasks' },
        findingKey: t.advisor_finding_key || `task-${t.id}`,
      });
    });

  const planPrioRank = { critical: 0, warning: 1, normal: 2 };
  sevenDayPlan.sort((a, b) => {
    const aOverdue = a.dayOffset < 0 ? 0 : 1;
    const bOverdue = b.dayOffset < 0 ? 0 : 1;
    if (aOverdue !== bOverdue) return aOverdue - bOverdue;
    if (a.dayOffset !== b.dayOffset) return a.dayOffset - b.dayOffset;
    return planPrioRank[a.priority] - planPrioRank[b.priority];
  });

  return {
    generatedAt: now.toISOString(),
    todayStr,
    periodDays,
    periodStart,
    periodEnd,
    previousPeriodStart,
    previousPeriodEnd,
    needsAttention,
    sevenDayPlan,
    recurringIllness,
    inputUsage,
    stockLevels,
    reorderDraft,
    upcomingKidding,
    kidGrowth,
    expenseTrends: {
      currentTotal: currentOperatingExpenses,
      previousTotal: previousOperatingExpenses,
      deltaAmount: expDelta,
      deltaPercent: expDeltaPct,
      categories,
      topDriver: categories[0] || null,
    },
    financialDrivers: {
      currentSales,
      previousSales,
      currentOperatingExpenses,
      previousOperatingExpenses,
      currentMortalityLoss,
      previousMortalityLoss,
      currentNet,
      previousNet,
      netDelta: currentNet - previousNet,
      drivers,
    },
    milkDrops,
    teamReports: {
      awaitingReports,
      recentSubmittedReports,
      teamIssues,
      recentActivities,
      checklistStats,
      equipmentNeedingAttention,
    },
    recordGaps,
  };
}
