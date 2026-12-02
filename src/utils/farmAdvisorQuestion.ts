import { AppView, BreedingRecord, GoatRecord, HealthRecord, MachineryRecord, WorkerRecord } from '../types';
import {
  addDaysIso,
  AdvisorTaskDraft,
  buildFarmAdvisorReport,
  diffDays,
  FarmAdvisorDataset,
  getActiveUpcomingAndOverdueKiddings,
  normalizeTag,
  toIsoDate,
} from './farmAdvisorEngine';
import { getSoldOrDeadIdentifiers, isGoatStatusExited, isIdentifierSoldOrDead } from './healthMetricsHelper';
import { getBreedingIneligibilityMessage, isBreedingEligible } from './breedingHelper';
import { getGoatAgeInMonths } from './dateHelper';
import {
  buildDailyTasksSnapshot,
  getDailyTaskWorkers,
  isAuthNoiseActivity,
  isAutoDailyChoreId,
  isOwnerActivityItem,
  isOwnerOrAdminRole,
  isStaffTaskItem,
  isVetTaskItem,
} from './taskHelper';
import { getActiveQuarantineEntries } from './quarantineHelper';
import {
  buildFarmPeriodReport,
  extractAmountFilter,
  extractBreedFilters,
  inWindow,
  matchesAmountFilter,
  matchesBreedFilters,
  parseDateWindow,
  ParsedDateWindow,
  stripDateExpressions,
} from './farmAdvisorFilters';

export interface QuestionAppliedFilters {
  domain: string;
  dateRangeLabel: string;
  startDate?: string;
  endDate?: string;
  filters: string[];
  matchedCount: number;
}

export interface QuestionMetric {
  label: string;
  value: string;
}

export interface QuestionGroupRow {
  group: string;
  count: number;
  total?: string;
  average?: string;
  extra?: string;
}

export interface QuestionRecordRow {
  id: string;
  primary: string;
  secondary?: string;
  date?: string;
  value?: string;
  status?: string;
  goatTag?: string;
  route?: { tab: AppView; subTab?: string };
}

export interface AnimalSelfSearchDossier {
  tag: string;
  name?: string;
  source: 'Herd Registry' | 'Kids Nursery';
  breed: string;
  gender: string;
  status: string;
  dob?: string;
  group?: string;
  weight?: string;
  pedigree?: string;
  goatRecord?: GoatRecord;
  healthCount: number;
  openHealthCount: number;
  vaccinationCount: number;
  latestHealth?: string;
  breedingCount: number;
  offspringCount: number;
  offspringSummary?: string;
  matingHistorySummary?: string;
  activePregnancy?: string;
  milkTotalLiters: number;
  milkRecentAvgLiters?: number;
  quarantineStatus?: string;
  openTasksCount: number;
  timeline: QuestionRecordRow[];
  draftTask: AdvisorTaskDraft;
}

export interface StaffSelfSearchDossier {
  name: string;
  role: string;
  phone?: string;
  location?: string;
  status?: string;
  lastLogin?: string;
  workerRecord?: WorkerRecord;
  tasksAssigned: number;
  tasksCompleted: number;
  tasksOverdue: number;
  reportsSubmitted: number;
  reportsUnacknowledged: number;
  activitiesCount: number;
  healthRecordsHandled: number;
  stockMovementsHandled: number;
  recentWork: QuestionRecordRow[];
  draftTask: AdvisorTaskDraft;
}

export interface FarmAdvisorQuestionResult {
  query: string;
  headline: string;
  summary: string;
  conversationalText?: string;
  briefing?: string[];
  recommendation?: string;
  appliedFilters: QuestionAppliedFilters;
  metrics: QuestionMetric[];
  groupedRows?: QuestionGroupRow[];
  records: QuestionRecordRow[];
  animalDossier?: AnimalSelfSearchDossier;
  staffDossier?: StaffSelfSearchDossier;
  route?: { tab: AppView; subTab?: string };
  draftTask?: AdvisorTaskDraft;
  insightsAction?: {
    label: string;
    tab: 'attention' | 'plan' | 'herd' | 'stock' | 'finances' | 'team';
    autoOpen?: boolean;
  };
}

function findMentionedGoatTag(
  query: string,
  data: FarmAdvisorDataset
): { tag: string; goat?: GoatRecord; isNurseryKid?: boolean } | null {
  const queryNoDates = stripDateExpressions(query);
  const qUpper = queryNoDates.toUpperCase();
  const qNormTokens = queryNoDates
    .replace(/[?,!.]/g, ' ')
    .split(/\s+/)
    .map(tok => normalizeTag(tok))
    .filter(Boolean);

  // 1. Direct exact tag match in goats (handles #G017, G-017, G017)
  const stripDashes = (s: string) => s.replace(/[-\s_]/g, '');

  for (const g of data.goats) {
    const rawTag = normalizeTag(g.tag_number);
    if (!rawTag) continue;
    const compact = stripDashes(rawTag);
    for (const tok of qNormTokens) {
      if (tok === rawTag || (compact.length >= 2 && stripDashes(tok) === compact)) {
        return { tag: rawTag, goat: g };
      }
    }
    if (g.name && g.name.trim().length >= 3 && qUpper.includes(g.name.trim().toUpperCase())) {
      return { tag: rawTag, goat: g };
    }
  }

  // 2. Direct tag match in kids nursery
  for (const k of data.kidGrowthRecords) {
    const rawTag = normalizeTag(k.kid_tag);
    if (!rawTag) continue;
    const compact = stripDashes(rawTag);
    for (const tok of qNormTokens) {
      if (tok === rawTag || (compact.length >= 2 && stripDashes(tok) === compact)) {
        return { tag: rawTag, isNurseryKid: true };
      }
    }
  }

  // 3. Explicit #TAG pattern even if only in milk/health/sales/mortality logs
  const hashTag = query.match(/#([A-Za-z0-9-]{2,14})/);
  if (hashTag) {
    const candidate = normalizeTag(hashTag[1]);
    return { tag: candidate };
  }

  // 4. Pattern like G-017, G017, B-051, KD-201
  const codeTag = queryNoDates.match(/\b([A-Za-z]{1,3}-?\d{2,5})\b/);
  if (codeTag) {
    const candidate = normalizeTag(codeTag[1]);
    const matched = data.goats.find(
      g => stripDashes(normalizeTag(g.tag_number)) === stripDashes(candidate)
    );
    if (matched) return { tag: normalizeTag(matched.tag_number), goat: matched };
    const matchedKid = data.kidGrowthRecords.find(
      k => stripDashes(normalizeTag(k.kid_tag)) === stripDashes(candidate)
    );
    if (matchedKid) return { tag: normalizeTag(matchedKid.kid_tag), isNurseryKid: true };
    return { tag: candidate };
  }

  // 5. Numeric or short tag references like "goat number 77", "goat 77", "doe no. 77", "breeding records for 77", or standalone "77"
  const isThresholdQuery =
    /\b(weight|weigh|weighs|weighing|kg|kgs|kilo|kilos|kilogram|kilograms|above|over|under|below|at\s+least|minimum|min|maximum|max|more\s+than|less\s+than|greater\s+than|older|younger|age|aged|years?|yrs?|months?|mos?|weeks?|wks?|liters?|litres?|kes|ksh|usd|price|cost|spend|spent|amount|between)\b/i.test(
      queryNoDates
    ) && !/\b(?:goat|doe|buck|kid|animal|tag)\s+(?:number|no\.?|#)\s*\d+/i.test(queryNoDates);

  if (!isThresholdQuery) {
    const explicitNumMatch =
      queryNoDates.match(/\b(?:goat|doe|buck|kid|animal|tag)(?:\s+(?:number|no\.?|#))?\s*#?([A-Za-z]{0,3}-?\d{1,5})\b/i) ||
      queryNoDates.match(/\b(?:number|no\.?)\s*#?([A-Za-z]{0,3}-?\d{1,5})\b/i) ||
      queryNoDates.match(/\b(?:for|of|about|check|search|find)\s+#?(\d{1,5})\b/i) ||
      queryNoDates.trim().match(/^#?(\d{1,5})$/);

    if (explicitNumMatch) {
      const rawCandidate = explicitNumMatch[1];
      const isYear = /^20\d{2}$/.test(rawCandidate);
      // Skip numbers that are part of date windows like "last 7 days" or "next 14 days"
      const isDayWindow = new RegExp(`\\b(?:last|past|next)\\s+${rawCandidate}\\s*days?\\b`, 'i').test(query);
      if (!isYear && !isDayWindow) {
        const cleanCand = stripDashes(normalizeTag(rawCandidate));
        const candDigits = cleanCand.replace(/^[A-Z]+/, '');
        const candNoZero = candDigits.replace(/^0+/, '') || candDigits;

        const matchingGoats = data.goats.filter(g => {
          const t = normalizeTag(g.tag_number);
          if (!t) return false;
          const comp = stripDashes(t);
          const digits = comp.replace(/^[A-Z]+/, '');
          const noZero = digits.replace(/^0+/, '') || digits;
          return comp === cleanCand || (candNoZero.length >= 1 && (digits === candDigits || noZero === candNoZero));
        });

        if (matchingGoats.length === 1) {
          return { tag: normalizeTag(matchingGoats[0].tag_number), goat: matchingGoats[0] };
        }

        const matchingKids = data.kidGrowthRecords.filter(k => {
          const t = normalizeTag(k.kid_tag);
          if (!t) return false;
          const comp = stripDashes(t);
          const digits = comp.replace(/^[A-Z]+/, '');
          const noZero = digits.replace(/^0+/, '') || digits;
          return comp === cleanCand || (candNoZero.length >= 1 && (digits === candDigits || noZero === candNoZero));
        });

        if (matchingGoats.length === 0 && matchingKids.length === 1) {
          return { tag: normalizeTag(matchingKids[0].kid_tag), isNurseryKid: true };
        }

        // Fallback: check if the tag appears in breeding/health/milk/sales/mortality records or was explicitly named as "goat number X"
        if (matchingGoats.length === 0 && matchingKids.length === 0) {
          return { tag: normalizeTag(rawCandidate) };
        }
      }
    }
  }

  return null;
}

function findMentionedWorker(
  query: string,
  data: FarmAdvisorDataset
): { name: string; worker?: WorkerRecord; inferredRole?: 'Staff' | 'Vet' | 'Owner' } | null {
  const stopWords = new Set([
    'staff',
    'worker',
    'workers',
    'vet',
    'veterinarian',
    'owner',
    'owners',
    'admin',
    'farm',
    'report',
    'reports',
    'tasks',
    'task',
    'open',
    'pending',
    'done',
    'completed',
    'missed',
    'overdue',
    'activity',
    'activities',
    'log',
    'logs',
    'this',
    'week',
    'month',
    'today',
    'yesterday',
    'tomorrow',
    'daily',
    'show',
    'list',
    'for',
  ]);

  const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matchesWholePhrase = (phrase: string): boolean => {
    const clean = phrase.trim();
    if (clean.length < 2) return false;
    const re = new RegExp(`(^|[^a-z0-9])${escapeRe(clean)}([^a-z0-9]|$)`, 'i');
    return re.test(query);
  };

  // Prefer Daily Tasks roles (Staff / Vet) ahead of Owners/Admins
  const prioritizedWorkers = [...data.workers].sort((a, b) => {
    const aOwner = isOwnerOrAdminRole(a.role) ? 1 : 0;
    const bOwner = isOwnerOrAdminRole(b.role) ? 1 : 0;
    return aOwner - bOwner;
  });

  // 1. Match full name or username with word boundaries
  for (const w of prioritizedWorkers) {
    const full = (w.full_name || '').trim();
    const user = (w.username || '').trim();
    if (full.length >= 2 && !stopWords.has(full.toLowerCase()) && matchesWholePhrase(full)) {
      return { name: full, worker: w };
    }
    if (user.length >= 3 && !stopWords.has(user.toLowerCase()) && matchesWholePhrase(user)) {
      return { name: full || user, worker: w };
    }
  }

  // 2. Match distinct name parts (first/last name) with word boundaries
  for (const w of prioritizedWorkers) {
    const full = (w.full_name || '').trim();
    const parts = full.split(/\s+/).filter(p => p.length >= 3 && !stopWords.has(p.toLowerCase()));
    for (const part of parts) {
      if (matchesWholePhrase(part)) {
        return { name: full, worker: w };
      }
    }
  }

  // 3. Fallback to Staff/Vet names recorded in activities, dailyReports, health, or tasks
  const knownRoleByName = new Map<string, 'Staff' | 'Vet' | 'Owner'>();
  const ownerNorm = (data.ownerName || '').trim().toLowerCase();
  const isOwnerNameStr = (n: string) => {
    const nl = n.trim().toLowerCase();
    return nl === 'lula' || nl === 'farm administrator' || nl === 'owner' || nl === 'admin' || (Boolean(ownerNorm) && nl === ownerNorm);
  };

  data.dailyReports.forEach(r => {
    const n = (r.reporter_name || '').trim();
    if (n && !isOwnerNameStr(n)) {
      knownRoleByName.set(n, r.role === 'Vet' ? 'Vet' : 'Staff');
    }
  });
  data.activities.forEach(a => {
    const n = (a.user_name || '').trim();
    if (!n) return;
    if (isOwnerActivityItem(a, data.ownerName, data.workers)) {
      if (!knownRoleByName.has(n)) knownRoleByName.set(n, 'Owner');
      return;
    }
    const role: 'Staff' | 'Vet' = (a.user_role || '').toLowerCase() === 'vet' ? 'Vet' : 'Staff';
    knownRoleByName.set(n, role);
  });
  data.farmTasks.forEach(t => {
    if (t.assigned_to_name && !isOwnerNameStr(t.assigned_to_name)) {
      const n = t.assigned_to_name.trim();
      if (!knownRoleByName.has(n)) knownRoleByName.set(n, isVetTaskItem(t) ? 'Vet' : 'Staff');
    }
    if (t.completed_by && !isOwnerNameStr(t.completed_by)) {
      const n = t.completed_by.trim();
      if (!knownRoleByName.has(n)) knownRoleByName.set(n, isVetTaskItem(t) ? 'Vet' : 'Staff');
    }
  });
  data.health.forEach(h => {
    if (h.vet_name && !isOwnerNameStr(h.vet_name) && !knownRoleByName.has(h.vet_name.trim())) {
      knownRoleByName.set(h.vet_name.trim(), 'Vet');
    }
    if (h.reported_by && !isOwnerNameStr(h.reported_by) && !knownRoleByName.has(h.reported_by.trim())) {
      knownRoleByName.set(h.reported_by.trim(), 'Staff');
    }
  });

  // Check Staff/Vet known names first
  const entries = Array.from(knownRoleByName.entries()).sort((a, b) => (a[1] === 'Owner' ? 1 : 0) - (b[1] === 'Owner' ? 1 : 0));
  for (const [name, role] of entries) {
    if (name.length < 3 || stopWords.has(name.toLowerCase())) continue;
    if (matchesWholePhrase(name)) {
      return { name, inferredRole: role };
    }
    const parts = name.split(/\s+/).filter(p => p.length >= 3 && !stopWords.has(p.toLowerCase()));
    for (const part of parts) {
      if (matchesWholePhrase(part)) {
        return { name, inferredRole: role };
      }
    }
  }

  return null;
}

export interface MatchedAnimalCandidate {
  tag: string;
  name?: string;
  breed: string;
  gender: string;
  status: string;
  source: 'Herd Registry' | 'Kids Nursery';
}

export interface MatchedWorkerCandidate {
  name: string;
  role: string;
  phone?: string;
}

/**
 * Finds all candidate animals matching a partial/ambiguous tag number or name
 * (e.g. "17" matching G-017, KD-017, B-117) so the advisor can ask for clarification.
 */
export function findAllMatchingAnimals(
  query: string,
  data: FarmAdvisorDataset
): MatchedAnimalCandidate[] {
  const stripDashes = (s: string) => s.replace(/[-\s_]/g, '').toUpperCase();

  // Skip if the user already typed an exact full tag match in herd or nursery
  const exactMatch = findMentionedGoatTag(query, data);
  if (exactMatch && (exactMatch.goat || exactMatch.isNurseryKid)) {
    // Check if there are multiple records with the exact same name or normalized tag
    const exactCompact = stripDashes(exactMatch.tag);
    const sameTagAnimals: MatchedAnimalCandidate[] = [];
    data.goats.forEach(g => {
      const t = normalizeTag(g.tag_number);
      if (t && stripDashes(t) === exactCompact) {
        sameTagAnimals.push({
          tag: t,
          name: g.name,
          breed: g.breed || 'Goat',
          gender: g.gender || 'Unknown',
          status: g.status || 'Active',
          source: 'Herd Registry',
        });
      }
    });
    data.kidGrowthRecords.forEach(k => {
      const t = normalizeTag(k.kid_tag);
      if (t && stripDashes(t) === exactCompact) {
        sameTagAnimals.push({
          tag: t,
          breed: k.breed || 'Kid',
          gender: k.gender || 'Unknown',
          status: k.status || 'Nursing',
          source: 'Kids Nursery',
        });
      }
    });
    if (sameTagAnimals.length <= 1) return [];
    return sameTagAnimals;
  }

  // Skip if this is a weight, age, or financial threshold query
  const queryNoDates = stripDateExpressions(query);
  if (
    /\b(weight|weigh|weighs|weighing|kg|kgs|kilo|kilos|kilogram|kilograms|heavy|heaviest|light|lightest|underweight|overweight|age|aged|older|younger|oldest|youngest|years?|yrs?|months?|mos?|weeks?|wks?|price|cost|expense|expenses|sale|sales|above|over|under|below|between)\b/i.test(
      queryNoDates
    ) &&
    !/#[A-Za-z0-9-]+/.test(query)
  ) {
    return [];
  }

  // Look for standalone numeric or short alphanumeric tokens when user refers to an animal/tag/goat/kid
  const qNoDatesClean = queryNoDates.replace(/[?,!.#]/g, ' ').trim();
  const hasAnimalCue = /\b(goat|doe|buck|kid|animal|tag|check|about|show|profile|record|milk|health|breeding)\b/i.test(queryNoDates) || /^#?[A-Za-z]{0,2}-?\d{1,4}$/.test(qNoDatesClean);
  if (!hasAnimalCue) return [];

  const noDateTokens = qNoDatesClean.split(/\s+/).filter(Boolean);
  const candidateTokens = noDateTokens.filter(t => /^[A-Za-z]{0,2}-?\d{1,4}$/.test(t) && /\d/.test(t));

  if (candidateTokens.length === 0) return [];

  const matches = new Map<string, MatchedAnimalCandidate>();
  for (const tok of candidateTokens) {
    const cleanTok = stripDashes(tok);
    const numOnly = cleanTok.replace(/^[A-Z]+/, '');
    const strippedZero = numOnly.replace(/^0+/, '') || numOnly;

    data.goats.forEach(g => {
      const t = normalizeTag(g.tag_number);
      if (!t) return;
      const compact = stripDashes(t);
      const tagDigits = compact.replace(/^[A-Z]+/, '');
      const tagDigitsNoZero = tagDigits.replace(/^0+/, '') || tagDigits;
      if (
        compact === cleanTok ||
        (numOnly.length >= 1 && (tagDigits === numOnly || tagDigitsNoZero === strippedZero || compact.endsWith(cleanTok)))
      ) {
        matches.set(`H-${t}`, {
          tag: t,
          name: g.name,
          breed: g.breed || 'Goat',
          gender: g.gender || 'Unknown',
          status: g.status || 'Active',
          source: 'Herd Registry',
        });
      }
    });

    data.kidGrowthRecords.forEach(k => {
      const t = normalizeTag(k.kid_tag);
      if (!t) return;
      const compact = stripDashes(t);
      const tagDigits = compact.replace(/^[A-Z]+/, '');
      const tagDigitsNoZero = tagDigits.replace(/^0+/, '') || tagDigits;
      if (
        compact === cleanTok ||
        (numOnly.length >= 1 && (tagDigits === numOnly || tagDigitsNoZero === strippedZero || compact.endsWith(cleanTok)))
      ) {
        matches.set(`K-${t}`, {
          tag: t,
          breed: k.breed || 'Kid',
          gender: k.gender || 'Unknown',
          status: k.status || 'Nursing',
          source: 'Kids Nursery',
        });
      }
    });
  }

  return Array.from(matches.values());
}

/**
 * Finds all workers matching a partial/shared first or last name (e.g. "John" matching 2 workers).
 */
export function findAllMatchingWorkers(
  query: string,
  data: FarmAdvisorDataset
): MatchedWorkerCandidate[] {
  const qLower = query.toLowerCase();
  const stopWords = new Set(['staff', 'worker', 'vet', 'veterinarian', 'owner', 'admin', 'farm', 'report', 'reports', 'tasks', 'task', 'open', 'pending', 'activity', 'activities', 'logs', 'this', 'week', 'month', 'today', 'missed', 'miss', 'check', 'show', 'what', 'did']);
  const isDailyTaskQuery = /\b(task|tasks|chore|todo|daily|missed|overdue|open|pending|activity|activities)\b/.test(qLower);
  const candidateWorkers = isDailyTaskQuery
    ? data.workers.filter(w => !isOwnerOrAdminRole(w.role))
    : data.workers;

  // If full name matches exactly one worker, no ambiguity
  const fullExact = candidateWorkers.filter(w => {
    const full = (w.full_name || '').trim().toLowerCase();
    return full.length >= 2 && new RegExp(`(^|[^a-z0-9])${full.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`, 'i').test(query);
  });
  if (fullExact.length === 1) return [];

  const matched = new Map<string, MatchedWorkerCandidate>();
  for (const w of candidateWorkers) {
    const full = (w.full_name || '').trim();
    const parts = full.split(/\s+/).filter(p => p.length >= 3 && !stopWords.has(p.toLowerCase()));
    for (const part of parts) {
      const re = new RegExp(`\\b${part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (re.test(query)) {
        matched.set(w.id || full, {
          name: full,
          role: w.role || 'Staff',
          phone: w.phone,
        });
        break;
      }
    }
  }

  return Array.from(matched.values());
}

function pluralize(count: number, singular: string, plural?: string): string {
  return `${count} ${count === 1 ? singular : plural || `${singular}s`}`;
}

function indefiniteArticle(word: string): 'a' | 'an' {
  const clean = (word || '').trim();
  if (!clean) return 'a';
  return /^[aeiou]/i.test(clean) ? 'an' : 'a';
}

function joinBreakdownParts(parts: string[]): string {
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
}

const SEARCH_STOP_WORDS = new Set([
  'how', 'much', 'many', 'what', 'is', 'are', 'was', 'were', 'the', 'a', 'an', 'do', 'does', 'did',
  'we', 'i', 'my', 'our', 'you', 'your', 'have', 'has', 'had', 'remain', 'remains', 'remaining',
  'left', 'in', 'on', 'of', 'for', 'to', 'at', 'by', 'with', 'from', 'about', 'show', 'me', 'tell',
  'list', 'get', 'find', 'check', 'give', 'all', 'any', 'some', 'currently', 'now', 'still', 'please',
  'there', 'their', 'they', 'that', 'this', 'which', 'who', 'where', 'when', 'stock', 'stocks',
  'inventory', 'inventories', 'item', 'items', 'record', 'records', 'level', 'levels', 'status',
  'count', 'total', 'number', 'hand', 'available', 'low', 'empty', 'reorder', 'restock', 'out',
  'medical', 'medicine', 'medicines', 'medication', 'medications', 'meds', 'drug', 'drugs',
  'feed', 'feeds', 'fodder', 'fodders', 'input', 'inputs', 'supplies', 'supply',
  'equipment', 'equipments', 'machinery', 'machine', 'machines', 'tool', 'tools',
  'device', 'devices', 'asset', 'assets', 'implement', 'implements',
  'farm', 'farms', 'own', 'owned', 'got', 'use', 'using', 'used', 'here', 'list', 'show',
  'category', 'categories', 'breakdown', 'long', 'will', 'last', 'days', 'usage',
  'today', 'todays', 'yesterday', 'yesterdays', 'tomorrow', 'week', 'weeks', 'weekly',
  'month', 'months', 'monthly', 'year', 'years', 'yearly', 'quarter', 'past', 'next',
  'previous', 'since', 'between', 'during', 'until', 'before', 'after', 'period', 'date', 'dates',
  'report', 'reports', 'summary', 'overview', 'happened', 'everything', 'logs', 'log',
  'january', 'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
  'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec',
]);

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 2) return 3;
  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

function normalizeStem(word: string): string {
  const w = word.toLowerCase().trim();
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && w.endsWith('es')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

function extractSearchTerms(query: string): string[] {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map(w => w.trim())
    .filter(w => w.length >= 2 && !SEARCH_STOP_WORDS.has(w));
}

function fuzzyTokenMatchesText(token: string, text?: string | null): boolean {
  if (!text) return false;
  const target = text.toLowerCase();
  const tok = token.toLowerCase();
  if (target.includes(tok)) return true;

  const tokStem = normalizeStem(tok);
  if (tokStem.length >= 3 && target.includes(tokStem)) return true;

  const targetWords = target.replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(Boolean);
  const maxDist = tok.length >= 7 ? 2 : tok.length >= 4 ? 1 : 0;
  if (maxDist === 0) return false;

  return targetWords.some(tw => {
    if (tw === tok || normalizeStem(tw) === tokStem) return true;
    if (Math.abs(tw.length - tok.length) > maxDist) return false;
    return levenshteinDistance(tok, tw) <= maxDist || levenshteinDistance(tokStem, normalizeStem(tw)) <= maxDist;
  });
}

interface UnifiedStockItem {
  id: string;
  name: string;
  category: 'Feed' | 'Fodder' | 'Medication' | 'Farm Input';
  qty: number;
  unit: string;
  min: number;
  supplier?: string;
}

function getAllUnifiedStockItems(data: FarmAdvisorDataset): UnifiedStockItem[] {
  return [
    ...data.feeds.map(f => ({
      id: f.id,
      name: f.name,
      category: 'Feed' as const,
      qty: Number(f.quantity) || 0,
      unit: f.unit,
      min: Number(f.min_threshold) || 0,
      supplier: f.supplier,
    })),
    ...data.fodder.map(f => ({
      id: f.id,
      name: f.name,
      category: 'Fodder' as const,
      qty: Number(f.quantity) || 0,
      unit: f.unit,
      min: Number(f.min_threshold) || 0,
      supplier: f.source,
    })),
    ...data.medications.map(m => ({
      id: m.id,
      name: m.name,
      category: 'Medication' as const,
      qty: Number(m.quantity) || 0,
      unit: m.unit,
      min: Number(m.min_threshold) || 0,
      supplier: m.supplier,
    })),
    ...data.farmInputs.map(fi => ({
      id: fi.id,
      name: fi.name,
      category: 'Farm Input' as const,
      qty: Number(fi.quantity) || 0,
      unit: fi.unit,
      min: Number(fi.min_threshold) || 0,
      supplier: fi.supplier,
    })),
  ];
}

function findMatchingStockItems(query: string, allItems: UnifiedStockItem[]): UnifiedStockItem[] {
  const terms = extractSearchTerms(query);
  if (terms.length === 0) return [];

  const scored: Array<{ item: UnifiedStockItem; score: number }> = [];
  for (const item of allItems) {
    const nameText = item.name;
    const matchedInName = terms.filter(t => fuzzyTokenMatchesText(t, nameText));
    // Require all product terms to match item name (or at least 2 strong matches when query has extra descriptive words)
    if (matchedInName.length === terms.length || (terms.length >= 2 && matchedInName.length >= 2)) {
      const exactBonus = matchedInName.filter(t => nameText.toLowerCase().includes(t)).length;
      scored.push({ item, score: matchedInName.length * 10 + exactBonus });
    }
  }

  return scored.sort((a, b) => b.score - a.score).map(s => s.item);
}

function findMatchingMachinery(query: string, machinery: MachineryRecord[]): MachineryRecord[] {
  const terms = extractSearchTerms(stripDateExpressions(query)).filter(
    t => !['operational', 'working', 'broken', 'faulty', 'maintenance', 'repair', 'repairs', 'service', 'servicing', 'decommissioned', 'need', 'needs', 'needing', 'due'].includes(t)
  );
  if (terms.length === 0 || machinery.length === 0) return [];

  const scored: Array<{ item: MachineryRecord; score: number }> = [];
  for (const item of machinery) {
    const combined = [item.name, item.category, item.model_or_serial, item.storage_location, item.assigned_to]
      .filter(Boolean)
      .join(' ');
    const matched = terms.filter(t => fuzzyTokenMatchesText(t, combined));
    if (matched.length === terms.length || (terms.length >= 2 && matched.length >= Math.ceil(terms.length * 0.7))) {
      const nameHits = matched.filter(t => fuzzyTokenMatchesText(t, item.name)).length;
      scored.push({ item, score: matched.length * 10 + nameHits * 5 });
    }
  }
  return scored.sort((a, b) => b.score - a.score).map(s => s.item);
}

interface AnimalMatingEntry {
  raw: BreedingRecord;
  isDam: boolean;
  damTag: string;
  sireTag: string;
  partnerRole: 'Sire' | 'Dam';
  partnerTag: string;
  matingDate: string; // YYYY-MM-DD or 'Unknown'
  expectedBirth: string; // YYYY-MM-DD or 'Unknown'
  actualBirth?: string;
  statusLabel: string;
  kidsCount: number;
  kidTags: string[];
  notes?: string;
}

interface AnimalOffspringEntry {
  id: string;
  kidTag: string;
  gender: string;
  dob: string; // YYYY-MM-DD or 'Unknown'
  weight?: string;
  status: string;
  damTag: string;
  sireTag: string;
  source: 'Kids Nursery' | 'Herd Registry' | 'Breeding Record';
}

interface AnimalBreedingAndOffspringSummary {
  matings: AnimalMatingEntry[];
  offspring: AnimalOffspringEntry[];
  totalKidsCount: number;
  activePregnancy?: AnimalMatingEntry;
  offspringSummary?: string;
  matingHistorySummary?: string;
}

function cleanIsoOrUnknown(dateVal?: string | null): string {
  if (!dateVal) return 'Unknown';
  const trimmed = String(dateVal).trim();
  if (!trimmed || trimmed === '—' || trimmed === '-' || trimmed.toLowerCase() === 'unknown' || trimmed.toLowerCase() === 'n/a') {
    return 'Unknown';
  }
  return trimmed.slice(0, 10);
}

/**
 * Mirrors AnimalRecordDetailModal's exact breeding & offspring resolution (1-to-1)
 * across breeding records, kidGrowthRecords, main herd goats, registered_kids, and kid_tags.
 * Any missing date or sire/dam tag is explicitly labeled "Unknown" — never fabricated.
 */
function collectAnimalBreedingAndOffspring(
  cleanTag: string,
  goat: GoatRecord | undefined,
  data: FarmAdvisorDataset,
  win: ParsedDateWindow
): AnimalBreedingAndOffspringSummary {
  const compact = cleanTag.replace(/[-\s_]/g, '');
  const goatId = goat?.id;

  const matchesAnimal = (candidate?: string | null): boolean => {
    if (!candidate) return false;
    if (goatId && candidate === goatId) return true;
    const c = normalizeTag(candidate);
    if (!c) return false;
    return c === cleanTag || c.replace(/[-\s_]/g, '') === compact;
  };

  // 1. All mating / breeding records for this animal (as Dam or Sire)
  const rawBreeding = (data.breeding || [])
    .filter(b => {
      if (!(matchesAnimal(b.female_id) || matchesAnimal(b.male_id))) return false;
      if (!win.start && !win.end) return true;
      return inWindow(b.mating_date || b.actual_birth_date || b.expected_birth, win);
    })
    .sort((a, b) => {
      const da = a.mating_date || a.actual_birth_date || a.expected_birth || '';
      const db = b.mating_date || b.actual_birth_date || b.expected_birth || '';
      return db.localeCompare(da);
    });

  const resolveDisplayTag = (raw?: string | null): string => {
    if (!raw || !String(raw).trim()) return 'Unknown';
    if (goatId && raw === goatId) return cleanTag;
    const matchedGoat = (data.goats || []).find(g => g.id === raw);
    if (matchedGoat?.tag_number) return normalizeTag(matchedGoat.tag_number) || 'Unknown';
    return normalizeTag(raw) || 'Unknown';
  };

  const matings: AnimalMatingEntry[] = rawBreeding.map(b => {
    const isDam = matchesAnimal(b.female_id);
    const damTag = resolveDisplayTag(b.female_id);
    const sireTag = resolveDisplayTag(b.male_id);
    const partnerRole: 'Sire' | 'Dam' = isDam ? 'Sire' : 'Dam';
    const partnerTag = isDam ? sireTag : damTag;
    const matingDate = cleanIsoOrUnknown(b.mating_date);
    const expectedBirth = cleanIsoOrUnknown(b.expected_birth);
    const actualBirthVal = cleanIsoOrUnknown(b.actual_birth_date);
    const actualBirth = actualBirthVal !== 'Unknown' ? actualBirthVal : undefined;

    let statusLabel = 'Active';
    if (b.status === 'Delivered' || actualBirth) statusLabel = 'Delivered';
    else if (b.status === 'Failed' || b.conception_status === 'Failed') statusLabel = 'Failed';
    else if (b.conception_status) statusLabel = b.conception_status;
    else if (b.status) statusLabel = b.status;

    const kidTagSet = new Set<string>();
    if (Array.isArray(b.registered_kids)) {
      b.registered_kids.forEach((rk: any) => {
        const rawT = typeof rk === 'string' ? rk : rk?.tag || rk?.kid_tag;
        const normT = normalizeTag(rawT);
        if (normT) kidTagSet.add(normT);
      });
    }
    if (Array.isArray(b.kid_tags)) {
      b.kid_tags.forEach(kt => {
        const normT = normalizeTag(kt);
        if (normT) kidTagSet.add(normT);
      });
    }
    const kidTags = Array.from(kidTagSet);
    const kidsCount = Math.max(kidTags.length, Number(b.kids_born) || 0);

    return {
      raw: b,
      isDam,
      damTag,
      sireTag,
      partnerRole,
      partnerTag,
      matingDate,
      expectedBirth,
      actualBirth,
      statusLabel,
      kidsCount,
      kidTags,
      notes: b.notes,
    };
  });

  // 2. All kids / offspring linked to this animal across Nursery, Main Herd, and Breeding Records
  const seenKidCompact = new Set<string>();
  const offspring: AnimalOffspringEntry[] = [];

  const addOffspring = (entry: AnimalOffspringEntry) => {
    const key = normalizeTag(entry.kidTag).replace(/[-\s_]/g, '');
    if (!key || seenKidCompact.has(key)) return;
    seenKidCompact.add(key);
    offspring.push({ ...entry, kidTag: normalizeTag(entry.kidTag) });
  };

  // Source A: Kid Nursery (kidGrowthRecords)
  (data.kidGrowthRecords || []).forEach(k => {
    if (matchesAnimal(k.dam_tag) || matchesAnimal(k.sire_tag)) {
      const wt = k.weaning_weight_kg || k.thirty_day_weight_kg || k.birth_weight_kg;
      addOffspring({
        id: `offspring-kid-${k.id}`,
        kidTag: k.kid_tag,
        gender: k.gender || 'Unknown',
        dob: cleanIsoOrUnknown(k.dob),
        weight: wt ? `${wt} kg` : undefined,
        status: k.status || 'Nursery',
        damTag: normalizeTag(k.dam_tag) || 'Unknown',
        sireTag: normalizeTag(k.sire_tag) || 'Unknown',
        source: 'Kids Nursery',
      });
    }
  });

  // Source B: Main Herd (goats)
  (data.goats || []).forEach(g => {
    if ((goatId && g.id === goatId) || matchesAnimal(g.tag_number)) return;
    if (matchesAnimal(g.dam_tag) || matchesAnimal(g.sire_tag)) {
      addOffspring({
        id: `offspring-goat-${g.id}`,
        kidTag: g.tag_number,
        gender: g.gender || 'Unknown',
        dob: cleanIsoOrUnknown(g.dob),
        weight: g.weight_kg ? `${g.weight_kg} kg` : undefined,
        status: g.status || 'Active',
        damTag: normalizeTag(g.dam_tag) || 'Unknown',
        sireTag: normalizeTag(g.sire_tag) || 'Unknown',
        source: 'Herd Registry',
      });
    }
  });

  // Source C: Breeding record registered_kids and kid_tags
  let unlinkedKidsCount = 0;
  matings.forEach(m => {
    const b = m.raw;
    let linkedForThisMating = 0;
    if (Array.isArray(b.registered_kids)) {
      b.registered_kids.forEach((rk: any, idx: number) => {
        const rawTag = typeof rk === 'string' ? rk : rk?.tag || rk?.kid_tag;
        const normTag = normalizeTag(rawTag);
        if (normTag) {
          linkedForThisMating += 1;
          const wtVal = typeof rk === 'object' ? (rk.birthWeight || rk.weight) : undefined;
          addOffspring({
            id: typeof rk === 'object' && rk.id ? `offspring-reg-${rk.id}` : `offspring-reg-${b.id}-${idx}`,
            kidTag: normTag,
            gender: typeof rk === 'object' && rk.gender ? rk.gender : 'Unknown',
            dob: m.actualBirth || (m.expectedBirth !== 'Unknown' ? m.expectedBirth : 'Unknown'),
            weight: wtVal ? `${wtVal} kg` : undefined,
            status: 'Delivered',
            damTag: m.damTag,
            sireTag: m.sireTag,
            source: 'Breeding Record',
          });
        }
      });
    }
    if (Array.isArray(b.kid_tags)) {
      b.kid_tags.forEach((kt, idx) => {
        const normTag = normalizeTag(kt);
        if (normTag) {
          linkedForThisMating += 1;
          addOffspring({
            id: `offspring-tag-${b.id}-${idx}`,
            kidTag: normTag,
            gender: 'Unknown',
            dob: m.actualBirth || (m.expectedBirth !== 'Unknown' ? m.expectedBirth : 'Unknown'),
            status: 'Delivered',
            damTag: m.damTag,
            sireTag: m.sireTag,
            source: 'Breeding Record',
          });
        }
      });
    }
    if (linkedForThisMating === 0 && Number(b.kids_born) > 0) {
      unlinkedKidsCount += Number(b.kids_born) || 0;
    }
  });

  offspring.sort((a, b) => {
    const da = a.dob === 'Unknown' ? '' : a.dob;
    const db = b.dob === 'Unknown' ? '' : b.dob;
    return db.localeCompare(da);
  });

  const totalKidsCount = Math.max(offspring.length, offspring.length + (offspring.length === 0 ? unlinkedKidsCount : 0));
  const activePregnancy = matings.find(
    m => m.isDam && m.statusLabel !== 'Delivered' && m.statusLabel !== 'Failed'
  );

  const offspringSummary =
    totalKidsCount > 0
      ? offspring.length > 0
        ? `${pluralize(totalKidsCount, 'kid')} (${offspring.slice(0, 6).map(k => `#${k.kidTag}`).join(', ')}${offspring.length > 6 ? ` +${offspring.length - 6} more` : ''})`
        : pluralize(totalKidsCount, 'kid')
      : undefined;

  const matingHistorySummary =
    matings.length > 0
      ? matings
          .slice(0, 4)
          .map(
            m =>
              `${m.partnerRole} ${m.partnerTag === 'Unknown' ? 'Unknown' : `#${m.partnerTag}`} (Mated: ${m.matingDate}, ${m.statusLabel})`
          )
          .join('; ') + (matings.length > 4 ? `; +${matings.length - 4} more` : '')
      : undefined;

  return {
    matings,
    offspring,
    totalKidsCount,
    activePregnancy,
    offspringSummary,
    matingHistorySummary,
  };
}

function buildAnimalSelfSearch(
  query: string,
  tag: string,
  data: FarmAdvisorDataset,
  win: ParsedDateWindow,
  todayStr: string,
  formatCurrency: (n: number) => string
): FarmAdvisorQuestionResult {
  const cleanTag = normalizeTag(tag);
  const compact = cleanTag.replace(/[-\s_]/g, '');
  const matchesTag = (candidate?: string | null) => {
    const c = normalizeTag(candidate);
    if (!c) return false;
    return c === cleanTag || c.replace(/[-\s_]/g, '') === compact;
  };

  const goat = data.goats.find(g => matchesTag(g.tag_number) || g.id === tag);
  const kid = data.kidGrowthRecords.find(k => matchesTag(k.kid_tag));
  const matchesAnimalOrId = (candidate?: string | null) =>
    matchesTag(candidate) || Boolean(goat?.id && candidate === goat.id);

  const healthEntries = data.health
    .filter(h => matchesAnimalOrId(h.goat_id) && inWindow(h.checkup_date || h.date, win))
    .sort((a, b) => (b.checkup_date || b.date || '').localeCompare(a.checkup_date || a.date || ''));

  const breedingInfo = collectAnimalBreedingAndOffspring(cleanTag, goat, data, win);
  const breedingEntries = breedingInfo.matings;
  const offspringEntries = breedingInfo.offspring;

  const milkEntries = data.milk
    .filter(m => matchesAnimalOrId(m.goat_id) && inWindow(m.date, win))
    .sort((a, b) => b.date.localeCompare(a.date));
  const quarantineEntries = data.quarantineRecords
    .filter(q => matchesAnimalOrId(q.goat_id) && inWindow(q.start_date, win))
    .sort((a, b) => (b.start_date || '').localeCompare(a.start_date || ''));
  const saleEntries = data.sales
    .filter(s => matchesAnimalOrId(s.goat_id) && inWindow(s.sale_date, win))
    .sort((a, b) => (b.sale_date || '').localeCompare(a.sale_date || ''));
  const mortEntries = data.mortalities
    .filter(m => matchesAnimalOrId(m.goat_id) && inWindow(m.death_date, win))
    .sort((a, b) => (b.death_date || '').localeCompare(a.death_date || ''));
  const taskEntries = data.farmTasks
    .filter(
      t =>
        (matchesAnimalOrId(t.goat_id || t.tag) ||
          (t.title || '').toUpperCase().includes(cleanTag) ||
          (t.description || '').toUpperCase().includes(cleanTag)) &&
        inWindow(t.due_date, win)
    )
    .sort((a, b) => (b.due_date || '').localeCompare(a.due_date || ''));
  const vacEntries = data.vaccinationEvents
    .filter(
      v =>
        (v.goat_ids || []).some(id => matchesAnimalOrId(id)) &&
        inWindow(v.date, win)
    )
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const flushingEntries = (data.doeFlushingRecords || [])
    .filter(f => matchesAnimalOrId(f.doe_tag) && inWindow(f.start_date, win))
    .sort((a, b) => (b.start_date || '').localeCompare(a.start_date || ''));
  const conditioningEntries = (data.buckConditioningRecords || [])
    .filter(c => matchesAnimalOrId(c.buck_tag) && inWindow(c.start_date, win))
    .sort((a, b) => (b.start_date || '').localeCompare(a.start_date || ''));

  const totalMilk = milkEntries.reduce((s, m) => s + (Number(m.total_liters) || 0), 0);
  const recentMilkAvg = milkEntries.length > 0 ? totalMilk / milkEntries.length : undefined;
  const openHealth = healthEntries.filter(
    h => h.status === 'Under Treatment' || h.status === 'Critical' || h.status === 'Observation'
  );
  const activePreg = breedingInfo.activePregnancy;
  const activeQuar = quarantineEntries.find(q => q.status === 'Active');

  const milkDisplayed = milkEntries.slice(0, 20);
  const breedingTimelineRows: QuestionRecordRow[] = breedingEntries.map(m => ({
    id: `b-${m.raw.id}`,
    primary: `Mating: Dam ${m.damTag === 'Unknown' ? 'Unknown' : `#${m.damTag}`} × Sire ${m.sireTag === 'Unknown' ? 'Unknown' : `#${m.sireTag}`}`,
    secondary: `Mating date: ${m.matingDate} • Expected: ${m.expectedBirth}${
      m.actualBirth ? ` • Delivered: ${m.actualBirth}` : ''
    }${
      m.kidsCount > 0
        ? ` • ${pluralize(m.kidsCount, 'kid')}${m.kidTags.length > 0 ? ` (${m.kidTags.map(t => `#${t}`).join(', ')})` : ''}`
        : ''
    }`,
    date: m.matingDate,
    status: m.statusLabel,
    goatTag: cleanTag,
    route: { tab: 'breeding_estimator' as AppView, subTab: 'pregnancy_kidding' },
  }));

  const offspringTimelineRows: QuestionRecordRow[] = offspringEntries.map(k => ({
    id: k.id,
    primary: `Kid: #${k.kidTag}${k.gender !== 'Unknown' ? ` (${k.gender})` : ''}`,
    secondary: `DOB: ${k.dob} • Sire: ${k.sireTag === 'Unknown' ? 'Unknown' : `#${k.sireTag}`} • Dam: ${k.damTag === 'Unknown' ? 'Unknown' : `#${k.damTag}`}${k.weight ? ` • ${k.weight}` : ''}`,
    date: k.dob,
    status: k.status,
    goatTag: k.kidTag,
    route: { tab: 'records' as AppView, subTab: k.source === 'Kids Nursery' ? 'kids' : 'goats' },
  }));

  const otherTimelineRows: QuestionRecordRow[] = [
    ...healthEntries.map(h => ({
      id: `h-${h.id}`,
      primary: `Health: ${h.condition || h.diagnosis || 'Checkup'}`,
      secondary: `${h.treatment || 'Observation'}${h.vet_name ? ` • Vet: ${h.vet_name}` : ''}`,
      date: (h.checkup_date || h.date || '').slice(0, 10),
      status: h.status || 'Logged',
      goatTag: cleanTag,
      route: { tab: 'health_vet' as AppView, subTab: 'health_records' },
    })),
    ...vacEntries.map(v => ({
      id: `v-${v.id}`,
      primary: `Vaccination: ${v.vaccine_name}`,
      secondary: v.dose || v.target_label,
      date: v.date,
      status: v.status,
      goatTag: cleanTag,
      route: { tab: 'health_vet' as AppView, subTab: 'vaccinations' },
    })),
    ...milkDisplayed.map(m => ({
      id: `m-${m.id}`,
      primary: `Milk: ${m.total_liters} L`,
      secondary: `AM ${m.morning_liters} L • PM ${m.evening_liters} L`,
      date: m.date,
      value: `${m.total_liters} L`,
      goatTag: cleanTag,
    })),
    ...quarantineEntries.map(q => ({
      id: `q-${q.id}`,
      primary: `Quarantine: ${q.reason}`,
      secondary: `${q.pen_location} • Expected end: ${q.expected_end_date || 'Unknown'}`,
      date: q.start_date,
      status: q.status,
      goatTag: cleanTag,
      route: { tab: 'health_vet' as AppView, subTab: 'quarantine' },
    })),
    ...saleEntries.map(s => {
      const bPrice = Number(s.purchase_price ?? goat?.purchase_price ?? 0);
      const sPrice = Number(s.price) || 0;
      const netP = s.profit_loss != null ? Number(s.profit_loss) : sPrice - bPrice;
      const netLabel = `${netP >= 0 ? '+' : '-'}${formatCurrency(Math.abs(netP))}`;
      return {
        id: `s-${s.id}`,
        primary: `Sold to ${s.buyer_name}`,
        secondary: `Buying: ${formatCurrency(bPrice)} • Selling: ${formatCurrency(sPrice)} • Net Profit: ${netLabel}`,
        date: s.sale_date,
        value: `Net ${netLabel}`,
        status: 'Sold',
        goatTag: cleanTag,
        route: { tab: 'reports' as AppView, subTab: 'sales' },
      };
    }),
    ...mortEntries.map(m => ({
      id: `d-${m.id}`,
      primary: `Mortality: ${m.death_cause}`,
      secondary: m.death_notes || m.death_examiner,
      date: m.death_date,
      status: 'Deceased',
      goatTag: cleanTag,
      route: { tab: 'health_vet' as AppView, subTab: 'mortality' },
    })),
    ...taskEntries.map(t => ({
      id: `t-${t.id}`,
      primary: `Task: ${t.title}`,
      secondary: `Assigned: ${t.assigned_to_name || t.assigned_to_role || 'Staff'}`,
      date: t.due_date,
      status: t.is_completed ? 'Done' : t.due_date < todayStr ? 'Overdue' : 'Pending',
      goatTag: cleanTag,
      route: { tab: 'tasks' as AppView },
    })),
    ...flushingEntries.map(f => ({
      id: `fl-${f.id}`,
      primary: `Doe Flushing: ${f.feeding_program || 'Program'}`,
      secondary: `Body condition: ${f.body_condition} • ${f.start_date} to ${f.end_date}`,
      date: f.start_date,
      status: f.status,
      goatTag: cleanTag,
      route: { tab: 'breeding_estimator' as AppView },
    })),
    ...conditioningEntries.map(c => ({
      id: `bc-${c.id}`,
      primary: `Buck Conditioning: ${c.breeding_readiness}`,
      secondary: `Body: ${c.body_condition} • Health: ${c.health_status} • ${c.start_date} to ${c.end_date}`,
      date: c.start_date,
      status: c.breeding_readiness,
      goatTag: cleanTag,
      route: { tab: 'breeding_estimator' as AppView },
    })),
  ].sort((a, b) => {
    const da = !a.date || a.date === 'Unknown' ? '' : a.date;
    const db = !b.date || b.date === 'Unknown' ? '' : b.date;
    return db.localeCompare(da);
  });

  // Put Kids & Mating History prominently at the top of the timeline so they are never hidden behind older logs
  const timeline: QuestionRecordRow[] = [
    ...offspringTimelineRows,
    ...breedingTimelineRows,
    ...otherTimelineRows,
  ];

  const totalAnimalRecords =
    healthEntries.length +
    vacEntries.length +
    breedingEntries.length +
    breedingInfo.totalKidsCount +
    milkEntries.length +
    quarantineEntries.length +
    saleEntries.length +
    mortEntries.length +
    taskEntries.length +
    flushingEntries.length +
    conditioningEntries.length;

  const categoryBreakdown: string[] = [];
  if (breedingInfo.totalKidsCount > 0) {
    categoryBreakdown.push(pluralize(breedingInfo.totalKidsCount, 'kid'));
  }
  if (breedingEntries.length > 0) {
    categoryBreakdown.push(pluralize(breedingEntries.length, 'mating record'));
  }
  if (healthEntries.length > 0) {
    categoryBreakdown.push(
      `${pluralize(healthEntries.length, 'health entry', 'health entries')}${
        openHealth.length > 0 ? ` (${openHealth.length} active)` : ''
      }`
    );
  }
  if (vacEntries.length > 0) {
    categoryBreakdown.push(pluralize(vacEntries.length, 'vaccination'));
  }
  if (milkEntries.length > 0) {
    categoryBreakdown.push(pluralize(milkEntries.length, 'milk log'));
  }
  if (quarantineEntries.length > 0) {
    categoryBreakdown.push(pluralize(quarantineEntries.length, 'quarantine record'));
  }
  if (taskEntries.length > 0) {
    categoryBreakdown.push(pluralize(taskEntries.length, 'task'));
  }
  if (saleEntries.length > 0) {
    categoryBreakdown.push(pluralize(saleEntries.length, 'sale record'));
  }
  if (mortEntries.length > 0) {
    categoryBreakdown.push(pluralize(mortEntries.length, 'mortality record'));
  }
  const breakdownText = joinBreakdownParts(categoryBreakdown);

  const foundProfile = Boolean(goat || kid);
  const weightText = goat?.weight_kg
    ? `${goat.weight_kg} kg`
    : kid?.weaning_weight_kg || kid?.thirty_day_weight_kg || kid?.birth_weight_kg
    ? `${kid.weaning_weight_kg || kid.thirty_day_weight_kg || kid.birth_weight_kg} kg`
    : 'Not recorded';

  const pedigreeParts = [
    (goat?.dam_tag || kid?.dam_tag) ? `Dam: ${normalizeTag(goat?.dam_tag || kid?.dam_tag)}` : '',
    (goat?.sire_tag || kid?.sire_tag) ? `Sire: ${normalizeTag(goat?.sire_tag || kid?.sire_tag)}` : '',
  ].filter(Boolean);

  const draftTask: AdvisorTaskDraft = {
    findingKey: `animal-search-${cleanTag}`,
    title: `Inspect Animal ${cleanTag}`,
    description: `Follow-up check on ${cleanTag} (${goat?.breed || kid?.breed || 'Goat'}, status: ${goat?.status || kid?.status || 'Unknown'}).`,
    category: openHealth.length > 0 ? 'medical' : 'routine',
    due_date: todayStr,
    assigned_to_role: openHealth.length > 0 ? 'Vet' : 'Staff',
    goat_id: cleanTag,
    tag: cleanTag,
    urgency: openHealth.length > 0 ? 'high' : 'normal',
  };

  const dossier: AnimalSelfSearchDossier | undefined = foundProfile || timeline.length > 0
    ? {
        tag: cleanTag,
        name: goat?.name || kid?.kid_name,
        source: goat ? 'Herd Registry' : 'Kids Nursery',
        breed: goat?.breed || kid?.breed || 'Unknown',
        gender: goat?.gender || kid?.gender || 'Unknown',
        status: goat?.status || kid?.status || 'Unknown',
        dob: goat?.dob || kid?.dob,
        group: goat?.group ? `Group ${goat.group}` : undefined,
        weight: weightText,
        pedigree: pedigreeParts.join(' • ') || undefined,
        goatRecord: goat,
        healthCount: healthEntries.length,
        openHealthCount: openHealth.length,
        vaccinationCount: vacEntries.length,
        latestHealth: healthEntries[0]
          ? `${healthEntries[0].condition} (${(healthEntries[0].checkup_date || healthEntries[0].date || '').slice(0, 10)})`
          : undefined,
        breedingCount: breedingEntries.length,
        offspringCount: breedingInfo.totalKidsCount,
        offspringSummary: breedingInfo.offspringSummary,
        matingHistorySummary: breedingInfo.matingHistorySummary,
        activePregnancy: activePreg
          ? `${activePreg.statusLabel} • Sire ${activePreg.sireTag === 'Unknown' ? 'Unknown' : `#${activePreg.sireTag}`} • Mated: ${activePreg.matingDate} • Due: ${activePreg.expectedBirth}`
          : undefined,
        milkTotalLiters: Number(totalMilk.toFixed(2)),
        milkRecentAvgLiters: recentMilkAvg != null ? Number(recentMilkAvg.toFixed(2)) : undefined,
        quarantineStatus: activeQuar ? `Active (${activeQuar.pen_location})` : undefined,
        openTasksCount: taskEntries.filter(t => !t.is_completed).length,
        timeline,
        draftTask,
      }
    : undefined;

  const statusLabel = goat?.status || kid?.status || 'Active';
  const breedLabel = goat?.breed || kid?.breed || 'Goat';
  const genderLabel = goat?.gender || kid?.gender || 'Unknown';
  const label = `#${cleanTag}${goat?.name ? ` (${goat.name})` : ''}`;

  const animalBriefing: string[] = [];
  if (foundProfile) {
    const reg = goat ? 'Herd Registry' : 'Kids Nursery';
    const groupPart = goat?.group ? ` in Group ${goat.group}` : '';
    const dobPart = (goat?.dob || kid?.dob) ? `, born ${goat?.dob || kid?.dob}` : '';
    animalBriefing.push(
      `${label} is ${indefiniteArticle(statusLabel)} ${statusLabel} ${genderLabel} ${breedLabel}${groupPart} (${reg}), currently weighing ${weightText}${dobPart}.`
    );
    if (goat?.dam_tag || goat?.sire_tag || kid?.dam_tag || kid?.sire_tag) {
      animalBriefing.push(
        `Pedigree on file: Dam ${goat?.dam_tag || kid?.dam_tag || 'Unknown'}, Sire ${goat?.sire_tag || kid?.sire_tag || 'Unknown'}.`
      );
    }
    if (breedingInfo.totalKidsCount > 0 || breedingEntries.length > 0) {
      const kidsPart = breedingInfo.offspringSummary
        ? `Offspring: ${breedingInfo.offspringSummary}.`
        : 'Offspring: 0 kids recorded.';
      const matingPart = breedingInfo.matingHistorySummary
        ? `Mating history (${pluralize(breedingEntries.length, 'record')}): ${breedingInfo.matingHistorySummary}.`
        : 'Mating history: none recorded.';
      animalBriefing.push(`Breeding records — ${kidsPart} ${matingPart}`);
    }
    if (activeQuar) {
      animalBriefing.push(
        `Active quarantine: ${activeQuar.pen_location} since ${activeQuar.start_date} for "${activeQuar.reason}"${activeQuar.expected_end_date ? ` (target release ${activeQuar.expected_end_date})` : ''}.`
      );
    }
    if (healthEntries.length > 0) {
      const latest = healthEntries[0];
      animalBriefing.push(
        `Health history (${pluralize(healthEntries.length, 'entry', 'entries')}, ${openHealth.length} active): latest is ${latest.condition} on ${(latest.checkup_date || latest.date || '').slice(0, 10)} — treatment: ${latest.treatment || 'Observation'} (${latest.status || 'Logged'}${latest.vet_name ? `, Vet: ${latest.vet_name}` : ''}).`
      );
    }
    if (vacEntries.length > 0) {
      const vacSummary = vacEntries
        .slice(0, 4)
        .map(v => `${v.vaccine_name} (${v.date}${v.status ? `, ${v.status}` : ''})`)
        .join(', ');
      animalBriefing.push(
        `Vaccinations (${pluralize(vacEntries.length, 'record')}): ${vacSummary}${vacEntries.length > 4 ? ` and ${vacEntries.length - 4} more` : ''}.`
      );
    }
    if (milkEntries.length > 0) {
      animalBriefing.push(
        `Milk production: ${totalMilk.toFixed(2)} L across ${pluralize(milkEntries.length, 'log')}${recentMilkAvg != null ? ` (averaging ${recentMilkAvg.toFixed(2)} L/day)` : ''}.`
      );
    }
    if (saleEntries.length > 0) {
      const s = saleEntries[0];
      animalBriefing.push(`Sale record: sold to ${s.buyer_name} for ${formatCurrency(s.price)} on ${s.sale_date}.`);
    }
    if (mortEntries.length > 0) {
      const m = mortEntries[0];
      animalBriefing.push(`Mortality record: ${m.death_cause} on ${m.death_date}.`);
    }
    const openAnimalTasks = taskEntries.filter(t => !t.is_completed);
    if (openAnimalTasks.length > 0) {
      animalBriefing.push(
        `Open tasks (${openAnimalTasks.length}): ${openAnimalTasks.slice(0, 3).map(t => `"${t.title}" (due ${t.due_date})`).join(', ')}.`
      );
    }
  } else if (totalAnimalRecords > 0) {
    animalBriefing.push(
      `#${cleanTag} is not currently listed in the active herd or nursery, but appears in ${pluralize(totalAnimalRecords, 'historical record')} (${breakdownText}).`
    );
  } else {
    animalBriefing.push(
      `No saved records were found under tag #${cleanTag} across the herd registry, nursery, health, vaccinations, breeding, milk, sales, quarantine, or mortality logs.`
    );
  }

  // Build rich, direct natural response including breeding kids & mating history when present
  const breedingSentenceParts: string[] = [];
  if (breedingInfo.totalKidsCount > 0) {
    breedingSentenceParts.push(breedingInfo.offspringSummary || pluralize(breedingInfo.totalKidsCount, 'kid'));
  }
  if (breedingEntries.length > 0 && breedingInfo.matingHistorySummary) {
    breedingSentenceParts.push(
      `${pluralize(breedingEntries.length, 'mating record')}: ${breedingInfo.matingHistorySummary}`
    );
  }
  const breedingSentence =
    breedingSentenceParts.length > 0
      ? ` Under breeding records, it has ${breedingSentenceParts.join(' and ')}.`
      : '';

  const conversationalText = foundProfile
    ? totalAnimalRecords > 0
      ? `${label} is ${indefiniteArticle(statusLabel)} ${statusLabel} ${genderLabel} ${breedLabel}${goat?.group ? ` in Group ${goat.group}` : ''} weighing ${weightText}.${breedingSentence} Total records on file: ${breakdownText}.`
      : `${label} is ${indefiniteArticle(statusLabel)} ${statusLabel} ${genderLabel} ${breedLabel}${goat?.group ? ` in Group ${goat.group}` : ''} weighing ${weightText}, with no breeding, health, vaccination, milk, or activity logs recorded yet.`
    : totalAnimalRecords > 0
    ? `#${cleanTag} is not in the active herd or nursery, but I found ${pluralize(totalAnimalRecords, 'record')} on file (${breakdownText}).${breedingSentence}`
    : `I couldn't find a goat matching tag #${cleanTag}. Try checking the ear tag number or searching by breed.`;

  const hasBreedingOrKids = breedingInfo.totalKidsCount > 0 || breedingEntries.length > 0;
  const isFemaleOrHasMilk = genderLabel === 'Female' || milkEntries.length > 0;
  const metrics: QuestionMetric[] = [
    { label: 'Status', value: goat?.status || kid?.status || 'Not Registered' },
    hasBreedingOrKids
      ? { label: 'Kids / Offspring', value: String(breedingInfo.totalKidsCount) }
      : { label: 'Total Records', value: String(totalAnimalRecords) },
    hasBreedingOrKids
      ? { label: 'Mating Records', value: String(breedingEntries.length) }
      : { label: 'Health Logs', value: String(healthEntries.length) },
    isFemaleOrHasMilk && totalMilk > 0
      ? { label: 'Milk Total', value: `${totalMilk.toFixed(2)} L` }
      : hasBreedingOrKids
      ? { label: 'Health Logs', value: String(healthEntries.length) }
      : { label: 'Vaccinations', value: String(vacEntries.length) },
  ];

  return {
    query,
    headline: foundProfile
      ? `Animal Report: ${label} — ${statusLabel}`
      : totalAnimalRecords > 0
      ? `Historical Records for #${cleanTag}`
      : `No saved records found for tag #${cleanTag}`,
    summary: foundProfile
      ? `${breedLabel} • ${genderLabel} • Weight: ${weightText} • ${pluralize(totalAnimalRecords, 'record')}`
      : `Checked all farm modules for #${cleanTag}.`,
    conversationalText,
    briefing: animalBriefing,
    recommendation:
      activeQuar
        ? `#${cleanTag} is under active quarantine (${activeQuar.pen_location}). Keep feed/water utensils isolated and schedule a vet clearance check before returning to the herd.`
        : openHealth.length > 0
        ? `Follow up on active ${healthEntries[0]?.condition || 'health'} care for #${cleanTag} using the Draft Task button above, and verify medication withdrawal dates before milking or sale.`
        : activePreg
        ? `#${cleanTag} has an active pregnancy (expected ${activePreg.expectedBirth}). Ensure late-gestation nutrition and prepare a clean maternity pen ahead of delivery.`
        : undefined,
    appliedFilters: {
      domain: 'Animal Record Report',
      dateRangeLabel: win.label,
      startDate: win.start,
      endDate: win.end,
      filters: [`Tag = ${cleanTag}`],
      matchedCount: totalAnimalRecords,
    },
    metrics,
    records: timeline,
    animalDossier: dossier,
    route: { tab: 'records', subTab: goat ? 'goats' : 'kids' },
    draftTask,
  };
}

function buildStaffSelfSearch(
  query: string,
  staffName: string,
  worker: WorkerRecord | undefined,
  data: FarmAdvisorDataset,
  win: ParsedDateWindow,
  todayStr: string
): FarmAdvisorQuestionResult {
  const nameLower = staffName.trim().toLowerCase();
  const userLower = (worker?.username || '').trim().toLowerCase();
  const emailLower = (worker?.email || '').trim().toLowerCase();
  const firstToken = nameLower.split(/\s+/)[0] || '';
  const firstTokenIsUnique =
    firstToken.length >= 3 &&
    data.workers.filter(w => (w.full_name || '').trim().toLowerCase().split(/\s+/)[0] === firstToken).length <= 1;

  const matchesPerson = (val?: string | null) => {
    if (!val) return false;
    const v = val.trim().toLowerCase();
    if (!v) return false;
    if (v === nameLower) return true;
    if (userLower && v === userLower) return true;
    if (emailLower && v === emailLower) return true;
    if (nameLower.length >= 3 && (v.includes(nameLower) || nameLower.includes(v))) {
      // Avoid matching a 1-2 character noise string inside full name
      if (v.length >= 3) return true;
    }
    if (firstTokenIsUnique && v === firstToken) return true;
    return false;
  };

  // Pull directly from Daily Tasks snapshot so Staff/Vet task counts match the Daily Tasks screen
  const dailySnapshot = buildDailyTasksSnapshot(data, todayStr);
  const effectiveWorker: WorkerRecord | undefined =
    worker ||
    dailySnapshot.dailyTaskWorkers.find(
      w => (w.full_name || '').trim().toLowerCase() === nameLower || (w.username || '').trim().toLowerCase() === nameLower
    );

  const directTasks =
    effectiveWorker && !isOwnerOrAdminRole(effectiveWorker.role)
      ? (() => {
          const todayBoard = dailySnapshot.getTodayTasksForWorker(effectiveWorker);
          const extraAssigned = dailySnapshot.allDailyBoardTasks.filter(
            t =>
              !(isAutoDailyChoreId(t.id) && t.due_date !== todayStr) &&
              (matchesPerson(t.assigned_to_name) || matchesPerson(t.completed_by)) &&
              inWindow(t.due_date, win)
          );
          const mergedMap = new Map<string, typeof todayBoard[0]>();
          if (!win.start || inWindow(todayStr, win)) {
            todayBoard.forEach(t => mergedMap.set(`${(t.title || '').trim().toLowerCase()}::${t.due_date}`, t));
          }
          extraAssigned.forEach(t => {
            const key = `${(t.title || '').trim().toLowerCase()}::${t.due_date}`;
            if (!mergedMap.has(key) || t.is_completed) mergedMap.set(key, t);
          });
          return Array.from(mergedMap.values()).sort((a, b) => (b.due_date || '').localeCompare(a.due_date || ''));
        })()
      : dailySnapshot.allDailyBoardTasks
          .filter(
            t =>
              !(isAutoDailyChoreId(t.id) && t.due_date !== todayStr) &&
              (matchesPerson(t.assigned_to_name) || matchesPerson(t.completed_by)) &&
              inWindow(t.due_date, win)
          )
          .sort((a, b) => (b.due_date || '').localeCompare(a.due_date || ''));

  const sharedRoleTasks: typeof directTasks = [];

  const reports = data.dailyReports
    .filter(r => matchesPerson(r.reporter_name) && inWindow(r.date, win))
    .sort((a, b) => b.date.localeCompare(a.date));
  const activities = data.activities
    .filter(a => !isAuthNoiseActivity(a) && matchesPerson(a.user_name) && inWindow((a.timestamp || '').slice(0, 10), win))
    .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
  const healthHandled = data.health
    .filter(h => (matchesPerson(h.vet_name) || matchesPerson(h.reported_by)) && inWindow(h.checkup_date || h.date, win))
    .sort((a, b) => (b.checkup_date || b.date || '').localeCompare(a.checkup_date || a.date || ''));
  const stockHandled = data.stockMovements
    .filter(sm => matchesPerson(sm.handled_by) && inWindow(sm.date, win))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const tasksCompleted = directTasks.filter(t => t.is_completed).length;
  const tasksOverdue = directTasks.filter(t => !t.is_completed && t.due_date < todayStr).length;
  const reportsUnack = reports.filter(r => r.status === 'submitted' && !r.is_acknowledged).length;

  const allWork: QuestionRecordRow[] = [
    ...reports.map(r => ({
      id: `rep-${r.id}`,
      primary: `${r.role} Daily Report (${r.date})`,
      secondary: r.reported_issues?.length ? `Issues: ${r.reported_issues.join('; ')}` : r.notes || 'Submitted',
      date: r.date,
      status: r.is_acknowledged ? 'Acknowledged' : 'Awaiting Review',
      route: { tab: 'tasks' as AppView },
    })),
    ...directTasks.map(t => ({
      id: `tsk-${t.id}`,
      primary: `Task: ${t.title}`,
      secondary: t.description || t.category,
      date: t.due_date,
      status: t.is_completed ? 'Done' : t.due_date < todayStr ? 'Overdue' : 'Pending',
      goatTag: t.goat_id ? normalizeTag(t.goat_id) : undefined,
      route: { tab: 'tasks' as AppView },
    })),
    ...activities.map(a => ({
      id: `act-${a.id}`,
      primary: `Activity: ${a.action}`,
      secondary: a.details || a.category,
      date: (a.timestamp || '').slice(0, 10),
      status: a.category,
      route: { tab: 'activity_logs' as AppView },
    })),
    ...healthHandled.map(h => ({
      id: `hlth-${h.id}`,
      primary: `Health: ${normalizeTag(h.goat_id)} — ${h.condition}`,
      secondary: h.treatment,
      date: (h.checkup_date || h.date || '').slice(0, 10),
      status: h.status || 'Logged',
      goatTag: normalizeTag(h.goat_id),
      route: { tab: 'health_vet' as AppView, subTab: 'health_records' },
    })),
    ...stockHandled.map(sm => ({
      id: `stk-${sm.id}`,
      primary: `Stock ${sm.movement_type}: ${sm.item_name}`,
      secondary: `${sm.quantity} ${sm.unit}`,
      date: sm.date,
      value: `${sm.quantity} ${sm.unit}`,
      route: { tab: 'feed_supply' as AppView, subTab: 'overview' },
    })),
  ].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const totalStaffRecords = allWork.length;
  const recentWork = allWork.slice(0, 40);

  const staffBreakdown: string[] = [];
  if (directTasks.length > 0) staffBreakdown.push(pluralize(directTasks.length, 'assigned task'));
  if (reports.length > 0) staffBreakdown.push(pluralize(reports.length, 'daily report'));
  if (healthHandled.length > 0) staffBreakdown.push(pluralize(healthHandled.length, 'health record'));
  if (stockHandled.length > 0) staffBreakdown.push(pluralize(stockHandled.length, 'stock movement'));
  if (activities.length > 0) staffBreakdown.push(pluralize(activities.length, 'activity log'));
  const staffBreakdownText = joinBreakdownParts(staffBreakdown);

  const role = worker?.role === 'Vet' ? 'Vet' : 'Staff';
  const draftTask: AdvisorTaskDraft = {
    findingKey: `staff-assign-${nameLower.replace(/\s+/g, '-')}`,
    title: `Follow-up assignment for ${staffName}`,
    description: `Assigned directly to ${staffName} (${role}) via Farm Advisor.`,
    category: role === 'Vet' ? 'medical' : 'routine',
    due_date: todayStr,
    assigned_to_role: role,
    urgency: 'normal',
  };

  const overdueTaskItems = directTasks.filter(t => !t.is_completed && t.due_date < todayStr);
  const staffBriefing: string[] = [
    `${staffName} is registered as ${worker?.role || 'Staff'}${worker?.phone ? ` (Phone: ${worker.phone})` : ''}${worker?.location ? `, based at ${worker.location}` : ''}${worker?.status ? ` — account status: ${worker.status}` : ''}.`,
  ];

  if (totalStaffRecords > 0) {
    staffBriefing.push(
      `Records on file: ${pluralize(totalStaffRecords, 'total record')} — ${staffBreakdownText}.${
        recentWork.length < totalStaffRecords
          ? ` Showing the ${recentWork.length} most recent records below.`
          : ''
      }`
    );
  } else {
    staffBriefing.push(`No direct tasks, daily reports, health logs, stock movements, or activities are recorded under ${staffName}${win.start ? ` for ${win.label}` : ''}.`);
  }

  if (directTasks.length > 0) {
    staffBriefing.push(
      `Assigned tasks: ${tasksCompleted} of ${directTasks.length} completed${
        tasksOverdue > 0
          ? `, with ${tasksOverdue} overdue (${overdueTaskItems.slice(0, 3).map(t => `"${t.title}" due ${t.due_date}`).join(', ')})`
          : ' and none overdue'
      }.`
    );
  }
  if (sharedRoleTasks.length > 0) {
    const sharedOpen = sharedRoleTasks.filter(t => !t.is_completed).length;
    staffBriefing.push(
      `Note: There ${sharedRoleTasks.length === 1 ? 'is' : 'are'} also ${pluralize(sharedRoleTasks.length, `unassigned ${worker?.role} queue task`)} (${sharedOpen} open) not assigned to a specific person.`
    );
  }
  if (reports.length > 0) {
    staffBriefing.push(
      `Daily reports: ${pluralize(reports.length, 'report')} submitted (${reportsUnack} awaiting owner review).`
    );
  }
  const reportedIssues = reports.flatMap(r => r.reported_issues || []).filter(Boolean);
  if (reportedIssues.length > 0) {
    staffBriefing.push(`Issues flagged in daily reports: ${reportedIssues.slice(0, 4).join('; ')}.`);
  }

  const conversationalText =
    totalStaffRecords > 0
      ? `${staffName} (${worker?.role || 'Staff'}) has ${pluralize(totalStaffRecords, 'record')} on file: ${staffBreakdownText}.${
          directTasks.length > 0
            ? ` Personal tasks: ${tasksCompleted} of ${directTasks.length} completed${tasksOverdue > 0 ? ` (${tasksOverdue} overdue)` : ''}.`
            : ''
        }`
      : `${staffName} (${worker?.role || 'Staff'}) has no direct tasks, reports, or activity logs recorded${win.start ? ` for ${win.label}` : ''}${
          sharedRoleTasks.length > 0
            ? `, though there are ${pluralize(sharedRoleTasks.length, `unassigned ${worker?.role} queue task`)}.`
            : '.'
        }`;

  return {
    query,
    headline: `Staff Report: ${staffName} (${worker?.role || 'Team'})`,
    summary: `${pluralize(totalStaffRecords, 'record')} • ${tasksCompleted}/${directTasks.length} tasks done • ${pluralize(reports.length, 'report')}`,
    conversationalText,
    briefing: staffBriefing,
    recommendation:
      tasksOverdue > 0
        ? `${staffName} has ${pluralize(tasksOverdue, 'overdue task')}. Review blockers with them and use the Draft Task button above to reschedule or assign follow-up.`
        : reportsUnack > 0
        ? `${pluralize(reportsUnack, 'daily report')} from ${staffName} ${reportsUnack === 1 ? 'is' : 'are'} awaiting your review. Acknowledge them in Farm Insights to keep feedback loops active.`
        : totalStaffRecords === 0
        ? `${staffName} has no recorded tasks or activities in this period. Confirm their current shift assignments in Daily Tasks.`
        : `${staffName} is up to date with no overdue tasks. Continue acknowledging their daily reports promptly to maintain strong accountability.`,
    appliedFilters: {
      domain: 'Staff Performance & Work Report',
      dateRangeLabel: win.label,
      startDate: win.start,
      endDate: win.end,
      filters: [`Person = ${staffName}`],
      matchedCount: totalStaffRecords,
    },
    metrics: [
      { label: 'Total Records', value: String(totalStaffRecords) },
      { label: 'Tasks Done', value: `${tasksCompleted} / ${directTasks.length}` },
      { label: 'Overdue Tasks', value: String(tasksOverdue) },
      { label: 'Daily Reports', value: String(reports.length) },
    ],
    records: recentWork,
    staffDossier: {
      name: staffName,
      role: worker?.role || 'Staff',
      phone: worker?.phone,
      location: worker?.location,
      status: worker?.status,
      lastLogin: worker?.last_login,
      workerRecord: worker,
      tasksAssigned: directTasks.length,
      tasksCompleted,
      tasksOverdue,
      reportsSubmitted: reports.length,
      reportsUnacknowledged: reportsUnack,
      activitiesCount: activities.length,
      healthRecordsHandled: healthHandled.length,
      stockMovementsHandled: stockHandled.length,
      recentWork,
      draftTask,
    },
    route: { tab: 'users' },
    draftTask,
  };
}

export function runFarmAdvisorQuestion(
  rawQuery: string,
  data: FarmAdvisorDataset,
  formatCurrency: (n: number) => string
): FarmAdvisorQuestionResult {
  const query = rawQuery.trim();
  const qLower = query.toLowerCase();
  const qNoDatesLower = stripDateExpressions(query).toLowerCase();
  const todayStr = toIsoDate(new Date());
  const win = parseDateWindow(qLower, todayStr);
  const breedFilter = extractBreedFilters(query, data);
  const amountFilter = extractAmountFilter(query);

  const wantsGroupBy = /\bby\s+(goat|tag|animal|category|breed|status|group|buyer|supplier|staff|role|month|day|cause)\b/.exec(qLower);
  const groupDim = wantsGroupBy ? wantsGroupBy[1] : null;
  const rawMentionedAnimal = findMentionedGoatTag(query, data);
  const mentionedWorker = findMentionedWorker(query, data);
  // Prevent a worker's name (e.g. "Ruth") from colliding with a goat name when the query is about tasks/staff/activities
  const mentionedAnimal =
    rawMentionedAnimal &&
    mentionedWorker &&
    rawMentionedAnimal.goat?.name &&
    mentionedWorker.name.toLowerCase().includes(rawMentionedAnimal.goat.name.trim().toLowerCase()) &&
    !/#[A-Za-z0-9-]+|\b[A-Za-z]{1,3}-?\d{2,5}\b/.test(query)
      ? null
      : rawMentionedAnimal;

  // =========================================================================
  // 0.1. COMPREHENSIVE PERIOD FARM REPORT ("today's report", "todays report", "weekly report", "report for Oct", "what happened today")
  // Routes here ONLY when the user asks for an overall period report without targeting a single specific module.
  // Queries like "todays report sales" or "dead animals report today" fall through to their specific module with `win` applied.
  // =========================================================================
  const hasSpecificDomainCue =
    /\b(sale|sales|sold|revenue|buyer|buyers|expense|expenses|cost|costs|spend|spent|expenditure|profit|cash\s*flow|net\s+income|mortality|mortalities|dead|death|deaths|deceased|died|milk|yield|milking|liter|litre|quarantine|quarantined|isolat|vaccin|immuniz|health|sick|ill|treatment|clinical|disease|breeding|kidding|pregnant|mating|flushing|conditioning|task|tasks|chore|chores|overdue|stock|stocks|inventory|feed|feeds|fodder|fodders|medication|medications|medicine|medicines|fertilizer|fertilizers|seeds?|pesticide|herbicide|equipment|equipments|machinery|machines?|tools?|devices?|assets?|implements?|vehicles?|tractors?|pumps?|generators?|scales?|supplier|suppliers|vendor|vendors|deliveries|delivery|invoices?|staff\s+report|vet\s+report|daily\s+reports?|submitted\s+reports?|unacknowledged|awaiting\s+review|activity\s+logs?)\b/.test(
      qLower
    );
  const asksPeriodReport =
    /\b(farm\s+report|period\s+report|what\s+happened|daily\s+summary|weekly\s+report|monthly\s+report|yearly\s+report|annual\s+report|today(?:'?s)?\s+report|yesterday(?:'?s)?\s+report|this\s+week(?:'?s)?\s+report|last\s+week(?:'?s)?\s+report|this\s+month(?:'?s)?\s+report|last\s+month(?:'?s)?\s+report)\b/.test(
      qLower
    ) ||
    (Boolean(win.hasExplicitRange) &&
      /\b(report|summary|recap|briefing|everything|all\s+records|all\s+events|digest)\b/.test(qLower));

  if (
    !mentionedAnimal &&
    !mentionedWorker &&
    breedFilter.terms.length === 0 &&
    !hasSpecificDomainCue &&
    asksPeriodReport
  ) {
    return buildFarmPeriodReport(query, data, win, todayStr, formatCurrency);
  }

  // =========================================================================
  // 0. FARM INSIGHTS / BRIEFING / 7-DAY PLAN ON-DEMAND TRIGGER
  // =========================================================================
  if (
    !mentionedAnimal &&
    !mentionedWorker &&
    /\b(farm\s+insights?|show\s+insights?|open\s+insights?|7[\s-]?day\s+plan|seven[\s-]?day\s+plan|record\s+gaps?|reorder\s+list|milk\s+drops?)\b/.test(
      qLower
    )
  ) {
    let targetTab: 'attention' | 'plan' | 'herd' | 'stock' | 'finances' | 'team' = 'attention';
    let label = 'Farm Insights';
    if (/\b(7[\s-]?day|seven[\s-]?day|plan)\b/.test(qLower)) {
      targetTab = 'plan';
      label = '7-Day Farm Plan';
    } else if (/\b(reorder\s+list)\b/.test(qLower)) {
      targetTab = 'stock';
      label = 'Stock & Reorder';
    } else if (/\b(milk\s+drops?)\b/.test(qLower)) {
      targetTab = 'herd';
      label = 'Herd, Health & Kids';
    } else if (/\b(record\s+gaps?)\b/.test(qLower)) {
      targetTab = 'team';
      label = 'Team & Record Gaps';
    }

    return {
      query,
      headline: `Opened ${label}`,
      summary: 'Showing saved advisor findings, action items, and record notes.',
      appliedFilters: {
        domain: 'Farm Insights',
        dateRangeLabel: 'Active review window',
        filters: [`Section = ${label}`],
        matchedCount: 1,
      },
      metrics: [],
      records: [],
      insightsAction: {
        label: `Open ${label}`,
        tab: targetTab,
        autoOpen: true,
      },
    };
  }

  // =========================================================================
  // 0.2. EXECUTIVE REASONING: FARM OVERVIEW, PROFIT/CASH FLOW, HERD VALUE & ADVICE
  // =========================================================================
  const isPureSalesProfitQuery =
    /\b(sale|sales|sold|buying\s+price|selling\s+price)\b/.test(qLower) &&
    !/\b(expense|expenses|cash\s*flow|operating|vs\s+expenses|overall|farm\s+finances|balance\s+sheet)\b/.test(qLower);

  if (
    !mentionedAnimal &&
    !mentionedWorker &&
    !isPureSalesProfitQuery &&
    /\b(profit|profitability|net\s+income|net\s+cash|cash\s*flow|revenue\s+vs\s+expenses?|sales\s+vs\s+expenses?|income\s+vs\s+expenses?|making\s+money|am\s+i\s+making|financial\s+summary|financial\s+performance|finances?\s+overview|how\s+are\s+(?:my\s+|the\s+)?finances|balance\s+sheet|margin)\b/.test(
      qLower
    )
  ) {
    const finWin = win.start || win.end ? win : { start: addDaysIso(todayStr, -29), end: todayStr, label: 'Last 30 days' };
    const matchedSales = data.sales.filter(s => inWindow(s.sale_date, finWin));
    const matchedExpenses = data.expenses.filter(e => inWindow(e.date, finWin));
    const totalSales = matchedSales.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
    const totalSalesBuyingCost = matchedSales.reduce((sum, s) => {
      const tag = normalizeTag(s.goat_id);
      const g = data.goats.find(x => normalizeTag(x.tag_number) === tag);
      return sum + Number(s.purchase_price ?? g?.purchase_price ?? 0);
    }, 0);
    const salesNetProfit = matchedSales.reduce((sum, s) => {
      const tag = normalizeTag(s.goat_id);
      const g = data.goats.find(x => normalizeTag(x.tag_number) === tag);
      const bPrice = Number(s.purchase_price ?? g?.purchase_price ?? 0);
      const sPrice = Number(s.price) || 0;
      return sum + (s.profit_loss != null ? Number(s.profit_loss) : sPrice - bPrice);
    }, 0);
    const totalExpenses = matchedExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const net = salesNetProfit - totalExpenses;

    const expByCat = new Map<string, number>();
    matchedExpenses.forEach(e => {
      const c = e.category || 'Other';
      expByCat.set(c, (expByCat.get(c) || 0) + (Number(e.amount) || 0));
    });
    const topExp = Array.from(expByCat.entries()).sort((a, b) => b[1] - a[1])[0];

    const groupedRows: QuestionGroupRow[] = [
      { group: 'Gross Selling Revenue', count: matchedSales.length, total: formatCurrency(totalSales) },
      { group: 'Buying Cost (Sold Animals)', count: matchedSales.length, total: formatCurrency(totalSalesBuyingCost) },
      {
        group: 'Net Sales Profit',
        count: matchedSales.length,
        total: `${salesNetProfit >= 0 ? '+' : '-'}${formatCurrency(Math.abs(salesNetProfit))}`,
      },
      { group: 'Operating Expenses', count: matchedExpenses.length, total: formatCurrency(totalExpenses) },
      {
        group: net >= 0 ? 'Overall Net Profit' : 'Overall Net Deficit',
        count: matchedSales.length + matchedExpenses.length,
        total: `${net >= 0 ? '+' : '-'}${formatCurrency(Math.abs(net))}`,
      },
    ];

    const netText =
      net > 0
        ? `an overall net profit of ${formatCurrency(net)}`
        : net < 0
        ? `an overall net deficit of ${formatCurrency(Math.abs(net))}`
        : `a break-even balance (${formatCurrency(0)})`;

    const advice =
      net < 0 && topExp
        ? `Operating expenses exceeded net sales profit by ${formatCurrency(Math.abs(net))} in ${finWin.label.toLowerCase()}, led by ${topExp[0]} (${formatCurrency(topExp[1])}). Review ${topExp[0].toLowerCase()} spending and check market-ready stock to improve cash flow.`
        : net < 0
        ? `Operating expenses exceeded net sales profit by ${formatCurrency(Math.abs(net))} in ${finWin.label.toLowerCase()}. Review upcoming costs and planned goat sales to restore positive cash flow.`
        : undefined;

    return {
      query,
      headline: `Financial performance (${finWin.label})`,
      summary: `Selling ${formatCurrency(totalSales)} − Buying ${formatCurrency(totalSalesBuyingCost)} = Sales Net ${salesNetProfit >= 0 ? '+' : '-'}${formatCurrency(Math.abs(salesNetProfit))} vs Expenses ${formatCurrency(totalExpenses)}.`,
      conversationalText: `For ${finWin.label.toLowerCase()}, your farm recorded ${formatCurrency(totalSales)} in selling revenue (${pluralize(matchedSales.length, 'sale')}) against ${formatCurrency(totalSalesBuyingCost)} in buying cost (net sales profit ${salesNetProfit >= 0 ? '+' : '-'}${formatCurrency(Math.abs(salesNetProfit))}) and ${formatCurrency(totalExpenses)} in operating expenses (${pluralize(matchedExpenses.length, 'entry')}), resulting in ${netText}.${topExp ? ` Your largest expense category was ${topExp[0]} at ${formatCurrency(topExp[1])}.` : ''}`,
      recommendation: advice,
      appliedFilters: {
        domain: 'Finances & Cash Flow',
        dateRangeLabel: finWin.label,
        filters: ['Selling Price − Buying Price vs Operating Expenses'],
        matchedCount: matchedSales.length + matchedExpenses.length,
      },
      metrics: [
        { label: 'Selling Revenue', value: formatCurrency(totalSales) },
        { label: 'Buying Cost', value: formatCurrency(totalSalesBuyingCost) },
        { label: 'Expenses', value: formatCurrency(totalExpenses) },
        { label: net >= 0 ? 'Net Profit' : 'Net Deficit', value: `${net >= 0 ? '+' : '-'}${formatCurrency(Math.abs(net))}` },
      ],
      groupedRows,
      records: [],
      route: { tab: 'reports', subTab: 'expenses' },
    };
  }

  if (
    !mentionedAnimal &&
    !mentionedWorker &&
    /\b(herd\s+value|livestock\s+value|goat\s+value|how\s+much\s+(?:is|are)\s+(?:my|the)\s+(?:herd|goats?|animals?|livestock)\s+worth|total\s+(?:herd|livestock|animal)\s+value|valuation)\b/.test(
      qLower
    )
  ) {
    const soldOrDeadSet = getSoldOrDeadIdentifiers(data.goats, data.sales, data.mortalities);
    const living = data.goats.filter(
      g => !isGoatStatusExited(g.status, g.death_date) && !isIdentifierSoldOrDead(g.tag_number, soldOrDeadSet)
    );
    const priced = living.filter(g => Number(g.purchase_price) > 0);
    const totalVal = priced.reduce((s, g) => s + (Number(g.purchase_price) || 0), 0);
    const avgVal = priced.length > 0 ? totalVal / priced.length : 0;

    const byBreed = new Map<string, { count: number; val: number }>();
    living.forEach(g => {
      const b = g.breed || 'Unknown';
      const cur = byBreed.get(b) || { count: 0, val: 0 };
      cur.count += 1;
      cur.val += Number(g.purchase_price) || 0;
      byBreed.set(b, cur);
    });

    const groupedRows: QuestionGroupRow[] = Array.from(byBreed.entries())
      .sort((a, b) => b[1].val - a[1].val || b[1].count - a[1].count)
      .map(([breed, info]) => ({
        group: breed,
        count: info.count,
        total: formatCurrency(info.val),
        average: info.count > 0 && info.val > 0 ? formatCurrency(Math.round(info.val / info.count)) : '—',
      }));

    return {
      query,
      headline: `Recorded herd value: ${formatCurrency(totalVal)}`,
      summary: `${priced.length} of ${living.length} living animals have recorded purchase values.`,
      conversationalText:
        priced.length > 0
          ? `Your living herd of ${pluralize(living.length, 'animal')} has a total recorded purchase value of ${formatCurrency(totalVal)} across ${priced.length} priced ${priced.length === 1 ? 'animal' : 'animals'} (averaging ${formatCurrency(Math.round(avgVal))} each)${priced.length < living.length ? `. ${pluralize(living.length - priced.length, 'animal')} do not have a purchase price recorded yet.` : '.'}`
          : `None of your ${pluralize(living.length, 'living animal')} currently have a purchase price recorded.`,
      appliedFilters: {
        domain: 'Herd Valuation',
        dateRangeLabel: 'Current living herd',
        filters: ['Living herd purchase valuation'],
        matchedCount: living.length,
      },
      metrics: [
        { label: 'Recorded Value', value: formatCurrency(totalVal) },
        { label: 'Priced Animals', value: `${priced.length}/${living.length}` },
        { label: 'Avg per Animal', value: avgVal > 0 ? formatCurrency(Math.round(avgVal)) : '—' },
      ],
      groupedRows,
      records: [],
      route: { tab: 'records', subTab: 'goats' },
    };
  }

  if (
    !mentionedAnimal &&
    !mentionedWorker &&
    /\b(how\s+is\s+(?:my|the)\s+farm|how(?:'s|\s+is)\s+everything|farm\s+status|farm\s+overview|farm\s+summary|farm\s+briefing|farm\s+health|what\s+needs\s+(?:my\s+)?attention|needs\s+attention|any\s+urgent|urgent\s+issues?|what\s+should\s+i\s+(?:do|focus|check)|give\s+me\s+(?:an?\s+)?(?:advice|overview|update|summary)|any\s+advice|what\s+do\s+you\s+recommend|how\s+can\s+i\s+improve|priority|priorities)\b/.test(
      qLower
    )
  ) {
    const report = buildFarmAdvisorReport(data, 30, 5);
    const soldOrDeadSet = getSoldOrDeadIdentifiers(data.goats, data.sales, data.mortalities);
    const living = data.goats.filter(
      g => !isGoatStatusExited(g.status, g.death_date) && !isIdentifierSoldOrDead(g.tag_number, soldOrDeadSet)
    );
    const activeQuarantine = getActiveQuarantineEntries(data.goats, data.quarantineRecords, data.sales, todayStr);
    const tasksSnap = buildDailyTasksSnapshot(data, todayStr);
    const openTodayCount = tasksSnap.todayAllTasks.filter(t => !t.is_completed).length;
    const overdueCount = tasksSnap.allDailyBoardTasks.filter(
      t => !t.is_completed && Boolean(t.due_date) && t.due_date < todayStr && !isAutoDailyChoreId(t.id)
    ).length;
    const urgentFindings = report.needsAttention.filter(f => f.severity === 'critical' || f.severity === 'warning');
    const lowStockCount = report.reorderDraft.length;
    const upcomingKiddings = getActiveUpcomingAndOverdueKiddings(
      data.breeding,
      data.goats,
      data.farmTasks,
      data.activities,
      data.dailyReports,
      todayStr,
      14
    );

    const statusLine =
      urgentFindings.length === 0
        ? `Your farm is in solid shape today. You have ${pluralize(living.length, 'living goat')}${data.kidGrowthRecords.length > 0 ? ` and ${pluralize(data.kidGrowthRecords.length, 'kid')} in the nursery` : ''}, ${pluralize(activeQuarantine.length, 'animal')} on quarantine, and ${pluralize(openTodayCount, 'open task')} for today with no critical alerts.`
        : `You have ${pluralize(living.length, 'living goat')}${data.kidGrowthRecords.length > 0 ? ` and ${pluralize(data.kidGrowthRecords.length, 'kid')} in the nursery` : ''}, with ${pluralize(urgentFindings.length, 'item')} that ${urgentFindings.length === 1 ? 'needs' : 'need'} attention right now: ${urgentFindings.slice(0, 3).map(f => f.title).join('; ')}.`;

    const topFindingTitlesLower = urgentFindings.slice(0, 2).map(f => f.title.toLowerCase()).join(' ');
    const adviceLines: string[] = [];
    if (urgentFindings.length > 0) {
      adviceLines.push(`Prioritize ${urgentFindings[0].title.toLowerCase()}${urgentFindings[1] ? ` and ${urgentFindings[1].title.toLowerCase()}` : ''}.`);
    }
    if (overdueCount > 0 && !topFindingTitlesLower.includes('overdue')) {
      adviceLines.push(`Follow up on ${pluralize(overdueCount, 'overdue daily task')} with your team.`);
    }
    if (lowStockCount > 0 && !topFindingTitlesLower.includes('stock')) {
      adviceLines.push(`Review ${pluralize(lowStockCount, 'low or empty stock item')} before they run out.`);
    }
    if (upcomingKiddings.filter(k => k.daysUntilDue <= 7).length > 0 && !topFindingTitlesLower.includes('kidding')) {
      const due7 = upcomingKiddings.filter(k => k.daysUntilDue <= 7).length;
      adviceLines.push(`Prepare kidding pens for ${pluralize(due7, 'doe')} due within 7 days.`);
    }

    return {
      query,
      headline: urgentFindings.length > 0 ? `${pluralize(urgentFindings.length, 'priority item')} on the farm` : 'Farm is running smoothly',
      summary: `${living.length} living goats · ${openTodayCount} open tasks today · ${urgentFindings.length} alerts.`,
      conversationalText: statusLine,
      recommendation:
        adviceLines.length > 0
          ? adviceLines.slice(0, 3).join(' ')
          : undefined,
      appliedFilters: {
        domain: 'Farm Overview',
        dateRangeLabel: 'Live farm snapshot',
        filters: ['Herd, Health, Quarantine, Tasks, Stock & Kidding'],
        matchedCount: urgentFindings.length,
      },
      metrics: [
        { label: 'Living Herd', value: String(living.length) },
        { label: 'On Quarantine', value: String(activeQuarantine.length) },
        { label: 'Open Today Tasks', value: String(openTodayCount) },
        { label: 'Priority Alerts', value: String(urgentFindings.length) },
      ],
      records: urgentFindings.slice(0, 8).map(f => ({
        id: f.id,
        primary: f.title,
        secondary: f.summary,
        status: f.severity === 'critical' ? 'Urgent' : 'Attention',
        route: f.route,
      })),
      insightsAction: urgentFindings.length > 0 ? { label: 'Open Farm Insights', tab: 'attention', autoOpen: false } : undefined,
    };
  }

  // =========================================================================
  // 0.5. ALL ANIMAL STATUSES BREAKDOWN ("all status", "animals by status", "herd status")
  // =========================================================================
  if (
    !mentionedAnimal &&
    !mentionedWorker &&
    /\b(all\s+status(?:es)?|animal\s+status(?:es)?|animals\s+by\s+status|goats?\s+by\s+status|herd\s+status(?:es)?|status\s+breakdown|status\s+summary|every\s+status|by\s+status|list\s+all\s+animals\s+by\s+status)\b/.test(
      qLower
    )
  ) {
    const soldOrDeadSet = getSoldOrDeadIdentifiers(data.goats, data.sales, data.mortalities);
    const goatByNormTag = new Map<string, GoatRecord>();
    data.goats.forEach(g => {
      const nt = normalizeTag(g.tag_number);
      if (nt) goatByNormTag.set(nt, g);
    });

    // Strictly use the active Quarantine List as the source of truth for Quarantine status
    const activeQuarantineList = getActiveQuarantineEntries(
      data.goats,
      data.quarantineRecords,
      data.sales,
      todayStr
    );
    const activeQuarantineByTag = new Map(activeQuarantineList.map(e => [normalizeTag(e.tag), e]));
    const confirmedPregnantTags = new Set(
      data.breeding
        .filter(b => b.conception_status === 'Confirmed' && b.status !== 'Delivered' && b.status !== 'Failed')
        .map(b => normalizeTag(b.female_id))
    );
    const openHealthByTag = new Map<string, HealthRecord>();
    [...data.health]
      .sort((a, b) => (b.checkup_date || b.date || '').localeCompare(a.checkup_date || a.date || ''))
      .forEach(h => {
        if (h.status === 'Critical' || h.status === 'Under Treatment' || h.status === 'Observation') {
          const nt = normalizeTag(h.goat_id);
          if (nt && !openHealthByTag.has(nt)) openHealthByTag.set(nt, h);
        }
      });

    type StatusEntry = {
      tag: string;
      primary: string;
      secondary: string;
      status: string;
      date?: string;
      priority: number;
      route: { tab: AppView; subTab?: string };
    };

    const buckets = new Map<string, StatusEntry[]>();
    const addToBucket = (bucket: string, entry: StatusEntry) => {
      const arr = buckets.get(bucket) || [];
      if (!arr.some(e => e.tag === entry.tag)) {
        arr.push(entry);
        buckets.set(bucket, arr);
      }
    };

    const assignedTags = new Set<string>();

    // Classify every goat in registry into its highest-priority current status
    data.goats.forEach(g => {
      const tag = normalizeTag(g.tag_number);
      if (!tag) return;
      assignedTags.add(tag);
      const rawStatus = g.status || 'Active';
      const openH = openHealthByTag.get(tag);
      const isSold = rawStatus === 'Sold' || data.sales.some(s => normalizeTag(s.goat_id) === tag);
      const isDead =
        rawStatus === 'Dead' ||
        rawStatus === 'Deceased' ||
        Boolean(g.death_date) ||
        data.mortalities.some(m => normalizeTag(m.goat_id) === tag);

      if (isDead) {
        const mort = data.mortalities.find(m => normalizeTag(m.goat_id) === tag);
        addToBucket('Dead / Deceased', {
          tag,
          primary: `${tag}${g.name ? ` — ${g.name}` : ''}`,
          secondary: `${g.breed} • ${g.gender}${mort?.death_cause ? ` • Cause: ${mort.death_cause}` : ''}`,
          status: 'Dead',
          date: mort?.death_date || g.death_date,
          priority: 10,
          route: { tab: 'health_vet', subTab: 'mortality' },
        });
      } else if (isSold) {
        const sale = data.sales.find(s => normalizeTag(s.goat_id) === tag);
        addToBucket('Sold', {
          tag,
          primary: `${tag}${g.name ? ` — ${g.name}` : ''}`,
          secondary: `${g.breed} • ${g.gender}${sale ? ` • Buyer: ${sale.buyer_name} (${formatCurrency(sale.price)})` : ''}`,
          status: 'Sold',
          date: sale?.sale_date,
          priority: 9,
          route: { tab: 'reports', subTab: 'sales' },
        });
      } else if (rawStatus === 'Culled' || rawStatus === 'Culling') {
        addToBucket('Culled', {
          tag,
          primary: `${tag}${g.name ? ` — ${g.name}` : ''}`,
          secondary: `${g.breed} • ${g.gender}${g.group ? ` • Group ${g.group}` : ''}`,
          status: rawStatus,
          priority: 8,
          route: { tab: 'records', subTab: 'goats' },
        });
      } else if (activeQuarantineByTag.has(tag)) {
        const qe = activeQuarantineByTag.get(tag)!;
        addToBucket('Quarantine', {
          tag,
          primary: `${tag}${g.name ? ` — ${g.name}` : ''}`,
          secondary: `${g.breed} • ${qe.penLocation} • Day ${qe.daysElapsed}/${qe.totalDays} • ${qe.reason}`,
          status: 'Quarantine',
          date: qe.startDate,
          priority: 3,
          route: { tab: 'health_vet', subTab: 'quarantine' },
        });
      } else if (rawStatus === 'Critical' || openH?.status === 'Critical') {
        addToBucket('Critical', {
          tag,
          primary: `${tag}${g.name ? ` — ${g.name}` : ''}`,
          secondary: `${g.breed} • ${openH ? `${openH.condition} (${openH.treatment || 'Urgent care'})` : 'Critical status'}`,
          status: 'Critical',
          date: openH ? (openH.checkup_date || openH.date || '').slice(0, 10) : undefined,
          priority: 1,
          route: { tab: 'health_vet', subTab: 'health_records' },
        });
      } else if (rawStatus === 'Awaiting Vet') {
        addToBucket('Awaiting Vet', {
          tag,
          primary: `${tag}${g.name ? ` — ${g.name}` : ''}`,
          secondary: `${g.breed} • ${g.gender}${g.group ? ` • Group ${g.group}` : ''}`,
          status: 'Awaiting Vet',
          priority: 2,
          route: { tab: 'health_vet', subTab: 'health_records' },
        });
      } else if (rawStatus === 'Under Treatment' || openH?.status === 'Under Treatment') {
        addToBucket('Under Treatment', {
          tag,
          primary: `${tag}${g.name ? ` — ${g.name}` : ''}`,
          secondary: `${g.breed} • ${openH ? `${openH.condition} — ${openH.treatment || 'Under treatment'}` : 'Under Treatment'}`,
          status: 'Under Treatment',
          date: openH ? (openH.checkup_date || openH.date || '').slice(0, 10) : undefined,
          priority: 4,
          route: { tab: 'health_vet', subTab: 'health_records' },
        });
      } else if (rawStatus === 'Observation' || openH?.status === 'Observation') {
        addToBucket('Observation', {
          tag,
          primary: `${tag}${g.name ? ` — ${g.name}` : ''}`,
          secondary: `${g.breed} • ${openH ? `${openH.condition} (Observation)` : 'Under observation'}`,
          status: 'Observation',
          date: openH ? (openH.checkup_date || openH.date || '').slice(0, 10) : undefined,
          priority: 5,
          route: { tab: 'health_vet', subTab: 'health_records' },
        });
      } else if (rawStatus === 'Pregnant' || confirmedPregnantTags.has(tag)) {
        const br = data.breeding.find(
          b => normalizeTag(b.female_id) === tag && b.status !== 'Delivered' && b.status !== 'Failed'
        );
        addToBucket('Pregnant', {
          tag,
          primary: `${tag}${g.name ? ` — ${g.name}` : ''}`,
          secondary: `${g.breed}${br?.expected_birth ? ` • Due ${br.expected_birth}` : ' • Confirmed pregnant'}`,
          status: 'Pregnant',
          date: br?.expected_birth,
          priority: 6,
          route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
        });
      } else {
        addToBucket('Active', {
          tag,
          primary: `${tag}${g.name ? ` — ${g.name}` : ''}`,
          secondary: `${g.breed} • ${g.gender}${g.group ? ` • Group ${g.group}` : ''}${g.weight_kg ? ` • ${g.weight_kg} kg` : ''}`,
          status: 'Active',
          priority: 7,
          route: { tab: 'records', subTab: 'goats' },
        });
      }
    });

    // Include sales/mortalities entries for tags not in goats registry (Quarantine strictly mirrors Quarantine List)

    data.sales.forEach(s => {
      const tag = normalizeTag(s.goat_id);
      if (tag && !assignedTags.has(tag)) {
        assignedTags.add(tag);
        addToBucket('Sold', {
          tag,
          primary: `Goat ${tag}`,
          secondary: `Buyer: ${s.buyer_name} (${formatCurrency(s.price)})`,
          status: 'Sold',
          date: s.sale_date,
          priority: 9,
          route: { tab: 'reports', subTab: 'sales' },
        });
      }
    });

    data.mortalities.forEach(m => {
      const tag = normalizeTag(m.goat_id);
      if (tag && !assignedTags.has(tag)) {
        assignedTags.add(tag);
        addToBucket('Dead / Deceased', {
          tag,
          primary: `Goat ${tag}`,
          secondary: `Cause: ${m.death_cause}`,
          status: 'Dead',
          date: m.death_date,
          priority: 10,
          route: { tab: 'health_vet', subTab: 'mortality' },
        });
      }
    });

    // Include Kids Registry statuses not already in goats registry
    data.kidGrowthRecords.forEach(k => {
      const tag = normalizeTag(k.kid_tag);
      if (!tag || assignedTags.has(tag)) return;
      assignedTags.add(tag);
      if (k.status === 'Nursing') {
        addToBucket('Nursing (Kids)', {
          tag,
          primary: `Kid ${tag} (${k.breed})`,
          secondary: `Dam: ${k.dam_tag || '—'} • Born ${k.dob}`,
          status: 'Nursing',
          date: k.dob,
          priority: 7,
          route: { tab: 'records', subTab: 'kids' },
        });
      } else if (k.status === 'Weaned' || k.status === 'Retained') {
        addToBucket('Weaned (Kids)', {
          tag,
          primary: `Kid ${tag} (${k.breed})`,
          secondary: `Dam: ${k.dam_tag || '—'} • Born ${k.dob}`,
          status: k.status,
          date: k.dob,
          priority: 7,
          route: { tab: 'records', subTab: 'kids' },
        });
      } else if (k.status === 'Sold') {
        addToBucket('Sold', {
          tag,
          primary: `Kid ${tag} (${k.breed})`,
          secondary: `Kids Registry • Dam: ${k.dam_tag || '—'}`,
          status: 'Sold',
          date: k.dob,
          priority: 9,
          route: { tab: 'records', subTab: 'kids' },
        });
      } else if (k.status === 'Dead') {
        addToBucket('Dead / Deceased', {
          tag,
          primary: `Kid ${tag} (${k.breed})`,
          secondary: `Kids Registry • Dam: ${k.dam_tag || '—'}`,
          status: 'Dead',
          date: k.dob,
          priority: 10,
          route: { tab: 'records', subTab: 'kids' },
        });
      }
    });

    const orderedStatusNames = [
      'Active',
      'Pregnant',
      'Under Treatment',
      'Quarantine',
      'Observation',
      'Critical',
      'Awaiting Vet',
      'Nursing (Kids)',
      'Weaned (Kids)',
      'Sold',
      'Dead / Deceased',
      'Culled',
    ];

    const groupedRows: QuestionGroupRow[] = orderedStatusNames
      .filter(name => (buckets.get(name)?.length || 0) > 0)
      .map(name => {
        const items = buckets.get(name) || [];
        return {
          group: name,
          count: items.length,
          extra: items
            .slice(0, 4)
            .map(i => i.tag)
            .join(', ') + (items.length > 4 ? ` +${items.length - 4} more` : ''),
        };
      });

    const allEntries = Array.from(buckets.values())
      .flat()
      .sort((a, b) => a.priority - b.priority || a.tag.localeCompare(b.tag));

    const activeCount = buckets.get('Active')?.length || 0;
    const pregnantCount = buckets.get('Pregnant')?.length || 0;
    const attentionCount =
      (buckets.get('Critical')?.length || 0) +
      (buckets.get('Awaiting Vet')?.length || 0) +
      (buckets.get('Under Treatment')?.length || 0) +
      (buckets.get('Quarantine')?.length || 0) +
      (buckets.get('Observation')?.length || 0);
    const kidsCount = (buckets.get('Nursing (Kids)')?.length || 0) + (buckets.get('Weaned (Kids)')?.length || 0);
    const soldCount = buckets.get('Sold')?.length || 0;
    const deadCount = buckets.get('Dead / Deceased')?.length || 0;
    const livingTotal = activeCount + pregnantCount + attentionCount + kidsCount;
    const totalAll = allEntries.length;

    const statusBriefing: string[] = [
      `Total tracked animals across all statuses: ${totalAll} (${livingTotal} currently on farm, ${soldCount} sold, ${deadCount} deceased${(buckets.get('Culled')?.length || 0) > 0 ? `, ${buckets.get('Culled')!.length} culled` : ''}).`,
      ...groupedRows.map(r => `${r.group}: ${r.count} (${r.extra})`),
    ];

    const attentionPct = livingTotal > 0 ? Math.round((attentionCount / livingTotal) * 100) : 0;
    const statusAdvice =
      (buckets.get('Critical')?.length || 0) > 0 || (buckets.get('Awaiting Vet')?.length || 0) > 0
        ? `Immediate clinical priority: ${pluralize((buckets.get('Critical')?.length || 0) + (buckets.get('Awaiting Vet')?.length || 0), 'animal')} are Critical or Awaiting Vet, with ${attentionCount} total needing medical/isolation care (${attentionPct}% of living herd). Dispatch the Vet first before routine herd work.`
        : attentionCount > 0
        ? `${pluralize(attentionCount, 'animal')} (${attentionPct}% of your living herd) are currently in Quarantine, Under Treatment, or Observation. Ask about any status (e.g., "animals under treatment" or "animals on quarantine") to review individual follow-ups and draft Vet tasks.`
        : deadCount > 0 && livingTotal > 0 && deadCount / (livingTotal + deadCount) > 0.08
        ? `Your living herd currently has zero active medical or quarantine cases, but historical mortality stands at ${deadCount} animals. Review mortality causes to make sure preventive vaccinations remain up to date.`
        : `Herd health looks strong: ${activeCount} Active, ${pregnantCount} Pregnant, and ${kidsCount} nursery kids with zero animals in Quarantine or Under Treatment. Keep routine vaccinations and weigh-ins on schedule.`;

    // Silence unused helper warning if needed
    void soldOrDeadSet;
    void goatByNormTag;

    return {
      query,
      headline: `All Animal Statuses (${totalAll} total across ${groupedRows.length} statuses)`,
      summary: `${livingTotal} living on farm (${activeCount} active, ${pregnantCount} pregnant, ${attentionCount} care/quarantine, ${kidsCount} kids) • ${soldCount} sold • ${deadCount} deceased.`,
      conversationalText: `Across all farm statuses, you have ${livingTotal} living animals on the farm (${activeCount} active, ${pregnantCount} pregnant, ${attentionCount} in care/quarantine, ${kidsCount} nursery kids), plus ${soldCount} sold and ${deadCount} deceased.`,
      briefing: statusBriefing,
      recommendation: statusAdvice,
      appliedFilters: {
        domain: 'Herd Status Breakdown',
        dateRangeLabel: 'All saved records (current status)',
        filters: ['All animal statuses (living + exited)'],
        matchedCount: totalAll,
      },
      metrics: [
        { label: 'Living On Farm', value: String(livingTotal) },
        { label: 'Care / Quarantine', value: String(attentionCount) },
        { label: 'Sold', value: String(soldCount) },
        { label: 'Dead / Deceased', value: String(deadCount) },
      ],
      groupedRows,
      records: allEntries.slice(0, 60).map(e => ({
        id: `status-${e.status}-${e.tag}`,
        primary: e.primary,
        secondary: e.secondary,
        date: e.date,
        status: e.status,
        goatTag: e.tag,
        route: e.route,
      })),
      route: { tab: 'records', subTab: 'goats' },
    };
  }

  // =========================================================================
  // 0.6. ANIMAL SEARCH BY WEIGHT & AGE (Adults, Kids, Pregnant, Males/Females, All)
  // =========================================================================
  {
    type NumericFilter =
      | { op: 'gte'; value: number; label: string }
      | { op: 'lte'; value: number; label: string }
      | { op: 'between'; min: number; max: number; label: string }
      | { op: 'eq'; value: number; label: string };

    const ageUnitToDays = (n: number, unit: string): number => {
      const u = unit.toLowerCase();
      if (u.startsWith('yr') || u.startsWith('year')) return n * 365.25;
      if (u.startsWith('mo') || u.startsWith('month')) return n * 30.44;
      if (u.startsWith('wk') || u.startsWith('week')) return n * 7;
      return n;
    };

    const normalizeAgeUnitLabel = (n: number, unit: string): string => {
      const u = unit.toLowerCase();
      if (u.startsWith('yr') || u.startsWith('year')) return `${n} ${n === 1 ? 'year' : 'years'}`;
      if (u.startsWith('mo') || u.startsWith('month')) return `${n} ${n === 1 ? 'month' : 'months'}`;
      if (u.startsWith('wk') || u.startsWith('week')) return `${n} ${n === 1 ? 'week' : 'weeks'}`;
      return `${n} ${n === 1 ? 'day' : 'days'}`;
    };

    const formatAgeDays = (days: number): string => {
      if (days < 0) return '0 days';
      if (days < 60) return `${Math.round(days)} days`;
      const months = Math.floor(days / 30.44);
      if (months < 12) return `${months} ${months === 1 ? 'mo' : 'mos'}`;
      const yrs = Math.floor(months / 12);
      const remMos = months % 12;
      return remMos > 0 ? `${yrs} ${yrs === 1 ? 'yr' : 'yrs'} ${remMos} ${remMos === 1 ? 'mo' : 'mos'}` : `${yrs} ${yrs === 1 ? 'yr' : 'yrs'}`;
    };

    // Parse AGE filter (using date-stripped query so "last 2 weeks" or "past 3 months" never triggers age filter)
    let ageFilter: NumericFilter | null = null;
    const ageUnitPat = '(years?|yrs?|months?|mos?|weeks?|wks?|days?)';
    const ageBetweenRe = new RegExp(`\\b(?:between\\s+)?(\\d+(?:\\.\\d+)?)\\s*(?:to|and|-)\\s*(\\d+(?:\\.\\d+)?)\\s*${ageUnitPat}\\b`, 'i');
    const ageBetweenM = qNoDatesLower.match(ageBetweenRe);
    if (ageBetweenM) {
      const a1 = parseFloat(ageBetweenM[1]);
      const a2 = parseFloat(ageBetweenM[2]);
      const u = ageBetweenM[3];
      const d1 = ageUnitToDays(Math.min(a1, a2), u);
      const d2 = ageUnitToDays(Math.max(a1, a2), u);
      ageFilter = { op: 'between', min: d1, max: d2, label: `${Math.min(a1, a2)}–${normalizeAgeUnitLabel(Math.max(a1, a2), u)}` };
    } else {
      const ageGteBefore = qNoDatesLower.match(
        new RegExp(`\\b(?:older\\s+than|above|over|more\\s+than|greater\\s+than|at\\s+least|aged?\\s+above|aged?\\s+over|>=)\\s*(\\d+(?:\\.\\d+)?)\\s*${ageUnitPat}\\b`, 'i')
      );
      const ageGteAfter = qNoDatesLower.match(
        new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${ageUnitPat}\\s*(?:old\\s*)?(?:and\\s+above|or\\s+above|and\\s+older|or\\s+older|or\\s+more|\\+|plus)`, 'i')
      );
      const ageLteBefore = qNoDatesLower.match(
        new RegExp(`\\b(?:younger\\s+than|below|under|less\\s+than|at\\s+most|aged?\\s+below|aged?\\s+under|<=)\\s*(\\d+(?:\\.\\d+)?)\\s*${ageUnitPat}\\b`, 'i')
      );
      const ageLteAfter = qNoDatesLower.match(
        new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${ageUnitPat}\\s*(?:old\\s*)?(?:and\\s+below|or\\s+below|and\\s+younger|or\\s+younger|or\\s+less)`, 'i')
      );
      const ageExact = qNoDatesLower.match(
        new RegExp(`(?:\\b(?:age|aged)(?:\\s+of)?\\s+(\\d+(?:\\.\\d+)?)\\s*${ageUnitPat}\\b|\\b(\\d+(?:\\.\\d+)?)\\s*${ageUnitPat}\\s+old\\b)`, 'i')
      );

      if (ageGteBefore) {
        const n = parseFloat(ageGteBefore[1]);
        ageFilter = { op: 'gte', value: ageUnitToDays(n, ageGteBefore[2]), label: `>= ${normalizeAgeUnitLabel(n, ageGteBefore[2])}` };
      } else if (ageGteAfter) {
        const n = parseFloat(ageGteAfter[1]);
        ageFilter = { op: 'gte', value: ageUnitToDays(n, ageGteAfter[2]), label: `>= ${normalizeAgeUnitLabel(n, ageGteAfter[2])}` };
      } else if (ageLteBefore) {
        const n = parseFloat(ageLteBefore[1]);
        ageFilter = { op: 'lte', value: ageUnitToDays(n, ageLteBefore[2]), label: `<= ${normalizeAgeUnitLabel(n, ageLteBefore[2])}` };
      } else if (ageLteAfter) {
        const n = parseFloat(ageLteAfter[1]);
        ageFilter = { op: 'lte', value: ageUnitToDays(n, ageLteAfter[2]), label: `<= ${normalizeAgeUnitLabel(n, ageLteAfter[2])}` };
      } else if (ageExact) {
        const n = parseFloat(ageExact[1] || ageExact[3]);
        const u = ageExact[2] || ageExact[4];
        const days = ageUnitToDays(n, u);
        const tol = Math.max(15, days * 0.2);
        ageFilter = { op: 'between', min: Math.max(0, days - tol), max: days + tol, label: `~${normalizeAgeUnitLabel(n, u)}` };
      }
    }

    // Parse WEIGHT filter (strip age & date phrases first so date/age numbers don't bleed into weight numbers!)
    const qNoAge = qNoDatesLower.replace(
      new RegExp(`\\b(?:between\\s+)?\\d+(?:\\.\\d+)?(?:\\s*(?:to|and|-)\\s*\\d+(?:\\.\\d+)?)?\\s*${ageUnitPat}(?:\\s+old)?`, 'gi'),
      ' '
    );
    const hasWeightWord = /\b(weight|weights|weigh|weighs|weighing|kg|kgs|kilo|kilos|kilogram|kilograms|heavy|heaviest|light|lightest|underweight)\b/.test(
      qNoAge
    );

    let weightFilter: NumericFilter | null = null;
    const wtBetween = qNoAge.match(
      /\b(?:between\s+)?(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilos?)?\s*(?:to|and|-)\s*(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilos?|kilograms?)\b/i
    ) || (hasWeightWord
      ? qNoAge.match(/\b(?:between\s+)(\d+(?:\.\d+)?)\s*(?:to|and|-)\s*(\d+(?:\.\d+)?)\b/i)
      : null);

    if (wtBetween) {
      const w1 = parseFloat(wtBetween[1]);
      const w2 = parseFloat(wtBetween[2]);
      weightFilter = { op: 'between', min: Math.min(w1, w2), max: Math.max(w1, w2), label: `${Math.min(w1, w2)}–${Math.max(w1, w2)} kg` };
    } else {
      const wtGteAfter = qNoAge.match(
        /(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilos?|kilograms?)?\s*(?:and\s+above|or\s+above|and\s+over|or\s+more|\+|plus)\b/i
      );
      const wtGteBefore = qNoAge.match(
        /\b(?:above|over|more\s+than|greater\s+than|at\s+least|minimum|min|>=|=>)\s*(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilos?|kilograms?)\b/i
      ) || (hasWeightWord
        ? qNoAge.match(/\b(?:above|over|more\s+than|greater\s+than|at\s+least|minimum|min|>=|=>)\s*(\d+(?:\.\d+)?)\b/i)
        : null);
      const wtLteAfter = qNoAge.match(
        /(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilos?|kilograms?)?\s*(?:and\s+below|or\s+below|and\s+under|or\s+less)\b/i
      );
      const wtLteBefore = qNoAge.match(
        /\b(?:below|under|less\s+than|at\s+most|maximum|max|<=)\s*(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilos?|kilograms?)\b/i
      ) || (hasWeightWord
        ? qNoAge.match(/\b(?:below|under|less\s+than|at\s+most|maximum|max|<=)\s*(\d+(?:\.\d+)?)\b/i)
        : null);
      const wtExact = qNoAge.match(
        /(?:\b(?:weight|weighs?|weighing)(?:\s+of|\s+around|\s+about)?\s+(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilos?|kilograms?)?\b|\b(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilos?|kilograms?)\b)/i
      );

      if (wtGteAfter && (hasWeightWord || /kg|kilo/i.test(wtGteAfter[0]) || !ageFilter)) {
        const n = parseFloat(wtGteAfter[1]);
        weightFilter = { op: 'gte', value: n, label: `>= ${n} kg` };
      } else if (wtGteBefore) {
        const n = parseFloat(wtGteBefore[1]);
        weightFilter = { op: 'gte', value: n, label: `>= ${n} kg` };
      } else if (wtLteAfter && (hasWeightWord || /kg|kilo/i.test(wtLteAfter[0]) || !ageFilter)) {
        const n = parseFloat(wtLteAfter[1]);
        weightFilter = { op: 'lte', value: n, label: `<= ${n} kg` };
      } else if (wtLteBefore) {
        const n = parseFloat(wtLteBefore[1]);
        weightFilter = { op: 'lte', value: n, label: `<= ${n} kg` };
      } else if (wtExact && hasWeightWord) {
        const n = parseFloat(wtExact[1] || wtExact[2]);
        weightFilter = { op: 'eq', value: n, label: `~${n} kg (±1 kg)` };
      }
    }

    const asksHeaviest = /\b(heaviest|highest\s+weight|top\s+weight|largest\s+weight)\b/.test(qLower);
    const asksLightest = /\b(lightest|lowest\s+weight|smallest\s+weight|underweight)\b/.test(qLower);
    const asksOldest = /\b(oldest|eldest|highest\s+age)\b/.test(qLower);
    const asksYoungest = /\b(youngest|newest\s+born|lowest\s+age)\b/.test(qLower);

    const isStockOrFinanceQuestion = /\b(stock|inventory|feed|fodder|medication|medicine|salt|expense|expenses|cost|costs|spend|spent|sale|sales|sold|revenue|price|milk|liter|litre|task|tasks|staff|vet\s+report|dead|death|deaths|mortality|mortalities|deceased|died|quarantine|report|reports)\b/.test(
      qLower
    );

    const hasWeightOrAgeIntent =
      !mentionedAnimal &&
      !mentionedWorker &&
      !isStockOrFinanceQuestion &&
      (Boolean(weightFilter) || Boolean(ageFilter) || asksHeaviest || asksLightest || asksOldest || asksYoungest);

    if (hasWeightOrAgeIntent) {
      // Build unified living animal pool (Herd Registry + Kids Nursery, deduplicated by tag)
      const confirmedPregnantTags = new Set(
        data.breeding
          .filter(b => b.conception_status === 'Confirmed' && b.status !== 'Delivered' && b.status !== 'Failed')
          .map(b => normalizeTag(b.female_id))
      );
      const soldOrDeadIds = getSoldOrDeadIdentifiers(data.goats, data.sales, data.mortalities);

      type UnifiedAnimalProfile = {
        id: string;
        tag: string;
        name?: string;
        breed: string;
        gender: 'Male' | 'Female' | string;
        status: string;
        isKid: boolean;
        isPregnant: boolean;
        group?: string;
        dob?: string;
        ageDays: number | null;
        weightKg: number | null;
        weightSource?: string;
        source: 'Herd Registry' | 'Kids Nursery';
        route: { tab: AppView; subTab?: string };
      };

      const animalPool = new Map<string, UnifiedAnimalProfile>();

      // Helper to resolve latest weight from GoatRecord
      const getGoatLatestWeight = (g: GoatRecord): { kg: number | null; source?: string } => {
        if (g.weight_logs && g.weight_logs.length > 0) {
          const sortedLogs = [...g.weight_logs]
            .filter(l => Number(l.weight_kg) > 0)
            .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          if (sortedLogs.length > 0) {
            return { kg: Number(sortedLogs[0].weight_kg), source: `weighed ${sortedLogs[0].date}` };
          }
        }
        if (g.weight_kg && Number(g.weight_kg) > 0) {
          return { kg: Number(g.weight_kg), source: 'registry weight' };
        }
        return { kg: null };
      };

      // 1. Living goats from Herd Registry
      data.goats.forEach(g => {
        if (isGoatStatusExited(g.status, g.death_date) || isIdentifierSoldOrDead(g.tag_number, soldOrDeadIds)) return;
        const tag = normalizeTag(g.tag_number);
        if (!tag) return;
        const ageDays = g.dob && /^\d{4}-\d{2}-\d{2}/.test(g.dob) ? Math.max(0, diffDays(todayStr, g.dob.slice(0, 10))) : null;
        const { kg, source } = getGoatLatestWeight(g);
        const isPregnant = g.status === 'Pregnant' || confirmedPregnantTags.has(tag);
        const isKid = ageDays !== null && ageDays < 180;
        animalPool.set(tag, {
          id: `wa-g-${g.id}`,
          tag,
          name: g.name,
          breed: g.breed || 'Goat',
          gender: g.gender || 'Unknown',
          status: isPregnant ? 'Pregnant' : g.status || 'Active',
          isKid,
          isPregnant,
          group: g.group ? String(g.group) : undefined,
          dob: g.dob,
          ageDays,
          weightKg: kg,
          weightSource: source,
          source: 'Herd Registry',
          route: { tab: 'records', subTab: 'goats' },
        });
      });

      // 2. Living kids from Kids Nursery (merge/enrich if tag already exists, or add)
      data.kidGrowthRecords.forEach(k => {
        if (k.status === 'Sold' || k.status === 'Dead') return;
        const tag = normalizeTag(k.kid_tag);
        if (!tag) return;
        const kidWeight =
          Number(k.weaning_weight_kg) > 0
            ? { kg: Number(k.weaning_weight_kg), source: 'weaning wt' }
            : Number(k.thirty_day_weight_kg) > 0
            ? { kg: Number(k.thirty_day_weight_kg), source: '30-day wt' }
            : Number(k.birth_weight_kg) > 0
            ? { kg: Number(k.birth_weight_kg), source: 'birth wt' }
            : { kg: null };
        const ageDays = k.dob && /^\d{4}-\d{2}-\d{2}/.test(k.dob) ? Math.max(0, diffDays(todayStr, k.dob.slice(0, 10))) : null;

        const existing = animalPool.get(tag);
        if (existing) {
          existing.isKid = true;
          if (existing.weightKg === null && kidWeight.kg !== null) {
            existing.weightKg = kidWeight.kg;
            existing.weightSource = kidWeight.source;
          }
          if (existing.ageDays === null && ageDays !== null) {
            existing.ageDays = ageDays;
            existing.dob = k.dob;
          }
        } else {
          animalPool.set(tag, {
            id: `wa-k-${k.id}`,
            tag,
            name: k.kid_name,
            breed: k.breed || 'Kid',
            gender: k.gender || 'Unknown',
            status: k.status || 'Nursing',
            isKid: true,
            isPregnant: false,
            dob: k.dob,
            ageDays,
            weightKg: kidWeight.kg,
            weightSource: kidWeight.source,
            source: 'Kids Nursery',
            route: { tab: 'records', subTab: 'kids' },
          });
        }
      });

      let scoped = Array.from(animalPool.values());
      const filters: string[] = [];
      let scopeLabel = 'living animals (adults & kids)';

      // Apply animal segment/scope filters
      if (/\b(pregnant|pregnancy)\b/.test(qLower)) {
        scoped = scoped.filter(a => a.isPregnant);
        filters.push('Segment = Pregnant Does');
        scopeLabel = 'pregnant does';
      } else if (/\b(nursing)\b/.test(qLower)) {
        scoped = scoped.filter(a => a.status === 'Nursing');
        filters.push('Segment = Nursing Kids');
        scopeLabel = 'nursing kids';
      } else if (/\b(weaned)\b/.test(qLower)) {
        scoped = scoped.filter(a => a.status === 'Weaned');
        filters.push('Segment = Weaned Kids');
        scopeLabel = 'weaned kids';
      } else if (/\b(kid|kids|nursery)\b/.test(qLower)) {
        scoped = scoped.filter(a => a.isKid || a.source === 'Kids Nursery');
        filters.push('Segment = Kids');
        scopeLabel = 'kids';
      } else if (/\b(adult|adults|mature)\b/.test(qLower)) {
        scoped = scoped.filter(a => !a.isKid && a.source === 'Herd Registry');
        filters.push('Segment = Adults');
        scopeLabel = 'adult goats';
      }

      if (/\b(female|females|doe|does)\b/.test(qLower)) {
        scoped = scoped.filter(a => a.gender === 'Female');
        filters.push('Gender = Female');
      } else if (/\b(male|males|buck|bucks)\b/.test(qLower)) {
        scoped = scoped.filter(a => a.gender === 'Male');
        filters.push('Gender = Male');
      }

      if (/\b(active|healthy)\b/.test(qLower)) {
        scoped = scoped.filter(a => a.status === 'Active');
        filters.push('Status = Active');
      } else if (/\b(quarantine)\b/.test(qLower)) {
        scoped = scoped.filter(a => a.status === 'Quarantine');
        filters.push('Status = Quarantine');
      } else if (/\b(under\s+treatment|sick)\b/.test(qLower)) {
        scoped = scoped.filter(a => a.status === 'Under Treatment' || a.status === 'Critical' || a.status === 'Observation');
        filters.push('Status = Under Treatment / Sick');
      }

      const missingWeightCount = scoped.filter(a => a.weightKg === null).length;
      const missingDobCount = scoped.filter(a => a.ageDays === null).length;

      const matchesNumeric = (val: number | null, f: NumericFilter): boolean => {
        if (val === null) return false;
        if (f.op === 'gte') return val >= f.value;
        if (f.op === 'lte') return val <= f.value;
        if (f.op === 'between') return val >= f.min && val <= f.max;
        if (f.op === 'eq') return Math.abs(val - f.value) <= 1;
        return true;
      };

      let matched = [...scoped];
      if (weightFilter) {
        matched = matched.filter(a => matchesNumeric(a.weightKg, weightFilter!));
        filters.push(`Weight ${weightFilter.label}`);
      } else if (asksHeaviest || asksLightest) {
        matched = matched.filter(a => a.weightKg !== null);
        filters.push(asksHeaviest ? 'Sorted by Weight (Heaviest first)' : 'Sorted by Weight (Lightest first)');
      }

      if (ageFilter) {
        matched = matched.filter(a => matchesNumeric(a.ageDays, ageFilter!));
        filters.push(`Age ${ageFilter.label}`);
      } else if (asksOldest || asksYoungest) {
        matched = matched.filter(a => a.ageDays !== null);
        filters.push(asksOldest ? 'Sorted by Age (Oldest first)' : 'Sorted by Age (Youngest first)');
      }

      // Sort cleanly by primary metric
      if (asksLightest || weightFilter?.op === 'lte') {
        matched.sort((a, b) => (a.weightKg ?? 9999) - (b.weightKg ?? 9999));
      } else if (asksHeaviest || weightFilter) {
        matched.sort((a, b) => (b.weightKg ?? -1) - (a.weightKg ?? -1));
      } else if (asksYoungest || ageFilter?.op === 'lte') {
        matched.sort((a, b) => (a.ageDays ?? 99999) - (b.ageDays ?? 99999));
      } else {
        matched.sort((a, b) => (b.ageDays ?? -1) - (a.ageDays ?? -1));
      }

      // Build life-stage / status breakdown
      const stageCounts = new Map<string, { count: number; wSum: number; wCount: number }>();
      matched.forEach(a => {
        const bucket = a.isPregnant
          ? 'Pregnant Does'
          : a.isKid || a.source === 'Kids Nursery'
          ? `Kids (${a.status})`
          : a.status === 'Active'
          ? `Adult ${a.gender === 'Male' ? 'Bucks' : a.gender === 'Female' ? 'Does' : 'Goats'}`
          : `Adults (${a.status})`;
        const cur = stageCounts.get(bucket) || { count: 0, wSum: 0, wCount: 0 };
        cur.count += 1;
        if (a.weightKg !== null) {
          cur.wSum += a.weightKg;
          cur.wCount += 1;
        }
        stageCounts.set(bucket, cur);
      });

      const groupedRows: QuestionGroupRow[] | undefined =
        stageCounts.size > 0
          ? Array.from(stageCounts.entries())
              .map(([group, v]) => ({
                group,
                count: v.count,
                average: v.wCount > 0 ? `${(v.wSum / v.wCount).toFixed(1)} kg avg` : undefined,
              }))
              .sort((a, b) => b.count - a.count)
          : undefined;

      const validWeights = matched.map(a => a.weightKg).filter((w): w is number => w !== null);
      const avgWt = validWeights.length > 0 ? validWeights.reduce((s, x) => s + x, 0) / validWeights.length : 0;
      const validAges = matched.map(a => a.ageDays).filter((d): d is number => d !== null);
      const avgAgeDays = validAges.length > 0 ? validAges.reduce((s, x) => s + x, 0) / validAges.length : null;

      const criteriaLabelParts: string[] = [];
      if (weightFilter) criteriaLabelParts.push(`weight ${weightFilter.label}`);
      else if (asksHeaviest) criteriaLabelParts.push('heaviest first');
      else if (asksLightest) criteriaLabelParts.push('lightest first');
      if (ageFilter) criteriaLabelParts.push(`age ${ageFilter.label}`);
      else if (asksOldest) criteriaLabelParts.push('oldest first');
      else if (asksYoungest) criteriaLabelParts.push('youngest first');
      const criteriaText = criteriaLabelParts.join(' & ');

      const briefingLines: string[] = [];
      if (matched.length === 0) {
        briefingLines.push(`No ${scopeLabel} matched ${criteriaText} out of ${scoped.length} evaluated.`);
      } else {
        briefingLines.push(
          `Found ${pluralize(matched.length, 'animal')} matching ${criteriaText} across ${scopeLabel} (out of ${scoped.length} total).`
        );
        if (groupedRows && groupedRows.length > 0) {
          briefingLines.push(`Breakdown: ${groupedRows.map(g => `${g.group}: ${g.count}`).join(', ')}.`);
        }
        matched.slice(0, 5).forEach(a => {
          briefingLines.push(
            `${a.tag}${a.name ? ` (${a.name})` : ''} — ${a.breed} ${a.gender} (${a.status})${a.weightKg !== null ? `, ${a.weightKg} kg` : ''}${a.ageDays !== null ? `, age ${formatAgeDays(a.ageDays)}` : ''}.`
          );
        });
      }
      if (weightFilter && missingWeightCount > 0) {
        briefingLines.push(`Note: ${pluralize(missingWeightCount, 'animal')} had no recorded weight and were excluded from the weight comparison.`);
      }
      if (ageFilter && missingDobCount > 0) {
        briefingLines.push(`Note: ${pluralize(missingDobCount, 'animal')} had no date of birth on record and were excluded from the age comparison.`);
      }

      // Tailored actionable farm advice
      const kidsMatched = matched.filter(a => a.isKid || a.source === 'Kids Nursery').length;
      const pregnantMatched = matched.filter(a => a.isPregnant).length;
      const malesMatched = matched.filter(a => a.gender === 'Male' && !a.isKid).length;
      let advice = '';
      if (matched.length === 0) {
        advice =
          (weightFilter && missingWeightCount > 0) || (ageFilter && missingDobCount > 0)
            ? `No animals matched ${criteriaText}, but ${weightFilter ? missingWeightCount : missingDobCount} animals are missing ${weightFilter ? 'weight logs' : 'birth dates'}. Update those records so every animal is accurately tracked.`
            : `No ${scopeLabel} currently meet ${criteriaText}. Try adjusting the threshold or reviewing your herd's nutrition and growth logs.`;
      } else if (weightFilter && weightFilter.op === 'gte' && weightFilter.value >= 25) {
        advice =
          malesMatched > 0
            ? `${pluralize(matched.length, 'animal')} meet ${weightFilter.label}, including ${pluralize(malesMatched, 'adult buck')}${pregnantMatched > 0 ? ` and ${pluralize(pregnantMatched, 'pregnant doe')}` : ''}. Surplus bucks above ${weightFilter.value} kg are strong market-ready candidates — verify drug withdrawal clearance before selling.`
            : `${pluralize(matched.length, 'animal')} weigh ${weightFilter.label}${pregnantMatched > 0 ? ` (${pregnantMatched} pregnant)` : ''}. Use these weights to calibrate accurate dewormer/antibiotic dosages and avoid under-dosing.`;
      } else if (weightFilter && weightFilter.op === 'lte') {
        advice =
          kidsMatched > 0
            ? `${pluralize(matched.length, 'animal')} fall within ${weightFilter.label} (${kidsMatched} kids). Check body condition, run fecal/deworming checks, and provide creep feed or mineral supplementation to accelerate daily weight gain.`
            : `${pluralize(matched.length, 'animal')} weigh ${weightFilter.label}. Inspect low-weight adults for internal parasites, dental wear, or feed competition at the trough.`;
      } else if (ageFilter && ageFilter.op === 'gte' && ageFilter.value >= 180) {
        advice = `${pluralize(matched.length, 'animal')} meet ${ageFilter.label}. Confirm vaccination boosters are current, review breeding readiness for young does (typically 8–12 months & >= 25–30 kg), and evaluate older stock (> 5 years) for culling or extra nutrition.`;
      } else if (ageFilter && ageFilter.op === 'lte') {
        advice = `${pluralize(matched.length, 'young animal')} match ${ageFilter.label}. Keep bi-weekly weigh-ins active, monitor weaning readiness around 3–4 months (or 12–15 kg), and separate young bucklings before 4 months to prevent unplanned mating.`;
      } else if (weightFilter && missingWeightCount > 0) {
        advice = `Matched ${pluralize(matched.length, 'animal')} for ${criteriaText} (avg ${avgWt.toFixed(1)} kg). ${pluralize(missingWeightCount, 'other animal')} are still missing weight logs — schedule a weigh-in to keep herd dosing and market readiness accurate.`;
      } else {
        advice = `Matched ${pluralize(matched.length, 'animal')} for ${criteriaText}${avgWt > 0 ? ` (avg weight ${avgWt.toFixed(1)} kg)` : ''}${avgAgeDays !== null ? ` (avg age ${formatAgeDays(avgAgeDays)})` : ''}. Use this list to group animals for targeted feeding, dosing, weaning, or sales selection.`;
      }

      return {
        query,
        headline: `${pluralize(matched.length, 'animal')} matching ${criteriaText}`,
        summary: `${scopeLabel} • ${avgWt > 0 ? `Avg weight ${avgWt.toFixed(1)} kg` : 'No weight data'}${avgAgeDays !== null ? ` • Avg age ${formatAgeDays(avgAgeDays)}` : ''}.`,
        conversationalText:
          matched.length === 0
            ? `I found 0 ${scopeLabel} matching ${criteriaText}.${weightFilter && missingWeightCount > 0 ? ` (${missingWeightCount} animals have no weight recorded yet.)` : ''}`
            : `I found ${pluralize(matched.length, 'animal')} (${scopeLabel}) matching ${criteriaText}${avgWt > 0 ? `, averaging ${avgWt.toFixed(1)} kg` : ''}${avgAgeDays !== null ? ` and ${formatAgeDays(avgAgeDays)} old` : ''}.`,
        briefing: briefingLines,
        recommendation: advice,
        appliedFilters: {
          domain: 'Herd Weight & Age Search',
          dateRangeLabel: 'Current living herd & kids',
          filters: filters.length > 0 ? filters : [`Criteria = ${criteriaText}`],
          matchedCount: matched.length,
        },
        metrics: [
          { label: 'Matched Animals', value: String(matched.length) },
          { label: 'Avg Weight', value: avgWt > 0 ? `${avgWt.toFixed(1)} kg` : '—' },
          { label: 'Avg Age', value: avgAgeDays !== null ? formatAgeDays(avgAgeDays) : '—' },
          {
            label: weightFilter ? 'Missing Weight' : 'Missing DOB',
            value: String(weightFilter ? missingWeightCount : missingDobCount),
          },
        ],
        groupedRows,
        records: matched.slice(0, 60).map(a => ({
          id: a.id,
          primary: `${a.tag}${a.name ? ` — ${a.name}` : ''}`,
          secondary: `${a.breed} • ${a.gender}${a.group ? ` • Group ${a.group}` : ''} • ${a.source}${a.ageDays !== null ? ` • Age: ${formatAgeDays(a.ageDays)}` : ''}`,
          value: a.weightKg !== null ? `${a.weightKg} kg` : a.ageDays !== null ? formatAgeDays(a.ageDays) : undefined,
          date: a.dob,
          status: a.status,
          goatTag: a.tag,
          route: a.route,
        })),
        route: { tab: 'records', subTab: 'goats' },
      };
    }
  }

  // =========================================================================
  // 1. UPCOMING KIDDING / PREGNANCY / BREEDING (Shares exact built-in rule!)
  // =========================================================================
  if (
    (/\b(upcoming\s+kid|kidding|due\s+doe|expected\s+birth|pregnant|pregnancy|breeding|breedings|mating|matings|gestat|deliver|offspring|sire)\b/.test(qLower) ||
      (Boolean(mentionedAnimal) && /\b(kids?|offspring|mated|mate|dam|sire)\b/.test(qLower))) &&
    !(/\bmilk\b/.test(qLower)) &&
    !(/\b(flushing|conditioning|breeding\s+readiness|bucks?\s+ready\s+for\s+(?:mating|breeding)|ready\s+bucks?|conditioned\s+bucks?)\b/.test(qLower))
  ) {
    const horizon = win.isFuture && win.end ? Math.max(1, diffDays(win.end, todayStr)) : 14;
    const isUpcomingIntent = /\b(upcoming|due|expected|next|soon|prep|overdue)\b/.test(qLower) || qLower === 'kidding' || qLower === 'upcoming kidding';

    if (isUpcomingIntent) {
      const kiddings = getActiveUpcomingAndOverdueKiddings(
        data.breeding,
        data.goats,
        data.farmTasks,
        data.activities,
        data.dailyReports,
        todayStr,
        horizon
      );
      const filtered = mentionedAnimal
        ? kiddings.filter(k => k.doeTag === mentionedAnimal.tag)
        : kiddings;

      const overdueCount = filtered.filter(k => k.isOverdue).length;
      const missingPrepCount = filtered.filter(k => k.penPrepStatus !== 'Complete').length;

      const kiddingBriefing: string[] = [];
      if (filtered.length === 0) {
        kiddingBriefing.push(
          `No active or confirmed does are expected to kid between ${todayStr} and ${addDaysIso(todayStr, horizon)}, and there are no overdue unrecorded deliveries.`
        );
      } else {
        kiddingBriefing.push(
          `There are ${filtered.length} doe(s) expected to kid within the next ${horizon} days${overdueCount > 0 ? `, including ${overdueCount} already past their expected kidding date` : ''}.`
        );
        const topLines = filtered.slice(0, 5).map(k => {
          const timing = k.isOverdue ? `${Math.abs(k.daysUntilDue)} day(s) overdue (expected ${k.expectedBirth})` : `due on ${k.expectedBirth} (in ${k.daysUntilDue} day(s))`;
          return `Doe ${k.doeTag} (× Sire ${k.sireTag}) is ${timing} — maternity pen prep is ${k.penPrepStatus} (${k.penPrepDetail})`;
        });
        kiddingBriefing.push(...topLines);
      }

      return {
        query,
        headline:
          filtered.length > 0
            ? `${filtered.length} doe(s) due for kidding (next ${horizon} days & overdue)`
            : `No does expected to kid within the next ${horizon} days`,
        summary:
          filtered.length > 0
            ? `${overdueCount} overdue • ${missingPrepCount} still needing maternity pen prep completion.`
            : `Checked all active and confirmed breeding records through ${addDaysIso(todayStr, horizon)}.`,
        briefing: kiddingBriefing,
        recommendation:
          overdueCount > 0
            ? `Inspect the ${pluralize(overdueCount, 'overdue doe')} immediately — confirm whether delivery happened silently or needs veterinary assistance, and record the kidding outcome.`
            : missingPrepCount > 0
            ? `${pluralize(missingPrepCount, 'upcoming kidding')} still lack completed maternity pen prep. Clean and bed the maternity pen, stock iodine and clean towels, and assign a prep task now.`
            : filtered.length > 0
            ? `All ${pluralize(filtered.length, 'upcoming kidding')} have maternity pen prep in place. Keep colostrum backup, iodine dip, and vet contact ready as due dates approach.`
            : `No kiddings are due in the next ${horizon} days. Use this window to verify pregnancy confirmations on recently mated does and plan your next breeding cycle.`,
        appliedFilters: {
          domain: 'Breeding & Kidding',
          dateRangeLabel: `Overdue + next ${horizon} days (through ${addDaysIso(todayStr, horizon)})`,
          startDate: todayStr,
          endDate: addDaysIso(todayStr, horizon),
          filters: [
            'Status != Delivered / Failed',
            ...(mentionedAnimal ? [`Doe = ${mentionedAnimal.tag}`] : []),
          ],
          matchedCount: filtered.length,
        },
        metrics: [
          { label: 'Due Does', value: String(filtered.length) },
          { label: 'Overdue', value: String(overdueCount) },
          { label: 'Pen Prep Incomplete', value: String(missingPrepCount) },
        ],
        records: filtered.map(k => ({
          id: k.breedingId,
          primary: `Doe ${k.doeTag} × Sire ${k.sireTag}`,
          secondary: `Pen prep: ${k.penPrepStatus} • ${k.penPrepDetail}`,
          date: k.expectedBirth,
          value: k.isOverdue ? `${Math.abs(k.daysUntilDue)}d overdue` : `In ${k.daysUntilDue}d`,
          status: k.isOverdue ? 'Overdue' : k.penPrepStatus,
          goatTag: k.doeTag,
          route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
        })),
        route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
        draftTask: filtered[0]?.draftTask,
      };
    }

    // Pregnant animals / confirmed pregnant does (merges goats with status='Pregnant' + active confirmed breeding)
    const isPregnantStatusQuery = /\bpregnant|pregnancy\b/.test(qLower) && !mentionedAnimal && !/\bdelivered\b/.test(qLower);
    if (isPregnantStatusQuery) {
      const pregMap = new Map<string, QuestionRecordRow>();
      data.breeding
        .filter(b => b.conception_status === 'Confirmed' && b.status !== 'Delivered' && b.status !== 'Failed')
        .forEach(b => {
          const tag = normalizeTag(b.female_id);
          if (!tag) return;
          const g = data.goats.find(x => normalizeTag(x.tag_number) === tag);
          if (g && isGoatStatusExited(g.status, g.death_date)) return;
          pregMap.set(tag, {
            id: `preg-b-${b.id}`,
            primary: `Doe ${tag}${g?.name ? ` — ${g.name}` : ''}`,
            secondary: `${g ? `${g.breed} • ` : ''}Sire ${normalizeTag(b.male_id)} • Mated ${b.mating_date}`,
            date: b.expected_birth,
            value: b.expected_birth ? `Due ${b.expected_birth}` : undefined,
            status: 'Pregnant',
            goatTag: tag,
            route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
          });
        });
      data.goats
        .filter(g => g.status === 'Pregnant' && !isGoatStatusExited(g.status, g.death_date))
        .forEach(g => {
          const tag = normalizeTag(g.tag_number);
          if (tag && !pregMap.has(tag)) {
            pregMap.set(tag, {
              id: `preg-g-${g.id}`,
              primary: `Doe ${tag}${g.name ? ` — ${g.name}` : ''}`,
              secondary: `${g.breed}${g.group ? ` • Group ${g.group}` : ''} • No breeding due date logged`,
              status: 'Pregnant',
              goatTag: tag,
              route: { tab: 'records', subTab: 'goats' },
            });
          }
        });
      const pregList = Array.from(pregMap.values()).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
      const dueSoon = pregList.filter(p => p.date && p.date <= addDaysIso(todayStr, 14)).length;
      const missingDueDate = pregList.filter(p => !p.date).length;

      return {
        query,
        headline: `${pluralize(pregList.length, 'pregnant animal')} on the farm`,
        summary: `${dueSoon} due within 14 days${missingDueDate > 0 ? ` • ${missingDueDate} missing expected kidding date` : ''}.`,
        conversationalText:
          pregList.length === 0
            ? `There are currently no pregnant does on record.`
            : `You currently have ${pluralize(pregList.length, 'pregnant doe')} on the farm${dueSoon > 0 ? `, with ${dueSoon} due within the next 14 days` : ''}.`,
        briefing:
          pregList.length === 0
            ? ['No does are currently flagged as Pregnant or Confirmed pregnant in your breeding records.']
            : [
                `Found ${pluralize(pregList.length, 'pregnant doe')} across the herd and breeding registry (${dueSoon} due within 14 days).`,
                ...pregList.slice(0, 6).map(p => `${p.primary}${p.date ? ` — expected kidding ${p.date}` : ' — expected kidding date not logged'}.`),
              ],
        recommendation:
          dueSoon > 0
            ? `Prepare clean maternity pens for the ${pluralize(dueSoon, 'doe')} due within 14 days and step up late-gestation energy & mineral supplementation to prevent pregnancy toxemia.`
            : missingDueDate > 0
            ? `Record mating and expected kidding dates for the ${pluralize(missingDueDate, 'pregnant doe')} missing due dates so the Advisor can alert you before delivery.`
            : pregList.length > 0
            ? `Keep pregnant does on balanced forage and minerals, avoid stressful handling, and schedule pre-kidding clostridial boosters 4 weeks before due dates.`
            : `Review open adult does and plan your next mating group to keep kidding intervals on target.`,
        appliedFilters: {
          domain: 'Breeding & Kidding',
          dateRangeLabel: 'Current pregnant herd',
          filters: ['Status = Pregnant / Confirmed Conception'],
          matchedCount: pregList.length,
        },
        metrics: [
          { label: 'Pregnant Does', value: String(pregList.length) },
          { label: 'Due Next 14d', value: String(dueSoon) },
          { label: 'Missing Due Date', value: String(missingDueDate) },
        ],
        records: pregList,
        route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
      };
    }

    // Specific animal breeding, mating history, & offspring lookup (e.g. "breeding records for goat 77", "kids of 77")
    if (mentionedAnimal) {
      const info = collectAnimalBreedingAndOffspring(mentionedAnimal.tag, mentionedAnimal.goat, data, win);
      const filteredMatings = /\bpregnant|confirmed\b/.test(qLower)
        ? info.matings.filter(m => m.statusLabel === 'Confirmed' || m.statusLabel === 'Pregnant')
        : /\bdelivered\b/.test(qLower)
        ? info.matings.filter(m => m.statusLabel === 'Delivered')
        : info.matings;

      const offspringRows: QuestionRecordRow[] = info.offspring.map(k => ({
        id: k.id,
        primary: `Kid: #${k.kidTag}${k.gender !== 'Unknown' ? ` (${k.gender})` : ''}`,
        secondary: `DOB: ${k.dob} • Sire: ${k.sireTag === 'Unknown' ? 'Unknown' : `#${k.sireTag}`} • Dam: ${k.damTag === 'Unknown' ? 'Unknown' : `#${k.damTag}`}${k.weight ? ` • ${k.weight}` : ''}`,
        date: k.dob,
        status: k.status,
        goatTag: k.kidTag,
        route: { tab: 'records', subTab: k.source === 'Kids Nursery' ? 'kids' : 'goats' },
      }));

      const matingRows: QuestionRecordRow[] = filteredMatings.map(m => ({
        id: `b-${m.raw.id}`,
        primary: `Mating: Dam ${m.damTag === 'Unknown' ? 'Unknown' : `#${m.damTag}`} × Sire ${m.sireTag === 'Unknown' ? 'Unknown' : `#${m.sireTag}`}`,
        secondary: `Mating date: ${m.matingDate} • Expected: ${m.expectedBirth}${
          m.actualBirth ? ` • Delivered: ${m.actualBirth}` : ''
        }${
          m.kidsCount > 0
            ? ` • ${pluralize(m.kidsCount, 'kid')}${m.kidTags.length > 0 ? ` (${m.kidTags.map(t => `#${t}`).join(', ')})` : ''}`
            : ''
        }`,
        date: m.matingDate,
        status: m.statusLabel,
        goatTag: mentionedAnimal.tag,
        route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
      }));

      const combinedRows = [...offspringRows, ...matingRows];
      const tagLabel = `#${mentionedAnimal.tag}${mentionedAnimal.goat?.name ? ` (${mentionedAnimal.goat.name})` : ''}`;

      const parts: string[] = [];
      if (info.totalKidsCount > 0) {
        parts.push(info.offspringSummary || pluralize(info.totalKidsCount, 'kid'));
      }
      if (filteredMatings.length > 0) {
        parts.push(
          `${pluralize(filteredMatings.length, 'mating record')}: ${filteredMatings
            .slice(0, 5)
            .map(
              m =>
                `${m.partnerRole} ${m.partnerTag === 'Unknown' ? 'Unknown' : `#${m.partnerTag}`} (Mated: ${m.matingDate}, ${m.statusLabel})`
            )
            .join('; ')}${filteredMatings.length > 5 ? `; +${filteredMatings.length - 5} more` : ''}`
        );
      }

      const firstCount = info.totalKidsCount > 0 ? info.totalKidsCount : filteredMatings.length;
      const conversationalText =
        parts.length > 0
          ? `Under breeding records for ${tagLabel}, there ${firstCount === 1 ? 'is' : 'are'} ${parts.join(' and ')}.`
          : `No breeding records, mating history, or kids are logged for ${tagLabel} yet.`;

      return {
        query,
        headline: `Breeding Records for ${tagLabel}`,
        summary: `${pluralize(info.totalKidsCount, 'kid')} • ${pluralize(filteredMatings.length, 'mating record')}`,
        conversationalText,
        appliedFilters: {
          domain: 'Breeding',
          dateRangeLabel: win.label,
          startDate: win.start,
          endDate: win.end,
          filters: [`Tag = ${mentionedAnimal.tag}`],
          matchedCount: combinedRows.length,
        },
        metrics: [
          { label: 'Kids / Offspring', value: String(info.totalKidsCount) },
          { label: 'Mating Records', value: String(filteredMatings.length) },
          { label: 'Active Pregnancy', value: info.activePregnancy ? 'Yes' : 'No' },
        ],
        records: combinedRows,
        route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
      };
    }

    // General breeding/pregnancy lookup
    let list = data.breeding.filter(b =>
      !win.start && !win.end ? true : inWindow(b.mating_date || b.actual_birth_date || b.expected_birth, win)
    );
    if (/\bpregnant|confirmed\b/.test(qLower)) {
      list = list.filter(b => b.conception_status === 'Confirmed' && b.status !== 'Delivered' && b.status !== 'Failed');
    } else if (/\bdelivered\b/.test(qLower)) {
      list = list.filter(b => b.status === 'Delivered');
    }
    const totalKids = list.reduce(
      (s, b) => s + Math.max(b.registered_kids?.length || 0, b.kid_tags?.length || 0, Number(b.kids_born) || 0),
      0
    );
    return {
      query,
      headline: `${pluralize(list.length, 'matching breeding record')}`,
      summary: `Found ${pluralize(list.length, 'breeding entry')} with ${pluralize(totalKids, 'recorded newborn kid')}.`,
      recommendation:
        list.length === 0
          ? `Log mating dates and conception checks so the Advisor can forecast upcoming kiddings and maternity pen prep automatically.`
          : `Confirm conception status on pending matings and ensure expected kidding dates are verified for maternity pen scheduling.`,
      appliedFilters: {
        domain: 'Breeding',
        dateRangeLabel: win.label,
        startDate: win.start,
        endDate: win.end,
        filters: [
          ...(/\bpregnant|confirmed\b/.test(qLower) ? ['Conception = Confirmed (Active)'] : []),
        ],
        matchedCount: list.length,
      },
      metrics: [
        { label: 'Matched Records', value: String(list.length) },
        { label: 'Kids Born', value: String(totalKids) },
      ],
      records: list.map(b => {
        const damTag = normalizeTag(b.female_id) || 'Unknown';
        const sireTag = normalizeTag(b.male_id) || 'Unknown';
        const matedDate = cleanIsoOrUnknown(b.mating_date);
        const expectedDate = cleanIsoOrUnknown(b.expected_birth);
        return {
          id: b.id,
          primary: `Dam ${damTag === 'Unknown' ? 'Unknown' : `#${damTag}`} × Sire ${sireTag === 'Unknown' ? 'Unknown' : `#${sireTag}`}`,
          secondary: `Mating date: ${matedDate} • Expected: ${expectedDate}`,
          date: matedDate,
          status: b.status === 'Delivered' ? 'Delivered' : b.conception_status || b.status || 'Active',
          goatTag: damTag === 'Unknown' ? undefined : damTag,
          route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
        };
      }),
      route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
    };
  }

  // =========================================================================
  // 2. MILK PRODUCTION (totals, averages, by goat, specific goat)
  // Guarded against equipment queries like "milking machine" or "milking equipment"
  // =========================================================================
  if (
    /\b(milk|yield|liter|liters|litre|litres|dairy|milking)\b/.test(qLower) &&
    !/\b(machines?|machinery|equipment|equipments|tools?|repair|repairs|maintenance|broken|decommissioned)\b/.test(qLower)
  ) {
    let entries = data.milk.filter(m => inWindow(m.date, win));
    const filters: string[] = [];
    if (mentionedAnimal) {
      const compact = mentionedAnimal.tag.replace(/[-\s_]/g, '');
      entries = entries.filter(m => {
        const t = normalizeTag(m.goat_id);
        return t === mentionedAnimal.tag || t.replace(/[-\s_]/g, '') === compact;
      });
      filters.push(`Goat = ${mentionedAnimal.tag}`);
    }
    const total = entries.reduce((s, m) => s + (Number(m.total_liters) || 0), 0);
    const avg = entries.length > 0 ? total / entries.length : 0;

    let groupedRows: QuestionGroupRow[] | undefined;
    if (groupDim === 'goat' || groupDim === 'tag' || groupDim === 'animal' || (!mentionedAnimal && entries.length > 0)) {
      const byGoat = new Map<string, { sum: number; count: number }>();
      entries.forEach(m => {
        const tag = normalizeTag(m.goat_id) || 'Unknown';
        const cur = byGoat.get(tag) || { sum: 0, count: 0 };
        cur.sum += Number(m.total_liters) || 0;
        cur.count += 1;
        byGoat.set(tag, cur);
      });
      groupedRows = Array.from(byGoat.entries())
        .map(([g, v]) => ({
          group: g,
          count: v.count,
          total: `${v.sum.toFixed(2)} L`,
          average: `${(v.sum / v.count).toFixed(2)} L/day`,
        }))
        .sort((a, b) => parseFloat(b.total || '0') - parseFloat(a.total || '0'));
    }

    const milkBriefing: string[] = [];
    if (entries.length === 0) {
      milkBriefing.push(
        `No milking entries were recorded${mentionedAnimal ? ` for ${mentionedAnimal.tag}` : ''} during ${win.label}.`
      );
    } else {
      const sortedEntries = [...entries].sort((a, b) => b.date.localeCompare(a.date));
      const latestEntry = sortedEntries[0];
      milkBriefing.push(
        mentionedAnimal
          ? `${mentionedAnimal.tag} produced a total of ${total.toFixed(2)} L across ${entries.length} milking log(s) during ${win.label}, averaging ${avg.toFixed(2)} L per milking day.`
          : `Total recorded milk output is ${total.toFixed(2)} L across ${entries.length} log(s) during ${win.label}, averaging ${avg.toFixed(2)} L per entry.`
      );
      milkBriefing.push(
        `Latest milking log: ${normalizeTag(latestEntry.goat_id)} produced ${latestEntry.total_liters} L on ${latestEntry.date} (Morning ${latestEntry.morning_liters} L, Evening ${latestEntry.evening_liters} L).`
      );
      if (groupedRows && groupedRows.length > 1) {
        const top = groupedRows[0];
        const low = groupedRows[groupedRows.length - 1];
        milkBriefing.push(
          `Top producer: ${top.group} with ${top.total} (${top.average}). Lowest recorded: ${low.group} with ${low.total} (${low.average}).`
        );
      }
    }

    return {
      query,
      headline: mentionedAnimal
        ? `${mentionedAnimal.tag} produced ${total.toFixed(2)} L (${entries.length} milking log(s))`
        : `${total.toFixed(2)} L total milk across ${entries.length} log(s)`,
      summary:
        entries.length > 0
          ? `Average ${avg.toFixed(2)} L per recorded milking day (${win.label}).`
          : `No milk records found for the selected filter (${win.label}).`,
      briefing: milkBriefing,
      recommendation:
        entries.length === 0
          ? `Log daily morning and evening milking yields so the Advisor can track top producers and spot sudden milk drops early.`
          : groupedRows && groupedRows.length > 1
          ? `Compare feed ration and udder health on your lowest-yielding doe (${groupedRows[groupedRows.length - 1].group} at ${groupedRows[groupedRows.length - 1].average}) against your top producer (${groupedRows[0].group} at ${groupedRows[0].average}).`
          : `Keep logging morning and evening milk yields consistently to detect sudden drops that can signal mastitis or nutrition gaps.`,
      appliedFilters: {
        domain: 'Milk Production',
        dateRangeLabel: win.label,
        startDate: win.start,
        endDate: win.end,
        filters: filters.length ? filters : ['All milking goats'],
        matchedCount: entries.length,
      },
      metrics: [
        { label: 'Total Milk', value: `${total.toFixed(2)} L` },
        { label: 'Average / Log', value: `${avg.toFixed(2)} L` },
        { label: 'Logs Matched', value: String(entries.length) },
      ],
      groupedRows,
      records: [...entries]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 30)
        .map(m => ({
          id: m.id,
          primary: `${normalizeTag(m.goat_id)} — ${m.total_liters} L`,
          secondary: `Morning ${m.morning_liters} L • Evening ${m.evening_liters} L`,
          date: m.date,
          value: `${m.total_liters} L`,
          goatTag: normalizeTag(m.goat_id),
        })),
      route: { tab: 'records', subTab: 'goats' },
    };
  }

  // =========================================================================
  // 3. DAILY TASKS & ACTIVITY LOGS (Direct Daily Tasks pool + Activity Logs, Staff & Vet only)
  // =========================================================================
  const hasTaskKeyword = /\b(task|tasks|chore|chores|todo|to-do|overdue\s+task|checklist|missed|miss|uncompleted|not\s+done|skipped)\b/.test(
    qLower
  );
  const hasActivityKeyword = /\b(activity\s+logs?|activities|activity|shift\s+logs?|field\s+logs?|audit\s+logs?)\b/.test(
    qLower
  );
  const isWhatDidWorkerDo =
    Boolean(mentionedWorker) &&
    /\b(what\s+did|did\s+.*\s+do|work\s+done|logged|activities|activity)\b/.test(qLower) &&
    !/\b(milk|produce|sell|sold|spend|expense)\b/.test(qLower);
  const isTodayShiftSummary =
    /\b(today|today'?s)\b/.test(qLower) &&
    /\b(work|schedule|shift|staff|vet|team|did)\b/.test(qLower) &&
    !/\b(milk|sale|sales|expense|stock|kidding|goat|animal|kid|weight|age|quarantine|treatment|dead|sold)\b/.test(qLower);

  const isDailyTasksOrActivitiesQuery =
    hasTaskKeyword || hasActivityKeyword || isWhatDidWorkerDo || isTodayShiftSummary;

  if (isDailyTasksOrActivitiesQuery) {
    const dailySnapshot = buildDailyTasksSnapshot(data, todayStr);
    const { staffWorkers, vetWorkers, dailyTaskWorkers } = dailySnapshot;
    const filters: string[] = [];

    const isMissedIntent = /\b(miss|missed|missing|skipped|uncompleted|not\s+done|didn'?t\s+do|did\s+not\s+do|failed\s+to)\b/.test(
      qLower
    );
    const isOverdueIntent = /\boverdue\b/.test(qLower);
    const isTodayIntent = /\bdue today|today'?s|for today|open\s+today|\btoday\b/.test(qLower);
    const isPendingIntent = /\b(pending|open|incomplete|remaining|left|to\s+do|todo|unstarted)\b/.test(qLower);
    const isCompletedIntent = /\b(completed|done|finished)\b/.test(qLower) && !/\bnot\s+done\b/.test(qLower);
    const isScheduledFutureIntent = /\b(scheduled|upcoming|future|tomorrow)\b/.test(qLower);
    const isActivityLogsOnlyIntent =
      (hasActivityKeyword || isWhatDidWorkerDo) &&
      !hasTaskKeyword &&
      !isPendingIntent &&
      !isMissedIntent &&
      !isOverdueIntent;

    const asksVetOnly = /\b(vet|vets|veterinarian|veterinary)\b/.test(qLower) && !/\bstaff\b/.test(qLower);
    const asksStaffOnly =
      /\bstaff\b/.test(qLower) &&
      !/\b(vet|vets|veterinarian|veterinary)\b/.test(qLower) &&
      !/\b(tasks?\s+for\s+today|open\s+today|show\s+tasks?\s+for\s+today)\b/.test(qLower);

    // Build lookup of incomplete_reasons from daily reports (by taskId)
    const reasonByTaskId = new Map<string, { reason: string; reporter: string; date: string }>();
    data.dailyReports.forEach(rep => {
      if (rep.incomplete_reasons) {
        Object.entries(rep.incomplete_reasons).forEach(([taskId, reason]) => {
          if (reason && reason.trim()) {
            reasonByTaskId.set(taskId, { reason: reason.trim(), reporter: rep.reporter_name, date: rep.date });
          }
        });
      }
    });

    // Helper: match a Daily Tasks worker (Staff or Vet) from mentionedWorker
    const resolveDailyTaskWorker = (): {
      worker?: WorkerRecord;
      isOwnerOrNonDailyUser: boolean;
      displayName: string;
      roleLabel: string;
    } | null => {
      if (!mentionedWorker) return null;
      if (mentionedWorker.worker) {
        if (isOwnerOrAdminRole(mentionedWorker.worker.role)) {
          return {
            worker: mentionedWorker.worker,
            isOwnerOrNonDailyUser: true,
            displayName: mentionedWorker.worker.full_name || mentionedWorker.name,
            roleLabel: mentionedWorker.worker.role || 'Owner',
          };
        }
        return {
          worker: mentionedWorker.worker,
          isOwnerOrNonDailyUser: false,
          displayName: mentionedWorker.worker.full_name || mentionedWorker.name,
          roleLabel: mentionedWorker.worker.role || 'Staff',
        };
      }
      if (mentionedWorker.inferredRole === 'Owner') {
        return {
          isOwnerOrNonDailyUser: true,
          displayName: mentionedWorker.name,
          roleLabel: 'Owner',
        };
      }
      // Synthetic Staff/Vet worker record when name only existed in activity/report logs
      const syntheticRole = mentionedWorker.inferredRole === 'Vet' ? 'Vet' : 'Staff';
      return {
        worker: {
          id: `inferred-${mentionedWorker.name.toLowerCase().replace(/\s+/g, '-')}`,
          full_name: mentionedWorker.name,
          username: mentionedWorker.name.toLowerCase(),
          phone: '',
          location: '',
          role: syntheticRole,
        },
        isOwnerOrNonDailyUser: false,
        displayName: mentionedWorker.name,
        roleLabel: syntheticRole,
      };
    };

    const resolvedPerson = resolveDailyTaskWorker();

    // Helper: check if user wrote "for <UnknownName>" where <UnknownName> is not a known worker/role/keyword
    const extractUnmatchedPersonTarget = (): string | null => {
      if (mentionedWorker || mentionedAnimal || asksVetOnly || asksStaffOnly) return null;
      const m = query.match(/\b(?:for|by)\s+([A-Za-z][A-Za-z'-]{2,})\b/i);
      if (!m) return null;
      const candidate = m[1].trim();
      const candLower = candidate.toLowerCase();
      const nonPersonTargets = new Set([
        'today',
        'tomorrow',
        'yesterday',
        'now',
        'this',
        'that',
        'last',
        'next',
        'all',
        'the',
        'staff',
        'vet',
        'vets',
        'veterinarian',
        'team',
        'farm',
        'herd',
        'goats',
        'goat',
        'kids',
        'kid',
        'does',
        'bucks',
        'animals',
        'animal',
        'quarantine',
        'feeding',
        'health',
        'breeding',
        'vaccination',
        'medical',
        'routine',
        'open',
        'pending',
        'overdue',
        'missed',
        'completed',
        'daily',
        'week',
        'month',
        'year',
        'me',
        'us',
        'owner',
        'owners',
      ]);
      if (nonPersonTargets.has(candLower)) return null;
      return candidate;
    };

    const unmatchedPersonName = extractUnmatchedPersonTarget();
    const dailyTeamRosterSummary =
      dailyTaskWorkers.length > 0
        ? dailyTaskWorkers.map(w => `${w.full_name} (${w.role})`).join(', ')
        : 'no Staff or Vet accounts registered yet';

    const formatTaskAssignee = (t: (typeof dailySnapshot.todayAllTasks)[0], fallbackName?: string): string => {
      if (fallbackName) return fallbackName;
      if (t.assigned_to_name) return t.assigned_to_name;
      if (isVetTaskItem(t)) {
        return vetWorkers.length === 1 ? `${vetWorkers[0].full_name} (Vet)` : 'Veterinary Daily Tasks';
      }
      return staffWorkers.length === 1 ? `${staffWorkers[0].full_name} (Staff)` : 'Farm Staff Daily Tasks';
    };

    const formatActivityTime = (ts?: string): string => {
      if (!ts) return '';
      try {
        const d = new Date(ts);
        if (isNaN(d.getTime())) return '';
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } catch {
        return '';
      }
    };

    const matchNameToPerson = (rawVal: string | undefined | null, worker: WorkerRecord): boolean => {
      if (!rawVal) return false;
      const v = rawVal.trim().toLowerCase();
      const full = (worker.full_name || '').trim().toLowerCase();
      const uname = (worker.username || '').trim().toLowerCase();
      if (!v) return false;
      if (full && v === full) return true;
      if (uname && v === uname) return true;
      if (full.length >= 3 && (v.includes(full) || full.includes(v)) && v.length >= 3) return true;
      return false;
    };

    const activityMatchesCandidateTopic = (cand: string): boolean => {
      const cLow = cand.trim().toLowerCase();
      if (!cLow || cLow.length < 3) return false;
      return data.activities.some(a =>
        `${a.action || ''} ${a.details || ''} ${a.category || ''}`.toLowerCase().includes(cLow)
      );
    };

    // Guard: user explicitly asked for a person who doesn't exist on Daily Tasks
    if (unmatchedPersonName && !(isActivityLogsOnlyIntent && activityMatchesCandidateTopic(unmatchedPersonName))) {
      return {
        query,
        headline: `No Staff or Vet member named "${unmatchedPersonName}" on Daily Tasks`,
        summary: `Daily Tasks applies only to registered Staff and Vet members (${dailyTeamRosterSummary}).`,
        conversationalText: `I couldn't find a Staff or Vet member named "${unmatchedPersonName}" on Daily Tasks. Current Daily Tasks team: ${dailyTeamRosterSummary}.`,
        briefing: [
          `No registered Staff or Vet member matched "${unmatchedPersonName}".`,
          `Daily Tasks team members on file: ${dailyTeamRosterSummary}.`,
        ],
        recommendation: `Check the spelling of the staff or vet name, or ask "Open today tasks" to see all open Daily Tasks across Staff and Vet.`,
        appliedFilters: {
          domain: 'Daily Tasks',
          dateRangeLabel: isTodayIntent ? `Today (${todayStr})` : win.label,
          filters: [`Person = ${unmatchedPersonName} (not found on Daily Tasks)`],
          matchedCount: 0,
        },
        metrics: [
          { label: 'Matched Tasks', value: '0' },
          { label: 'Daily Tasks Team', value: String(dailyTaskWorkers.length) },
        ],
        records: [],
        route: { tab: 'tasks' },
      };
    }

    // -------------------------------------------------------------------------
    // SUB-CASE 3A: ACTIVITY LOGS QUERIES ("activity logs", "activities for Ruth", "what did Ruth do")
    // -------------------------------------------------------------------------
    if (isActivityLogsOnlyIntent) {
      const includeOwnersExplicit = /\b(owner|owners|admin|admins|all\s+users)\b/.test(qLower);
      const includeAuthExplicit = /\b(login|logins|sign\s*in|auth)\b/.test(qLower);

      let actList = data.activities.filter(a => {
        if (!a || !a.timestamp) return false;
        if (!inWindow(a.timestamp.slice(0, 10), win)) return false;
        if (!includeAuthExplicit && isAuthNoiseActivity(a)) return false;
        if (!includeOwnersExplicit && !resolvedPerson?.isOwnerOrNonDailyUser && isOwnerActivityItem(a, data.ownerName, data.workers)) {
          return false;
        }
        return true;
      });

      filters.push(includeOwnersExplicit ? 'Source = Activity Logs (all users)' : 'Source = Activity Logs (Staff & Vet)');

      if (resolvedPerson) {
        if (resolvedPerson.isOwnerOrNonDailyUser && !includeOwnersExplicit) {
          return {
            query,
            headline: `${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) is not a Daily Tasks Staff/Vet user`,
            summary: `Activity logs for frontline shifts cover Staff and Vet members (${dailyTeamRosterSummary}).`,
            conversationalText: `${resolvedPerson.displayName} is registered as ${resolvedPerson.roleLabel}, not a Daily Tasks Staff or Vet member. Registered Staff/Vet team: ${dailyTeamRosterSummary}.`,
            briefing: [
              `${resolvedPerson.displayName} has role ${resolvedPerson.roleLabel} and is excluded from frontline Staff & Vet shift listings.`,
              `Daily Tasks Staff & Vet team: ${dailyTeamRosterSummary}.`,
            ],
            recommendation: `Ask for a Staff or Vet member's activity logs (e.g. "${dailyTaskWorkers[0]?.full_name || 'Staff'} activity logs"), or ask "Activity logs today" for all Staff & Vet actions.`,
            appliedFilters: {
              domain: 'Activity Logs',
              dateRangeLabel: win.label,
              filters: [`Person = ${resolvedPerson.displayName} (${resolvedPerson.roleLabel})`],
              matchedCount: 0,
            },
            metrics: [{ label: 'Matched Logs', value: '0' }],
            records: [],
            route: { tab: 'activity_logs' },
          };
        }
        const targetWorker = resolvedPerson.worker!;
        actList = actList.filter(a => matchNameToPerson(a.user_name, targetWorker));
        filters.push(`Person = ${resolvedPerson.displayName} (${resolvedPerson.roleLabel})`);
      } else if (asksVetOnly) {
        actList = actList.filter(
          a =>
            (a.user_role || '').toLowerCase() === 'vet' ||
            vetWorkers.some(v => matchNameToPerson(a.user_name, v))
        );
        filters.push('Role = Vet');
      } else if (asksStaffOnly) {
        actList = actList.filter(
          a =>
            (a.user_role || '').toLowerCase() === 'staff' ||
            staffWorkers.some(s => matchNameToPerson(a.user_name, s))
        );
        filters.push('Role = Staff');
      }

      // Optional category filter
      const catMatches: Array<[RegExp, string]> = [
        [/\bquarantine\b/, 'Quarantine'],
        [/\bhealth|sick|vet|clinical\b/, 'Health'],
        [/\bfeed|stock\b/, 'Feed'],
        [/\bmortality|death|dead\b/, 'Mortality'],
        [/\bbreeding|kidding\b/, 'Breeding'],
        [/\btask\b/, 'Task'],
      ];
      for (const [re, catLabel] of catMatches) {
        if (re.test(qLower) && !asksVetOnly) {
          actList = actList.filter(a => (a.category || '').toLowerCase() === catLabel.toLowerCase());
          filters.push(`Category = ${catLabel}`);
          break;
        }
      }

      // Optional keyword filter for topic-specific activity log queries (e.g., "activity logs for Rhodes Grass")
      const actTopicStopWords = new Set([
        'activity', 'activities', 'log', 'logs', 'audit', 'history', 'trail', 'event', 'events',
        'show', 'list', 'get', 'find', 'search', 'all', 'the', 'for', 'about', 'of', 'on', 'in',
        'from', 'by', 'with', 'to', 'me', 'my', 'our', 'farm', 'today', 'yesterday', 'week', 'month',
        'year', 'recent', 'latest', 'staff', 'vet', 'vets', 'team', 'owner', 'owners', 'admin', 'admins',
        'what', 'did', 'done', 'has', 'have', 'was', 'were', 'happened', 'recorded', 'logged',
      ]);
      const actTopicTerms = stripDateExpressions(qLower)
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter(tok => tok.length >= 3 && !actTopicStopWords.has(tok))
        .filter(tok => !resolvedPerson || !resolvedPerson.displayName.toLowerCase().includes(tok));
      if (actTopicTerms.length > 0 && !catMatches.some(([re]) => re.test(qLower) && actTopicTerms.length === 1)) {
        const keywordFilteredActs = actList.filter(a => {
          const hay = `${a.action || ''} ${a.details || ''} ${a.category || ''} ${a.user_name || ''}`.toLowerCase();
          return actTopicTerms.every(t => hay.includes(t)) || actTopicTerms.some(t => hay.includes(t));
        });
        if (keywordFilteredActs.length > 0) {
          // Prefer records matching ALL topic terms when available
          const allMatch = keywordFilteredActs.filter(a => {
            const hay = `${a.action || ''} ${a.details || ''} ${a.category || ''} ${a.user_name || ''}`.toLowerCase();
            return actTopicTerms.every(t => hay.includes(t));
          });
          actList = allMatch.length > 0 ? allMatch : keywordFilteredActs;
          filters.push(`Keyword = "${actTopicTerms.join(' ')}"`);
        }
      }

      actList.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));

      // Group strictly by Staff/Vet team members (no Owners unless explicitly requested)
      const byActor = new Map<string, { label: string; count: number; latestAction: string }>();
      actList.forEach(a => {
        const matchedW = dailyTaskWorkers.find(w => matchNameToPerson(a.user_name, w));
        const label = matchedW
          ? `${matchedW.full_name} (${matchedW.role})`
          : `${a.user_name || 'Staff'} (${a.user_role || 'Staff'})`;
        const cur = byActor.get(label) || { label, count: 0, latestAction: a.action };
        cur.count += 1;
        byActor.set(label, cur);
      });

      const groupedRows: QuestionGroupRow[] | undefined =
        byActor.size > 0
          ? Array.from(byActor.values())
              .map(v => ({ group: v.label, count: v.count, extra: `Latest: ${v.latestAction}` }))
              .sort((a, b) => b.count - a.count)
          : undefined;

      const actBriefing: string[] = [];
      if (actList.length === 0) {
        actBriefing.push(
          resolvedPerson
            ? `No operational activity logs were recorded for ${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) during ${win.label}.`
            : `No Staff or Vet activity logs were recorded during ${win.label}.`
        );
      } else {
        actBriefing.push(
          resolvedPerson
            ? `${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) has ${pluralize(actList.length, 'logged activity', 'logged activities')} during ${win.label}.`
            : `Found ${pluralize(actList.length, 'logged Staff/Vet activity', 'logged Staff/Vet activities')} across ${pluralize(byActor.size, 'team member')} (${win.label}).`
        );
        actList.slice(0, 5).forEach(a => {
          const timeStr = formatActivityTime(a.timestamp);
          actBriefing.push(
            `${a.timestamp.slice(0, 10)}${timeStr ? ` ${timeStr}` : ''} — ${a.user_name}: ${a.action}${a.details ? ` (${a.details})` : ''}.`
          );
        });
      }

      return {
        query,
        headline: resolvedPerson
          ? `Activity Logs: ${resolvedPerson.displayName} (${pluralize(actList.length, 'entry', 'entries')})`
          : `Staff & Vet Activity Logs (${pluralize(actList.length, 'entry', 'entries')})`,
        summary: `${pluralize(actList.length, 'activity log')} • ${win.label}`,
        conversationalText:
          actList.length === 0
            ? resolvedPerson
              ? `${resolvedPerson.displayName} has no logged activities for ${win.label.toLowerCase()}.`
              : `No Staff or Vet activity logs were recorded for ${win.label.toLowerCase()}.`
            : resolvedPerson
            ? `${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) logged ${pluralize(actList.length, 'activity', 'activities')} during ${win.label.toLowerCase()}.`
            : `Found ${pluralize(actList.length, 'Staff/Vet activity', 'Staff/Vet activities')} in Activity Logs during ${win.label.toLowerCase()}.`,
        briefing: actBriefing,
        recommendation:
          actList.length === 0
            ? `Remind Staff and Vet team members to log task completions, health sightings, and stock usage so shift accountability stays visible in Activity Logs.`
            : `Review any reported sick animals, breakdowns, or stock usage in the logs above and follow up on open Daily Tasks if needed.`,
        appliedFilters: {
          domain: 'Activity Logs',
          dateRangeLabel: win.label,
          startDate: win.start,
          endDate: win.end,
          filters,
          matchedCount: actList.length,
        },
        metrics: [
          { label: 'Activity Logs', value: String(actList.length) },
          { label: 'Active Staff / Vet', value: String(byActor.size) },
        ],
        groupedRows,
        records: actList.slice(0, 40).map(a => {
          const timeStr = formatActivityTime(a.timestamp);
          const matchedW = dailyTaskWorkers.find(w => matchNameToPerson(a.user_name, w));
          const actorLabel = matchedW ? `${matchedW.full_name} (${matchedW.role})` : a.user_name;
          return {
            id: `act-${a.id}`,
            primary: a.action,
            secondary: `${actorLabel}${timeStr ? ` • ${timeStr}` : ''}${a.details ? ` • ${a.details}` : ''}`,
            date: (a.timestamp || '').slice(0, 10),
            status: a.category,
            route: { tab: 'activity_logs' as AppView },
          };
        }),
        route: { tab: 'activity_logs' },
      };
    }

    // -------------------------------------------------------------------------
    // SUB-CASE 3B: OPEN / PENDING DAILY TASKS ("open task for ruth", "open today task", "open tasks")
    // Fetches strictly from Daily Tasks (ZERO activity log spam, ZERO Owners, ZERO stale chores!)
    // -------------------------------------------------------------------------
    if (isPendingIntent && !isMissedIntent && !isOverdueIntent && !isCompletedIntent && !mentionedAnimal) {
      // 3B-1: Open tasks for a specific person (e.g., "open task for ruth")
      if (resolvedPerson) {
        if (resolvedPerson.isOwnerOrNonDailyUser) {
          return {
            query,
            headline: `${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) has no Daily Tasks`,
            summary: `Daily Tasks are assigned only to Staff and Vet roles (${dailyTeamRosterSummary}).`,
            conversationalText: `${resolvedPerson.displayName} is registered as ${resolvedPerson.roleLabel} and is not on the Daily Tasks board (which covers Staff and Vet team members only: ${dailyTeamRosterSummary}).`,
            briefing: [
              `${resolvedPerson.displayName} has role ${resolvedPerson.roleLabel} — Owners/Admins are excluded from Daily Tasks shift checklists.`,
              `Daily Tasks team members: ${dailyTeamRosterSummary}.`,
            ],
            recommendation: `Ask "Open today tasks" for all Staff & Vet open tasks, or ask for a specific Staff/Vet member such as "${dailyTaskWorkers[0]?.full_name || 'Staff'}".`,
            appliedFilters: {
              domain: 'Daily Tasks',
              dateRangeLabel: isTodayIntent ? `Today (${todayStr})` : `Today (${todayStr}) & Open Assigned`,
              filters: [`Person = ${resolvedPerson.displayName} (${resolvedPerson.roleLabel} — not on Daily Tasks)`],
              matchedCount: 0,
            },
            metrics: [
              { label: 'Open Daily Tasks', value: '0' },
              { label: 'Daily Tasks Team', value: String(dailyTaskWorkers.length) },
            ],
            records: [],
            route: { tab: 'tasks' },
          };
        }

        const workerObj = resolvedPerson.worker!;
        const todayBoardForWorker = dailySnapshot.getTodayTasksForWorker(workerObj);
        const doneTodayCount = todayBoardForWorker.filter(t => t.is_completed).length;
        const openForWorker = dailySnapshot.getOpenTasksForWorker(workerObj, !isTodayIntent);
        const openDueTodayCount = openForWorker.filter(t => !t.due_date || t.due_date === todayStr).length;
        const openOverdueCount = openForWorker.filter(t => t.due_date && t.due_date < todayStr).length;
        const openScheduledCount = openForWorker.filter(t => t.due_date && t.due_date > todayStr).length;

        filters.push(`Source = Daily Tasks`);
        filters.push(`Assignee = ${resolvedPerson.displayName} (${resolvedPerson.roleLabel})`);
        filters.push(isTodayIntent ? `Status = Open Today (${todayStr})` : 'Status = Open Daily Tasks');

        const workerBriefing: string[] = [];
        if (openForWorker.length === 0) {
          workerBriefing.push(
            `${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) has 0 open Daily Tasks right now (${doneTodayCount} of ${todayBoardForWorker.length} today's tasks completed).`
          );
        } else {
          workerBriefing.push(
            `${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) has ${pluralize(openForWorker.length, 'open Daily Task')} (${doneTodayCount} of ${todayBoardForWorker.length} today's tasks completed so far).`
          );
          openForWorker.slice(0, 6).forEach((t, idx) => {
            const repReason = reasonByTaskId.get(t.id);
            const dueTag =
              t.due_date && t.due_date < todayStr
                ? `Overdue (${t.due_date})`
                : t.due_date && t.due_date > todayStr
                ? `Scheduled (${t.due_date})`
                : 'Due Today';
            workerBriefing.push(
              `${idx + 1}. ${t.title} — ${dueTag}${repReason ? ` (Note: ${repReason.reason})` : ''}.`
            );
          });
        }

        return {
          query,
          headline: `Open Daily Tasks for ${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) — ${openForWorker.length} open`,
          summary: `${openForWorker.length} open • ${doneTodayCount}/${todayBoardForWorker.length} completed today`,
          conversationalText:
            openForWorker.length === 0
              ? `${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) has no open tasks on Daily Tasks right now (${doneTodayCount}/${todayBoardForWorker.length} done today).`
              : `${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) currently has ${pluralize(openForWorker.length, 'open task')} on Daily Tasks (${doneTodayCount} of ${todayBoardForWorker.length} today's tasks completed).`,
          briefing: workerBriefing,
          recommendation:
            openOverdueCount > 0
              ? `Follow up with ${resolvedPerson.displayName} on ${pluralize(openOverdueCount, 'overdue task')} first, then complete the remaining ${pluralize(openDueTodayCount, 'daily task')} before shift end.`
              : openForWorker.length > 0
              ? `Check in with ${resolvedPerson.displayName} to complete the remaining ${pluralize(openForWorker.length, 'open Daily Task')} before shift close.`
              : `${resolvedPerson.displayName} has completed all scheduled Daily Tasks for today — no pending items remaining.`,
          appliedFilters: {
            domain: 'Daily Tasks',
            dateRangeLabel: isTodayIntent ? `Today (${todayStr})` : `Daily Tasks (${todayStr})`,
            startDate: todayStr,
            endDate: isTodayIntent ? todayStr : undefined,
            filters,
            matchedCount: openForWorker.length,
          },
          metrics: [
            { label: 'Open Tasks', value: String(openForWorker.length) },
            { label: 'Done Today', value: `${doneTodayCount} / ${todayBoardForWorker.length}` },
            { label: 'Due Today', value: String(openDueTodayCount) },
            ...(openOverdueCount > 0
              ? [{ label: 'Overdue', value: String(openOverdueCount) }]
              : openScheduledCount > 0
              ? [{ label: 'Scheduled', value: String(openScheduledCount) }]
              : []),
          ],
          records: openForWorker.map(t => {
            const repReason = reasonByTaskId.get(t.id);
            const statusText =
              t.due_date && t.due_date < todayStr
                ? 'Overdue'
                : t.due_date && t.due_date > todayStr
                ? 'Scheduled'
                : 'Open Today';
            return {
              id: `open-${t.id}`,
              primary: t.title,
              secondary: `${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) • ${t.category.replace('_', ' ')}${
                repReason ? ` • Reason: ${repReason.reason}` : t.description ? ` • ${t.description}` : ''
              }`,
              date: t.due_date || todayStr,
              status: statusText,
              goatTag: t.goat_id ? normalizeTag(t.goat_id) : undefined,
              route: { tab: 'tasks' as AppView },
            };
          }),
          route: { tab: 'tasks' },
          draftTask:
            openForWorker.length > 0
              ? {
                  findingKey: `open-tasks-${resolvedPerson.displayName.toLowerCase().replace(/\s+/g, '-')}-${todayStr}`,
                  title: `Follow up with ${resolvedPerson.displayName} on ${pluralize(openForWorker.length, 'open task')}`,
                  description: `Open Daily Tasks: ${openForWorker.slice(0, 5).map(t => t.title).join('; ')}`,
                  category: resolvedPerson.roleLabel === 'Vet' ? 'medical' : 'routine',
                  due_date: todayStr,
                  assigned_to_role: resolvedPerson.roleLabel === 'Vet' ? 'Vet' : 'Staff',
                  urgency: openOverdueCount > 0 ? 'high' : 'normal',
                }
              : undefined,
        };
      }

      // 3B-2: General open tasks under Daily Tasks ("open today task", "open tasks today", "open tasks", "open staff/vet tasks")
      let baseTodayPool = dailySnapshot.todayAllTasks;
      if (asksVetOnly) {
        baseTodayPool = dailySnapshot.todayVetTasks;
        filters.push('Role = Vet');
      } else if (asksStaffOnly) {
        baseTodayPool = dailySnapshot.todayStaffTasks;
        filters.push('Role = Staff');
      }

      const openTodayPool = baseTodayPool.filter(t => !t.is_completed);
      const doneTodayPoolCount = baseTodayPool.filter(t => t.is_completed).length;

      let openList = [...openTodayPool];
      if (!isTodayIntent) {
        // When user asks generally "open tasks" (without saying "today"), also include open custom/system tasks
        // from Daily Tasks board (overdue or scheduled), strictly excluding stale past auto-generated daily chores
        const seenTitleDate = new Set(openList.map(t => `${(t.title || '').trim().toLowerCase()}::${t.due_date}`));
        dailySnapshot.allDailyBoardTasks.forEach(t => {
          if (t.is_completed) return;
          if (isAutoDailyChoreId(t.id) && t.due_date !== todayStr) return;
          if (asksVetOnly && !isVetTaskItem(t)) return;
          if (asksStaffOnly && !isStaffTaskItem(t)) return;
          const key = `${(t.title || '').trim().toLowerCase()}::${t.due_date}`;
          if (!seenTitleDate.has(key)) {
            seenTitleDate.add(key);
            openList.push(t);
          }
        });
        openList.sort((a, b) => (a.due_date || todayStr).localeCompare(b.due_date || todayStr));
      }

      filters.unshift('Source = Daily Tasks');
      filters.push(isTodayIntent ? `Status = Open Today (${todayStr})` : 'Status = Open Daily Tasks');

      const staffOpenCount = openList.filter(t => isStaffTaskItem(t)).length;
      const vetOpenCount = openList.filter(t => isVetTaskItem(t)).length;
      const overdueOpenCount = openList.filter(t => t.due_date && t.due_date < todayStr).length;

      const groupedRows: QuestionGroupRow[] = [];
      if (!asksVetOnly) {
        const staffNames = staffWorkers.map(w => w.full_name).join(', ');
        groupedRows.push({
          group: `Farm Staff (${staffNames || 'Staff'})`,
          count: staffOpenCount,
          total: `${staffOpenCount} open`,
          extra: `${dailySnapshot.todayStaffTasks.filter(t => t.is_completed).length}/${dailySnapshot.todayStaffTasks.length} today done`,
        });
      }
      if (!asksStaffOnly) {
        const vetNames = vetWorkers.map(w => w.full_name).join(', ');
        groupedRows.push({
          group: `Veterinary (${vetNames || 'Vet'})`,
          count: vetOpenCount,
          total: `${vetOpenCount} open`,
          extra: `${dailySnapshot.todayVetTasks.filter(t => t.is_completed).length}/${dailySnapshot.todayVetTasks.length} today done`,
        });
      }

      const openBriefing: string[] = [];
      if (openList.length === 0) {
        openBriefing.push(
          `All ${baseTodayPool.length} Daily Tasks for today (${todayStr}) are completed — 0 open tasks remaining.`
        );
      } else {
        openBriefing.push(
          `There ${openList.length === 1 ? 'is' : 'are'} ${pluralize(openList.length, 'open Daily Task')}${
            isTodayIntent ? ` for today (${todayStr})` : ''
          }: ${staffOpenCount} Staff and ${vetOpenCount} Vet (${doneTodayPoolCount} of ${baseTodayPool.length} today's tasks completed).`
        );
        openList.slice(0, 6).forEach((t, idx) => {
          const roleLabel = isVetTaskItem(t) ? 'Vet' : 'Staff';
          const dueTag =
            t.due_date && t.due_date < todayStr
              ? `Overdue (${t.due_date})`
              : t.due_date && t.due_date > todayStr
              ? `Scheduled (${t.due_date})`
              : 'Today';
          openBriefing.push(`${idx + 1}. ${t.title} [${roleLabel} • ${dueTag}]`);
        });
      }

      return {
        query,
        headline: isTodayIntent
          ? `Open Daily Tasks Today (${todayStr}) — ${openList.length} open`
          : `Open Daily Tasks — ${openList.length} open`,
        summary: `${staffOpenCount} Staff open • ${vetOpenCount} Vet open • ${doneTodayPoolCount}/${baseTodayPool.length} today completed`,
        conversationalText:
          openList.length === 0
            ? `There are no open Daily Tasks remaining${isTodayIntent ? ` for today (${todayStr})` : ''} — all ${baseTodayPool.length} scheduled tasks are done.`
            : `There ${openList.length === 1 ? 'is' : 'are'} ${pluralize(openList.length, 'open task')} under Daily Tasks${
                isTodayIntent ? ` for today (${todayStr})` : ''
              } (${staffOpenCount} Staff, ${vetOpenCount} Vet).`,
        briefing: openBriefing,
        recommendation:
          openList.length === 0
            ? `All Daily Tasks are completed. Keep reviewing Staff and Vet daily reports at shift end.`
            : vetOpenCount > 0
            ? `Prioritize the ${pluralize(vetOpenCount, 'open Vet task')} (clinical exams, necropsies, or vaccinations) alongside the ${pluralize(staffOpenCount, 'open Staff chore')} before end of shift.`
            : `Follow up with Farm Staff (${staffWorkers.map(w => w.full_name).join(', ') || 'Staff'}) to finish the ${pluralize(staffOpenCount, 'remaining open Daily Task')} before evening lockdown.`,
        appliedFilters: {
          domain: 'Daily Tasks',
          dateRangeLabel: isTodayIntent ? `Today (${todayStr})` : `Daily Tasks (${todayStr})`,
          startDate: todayStr,
          endDate: isTodayIntent ? todayStr : undefined,
          filters,
          matchedCount: openList.length,
        },
        metrics: [
          { label: 'Open Tasks', value: String(openList.length) },
          { label: 'Staff Open', value: String(staffOpenCount) },
          { label: 'Vet Open', value: String(vetOpenCount) },
          { label: 'Done Today', value: `${doneTodayPoolCount} / ${baseTodayPool.length}` },
        ],
        groupedRows: groupedRows.length > 0 ? groupedRows : undefined,
        records: openList.slice(0, 50).map(t => {
          const repReason = reasonByTaskId.get(t.id);
          const assigneeLabel = formatTaskAssignee(t);
          const statusText =
            t.due_date && t.due_date < todayStr
              ? 'Overdue'
              : t.due_date && t.due_date > todayStr
              ? 'Scheduled'
              : 'Open Today';
          return {
            id: `open-${t.id}`,
            primary: t.title,
            secondary: `${assigneeLabel} • ${t.category.replace('_', ' ')}${
              repReason ? ` • Reason: ${repReason.reason}` : t.description ? ` • ${t.description}` : ''
            }`,
            date: t.due_date || todayStr,
            status: statusText,
            goatTag: t.goat_id ? normalizeTag(t.goat_id) : undefined,
            route: { tab: 'tasks' as AppView },
          };
        }),
        route: { tab: 'tasks' },
        draftTask:
          openList.length > 0
            ? {
                findingKey: `open-daily-tasks-${todayStr}`,
                title: `Complete ${pluralize(openList.length, 'open Daily Task')}`,
                description: `Open tasks: ${openList.slice(0, 5).map(t => t.title).join('; ')}`,
                category: vetOpenCount > 0 && staffOpenCount === 0 ? 'medical' : 'routine',
                due_date: todayStr,
                assigned_to_role: vetOpenCount > 0 && staffOpenCount === 0 ? 'Vet' : staffOpenCount > 0 && vetOpenCount === 0 ? 'Staff' : 'All',
                urgency: overdueOpenCount > 0 ? 'high' : 'normal',
              }
            : undefined,
      };
    }

    // -------------------------------------------------------------------------
    // SUB-CASE 3C: TODAY'S TASKS & STAFF/VET SHIFT ACTIVITIES ("Show tasks for today")
    // Strictly Staff & Vet only (NEVER lists Owners/Admins!)
    // -------------------------------------------------------------------------
    if (isTodayIntent && !isMissedIntent && !isOverdueIntent && !isCompletedIntent && !mentionedAnimal) {
      if (resolvedPerson?.isOwnerOrNonDailyUser) {
        return {
          query,
          headline: `${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) is not on Daily Tasks`,
          summary: `Daily Tasks covers Staff and Vet team members only (${dailyTeamRosterSummary}).`,
          conversationalText: `${resolvedPerson.displayName} is registered as ${resolvedPerson.roleLabel} and does not have a Daily Tasks shift card. Daily Tasks team: ${dailyTeamRosterSummary}.`,
          briefing: [
            `${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) is excluded from Daily Tasks shift tracking.`,
            `Registered Staff & Vet team: ${dailyTeamRosterSummary}.`,
          ],
          recommendation: `Ask "Show tasks for today" to view today's Staff and Vet Daily Tasks and activities.`,
          appliedFilters: {
            domain: 'Daily Tasks & Activities',
            dateRangeLabel: `Today (${todayStr})`,
            filters: [`Person = ${resolvedPerson.displayName} (${resolvedPerson.roleLabel} — not on Daily Tasks)`],
            matchedCount: 0,
          },
          metrics: [{ label: 'Tasks Today', value: '0' }],
          records: [],
          route: { tab: 'tasks' },
        };
      }

      let todayTasks = resolvedPerson?.worker
        ? dailySnapshot.getTodayTasksForWorker(resolvedPerson.worker)
        : asksVetOnly
        ? dailySnapshot.todayVetTasks
        : asksStaffOnly
        ? dailySnapshot.todayStaffTasks
        : dailySnapshot.todayAllTasks;

      // Operational Staff & Vet activities from Activity Logs today (excludes Owners & auth noise!)
      let todayActivities = dailySnapshot.getOperationalActivities(d => d === todayStr, false);

      filters.push(`Date = ${todayStr} (Daily Tasks & Staff/Vet Activity Logs)`);

      if (resolvedPerson?.worker) {
        todayActivities = todayActivities.filter(a => matchNameToPerson(a.user_name, resolvedPerson.worker!));
        filters.push(`Person = ${resolvedPerson.displayName} (${resolvedPerson.roleLabel})`);
      } else if (asksVetOnly) {
        todayActivities = todayActivities.filter(
          a => (a.user_role || '').toLowerCase() === 'vet' || vetWorkers.some(v => matchNameToPerson(a.user_name, v))
        );
        filters.push('Role = Vet');
      } else if (asksStaffOnly) {
        todayActivities = todayActivities.filter(
          a => (a.user_role || '').toLowerCase() === 'staff' || staffWorkers.some(s => matchNameToPerson(a.user_name, s))
        );
        filters.push('Role = Staff');
      }

      // Build per-member breakdown STRICTLY for Staff & Vet (NEVER Owners!)
      const scopedTeamWorkers = resolvedPerson?.worker
        ? [resolvedPerson.worker]
        : asksVetOnly
        ? vetWorkers
        : asksStaffOnly
        ? staffWorkers
        : dailyTaskWorkers;

      const memberSummaries = scopedTeamWorkers.map(w => {
        const wTasks = dailySnapshot.getTodayTasksForWorker(w);
        const wDone = wTasks.filter(t => t.is_completed).length;
        const wOpen = wTasks.length - wDone;
        const wActs = todayActivities.filter(a => matchNameToPerson(a.user_name, w));
        const role = w.role || 'Staff';
        return {
          worker: w,
          label: `${w.full_name} (${role})`,
          role,
          tasksTotal: wTasks.length,
          tasksDone: wDone,
          tasksOpen: wOpen,
          activitiesCount: wActs.length,
          highlights: [
            ...wTasks.filter(t => !t.is_completed).slice(0, 2).map(t => `${t.title} (Open)`),
            ...wActs.slice(0, 2).map(a => a.action),
          ].slice(0, 3),
        };
      });

      const doneCount = todayTasks.filter(t => t.is_completed).length;
      const openCount = todayTasks.filter(t => !t.is_completed).length;

      const groupedRows: QuestionGroupRow[] = memberSummaries.map(m => ({
        group: m.label,
        count: m.tasksTotal + m.activitiesCount,
        total: `${m.tasksDone}/${m.tasksTotal} tasks done (${m.tasksOpen} open)`,
        extra: m.activitiesCount > 0 ? `${pluralize(m.activitiesCount, 'logged activity', 'logged activities')}` : 'No reported issues today',
      }));

      const combinedRecords: QuestionRecordRow[] = [
        ...todayTasks.map(t => {
          const repReason = reasonByTaskId.get(t.id);
          const assigneeLabel = resolvedPerson
            ? `${resolvedPerson.displayName} (${resolvedPerson.roleLabel})`
            : formatTaskAssignee(t);
          return {
            id: `tsk-${t.id}`,
            primary: `Task: ${t.title}`,
            secondary: `${assigneeLabel} • ${t.category.replace('_', ' ')}${
              repReason ? ` • Reason: ${repReason.reason}` : t.description ? ` • ${t.description}` : ''
            }`,
            date: t.due_date || todayStr,
            status: t.is_completed ? 'Done' : 'Open',
            goatTag: t.goat_id ? normalizeTag(t.goat_id) : undefined,
            route: { tab: 'tasks' as AppView },
          };
        }),
        ...todayActivities.map(a => {
          const matchedW = dailyTaskWorkers.find(w => matchNameToPerson(a.user_name, w));
          const actorLabel = matchedW ? `${matchedW.full_name} (${matchedW.role})` : `${a.user_name} (${a.user_role || 'Staff'})`;
          const timeStr = formatActivityTime(a.timestamp);
          return {
            id: `act-${a.id}`,
            primary: `Activity (${actorLabel}): ${a.action}`,
            secondary: `${timeStr ? `${timeStr} • ` : ''}${a.details || a.category}`,
            date: (a.timestamp || '').slice(0, 10),
            status: a.category,
            route: { tab: 'activity_logs' as AppView },
          };
        }),
      ];

      const todayBriefing: string[] = [
        `Today (${todayStr}) on Daily Tasks: ${pluralize(todayTasks.length, 'task')} (${doneCount} done, ${openCount} open) and ${pluralize(todayActivities.length, 'Staff/Vet activity log')} across ${pluralize(memberSummaries.length, 'Staff/Vet team member')}.`,
      ];
      memberSummaries.forEach(m => {
        todayBriefing.push(
          `${m.label}: ${m.tasksDone}/${m.tasksTotal} Daily Tasks done (${m.tasksOpen} open), ${pluralize(m.activitiesCount, 'logged activity', 'logged activities')}${
            m.highlights.length > 0 ? ` — ${m.highlights.join('; ')}` : ''
          }.`
        );
      });

      const adviceText =
        openCount > 0
          ? `Follow up on ${pluralize(openCount, 'open Daily Task')} still pending today across your Staff and Vet team before shift close.`
          : `All ${todayTasks.length} Daily Tasks for today are completed across Staff and Vet.`;

      return {
        query,
        headline: resolvedPerson
          ? `Today's Daily Tasks: ${resolvedPerson.displayName} (${resolvedPerson.roleLabel})`
          : `Today's Daily Tasks & Staff/Vet Activities (${todayStr})`,
        summary: `${doneCount}/${todayTasks.length} tasks done (${openCount} open) • ${pluralize(todayActivities.length, 'activity log')}`,
        conversationalText: resolvedPerson
          ? `For today (${todayStr}), ${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) has ${pluralize(todayTasks.length, 'Daily Task')} (${doneCount} done, ${openCount} open) and ${pluralize(todayActivities.length, 'logged activity', 'logged activities')}.`
          : `For today (${todayStr}), there are ${pluralize(todayTasks.length, 'Daily Task')} (${doneCount} done, ${openCount} open) and ${pluralize(todayActivities.length, 'Staff/Vet activity', 'Staff/Vet activities')} logged across ${pluralize(memberSummaries.length, 'Staff/Vet team member')}.`,
        briefing: todayBriefing,
        recommendation: adviceText,
        appliedFilters: {
          domain: 'Daily Tasks & Activities',
          dateRangeLabel: `Today (${todayStr})`,
          startDate: todayStr,
          endDate: todayStr,
          filters,
          matchedCount: combinedRecords.length,
        },
        metrics: [
          { label: 'Tasks Today', value: `${doneCount} / ${todayTasks.length}` },
          { label: 'Open Today', value: String(openCount) },
          { label: 'Activities Today', value: String(todayActivities.length) },
          { label: 'Staff / Vet Team', value: String(memberSummaries.length) },
        ],
        groupedRows: groupedRows.length > 0 ? groupedRows : undefined,
        records: combinedRecords.slice(0, 50),
        route: { tab: 'tasks' },
        draftTask:
          openCount > 0
            ? {
                findingKey: `today-shift-checkin-${todayStr}`,
                title: `Complete ${pluralize(openCount, 'open Daily Task')} for today`,
                description: `Open today: ${todayTasks.filter(t => !t.is_completed).slice(0, 5).map(t => t.title).join('; ')}`,
                category: 'routine',
                due_date: todayStr,
                assigned_to_role: 'All',
                urgency: 'high',
              }
            : undefined,
      };
    }

    // -------------------------------------------------------------------------
    // SUB-CASE 3D: MISSED / OVERDUE / COMPLETED / SCHEDULED / ANIMAL TASKS
    // Uses cleaned Daily Tasks pool (excludes sold/dead goats, dismissed tasks, stale past auto-chores, Owners)
    // -------------------------------------------------------------------------
    if (resolvedPerson?.isOwnerOrNonDailyUser) {
      return {
        query,
        headline: `${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) is not on Daily Tasks`,
        summary: `Daily Tasks covers Staff and Vet team members only (${dailyTeamRosterSummary}).`,
        conversationalText: `${resolvedPerson.displayName} is registered as ${resolvedPerson.roleLabel} and is excluded from Daily Tasks. Registered Staff/Vet team: ${dailyTeamRosterSummary}.`,
        briefing: [`Daily Tasks applies strictly to Staff and Vet members: ${dailyTeamRosterSummary}.`],
        recommendation: `Ask about a Staff or Vet member, or ask "Open today tasks" to see all open Daily Tasks.`,
        appliedFilters: {
          domain: 'Daily Tasks',
          dateRangeLabel: win.label,
          filters: [`Person = ${resolvedPerson.displayName} (${resolvedPerson.roleLabel})`],
          matchedCount: 0,
        },
        metrics: [{ label: 'Matched Tasks', value: '0' }],
        records: [],
        route: { tab: 'tasks' },
      };
    }

    // Build deduplicated pool from Daily Tasks board + today's live Staff/Vet tasks
    const mergedTaskMap = new Map<string, (typeof dailySnapshot.todayAllTasks)[0]>();
    dailySnapshot.todayAllTasks.forEach(t => {
      mergedTaskMap.set(`${(t.title || '').trim().toLowerCase()}::${t.due_date || todayStr}`, t);
    });
    dailySnapshot.allDailyBoardTasks.forEach(t => {
      // Exclude stale past auto-generated daily operational chores unless user explicitly queried a past date range
      if (isAutoDailyChoreId(t.id) && t.due_date < todayStr && !win.start) return;
      const key = `${(t.title || '').trim().toLowerCase()}::${t.due_date || todayStr}`;
      if (!mergedTaskMap.has(key) || t.is_completed) {
        mergedTaskMap.set(key, t);
      }
    });
    let list = Array.from(mergedTaskMap.values());
    filters.push('Source = Daily Tasks');

    if (isMissedIntent || isOverdueIntent) {
      if (win.start || win.end) {
        list = list.filter(t => !t.is_completed && inWindow(t.due_date, win) && t.due_date <= todayStr);
        filters.push(`Status = Missed / Incomplete (${win.label})`);
      } else {
        list = list.filter(t => !t.is_completed && t.due_date < todayStr);
        filters.push(`Status = Missed / Overdue (due before ${todayStr})`);
      }
    } else if (isCompletedIntent) {
      list = list.filter(t => t.is_completed && inWindow(t.due_date, win));
      filters.push('Status = Completed');
    } else if (isScheduledFutureIntent) {
      list = list.filter(t => !t.is_completed && t.due_date > todayStr);
      filters.push(`Status = Scheduled (after ${todayStr})`);
    } else if (isPendingIntent) {
      list = list.filter(t => !t.is_completed && inWindow(t.due_date, win));
      filters.push('Status = Open');
    } else {
      list = list.filter(t => inWindow(t.due_date, win));
    }

    if (resolvedPerson?.worker) {
      const targetWorker = resolvedPerson.worker;
      const workerIsVet = (targetWorker.role || '').toLowerCase() === 'vet';
      const directlyMatched = list.filter(
        t =>
          matchNameToPerson(t.assigned_to_name, targetWorker) ||
          matchNameToPerson(t.completed_by, targetWorker) ||
          matchNameToPerson(dailySnapshot.getTaskCompletedByName(t), targetWorker)
      );

      if (directlyMatched.length > 0) {
        list = directlyMatched;
      } else {
        list = list.filter(t => {
          if (t.assigned_to_name && !matchNameToPerson(t.assigned_to_name, targetWorker)) return false;
          return workerIsVet ? isVetTaskItem(t) : isStaffTaskItem(t);
        });
      }
      filters.push(`Assignee = ${resolvedPerson.displayName} (${resolvedPerson.roleLabel})`);
    } else if (asksVetOnly) {
      list = list.filter(t => isVetTaskItem(t));
      filters.push('Role = Vet');
    } else if (asksStaffOnly) {
      list = list.filter(t => isStaffTaskItem(t));
      filters.push('Role = Staff');
    }

    if (mentionedAnimal) {
      list = list.filter(
        t => normalizeTag(t.goat_id || t.tag) === mentionedAnimal.tag || (t.title || '').toUpperCase().includes(mentionedAnimal.tag)
      );
      filters.push(`Animal = ${mentionedAnimal.tag}`);
    }

    // Optional topic keyword filter for specific task queries (e.g. "repair tasks", "machine task", "deworming tasks")
    const taskTopicStopWords = new Set([
      'task', 'tasks', 'todo', 'todos', 'chore', 'chores', 'job', 'jobs', 'work', 'assignment', 'assignments',
      'daily', 'shift', 'shifts', 'board', 'checklist', 'schedule', 'scheduled', 'upcoming', 'future',
      'open', 'pending', 'incomplete', 'remaining', 'overdue', 'missed', 'late', 'uncompleted',
      'completed', 'done', 'finished', 'closed', 'all', 'any', 'the', 'for', 'of', 'on', 'in', 'by', 'to', 'at', 'with',
      'show', 'list', 'get', 'find', 'check', 'view', 'give', 'tell', 'what', 'which', 'are', 'is', 'was', 'were',
      'who', 'has', 'have', 'my', 'our', 'me', 'us', 'farm', 'today', 'tomorrow', 'yesterday', 'week', 'month', 'year',
      'staff', 'vet', 'vets', 'veterinarian', 'team', 'worker', 'workers', 'employee', 'employees', 'member', 'members',
      'high', 'urgent', 'priority', 'normal', 'low', 'status', 'report', 'reports', 'about', 'related',
    ]);
    const taskTopicTerms = stripDateExpressions(qLower)
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter(tok => tok.length >= 3 && !taskTopicStopWords.has(tok))
      .filter(tok => !resolvedPerson || !resolvedPerson.displayName.toLowerCase().includes(tok))
      .filter(tok => !mentionedAnimal || !mentionedAnimal.tag.toLowerCase().includes(tok));

    if (taskTopicTerms.length > 0) {
      const exactAllMatches = list.filter(t => {
        const hay = `${t.title || ''} ${t.description || ''} ${t.category || ''} ${t.goat_id || ''} ${t.tag || ''} ${t.assigned_to_name || ''}`.toLowerCase();
        return taskTopicTerms.every(term => hay.includes(term));
      });
      const anyMatches =
        exactAllMatches.length > 0
          ? exactAllMatches
          : list.filter(t => {
              const hay = `${t.title || ''} ${t.description || ''} ${t.category || ''} ${t.goat_id || ''} ${t.tag || ''} ${t.assigned_to_name || ''}`.toLowerCase();
              return taskTopicTerms.some(term => hay.includes(term));
            });
      if (anyMatches.length > 0) {
        list = anyMatches;
        filters.push(`Keyword = "${taskTopicTerms.join(' ')}"`);
      }
    }

    list.sort((a, b) => (a.due_date || todayStr).localeCompare(b.due_date || todayStr));

    const overdueCount = list.filter(t => !t.is_completed && t.due_date < todayStr).length;
    const openCount = list.filter(t => !t.is_completed && t.due_date >= todayStr).length;
    const doneCount = list.filter(t => t.is_completed).length;

    const headline =
      isMissedIntent && resolvedPerson
        ? list.length > 0
          ? `${resolvedPerson.displayName} has ${pluralize(list.length, 'missed task')}`
          : `${resolvedPerson.displayName} has no missed tasks`
        : isCompletedIntent
        ? `${pluralize(list.length, 'completed Daily Task')}`
        : isScheduledFutureIntent
        ? `${pluralize(list.length, 'scheduled future task')}`
        : `${pluralize(list.length, 'matching Daily Task')}`;

    const followUpDraft: AdvisorTaskDraft | undefined =
      (isMissedIntent || isOverdueIntent) && list.length > 0
        ? {
            findingKey: `missed-tasks-${resolvedPerson ? resolvedPerson.displayName.toLowerCase().replace(/\s+/g, '-') : 'all'}-${todayStr}`,
            title: resolvedPerson
              ? `Follow up with ${resolvedPerson.displayName} on ${pluralize(list.length, 'missed task')}`
              : `Follow up on ${pluralize(list.length, 'missed / overdue task')}`,
            description: `Review and complete: ${list.slice(0, 5).map(t => `${t.title} (due ${t.due_date})`).join('; ')}`,
            category: 'routine',
            due_date: todayStr,
            assigned_to_role: resolvedPerson?.roleLabel === 'Vet' ? 'Vet' : 'Staff',
            urgency: 'high',
          }
        : undefined;

    const taskBriefing: string[] = [];
    if (list.length === 0) {
      if (isMissedIntent && resolvedPerson) {
        taskBriefing.push(
          `${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) has no missed or overdue Daily Tasks on record${win.start ? ` for ${win.label}` : ''}.`
        );
      } else {
        taskBriefing.push(`No matching Daily Tasks were found for this filter.`);
      }
    } else if (isMissedIntent || isOverdueIntent) {
      taskBriefing.push(
        resolvedPerson
          ? `${resolvedPerson.displayName} (${resolvedPerson.roleLabel}) has ${pluralize(list.length, 'missed or overdue task')}.`
          : `There are ${pluralize(list.length, 'missed or overdue Daily Task')} across Staff and Vet.`
      );
      list.slice(0, 5).forEach(t => {
        const repReason = reasonByTaskId.get(t.id);
        const owner = formatTaskAssignee(t);
        taskBriefing.push(
          `"${t.title}" (due ${t.due_date}, ${owner})${repReason ? ` — logged reason: "${repReason.reason}"` : ''}.`
        );
      });
    } else {
      taskBriefing.push(
        `Found ${pluralize(list.length, 'Daily Task')}: ${doneCount} completed, ${openCount} open, and ${overdueCount} overdue.`
      );
    }

    let groupedRows: QuestionGroupRow[] | undefined;
    if (
      groupDim === 'staff' ||
      groupDim === 'role' ||
      /\b(who\s+they'?re\s+assigned|who\s+is\s+assigned|by\s+assignee|by\s+worker|by\s+person|assigned\s+to\s+who)\b/.test(qLower)
    ) {
      const byPerson = new Map<string, { total: number; overdue: number; done: number }>();
      list.forEach(t => {
        const key = formatTaskAssignee(t);
        const cur = byPerson.get(key) || { total: 0, overdue: 0, done: 0 };
        cur.total += 1;
        if (t.is_completed) cur.done += 1;
        else if (t.due_date < todayStr) cur.overdue += 1;
        byPerson.set(key, cur);
      });
      groupedRows = Array.from(byPerson.entries())
        .map(([person, v]) => ({
          group: person,
          count: v.total,
          total: `${v.overdue} overdue`,
          extra: `${v.done} done`,
        }))
        .sort((a, b) => b.count - a.count);
    }

    const conversationalText =
      list.length === 0
        ? isMissedIntent && resolvedPerson
          ? `${resolvedPerson.displayName} doesn't have any missed or overdue Daily Tasks on record.`
          : `I didn't find any Daily Tasks matching that request.`
        : isMissedIntent && resolvedPerson
        ? `${resolvedPerson.displayName} has ${pluralize(list.length, 'missed task')} due before today.`
        : (isMissedIntent || isOverdueIntent) && !groupedRows
        ? `There ${list.length === 1 ? 'is' : 'are'} ${pluralize(list.length, 'overdue Daily Task')} right now.`
        : (isMissedIntent || isOverdueIntent) && groupedRows
        ? `Here is how the ${pluralize(list.length, 'overdue Daily Task')} break down across your Staff & Vet team.`
        : `I found ${pluralize(list.length, 'matching Daily Task')} (${overdueCount} overdue, ${openCount} open, ${doneCount} completed).`;

    return {
      query,
      headline,
      summary: `${overdueCount} overdue, ${openCount} open, ${doneCount} completed.`,
      conversationalText,
      briefing: taskBriefing,
      recommendation:
        overdueCount > 0
          ? `Prioritize the ${pluralize(overdueCount, 'overdue Daily Task')} — check logged reasons with the assigned Staff/Vet and reschedule or reassign.`
          : openCount > 0
          ? `Track completion of the ${pluralize(openCount, 'open Daily Task')} before end of shift.`
          : `All matched Daily Tasks are complete — no overdue backlog right now.`,
      appliedFilters: {
        domain: 'Daily Tasks',
        dateRangeLabel: (isMissedIntent || isOverdueIntent) && !win.start ? `Before ${todayStr}` : win.label,
        startDate: win.start,
        endDate: win.end,
        filters,
        matchedCount: list.length,
      },
      metrics: [
        { label: 'Matched Tasks', value: String(list.length) },
        { label: 'Overdue / Missed', value: String(overdueCount) },
        { label: 'Open Today+', value: String(openCount) },
        { label: 'Completed', value: String(doneCount) },
      ],
      groupedRows,
      records: list.slice(0, 40).map(t => {
        const repReason = reasonByTaskId.get(t.id);
        const assigneeLabel = resolvedPerson
          ? `${resolvedPerson.displayName} (${resolvedPerson.roleLabel})`
          : formatTaskAssignee(t);
        return {
          id: t.id,
          primary: t.title,
          secondary: repReason
            ? `${assigneeLabel} • ${t.category.replace('_', ' ')} • Reported reason: ${repReason.reason}`
            : `${assigneeLabel} • ${t.category.replace('_', ' ')}${t.description ? ` • ${t.description}` : ''}`,
          date: t.due_date,
          status: t.is_completed ? 'Done' : t.due_date < todayStr ? 'Missed / Overdue' : 'Open',
          goatTag: t.goat_id ? normalizeTag(t.goat_id) : undefined,
          route: { tab: 'tasks' },
        };
      }),
      route: { tab: 'tasks' },
      draftTask: followUpDraft,
    };
  }

  // =========================================================================
  // 4. EXPENSES (totals, averages, by category/month/day, keyword & amount filters)
  // =========================================================================
  if (/\b(expense|expenses|cost|costs|spend|spent|expenditure|feed cost|vet cost)\b/.test(qLower)) {
    let list = data.expenses.filter(e => !e.id.startsWith('exp-mort-') && inWindow(e.date, win));
    const filters: string[] = ['Operating expenses (excl. mortality write-offs)'];
    const catMatch = /\b(feed|vet|equipment|labor|other)\b/.exec(qNoDatesLower);
    if (catMatch && groupDim !== 'category') {
      const cat = catMatch[1];
      list = list.filter(e => (e.category || '').toLowerCase() === cat);
      filters.push(`Category = ${cat}`);
    }
    if (amountFilter) {
      list = list.filter(e => matchesAmountFilter(Number(e.amount) || 0, amountFilter));
      filters.push(`Amount ${amountFilter.label}`);
    }
    // Optional specific item/keyword filter (e.g. "hay expenses", "transport costs", "dewormer expenses")
    const expStop = new Set([
      'expense', 'expenses', 'cost', 'costs', 'spend', 'spent', 'expenditure', 'feed', 'vet',
      'equipment', 'labor', 'other', 'highest', 'largest', 'biggest', 'lowest', 'smallest', 'top',
      'above', 'over', 'under', 'below', 'between', 'more', 'less', 'than', 'least', 'most',
      'average', 'avg', 'total', 'sum', 'per', 'by', 'kes', 'ksh', 'usd',
    ]);
    const expKeywords = extractSearchTerms(stripDateExpressions(query)).filter(
      t => !expStop.has(t) && !/^\d+(?:\.\d+)?$/.test(t)
    );
    if (expKeywords.length > 0) {
      const kwFiltered = list.filter(e => {
        const hay = `${e.title || ''} ${e.notes || ''} ${e.category || ''} ${e.submitted_by || ''}`;
        return expKeywords.every(kw => fuzzyTokenMatchesText(kw, hay));
      });
      if (kwFiltered.length > 0 || expKeywords.length === 1) {
        list = kwFiltered;
        filters.push(`Keyword = ${expKeywords.join(' ')}`);
      }
    }

    const total = list.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const avg = list.length > 0 ? total / list.length : 0;

    const byGroup = new Map<string, { sum: number; count: number }>();
    list.forEach(e => {
      const key =
        groupDim === 'month'
          ? (e.date || 'Unknown').slice(0, 7)
          : groupDim === 'day'
          ? (e.date || 'Unknown').slice(0, 10)
          : e.category || 'Other';
      const cur = byGroup.get(key) || { sum: 0, count: 0 };
      cur.sum += Number(e.amount) || 0;
      cur.count += 1;
      byGroup.set(key, cur);
    });
    const groupedRows: QuestionGroupRow[] = Array.from(byGroup.entries())
      .map(([grp, v]) => ({
        group: grp,
        count: v.count,
        total: formatCurrency(v.sum),
        average: formatCurrency(v.sum / v.count),
        extra: total > 0 ? `${Math.round((v.sum / total) * 100)}% of total` : undefined,
      }))
      .sort((a, b) =>
        groupDim === 'month' || groupDim === 'day'
          ? b.group.localeCompare(a.group)
          : (byGroup.get(b.group)?.sum || 0) - (byGroup.get(a.group)?.sum || 0)
      );

    const wantsHighestExp = /\b(highest|largest|biggest|most\s+expensive|top)\b/.test(qLower);
    const wantsLowestExp = /\b(lowest|smallest|cheapest)\b/.test(qLower);
    const sortedExp = [...list].sort((a, b) => {
      if (wantsHighestExp) return (Number(b.amount) || 0) - (Number(a.amount) || 0);
      if (wantsLowestExp) return (Number(a.amount) || 0) - (Number(b.amount) || 0);
      return (b.date || '').localeCompare(a.date || '');
    });

    const expBriefing: string[] = [];
    if (list.length === 0) {
      expBriefing.push(`No operating expenses were recorded during ${win.label}.`);
    } else {
      const topCat = groupedRows[0];
      const largestEntry = [...list].sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0))[0];
      expBriefing.push(
        `Operating expenses totaled ${formatCurrency(total)} across ${list.length} entry(ies) during ${win.label} (average ${formatCurrency(avg)} per entry).`
      );
      if (topCat) {
        expBriefing.push(
          `Largest spending group: ${topCat.group} at ${topCat.total}${topCat.extra ? ` (${topCat.extra})` : ''} across ${topCat.count} entry(ies).`
        );
      }
      if (largestEntry) {
        expBriefing.push(
          `Highest single expense: "${largestEntry.title}" (${largestEntry.category}) for ${formatCurrency(largestEntry.amount)} on ${largestEntry.date}.`
        );
      }
    }

    const topExpCat = groupedRows[0];
    const topExpShare = topExpCat && total > 0 ? Math.round(((byGroup.get(topExpCat.group)?.sum || 0) / total) * 100) : 0;

    return {
      query,
      headline: `${formatCurrency(total)} total operating expenses (${pluralize(list.length, 'entry', 'entries')})`,
      summary: `Average expense ${formatCurrency(avg)} across ${pluralize(byGroup.size, groupDim === 'month' ? 'month' : groupDim === 'day' ? 'day' : 'category', groupDim === 'month' ? 'months' : groupDim === 'day' ? 'days' : 'categories')} (${win.label}).`,
      conversationalText:
        list.length === 0
          ? `No operating expenses matched your filter for ${win.label}.`
          : `Operating expenses totaled ${formatCurrency(total)} across ${pluralize(list.length, 'entry', 'entries')} for ${win.label} (averaging ${formatCurrency(avg)} per entry).`,
      briefing: expBriefing,
      recommendation:
        list.length === 0
          ? `No operating expenses logged for ${win.label}. Keep recording feed, vet, and labor costs consistently so the Advisor can track cost trends and margins.`
          : topExpCat && topExpShare >= 45
          ? `${topExpCat.group} accounts for ${topExpShare}% of total spend (${topExpCat.total}). Audit supplier pricing, bulk-buy discounts, or usage efficiency in ${topExpCat.group} for the biggest cost savings.`
          : `Spend is spread across ${pluralize(byGroup.size, 'category', 'categories')}, led by ${topExpCat?.group || 'operating costs'}. Open Farm Insights → Finances & Costs to compare against the previous period and sales revenue.`,
      appliedFilters: {
        domain: 'Expenses',
        dateRangeLabel: win.label,
        startDate: win.start,
        endDate: win.end,
        filters,
        matchedCount: list.length,
      },
      metrics: [
        { label: 'Total Spend', value: formatCurrency(total) },
        { label: 'Avg Entry', value: formatCurrency(avg) },
        { label: 'Entries', value: String(list.length) },
      ],
      groupedRows,
      records: sortedExp.slice(0, 40).map(e => ({
        id: e.id,
        primary: e.title,
        secondary: `${e.category}${e.notes ? ` • ${e.notes}` : ''}`,
        date: e.date,
        value: formatCurrency(e.amount),
        status: e.category,
        route: { tab: 'reports', subTab: 'expenses' },
      })),
      route: { tab: 'reports', subTab: 'expenses' },
    };
  }

  // =========================================================================
  // 5. SALES & SOLD ANIMALS (merges sales ledger + Sold goats/kids, deduplicated,
  //    with buying price vs selling price net profit calculation, date range,
  //    breed, gender, buyer, price threshold, and grouping support)
  // =========================================================================
  if (/\b(sale|sales|revenue|sold|buyer|buyers|income|buying\s+price|selling\s+price)\b/.test(qLower)) {
    let salesList = data.sales.filter(s => inWindow(s.sale_date, win));
    const filters: string[] = [];
    if (mentionedAnimal) {
      salesList = salesList.filter(s => normalizeTag(s.goat_id) === mentionedAnimal.tag);
      filters.push(`Goat = ${mentionedAnimal.tag}`);
    }

    // Detect if user filtered by a specific buyer name present in the sales ledger
    const uniqueBuyers = Array.from(
      new Set(data.sales.map(s => (s.buyer_name || '').trim()).filter(b => b.length >= 3))
    ).sort((a, b) => b.length - a.length);
    const matchedBuyer = uniqueBuyers.find(b => {
      const escaped = b.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`\\b${escaped}\\b`, 'i').test(qNoDatesLower);
    });
    if (matchedBuyer) {
      salesList = salesList.filter(s => (s.buyer_name || '').trim().toLowerCase() === matchedBuyer.toLowerCase());
      filters.push(`Buyer = ${matchedBuyer}`);
    }

    const salesGenderFilter: 'Female' | 'Male' | null = /\b(female|females|doe|does)\b/.test(qNoDatesLower)
      ? 'Female'
      : /\b(male|males|buck|bucks)\b/.test(qNoDatesLower)
      ? 'Male'
      : null;
    if (salesGenderFilter) filters.push(`Gender = ${salesGenderFilter}`);
    if (breedFilter.labels.length > 0) filters.push(`Breed = ${breedFilter.labels.join(' / ')}`);
    if (amountFilter) filters.push(`Selling Price ${amountFilter.label}`);

    // Deduplicated unified sold animals list (sales records + goats/kids marked Sold)
    type UnifiedSoldRow = {
      id: string;
      tag: string;
      breed: string;
      gender: string;
      primary: string;
      secondary?: string;
      date?: string;
      buyingPrice: number;
      price: number;
      netProfit: number;
      buyer: string;
      hasSaleEntry: boolean;
    };
    const soldMap = new Map<string, UnifiedSoldRow>();

    salesList.forEach(s => {
      const tag = normalizeTag(s.goat_id);
      const goat = data.goats.find(g => normalizeTag(g.tag_number) === tag);
      const kid = !goat ? data.kidGrowthRecords.find(k => normalizeTag(k.kid_tag) === tag) : undefined;
      const breed = goat?.breed || kid?.breed || 'Unknown';
      const gender = goat?.gender || kid?.gender || 'Unknown';
      if (!matchesBreedFilters(breed, breedFilter)) return;
      if (salesGenderFilter && gender !== salesGenderFilter) return;
      const priceNum = Number(s.price) || 0;
      if (!matchesAmountFilter(priceNum, amountFilter)) return;

      const buyingPrice = Number(s.purchase_price ?? goat?.purchase_price ?? 0);
      const netProfit = s.profit_loss != null ? Number(s.profit_loss) : priceNum - buyingPrice;
      const profitSign = netProfit >= 0 ? '+' : '-';
      const metaPrefix = [
        breed !== 'Unknown' ? `${breed} (${gender})` : '',
        s.group ? `Group ${s.group}` : '',
      ]
        .filter(Boolean)
        .join(' • ');
      const priceBreakdown = `Buying: ${buyingPrice === 0 ? `${formatCurrency(0)} (Farm-born)` : formatCurrency(buyingPrice)} • Selling: ${formatCurrency(priceNum)} • Net Profit: ${profitSign}${formatCurrency(Math.abs(netProfit))}`;

      soldMap.set(tag || s.id, {
        id: s.id,
        tag,
        breed,
        gender,
        primary: `Goat ${tag}${goat?.name ? ` (${goat.name})` : ''} → ${s.buyer_name || 'Walk-in Buyer'}`,
        secondary: metaPrefix ? `${metaPrefix} • ${priceBreakdown}` : priceBreakdown,
        date: s.sale_date,
        buyingPrice,
        price: priceNum,
        netProfit,
        buyer: s.buyer_name || 'Walk-in Buyer',
        hasSaleEntry: true,
      });
    });

    // When asking about sold animals without a narrow date range, buyer, or price filter, also include Sold-status goats/kids missing a ledger row
    const includeRegistrySold = !win.start && !win.end && !matchedBuyer && !amountFilter;
    if (includeRegistrySold) {
      data.goats
        .filter(g => g.status === 'Sold' && (!mentionedAnimal || normalizeTag(g.tag_number) === mentionedAnimal.tag))
        .filter(g => matchesBreedFilters(g.breed, breedFilter))
        .filter(g => !salesGenderFilter || g.gender === salesGenderFilter)
        .forEach(g => {
          const tag = normalizeTag(g.tag_number);
          if (tag && !soldMap.has(tag)) {
            const buyingPrice = Number(g.purchase_price || 0);
            soldMap.set(tag, {
              id: `sold-g-${g.id}`,
              tag,
              breed: g.breed || 'Unknown',
              gender: g.gender || 'Unknown',
              primary: `Goat ${tag}${g.name ? ` (${g.name})` : ''} — Marked Sold`,
              secondary: `${g.breed} • ${g.gender}${g.group ? ` • Group ${g.group}` : ''} • Buying: ${formatCurrency(buyingPrice)} • Selling price not logged in Sales ledger`,
              buyingPrice,
              price: 0,
              netProfit: 0,
              buyer: 'Unrecorded Buyer',
              hasSaleEntry: false,
            });
          }
        });

      data.kidGrowthRecords
        .filter(k => k.status === 'Sold' && (!mentionedAnimal || normalizeTag(k.kid_tag) === mentionedAnimal.tag))
        .filter(k => matchesBreedFilters(k.breed, breedFilter))
        .filter(k => !salesGenderFilter || k.gender === salesGenderFilter)
        .forEach(k => {
          const tag = normalizeTag(k.kid_tag);
          if (tag && !soldMap.has(tag)) {
            soldMap.set(tag, {
              id: `sold-k-${k.id}`,
              tag,
              breed: k.breed || 'Unknown',
              gender: k.gender || 'Unknown',
              primary: `Kid ${tag} (${k.breed}) — Marked Sold`,
              secondary: `Kids Registry • Dam: ${k.dam_tag || '—'} • Buying: ${formatCurrency(0)} • Selling price not logged in Sales ledger`,
              date: k.dob,
              buyingPrice: 0,
              price: 0,
              netProfit: 0,
              buyer: 'Unrecorded Buyer',
              hasSaleEntry: false,
            });
          }
        });
    }

    const wantsProfitSort = /\b(profit|profitable|margin)\b/.test(qLower);
    const wantsLossOnly = /\b(at\s+a\s+loss|sold\s+at\s+loss|loss\s+sales?|losses)\b/.test(qLower);
    const wantsHighestSale = /\b(highest|largest|biggest|most\s+expensive|most\s+profitable|top|best)\b/.test(qLower);
    const wantsLowestSale = /\b(lowest|cheapest|smallest|least\s+profitable|worst)\b/.test(qLower);

    let unifiedSold = Array.from(soldMap.values());
    if (wantsLossOnly) {
      unifiedSold = unifiedSold.filter(x => x.hasSaleEntry && x.netProfit < 0);
      filters.push('Net Profit < 0 (Sold at Loss)');
    }
    unifiedSold.sort((a, b) => {
      if (wantsHighestSale) return wantsProfitSort ? b.netProfit - a.netProfit : b.price - a.price;
      if (wantsLowestSale) return wantsProfitSort ? a.netProfit - b.netProfit : a.price - b.price;
      return (b.date || '').localeCompare(a.date || '');
    });

    const unloggedPriceCount = unifiedSold.filter(x => !x.hasSaleEntry).length;
    const pricedSales = unifiedSold.filter(x => x.hasSaleEntry);
    const total = pricedSales.reduce((s, x) => s + x.price, 0);
    const totalBuyingCost = pricedSales.reduce((s, x) => s + x.buyingPrice, 0);
    const totalNetProfit = pricedSales.reduce((s, x) => s + x.netProfit, 0);
    const avg = pricedSales.length > 0 ? total / pricedSales.length : 0;
    const netSign = totalNetProfit >= 0 ? '+' : '-';

    let groupedRows: QuestionGroupRow[] | undefined;
    if (groupDim === 'breed' || groupDim === 'month' || groupDim === 'day' || groupDim === 'buyer' || (pricedSales.length > 0 && !win.start)) {
      const grpMap = new Map<string, { sum: number; buy: number; net: number; count: number }>();
      const source = groupDim === 'breed' ? unifiedSold : pricedSales;
      source.forEach(s => {
        const key =
          groupDim === 'breed'
            ? s.breed
            : groupDim === 'month'
            ? (s.date || 'Unknown').slice(0, 7)
            : groupDim === 'day'
            ? (s.date || 'Unknown').slice(0, 10)
            : s.buyer;
        const cur = grpMap.get(key) || { sum: 0, buy: 0, net: 0, count: 0 };
        cur.sum += s.price;
        cur.buy += s.buyingPrice;
        cur.net += s.netProfit;
        cur.count += 1;
        grpMap.set(key, cur);
      });
      if (grpMap.size > 0 && (groupDim !== null || grpMap.size > 1)) {
        groupedRows = Array.from(grpMap.entries())
          .map(([grp, v]) => ({
            group: grp,
            count: v.count,
            total: formatCurrency(v.sum),
            average: formatCurrency(v.sum / v.count),
            extra: `Buying: ${formatCurrency(v.buy)} · Net: ${v.net >= 0 ? '+' : '-'}${formatCurrency(Math.abs(v.net))}`,
          }))
          .sort((a, b) =>
            groupDim === 'month' || groupDim === 'day'
              ? b.group.localeCompare(a.group)
              : (grpMap.get(b.group)?.sum || 0) - (grpMap.get(a.group)?.sum || 0)
          );
      }
    }

    const salesScopeDesc = [
      breedFilter.labels.length > 0 ? breedFilter.labels.join('/') : '',
      salesGenderFilter ? salesGenderFilter.toLowerCase() : '',
    ]
      .filter(Boolean)
      .join(' ');

    const salesBriefing: string[] =
      unifiedSold.length === 0
        ? [`No ${salesScopeDesc ? `${salesScopeDesc} ` : ''}sales were recorded during ${win.label}.`]
        : [
            `Found ${pluralize(unifiedSold.length, salesScopeDesc ? `${salesScopeDesc} sale` : 'sold animal')} (${win.label}): Selling Total ${formatCurrency(total)} vs Buying Cost ${formatCurrency(totalBuyingCost)} = Net Profit ${netSign}${formatCurrency(Math.abs(totalNetProfit))}${pricedSales.length > 0 ? ` (avg selling price ${formatCurrency(avg)})` : ''}.`,
            ...(unloggedPriceCount > 0
              ? [`${pluralize(unloggedPriceCount, 'animal')} marked "Sold" in the herd/kids registry do not yet have a matching price entry in the Sales ledger.`]
              : []),
            ...(groupedRows && groupedRows[0]
              ? [`Top group: ${groupedRows[0].group} (${pluralize(groupedRows[0].count, 'animal')}, ${groupedRows[0].total}).`]
              : []),
          ];

    const salesAdvice =
      unifiedSold.length === 0
        ? `No animals sold in ${win.label}. Review market-ready bucks and surplus weaned kids if you need cashflow to offset monthly feed expenses.`
        : unloggedPriceCount > 0
        ? `Record missing sale prices and buyer names for the ${pluralize(unloggedPriceCount, 'Sold-status animal')} not in the Sales ledger so your farm profit & loss stays accurate.`
        : totalNetProfit < 0
        ? `Recorded sales in ${win.label} resulted in a net loss of ${formatCurrency(Math.abs(totalNetProfit))} (Selling ${formatCurrency(total)} vs Buying ${formatCurrency(totalBuyingCost)}). Review acquisition costs and target minimum selling prices.`
        : groupedRows && groupedRows.length === 1 && unifiedSold.length >= 3
        ? `All ${unifiedSold.length} recorded sales went to a single buyer (${groupedRows[0].group}). Building relationships with 2–3 buyers helps protect your average price (${formatCurrency(avg)}).`
        : `Net sales profit stands at ${netSign}${formatCurrency(Math.abs(totalNetProfit))} across ${pluralize(unifiedSold.length, 'sold animal')}. Compare against operating expenses in Finances to monitor overall farm margin.`;

    return {
      query,
      headline: `${pluralize(unifiedSold.length, salesScopeDesc ? `${salesScopeDesc} sold animal` : 'sold animal')} (Selling ${formatCurrency(total)} · Net ${netSign}${formatCurrency(Math.abs(totalNetProfit))})`,
      summary: `Buying ${formatCurrency(totalBuyingCost)} vs Selling ${formatCurrency(total)} = Net Profit ${netSign}${formatCurrency(Math.abs(totalNetProfit))} (${win.label}).`,
      conversationalText:
        unifiedSold.length === 0
          ? `There are 0 ${salesScopeDesc ? `${salesScopeDesc} ` : ''}sales recorded for ${win.label}${matchedBuyer ? ` to ${matchedBuyer}` : ''}.`
          : `You recorded ${pluralize(unifiedSold.length, salesScopeDesc ? `${salesScopeDesc} sale` : 'sale')} for ${win.label}${matchedBuyer ? ` to ${matchedBuyer}` : ''}: total selling price ${formatCurrency(total)} against buying cost of ${formatCurrency(totalBuyingCost)}, giving a net ${totalNetProfit >= 0 ? 'profit' : 'loss'} of ${netSign}${formatCurrency(Math.abs(totalNetProfit))}.`,
      briefing: salesBriefing,
      recommendation: salesAdvice,
      appliedFilters: {
        domain: 'Sales & Sold Animals',
        dateRangeLabel: win.label,
        startDate: win.start,
        endDate: win.end,
        filters: filters.length ? filters : ['Status = Sold + Sales ledger'],
        matchedCount: unifiedSold.length,
      },
      metrics: [
        { label: 'Sold Animals', value: String(unifiedSold.length) },
        { label: 'Buying Cost', value: formatCurrency(totalBuyingCost) },
        { label: 'Selling Total', value: formatCurrency(total) },
        { label: totalNetProfit >= 0 ? 'Net Profit' : 'Net Loss', value: `${netSign}${formatCurrency(Math.abs(totalNetProfit))}` },
      ],
      groupedRows,
      records: unifiedSold.slice(0, 50).map(s => ({
        id: s.id,
        primary: s.primary,
        secondary: s.secondary,
        date: s.date,
        value: s.hasSaleEntry
          ? `Net ${s.netProfit >= 0 ? '+' : '-'}${formatCurrency(Math.abs(s.netProfit))}`
          : 'No ledger price',
        status: 'Sold',
        goatTag: s.tag,
        route: { tab: 'reports', subTab: 'sales' },
      })),
      route: { tab: 'reports', subTab: 'sales' },
    };
  }

  // =========================================================================
  // 5.5. STOCK MOVEMENTS & USAGE HISTORY (with explicit zero-movement awareness!)
  // =========================================================================
  const allStockItems = getAllUnifiedStockItems(data);
  const specificStockMatches = !mentionedAnimal && !mentionedWorker ? findMatchingStockItems(query, allStockItems) : [];

  const isStockMovementIntent =
    /\b(stock\s+movements?|inventory\s+movements?|stock\s+history|stock\s+usage|input\s+usage|stock\s+issues?|stock\s+issued|stock\s+received|stock\s+transfers?|stock\s+adjustments?|movement\s+logs?|stock\s+consumption|consumption\s+log)\b/.test(
      qLower
    ) ||
    (/\bmovements?\b/.test(qLower) &&
      (/\b(stock|inventory|feed|fodder|medication|medical|input|supply|supplies)\b/.test(qLower) || specificStockMatches.length > 0));

  if (isStockMovementIntent) {
    const allMovements = [...data.stockMovements].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    let list = allMovements.filter(sm => inWindow(sm.date, win));
    const filters: string[] = [];

    if (/\b(received|restock|restocked|incoming|inflow)\b/.test(qLower)) {
      list = list.filter(sm => sm.movement_type === 'Stock Received');
      filters.push('Type = Stock Received');
    } else if (/\b(issue|issued|consumption|consumed|usage|used|outflow)\b/.test(qLower)) {
      list = list.filter(sm => sm.movement_type === 'Issue' || sm.movement_type === 'Consumption');
      filters.push('Type = Issue / Consumption');
    } else if (/\b(transfer|transferred)\b/.test(qLower)) {
      list = list.filter(sm => sm.movement_type === 'Transfer');
      filters.push('Type = Transfer');
    } else if (/\b(adjustment|adjusted)\b/.test(qLower)) {
      list = list.filter(sm => sm.movement_type === 'Adjustment');
      filters.push('Type = Adjustment');
    }

    if (/\b(medical|medication|medications|medicine|drug|drugs)\b/.test(qLower)) {
      list = list.filter(sm => sm.inventory_category === 'Medications');
      filters.push('Category = Medications');
    } else if (/\b(fodder|hay|silage)\b/.test(qLower)) {
      list = list.filter(sm => sm.inventory_category === 'Fodder');
      filters.push('Category = Fodder');
    } else if (/\b(feed|feeds|supplement|mineral)\b/.test(qLower)) {
      list = list.filter(sm => sm.inventory_category === 'Feeds & Supplements');
      filters.push('Category = Feeds & Supplements');
    } else if (/\b(farm\s+inputs?|inputs?)\b/.test(qLower)) {
      list = list.filter(sm => sm.inventory_category === 'Farm Inputs');
      filters.push('Category = Farm Inputs');
    }

    if (specificStockMatches.length > 0) {
      const matchedIds = new Set(specificStockMatches.map(i => i.id));
      const matchedNames = new Set(specificStockMatches.map(i => i.name.toLowerCase()));
      list = list.filter(
        sm => matchedIds.has(sm.item_id) || matchedNames.has((sm.item_name || '').toLowerCase())
      );
      filters.push(`Item = ${specificStockMatches.slice(0, 3).map(i => i.name).join(', ')}`);
    }

    if (mentionedWorker) {
      const nl = mentionedWorker.name.toLowerCase();
      list = list.filter(sm => (sm.handled_by || '').toLowerCase().includes(nl));
      filters.push(`Handled by = ${mentionedWorker.name}`);
    }

    const totalAllMovements = allMovements.length;
    const latestOverall = allMovements[0];

    // Case A: ZERO stock movements recorded anywhere in the system
    if (totalAllMovements === 0) {
      return {
        query,
        headline: `No stock movements recorded yet`,
        summary: `0 stock movements on file across ${pluralize(allStockItems.length, 'tracked inventory item')}.`,
        conversationalText: `There are currently no stock movements recorded in the system, even though you have ${pluralize(allStockItems.length, 'inventory item')} on file. Because no stock issues, consumption, or restocks have been logged yet, the Advisor cannot calculate daily burn rates or runout dates.`,
        briefing: [
          `0 stock movement entries exist in your saved records across ${pluralize(allStockItems.length, 'tracked inventory item')}.`,
          `Without stock issue and restock logs, current stock balances are static and estimated days remaining cannot be forecast.`,
        ],
        recommendation: `Start logging every feed issue, medication consumption, and supplier restock under Feed & Supply → Stock Movements. Once daily movements are recorded, the Advisor will automatically calculate usage rates, runout dates, and smart reorder alerts.`,
        appliedFilters: {
          domain: 'Stock Movements',
          dateRangeLabel: win.label,
          filters: filters.length > 0 ? filters : ['All stock movements'],
          matchedCount: 0,
        },
        metrics: [
          { label: 'Movements Logged', value: '0' },
          { label: 'Tracked Stock Items', value: String(allStockItems.length) },
          { label: 'Usage Tracking', value: 'Not Active' },
        ],
        records: [],
        route: { tab: 'feed_supply', subTab: 'movements' },
        draftTask: {
          findingKey: `start-stock-movement-logging-${todayStr}`,
          title: `Log daily feed & medication stock movements`,
          description: `Record every feed issue, medication dose, and supplier delivery under Stock Movements so inventory levels and runout forecasts stay accurate.`,
          category: 'feeding',
          due_date: todayStr,
          assigned_to_role: 'Staff',
          urgency: 'normal',
        },
      };
    }

    // Case B: Movements exist overall, but 0 matched this specific filter / date range / item
    if (list.length === 0) {
      return {
        query,
        headline: `No stock movements matched (${win.label})`,
        summary: `0 matching movements • ${pluralize(totalAllMovements, 'total movement')} exist in all-time history.`,
        conversationalText: `There are no stock movements matching your filter for ${win.label.toLowerCase()}. Your last recorded movement on the farm was on ${latestOverall.date} (${latestOverall.item_name} — ${latestOverall.movement_type} ${latestOverall.quantity} ${latestOverall.unit}).`,
        briefing: [
          `0 stock movements matched the selected filter (${filters.length > 0 ? filters.join(', ') : win.label}).`,
          `Across all dates, ${pluralize(totalAllMovements, 'stock movement')} are recorded. Most recent: ${latestOverall.date} — ${latestOverall.item_name} (${latestOverall.movement_type} ${latestOverall.quantity} ${latestOverall.unit}${latestOverall.handled_by ? `, by ${latestOverall.handled_by}` : ''}).`,
        ],
        recommendation: `Verify with staff whether recent feed issues, treatments, or deliveries went unlogged since ${latestOverall.date}, or check all-time stock movements if no inventory was moved during ${win.label}.`,
        appliedFilters: {
          domain: 'Stock Movements',
          dateRangeLabel: win.label,
          startDate: win.start,
          endDate: win.end,
          filters: filters.length > 0 ? filters : ['All stock movements'],
          matchedCount: 0,
        },
        metrics: [
          { label: 'Matched Movements', value: '0' },
          { label: 'All-Time Movements', value: String(totalAllMovements) },
          { label: 'Last Logged', value: latestOverall.date || '—' },
        ],
        records: [],
        route: { tab: 'feed_supply', subTab: 'movements' },
      };
    }

    // Case C: Movements found!
    const issuedList = list.filter(sm => sm.movement_type === 'Issue' || sm.movement_type === 'Consumption');
    const receivedList = list.filter(sm => sm.movement_type === 'Stock Received');
    const otherList = list.filter(
      sm => sm.movement_type !== 'Issue' && sm.movement_type !== 'Consumption' && sm.movement_type !== 'Stock Received'
    );

    const byItem = new Map<string, { count: number; issued: number; received: number; unit: string; latest: string }>();
    list.forEach(sm => {
      const name = sm.item_name || 'Unknown Item';
      const cur = byItem.get(name) || { count: 0, issued: 0, received: 0, unit: sm.unit || '', latest: sm.date };
      cur.count += 1;
      if (sm.movement_type === 'Issue' || sm.movement_type === 'Consumption') cur.issued += Number(sm.quantity) || 0;
      if (sm.movement_type === 'Stock Received') cur.received += Number(sm.quantity) || 0;
      if (sm.date > cur.latest) cur.latest = sm.date;
      byItem.set(name, cur);
    });

    const groupedRows: QuestionGroupRow[] = Array.from(byItem.entries())
      .map(([name, v]) => ({
        group: name,
        count: v.count,
        total: v.issued > 0 ? `Out: ${v.issued.toFixed(1).replace(/\.0$/, '')} ${v.unit}` : undefined,
        extra: v.received > 0 ? `In: ${v.received.toFixed(1).replace(/\.0$/, '')} ${v.unit}` : `Last: ${v.latest}`,
      }))
      .sort((a, b) => b.count - a.count);

    const topItem = groupedRows[0];
    const daysSinceLast = latestOverall?.date ? diffDays(todayStr, latestOverall.date) : 0;

    return {
      query,
      headline: `${pluralize(list.length, 'stock movement')} (${win.label})`,
      summary: `${issuedList.length} issued/consumed • ${receivedList.length} restocked${otherList.length > 0 ? ` • ${otherList.length} adjustment/transfer` : ''} across ${pluralize(byItem.size, 'item')}.`,
      conversationalText: `I found ${pluralize(list.length, 'stock movement')} for ${win.label.toLowerCase()} across ${pluralize(byItem.size, 'item')} (${issuedList.length} issues/consumption, ${receivedList.length} restocks). Most active item: ${topItem.group} (${pluralize(topItem.count, 'movement')}).`,
      briefing: [
        `Recorded ${pluralize(list.length, 'stock movement')} (${issuedList.length} issues/consumption, ${receivedList.length} restocks) across ${pluralize(byItem.size, 'inventory item')}.`,
        ...list.slice(0, 5).map(
          sm => `${sm.date}: ${sm.item_name} — ${sm.movement_type} ${sm.quantity} ${sm.unit} (${sm.inventory_category}${sm.handled_by ? `, handled by ${sm.handled_by}` : ''}).`
        ),
      ],
      recommendation:
        daysSinceLast >= 7
          ? `Your latest stock movement was ${daysSinceLast} days ago (${latestOverall.date}). Remind staff to log feed and medication issues daily so stock balances and runout forecasts remain trustworthy.`
          : issuedList.length > 0 && receivedList.length === 0
          ? `All ${issuedList.length} matched movements are outgoing consumption with zero restocks logged. Review Farm Insights → Stock & Reorder for high-use items like ${topItem.group} before hitting minimum thresholds.`
          : `${topItem.group} had the highest movement frequency (${pluralize(topItem.count, 'log')}). Cross-check its remaining balance and supplier lead time to stay ahead of stockouts.`,
      appliedFilters: {
        domain: 'Stock Movements',
        dateRangeLabel: win.label,
        startDate: win.start,
        endDate: win.end,
        filters: filters.length > 0 ? filters : ['All stock movements'],
        matchedCount: list.length,
      },
      metrics: [
        { label: 'Movements', value: String(list.length) },
        { label: 'Issues / Used', value: String(issuedList.length) },
        { label: 'Restocked', value: String(receivedList.length) },
        { label: 'Items Moved', value: String(byItem.size) },
      ],
      groupedRows: groupedRows.slice(0, 12),
      records: list.slice(0, 50).map(sm => ({
        id: sm.id,
        primary: `${sm.item_name} — ${sm.movement_type}`,
        secondary: `${sm.inventory_category}${sm.handled_by ? ` • By: ${sm.handled_by}` : ''}${sm.notes ? ` • ${sm.notes}` : ''}`,
        date: sm.date,
        value: `${sm.quantity} ${sm.unit}`,
        status: sm.movement_type,
        route: { tab: 'feed_supply', subTab: 'movements' },
      })),
      route: { tab: 'feed_supply', subTab: 'movements' },
    };
  }

  // =========================================================================
  // 6. INVENTORY / STOCK (plurals, medical stock, feeds, fodder, inputs, fuzzy item lookup)
  // Guarded against machinery/equipment queries (e.g. "feed mixer machine", "water pump")
  // =========================================================================
  const hasExplicitEquipmentCue = /\b(equipment|equipments|machinery|machines?|tools?|implements?|devices?|appliances?|vehicles?|tractors?|pumps?|generators?|chaff\s+cutters?|weighing\s+scales?|scales?|sprayers?|decommissioned|maintenance|repair|repairs|broken|faulty|servicing)\b/.test(
    qLower
  );
  const asksMedicalCategory = /\b(medication|medications|medicine|medicines|meds|drug|drugs|pharmacy|antibiotic|antibiotics|dewormer|dewormers|acaricide|acaricides|drench|vet\s+stocks?)\b/.test(qLower) ||
    (/\bmedical\b/.test(qLower) && /\b(stocks?|inventory|inventories|supply|supplies|remain|remains|remaining|left|available|level|levels|reorder|restock|empty|low|on\s+hand|how\s+much|how\s+many)\b/.test(qLower));
  const asksFodderCategory = /\b(fodder|fodders|hay|hays|silage|silages|napier|lucerne|rhodes|forage|pasture)\b/.test(qLower);
  const asksFeedCategory = /\b(feed|feeds|concentrate|concentrates|pellets|supplement|supplements|mineral|minerals|salt|salts|lick|licks|molasses|bran|dairy\s+meal)\b/.test(qLower);
  const asksInputCategory = /\b(farm\s+inputs?|inputs?|supplies|fertilizer|fertilizers|seeds?|pesticide|pesticides|herbicide|herbicides|soil\s+conditioner|planting\s+supplies)\b/.test(qLower);
  const hasStockIntent =
    !hasExplicitEquipmentCue &&
    (/\b(stocks?|inventory|inventories|reorder|restock|low\s+stock|out\s+of\s+stock|empty\s+stock|on\s+hand|remain|remains|remaining)\b/.test(qLower) ||
      asksMedicalCategory ||
      asksFodderCategory ||
      asksFeedCategory ||
      asksInputCategory ||
      specificStockMatches.length > 0);

  if (hasStockIntent) {
    let list = allStockItems;
    const filters: string[] = [];

    if (specificStockMatches.length > 0) {
      list = specificStockMatches;
      filters.push(`Item match = "${extractSearchTerms(query).join(' ')}"`);
    } else {
      if (/\blow|empty|out of stock|reorder|restock|shortage\b/.test(qLower)) {
        list = list.filter(i => i.qty <= 0 || i.qty <= i.min);
        filters.push('Quantity <= Minimum threshold');
      }
      if (asksMedicalCategory) {
        list = list.filter(i => i.category === 'Medication');
        filters.push('Category = Medication');
      } else if (asksFodderCategory) {
        list = list.filter(i => i.category === 'Fodder');
        filters.push('Category = Fodder');
      } else if (asksFeedCategory) {
        list = list.filter(i => i.category === 'Feed');
        filters.push('Category = Feed');
      } else if (asksInputCategory) {
        list = list.filter(i => i.category === 'Farm Input');
        filters.push('Category = Farm Input');
      }
    }

    const emptyItems = list.filter(i => i.qty <= 0);
    const lowItems = list.filter(i => i.qty > 0 && i.qty <= i.min);
    const healthyItems = list.filter(i => i.qty > i.min);

    // Check 14-day stock usage availability (scoped to matched items if specific items matched)
    const cutoff14 = addDaysIso(todayStr, -13);
    const matchedIds = new Set(list.map(i => i.id));
    const matchedNamesLower = new Set(list.map(i => i.name.toLowerCase()));
    const relevantUsage = data.stockMovements.filter(
      sm =>
        (sm.movement_type === 'Issue' || sm.movement_type === 'Consumption') &&
        sm.date >= cutoff14 &&
        (specificStockMatches.length === 0 ||
          matchedIds.has(sm.item_id) ||
          matchedNamesLower.has((sm.item_name || '').toLowerCase()))
    );
    const recentUsageCount = relevantUsage.length;
    const asksRunout = /\b(how long|days left|days remaining|last|run out|runout|usage)\b/.test(qLower);

    const stockBriefing: string[] = [];
    if (list.length === 0) {
      stockBriefing.push('No inventory items matched your stock filter.');
    } else if (specificStockMatches.length > 0) {
      list.slice(0, 6).forEach(item => {
        const statusLbl = item.qty <= 0 ? 'Empty' : item.qty <= item.min ? 'Low' : 'Healthy';
        const itemUsage14 = relevantUsage
          .filter(sm => sm.item_id === item.id || (sm.item_name || '').toLowerCase() === item.name.toLowerCase())
          .reduce((s, sm) => s + (Number(sm.quantity) || 0), 0);
        const dailyRate = itemUsage14 > 0 ? itemUsage14 / 14 : 0;
        const estDays = dailyRate > 0 ? Math.floor(item.qty / dailyRate) : null;
        stockBriefing.push(
          `${item.name} (${item.category}): ${item.qty} ${item.unit} remaining — status: ${statusLbl} (minimum threshold: ${item.min} ${item.unit}${item.supplier ? `, supplier: ${item.supplier}` : ''}).${
            estDays !== null
              ? ` Based on 14-day usage (${dailyRate.toFixed(1)} ${item.unit}/day), estimated ${estDays} day${estDays === 1 ? '' : 's'} remaining.`
              : ''
          }`
        );
      });
    } else {
      stockBriefing.push(
        `Current inventory covers ${pluralize(list.length, 'tracked item')}: ${emptyItems.length} empty, ${lowItems.length} running low below minimum threshold, and ${healthyItems.length} at healthy levels.`
      );
      if (emptyItems.length > 0) {
        stockBriefing.push(
          `Out of stock right now: ${emptyItems.slice(0, 5).map(i => `${i.name} (${i.category}, min ${i.min} ${i.unit}${i.supplier ? `, supplier: ${i.supplier}` : ''})`).join('; ')}.`
        );
      }
      if (lowItems.length > 0) {
        stockBriefing.push(
          `Running low: ${lowItems.slice(0, 5).map(i => `${i.name} — ${i.qty} ${i.unit} left (min ${i.min} ${i.unit})`).join('; ')}.`
        );
      }
      if (emptyItems.length === 0 && lowItems.length === 0) {
        stockBriefing.push('All matched stock items are currently above their minimum reorder thresholds.');
      }
    }

    const stockDraft: AdvisorTaskDraft | undefined =
      emptyItems.length > 0 || lowItems.length > 0
        ? {
            findingKey: `stock-restock-${todayStr}`,
            title: `Restock ${pluralize(emptyItems.length + lowItems.length, 'low/empty inventory item')}`,
            description: `Items needing restock: ${[...emptyItems, ...lowItems]
              .slice(0, 6)
              .map(i => `${i.name} (${i.qty}/${i.min} ${i.unit}${i.supplier ? `, ${i.supplier}` : ''})`)
              .join('; ')}`,
            category: 'feeding',
            due_date: todayStr,
            assigned_to_role: 'Staff',
            urgency: emptyItems.length > 0 ? 'urgent' : 'high',
          }
        : undefined;

    // Optional grouping by category
    let groupedRows: QuestionGroupRow[] | undefined;
    if (groupDim === 'category' || /\b(breakdown|by category|categories)\b/.test(qLower)) {
      const byCat = new Map<string, { total: number; empty: number; low: number }>();
      list.forEach(i => {
        const cur = byCat.get(i.category) || { total: 0, empty: 0, low: 0 };
        cur.total += 1;
        if (i.qty <= 0) cur.empty += 1;
        else if (i.qty <= i.min) cur.low += 1;
        byCat.set(i.category, cur);
      });
      groupedRows = Array.from(byCat.entries())
        .map(([cat, v]) => ({
          group: cat,
          count: v.total,
          total: `${v.empty} empty`,
          extra: `${v.low} low`,
        }))
        .sort((a, b) => b.count - a.count);
    }

    if (data.stockMovements.length === 0) {
      stockBriefing.push(
        `No stock movements (issues, consumption, or restocks) have been logged yet, so daily usage rates and runout dates cannot be calculated.`
      );
    } else if (asksRunout && recentUsageCount === 0) {
      stockBriefing.push(
        `I have the current stock quantities on file, but there isn't enough usage history in the last 14 days to estimate how long they will last.`
      );
    }

    let conversationalText = '';
    if (list.length === 0) {
      conversationalText = asksMedicalCategory
        ? `No medical or medication stock items were found in your inventory.`
        : `I couldn't find any stock items matching that filter.`;
    } else if (specificStockMatches.length === 1) {
      const item = list[0];
      const statusLbl = item.qty <= 0 ? 'Empty' : item.qty <= item.min ? 'Low stock' : 'Healthy';
      const itemUsage14 = relevantUsage.reduce((s, sm) => s + (Number(sm.quantity) || 0), 0);
      const estDays = itemUsage14 > 0 ? Math.floor(item.qty / (itemUsage14 / 14)) : null;
      conversationalText = `You currently have ${item.qty} ${item.unit} of ${item.name} remaining (${item.category}, min threshold ${item.min} ${item.unit} — ${statusLbl}).${
        estDays !== null
          ? ` At recent usage rates, that should last about ${estDays} day${estDays === 1 ? '' : 's'}.`
          : asksRunout
          ? ` There isn't enough usage history in the last 14 days to estimate how long it will last.`
          : ''
      }`;
    } else if (specificStockMatches.length > 1) {
      conversationalText = `I found ${pluralize(list.length, 'matching inventory item')}: ${list
        .slice(0, 3)
        .map(i => `${i.name} (${i.qty} ${i.unit})`)
        .join(', ')}${list.length > 3 ? ` and ${list.length - 3} more` : ''}.`;
    } else if (asksRunout && recentUsageCount === 0) {
      conversationalText = `I have the current stock quantities for ${pluralize(list.length, 'item')}, but there isn't enough usage history to estimate how long they will last.`;
    } else if (groupedRows) {
      conversationalText = `Your inventory currently contains ${pluralize(list.length, 'recorded item')} grouped across ${groupedRows.length} categories (${emptyItems.length} empty, ${lowItems.length} low).`;
    } else if (asksMedicalCategory) {
      conversationalText = `You currently have ${pluralize(list.length, 'medical stock item')} on record — ${emptyItems.length} empty, ${lowItems.length} running low, and ${healthyItems.length} healthy.`;
    } else if (emptyItems.length > 0 || lowItems.length > 0) {
      conversationalText = `Your inventory currently contains ${pluralize(list.length, 'recorded item')} — ${emptyItems.length} empty and ${lowItems.length} running low. Would you like a breakdown by category or just the items needing reorder?`;
    } else {
      conversationalText = `Your inventory currently contains ${pluralize(list.length, 'recorded item')}, and all are above their minimum thresholds. Would you like a breakdown by category?`;
    }

    return {
      query,
      headline:
        specificStockMatches.length === 1
          ? `${list[0].name}: ${list[0].qty} ${list[0].unit} remaining`
          : asksMedicalCategory
          ? `${pluralize(list.length, 'medical stock item')} on record`
          : `${pluralize(list.length, 'inventory item')} on record`,
      summary: `${emptyItems.length} empty • ${lowItems.length} low stock • ${healthyItems.length} healthy`,
      conversationalText,
      briefing: stockBriefing,
      recommendation:
        emptyItems.length > 0
          ? `Urgent: ${pluralize(emptyItems.length, 'item')} are completely out of stock (${emptyItems.slice(0, 3).map(i => i.name).join(', ')}). Place supplier orders immediately and review Farm Insights → Stock & Reorder for quantities.`
          : lowItems.length > 0
          ? `Plan a restock order for ${pluralize(lowItems.length, 'low-stock item')} (${lowItems.slice(0, 3).map(i => i.name).join(', ')}) before supplier lead time causes a stockout.`
          : recentUsageCount === 0
          ? `All ${pluralize(list.length, 'matched item')} are above minimum thresholds. Start logging daily stock issues/consumption so the Advisor can forecast exact runout dates.`
          : `All ${pluralize(list.length, 'matched item')} are currently above minimum thresholds — keep logging daily consumption to maintain accurate runout forecasts.`,
      appliedFilters: {
        domain: 'Inventory & Stock',
        dateRangeLabel: 'Current stock snapshot',
        filters: filters.length ? filters : ['All inventory categories'],
        matchedCount: list.length,
      },
      metrics:
        specificStockMatches.length === 1
          ? [
              { label: 'Remaining', value: `${list[0].qty} ${list[0].unit}` },
              { label: 'Min Threshold', value: `${list[0].min} ${list[0].unit}` },
              { label: 'Category', value: list[0].category },
              { label: 'Status', value: list[0].qty <= 0 ? 'Empty' : list[0].qty <= list[0].min ? 'Low' : 'Healthy' },
            ]
          : [
              { label: 'Total Items', value: String(list.length) },
              { label: 'Empty', value: String(emptyItems.length) },
              { label: 'Low Stock', value: String(lowItems.length) },
              { label: 'Healthy', value: String(healthyItems.length) },
            ],
      groupedRows,
      records: [...emptyItems, ...lowItems, ...healthyItems].map(i => ({
        id: i.id,
        primary: i.name,
        secondary: `${i.category} • Min threshold: ${i.min} ${i.unit}${i.supplier ? ` • Supplier: ${i.supplier}` : ''}`,
        value: `${i.qty} ${i.unit}`,
        status: i.qty <= 0 ? 'Empty' : i.qty <= i.min ? 'Low' : 'Healthy',
        route: { tab: 'feed_supply', subTab: 'overview' },
      })),
      route: { tab: 'feed_supply', subTab: 'overview' },
      draftTask: stockDraft,
      insightsAction:
        emptyItems.length > 0 || lowItems.length > 0
          ? { label: 'View Reorder Draft', tab: 'stock' }
          : undefined,
    };
  }

  // =========================================================================
  // 7. VACCINATIONS / QUARANTINE / MORTALITY / CLINICAL STATUSES / CULLED / EQUIPMENT / SUPPLIERS / FLUSHING / CONDITIONING / NURSERY
  // =========================================================================
  if (/\b(vaccin\w*|immuniz\w*|boosters?)\b/.test(qLower)) {
    const list = data.vaccinationEvents.filter(v => inWindow(v.date, win));
    const pendingVacc = list.filter(v => v.status !== 'Completed');
    const overdueVacc = pendingVacc.filter(v => v.date < todayStr);
    return {
      query,
      headline: `${pluralize(list.length, 'vaccination event')}`,
      summary: `${pendingVacc.length} scheduled/overdue and ${list.length - pendingVacc.length} completed.`,
      conversationalText:
        list.length === 0
          ? `No vaccination events were found for ${win.label.toLowerCase()}.`
          : `You have ${pluralize(list.length, 'vaccination event')} on file — ${pendingVacc.length} pending or overdue and ${list.length - pendingVacc.length} completed.`,
      briefing:
        list.length === 0
          ? [`No vaccination events matched ${win.label}.`]
          : [
              `There are ${pluralize(list.length, 'vaccination event')} on file (${pendingVacc.length} pending or overdue, ${list.length - pendingVacc.length} completed).`,
              ...(pendingVacc.length > 0
                ? [`Pending/overdue: ${pendingVacc.slice(0, 4).map(v => `${v.vaccine_name} for ${v.target_label} on ${v.date} (${v.status})`).join('; ')}.`]
                : ['All recorded vaccination events are completed.']),
            ],
      recommendation:
        overdueVacc.length > 0
          ? `${pluralize(overdueVacc.length, 'vaccination')} are overdue (${overdueVacc.slice(0, 2).map(v => v.vaccine_name).join(', ')}). Verify vaccine cold-chain stock and schedule the Vet immediately to prevent herd outbreaks.`
          : pendingVacc.length > 0
          ? `Confirm vaccine stock and syringes are ready ahead of the ${pluralize(pendingVacc.length, 'upcoming vaccination')}.`
          : `Vaccination schedule is up to date — plan your next PPR/CCPP/Enterotoxemia booster cycle ahead of seasonal changes.`,
      appliedFilters: { domain: 'Vaccinations', dateRangeLabel: win.label, startDate: win.start, endDate: win.end, filters: ['All vaccination events'], matchedCount: list.length },
      metrics: [
        { label: 'Total Events', value: String(list.length) },
        { label: 'Pending / Overdue', value: String(pendingVacc.length) },
      ],
      records: list.map(v => ({
        id: v.id,
        primary: v.vaccine_name,
        secondary: `${v.target_label} (${v.animal_count} animals)`,
        date: v.date,
        status: v.status,
        route: { tab: 'health_vet', subTab: 'vaccinations' },
      })),
      route: { tab: 'health_vet', subTab: 'vaccinations' },
    };
  }

  // 7b. QUARANTINE ANIMALS (strictly synchronized 1-to-1 with the Quarantine List)
  if (/\b(quarantine|quarantined|isolat)\b/.test(qLower)) {
    const wantsHistory = /\b(history|released|past\s+quarantine|quarantine\s+history|quarantine\s+logs?)\b/.test(qLower);
    const activeOnly = !wantsHistory && !mentionedAnimal;
    type UnifiedQuarantineRow = {
      id: string;
      tag: string;
      primary: string;
      secondary: string;
      date?: string;
      expectedEnd?: string;
      pen: string;
      status: string;
      isOverdue: boolean;
    };

    let unifiedQ: UnifiedQuarantineRow[] = [];

    const quarGenderFilter: 'Female' | 'Male' | null = /\b(female|females|doe|does)\b/.test(qNoDatesLower)
      ? 'Female'
      : /\b(male|males|buck|bucks)\b/.test(qNoDatesLower)
      ? 'Male'
      : null;

    if (activeOnly) {
      // STRICT 1-to-1 match with the Quarantine List (QuarantineMonitorWidget)
      const activeEntries = getActiveQuarantineEntries(
        data.goats,
        data.quarantineRecords,
        data.sales,
        todayStr
      )
        .filter(e => (!win.start && !win.end) || inWindow(e.startDate, win))
        .filter(e => matchesBreedFilters(e.goat.breed, breedFilter))
        .filter(e => !quarGenderFilter || e.goat.gender === quarGenderFilter);

      unifiedQ = activeEntries.map(e => ({
        id: e.matchingRecord?.id || `qr-goat-${e.goat.id}`,
        tag: e.tag,
        primary: `Goat ${e.tag}${e.goat.name ? ` (${e.goat.name})` : ''} — ${e.reason}`,
        secondary: `${e.penLocation} • ${e.goat.breed} • Day ${e.daysElapsed}/${e.totalDays} (${e.progressPercent}% tasks) • Release: ${e.expectedEndDate}`,
        date: e.startDate,
        expectedEnd: e.expectedEndDate,
        pen: e.penLocation,
        status: e.isOverdueRelease ? 'Review Overdue' : e.protocolStatus,
        isOverdue: e.isOverdueRelease,
      }));
    } else {
      // Historical quarantine log OR specific animal query
      const qMap = new Map<string, UnifiedQuarantineRow>();

      // If asking about a specific animal, check if it is currently on the live Quarantine List first
      if (mentionedAnimal) {
        const liveMatch = getActiveQuarantineEntries(
          data.goats,
          data.quarantineRecords,
          data.sales,
          todayStr
        ).find(e => normalizeTag(e.tag) === mentionedAnimal.tag);

        if (liveMatch) {
          qMap.set(`live-${liveMatch.goat.id}`, {
            id: liveMatch.matchingRecord?.id || `qr-goat-${liveMatch.goat.id}`,
            tag: liveMatch.tag,
            primary: `Goat ${liveMatch.tag}${liveMatch.goat.name ? ` (${liveMatch.goat.name})` : ''} — ${liveMatch.reason}`,
            secondary: `${liveMatch.penLocation} • ${liveMatch.goat.breed} • Day ${liveMatch.daysElapsed}/${liveMatch.totalDays} • Release: ${liveMatch.expectedEndDate}`,
            date: liveMatch.startDate,
            expectedEnd: liveMatch.expectedEndDate,
            pen: liveMatch.penLocation,
            status: liveMatch.isOverdueRelease ? 'Review Overdue' : 'Active',
            isOverdue: liveMatch.isOverdueRelease,
          });
        }
      }

      data.quarantineRecords
        .filter(q => (!wantsHistory || q.status !== 'Active' || /\bhistory|log\b/.test(qLower)) && inWindow(q.start_date, win))
        .filter(q => !mentionedAnimal || normalizeTag(q.goat_id) === mentionedAnimal.tag)
        .forEach(q => {
          const tag = normalizeTag(q.goat_id);
          // Skip stale Active logs if animal is no longer in Quarantine and user asked for a specific animal
          const goat = data.goats.find(g => normalizeTag(g.tag_number) === tag);
          const alreadyListedLive = Array.from(qMap.values()).some(r => r.id === q.id || (r.tag === tag && q.status === 'Active'));
          if (alreadyListedLive) return;
          const displayStatus = q.status === 'Active' && goat && goat.status !== 'Quarantine' ? 'Released' : q.status;
          const isOverdue = Boolean(displayStatus === 'Active' && q.expected_end_date && q.expected_end_date < todayStr);
          qMap.set(q.id, {
            id: q.id,
            tag,
            primary: `Goat ${tag}${goat?.name ? ` (${goat.name})` : ''} — ${q.reason}`,
            secondary: `${q.pen_location}${goat ? ` • ${goat.breed}` : ''} • Target release: ${q.expected_end_date || 'Not set'}`,
            date: q.start_date,
            expectedEnd: q.expected_end_date,
            pen: q.pen_location || 'Isolation Pen 1',
            status: isOverdue ? 'Review Overdue' : displayStatus,
            isOverdue,
          });
        });

      unifiedQ = Array.from(qMap.values());
    }

    unifiedQ.sort((a, b) => (a.expectedEnd || '9999').localeCompare(b.expectedEnd || '9999'));
    const pens = new Set(unifiedQ.map(q => q.pen));
    const overdueRelease = unifiedQ.filter(q => q.isOverdue);

    const qFilters: string[] = [
      activeOnly ? 'Source = Quarantine List (Active)' : 'Source = Quarantine History',
    ];
    if (mentionedAnimal) qFilters.push(`Goat = ${mentionedAnimal.tag}`);

    const quarantineAdvice =
      unifiedQ.length === 0
        ? `No animals are currently on the Quarantine List — good biosecurity status. Isolate any newly purchased goats for 30 days before mixing them with the main herd.`
        : overdueRelease.length > 0
        ? `${pluralize(overdueRelease.length, 'quarantined animal')} (${overdueRelease.map(x => x.tag).join(', ')}) have passed their target release date. Complete their Day-30 Vet clearance check before reintroducing them.`
        : `Keep ${pluralize(unifiedQ.length, 'isolated animal')} strictly separated across ${pluralize(pens.size, 'pen')}, service isolation pens after healthy groups, and stay on top of the 30-day biosecurity protocol tasks.`;

    return {
      query,
      headline: mentionedAnimal
        ? `${pluralize(unifiedQ.length, 'quarantine record')} for ${mentionedAnimal.tag}`
        : `${pluralize(unifiedQ.length, activeOnly ? 'animal on quarantine' : 'quarantine record')}`,
      summary:
        unifiedQ.length > 0
          ? `Matched directly from your Quarantine List across ${pluralize(pens.size, 'pen')}${overdueRelease.length > 0 ? ` • ${overdueRelease.length} overdue for release review` : ''}.`
          : 'No animals currently on your Quarantine List.',
      conversationalText:
        unifiedQ.length === 0
          ? mentionedAnimal
            ? `${mentionedAnimal.tag} is not currently on the Quarantine List and has no quarantine records on file.`
            : `There are currently 0 animals on your Quarantine List.`
          : mentionedAnimal
          ? `${mentionedAnimal.tag} has ${pluralize(unifiedQ.length, 'quarantine record')} (latest: ${unifiedQ[0].pen} — ${unifiedQ[0].status}).`
          : `There ${unifiedQ.length === 1 ? 'is' : 'are'} currently ${pluralize(unifiedQ.length, 'animal')} on your Quarantine List across ${pluralize(pens.size, 'pen')}: ${unifiedQ.slice(0, 5).map(q => q.tag).join(', ')}${unifiedQ.length > 5 ? ` and ${unifiedQ.length - 5} more` : ''}.`,
      briefing:
        unifiedQ.length === 0
          ? [`There are currently no ${activeOnly ? 'active animals on the Quarantine List' : 'quarantine history records matching your request'}.`]
          : [
              `${pluralize(unifiedQ.length, 'animal')} currently on your Quarantine List across ${pluralize(pens.size, 'isolation pen')}.`,
              ...unifiedQ.slice(0, 6).map(
                q => `${q.primary} (${q.secondary}${q.date ? `, since ${q.date}` : ''}).`
              ),
            ],
      recommendation: quarantineAdvice,
      appliedFilters: { domain: 'Quarantine', dateRangeLabel: win.label, filters: qFilters, matchedCount: unifiedQ.length },
      metrics: [
        { label: 'On Quarantine', value: String(unifiedQ.length) },
        { label: 'Isolation Pens', value: String(pens.size) },
        { label: 'Overdue Release', value: String(overdueRelease.length) },
      ],
      records: unifiedQ.map(q => ({
        id: q.id,
        primary: q.primary,
        secondary: q.secondary,
        date: q.date,
        status: q.status,
        goatTag: q.tag,
        route: { tab: 'health_vet', subTab: 'quarantine' },
      })),
      route: { tab: 'health_vet', subTab: 'quarantine' },
      draftTask:
        unifiedQ.length > 0
          ? {
              findingKey: `quarantine-vet-review-${todayStr}`,
              title:
                overdueRelease.length > 0
                  ? `Vet clearance review for ${pluralize(overdueRelease.length, 'overdue quarantine animal')}`
                  : `Daily biosecurity & health check for ${pluralize(unifiedQ.length, 'quarantined animal')}`,
              description: `Inspect quarantined animals: ${unifiedQ.slice(0, 6).map(q => `${q.tag} (${q.pen})`).join(', ')}.`,
              category: 'medical',
              due_date: todayStr,
              assigned_to_role: 'Vet',
              urgency: overdueRelease.length > 0 ? 'urgent' : 'high',
            }
          : undefined,
    };
  }

  // 7c. DEAD / DECEASED / MORTALITY ANIMALS (merges mortalities + Dead/Deceased goats + Dead kids, deduplicated,
  //     with full date range, breed, gender, kids-only, cause, and grouping support)
  if (/\b(mortality|mortalities|dead|death|deaths|deceased|died)\b/.test(qLower)) {
    const deadGenderFilter: 'Female' | 'Male' | null = /\b(female|females|doe|does)\b/.test(qNoDatesLower)
      ? 'Female'
      : /\b(male|males|buck|bucks)\b/.test(qNoDatesLower)
      ? 'Male'
      : null;
    const deadKidsOnly = /\b(kid|kids)\b/.test(qNoDatesLower) && !/\b(adult|adults|doe|does|buck|bucks)\b/.test(qNoDatesLower);

    // Optional cause filter (auto-matches recorded death causes or common conditions when mentioned)
    const knownCauses = Array.from(
      new Set(
        [
          ...data.mortalities.map(m => (m.death_cause || '').trim()),
          ...data.goats.map(g => (g.death_cause || '').trim()),
          'Pneumonia',
          'Bloat',
          'Diarrhea',
          'CCPP',
          'PPR',
          'Parasites',
          'Predator',
          'Accident',
          'Dystocia',
          'Poisoning',
          'Enterotoxemia',
          'Foot Rot',
          'Mastitis',
        ].filter(c => c.length >= 3)
      )
    ).sort((a, b) => b.length - a.length);
    const matchedCause = knownCauses.find(c => {
      const esc = c.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`\\b${esc}\\b`, 'i').test(qNoDatesLower);
    });

    type UnifiedDeadRow = {
      id: string;
      tag: string;
      breed: string;
      gender: string;
      isKid: boolean;
      primary: string;
      secondary?: string;
      date?: string;
      cause: string;
      loss: number;
    };
    const deadMap = new Map<string, UnifiedDeadRow>();

    data.mortalities
      .filter(m => inWindow(m.death_date || m.created_at, win))
      .filter(m => !mentionedAnimal || normalizeTag(m.goat_id) === mentionedAnimal.tag)
      .forEach(m => {
        const tag = normalizeTag(m.goat_id);
        const goat = data.goats.find(g => normalizeTag(g.tag_number) === tag);
        const kid = !goat ? data.kidGrowthRecords.find(k => normalizeTag(k.kid_tag) === tag) : undefined;
        const breed = m.breed || goat?.breed || kid?.breed || 'Unknown';
        const gender = m.gender || goat?.gender || kid?.gender || 'Unknown';
        const isKid = Boolean(kid) || /\bkid\b/i.test(m.death_age || '');
        const cause = m.death_cause || 'Unrecorded';
        const causeText = `${cause} ${m.custom_cause || ''} ${m.death_notes || ''} ${m.post_mortem_notes || ''}`;
        if (!matchesBreedFilters(breed, breedFilter)) return;
        if (deadGenderFilter && gender !== deadGenderFilter) return;
        if (deadKidsOnly && !isKid) return;
        if (matchedCause && !fuzzyTokenMatchesText(matchedCause, causeText)) return;

        deadMap.set(tag || m.id, {
          id: m.id,
          tag,
          breed,
          gender,
          isKid,
          primary: `Goat ${tag}${goat?.name || m.goat_name ? ` (${goat?.name || m.goat_name})` : ''} — ${m.death_cause || 'Cause unrecorded'}`,
          secondary: `${breed !== 'Unknown' ? `${breed} • ${gender} • ` : ''}${m.death_examiner ? `Examiner: ${m.death_examiner}` : m.death_notes || 'Logged in Mortality'}`,
          date: (m.death_date || m.created_at || '').slice(0, 10),
          cause,
          loss: Number(m.financial_loss ?? m.purchase_price ?? 0),
        });
      });

    // Also capture goats marked Dead/Deceased or having death_date without a separate mortality entry
    data.goats
      .filter(g => (g.status === 'Dead' || g.status === 'Deceased' || Boolean(g.death_date)) && inWindow(g.death_date, win))
      .filter(g => !mentionedAnimal || normalizeTag(g.tag_number) === mentionedAnimal.tag)
      .forEach(g => {
        const tag = normalizeTag(g.tag_number);
        if (!tag || deadMap.has(tag)) return;
        const breed = g.breed || 'Unknown';
        const gender = g.gender || 'Unknown';
        const cause = g.death_cause || 'Unrecorded';
        const causeText = `${cause} ${g.death_notes || ''}`;
        if (!matchesBreedFilters(breed, breedFilter)) return;
        if (deadGenderFilter && gender !== deadGenderFilter) return;
        if (deadKidsOnly) return;
        if (matchedCause && !fuzzyTokenMatchesText(matchedCause, causeText)) return;

        deadMap.set(tag, {
          id: `dead-g-${g.id}`,
          tag,
          breed,
          gender,
          isKid: false,
          primary: `Goat ${tag}${g.name ? ` (${g.name})` : ''} — ${g.death_cause || 'Marked Dead'}`,
          secondary: `${g.breed} • ${g.gender}${g.death_examiner ? ` • Examiner: ${g.death_examiner}` : ' • Herd Registry'}`,
          date: g.death_date,
          cause,
          loss: Number(g.purchase_price || 0),
        });
      });

    // Also capture kids marked Dead in Kids Registry (respecting date window when one is specified)
    data.kidGrowthRecords
      .filter(k => k.status === 'Dead' && (!mentionedAnimal || normalizeTag(k.kid_tag) === mentionedAnimal.tag))
      .filter(k => (!win.start && !win.end) || inWindow(k.created_at || k.dob, win))
      .forEach(k => {
        const tag = normalizeTag(k.kid_tag);
        if (!tag || deadMap.has(tag)) return;
        const breed = k.breed || 'Unknown';
        const gender = k.gender || 'Unknown';
        const cause = 'Kid mortality (unrecorded cause)';
        if (!matchesBreedFilters(breed, breedFilter)) return;
        if (deadGenderFilter && gender !== deadGenderFilter) return;
        if (matchedCause && !fuzzyTokenMatchesText(matchedCause, `${cause} ${k.notes || ''}`)) return;

        deadMap.set(tag, {
          id: `dead-k-${k.id}`,
          tag,
          breed,
          gender,
          isKid: true,
          primary: `Kid ${tag} (${k.breed}) — Deceased`,
          secondary: `Kids Registry • Dam: ${k.dam_tag || '—'}`,
          date: (k.created_at || k.dob || '').slice(0, 10),
          cause,
          loss: 0,
        });
      });

    const unifiedDead = Array.from(deadMap.values()).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const totalLoss = unifiedDead.reduce((s, m) => s + m.loss, 0);

    const byGrp = new Map<string, number>();
    unifiedDead.forEach(d => {
      const key =
        groupDim === 'breed'
          ? d.breed
          : groupDim === 'month'
          ? (d.date || 'Unknown').slice(0, 7)
          : groupDim === 'day'
          ? (d.date || 'Unknown').slice(0, 10)
          : d.cause || 'Unrecorded';
      byGrp.set(key, (byGrp.get(key) || 0) + 1);
    });
    const groupedRows: QuestionGroupRow[] | undefined =
      byGrp.size > 0 && (groupDim !== null || unifiedDead.length > 1)
        ? Array.from(byGrp.entries())
            .map(([grp, count]) => ({ group: grp, count }))
            .sort((a, b) =>
              groupDim === 'month' || groupDim === 'day'
                ? b.group.localeCompare(a.group)
                : b.count - a.count
            )
        : undefined;
    const topCause = groupedRows?.[0];
    const unrecordedCauseCount = unifiedDead.filter(d => d.cause.toLowerCase().includes('unrecorded')).length;

    const deadFilters: string[] = ['Mortality logs + Dead/Deceased registry'];
    if (breedFilter.labels.length > 0) deadFilters.push(`Breed = ${breedFilter.labels.join(' / ')}`);
    if (deadGenderFilter) deadFilters.push(`Gender = ${deadGenderFilter}`);
    if (deadKidsOnly) deadFilters.push('Scope = Kids');
    if (matchedCause) deadFilters.push(`Cause = ${matchedCause}`);

    const deadScopeDesc = [
      breedFilter.labels.length > 0 ? breedFilter.labels.join('/') : '',
      deadGenderFilter ? deadGenderFilter.toLowerCase() : '',
      deadKidsOnly ? 'kid' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const mortalityAdvice =
      unifiedDead.length === 0
        ? `Zero animal deaths recorded for ${win.label}. Keep up preventive vaccinations, clean water, and early sick-pen isolation.`
        : topCause && topCause.count >= 2 && !topCause.group.toLowerCase().includes('unrecorded')
        ? `Repeated loss pattern detected: "${topCause.group}" caused ${topCause.count} deaths. Schedule a Vet herd-prevention review (vaccination coverage, deworming, and pen hygiene) right away.`
        : unrecordedCauseCount > 0
        ? `Record the confirmed death cause and Vet examiner notes for ${pluralize(unrecordedCauseCount, 'unexplained death')} so the Advisor can spot recurring disease risks early.`
        : `Review treatment timelines for the ${pluralize(unifiedDead.length, 'recorded death')} with your Vet to verify whether earlier intervention or booster vaccines could prevent repeat losses.`;

    return {
      query,
      headline: `${pluralize(unifiedDead.length, deadScopeDesc ? `dead ${deadScopeDesc}` : 'dead animal')} on record (${formatCurrency(totalLoss)} loss)`,
      summary: `Recorded mortalities across ${win.label}${topCause ? ` • Leading: ${topCause.group} (${topCause.count})` : ''}.`,
      conversationalText:
        unifiedDead.length === 0
          ? `There are 0 ${deadScopeDesc ? `dead ${deadScopeDesc}s` : 'dead animals'} recorded for ${win.label}${matchedCause ? ` caused by ${matchedCause}` : ''}.`
          : `There ${unifiedDead.length === 1 ? 'is' : 'are'} ${pluralize(unifiedDead.length, deadScopeDesc ? `dead ${deadScopeDesc}` : 'dead animal')} recorded for ${win.label}${matchedCause ? ` (${matchedCause})` : ''}, representing ${formatCurrency(totalLoss)} in estimated asset loss${topCause ? `, led by ${topCause.group} (${topCause.count})` : ''}.`,
      briefing:
        unifiedDead.length === 0
          ? [`No mortalities were recorded during ${win.label}.`]
          : [
              `${pluralize(unifiedDead.length, 'deceased animal')} logged (${win.label}), with ${formatCurrency(totalLoss)} in estimated asset loss.`,
              ...unifiedDead.slice(0, 6).map(
                m => `${m.primary}${m.date ? ` on ${m.date}` : ''}${m.secondary ? ` (${m.secondary})` : ''}.`
              ),
            ],
      recommendation: mortalityAdvice,
      appliedFilters: { domain: 'Mortality & Deceased Animals', dateRangeLabel: win.label, startDate: win.start, endDate: win.end, filters: deadFilters, matchedCount: unifiedDead.length },
      metrics: [
        { label: 'Dead Animals', value: String(unifiedDead.length) },
        { label: 'Asset Loss', value: formatCurrency(totalLoss) },
        { label: 'Top Cause', value: topCause ? `${topCause.group} (${topCause.count})` : 'None' },
      ],
      groupedRows,
      records: unifiedDead.map(m => ({
        id: m.id,
        primary: m.primary,
        secondary: m.secondary,
        date: m.date,
        value: m.loss > 0 ? formatCurrency(m.loss) : undefined,
        status: 'Dead',
        goatTag: m.tag,
        route: { tab: 'health_vet', subTab: 'mortality' },
      })),
      route: { tab: 'health_vet', subTab: 'mortality' },
    };
  }

  // 7d-0. REGULAR / RECURRING / CHRONIC ILLNESS ANIMALS
  // ("animals with regular illness", "recurring illness", "frequently sick goats", "chronic illness", "animals that get sick often")
  const asksRecurringOrRegularIllness =
    /\b(regular(?:ly)?\s+(?:illness|illnesses|sickness|sick|ill|health\s+issues?|diseases?|infections?|treatments?)|recurring\s+(?:illness|illnesses|sickness|sick|ill|health\s+issues?|diseases?|cases?|infections?)|chronic(?:ally)?\s+(?:illness|illnesses|sickness|sick|ill|cases?|health|animals?|goats?)|frequent(?:ly)?\s+(?:ill|sick|illness|illnesses|sickness|treated|treatments?)|repeat(?:ed|edly)?\s+(?:ill|sick|illness|illnesses|sickness|cases?|treatments?)|often\s+(?:ill|sick)|always\s+(?:ill|sick)|keeps?\s+getting\s+sick|get(?:s|ting)?\s+sick\s+(?:often|frequently|regularly|repeatedly)|most\s+(?:sick|ill|treated)\s+(?:animals?|goats?)|(?:sick|ill)\s+(?:often|frequently|regularly|repeatedly))\b/.test(
      qLower
    );

  if (asksRecurringOrRegularIllness) {
    const soldOrDeadIds = getSoldOrDeadIdentifiers(data.goats, data.sales, data.mortalities);
    const includeExited = /\b(including\s+dead|include\s+dead|with\s+dead|all\s+history|even\s+dead)\b/.test(qLower);
    const routineCheckupTypes = new Set(['routine', 'vaccination', 'deworming', 'pregnancy check']);
    const goatByTag = new Map<string, GoatRecord>();
    data.goats.forEach(g => {
      const t = normalizeTag(g.tag_number);
      if (t) goatByTag.set(t, g);
    });

    const getHDate = (h: HealthRecord): string => (h.checkup_date || h.date || todayStr).slice(0, 10);
    const filters: string[] = ['Illness Pattern = Regular / Recurring (2+ episodes or 3+ treatments)'];
    if (win.hasExplicitRange) filters.push(`Period = ${win.label}`);
    if (breedFilter.labels.length > 0) filters.push(`Breed = ${breedFilter.labels.join(' / ')}`);

    const nonRoutineByGoat = new Map<string, HealthRecord[]>();
    data.health.forEach(h => {
      const hDate = getHDate(h);
      if (!inWindow(hDate, win)) return;
      const tag = normalizeTag(h.goat_id);
      if (!tag) return;
      if (mentionedAnimal && tag !== mentionedAnimal.tag) return;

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

      const matchedGoat = goatByTag.get(tag);
      if (breedFilter.labels.length > 0 && !matchesBreedFilters(matchedGoat?.breed, breedFilter)) return;
      if (!includeExited && !mentionedAnimal) {
        if (matchedGoat && (isGoatStatusExited(matchedGoat.status, matchedGoat.death_date) || isIdentifierSoldOrDead(tag, soldOrDeadIds))) {
          return;
        }
        if (!matchedGoat && isIdentifierSoldOrDead(tag, soldOrDeadIds)) return;
      }

      const arr = nonRoutineByGoat.get(tag) || [];
      arr.push(h);
      nonRoutineByGoat.set(tag, arr);
    });

    type RecurringAnimalRow = {
      tag: string;
      name?: string;
      breed?: string;
      gender?: string;
      currentStatus: string;
      episodeCount: number;
      entryCount: number;
      conditions: string[];
      firstDate: string;
      latestDate: string;
      latestTreatment?: string;
      isPersistentSingleEpisode: boolean;
    };

    const recurringList: RecurringAnimalRow[] = [];
    nonRoutineByGoat.forEach((entries, tag) => {
      const sorted = [...entries].sort((a, b) => getHDate(a).localeCompare(getHDate(b)));
      const episodes: HealthRecord[][] = [];
      for (const entry of sorted) {
        const eDate = getHDate(entry);
        const eCond = (entry.condition || entry.diagnosis || '').trim().toLowerCase();
        const lastEp = episodes[episodes.length - 1];
        if (!lastEp) {
          episodes.push([entry]);
        } else {
          const prev = lastEp[lastEp.length - 1];
          const prevDate = getHDate(prev);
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

      const isRecurring = episodes.length >= 2;
      const isPersistentChronic = episodes.length === 1 && sorted.length >= 3;
      if (isRecurring || isPersistentChronic) {
        const g = goatByTag.get(tag);
        const conds = Array.from(
          new Set(sorted.map(e => (e.condition || e.diagnosis || 'Illness').trim()).filter(Boolean))
        );
        const latest = sorted[sorted.length - 1];
        recurringList.push({
          tag,
          name: g?.name,
          breed: g?.breed,
          gender: g?.gender,
          currentStatus: g?.status || latest?.status || 'Active',
          episodeCount: episodes.length,
          entryCount: sorted.length,
          conditions: conds,
          firstDate: getHDate(sorted[0]),
          latestDate: getHDate(latest),
          latestTreatment: latest?.treatment,
          isPersistentSingleEpisode: !isRecurring && isPersistentChronic,
        });
      }
    });

    recurringList.sort(
      (a, b) =>
        b.episodeCount - a.episodeCount ||
        b.entryCount - a.entryCount ||
        b.latestDate.localeCompare(a.latestDate)
    );

    const totalEpisodes = recurringList.reduce((s, r) => s + r.episodeCount, 0);
    const topAnimal = recurringList[0];
    const condFreq = new Map<string, number>();
    recurringList.forEach(r =>
      r.conditions.forEach(c => condFreq.set(c, (condFreq.get(c) || 0) + 1))
    );
    const topConditions = Array.from(condFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    return {
      query,
      headline: mentionedAnimal
        ? recurringList.length > 0
          ? `${mentionedAnimal.tag} has regular / recurring illness (${recurringList[0].episodeCount} episodes)`
          : `${mentionedAnimal.tag} does not show recurring illness`
        : `${pluralize(recurringList.length, 'living animal')} with regular / recurring illness`,
      summary:
        recurringList.length === 0
          ? `No living animals have 2+ distinct illness episodes or 3+ repeat treatments${win.hasExplicitRange ? ` in ${win.label}` : ''}.`
          : `${pluralize(recurringList.length, 'animal')} across ${pluralize(totalEpisodes, 'illness episode')} • Highest: ${topAnimal.tag} (${topAnimal.episodeCount} episodes, ${topAnimal.entryCount} records).`,
      conversationalText:
        recurringList.length === 0
          ? mentionedAnimal
            ? `${mentionedAnimal.tag} has no pattern of regular or recurring illness on record${win.hasExplicitRange ? ` for ${win.label}` : ''}.`
            : `Good news — no living animals currently show regular or recurring illness (2+ separate illness episodes or 3+ repeat treatments)${win.hasExplicitRange ? ` during ${win.label}` : ''}.`
          : mentionedAnimal
          ? `${mentionedAnimal.tag} has recurring illness history: ${pluralize(topAnimal.episodeCount, 'distinct illness episode')} (${topAnimal.entryCount} treatment records) covering ${topAnimal.conditions.slice(0, 3).join(', ')} between ${topAnimal.firstDate} and ${topAnimal.latestDate}.`
          : `I found ${pluralize(recurringList.length, 'living animal')} with regular or recurring illness${win.hasExplicitRange ? ` (${win.label})` : ''}: ${recurringList
              .slice(0, 5)
              .map(r => `${r.tag} (${r.episodeCount} ep / ${r.entryCount} logs)`)
              .join(', ')}${recurringList.length > 5 ? ` and ${recurringList.length - 5} more` : ''}.${topConditions.length > 0 ? ` Most frequent conditions: ${topConditions.map(([c, n]) => `${c} (${n})`).join(', ')}.` : ''}`,
      briefing:
        recurringList.length === 0
          ? [`Routine vaccinations, deworming, and healthy checkups are excluded so only real clinical illness episodes are counted.`]
          : [
              `Identified ${pluralize(recurringList.length, 'living animal')} with repeat clinical illness (routine healthy checkups, vaccinations, and exited animals excluded).`,
              ...recurringList.slice(0, 6).map(
                r =>
                  `${r.tag}${r.name ? ` (${r.name})` : ''}: ${pluralize(r.episodeCount, 'episode')} (${r.entryCount} treatments) — ${r.conditions.slice(0, 3).join(', ')} • Latest ${r.latestDate} (${r.currentStatus}).`
              ),
            ],
      recommendation:
        recurringList.length > 0
          ? `Schedule a Vet review for ${recurringList.slice(0, 4).map(r => r.tag).join(', ')} to check underlying parasites, nutrition, pen hygiene, or chronic carrier status — and evaluate severe repeat cases for culling.`
          : `No chronic or recurring illness clusters right now — continue preventive deworming, vaccinations, and clean housing.`,
      appliedFilters: {
        domain: 'Health & Vet',
        dateRangeLabel: win.label,
        startDate: win.start,
        endDate: win.end,
        filters,
        matchedCount: recurringList.length,
      },
      metrics: [
        { label: 'Recurring Animals', value: String(recurringList.length) },
        { label: 'Illness Episodes', value: String(totalEpisodes) },
        {
          label: 'Highest Frequency',
          value: topAnimal ? `${topAnimal.tag} (${topAnimal.episodeCount} ep)` : 'None',
        },
      ],
      records: recurringList.map(r => ({
        id: `rec-ill-${r.tag}`,
        primary: `${r.tag}${r.name ? ` (${r.name})` : ''} — ${
          r.isPersistentSingleEpisode
            ? `Chronic (${r.entryCount} treatments)`
            : `${pluralize(r.episodeCount, 'illness episode')} (${r.entryCount} records)`
        }`,
        secondary: `${r.breed ? `${r.breed} • ` : ''}${r.gender ? `${r.gender} • ` : ''}Conditions: ${r.conditions.slice(0, 3).join(', ')} • ${r.firstDate} to ${r.latestDate}`,
        date: r.latestDate,
        status: r.currentStatus,
        goatTag: r.tag,
        route: { tab: 'health_vet', subTab: 'health_records' },
      })),
      route: { tab: 'health_vet', subTab: 'health_records' },
      draftTask:
        recurringList.length > 0
          ? {
              findingKey: `recurring-illness-review-${todayStr}`,
              title: `Vet clinical review for ${pluralize(recurringList.length, 'recurring illness animal')}`,
              description: `Investigate repeat illness causes for: ${recurringList
                .slice(0, 6)
                .map(r => `${r.tag} (${r.episodeCount} ep: ${r.conditions.slice(0, 2).join('/')})`)
                .join(', ')}.`,
              category: 'medical',
              due_date: todayStr,
              assigned_to_role: 'Vet',
              goat_id: topAnimal?.tag,
              tag: topAnimal?.tag,
              urgency: 'high',
            }
          : undefined,
    };
  }

  // 7d. CLINICAL STATUS ANIMALS ("under treatment", "critical", "observation", "awaiting vet", "sick animals")
  const asksUnderTreatment = /\bunder\s+treatment\b/.test(qLower);
  const asksCriticalStatus = /\bcritical\b/.test(qLower) && /\b(animal|animals|goat|goats|status|how\s+many|number|list|show|who)\b/.test(qLower);
  const asksObservationStatus = /\b(observation|under\s+observation)\b/.test(qLower);
  const asksAwaitingVet = /\bawaiting\s+vet\b/.test(qLower);
  const asksSickAnimals = /\b(sick\s+animals?|sick\s+goats?|ill\s+animals?|ill\s+goats?|animals?\s+in\s+treatment|goats?\s+in\s+treatment)\b/.test(qLower);

  if (
    !mentionedAnimal &&
    (asksUnderTreatment || asksCriticalStatus || asksObservationStatus || asksAwaitingVet || asksSickAnimals)
  ) {
    const targetStatuses: string[] = [];
    if (asksUnderTreatment) targetStatuses.push('Under Treatment');
    if (asksCriticalStatus) targetStatuses.push('Critical');
    if (asksObservationStatus) targetStatuses.push('Observation');
    if (asksAwaitingVet) targetStatuses.push('Awaiting Vet');
    if (asksSickAnimals && targetStatuses.length === 0) {
      targetStatuses.push('Critical', 'Awaiting Vet', 'Under Treatment', 'Observation');
    }

    const targetLabel =
      targetStatuses.length === 1
        ? targetStatuses[0]
        : asksSickAnimals
        ? 'Sick / Clinical Care'
        : targetStatuses.join(' / ');

    type ClinicalAnimalRow = {
      id: string;
      tag: string;
      primary: string;
      secondary: string;
      date?: string;
      status: string;
      condition?: string;
      vet?: string;
      historyCount: number;
    };

    const clinicalMap = new Map<string, ClinicalAnimalRow>();
    const healthCountByTag = new Map<string, number>();
    const latestHealthByTag = new Map<string, HealthRecord>();

    [...data.health]
      .sort((a, b) => (b.checkup_date || b.date || '').localeCompare(a.checkup_date || a.date || ''))
      .forEach(h => {
        const tag = normalizeTag(h.goat_id);
        if (!tag) return;
        healthCountByTag.set(tag, (healthCountByTag.get(tag) || 0) + 1);
        if (!latestHealthByTag.has(tag)) latestHealthByTag.set(tag, h);
      });

    // 1. Goats whose current registry status matches targetStatuses (living only)
    data.goats
      .filter(g => !isGoatStatusExited(g.status, g.death_date) && targetStatuses.includes(g.status || ''))
      .forEach(g => {
        const tag = normalizeTag(g.tag_number);
        if (!tag) return;
        const lh = latestHealthByTag.get(tag);
        clinicalMap.set(tag, {
          id: `clin-g-${g.id}`,
          tag,
          primary: `${tag}${g.name ? ` (${g.name})` : ''} — ${lh?.condition || g.status}`,
          secondary: `${g.breed} • ${g.gender}${lh?.treatment ? ` • Tx: ${lh.treatment}` : ''}${lh?.vet_name ? ` • Vet: ${lh.vet_name}` : ''}`,
          date: lh ? (lh.checkup_date || lh.date || '').slice(0, 10) : undefined,
          status: g.status || targetStatuses[0],
          condition: lh?.condition,
          vet: lh?.vet_name,
          historyCount: healthCountByTag.get(tag) || 0,
        });
      });

    // 2. Open health entries matching targetStatuses for living animals
    [...data.health]
      .sort((a, b) => (b.checkup_date || b.date || '').localeCompare(a.checkup_date || a.date || ''))
      .filter(h => targetStatuses.includes(h.status || '') && inWindow(h.checkup_date || h.date, win))
      .forEach(h => {
        const tag = normalizeTag(h.goat_id);
        if (!tag || clinicalMap.has(tag)) return;
        const g = data.goats.find(x => normalizeTag(x.tag_number) === tag);
        if (g && isGoatStatusExited(g.status, g.death_date)) return;
        clinicalMap.set(tag, {
          id: `clin-h-${h.id}`,
          tag,
          primary: `${tag}${g?.name ? ` (${g.name})` : ''} — ${h.condition}`,
          secondary: `${g ? `${g.breed} • ` : ''}${h.treatment || 'Observation'}${h.vet_name ? ` • Vet: ${h.vet_name}` : ''}`,
          date: (h.checkup_date || h.date || '').slice(0, 10),
          status: h.status || targetStatuses[0],
          condition: h.condition,
          vet: h.vet_name,
          historyCount: healthCountByTag.get(tag) || 1,
        });
      });

    const clinicalList = Array.from(clinicalMap.values());
    const recurringAnimals = clinicalList.filter(c => c.historyCount >= 2);
    const criticalInList = clinicalList.filter(c => c.status === 'Critical' || c.status === 'Awaiting Vet').length;

    const clinicalAdvice =
      clinicalList.length === 0
        ? `No living animals are currently in "${targetLabel}" status — great sign of herd stability. Keep routine morning appetite and body-condition checks going.`
        : criticalInList > 0
        ? `Urgent: ${pluralize(criticalInList, 'animal')} require immediate Vet attention. Isolate symptomatic cases, verify drug dosages, and observe milk/meat withdrawal periods for every treated animal.`
        : recurringAnimals.length > 0
        ? `${pluralize(recurringAnimals.length, 'animal')} (${recurringAnimals.map(a => a.tag).join(', ')}) have recurring illness history. Ask the Vet to investigate underlying parasites, nutrition, or pen ventilation — and enforce drug withdrawal periods before milking or selling.`
        : `Monitor recovery daily for all ${pluralize(clinicalList.length, 'animal')}, confirm full treatment course completion, and observe milk/meat withdrawal periods before returning them to production.`;

    return {
      query,
      headline: `${pluralize(clinicalList.length, 'animal')} ${targetLabel === 'Under Treatment' ? 'under treatment' : `in ${targetLabel}`}`,
      summary:
        clinicalList.length > 0
          ? `${clinicalList.length} unique living animal${clinicalList.length === 1 ? '' : 's'}${recurringAnimals.length > 0 ? ` • ${recurringAnimals.length} with recurring illness history` : ''}.`
          : `Zero animals currently flagged as ${targetLabel}.`,
      conversationalText:
        clinicalList.length === 0
          ? `There are currently 0 animals in ${targetLabel} status.`
          : `There ${clinicalList.length === 1 ? 'is' : 'are'} currently ${pluralize(clinicalList.length, 'animal')} in ${targetLabel}: ${clinicalList.slice(0, 5).map(c => c.tag).join(', ')}${clinicalList.length > 5 ? ` and ${clinicalList.length - 5} more` : ''}.`,
      briefing:
        clinicalList.length === 0
          ? [`No living animals currently have status "${targetLabel}".`]
          : [
              `Found ${pluralize(clinicalList.length, 'unique living animal')} in ${targetLabel} across Herd Registry and open Health Logs.`,
              ...clinicalList.slice(0, 6).map(c => `${c.primary} (${c.secondary}${c.date ? `, ${c.date}` : ''}).`),
            ],
      recommendation: clinicalAdvice,
      appliedFilters: {
        domain: 'Health & Vet',
        dateRangeLabel: win.label,
        filters: [`Animal Status = ${targetLabel}`],
        matchedCount: clinicalList.length,
      },
      metrics: [
        { label: targetLabel, value: String(clinicalList.length) },
        { label: 'Critical / Awaiting Vet', value: String(criticalInList) },
        { label: 'Recurring History', value: String(recurringAnimals.length) },
      ],
      records: clinicalList.map(c => ({
        id: c.id,
        primary: c.primary,
        secondary: c.secondary,
        date: c.date,
        status: c.status,
        goatTag: c.tag,
        route: { tab: 'health_vet', subTab: 'health_records' },
      })),
      route: { tab: 'health_vet', subTab: 'health_records' },
      draftTask:
        clinicalList.length > 0
          ? {
              findingKey: `clinical-status-followup-${targetLabel.toLowerCase().replace(/\s+/g, '-')}-${todayStr}`,
              title: `Vet follow-up for ${pluralize(clinicalList.length, 'animal')} (${targetLabel})`,
              description: `Review clinical progress & dosing for: ${clinicalList.slice(0, 6).map(c => `${c.tag}${c.condition ? ` (${c.condition})` : ''}`).join(', ')}.`,
              category: 'medical',
              due_date: todayStr,
              assigned_to_role: 'Vet',
              urgency: criticalInList > 0 ? 'urgent' : 'high',
            }
          : undefined,
    };
  }

  // 7e. CULLED ANIMALS
  if (/\b(culled|culling)\b/.test(qLower)) {
    const culled = data.goats.filter(g => g.status === 'Culled' || g.status === 'Culling');
    return {
      query,
      headline: `${pluralize(culled.length, 'culled animal')}`,
      summary: culled.length > 0 ? `Animals marked Culled or Culling in Herd Registry.` : `No animals currently marked for culling.`,
      conversationalText:
        culled.length === 0
          ? `There are currently 0 animals marked as Culled or Culling.`
          : `You have ${pluralize(culled.length, 'animal')} marked as Culled/Culling: ${culled.slice(0, 5).map(g => normalizeTag(g.tag_number)).join(', ')}.`,
      briefing:
        culled.length === 0
          ? ['No goats are currently flagged as Culled or Culling in the registry.']
          : [
              `Found ${pluralize(culled.length, 'animal')} marked Culled or Culling.`,
              ...culled.slice(0, 6).map(g => `${normalizeTag(g.tag_number)} (${g.breed}, ${g.gender}) — ${g.status}.`),
            ],
      recommendation:
        culled.length > 0
          ? `Ensure animals marked "Culling" are separated from breeding bucks and transitioned cleanly to sale or removal so feed isn't wasted on unproductive stock.`
          : `Review recurring illness and low-milk reports in Farm Insights → Herd & Growth to spot chronic underperformers worth culling.`,
      appliedFilters: { domain: 'Herd Registry', dateRangeLabel: 'Current registry', filters: ['Status = Culled / Culling'], matchedCount: culled.length },
      metrics: [{ label: 'Culled / Culling', value: String(culled.length) }],
      records: culled.map(g => ({
        id: g.id,
        primary: `${normalizeTag(g.tag_number)}${g.name ? ` — ${g.name}` : ''}`,
        secondary: `${g.breed} • ${g.gender}${g.group ? ` • Group ${g.group}` : ''}`,
        status: g.status || 'Culled',
        goatTag: normalizeTag(g.tag_number),
        route: { tab: 'records', subTab: 'goats' },
      })),
      route: { tab: 'records', subTab: 'goats' },
    };
  }

  const matchedMachineryByName = !mentionedAnimal && !mentionedWorker ? findMatchingMachinery(query, data.machinery) : [];
  const isMachineryQuery =
    /\b(equipment|equipments|machinery|machines?|tools?|implements?|devices?|appliances?|assets?|vehicles?|tractors?|pumps?|generators?|chaff\s+cutters?|weighing\s+scales?|scales?|sprayers?|maintenance|repair|repairs|broken|faulty|servicing|service\s+due|decommissioned|operational)\b/.test(
      qLower
    ) || matchedMachineryByName.length > 0;

  if (isMachineryQuery) {
    let list = [...data.machinery];
    const filters: string[] = [];

    const wantsMaintenanceOrRepair = /\b(maintenance|repair|repairs|broken|faulty|issue|issues|servicing|service\s+due)\b/.test(qLower);
    const wantsOperationalOnly = /\b(operational|working|functional|good\s+condition)\b/.test(qLower) && !wantsMaintenanceOrRepair;
    const wantsDecommissionedOnly = /\b(decommissioned|retired|disposed|scrapped)\b/.test(qLower);

    // Category filters matching MachineryCategory values
    const machineryCategoryMatch: { label: string; test: RegExp } | undefined = [
      { label: 'Farm Machinery & Vehicles', test: /\b(vehicles?|tractors?|trailers?|farm\s+machinery)\b/ },
      { label: 'Livestock Equipment', test: /\b(livestock\s+equipment|milking\s+machines?|weighing\s+scales?|scales?|chaff\s+cutters?|feeders?|troughs?|sprayers?|drench)\b/ },
      { label: 'Tools & Spare Parts', test: /\b(tools?|spare\s+parts?|spares?|wrenches?|hammers?|spades?)\b/ },
      { label: 'Irrigation, Water & Power', test: /\b(irrigation|water\s+pumps?|pumps?|generators?|solar|power|borehole|tanks?)\b/ },
      { label: 'Cold Storage & Kitchen', test: /\b(cold\s+storage|freezer|fridge|cooler|chillers?|kitchen)\b/ },
      { label: 'Security & Networking', test: /\b(security|cctv|cameras?|networking|router|wifi|fencing)\b/ },
      { label: 'Computers & Electronics', test: /\b(computers?|laptops?|electronics?|printers?|tablets?)\b/ },
    ].find(c => c.test.test(qLower));

    if (matchedMachineryByName.length > 0 && !wantsMaintenanceOrRepair && !wantsOperationalOnly && !wantsDecommissionedOnly && !/\b(all|every|list|how\s+many|what\s+machines?|machines?\s+(?:i|we)\s+have)\b/.test(qLower)) {
      list = matchedMachineryByName;
      filters.push(`Matched = "${extractSearchTerms(stripDateExpressions(query)).join(' ')}"`);
    } else if (machineryCategoryMatch && matchedMachineryByName.length > 0) {
      // Prefer direct name matches if user asked for a specific machine like "weighing scale" or "chaff cutter"
      list = matchedMachineryByName;
      filters.push(`Matched = "${extractSearchTerms(stripDateExpressions(query)).join(' ')}"`);
    } else if (machineryCategoryMatch) {
      const byCat = list.filter(m => m.category === machineryCategoryMatch.label);
      if (byCat.length > 0) {
        list = byCat;
        filters.push(`Category = ${machineryCategoryMatch.label}`);
      }
    }

    if (wantsMaintenanceOrRepair) {
      list = list.filter(
        m =>
          m.status === 'Needs Maintenance' ||
          m.status === 'In Repair' ||
          (m.next_service_due && m.next_service_due <= todayStr)
      );
      filters.push('Status = Needs Maintenance / In Repair / Service Due');
    } else if (wantsOperationalOnly) {
      list = list.filter(m => m.status === 'Operational');
      filters.push('Status = Operational');
    } else if (wantsDecommissionedOnly) {
      list = list.filter(m => m.status === 'Decommissioned');
      filters.push('Status = Decommissioned');
    }

    const totalUnits = list.reduce((sum, m) => sum + (Number(m.quantity) || 1), 0);
    const operationalCount = list.filter(m => m.status === 'Operational').length;
    const flaggedEquip = list.filter(m => m.status === 'Needs Maintenance' || m.status === 'In Repair');
    const totalAssetValue = list.reduce((sum, m) => sum + (Number(m.purchase_cost) || 0) * (Number(m.quantity) || 1), 0);

    let groupedRows: QuestionGroupRow[] | undefined;
    if (groupDim === 'category' || groupDim === 'status' || (!wantsMaintenanceOrRepair && list.length >= 4)) {
      const grpMap = new Map<string, { count: number; units: number }>();
      list.forEach(m => {
        const key = groupDim === 'status' ? m.status : m.category || 'Other Equipment';
        const cur = grpMap.get(key) || { count: 0, units: 0 };
        cur.count += 1;
        cur.units += Number(m.quantity) || 1;
        grpMap.set(key, cur);
      });
      if (grpMap.size > 1 || groupDim !== null) {
        groupedRows = Array.from(grpMap.entries())
          .map(([grp, v]) => ({
            group: grp,
            count: v.count,
            extra: `${pluralize(v.units, 'unit')}`,
          }))
          .sort((a, b) => b.count - a.count);
      }
    }

    return {
      query,
      headline: `${pluralize(list.length, 'machine / equipment item')}${wantsMaintenanceOrRepair ? ' needing maintenance or repair' : ''}`,
      summary: `${pluralize(totalUnits, 'total unit')} · ${operationalCount} operational · ${flaggedEquip.length} needing maintenance or repair${totalAssetValue > 0 ? ` · Value ${formatCurrency(totalAssetValue)}` : ''}.`,
      conversationalText:
        list.length === 0
          ? data.machinery.length === 0
            ? `You have 0 machines or equipment registered in the Equipment & Machinery inventory yet.`
            : `No machines or equipment matched that filter (you have ${pluralize(data.machinery.length, 'equipment item')} registered on the farm).`
          : `You have ${pluralize(list.length, 'machine / equipment item')} (${pluralize(totalUnits, 'unit')}) registered on the farm: ${operationalCount} operational${flaggedEquip.length > 0 ? `, ${flaggedEquip.length} needing maintenance or in repair` : ''}.`,
      briefing:
        list.length === 0
          ? ['No equipment or machinery items matched your query.']
          : [
              `Found ${pluralize(list.length, 'equipment item')} (${pluralize(totalUnits, 'unit')}): ${operationalCount} operational, ${flaggedEquip.length} requiring maintenance or repair.`,
              ...(flaggedEquip.length > 0
                ? [`Needs service: ${flaggedEquip.slice(0, 5).map(m => `${m.name} (${m.status}${m.storage_location ? `, ${m.storage_location}` : ''})`).join('; ')}.`]
                : ['All matched equipment items are currently operational.']),
            ],
      recommendation:
        flaggedEquip.length > 0
          ? `Schedule repair for ${flaggedEquip.slice(0, 3).map(m => m.name).join(', ')} promptly to avoid feeding, chopping, weighing, or watering downtime.`
          : undefined,
      appliedFilters: {
        domain: 'Equipment & Machinery',
        dateRangeLabel: 'Current equipment registry',
        filters: filters.length ? filters : ['All registered machinery & equipment'],
        matchedCount: list.length,
      },
      metrics: [
        { label: 'Equipment Items', value: String(list.length) },
        { label: 'Total Units', value: String(totalUnits) },
        { label: 'Operational', value: String(operationalCount) },
        { label: 'Maintenance / Repair', value: String(flaggedEquip.length) },
      ],
      groupedRows,
      records: list.map(m => ({
        id: m.id,
        primary: `${m.name}${Number(m.quantity) > 1 ? ` (×${m.quantity})` : ''}`,
        secondary: [
          m.category,
          m.model_or_serial ? `Model/Serial: ${m.model_or_serial}` : '',
          m.storage_location ? `Location: ${m.storage_location}` : '',
          m.assigned_to ? `Assigned: ${m.assigned_to}` : '',
          m.next_service_due ? `Next service: ${m.next_service_due}` : '',
        ]
          .filter(Boolean)
          .join(' • '),
        date: m.purchase_date || m.last_service_date,
        value: m.purchase_cost ? formatCurrency(Number(m.purchase_cost) * (Number(m.quantity) || 1)) : `Qty ${Number(m.quantity) || 1}`,
        status: m.status,
        route: { tab: 'feed_supply', subTab: 'machinery' },
      })),
      route: { tab: 'feed_supply', subTab: 'machinery' },
    };
  }

  // 7e-2. DOE FLUSHING & BUCK CONDITIONING (both Herd Eligibility AND Program Records)
  if (/\b(flushing|doe\s+flushing|flushed|flushing\s+program|flushing\s+records?)\b/.test(qLower)) {
    const allFlushing = data.doeFlushingRecords || [];
    const soldOrDeadIds = getSoldOrDeadIdentifiers(data.goats, data.sales, data.mortalities);
    const activeQuarantineTags = new Set(
      getActiveQuarantineEntries(data.goats, data.quarantineRecords, data.sales, todayStr)
        .map(q => normalizeTag(q.tag))
        .filter(Boolean)
    );
    const matedOrPregnantDoeTags = new Set<string>();
    data.breeding.forEach(b => {
      const fTag = normalizeTag(b.female_id);
      const st = (b.status || '').toLowerCase();
      const cs = (b.conception_status || '').toLowerCase();
      if (fTag && st !== 'delivered' && st !== 'failed' && st !== 'aborted' && cs !== 'failed') {
        matedOrPregnantDoeTags.add(fTag);
      }
    });
    data.goats.forEach(g => {
      const t = normalizeTag(g.tag_number);
      if (t && (g.status || '').toLowerCase() === 'pregnant') matedOrPregnantDoeTags.add(t);
    });
    const enrolledDoeTags = new Set(
      allFlushing.map(f => normalizeTag(f.doe_tag)).filter(Boolean)
    );

    const eligibleDoes = data.goats.filter(g => {
      const tag = normalizeTag(g.tag_number);
      if (!tag) return false;
      if (isGoatStatusExited(g.status, g.death_date) || isIdentifierSoldOrDead(tag, soldOrDeadIds)) return false;
      if (activeQuarantineTags.has(tag)) return false;
      if (matedOrPregnantDoeTags.has(tag)) return false;
      if (enrolledDoeTags.has(tag)) return false;
      if (!isBreedingEligible(g, 'Female')) return false;
      if (breedFilter.labels.length > 0 && !matchesBreedFilters(g.breed, breedFilter)) return false;
      return true;
    });

    const asksExplicitFlushingRecords =
      /\b(ongoing|in\s+progress|complete|completed|finished|done|not\s+started|records?|history|logged|enrolled|currently\s+(?:in\s+)?flushing)\b/.test(
        qLower
      );
    const asksReadyForFlushing =
      !asksExplicitFlushingRecords &&
      (/\b(ready|eligible|qualif\w*|available|can\s+be|needs?|needing|who\s+is|which\s+(?:animals?|goats?|does?)|animals?\s+(?:for|ready)|goats?\s+(?:for|ready)|does?\s+(?:for|ready)|to\s+enroll|enroll\w*|start\s+flushing|due\s+for)\b/.test(
        qLower
      ) ||
        allFlushing.length === 0);

    // Single-animal eligibility check (e.g., "is goat 77 ready for doe flushing?")
    if (mentionedAnimal && asksReadyForFlushing) {
      const g = mentionedAnimal.goat;
      const tag = mentionedAnimal.tag;
      let ready = false;
      let reason = '';
      if (!g) {
        reason = `${tag} is in the Kids Nursery and has not graduated to the adult breeding herd yet (minimum age 12 months, 25 kg).`;
      } else if (enrolledDoeTags.has(tag)) {
        const rec = allFlushing.find(f => normalizeTag(f.doe_tag) === tag);
        reason = `${tag} is already enrolled in Doe Flushing (${rec?.status || 'Ongoing'}${rec?.feeding_program ? `, ${rec.feeding_program}` : ''}).`;
      } else if (matedOrPregnantDoeTags.has(tag)) {
        reason = `${tag} is currently pregnant or awaiting ultrasound confirmation from an active mating.`;
      } else if (activeQuarantineTags.has(tag)) {
        reason = `${tag} is currently in Quarantine and must clear quarantine before flushing.`;
      } else if (isBreedingEligible(g, 'Female')) {
        ready = true;
        const ageMo = g.dob ? getGoatAgeInMonths(g.dob) : null;
        reason = `${tag} meets all Doe Flushing criteria (Active Female${ageMo != null ? `, ${ageMo} months old` : ''}${g.weight_kg ? `, ${g.weight_kg} kg` : ''}, not pregnant or quarantined).`;
      } else {
        reason =
          getBreedingIneligibilityMessage(g, 'Female') ||
          `${tag} has status "${g.status}" and is not currently Active for doe flushing.`;
      }

      return {
        query,
        headline: ready ? `${tag} is ready for Doe Flushing` : `${tag} is not ready for Doe Flushing`,
        summary: reason,
        conversationalText: reason,
        appliedFilters: {
          domain: 'Breeding & Doe Flushing',
          dateRangeLabel: 'Current herd',
          filters: [`Doe = ${tag}`, 'Check = Flushing Eligibility'],
          matchedCount: ready ? 1 : 0,
        },
        metrics: [
          { label: 'Eligible', value: ready ? 'Yes' : 'No' },
          { label: 'Min Age / Weight', value: '12 mo / 25 kg' },
        ],
        records: g
          ? [
              {
                id: g.id,
                primary: `Doe ${tag}${g.name ? ` (${g.name})` : ''} — ${g.breed}`,
                secondary: `${g.gender} • Status: ${g.status}${g.weight_kg ? ` • ${g.weight_kg} kg` : ''}${g.group ? ` • Group ${g.group}` : ''}`,
                status: ready ? 'Ready for Flushing' : g.status,
                goatTag: tag,
                route: { tab: 'breeding_estimator' },
              },
            ]
          : [],
        route: { tab: 'breeding_estimator' },
      };
    }

    if (asksReadyForFlushing) {
      const filters: string[] = ['Eligibility = Active Female · ≥12 months · ≥25 kg · Not Pregnant/Mated/Enrolled'];
      if (breedFilter.labels.length > 0) filters.push(`Breed = ${breedFilter.labels.join(' / ')}`);
      const ongoingEnrolledCount = allFlushing.filter(f => f.status === 'Ongoing').length;
      const sortedEligible = [...eligibleDoes].sort((a, b) =>
        normalizeTag(a.tag_number).localeCompare(normalizeTag(b.tag_number), undefined, { numeric: true })
      );

      return {
        query,
        headline: `${pluralize(sortedEligible.length, 'doe')} ready for Doe Flushing`,
        summary: `${sortedEligible.length} eligible active does ready to enroll • ${ongoingEnrolledCount} already in ongoing flushing.`,
        conversationalText:
          sortedEligible.length === 0
            ? `There are currently 0 active does ready to enroll in Doe Flushing (criteria: Active female, 12+ months old, 25+ kg, not pregnant/mated, not quarantined, and not already enrolled).${ongoingEnrolledCount > 0 ? ` ${pluralize(ongoingEnrolledCount, 'doe')} already enrolled in ongoing flushing.` : ''}`
            : `I found ${pluralize(sortedEligible.length, 'eligible doe')} ready for Doe Flushing (Active females, 12+ months, 25+ kg, open & not quarantined)${ongoingEnrolledCount > 0 ? `, plus ${ongoingEnrolledCount} already in ongoing flushing` : ''}.`,
        briefing:
          sortedEligible.length === 0
            ? ['Criteria checked: Active Female, ≥ 12 months old, ≥ 25 kg, not pregnant/mated, not in quarantine, not already enrolled.']
            : [
                `${pluralize(sortedEligible.length, 'doe')} meet all pre-breeding flushing criteria and can be enrolled now.`,
                ...sortedEligible.slice(0, 6).map(g => {
                  const ageMo = g.dob ? getGoatAgeInMonths(g.dob) : null;
                  return `${normalizeTag(g.tag_number)}${g.name ? ` (${g.name})` : ''} — ${g.breed}${ageMo != null ? `, ${ageMo} mo` : ''}${g.weight_kg ? `, ${g.weight_kg} kg` : ''}${g.group ? `, Group ${g.group}` : ''}.`;
                }),
              ],
        recommendation:
          sortedEligible.length > 0
            ? `Enroll these eligible does into a 14–21 day high-energy Doe Flushing program before mating to boost ovulation and twinning rates.`
            : `Check young doelings approaching 12 months / 25 kg or does recovering from weaning for your next flushing batch.`,
        appliedFilters: {
          domain: 'Breeding & Doe Flushing',
          dateRangeLabel: 'Current herd',
          filters,
          matchedCount: sortedEligible.length,
        },
        metrics: [
          { label: 'Ready for Flushing', value: String(sortedEligible.length) },
          { label: 'Ongoing Flushing', value: String(ongoingEnrolledCount) },
          { label: 'Criteria', value: 'Female · ≥12m · ≥25kg' },
        ],
        records: sortedEligible.map(g => {
          const tag = normalizeTag(g.tag_number);
          const ageMo = g.dob ? getGoatAgeInMonths(g.dob) : null;
          const wt = g.weight_kg ?? (g as any).weight;
          return {
            id: `flush-elig-${g.id}`,
            primary: `Doe ${tag}${g.name ? ` (${g.name})` : ''} — ${g.breed || 'Goat'}`,
            secondary: `Age: ${ageMo != null ? `${ageMo} mo` : 'Unknown'} • Weight: ${wt ? `${wt} kg` : 'Not weighed'}${g.group ? ` • Group ${g.group}` : ''}`,
            status: 'Ready for Flushing',
            goatTag: tag,
            route: { tab: 'breeding_estimator' },
          };
        }),
        route: { tab: 'breeding_estimator' },
      };
    }

    let list = allFlushing.filter(f => inWindow(f.start_date, win) || inWindow(f.end_date, win));
    const filters: string[] = [];
    if (mentionedAnimal) {
      list = list.filter(f => normalizeTag(f.doe_tag) === mentionedAnimal.tag);
      filters.push(`Doe = ${mentionedAnimal.tag}`);
    }
    if (/\b(ongoing|active|in\s+progress)\b/.test(qLower)) {
      list = list.filter(f => f.status === 'Ongoing');
      filters.push('Status = Ongoing');
    } else if (/\b(complete|completed|finished|done)\b/.test(qLower)) {
      list = list.filter(f => f.status === 'Complete');
      filters.push('Status = Complete');
    } else if (/\bnot\s+started\b/.test(qLower)) {
      list = list.filter(f => f.status === 'Not started');
      filters.push('Status = Not started');
    }
    const ongoingCount = list.filter(f => f.status === 'Ongoing').length;
    const completeCount = list.filter(f => f.status === 'Complete').length;
    return {
      query,
      headline: `${pluralize(list.length, 'doe flushing record')}`,
      summary: `${ongoingCount} ongoing, ${completeCount} complete • ${eligibleDoes.length} additional eligible does ready to enroll.`,
      conversationalText:
        list.length === 0
          ? `No doe flushing records matched${win.hasExplicitRange ? ` for ${win.label}` : ''}. You currently have ${pluralize(eligibleDoes.length, 'eligible doe')} ready to enroll in Doe Flushing.`
          : `You have ${pluralize(list.length, 'doe flushing record')}: ${ongoingCount} ongoing and ${completeCount} complete (${eligibleDoes.length} more eligible does ready to enroll).`,
      appliedFilters: {
        domain: 'Breeding & Doe Flushing',
        dateRangeLabel: win.label,
        filters: filters.length ? filters : ['All doe flushing records'],
        matchedCount: list.length,
      },
      metrics: [
        { label: 'Records', value: String(list.length) },
        { label: 'Ongoing', value: String(ongoingCount) },
        { label: 'Complete', value: String(completeCount) },
        { label: 'Ready to Enroll', value: String(eligibleDoes.length) },
      ],
      records: list.map(f => ({
        id: f.id,
        primary: `Doe ${normalizeTag(f.doe_tag)} — ${f.feeding_program || 'Flushing Program'}`,
        secondary: `Body condition: ${f.body_condition} • ${f.start_date} to ${f.end_date}${f.group ? ` • Group ${f.group}` : ''}`,
        date: f.start_date,
        status: f.status,
        goatTag: normalizeTag(f.doe_tag),
        route: { tab: 'breeding_estimator' },
      })),
      route: { tab: 'breeding_estimator' },
    };
  }

  if (/\b(buck\s+conditioning|conditioning|breeding\s+readiness|ready\s+bucks?|conditioned\s+bucks?|bucks?\s+ready\s+for\s+(?:mating|breeding))\b/.test(qLower)) {
    const allCond = data.buckConditioningRecords || [];
    const soldOrDeadIds = getSoldOrDeadIdentifiers(data.goats, data.sales, data.mortalities);
    const activeQuarantineTags = new Set(
      getActiveQuarantineEntries(data.goats, data.quarantineRecords, data.sales, todayStr)
        .map(q => normalizeTag(q.tag))
        .filter(Boolean)
    );
    const enrolledBuckTags = new Set(
      allCond
        .filter(c => c.health_status !== 'Flagged')
        .map(c => normalizeTag(c.buck_tag))
        .filter(Boolean)
    );

    const eligibleBucks = data.goats.filter(g => {
      const tag = normalizeTag(g.tag_number);
      if (!tag) return false;
      if (isGoatStatusExited(g.status, g.death_date) || isIdentifierSoldOrDead(tag, soldOrDeadIds)) return false;
      if (activeQuarantineTags.has(tag)) return false;
      if (enrolledBuckTags.has(tag)) return false;
      if (!isBreedingEligible(g, 'Male')) return false;
      if (breedFilter.labels.length > 0 && !matchesBreedFilters(g.breed, breedFilter)) return false;
      return true;
    });

    const asksReadyForMating =
      /\b(ready\s+for\s+(?:mating|breeding)|conditioned\s+bucks?|breeding\s+readiness)\b/.test(qLower) ||
      (/\bready\s+bucks?\b/.test(qLower) && !/\bfor\s+(?:buck\s+)?conditioning\b/.test(qLower));
    const asksExplicitCondRecords =
      asksReadyForMating ||
      /\b(ongoing|in\s+progress|flagged|records?|history|logged|enrolled|currently\s+conditioning)\b/.test(qLower);
    const asksReadyForConditioning =
      !asksExplicitCondRecords &&
      (/\b(ready|eligible|qualif\w*|available|can\s+be|needs?|needing|who\s+is|which\s+(?:animals?|goats?|bucks?)|animals?\s+(?:for|ready)|goats?\s+(?:for|ready)|bucks?\s+(?:for|ready)|to\s+enroll|enroll\w*|start\s+(?:buck\s+)?conditioning|due\s+for)\b/.test(
        qLower
      ) ||
        allCond.length === 0);

    // Single-animal eligibility check (e.g., "is buck 12 ready for buck conditioning?")
    if (mentionedAnimal && asksReadyForConditioning) {
      const g = mentionedAnimal.goat;
      const tag = mentionedAnimal.tag;
      let ready = false;
      let reason = '';
      if (!g) {
        reason = `${tag} is in the Kids Nursery and has not reached adult buck conditioning criteria (minimum age 12 months, 35 kg).`;
      } else if (enrolledBuckTags.has(tag)) {
        const rec = allCond.find(c => normalizeTag(c.buck_tag) === tag);
        reason = `${tag} is already enrolled in Buck Conditioning (Readiness: ${rec?.breeding_readiness || 'Conditioning'}, Health: ${rec?.health_status || 'Healthy'}).`;
      } else if (activeQuarantineTags.has(tag)) {
        reason = `${tag} is currently in Quarantine and must clear quarantine before conditioning.`;
      } else if (isBreedingEligible(g, 'Male')) {
        ready = true;
        const ageMo = g.dob ? getGoatAgeInMonths(g.dob) : null;
        reason = `${tag} meets all Buck Conditioning criteria (Active Male${ageMo != null ? `, ${ageMo} months old` : ''}${g.weight_kg ? `, ${g.weight_kg} kg` : ''}, healthy & not quarantined).`;
      } else {
        reason =
          getBreedingIneligibilityMessage(g, 'Male') ||
          `${tag} has status "${g.status}" and is not currently Active for buck conditioning.`;
      }

      return {
        query,
        headline: ready ? `${tag} is ready for Buck Conditioning` : `${tag} is not ready for Buck Conditioning`,
        summary: reason,
        conversationalText: reason,
        appliedFilters: {
          domain: 'Breeding & Buck Conditioning',
          dateRangeLabel: 'Current herd',
          filters: [`Buck = ${tag}`, 'Check = Conditioning Eligibility'],
          matchedCount: ready ? 1 : 0,
        },
        metrics: [
          { label: 'Eligible', value: ready ? 'Yes' : 'No' },
          { label: 'Min Age / Weight', value: '12 mo / 35 kg' },
        ],
        records: g
          ? [
              {
                id: g.id,
                primary: `Buck ${tag}${g.name ? ` (${g.name})` : ''} — ${g.breed}`,
                secondary: `${g.gender} • Status: ${g.status}${g.weight_kg ? ` • ${g.weight_kg} kg` : ''}${g.group ? ` • Group ${g.group}` : ''}`,
                status: ready ? 'Ready for Conditioning' : g.status,
                goatTag: tag,
                route: { tab: 'breeding_estimator' },
              },
            ]
          : [],
        route: { tab: 'breeding_estimator' },
      };
    }

    if (asksReadyForConditioning) {
      const filters: string[] = ['Eligibility = Active Male · ≥12 months · ≥35 kg · Not Quarantined/Enrolled'];
      if (breedFilter.labels.length > 0) filters.push(`Breed = ${breedFilter.labels.join(' / ')}`);
      const activeCondCount = allCond.filter(c => c.breeding_readiness === 'Conditioning').length;
      const readyMatingCount = allCond.filter(c => c.breeding_readiness === 'Ready').length;
      const sortedEligible = [...eligibleBucks].sort((a, b) =>
        normalizeTag(a.tag_number).localeCompare(normalizeTag(b.tag_number), undefined, { numeric: true })
      );

      return {
        query,
        headline: `${pluralize(sortedEligible.length, 'buck')} ready for Buck Conditioning`,
        summary: `${sortedEligible.length} eligible active bucks ready to enroll • ${activeCondCount} currently conditioning • ${readyMatingCount} ready for mating.`,
        conversationalText:
          sortedEligible.length === 0
            ? `There are currently 0 active bucks waiting to enroll in Buck Conditioning (criteria: Active male, 12+ months old, 35+ kg, not quarantined, and not already enrolled).${activeCondCount > 0 || readyMatingCount > 0 ? ` Currently ${activeCondCount} conditioning and ${readyMatingCount} ready for mating.` : ''}`
            : `I found ${pluralize(sortedEligible.length, 'eligible buck')} ready for Buck Conditioning (Active males, 12+ months, 35+ kg, not quarantined)${activeCondCount > 0 || readyMatingCount > 0 ? `, plus ${activeCondCount} currently conditioning and ${readyMatingCount} already ready for mating` : ''}.`,
        briefing:
          sortedEligible.length === 0
            ? ['Criteria checked: Active Male, ≥ 12 months old, ≥ 35 kg, not in quarantine, not already enrolled.']
            : [
                `${pluralize(sortedEligible.length, 'buck')} meet all pre-breeding buck conditioning criteria and can be enrolled now.`,
                ...sortedEligible.slice(0, 6).map(g => {
                  const ageMo = g.dob ? getGoatAgeInMonths(g.dob) : null;
                  return `${normalizeTag(g.tag_number)}${g.name ? ` (${g.name})` : ''} — ${g.breed}${ageMo != null ? `, ${ageMo} mo` : ''}${g.weight_kg ? `, ${g.weight_kg} kg` : ''}${g.group ? `, Group ${g.group}` : ''}.`;
                }),
              ],
        recommendation:
          sortedEligible.length > 0
            ? `Start a 30–45 day Buck Conditioning program (mineral supplementation, deworming, hoof & scrotal check) before introducing these bucks to breeding groups.`
            : `Monitor young bucklings approaching 12 months / 35 kg or review already conditioned bucks in Breeding.`,
        appliedFilters: {
          domain: 'Breeding & Buck Conditioning',
          dateRangeLabel: 'Current herd',
          filters,
          matchedCount: sortedEligible.length,
        },
        metrics: [
          { label: 'Ready for Conditioning', value: String(sortedEligible.length) },
          { label: 'Currently Conditioning', value: String(activeCondCount) },
          { label: 'Ready for Mating', value: String(readyMatingCount) },
          { label: 'Criteria', value: 'Male · ≥12m · ≥35kg' },
        ],
        records: sortedEligible.map(g => {
          const tag = normalizeTag(g.tag_number);
          const ageMo = g.dob ? getGoatAgeInMonths(g.dob) : null;
          const wt = g.weight_kg ?? (g as any).weight;
          return {
            id: `cond-elig-${g.id}`,
            primary: `Buck ${tag}${g.name ? ` (${g.name})` : ''} — ${g.breed || 'Goat'}`,
            secondary: `Age: ${ageMo != null ? `${ageMo} mo` : 'Unknown'} • Weight: ${wt ? `${wt} kg` : 'Not weighed'}${g.group ? ` • Group ${g.group}` : ''}`,
            status: 'Ready for Conditioning',
            goatTag: tag,
            route: { tab: 'breeding_estimator' },
          };
        }),
        route: { tab: 'breeding_estimator' },
      };
    }

    let list = allCond.filter(c => inWindow(c.start_date, win) || inWindow(c.end_date, win));
    const filters: string[] = [];
    if (mentionedAnimal) {
      list = list.filter(c => normalizeTag(c.buck_tag) === mentionedAnimal.tag);
      filters.push(`Buck = ${mentionedAnimal.tag}`);
    }
    if (asksReadyForMating) {
      list = list.filter(c => c.breeding_readiness === 'Ready');
      filters.push('Readiness = Ready for Mating');
    } else if (/\bflagged\b/.test(qLower)) {
      list = list.filter(c => c.health_status === 'Flagged');
      filters.push('Health = Flagged');
    }
    const readyCount = list.filter(c => c.breeding_readiness === 'Ready').length;
    const activeCondCount = list.filter(c => c.breeding_readiness === 'Conditioning').length;
    return {
      query,
      headline: `${pluralize(list.length, 'buck conditioning record')}`,
      summary: `${readyCount} ready for mating, ${activeCondCount} currently conditioning • ${eligibleBucks.length} eligible bucks ready to enroll.`,
      conversationalText:
        list.length === 0
          ? `No buck conditioning records matched${win.hasExplicitRange ? ` for ${win.label}` : ''}. You currently have ${pluralize(eligibleBucks.length, 'eligible buck')} ready to enroll in Buck Conditioning.`
          : `You have ${pluralize(list.length, 'buck conditioning record')}: ${readyCount} ready for mating and ${activeCondCount} currently conditioning (${eligibleBucks.length} more eligible bucks ready to enroll).`,
      appliedFilters: {
        domain: 'Breeding & Buck Conditioning',
        dateRangeLabel: win.label,
        filters: filters.length ? filters : ['All buck conditioning records'],
        matchedCount: list.length,
      },
      metrics: [
        { label: 'Records', value: String(list.length) },
        { label: 'Ready for Mating', value: String(readyCount) },
        { label: 'Conditioning', value: String(activeCondCount) },
        { label: 'Ready to Enroll', value: String(eligibleBucks.length) },
      ],
      records: list.map(c => ({
        id: c.id,
        primary: `Buck ${normalizeTag(c.buck_tag)} — ${c.breeding_readiness}`,
        secondary: `Body: ${c.body_condition} • Health: ${c.health_status} • ${c.start_date} to ${c.end_date}`,
        date: c.start_date,
        status: c.breeding_readiness,
        goatTag: normalizeTag(c.buck_tag),
        route: { tab: 'breeding_estimator' },
      })),
      route: { tab: 'breeding_estimator' },
    };
  }

  // 7e-3. SUPPLIERS & SUPPLY DELIVERIES / INVOICES
  if (/\b(supplier|suppliers|vendor|vendors|deliveries|delivery|supply\s+transactions?|supply\s+orders?|invoices?|unpaid\s+deliveries|pending\s+payments?)\b/.test(qLower)) {
    const wantsDeliveries =
      /\b(deliveries|delivery|transactions?|invoices?|unpaid|pending\s+payments?|orders?)\b/.test(qLower) ||
      win.hasExplicitRange;

    if (wantsDeliveries) {
      let txList = data.supplyTransactions.filter(tx => inWindow(tx.date, win));
      const filters: string[] = [];
      if (/\b(unpaid|pending|owe|owing|partial)\b/.test(qLower)) {
        txList = txList.filter(tx => tx.payment_status === 'Pending' || tx.payment_status === 'Partial');
        filters.push('Payment = Pending / Partial');
      } else if (/\bpaid\b/.test(qLower)) {
        txList = txList.filter(tx => tx.payment_status === 'Paid');
        filters.push('Payment = Paid');
      }
      const matchedSup = data.suppliers.find(s => qNoDatesLower.includes(s.name.toLowerCase()));
      if (matchedSup) {
        txList = txList.filter(tx => tx.supplier_id === matchedSup.id || tx.supplier_name.toLowerCase() === matchedSup.name.toLowerCase());
        filters.push(`Supplier = ${matchedSup.name}`);
      }
      txList.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      const totalSpend = txList.reduce((sum, tx) => sum + (Number(tx.total_cost) || 0), 0);
      const pendingCount = txList.filter(tx => tx.payment_status !== 'Paid').length;

      return {
        query,
        headline: `${pluralize(txList.length, 'supply delivery')}${totalSpend > 0 ? ` (${formatCurrency(totalSpend)})` : ''}`,
        summary: `${pendingCount} pending/partial payment · ${win.label}.`,
        conversationalText:
          txList.length === 0
            ? `No supply deliveries were recorded for ${win.label}.`
            : `You have ${pluralize(txList.length, 'supply delivery')} totaling ${formatCurrency(totalSpend)} (${win.label})${pendingCount > 0 ? `, with ${pendingCount} pending/partial payment` : ''}.`,
        appliedFilters: {
          domain: 'Suppliers & Deliveries',
          dateRangeLabel: win.label,
          filters: filters.length ? filters : ['All supply deliveries'],
          matchedCount: txList.length,
        },
        metrics: [
          { label: 'Deliveries', value: String(txList.length) },
          { label: 'Total Value', value: formatCurrency(totalSpend) },
          { label: 'Pending / Partial', value: String(pendingCount) },
        ],
        records: txList.slice(0, 50).map(tx => ({
          id: tx.id,
          primary: `${tx.item_name} (${tx.quantity} ${tx.unit}) — ${tx.supplier_name}`,
          secondary: [
            tx.invoice_number ? `Invoice: ${tx.invoice_number}` : '',
            tx.received_by ? `Received by: ${tx.received_by}` : '',
            tx.storage_location ? `Stored: ${tx.storage_location}` : '',
          ]
            .filter(Boolean)
            .join(' • ') || tx.supply_type,
          date: tx.date,
          value: tx.total_cost ? formatCurrency(Number(tx.total_cost)) : `${tx.quantity} ${tx.unit}`,
          status: tx.payment_status,
          route: { tab: 'suppliers' },
        })),
        route: { tab: 'suppliers' },
      };
    }

    let supList = [...data.suppliers];
    const filters: string[] = [];
    if (/\bpreferred\b/.test(qLower)) {
      supList = supList.filter(s => s.status === 'Preferred');
      filters.push('Status = Preferred');
    } else if (/\binactive\b/.test(qLower)) {
      supList = supList.filter(s => s.status === 'Inactive');
      filters.push('Status = Inactive');
    } else if (/\bactive\b/.test(qLower)) {
      supList = supList.filter(s => s.status === 'Active' || s.status === 'Preferred');
      filters.push('Status = Active / Preferred');
    }
    const matchedSupByName = supList.filter(s => qNoDatesLower.includes(s.name.toLowerCase()));
    if (matchedSupByName.length > 0) {
      supList = matchedSupByName;
      filters.push(`Name = ${matchedSupByName.map(s => s.name).join(', ')}`);
    }

    return {
      query,
      headline: `${pluralize(supList.length, 'registered supplier')}`,
      summary: `${pluralize(data.supplyTransactions.length, 'recorded supply delivery transaction')}.`,
      conversationalText:
        supList.length === 0
          ? `No registered suppliers matched your search.`
          : `You have ${pluralize(supList.length, 'registered supplier')} on file with ${pluralize(data.supplyTransactions.length, 'supply delivery')}.`,
      appliedFilters: {
        domain: 'Suppliers',
        dateRangeLabel: 'Current supplier roster',
        filters: filters.length ? filters : ['All suppliers'],
        matchedCount: supList.length,
      },
      metrics: [
        { label: 'Suppliers', value: String(supList.length) },
        { label: 'Deliveries', value: String(data.supplyTransactions.length) },
      ],
      records: supList.map(s => ({
        id: s.id,
        primary: s.name,
        secondary: [s.category, s.contact_person ? `Contact: ${s.contact_person}` : '', s.phone, s.location]
          .filter(Boolean)
          .join(' • '),
        status: s.status,
        route: { tab: 'suppliers' },
      })),
      route: { tab: 'suppliers' },
    };
  }

  if (/\b(kid|kids|nursery|wean|nursing)\b/.test(qLower) && !mentionedAnimal) {
    let list = data.kidGrowthRecords.filter(k => inWindow(k.dob, win));
    const filters: string[] = [];
    if (breedFilter.labels.length > 0) {
      list = list.filter(k => matchesBreedFilters(k.breed, breedFilter));
      filters.push(`Breed = ${breedFilter.labels.join(' / ')}`);
    }
    if (/\b(female|females|doe|does)\b/.test(qNoDatesLower)) {
      list = list.filter(k => k.gender === 'Female');
      filters.push('Gender = Female');
    } else if (/\b(male|males|buck|bucks)\b/.test(qNoDatesLower)) {
      list = list.filter(k => k.gender === 'Male');
      filters.push('Gender = Male');
    }
    if (/\bnursing\b/.test(qLower)) {
      list = list.filter(k => k.status === 'Nursing');
      filters.push('Status = Nursing');
    } else if (/\bweaned\b/.test(qLower)) {
      list = list.filter(k => k.status === 'Weaned');
      filters.push('Status = Weaned');
    }
    const weights = list.map(k => Number(k.birth_weight_kg || 0)).filter(w => w > 0);
    const avgBirth = weights.length > 0 ? weights.reduce((a, b) => a + b, 0) / weights.length : 0;
    const nursingCount = list.filter(k => k.status === 'Nursing').length;
    const weanedCount = list.filter(k => k.status === 'Weaned').length;
    return {
      query,
      headline: `${pluralize(list.length, 'kid')} in Kids Registry`,
      summary: `${nursingCount} nursing, ${weanedCount} weaned, average birth weight ${avgBirth > 0 ? `${avgBirth.toFixed(2)} kg` : '—'}.`,
      conversationalText: `You have ${pluralize(list.length, 'kid')} matching your search (${nursingCount} nursing, ${weanedCount} weaned${avgBirth > 0 ? `, avg birth weight ${avgBirth.toFixed(2)} kg` : ''}).`,
      recommendation:
        nursingCount > 0
          ? `Weigh all ${pluralize(nursingCount, 'nursing kid')} every 7–14 days so the Advisor can spot slow gain or weight loss early before weaning.`
          : `Track post-weaning weight gain and deworming schedules on your ${pluralize(weanedCount, 'weaned kid')} to maximize growth rates.`,
      appliedFilters: { domain: 'Kids Nursery', dateRangeLabel: win.label, filters: filters.length ? filters : ['All nursery kids'], matchedCount: list.length },
      metrics: [
        { label: 'Kids Matched', value: String(list.length) },
        { label: 'Nursing', value: String(nursingCount) },
        { label: 'Avg Birth Wt', value: avgBirth > 0 ? `${avgBirth.toFixed(2)} kg` : '—' },
      ],
      records: list.map(k => ({
        id: k.id,
        primary: `Kid ${normalizeTag(k.kid_tag)} (${k.breed})`,
        secondary: `Dam: ${k.dam_tag || '—'} • Birth wt: ${k.birth_weight_kg ? `${k.birth_weight_kg} kg` : '—'}`,
        date: k.dob,
        status: k.status,
        goatTag: normalizeTag(k.kid_tag),
        route: { tab: 'records', subTab: 'kids' },
      })),
      route: { tab: 'records', subTab: 'kids' },
    };
  }

  // =========================================================================
  // 8. HEALTH RECORDS / SICK GOATS (supports animal-scoped, breed, condition & date filtering)
  // =========================================================================
  const knownHealthConditions = Array.from(
    new Set(
      [
        ...data.health.map(h => (h.condition || '').trim()),
        ...data.health.map(h => (h.diagnosis || '').trim()),
        'Pneumonia',
        'Mastitis',
        'Foot Rot',
        'Bloat',
        'Diarrhea',
        'Deworming',
        'Parasites',
        'Coccidiosis',
        'CCPP',
        'PPR',
        'Pink Eye',
        'Mange',
        'Hoof Rot',
        'Fever',
        'Abscess',
      ].filter(c => c.length >= 3)
    )
  ).sort((a, b) => b.length - a.length);
  const matchedHealthCondition = knownHealthConditions.find(c => {
    const esc = c.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${esc}\\b`, 'i').test(qNoDatesLower);
  });

  if (
    Boolean(matchedHealthCondition) ||
    /\b(health|sick|ill|illness|treatment|treatments|clinical|disease|condition|recurring|checkup|checkups|deworming)\b/.test(qLower)
  ) {
    let list = data.health.filter(h => inWindow(h.checkup_date || h.date, win));
    const filters: string[] = [];
    if (mentionedAnimal) {
      const compact = mentionedAnimal.tag.replace(/[-\s_]/g, '');
      list = list.filter(h => {
        const t = normalizeTag(h.goat_id);
        return t === mentionedAnimal.tag || t.replace(/[-\s_]/g, '') === compact;
      });
      filters.push(`Goat = ${mentionedAnimal.tag}`);
    }
    if (breedFilter.labels.length > 0) {
      list = list.filter(h => {
        const g = data.goats.find(x => normalizeTag(x.tag_number) === normalizeTag(h.goat_id));
        return matchesBreedFilters(g?.breed, breedFilter);
      });
      filters.push(`Breed = ${breedFilter.labels.join(' / ')}`);
    }
    if (matchedHealthCondition) {
      list = list.filter(h =>
        fuzzyTokenMatchesText(
          matchedHealthCondition,
          `${h.condition || ''} ${h.diagnosis || ''} ${h.treatment || ''} ${h.checkup_type || ''} ${h.notes || ''}`
        )
      );
      filters.push(`Condition = ${matchedHealthCondition}`);
    }
    if (/\bopen|active|under treatment|critical|sick\b/.test(qLower) && !mentionedAnimal) {
      list = list.filter(h => h.status === 'Under Treatment' || h.status === 'Critical' || h.status === 'Observation');
      filters.push('Status = Under Treatment / Critical / Observation');
    } else if (/\brecovered|resolved|healthy\b/.test(qLower) && !mentionedAnimal) {
      list = list.filter(h => h.status === 'Recovered' || h.status === 'Healthy');
      filters.push('Status = Recovered / Healthy');
    }
    const sorted = [...list].sort((a, b) => (b.checkup_date || b.date || '').localeCompare(a.checkup_date || a.date || ''));
    const openHealth = sorted.filter(h => h.status === 'Under Treatment' || h.status === 'Critical' || h.status === 'Observation');
    const latest = sorted[0];
    const uniqueGoatCount = new Set(sorted.map(h => normalizeTag(h.goat_id))).size;

    const conversationalText =
      sorted.length === 0
        ? mentionedAnimal
          ? `${mentionedAnimal.tag} has no health or treatment records logged${win.start ? ` for ${win.label}` : ''}.`
          : `I didn't find any health records matching that filter.`
        : mentionedAnimal
        ? `${mentionedAnimal.tag} has ${pluralize(sorted.length, 'health record')} (${openHealth.length} active). Latest: ${latest.condition} on ${(latest.checkup_date || latest.date || '').slice(0, 10)} (${latest.status || 'Logged'}).`
        : `I found ${pluralize(sorted.length, 'health record')} across ${pluralize(uniqueGoatCount, 'goat')}, including ${pluralize(openHealth.length, 'active case')}.`;

    return {
      query,
      headline: mentionedAnimal
        ? `Health History: ${mentionedAnimal.tag} (${pluralize(sorted.length, 'record')})`
        : `${pluralize(sorted.length, 'health record')} matched`,
      summary: mentionedAnimal
        ? `${openHealth.length} open/active • ${sorted.length - openHealth.length} resolved/logged`
        : `Covers ${pluralize(uniqueGoatCount, 'unique goat')} (${win.label}).`,
      conversationalText,
      briefing:
        sorted.length === 0
          ? [mentionedAnimal ? `No health entries are recorded for ${mentionedAnimal.tag}.` : `No health records matched ${win.label}.`]
          : [
              mentionedAnimal
                ? `${mentionedAnimal.tag} has ${pluralize(sorted.length, 'recorded health entry', 'recorded health entries')} (${openHealth.length} active).`
                : `Found ${pluralize(sorted.length, 'health log')} across ${pluralize(uniqueGoatCount, 'unique goat')}, including ${pluralize(openHealth.length, 'active/open case')}.`,
              ...sorted.slice(0, 4).map(
                h => `${normalizeTag(h.goat_id)} on ${(h.checkup_date || h.date || '').slice(0, 10)}: ${h.condition} — ${h.treatment || 'Observation'} (${h.status || 'Logged'}${h.vet_name ? `, ${h.vet_name}` : ''}).`
              ),
            ],
      recommendation:
        openHealth.length > 0
          ? `Follow up with the Vet on ${pluralize(openHealth.length, 'active case')} to confirm recovery, close completed outcomes, and track drug withdrawal windows.`
          : sorted.length >= 2 && mentionedAnimal
          ? `${mentionedAnimal.tag} has ${sorted.length} past illness entries — watch for recurring symptoms and keep preventive deworming and vaccinations current.`
          : `No open clinical cases right now — maintain routine herd health checks and vaccination boosters.`,
      appliedFilters: { domain: 'Health & Vet', dateRangeLabel: win.label, startDate: win.start, endDate: win.end, filters: filters.length ? filters : ['All health logs'], matchedCount: sorted.length },
      metrics: [
        { label: 'Records', value: String(sorted.length) },
        { label: 'Active Cases', value: String(openHealth.length) },
        { label: 'Unique Goats', value: String(uniqueGoatCount) },
      ],
      records: sorted.slice(0, 35).map(h => ({
        id: h.id,
        primary: `${normalizeTag(h.goat_id)} — ${h.condition}`,
        secondary: `${h.treatment || 'Observation'}${h.vet_name ? ` • Vet: ${h.vet_name}` : ''}${h.notes ? ` • ${h.notes}` : ''}`,
        date: (h.checkup_date || h.date || '').slice(0, 10),
        status: h.status || 'Logged',
        goatTag: normalizeTag(h.goat_id),
        route: { tab: 'health_vet', subTab: 'health_records' },
      })),
      route: { tab: 'health_vet', subTab: 'health_records' },
      draftTask:
        mentionedAnimal && openHealth.length > 0
          ? {
              findingKey: `health-followup-${mentionedAnimal.tag}-${todayStr}`,
              title: `Vet follow-up for ${mentionedAnimal.tag} (${latest?.condition || 'Health'})`,
              description: `Check recovery status for ${mentionedAnimal.tag}. Latest treatment: ${latest?.treatment || 'Observation'}.`,
              category: 'medical',
              due_date: todayStr,
              assigned_to_role: 'Vet',
              goat_id: mentionedAnimal.tag,
              urgency: 'high',
            }
          : undefined,
    };
  }

  // =========================================================================
  // 9. DAILY REPORTS (supports staff-scoped follow-ups!)
  // =========================================================================
  if (/\b(daily report|daily reports|reports awaiting|unacknowledged report|submitted report)\b/.test(qLower) || (mentionedWorker && /\breports?\b/.test(qLower))) {
    let list = data.dailyReports.filter(r => inWindow(r.date, win));
    const repFilters: string[] = ['Daily reports'];
    if (mentionedWorker) {
      const nl = mentionedWorker.name.toLowerCase();
      list = list.filter(r => (r.reporter_name || '').toLowerCase().includes(nl));
      repFilters.push(`Reporter = ${mentionedWorker.name}`);
    }
    list.sort((a, b) => b.date.localeCompare(a.date));
    const awaiting = list.filter(r => r.status === 'submitted' && !r.is_acknowledged);
    const reportsWithIssues = list.filter(r => (r.reported_issues || []).length > 0);
    return {
      query,
      headline: mentionedWorker
        ? `Daily Reports by ${mentionedWorker.name} (${list.length} total)`
        : `${pluralize(awaiting.length, 'report')} awaiting review (${list.length} total)`,
      summary: `${awaiting.length} awaiting owner review across ${win.label}.`,
      conversationalText:
        list.length === 0
          ? mentionedWorker
            ? `${mentionedWorker.name} has not submitted any daily reports${win.start ? ` for ${win.label}` : ''}.`
            : `No daily team reports were found for ${win.label}.`
          : mentionedWorker
          ? `${mentionedWorker.name} has submitted ${pluralize(list.length, 'daily report')} (${awaiting.length} still awaiting your review).`
          : `There ${awaiting.length === 1 ? 'is' : 'are'} ${pluralize(awaiting.length, 'daily report')} awaiting your review out of ${list.length} submitted.`,
      briefing:
        list.length === 0
          ? [`No daily team reports matched your filter.`]
          : [
              `${pluralize(list.length, 'daily report')} submitted; ${awaiting.length} still awaiting your review.`,
              ...list.slice(0, 4).map(
                r => `${r.role} report by ${r.reporter_name} (${r.date}): ${r.reported_issues?.length ? r.reported_issues.join('; ') : r.notes || 'Submitted without extra notes'}.`
              ),
            ],
      recommendation:
        awaiting.length > 0
          ? `Review and acknowledge the ${pluralize(awaiting.length, 'pending report')} in Farm Insights → Team & Gaps${reportsWithIssues.length > 0 ? ` — ${pluralize(reportsWithIssues.length, 'report')} logged farm issues needing follow-up` : ''}.`
          : `All matched team reports have been reviewed. Encourage staff and vets to submit brief daily reports at shift end.`,
      appliedFilters: { domain: 'Staff & Vet Reports', dateRangeLabel: win.label, filters: repFilters, matchedCount: list.length },
      metrics: [
        { label: 'Awaiting Review', value: String(awaiting.length) },
        { label: 'Total Reports', value: String(list.length) },
      ],
      records: list.map(r => ({
        id: r.id,
        primary: `${r.role} Report — ${r.reporter_name}`,
        secondary: r.reported_issues?.length ? `Issues: ${r.reported_issues.join('; ')}` : r.notes || 'No extra notes',
        date: r.date,
        status: r.is_acknowledged ? 'Acknowledged' : 'Awaiting Review',
        route: { tab: 'tasks' },
      })),
      route: { tab: 'tasks' },
    };
  }

  // =========================================================================
  // 10. SELF-SEARCH FOR SPECIFIC ANIMAL OR STAFF MEMBER
  // =========================================================================
  if (mentionedAnimal) {
    return buildAnimalSelfSearch(query, mentionedAnimal.tag, data, win, todayStr, formatCurrency);
  }
  if (mentionedWorker) {
    return buildStaffSelfSearch(query, mentionedWorker.name, mentionedWorker.worker, data, win, todayStr);
  }

  // =========================================================================
  // 11. GENERAL STAFF / TEAM ROSTER (Staff & Vet on Daily Tasks only by default)
  // =========================================================================
  if (/\b(staff|worker|workers|team|employee|employees|herdsman|herdsmen|caretakers?|attendants?|vet|vets|veterinarians?)\b/.test(qLower)) {
    const includeOwners = /\b(owner|owners|admin|admins|all\s+users)\b/.test(qLower);
    const { staffWorkers, vetWorkers, dailyTaskWorkers } = getDailyTaskWorkers(data.workers);
    const listedWorkers = includeOwners ? data.workers : dailyTaskWorkers;
    const opActsInWin = data.activities.filter(
      a =>
        !isAuthNoiseActivity(a) &&
        (includeOwners || !isOwnerActivityItem(a, data.ownerName, data.workers)) &&
        inWindow((a.timestamp || '').slice(0, 10), win)
    ).length;
    return {
      query,
      headline: includeOwners
        ? `${pluralize(listedWorkers.length, 'registered user')}`
        : `${pluralize(listedWorkers.length, 'daily tasks team member')} (${staffWorkers.length} Staff, ${vetWorkers.length} Vet)`,
      summary: `Type a specific staff or vet name (e.g. "open tasks for ${listedWorkers[0]?.full_name || 'Staff'}") to view their open Daily Tasks and activity logs.`,
      recommendation: `Ask "Open today tasks", "Show tasks for today", or "Activity logs today" to track Staff and Vet shift execution.`,
      appliedFilters: {
        domain: 'Farm Staff & Team',
        dateRangeLabel: 'Current roster',
        filters: [includeOwners ? 'All registered users' : 'Daily Tasks roles (Staff & Vet only)'],
        matchedCount: listedWorkers.length,
      },
      metrics: [
        { label: 'Staff & Vet', value: String(listedWorkers.length) },
        { label: 'Staff', value: String(staffWorkers.length) },
        { label: 'Vet', value: String(vetWorkers.length) },
        { label: 'Operational Logs', value: String(opActsInWin) },
      ],
      records: listedWorkers.map(w => ({
        id: w.id,
        primary: w.full_name,
        secondary: `${w.role || 'Staff'}${w.phone ? ` • ${w.phone}` : ''}${w.location ? ` • ${w.location}` : ''}`,
        status: w.status || 'Active',
        route: { tab: 'users' },
      })),
      route: { tab: 'users' },
    };
  }

  // =========================================================================
  // 11b. HERD / ANIMALS / BREEDS (counts, fuzzy multi-breed, birth/added date window, grouping)
  // =========================================================================
  const soldOrDead = getSoldOrDeadIdentifiers(data.goats, data.sales, data.mortalities);
  const livingGoats = data.goats.filter(
    g => !isGoatStatusExited(g.status, g.death_date) && !isIdentifierSoldOrDead(g.tag_number, soldOrDead)
  );

  const matchedGroupMatch = qNoDatesLower.match(/\bgroup\s*([a-z0-9]+)\b/i);
  const matchedGroup = matchedGroupMatch ? matchedGroupMatch[1].toUpperCase() : null;
  const asksBreedBreakdown = /\b(breed\s+distribution|which\s+breed|most\s+common\s+breed|all\s+breeds?|list\s+breeds?|breeds?\s+(?:do\s+i\s+have|breakdown|list|count|on\s+(?:the\s+)?farm)|vs|compare)\b/.test(qLower);
  const asksGroupBreakdown = /\b(all\s+groups?|list\s+groups?|groups?\s+breakdown|by\s+groups?)\b/.test(qLower);
  const asksBirthDateFilter = /\b(born|birth|births|kidded)\b/.test(qNoDatesLower) && Boolean(win.start || win.end);
  const asksAddedDateFilter = /\b(added|registered|new|purchased|bought|acquired)\b/.test(qNoDatesLower) && Boolean(win.start || win.end);

  if (
    breedFilter.terms.length > 0 ||
    matchedGroup ||
    asksBreedBreakdown ||
    asksGroupBreakdown ||
    asksBirthDateFilter ||
    asksAddedDateFilter ||
    /\b(animal|animals|goat|goats|herd|doe|does|buck|bucks|female|females|male|males|breed|breeds|group|groups|active|healthy)\b/.test(qLower)
  ) {
    const asksStrictlyActive = /\b(active|healthy)\b/.test(qNoDatesLower) && !/\ball\b/.test(qNoDatesLower);
    let list = asksStrictlyActive
      ? livingGoats.filter(g => (g.status || 'Active') === 'Active')
      : livingGoats;
    const filters: string[] = [asksStrictlyActive ? 'Status = Active (Healthy living herd)' : 'Living herd on farm'];

    if (breedFilter.labels.length > 0) {
      list = list.filter(g => matchesBreedFilters(g.breed, breedFilter));
      filters.push(`Breed = ${breedFilter.labels.join(' / ')}`);
    }
    if (matchedGroup) {
      list = list.filter(g => (g.group || 'A').toUpperCase() === matchedGroup);
      filters.push(`Group = ${matchedGroup}`);
    }
    if (asksBirthDateFilter) {
      list = list.filter(g => inWindow(g.dob, win));
      filters.push(`Born in ${win.label}`);
    } else if (asksAddedDateFilter) {
      list = list.filter(g => inWindow(g.created_at, win));
      filters.push(`Added in ${win.label}`);
    }

    if (/\b(female|females|doe|does)\b/.test(qNoDatesLower)) {
      list = list.filter(g => g.gender === 'Female');
      filters.push('Gender = Female');
    } else if (/\b(male|males|buck|bucks)\b/.test(qNoDatesLower)) {
      list = list.filter(g => g.gender === 'Male');
      filters.push('Gender = Male');
    }

    const effectiveGroupDim = asksGroupBreakdown ? 'group' : asksBreedBreakdown || breedFilter.terms.length > 1 ? 'breed' : groupDim;
    let groupedRows: QuestionGroupRow[] | undefined;
    if (effectiveGroupDim === 'breed' || effectiveGroupDim === 'status' || effectiveGroupDim === 'group') {
      const map = new Map<string, number>();
      list.forEach(g => {
        const k =
          effectiveGroupDim === 'breed'
            ? g.breed || 'Unknown'
            : effectiveGroupDim === 'status'
            ? g.status || 'Active'
            : g.group
            ? `Group ${g.group}`
            : 'Unassigned';
        map.set(k, (map.get(k) || 0) + 1);
      });
      groupedRows = Array.from(map.entries())
        .map(([k, count]) => ({ group: k, count }))
        .sort((a, b) => b.count - a.count);
    }

    const weights = list.map(g => Number(g.weight_kg || 0)).filter(w => w > 0);
    const avgWeight = weights.length > 0 ? weights.reduce((a, b) => a + b, 0) / weights.length : 0;

    const females = list.filter(g => g.gender === 'Female').length;
    const males = list.filter(g => g.gender === 'Male').length;
    const nonActiveLiving = livingGoats.length - livingGoats.filter(g => (g.status || 'Active') === 'Active').length;
    const missingWeights = list.filter(g => !g.weight_kg || Number(g.weight_kg) <= 0).length;

    const breedDisplayLabel = breedFilter.labels.join(' / ');
    const scopeLabel = [
      asksStrictlyActive ? 'active' : '',
      breedDisplayLabel,
      /\b(female|females|doe|does)\b/.test(qNoDatesLower) ? 'female' : /\b(male|males|buck|bucks)\b/.test(qNoDatesLower) ? 'male' : '',
      matchedGroup ? `Group ${matchedGroup}` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const herdAdvice =
      list.length > 0 && males > 0 && females / males > 30
        ? `Your buck-to-doe ratio is 1:${Math.round(females / males)} (${males} bucks to ${females} does). Consider adding a breeding buck to keep conception rates high.`
        : list.length > 0 && missingWeights > Math.max(2, Math.floor(list.length * 0.3))
        ? `${pluralize(missingWeights, 'animal')} are missing recorded weights. Schedule a herd weigh-in so dosages and feed rations stay accurate.`
        : undefined;

    const topBreedLine =
      (asksBreedBreakdown || breedFilter.terms.length > 1) && groupedRows && groupedRows.length > 0
        ? `Your matching herd of ${pluralize(list.length, 'goat')} spans ${pluralize(groupedRows.length, 'breed')}, led by ${groupedRows[0].group} (${groupedRows[0].count}).`
        : null;

    const periodClause = asksBirthDateFilter
      ? ` born during ${win.label}`
      : asksAddedDateFilter
      ? ` added during ${win.label}`
      : '';

    return {
      query,
      headline: scopeLabel
        ? `${pluralize(list.length, `${scopeLabel} animal`)}${periodClause || ' on farm'}`
        : `${pluralize(list.length, 'living animal')}${periodClause || ' on farm'}`,
      summary: `${females} females, ${males} males${avgWeight > 0 ? `, average weight ${avgWeight.toFixed(1)} kg` : ''}.`,
      conversationalText:
        topBreedLine ||
        (list.length === 0
          ? `There are no ${scopeLabel || 'living'} animals${periodClause} matching that filter.`
          : asksStrictlyActive && !breedDisplayLabel && !matchedGroup && !periodClause
          ? `You currently have ${pluralize(list.length, 'active animal')} on the farm (${females} females, ${males} males)${nonActiveLiving > 0 ? `, plus ${nonActiveLiving} other living animals in Pregnant, Treatment, or Quarantine status` : ''}.`
          : `You have ${pluralize(list.length, scopeLabel ? `${scopeLabel} animal` : 'living animal')}${periodClause || ' on the farm'} (${females} females, ${males} males${avgWeight > 0 ? `, average weight ${avgWeight.toFixed(1)} kg` : ''}).`),
      recommendation: herdAdvice,
      appliedFilters: {
        domain: 'Herd Registry',
        dateRangeLabel: periodClause ? win.label : 'Current active herd',
        startDate: periodClause ? win.start : undefined,
        endDate: periodClause ? win.end : undefined,
        filters,
        matchedCount: list.length,
      },
      metrics: [
        { label: asksStrictlyActive ? 'Active Animals' : 'Living Animals', value: String(list.length) },
        { label: 'Females', value: String(females) },
        { label: 'Males', value: String(males) },
        { label: 'Avg Weight', value: avgWeight > 0 ? `${avgWeight.toFixed(1)} kg` : '—' },
      ],
      groupedRows,
      records: list.slice(0, 50).map(g => ({
        id: g.id,
        primary: `${normalizeTag(g.tag_number)}${g.name ? ` — ${g.name}` : ''}`,
        secondary: `${g.breed} • ${g.gender}${g.group ? ` • Group ${g.group}` : ''}${asksBirthDateFilter && g.dob ? ` • Born ${g.dob}` : ''}`,
        date: asksBirthDateFilter ? g.dob : asksAddedDateFilter ? (g.created_at || '').slice(0, 10) : undefined,
        value: g.weight_kg ? `${g.weight_kg} kg` : undefined,
        status: g.status || 'Active',
        goatTag: normalizeTag(g.tag_number),
        route: { tab: 'records', subTab: 'goats' },
      })),
      route: { tab: 'records', subTab: 'goats' },
    };
  }

  // =========================================================================
  // 12. UNIVERSAL TOKENIZED + FUZZY FALLBACK ACROSS ALL 24 FARM COLLECTIONS
  // Separates Primary Farm Records from Audit Activity Logs so noisy task logs
  // never crowd out actual machinery, inventory, animal, or financial records.
  // =========================================================================
  const searchTerms = extractSearchTerms(stripDateExpressions(query));

  // If the user asked for a pure date/period with no extra topical keywords (e.g. "everything today", "Oct 1 to Oct 15"),
  // return the Comprehensive Farm Period Report!
  if (win.hasExplicitRange && searchTerms.length === 0) {
    return buildFarmPeriodReport(query, data, win, todayStr, formatCurrency);
  }

  type TaggedHit = QuestionRecordRow & { _module: string };
  const primaryHits: TaggedHit[] = [];
  const activityHits: TaggedHit[] = [];
  const effectiveTerms = searchTerms.length > 0 ? searchTerms : [qNoDatesLower || qLower];
  const matchesFields = (...fields: Array<string | undefined | null>) => {
    const combined = fields.filter(Boolean).join(' ');
    if (!combined) return false;
    const matchedCount = effectiveTerms.filter(t => fuzzyTokenMatchesText(t, combined)).length;
    if (effectiveTerms.length === 1) return matchedCount === 1;
    if (effectiveTerms.length === 2) return matchedCount === 2;
    return matchedCount >= Math.ceil(effectiveTerms.length * 0.7);
  };

  // 1. Equipment & Machinery (date-aware when range provided)
  data.machinery.forEach(m => {
    if (win.hasExplicitRange && !inWindow(m.purchase_date, win) && !inWindow(m.last_service_date, win) && !inWindow(m.created_at, win)) return;
    if (matchesFields(m.name, m.category, m.model_or_serial, m.storage_location, m.assigned_to, m.status, m.notes)) {
      primaryHits.push({
        _module: 'Equipment & Machinery',
        id: `eq-${m.id}`,
        primary: `Equipment: ${m.name}${Number(m.quantity) > 1 ? ` (×${m.quantity})` : ''}`,
        secondary: `${m.category}${m.storage_location ? ` • ${m.storage_location}` : ''}`,
        date: m.purchase_date || m.last_service_date,
        value: m.purchase_cost ? formatCurrency(Number(m.purchase_cost)) : undefined,
        status: m.status,
        route: { tab: 'feed_supply', subTab: 'machinery' },
      });
    }
  });

  // 2. Inventory / Stock (Feeds, Fodder, Medications, Farm Inputs)
  if (!win.hasExplicitRange) {
    allStockItems.forEach(item => {
      if (matchesFields(item.name, item.category, item.supplier)) {
        primaryHits.push({
          _module: 'Inventory & Stock',
          id: `inv-${item.id}`,
          primary: `${item.category}: ${item.name}`,
          secondary: `Min threshold: ${item.min} ${item.unit}${item.supplier ? ` • Supplier: ${item.supplier}` : ''}`,
          value: `${item.qty} ${item.unit}`,
          status: item.qty <= 0 ? 'Empty' : item.qty <= item.min ? 'Low' : 'Healthy',
          route: { tab: 'feed_supply', subTab: 'overview' },
        });
      }
    });
    data.suppliers.forEach(s => {
      if (matchesFields(s.name, s.category, s.contact_person, s.phone, s.location, s.notes)) {
        primaryHits.push({
          _module: 'Suppliers',
          id: `sup-${s.id}`,
          primary: `Supplier: ${s.name}`,
          secondary: `${s.category}${s.phone ? ` • ${s.phone}` : ''}`,
          status: s.status,
          route: { tab: 'suppliers' },
        });
      }
    });
  }

  // 3. Supply Deliveries & Stock Movements
  data.supplyTransactions.forEach(tx => {
    if (!inWindow(tx.date, win)) return;
    if (matchesFields(tx.item_name, tx.supplier_name, tx.invoice_number, tx.storage_location, tx.received_by, tx.notes)) {
      primaryHits.push({
        _module: 'Supply Deliveries',
        id: `stx-${tx.id}`,
        primary: `Delivery: ${tx.item_name} (${tx.quantity} ${tx.unit})`,
        secondary: `Supplier: ${tx.supplier_name}${tx.invoice_number ? ` • Inv #${tx.invoice_number}` : ''}`,
        date: tx.date,
        value: tx.total_cost ? formatCurrency(Number(tx.total_cost)) : `${tx.quantity} ${tx.unit}`,
        status: tx.payment_status,
        route: { tab: 'suppliers' },
      });
    }
  });
  data.stockMovements.forEach(sm => {
    if (!inWindow(sm.date, win)) return;
    if (matchesFields(sm.item_name, sm.inventory_category, sm.movement_type, sm.handled_by, sm.notes, sm.reference_no)) {
      primaryHits.push({
        _module: 'Stock Movements',
        id: `sm-${sm.id}`,
        primary: `${sm.movement_type}: ${sm.item_name}`,
        secondary: `${sm.inventory_category}${sm.handled_by ? ` • ${sm.handled_by}` : ''}`,
        date: sm.date,
        value: `${sm.quantity} ${sm.unit}`,
        route: { tab: 'feed_supply', subTab: 'overview' },
      });
    }
  });

  // 4. Herd & Kids Nursery
  data.goats.forEach(g => {
    if (win.hasExplicitRange && !inWindow(g.dob, win) && !inWindow(g.created_at, win) && !inWindow(g.death_date, win)) return;
    if (matchesFields(g.tag_number, g.name, g.breed, g.status, g.group, g.notes, g.seller_name, g.death_cause)) {
      primaryHits.push({
        _module: 'Herd Registry',
        id: `g-${g.id}`,
        primary: `Goat ${normalizeTag(g.tag_number)}${g.name ? ` (${g.name})` : ''}`,
        secondary: `${g.breed} • ${g.gender}${g.group ? ` • Group ${g.group}` : ''}`,
        status: g.status || 'Active',
        goatTag: normalizeTag(g.tag_number),
        route: { tab: 'records', subTab: 'goats' },
      });
    }
  });
  data.kidGrowthRecords.forEach(k => {
    if (win.hasExplicitRange && !inWindow(k.dob, win) && !inWindow(k.created_at, win)) return;
    if (matchesFields(k.kid_tag, k.kid_name, k.breed, k.status, k.dam_tag, k.sire_tag, k.notes)) {
      primaryHits.push({
        _module: 'Kids Nursery',
        id: `kid-${k.id}`,
        primary: `Kid ${normalizeTag(k.kid_tag)} (${k.breed})`,
        secondary: `Dam: ${k.dam_tag || '—'} • Status: ${k.status}`,
        date: k.dob,
        status: k.status,
        goatTag: normalizeTag(k.kid_tag),
        route: { tab: 'records', subTab: 'kids' },
      });
    }
  });

  // 5. Health, Mortality, Vaccinations, Quarantine
  data.health.forEach(h => {
    if (!inWindow(h.checkup_date || h.date, win)) return;
    if (matchesFields(h.condition, h.diagnosis, h.treatment, h.goat_id, h.vet_name, h.notes, h.checkup_type)) {
      primaryHits.push({
        _module: 'Health Records',
        id: `h-${h.id}`,
        primary: `Health: ${normalizeTag(h.goat_id)} — ${h.condition}`,
        secondary: `${h.treatment || 'Observation'}${h.vet_name ? ` • Vet: ${h.vet_name}` : ''}`,
        date: (h.checkup_date || h.date || '').slice(0, 10),
        status: h.status || 'Logged',
        goatTag: normalizeTag(h.goat_id),
        route: { tab: 'health_vet', subTab: 'health_records' },
      });
    }
  });
  data.mortalities.forEach(m => {
    if (!inWindow(m.death_date || m.created_at, win)) return;
    if (matchesFields(m.goat_id, m.goat_name, m.breed, m.death_cause, m.custom_cause, m.death_examiner, m.death_notes)) {
      primaryHits.push({
        _module: 'Mortality',
        id: `mort-${m.id}`,
        primary: `Mortality: Goat ${normalizeTag(m.goat_id)} — ${m.death_cause}`,
        secondary: `${m.breed ? `${m.breed} • ` : ''}${m.death_examiner || m.death_notes || 'Logged mortality'}`,
        date: (m.death_date || m.created_at || '').slice(0, 10),
        status: 'Dead',
        goatTag: normalizeTag(m.goat_id),
        route: { tab: 'health_vet', subTab: 'mortality' },
      });
    }
  });
  data.vaccinationEvents.forEach(v => {
    if (!inWindow(v.date, win)) return;
    if (matchesFields(v.vaccine_name, v.target_label, v.dose, v.notes, v.administrator)) {
      primaryHits.push({
        _module: 'Vaccinations',
        id: `vac-${v.id}`,
        primary: `Vaccination: ${v.vaccine_name}`,
        secondary: `${v.target_label} (${v.animal_count} animals)`,
        date: v.date,
        status: v.status,
        route: { tab: 'health_vet', subTab: 'vaccinations' },
      });
    }
  });
  data.quarantineRecords.forEach(q => {
    if (!inWindow(q.start_date, win)) return;
    if (matchesFields(q.goat_id, q.breed, q.reason, q.pen_location, q.status, q.notes)) {
      primaryHits.push({
        _module: 'Quarantine',
        id: `qr-${q.id}`,
        primary: `Quarantine: ${normalizeTag(q.goat_id)} — ${q.reason}`,
        secondary: q.pen_location,
        date: q.start_date,
        status: q.status,
        goatTag: normalizeTag(q.goat_id),
        route: { tab: 'health_vet', subTab: 'quarantine' },
      });
    }
  });

  // 6. Breeding, Doe Flushing & Buck Conditioning
  data.breeding.forEach(b => {
    if (!inWindow(b.mating_date || b.actual_birth_date || b.expected_birth, win)) return;
    if (matchesFields(b.female_id, b.male_id, b.breed, b.status, b.conception_status, b.notes)) {
      primaryHits.push({
        _module: 'Breeding',
        id: `br-${b.id}`,
        primary: `Breeding: Dam ${normalizeTag(b.female_id)} × Sire ${normalizeTag(b.male_id) || 'Unknown'}`,
        secondary: `Mated: ${b.mating_date || 'Unknown'} • Due: ${b.expected_birth || 'Unknown'}`,
        date: b.mating_date || b.expected_birth,
        status: b.status || b.conception_status || 'Active',
        goatTag: normalizeTag(b.female_id),
        route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
      });
    }
  });
  (data.doeFlushingRecords || []).forEach(f => {
    if (!inWindow(f.start_date, win)) return;
    if (matchesFields(f.doe_tag, f.feeding_program, f.body_condition, f.status, f.group, f.notes)) {
      primaryHits.push({
        _module: 'Doe Flushing',
        id: `fl-${f.id}`,
        primary: `Doe Flushing: ${normalizeTag(f.doe_tag)} — ${f.feeding_program}`,
        secondary: `Body: ${f.body_condition} • ${f.start_date} to ${f.end_date}`,
        date: f.start_date,
        status: f.status,
        goatTag: normalizeTag(f.doe_tag),
        route: { tab: 'breeding_estimator' },
      });
    }
  });
  (data.buckConditioningRecords || []).forEach(c => {
    if (!inWindow(c.start_date, win)) return;
    if (matchesFields(c.buck_tag, c.breeding_readiness, c.body_condition, c.health_status, c.group, c.notes)) {
      primaryHits.push({
        _module: 'Buck Conditioning',
        id: `bc-${c.id}`,
        primary: `Buck Conditioning: ${normalizeTag(c.buck_tag)} — ${c.breeding_readiness}`,
        secondary: `Body: ${c.body_condition} • Health: ${c.health_status}`,
        date: c.start_date,
        status: c.breeding_readiness,
        goatTag: normalizeTag(c.buck_tag),
        route: { tab: 'breeding_estimator' },
      });
    }
  });

  // 7. Sales, Expenses & Milk
  data.sales.forEach(s => {
    if (!inWindow(s.sale_date, win)) return;
    if (matchesFields(s.goat_id, s.buyer_name, s.group, s.seller_name)) {
      const matchedG = data.goats.find(x => normalizeTag(x.tag_number) === normalizeTag(s.goat_id));
      const bPrice = Number(s.purchase_price ?? matchedG?.purchase_price ?? 0);
      const sPrice = Number(s.price) || 0;
      const netP = s.profit_loss != null ? Number(s.profit_loss) : sPrice - bPrice;
      const netLbl = `${netP >= 0 ? '+' : '-'}${formatCurrency(Math.abs(netP))}`;
      primaryHits.push({
        _module: 'Sales',
        id: `sale-${s.id}`,
        primary: `Sale: ${normalizeTag(s.goat_id)} → ${s.buyer_name}`,
        secondary: `Buying: ${formatCurrency(bPrice)} • Selling: ${formatCurrency(sPrice)} • Net Profit: ${netLbl}`,
        date: s.sale_date,
        value: `Net ${netLbl}`,
        goatTag: normalizeTag(s.goat_id),
        route: { tab: 'reports', subTab: 'sales' },
      });
    }
  });
  data.expenses.forEach(e => {
    if (!inWindow(e.date, win)) return;
    if (matchesFields(e.title, e.category, e.notes, e.submitted_by)) {
      primaryHits.push({
        _module: 'Expenses',
        id: `e-${e.id}`,
        primary: `Expense: ${e.title}`,
        secondary: e.category,
        date: e.date,
        value: formatCurrency(e.amount),
        route: { tab: 'reports', subTab: 'expenses' },
      });
    }
  });
  data.milk.forEach(m => {
    if (!inWindow(m.date, win)) return;
    if (matchesFields(m.goat_id, `${m.total_liters}`)) {
      primaryHits.push({
        _module: 'Milk Logs',
        id: `milk-${m.id}`,
        primary: `Milk: ${normalizeTag(m.goat_id)} — ${m.total_liters} L`,
        secondary: `AM ${m.morning_liters} L • PM ${m.evening_liters} L`,
        date: m.date,
        value: `${m.total_liters} L`,
        goatTag: normalizeTag(m.goat_id),
      });
    }
  });

  // 8. Tasks & Daily Reports
  data.farmTasks.forEach(t => {
    if (!inWindow(t.due_date, win)) return;
    if (matchesFields(t.title, t.description, t.assigned_to_name, t.category)) {
      primaryHits.push({
        _module: 'Daily Tasks',
        id: `t-${t.id}`,
        primary: `Task: ${t.title}`,
        secondary: t.assigned_to_name || t.assigned_to_role || 'Staff',
        date: t.due_date,
        status: t.is_completed ? 'Done' : 'Open',
        route: { tab: 'tasks' },
      });
    }
  });
  data.dailyReports.forEach(r => {
    if (!inWindow(r.date, win)) return;
    if (matchesFields(r.reporter_name, r.role, r.notes, ...(r.reported_issues || []))) {
      primaryHits.push({
        _module: 'Team Reports',
        id: `dr-${r.id}`,
        primary: `${r.role} Report — ${r.reporter_name}`,
        secondary: r.reported_issues?.length ? r.reported_issues.join('; ') : r.notes || 'Submitted',
        date: r.date,
        status: r.is_acknowledged ? 'Acknowledged' : 'Awaiting Review',
        route: { tab: 'tasks' },
      });
    }
  });

  // 9. Audit Activity Logs (only mixed in if user asked for history/logs OR no primary farm records matched)
  const wantsAuditLogs = /\b(activity|activities|audit|history|log|logs|logged)\b/.test(qLower);
  if (wantsAuditLogs || primaryHits.length === 0) {
    data.activities.forEach(a => {
      if (isAuthNoiseActivity(a)) return;
      if (!inWindow((a.timestamp || '').slice(0, 10), win)) return;
      if (matchesFields(a.action, a.details, a.user_name, a.category)) {
        activityHits.push({
          _module: 'Activity Logs',
          id: `a-${a.id}`,
          primary: a.action,
          secondary: `${a.user_name} • ${a.category}`,
          date: (a.timestamp || '').slice(0, 10),
          route: { tab: 'activity_logs' },
        });
      }
    });
  }

  const hits: TaggedHit[] = wantsAuditLogs ? [...primaryHits, ...activityHits] : primaryHits.length > 0 ? primaryHits : activityHits;
  hits.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const moduleCounts = new Map<string, number>();
  hits.forEach(h => moduleCounts.set(h._module, (moduleCounts.get(h._module) || 0) + 1));
  const groupedRows: QuestionGroupRow[] | undefined =
    moduleCounts.size > 1
      ? Array.from(moduleCounts.entries())
          .map(([group, count]) => ({ group, count }))
          .sort((a, b) => b.count - a.count)
      : undefined;

  return {
    query,
    headline:
      hits.length > 0
        ? `Found ${pluralize(hits.length, 'record')} matching "${query}"`
        : `No records matched "${query}"`,
    summary:
      hits.length > 0
        ? `Matched across ${Array.from(moduleCounts.keys()).join(', ')} (${win.label}).`
        : 'Try asking about today’s report, machines/equipment, sales, expenses, dead animals, herd breeds, quarantine list, stock levels, suppliers, or daily tasks.',
    conversationalText:
      hits.length > 0
        ? `I found ${pluralize(hits.length, 'record')} matching "${query}"${moduleCounts.size === 1 ? ` in ${Array.from(moduleCounts.keys())[0]}` : ` across ${Array.from(moduleCounts.keys()).join(', ')}`}${win.hasExplicitRange ? ` (${win.label})` : ''}.`
        : `I couldn't find any farm records matching "${query}"${win.hasExplicitRange ? ` for ${win.label}` : ''}. You can ask about machines and equipment, today's report, sales, expenses, dead animals, herd breeds and statuses, quarantine list, stock levels, suppliers, or daily tasks.`,
    appliedFilters: {
      domain: moduleCounts.size === 1 ? Array.from(moduleCounts.keys())[0] : 'All Farm Records',
      dateRangeLabel: win.label,
      startDate: win.start,
      endDate: win.end,
      filters: [`Keyword = "${effectiveTerms.join(' ')}"`],
      matchedCount: hits.length,
    },
    metrics: hits.length > 0 ? [{ label: 'Matches', value: String(hits.length) }] : [],
    groupedRows,
    records: hits.slice(0, 40).map(({ _module: _unused, ...row }) => row),
  };
}

export function buildExampleQuestions(_data: FarmAdvisorDataset): string[] {
  return [
    "Today's report",
    'Sales this month',
    'Animals on quarantine',
    'Show tasks for today',
    'Upcoming kidding?',
  ];
}
