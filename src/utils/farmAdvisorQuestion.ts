import { AppView, GoatRecord, HealthRecord, WorkerRecord } from '../types';
import {
  addDaysIso,
  AdvisorTaskDraft,
  diffDays,
  FarmAdvisorDataset,
  getActiveUpcomingAndOverdueKiddings,
  normalizeTag,
  toIsoDate,
} from './farmAdvisorEngine';
import { getSoldOrDeadIdentifiers, isGoatStatusExited, isIdentifierSoldOrDead } from './healthMetricsHelper';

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

interface ParsedDateWindow {
  label: string;
  start?: string;
  end?: string;
  isFuture?: boolean;
}

function parseDateWindow(qLower: string, todayStr: string): ParsedDateWindow {
  const explicitRange = qLower.match(/(\d{4}-\d{2}-\d{2})\s*(?:to|through|-|until)\s*(\d{4}-\d{2}-\d{2})/);
  if (explicitRange) {
    return {
      label: `${explicitRange[1]} to ${explicitRange[2]}`,
      start: explicitRange[1],
      end: explicitRange[2],
    };
  }
  const singleDate = qLower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (singleDate) {
    return {
      label: singleDate[1],
      start: singleDate[1],
      end: singleDate[1],
    };
  }
  if (/\btoday\b/.test(qLower)) {
    return { label: `Today (${todayStr})`, start: todayStr, end: todayStr };
  }
  if (/\byesterday\b/.test(qLower)) {
    const y = addDaysIso(todayStr, -1);
    return { label: `Yesterday (${y})`, start: y, end: y };
  }
  const nextDaysMatch = qLower.match(/\bnext\s+(\d+)\s*days?\b/);
  if (nextDaysMatch) {
    const n = Math.min(365, Math.max(1, parseInt(nextDaysMatch[1], 10)));
    const end = addDaysIso(todayStr, n);
    return { label: `Next ${n} days (${todayStr} to ${end})`, start: todayStr, end, isFuture: true };
  }
  const lastDaysMatch = qLower.match(/\b(?:last|past)\s+(\d+)\s*days?\b/);
  if (lastDaysMatch) {
    const n = Math.min(365, Math.max(1, parseInt(lastDaysMatch[1], 10)));
    const start = addDaysIso(todayStr, -(n - 1));
    return { label: `Last ${n} days (${start} to ${todayStr})`, start, end: todayStr };
  }
  if (/\bthis week\b/.test(qLower)) {
    const start = addDaysIso(todayStr, -6);
    return { label: `This week (${start} to ${todayStr})`, start, end: todayStr };
  }
  if (/\blast week\b/.test(qLower)) {
    const end = addDaysIso(todayStr, -7);
    const start = addDaysIso(todayStr, -13);
    return { label: `Last week (${start} to ${end})`, start, end };
  }
  if (/\bthis month\b/.test(qLower)) {
    const start = `${todayStr.slice(0, 7)}-01`;
    return { label: `This month (${start} to ${todayStr})`, start, end: todayStr };
  }
  if (/\blast month\b/.test(qLower)) {
    const now = new Date(`${todayStr}T00:00:00`);
    const prevFirst = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevLast = new Date(now.getFullYear(), now.getMonth(), 0);
    const start = toIsoDate(prevFirst);
    const end = toIsoDate(prevLast);
    return { label: `Last month (${start} to ${end})`, start, end };
  }
  if (/\bthis year\b/.test(qLower)) {
    const start = `${todayStr.slice(0, 4)}-01-01`;
    return { label: `This year (${start} to ${todayStr})`, start, end: todayStr };
  }
  return { label: 'All saved dates' };
}

function inWindow(dateStr: string | undefined, win: ParsedDateWindow): boolean {
  if (!win.start && !win.end) return true;
  if (!dateStr) return false;
  const clean = dateStr.slice(0, 10);
  if (win.start && clean < win.start) return false;
  if (win.end && clean > win.end) return false;
  return true;
}

function findMentionedGoatTag(
  query: string,
  data: FarmAdvisorDataset
): { tag: string; goat?: GoatRecord; isNurseryKid?: boolean } | null {
  const qUpper = query.toUpperCase();
  const qNormTokens = query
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
  const codeTag = query.match(/\b([A-Za-z]{1,3}-?\d{2,5})\b/);
  if (codeTag) {
    const candidate = normalizeTag(codeTag[1]);
    const matched = data.goats.find(
      g => stripDashes(normalizeTag(g.tag_number)) === stripDashes(candidate)
    );
    if (matched) return { tag: normalizeTag(matched.tag_number), goat: matched };
    return { tag: candidate };
  }

  return null;
}

function findMentionedWorker(
  query: string,
  data: FarmAdvisorDataset
): { name: string; worker?: WorkerRecord } | null {
  const qLower = query.toLowerCase();
  const stopWords = new Set(['staff', 'worker', 'vet', 'veterinarian', 'owner', 'admin', 'farm', 'report', 'reports', 'tasks', 'task', 'this', 'week', 'month', 'today']);

  // Match against registered workers first (full name, first name, username)
  for (const w of data.workers) {
    const full = (w.full_name || '').trim();
    const user = (w.username || '').trim();
    if (full.length >= 2 && qLower.includes(full.toLowerCase())) {
      return { name: full, worker: w };
    }
    if (user.length >= 3 && qLower.includes(user.toLowerCase())) {
      return { name: full || user, worker: w };
    }
    const parts = full.split(/\s+/).filter(p => p.length >= 3 && !stopWords.has(p.toLowerCase()));
    for (const part of parts) {
      const re = new RegExp(`\\b${part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (re.test(query)) {
        return { name: full, worker: w };
      }
    }
  }

  // Match against reporter/actor names in activities, dailyReports, health, tasks
  const knownNames = new Set<string>();
  data.dailyReports.forEach(r => r.reporter_name && knownNames.add(r.reporter_name.trim()));
  data.activities.forEach(a => a.user_name && knownNames.add(a.user_name.trim()));
  data.farmTasks.forEach(t => {
    if (t.assigned_to_name) knownNames.add(t.assigned_to_name.trim());
    if (t.completed_by) knownNames.add(t.completed_by.trim());
  });
  data.health.forEach(h => {
    if (h.vet_name) knownNames.add(h.vet_name.trim());
    if (h.reported_by) knownNames.add(h.reported_by.trim());
  });

  for (const name of knownNames) {
    if (name.length < 3 || stopWords.has(name.toLowerCase())) continue;
    if (qLower.includes(name.toLowerCase())) {
      return { name };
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
  const qClean = query.replace(/[?,!.#]/g, ' ').trim();
  const tokens = qClean.split(/\s+/).filter(Boolean);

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

  // Skip if this is a weight or age threshold query (e.g. "animals above 30 kg", "weight of 20 and above", "kids under 6 months")
  if (
    /\b(weight|weigh|weighs|weighing|kg|kgs|kilo|kilos|kilogram|kilograms|heavy|heaviest|light|lightest|underweight|overweight|age|aged|older|younger|oldest|youngest|years?|yrs?|months?|mos?|weeks?|wks?)\b/i.test(
      query
    ) &&
    !/#[A-Za-z0-9-]+/.test(query)
  ) {
    return [];
  }

  // Look for standalone numeric or short alphanumeric tokens when user refers to an animal/tag/goat/kid
  const hasAnimalCue = /\b(goat|doe|buck|kid|animal|tag|check|about|show|profile|record|milk|health|breeding)\b/i.test(query) || /^#?[A-Za-z]{0,2}-?\d{1,4}$/.test(qClean);
  if (!hasAnimalCue) return [];

  // Extract candidate numeric/short-code tokens (ignore dates, days like "7 days", "14 days", years like "2026")
  const ignoreDateNums = new Set<string>();
  const dayWindowMatches = query.matchAll(/\b(?:last|past|next)\s+(\d+)\s*days?\b/gi);
  for (const m of dayWindowMatches) ignoreDateNums.add(m[1]);
  if (/\b20\d{2}\b/.test(query)) {
    const yrs = query.match(/\b20\d{2}\b/g) || [];
    yrs.forEach(y => ignoreDateNums.add(y));
  }

  const candidateTokens = tokens.filter(t => {
    if (ignoreDateNums.has(t)) return false;
    return /^[A-Za-z]{0,2}-?\d{1,4}$/.test(t) && /\d/.test(t);
  });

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
  const stopWords = new Set(['staff', 'worker', 'vet', 'veterinarian', 'owner', 'admin', 'farm', 'report', 'reports', 'tasks', 'task', 'this', 'week', 'month', 'today', 'missed', 'miss', 'check', 'show', 'what', 'did']);

  // If full name matches exactly one worker, no ambiguity
  const fullExact = data.workers.filter(w => {
    const full = (w.full_name || '').trim().toLowerCase();
    return full.length >= 2 && qLower.includes(full);
  });
  if (fullExact.length === 1) return [];

  const matched = new Map<string, MatchedWorkerCandidate>();
  for (const w of data.workers) {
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
  'feed', 'feeds', 'fodder', 'input', 'inputs', 'supplies', 'supply', 'equipment', 'machinery',
  'category', 'categories', 'breakdown', 'long', 'will', 'last', 'days', 'usage',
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

  const healthEntries = data.health
    .filter(h => matchesTag(h.goat_id) && inWindow(h.checkup_date || h.date, win))
    .sort((a, b) => (b.checkup_date || b.date || '').localeCompare(a.checkup_date || a.date || ''));
  const breedingEntries = data.breeding
    .filter(b => (matchesTag(b.female_id) || matchesTag(b.male_id)) && inWindow(b.mating_date || b.expected_birth, win))
    .sort((a, b) => (b.mating_date || '').localeCompare(a.mating_date || ''));
  const milkEntries = data.milk
    .filter(m => matchesTag(m.goat_id) && inWindow(m.date, win))
    .sort((a, b) => b.date.localeCompare(a.date));
  const quarantineEntries = data.quarantineRecords
    .filter(q => matchesTag(q.goat_id) && inWindow(q.start_date, win))
    .sort((a, b) => (b.start_date || '').localeCompare(a.start_date || ''));
  const saleEntries = data.sales
    .filter(s => matchesTag(s.goat_id) && inWindow(s.sale_date, win))
    .sort((a, b) => (b.sale_date || '').localeCompare(a.sale_date || ''));
  const mortEntries = data.mortalities
    .filter(m => matchesTag(m.goat_id) && inWindow(m.death_date, win))
    .sort((a, b) => (b.death_date || '').localeCompare(a.death_date || ''));
  const taskEntries = data.farmTasks
    .filter(
      t =>
        (matchesTag(t.goat_id || t.tag) ||
          (t.title || '').toUpperCase().includes(cleanTag) ||
          (t.description || '').toUpperCase().includes(cleanTag)) &&
        inWindow(t.due_date, win)
    )
    .sort((a, b) => (b.due_date || '').localeCompare(a.due_date || ''));
  const vacEntries = data.vaccinationEvents
    .filter(
      v =>
        (v.goat_ids || []).some(id => matchesTag(id) || (goat && id === goat.id)) &&
        inWindow(v.date, win)
    )
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const totalMilk = milkEntries.reduce((s, m) => s + (Number(m.total_liters) || 0), 0);
  const recentMilkAvg = milkEntries.length > 0 ? totalMilk / milkEntries.length : undefined;
  const openHealth = healthEntries.filter(
    h => h.status === 'Under Treatment' || h.status === 'Critical' || h.status === 'Observation'
  );
  const activePreg = breedingEntries.find(
    b => matchesTag(b.female_id) && b.status !== 'Delivered' && b.status !== 'Failed' && b.conception_status !== 'Failed'
  );
  const activeQuar = quarantineEntries.find(q => q.status === 'Active');

  const milkDisplayed = milkEntries.slice(0, 20);
  const timeline: QuestionRecordRow[] = [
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
    ...breedingEntries.map(b => ({
      id: `b-${b.id}`,
      primary: `Breeding: Dam ${normalizeTag(b.female_id)} × Sire ${normalizeTag(b.male_id)}`,
      secondary: `Expected: ${b.expected_birth || '—'}${b.kids_born ? ` • ${pluralize(b.kids_born, 'kid')} born` : ''}`,
      date: (b.actual_birth_date || b.mating_date || '').slice(0, 10),
      status: b.status === 'Delivered' ? 'Delivered' : b.conception_status || b.status || 'Active',
      goatTag: cleanTag,
      route: { tab: 'breeding_estimator' as AppView, subTab: 'pregnancy_kidding' },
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
      secondary: `${q.pen_location} • Expected end: ${q.expected_end_date || '—'}`,
      date: q.start_date,
      status: q.status,
      goatTag: cleanTag,
      route: { tab: 'health_vet' as AppView, subTab: 'quarantine' },
    })),
    ...saleEntries.map(s => ({
      id: `s-${s.id}`,
      primary: `Sold to ${s.buyer_name}`,
      secondary: `Price: ${formatCurrency(s.price)}`,
      date: s.sale_date,
      value: formatCurrency(s.price),
      status: 'Sold',
      goatTag: cleanTag,
      route: { tab: 'reports' as AppView, subTab: 'sales' },
    })),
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
  ].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const totalAnimalRecords =
    healthEntries.length +
    vacEntries.length +
    breedingEntries.length +
    milkEntries.length +
    quarantineEntries.length +
    saleEntries.length +
    mortEntries.length +
    taskEntries.length;

  const categoryBreakdown: string[] = [];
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
  if (breedingEntries.length > 0) {
    categoryBreakdown.push(pluralize(breedingEntries.length, 'breeding record'));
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
        activePregnancy: activePreg
          ? `${activePreg.conception_status || 'Mated'} • Due ${activePreg.expected_birth}`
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
  const label = `${cleanTag}${goat?.name ? ` (${goat.name})` : ''}`;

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
        `Pedigree on file: Dam ${goat?.dam_tag || kid?.dam_tag || 'not recorded'}, Sire ${goat?.sire_tag || kid?.sire_tag || 'not recorded'}.`
      );
    }
    if (totalAnimalRecords > 0) {
      animalBriefing.push(
        `Records on file: ${pluralize(totalAnimalRecords, 'total record')} — ${breakdownText}.${
          timeline.length < totalAnimalRecords
            ? ` Showing the ${timeline.length} most recent entries below.`
            : ''
        }`
      );
    } else {
      animalBriefing.push(`No health, vaccination, breeding, milk, quarantine, or task records are logged for ${cleanTag} yet.`);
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
    if (activePreg) {
      animalBriefing.push(
        `Active breeding record: mated ${activePreg.mating_date} with Sire ${normalizeTag(activePreg.male_id) || '—'} (${activePreg.conception_status || activePreg.status || 'Active'}), expected kidding date ${activePreg.expected_birth || 'not set'}.`
      );
    } else if (breedingEntries.length > 0) {
      animalBriefing.push(`Breeding history: ${pluralize(breedingEntries.length, 'record')} logged on file.`);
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
      `${cleanTag} is not currently listed in the active herd or nursery, but appears in ${pluralize(totalAnimalRecords, 'historical record')} (${breakdownText}).`
    );
  } else {
    animalBriefing.push(
      `No saved records were found under tag ${cleanTag} across the herd registry, nursery, health, vaccinations, breeding, milk, sales, quarantine, or mortality logs.`
    );
  }

  const conversationalText = foundProfile
    ? totalAnimalRecords > 0
      ? `${label} is ${indefiniteArticle(statusLabel)} ${statusLabel} ${genderLabel} ${breedLabel}${goat?.group ? ` in Group ${goat.group}` : ''} weighing ${weightText}. I found ${pluralize(totalAnimalRecords, 'record')} on file: ${breakdownText}.`
      : `${label} is ${indefiniteArticle(statusLabel)} ${statusLabel} ${genderLabel} ${breedLabel}${goat?.group ? ` in Group ${goat.group}` : ''} weighing ${weightText}, with no health, vaccination, breeding, or activity logs recorded yet.`
    : totalAnimalRecords > 0
    ? `${cleanTag} is not in the active herd or nursery, but I found ${pluralize(totalAnimalRecords, 'historical record')}: ${breakdownText}.`
    : `I couldn't find a goat matching tag ${cleanTag}. Would you like to search by another ear tag, breed, or group?`;

  const isFemaleOrHasMilk = genderLabel === 'Female' || milkEntries.length > 0;
  const metrics: QuestionMetric[] = [
    { label: 'Status', value: goat?.status || kid?.status || 'Not Registered' },
    { label: 'Total Records', value: String(totalAnimalRecords) },
    { label: 'Health Logs', value: String(healthEntries.length) },
    isFemaleOrHasMilk
      ? { label: 'Milk Total', value: `${totalMilk.toFixed(2)} L` }
      : { label: 'Vaccinations', value: String(vacEntries.length) },
  ];

  return {
    query,
    headline: foundProfile
      ? `Animal Report: ${label} — ${statusLabel}`
      : totalAnimalRecords > 0
      ? `Historical Records for ${cleanTag}`
      : `No saved records found for tag ${cleanTag}`,
    summary: foundProfile
      ? `${breedLabel} • ${genderLabel} • Weight: ${weightText} • ${pluralize(totalAnimalRecords, 'record')}`
      : `Checked all farm modules for ${cleanTag}.`,
    conversationalText,
    briefing: animalBriefing,
    recommendation:
      activeQuar
        ? `${cleanTag} is under active quarantine (${activeQuar.pen_location}). Keep feed/water utensils isolated and schedule a vet clearance check before returning to the herd.`
        : openHealth.length > 0
        ? `Follow up on active ${healthEntries[0]?.condition || 'health'} care for ${cleanTag} using the Draft Task button above, and verify medication withdrawal dates before milking or sale.`
        : activePreg
        ? `${cleanTag} is carrying a pregnancy (expected ${activePreg.expected_birth || 'TBD'}). Ensure late-gestation nutrition and prepare a clean maternity pen ahead of delivery.`
        : vacEntries.length === 0 && foundProfile
        ? `${cleanTag} has no vaccination records on file yet. Confirm vaccination coverage with your Vet to keep immunity up to date.`
        : foundProfile
        ? `${cleanTag} currently has no active health or quarantine flags. Keep routine weight checks and scheduled vaccinations up to date.`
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

  // Separate direct personal tasks from unassigned shared role-queue tasks so counts never mislead
  const directTasks = data.farmTasks
    .filter(t => (matchesPerson(t.assigned_to_name) || matchesPerson(t.completed_by)) && inWindow(t.due_date, win))
    .sort((a, b) => (b.due_date || '').localeCompare(a.due_date || ''));

  const sharedRoleTasks = worker?.role
    ? data.farmTasks.filter(
        t =>
          !t.assigned_to_name &&
          !t.completed_by &&
          t.assigned_to_role === worker.role &&
          inWindow(t.due_date, win)
      )
    : [];

  const reports = data.dailyReports
    .filter(r => matchesPerson(r.reporter_name) && inWindow(r.date, win))
    .sort((a, b) => b.date.localeCompare(a.date));
  const activities = data.activities
    .filter(a => matchesPerson(a.user_name) && inWindow((a.timestamp || '').slice(0, 10), win))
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
  const todayStr = toIsoDate(new Date());
  const win = parseDateWindow(qLower, todayStr);

  const wantsGroupBy = /\bby\s+(goat|tag|animal|category|breed|status|group|buyer|supplier|staff|role|month|day)\b/.exec(qLower);
  const groupDim = wantsGroupBy ? wantsGroupBy[1] : null;
  const mentionedAnimal = findMentionedGoatTag(query, data);
  const mentionedWorker = findMentionedWorker(query, data);

  // =========================================================================
  // 0. FARM INSIGHTS / BRIEFING / 7-DAY PLAN ON-DEMAND TRIGGER
  // =========================================================================
  if (
    !mentionedAnimal &&
    !mentionedWorker &&
    /\b(farm\s+insights?|show\s+insights?|give\s+me\s+insights?|farm\s+notes?|farm\s+briefing|farm\s+summary|what\s+needs\s+attention|needs\s+attention|7[\s-]?day\s+plan|seven[\s-]?day\s+plan|record\s+gaps?|reorder\s+list|milk\s+drops?|recurring\s+illness)\b/.test(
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
    } else if (/\b(recurring\s+illness|milk\s+drops?)\b/.test(qLower)) {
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

    const activeQuarantineTags = new Set(
      data.quarantineRecords.filter(q => q.status === 'Active').map(q => normalizeTag(q.goat_id))
    );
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
      } else if (rawStatus === 'Quarantine' || activeQuarantineTags.has(tag)) {
        const qr = data.quarantineRecords.find(q => normalizeTag(q.goat_id) === tag && q.status === 'Active');
        addToBucket('Quarantine', {
          tag,
          primary: `${tag}${g.name ? ` — ${g.name}` : ''}`,
          secondary: `${g.breed}${qr ? ` • ${qr.pen_location} • ${qr.reason}` : ' • Isolated'}`,
          status: 'Quarantine',
          date: qr?.start_date,
          priority: 3,
          route: { tab: 'health_vet', subTab: 'quarantine' },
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

    // Include sales/mortalities/quarantine entries for tags not in goats registry
    data.quarantineRecords
      .filter(q => q.status === 'Active')
      .forEach(q => {
        const tag = normalizeTag(q.goat_id);
        if (tag && !assignedTags.has(tag)) {
          assignedTags.add(tag);
          addToBucket('Quarantine', {
            tag,
            primary: `Goat ${tag}`,
            secondary: `${q.pen_location} • ${q.reason}`,
            status: 'Quarantine',
            date: q.start_date,
            priority: 3,
            route: { tab: 'health_vet', subTab: 'quarantine' },
          });
        }
      });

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

    // Parse AGE filter
    let ageFilter: NumericFilter | null = null;
    const ageUnitPat = '(years?|yrs?|months?|mos?|weeks?|wks?|days?)';
    const ageBetweenRe = new RegExp(`\\b(?:between\\s+)?(\\d+(?:\\.\\d+)?)\\s*(?:to|and|-)\\s*(\\d+(?:\\.\\d+)?)\\s*${ageUnitPat}\\b`, 'i');
    const ageBetweenM = qLower.match(ageBetweenRe);
    if (ageBetweenM && !/\b(?:last|past|next)\s+\d+\s*days?\b/.test(qLower)) {
      const a1 = parseFloat(ageBetweenM[1]);
      const a2 = parseFloat(ageBetweenM[2]);
      const u = ageBetweenM[3];
      const d1 = ageUnitToDays(Math.min(a1, a2), u);
      const d2 = ageUnitToDays(Math.max(a1, a2), u);
      ageFilter = { op: 'between', min: d1, max: d2, label: `${Math.min(a1, a2)}–${normalizeAgeUnitLabel(Math.max(a1, a2), u)}` };
    } else {
      const ageGteBefore = qLower.match(
        new RegExp(`\\b(?:older\\s+than|above|over|more\\s+than|greater\\s+than|at\\s+least|aged?\\s+above|aged?\\s+over|>=)\\s*(\\d+(?:\\.\\d+)?)\\s*${ageUnitPat}\\b`, 'i')
      );
      const ageGteAfter = qLower.match(
        new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${ageUnitPat}\\s*(?:old\\s*)?(?:and\\s+above|or\\s+above|and\\s+older|or\\s+older|or\\s+more|\\+|plus)`, 'i')
      );
      const ageLteBefore = qLower.match(
        new RegExp(`\\b(?:younger\\s+than|below|under|less\\s+than|at\\s+most|aged?\\s+below|aged?\\s+under|<=)\\s*(\\d+(?:\\.\\d+)?)\\s*${ageUnitPat}\\b`, 'i')
      );
      const ageLteAfter = qLower.match(
        new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${ageUnitPat}\\s*(?:old\\s*)?(?:and\\s+below|or\\s+below|and\\s+younger|or\\s+younger|or\\s+less)`, 'i')
      );
      const ageExact = qLower.match(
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

    // Parse WEIGHT filter (strip age phrases first so age numbers don't bleed into weight numbers!)
    const qNoAge = qLower.replace(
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

    const isStockOrFinanceQuestion = /\b(stock|inventory|feed|fodder|medication|medicine|salt|expense|cost|spend|sale|price|milk|liter|litre|task|staff|vet\s+report)\b/.test(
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
    /\b(upcoming\s+kid|kidding|due\s+doe|expected\s+birth|pregnant|pregnancy|mating|gestat|deliver)\b/.test(qLower) &&
    !(/\bmilk\b/.test(qLower))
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

    // General breeding/pregnancy lookup
    let list = data.breeding.filter(b => inWindow(b.mating_date || b.expected_birth, win));
    if (mentionedAnimal) {
      list = list.filter(
        b => normalizeTag(b.female_id) === mentionedAnimal.tag || normalizeTag(b.male_id) === mentionedAnimal.tag
      );
    }
    if (/\bpregnant|confirmed\b/.test(qLower)) {
      list = list.filter(b => b.conception_status === 'Confirmed' && b.status !== 'Delivered' && b.status !== 'Failed');
    } else if (/\bdelivered\b/.test(qLower)) {
      list = list.filter(b => b.status === 'Delivered');
    }
    const totalKids = list.reduce((s, b) => s + (Number(b.kids_born) || 0), 0);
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
          ...(mentionedAnimal ? [`Tag = ${mentionedAnimal.tag}`] : []),
          ...(/\bpregnant|confirmed\b/.test(qLower) ? ['Conception = Confirmed (Active)'] : []),
        ],
        matchedCount: list.length,
      },
      metrics: [
        { label: 'Matched Records', value: String(list.length) },
        { label: 'Kids Born', value: String(totalKids) },
      ],
      records: list.map(b => ({
        id: b.id,
        primary: `Dam ${normalizeTag(b.female_id)} × Sire ${normalizeTag(b.male_id)}`,
        secondary: `Mated ${b.mating_date} • Expected ${b.expected_birth}`,
        date: b.expected_birth || b.mating_date,
        status: b.status === 'Delivered' ? 'Delivered' : b.conception_status || b.status || 'Active',
        goatTag: normalizeTag(b.female_id),
        route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
      })),
      route: { tab: 'breeding_estimator', subTab: 'pregnancy_kidding' },
    };
  }

  // =========================================================================
  // 2. MILK PRODUCTION (totals, averages, by goat, specific goat)
  // =========================================================================
  if (/\b(milk|yield|liter|litre|dairy|milking)\b/.test(qLower)) {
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
  // 3. DAILY TASKS & TODAY'S TEAM ACTIVITIES (Staff, Vet, missed, overdue, today)
  // =========================================================================
  const isTodayTasksOrActivities =
    /\b(task|tasks|chore|todo|overdue\s+task|checklist|missed|miss|uncompleted|not\s+done|skipped)\b/.test(qLower) ||
    (/\b(today|today'?s)\b/.test(qLower) && /\b(activity|activities|work|schedule|shift|staff|vet|team|did)\b/.test(qLower));

  if (isTodayTasksOrActivities) {
    let list = [...data.farmTasks];
    const filters: string[] = [];
    const isMissedIntent = /\b(miss|missed|missing|skipped|uncompleted|not\s+done|didn'?t\s+do|did\s+not\s+do|failed\s+to)\b/.test(qLower);
    const isOverdueIntent = /\boverdue\b/.test(qLower);
    const isTodayIntent = /\bdue today|today'?s|for today|\btoday\b/.test(qLower);
    const isPendingIntent = /\bpending|open|incomplete\b/.test(qLower);
    const isCompletedIntent = /\bcompleted|done|finished\b/.test(qLower) && !/\bnot\s+done\b/.test(qLower);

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

    // Helper to resolve a person's display label with role (Staff / Vet / Owner)
    const resolveWorkerInfo = (name?: string | null, fallbackRole?: string): { key: string; label: string; role: string } => {
      const raw = (name || '').trim();
      if (!raw) {
        const r = fallbackRole || 'Staff';
        return { key: `queue:${r.toLowerCase()}`, label: `${r} Queue (Unassigned)`, role: r };
      }
      const low = raw.toLowerCase();
      const matched = data.workers.find(
        w =>
          (w.full_name || '').trim().toLowerCase() === low ||
          (w.username || '').trim().toLowerCase() === low ||
          (w.full_name || '').trim().toLowerCase().includes(low)
      );
      if (matched) {
        const role = matched.role || fallbackRole || 'Staff';
        return { key: `worker:${matched.full_name.toLowerCase()}`, label: `${matched.full_name} (${role})`, role };
      }
      const role = fallbackRole || 'Team';
      return { key: `person:${low}`, label: `${raw} (${role})`, role };
    };

    // Dedicated rich response for "Show tasks for today" — includes each Staff & Vet's tasks, activities, and daily reports!
    if (isTodayIntent && !isMissedIntent && !isOverdueIntent && !mentionedAnimal) {
      let todayTasks = data.farmTasks.filter(t => t.due_date === todayStr);
      let todayActivities = data.activities.filter(a => (a.timestamp || '').slice(0, 10) === todayStr);
      let todayReports = data.dailyReports.filter(r => r.date === todayStr);

      if (isPendingIntent) {
        todayTasks = todayTasks.filter(t => !t.is_completed);
        filters.push(`Tasks due ${todayStr} (open only)`);
      } else if (isCompletedIntent) {
        todayTasks = todayTasks.filter(t => t.is_completed);
        filters.push(`Tasks due ${todayStr} (completed)`);
      } else {
        filters.push(`Date = ${todayStr} (Tasks, Staff & Vet Activities)`);
      }

      if (mentionedWorker) {
        const nl = mentionedWorker.name.toLowerCase();
        const ul = (mentionedWorker.worker?.username || '').toLowerCase();
        const matchPerson = (val?: string | null) => {
          if (!val) return false;
          const v = val.trim().toLowerCase();
          return v === nl || v.includes(nl) || (ul && v === ul);
        };
        todayTasks = todayTasks.filter(t => matchPerson(t.assigned_to_name) || matchPerson(t.completed_by));
        todayActivities = todayActivities.filter(a => matchPerson(a.user_name));
        todayReports = todayReports.filter(r => matchPerson(r.reporter_name));
        filters.push(`Person = ${mentionedWorker.name}`);
      } else if (/\bvet\b/.test(qLower)) {
        todayTasks = todayTasks.filter(t => t.assigned_to_role === 'Vet');
        todayActivities = todayActivities.filter(a => resolveWorkerInfo(a.user_name).role === 'Vet');
        todayReports = todayReports.filter(r => r.role === 'Vet');
        filters.push('Role = Vet');
      } else if (/\bstaff\b/.test(qLower) && !/\bvet\b/.test(qLower) && !/\bfor today\b/.test(qLower)) {
        todayTasks = todayTasks.filter(t => (t.assigned_to_role || 'Staff') === 'Staff');
        todayActivities = todayActivities.filter(a => resolveWorkerInfo(a.user_name).role === 'Staff');
        todayReports = todayReports.filter(r => r.role === 'Staff');
        filters.push('Role = Staff');
      }

      // Build per-staff / per-vet activity & task breakdown
      const memberMap = new Map<
        string,
        {
          label: string;
          role: string;
          tasksTotal: number;
          tasksDone: number;
          tasksPending: number;
          activitiesCount: number;
          reportsCount: number;
          unackReports: number;
          highlights: string[];
        }
      >();

      // Seed every registered Staff/Vet when not filtered to a single worker so owner sees full team coverage
      if (!mentionedWorker) {
        data.workers.forEach(w => {
          const role = w.role || 'Staff';
          if (filters.includes('Role = Vet') && role !== 'Vet') return;
          if (filters.includes('Role = Staff') && role !== 'Staff') return;
          const key = `worker:${w.full_name.toLowerCase()}`;
          memberMap.set(key, {
            label: `${w.full_name} (${role})`,
            role,
            tasksTotal: 0,
            tasksDone: 0,
            tasksPending: 0,
            activitiesCount: 0,
            reportsCount: 0,
            unackReports: 0,
            highlights: [],
          });
        });
      }

      const ensureMember = (info: { key: string; label: string; role: string }) => {
        if (!memberMap.has(info.key)) {
          memberMap.set(info.key, {
            label: info.label,
            role: info.role,
            tasksTotal: 0,
            tasksDone: 0,
            tasksPending: 0,
            activitiesCount: 0,
            reportsCount: 0,
            unackReports: 0,
            highlights: [],
          });
        }
        return memberMap.get(info.key)!;
      };

      todayTasks.forEach(t => {
        const personName = t.is_completed && t.completed_by ? t.completed_by : t.assigned_to_name;
        const info = resolveWorkerInfo(personName, t.assigned_to_role || 'Staff');
        const m = ensureMember(info);
        m.tasksTotal += 1;
        if (t.is_completed) m.tasksDone += 1;
        else m.tasksPending += 1;
        if (m.highlights.length < 3) m.highlights.push(`${t.title} (${t.is_completed ? 'Done' : 'Pending'})`);
      });

      todayActivities.forEach(a => {
        const info = resolveWorkerInfo(a.user_name);
        const m = ensureMember(info);
        m.activitiesCount += 1;
        if (m.highlights.length < 3) m.highlights.push(a.action);
      });

      todayReports.forEach(r => {
        const info = resolveWorkerInfo(r.reporter_name, r.role);
        const m = ensureMember(info);
        m.reportsCount += 1;
        if (r.status === 'submitted' && !r.is_acknowledged) m.unackReports += 1;
      });

      const memberList = Array.from(memberMap.values()).sort(
        (a, b) =>
          b.tasksTotal + b.activitiesCount + b.reportsCount - (a.tasksTotal + a.activitiesCount + a.reportsCount)
      );

      const doneCount = todayTasks.filter(t => t.is_completed).length;
      const openCount = todayTasks.filter(t => !t.is_completed).length;
      const activeMembersCount = memberList.filter(
        m => m.tasksTotal + m.activitiesCount + m.reportsCount > 0
      ).length;
      const inactiveRegistered = memberList.filter(
        m => !m.label.includes('Queue') && m.tasksTotal + m.activitiesCount + m.reportsCount === 0
      );
      const unackToday = todayReports.filter(r => r.status === 'submitted' && !r.is_acknowledged).length;

      const groupedRows: QuestionGroupRow[] = memberList.map(m => ({
        group: m.label,
        count: m.tasksTotal + m.activitiesCount + m.reportsCount,
        total: m.tasksTotal > 0 ? `${m.tasksDone}/${m.tasksTotal} tasks done` : '0 tasks',
        extra:
          m.activitiesCount > 0 || m.reportsCount > 0
            ? `${pluralize(m.activitiesCount, 'activity', 'activities')}${m.reportsCount > 0 ? ` • ${pluralize(m.reportsCount, 'report')}` : ''}`
            : 'No activity logged yet',
      }));

      const combinedRecords: QuestionRecordRow[] = [
        ...todayTasks.map(t => {
          const repReason = reasonByTaskId.get(t.id);
          const assigneeInfo = resolveWorkerInfo(t.assigned_to_name, t.assigned_to_role || 'Staff');
          return {
            id: `tsk-${t.id}`,
            primary: `Task: ${t.title}`,
            secondary: `${assigneeInfo.label} • Category: ${t.category}${
              repReason ? ` • Reason: ${repReason.reason}` : t.description ? ` • ${t.description}` : ''
            }`,
            date: t.due_date,
            status: t.is_completed ? 'Done' : 'Pending',
            goatTag: t.goat_id ? normalizeTag(t.goat_id) : undefined,
            route: { tab: 'tasks' as AppView },
          };
        }),
        ...todayActivities.map(a => {
          const info = resolveWorkerInfo(a.user_name);
          return {
            id: `act-${a.id}`,
            primary: `Activity (${info.label}): ${a.action}`,
            secondary: a.details || a.category,
            date: (a.timestamp || '').slice(0, 10),
            status: a.category,
            route: { tab: 'activity_logs' as AppView },
          };
        }),
        ...todayReports.map(r => ({
          id: `rep-${r.id}`,
          primary: `Daily Report (${r.reporter_name} — ${r.role})`,
          secondary: r.reported_issues?.length ? `Issues: ${r.reported_issues.join('; ')}` : r.notes || 'Submitted',
          date: r.date,
          status: r.is_acknowledged ? 'Acknowledged' : 'Awaiting Review',
          route: { tab: 'tasks' as AppView },
        })),
      ];

      const todayBriefing: string[] = [
        `Today (${todayStr}) overview: ${pluralize(todayTasks.length, 'scheduled task')} (${doneCount} completed, ${openCount} pending), ${pluralize(todayActivities.length, 'logged farm activity', 'logged farm activities')}, and ${pluralize(todayReports.length, 'daily report')} across ${pluralize(activeMembersCount, 'active team member')}.`,
      ];
      memberList.forEach(m => {
        const total = m.tasksTotal + m.activitiesCount + m.reportsCount;
        if (total > 0) {
          todayBriefing.push(
            `${m.label}: ${m.tasksDone}/${m.tasksTotal} tasks done, ${pluralize(m.activitiesCount, 'activity', 'activities')}${
              m.reportsCount > 0 ? `, ${pluralize(m.reportsCount, 'report')}` : ''
            }${m.highlights.length > 0 ? ` — ${m.highlights.join('; ')}` : ''}.`
          );
        }
      });
      if (inactiveRegistered.length > 0) {
        todayBriefing.push(
          `No tasks or logged activities recorded yet today for: ${inactiveRegistered.map(m => m.label).join(', ')}.`
        );
      }

      const adviceParts: string[] = [];
      if (openCount > 0) {
        const unassignedOpen = todayTasks.filter(t => !t.is_completed && !t.assigned_to_name).length;
        adviceParts.push(
          `Follow up on ${pluralize(openCount, 'open task')} still pending today${
            unassignedOpen > 0 ? ` (${unassignedOpen} unassigned in a role queue — assign a named owner so nothing slips)` : ''
          }.`
        );
      }
      if (unackToday > 0) {
        adviceParts.push(`Review and acknowledge ${pluralize(unackToday, 'daily report')} submitted today.`);
      }
      if (inactiveRegistered.length > 0) {
        adviceParts.push(
          `Check in with ${inactiveRegistered.slice(0, 3).map(m => m.label).join(', ')} since no shift activities have been logged by them yet today.`
        );
      }
      if (adviceParts.length === 0) {
        adviceParts.push(
          todayTasks.length === 0 && todayActivities.length === 0
            ? `No tasks or team activities have been logged for today yet. Add today's feeding, health, or cleaning checklist in Daily Tasks so Staff and Vet shifts stay on track.`
            : `Today's shift is tracking cleanly with all scheduled tasks completed and team activity logged.`
        );
      }

      const conversationalText =
        combinedRecords.length === 0
          ? `There are no scheduled tasks or logged staff/vet activities for today (${todayStr}) yet.`
          : `For today (${todayStr}), there ${todayTasks.length === 1 ? 'is' : 'are'} ${pluralize(todayTasks.length, 'scheduled task')} (${doneCount} done, ${openCount} pending) and ${pluralize(todayActivities.length, 'activity', 'activities')} logged across ${pluralize(activeMembersCount, 'team member')} (Staff & Vet).`;

      return {
        query,
        headline: `Today's Tasks & Team Activities (${todayStr})`,
        summary: `${doneCount}/${todayTasks.length} tasks done • ${pluralize(todayActivities.length, 'activity', 'activities')} • ${pluralize(todayReports.length, 'report')}`,
        conversationalText,
        briefing: todayBriefing,
        recommendation: adviceParts.join(' '),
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
          { label: 'Pending Tasks', value: String(openCount) },
          { label: 'Activities Today', value: String(todayActivities.length) },
          { label: 'Active Staff / Vet', value: `${activeMembersCount} / ${Math.max(activeMembersCount, data.workers.length)}` },
        ],
        groupedRows: groupedRows.length > 0 ? groupedRows : undefined,
        records: combinedRecords.slice(0, 40),
        route: { tab: 'tasks' },
        draftTask:
          openCount > 0 || (todayTasks.length === 0 && todayActivities.length === 0)
            ? {
                findingKey: `today-shift-checkin-${todayStr}`,
                title: openCount > 0 ? `Complete ${pluralize(openCount, 'pending task')} for today` : `Assign today's farm shift tasks`,
                description:
                  openCount > 0
                    ? `Pending today: ${todayTasks.filter(t => !t.is_completed).slice(0, 5).map(t => t.title).join('; ')}`
                    : `Schedule today's Staff and Vet routine checks.`,
                category: 'routine',
                due_date: todayStr,
                assigned_to_role: 'All',
                urgency: openCount > 0 ? 'high' : 'normal',
              }
            : undefined,
      };
    }

    if (isMissedIntent || isOverdueIntent) {
      if (win.start || win.end) {
        list = list.filter(t => !t.is_completed && inWindow(t.due_date, win) && t.due_date <= todayStr);
        filters.push(`Status = Missed / Incomplete (${win.label})`);
      } else {
        list = list.filter(t => !t.is_completed && t.due_date < todayStr);
        filters.push(`Status = Missed / Overdue (incomplete & due before ${todayStr})`);
      }
    } else if (isCompletedIntent) {
      list = list.filter(t => t.is_completed && inWindow(t.due_date, win));
      filters.push('Status = Completed');
    } else if (isPendingIntent) {
      list = list.filter(t => !t.is_completed && inWindow(t.due_date, win));
      filters.push('Status = Open / Pending');
    } else {
      list = list.filter(t => inWindow(t.due_date, win));
    }

    if (mentionedWorker) {
      const nl = mentionedWorker.name.toLowerCase();
      const ul = (mentionedWorker.worker?.username || '').toLowerCase();
      const workerRole = mentionedWorker.worker?.role;
      const matchesWorkerName = (val?: string | null) => {
        if (!val) return false;
        const v = val.trim().toLowerCase();
        return v === nl || v.includes(nl) || (ul && v === ul);
      };

      const directlyMatched = list.filter(
        t => matchesWorkerName(t.assigned_to_name) || matchesWorkerName(t.completed_by)
      );

      if (directlyMatched.length > 0) {
        list = directlyMatched;
        filters.push(`Assignee = ${mentionedWorker.name}`);
      } else if (workerRole) {
        list = list.filter(
          t =>
            !t.assigned_to_name &&
            (t.assigned_to_role === workerRole || t.assigned_to_role === 'All' || (!t.assigned_to_role && workerRole === 'Staff'))
        );
        filters.push(`Assignee = ${mentionedWorker.name} (includes unassigned ${workerRole} queue)`);
      } else {
        list = directlyMatched;
        filters.push(`Assignee = ${mentionedWorker.name}`);
      }
    } else if (/\bvet\b/.test(qLower)) {
      list = list.filter(t => t.assigned_to_role === 'Vet');
      filters.push('Role = Vet');
    } else if (/\bstaff\b/.test(qLower)) {
      list = list.filter(t => (t.assigned_to_role || 'Staff') === 'Staff');
      filters.push('Role = Staff');
    }

    if (mentionedAnimal) {
      list = list.filter(
        t => normalizeTag(t.goat_id || t.tag) === mentionedAnimal.tag || (t.title || '').toUpperCase().includes(mentionedAnimal.tag)
      );
      filters.push(`Animal = ${mentionedAnimal.tag}`);
    }

    list.sort((a, b) => a.due_date.localeCompare(b.due_date));

    const overdueCount = list.filter(t => !t.is_completed && t.due_date < todayStr).length;
    const openCount = list.filter(t => !t.is_completed && t.due_date >= todayStr).length;
    const doneCount = list.filter(t => t.is_completed).length;

    const headline =
      isMissedIntent && mentionedWorker
        ? list.length > 0
          ? `${mentionedWorker.name} has ${pluralize(list.length, 'missed task')}`
          : `${mentionedWorker.name} has no missed tasks`
        : `${pluralize(list.length, 'matching task')}`;

    const followUpDraft: AdvisorTaskDraft | undefined =
      (isMissedIntent || isOverdueIntent) && list.length > 0
        ? {
            findingKey: `missed-tasks-${mentionedWorker ? mentionedWorker.name.toLowerCase().replace(/\s+/g, '-') : 'all'}-${todayStr}`,
            title: mentionedWorker
              ? `Follow up with ${mentionedWorker.name} on ${pluralize(list.length, 'missed task')}`
              : `Follow up on ${pluralize(list.length, 'missed / overdue task')}`,
            description: `Review and complete: ${list.slice(0, 5).map(t => `${t.title} (due ${t.due_date})`).join('; ')}`,
            category: 'routine',
            due_date: todayStr,
            assigned_to_role: mentionedWorker?.worker?.role === 'Vet' ? 'Vet' : 'Staff',
            urgency: 'high',
          }
        : undefined;

    const taskBriefing: string[] = [];
    if (list.length === 0) {
      if (isMissedIntent && mentionedWorker) {
        taskBriefing.push(
          `${mentionedWorker.name} has no missed or overdue tasks on record${win.start ? ` for ${win.label}` : ''}.`
        );
      } else {
        taskBriefing.push(`No matching tasks were found for this query.`);
      }
    } else if (isMissedIntent || isOverdueIntent) {
      taskBriefing.push(
        mentionedWorker
          ? `${mentionedWorker.name} has ${pluralize(list.length, 'missed or overdue task')} not completed by their due date.`
          : `There are ${pluralize(list.length, 'missed or overdue task')} currently open across the team.`
      );
      list.slice(0, 5).forEach(t => {
        const repReason = reasonByTaskId.get(t.id);
        const owner = t.assigned_to_name || `${t.assigned_to_role || 'Staff'} queue`;
        taskBriefing.push(
          `"${t.title}" (due ${t.due_date}, assigned to ${owner})${repReason ? ` — logged reason: "${repReason.reason}"` : ''}.`
        );
      });
    } else {
      taskBriefing.push(
        `Found ${pluralize(list.length, 'task')}: ${doneCount} completed, ${openCount} open, and ${overdueCount} overdue.`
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
        const key = t.assigned_to_name || `${t.assigned_to_role || 'Staff'} queue`;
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
        ? isMissedIntent && mentionedWorker
          ? `${mentionedWorker.name} doesn't have any missed or overdue tasks on record.`
          : `I didn't find any tasks matching that request.`
        : isMissedIntent && mentionedWorker
        ? `${mentionedWorker.name} has ${pluralize(list.length, 'missed task')} due before today.`
        : (isMissedIntent || isOverdueIntent) && !groupedRows
        ? `There ${list.length === 1 ? 'is' : 'are'} ${pluralize(list.length, 'overdue task')} right now. Would you like to see who they're assigned to?`
        : (isMissedIntent || isOverdueIntent) && groupedRows
        ? `Here is how the ${pluralize(list.length, 'overdue task')} break down across your team (${pluralize(groupedRows.length, 'assignee')}).`
        : `I found ${pluralize(list.length, 'matching task')} (${overdueCount} overdue, ${openCount} open, ${doneCount} completed).`;

    return {
      query,
      headline,
      summary: `${overdueCount} overdue, ${openCount} open, ${doneCount} completed.`,
      conversationalText,
      briefing: taskBriefing,
      recommendation:
        overdueCount > 0
          ? `Prioritize the ${pluralize(overdueCount, 'overdue task')} — check logged reasons with the assigned staff/vet and use Draft Task above to reschedule or reassign.`
          : openCount > 0
          ? `Track completion of the ${pluralize(openCount, 'open task')} before end of shift to prevent backlog.`
          : `All matched tasks are complete — no overdue backlog right now.`,
      appliedFilters: {
        domain: 'Daily Tasks',
        dateRangeLabel: (isMissedIntent || isOverdueIntent) && !win.start ? `Before ${todayStr}` : win.label,
        startDate: win.start,
        endDate: win.end,
        filters: filters.length ? filters : ['All tasks'],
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
        const assigneeLabel = t.assigned_to_name || `${t.assigned_to_role || 'Staff'} queue`;
        return {
          id: t.id,
          primary: t.title,
          secondary: repReason
            ? `${assigneeLabel} • Category: ${t.category} • Reported reason: ${repReason.reason}`
            : `${assigneeLabel} • Category: ${t.category}${t.description ? ` • ${t.description}` : ''}`,
          date: t.due_date,
          status: t.is_completed ? 'Done' : t.due_date < todayStr ? 'Missed / Overdue' : 'Pending',
          goatTag: t.goat_id ? normalizeTag(t.goat_id) : undefined,
          route: { tab: 'tasks' },
        };
      }),
      route: { tab: 'tasks' },
      draftTask: followUpDraft,
    };
  }

  // =========================================================================
  // 4. EXPENSES (totals, averages, by category)
  // =========================================================================
  if (/\b(expense|expenses|cost|costs|spend|spent|expenditure|feed cost|vet cost)\b/.test(qLower)) {
    let list = data.expenses.filter(e => !e.id.startsWith('exp-mort-') && inWindow(e.date, win));
    const filters: string[] = ['Operating expenses (excl. mortality write-offs)'];
    const catMatch = /\b(feed|vet|equipment|labor|other)\b/.exec(qLower);
    if (catMatch && groupDim !== 'category') {
      const cat = catMatch[1];
      list = list.filter(e => (e.category || '').toLowerCase() === cat);
      filters.push(`Category = ${cat}`);
    }
    const total = list.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const avg = list.length > 0 ? total / list.length : 0;

    const byCat = new Map<string, { sum: number; count: number }>();
    list.forEach(e => {
      const cat = e.category || 'Other';
      const cur = byCat.get(cat) || { sum: 0, count: 0 };
      cur.sum += Number(e.amount) || 0;
      cur.count += 1;
      byCat.set(cat, cur);
    });
    const groupedRows: QuestionGroupRow[] = Array.from(byCat.entries())
      .map(([cat, v]) => ({
        group: cat,
        count: v.count,
        total: formatCurrency(v.sum),
        average: formatCurrency(v.sum / v.count),
        extra: total > 0 ? `${Math.round((v.sum / total) * 100)}% of total` : undefined,
      }))
      .sort((a, b) => (byCat.get(b.group)?.sum || 0) - (byCat.get(a.group)?.sum || 0));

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
          `Largest spending category: ${topCat.group} at ${topCat.total}${topCat.extra ? ` (${topCat.extra})` : ''} across ${topCat.count} entry(ies).`
        );
      }
      if (largestEntry) {
        expBriefing.push(
          `Highest single expense: "${largestEntry.title}" (${largestEntry.category}) for ${formatCurrency(largestEntry.amount)} on ${largestEntry.date}.`
        );
      }
    }

    const topExpCat = groupedRows[0];
    const topExpShare = topExpCat && total > 0 ? Math.round(((byCat.get(topExpCat.group)?.sum || 0) / total) * 100) : 0;

    return {
      query,
      headline: `${formatCurrency(total)} total operating expenses (${pluralize(list.length, 'entry', 'entries')})`,
      summary: `Average expense ${formatCurrency(avg)} across ${pluralize(byCat.size, 'category', 'categories')} (${win.label}).`,
      briefing: expBriefing,
      recommendation:
        list.length === 0
          ? `No operating expenses logged for ${win.label}. Keep recording feed, vet, and labor costs consistently so the Advisor can track cost trends and margins.`
          : topExpCat && topExpShare >= 45
          ? `${topExpCat.group} accounts for ${topExpShare}% of total spend (${topExpCat.total}). Audit supplier pricing, bulk-buy discounts, or usage efficiency in ${topExpCat.group} for the biggest cost savings.`
          : `Spend is spread across ${pluralize(byCat.size, 'category', 'categories')}, led by ${topExpCat?.group || 'operating costs'}. Open Farm Insights → Finances & Costs to compare against the previous period and sales revenue.`,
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
      records: [...list]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 30)
        .map(e => ({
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
  // 5. SALES & SOLD ANIMALS (merges sales ledger + Sold goats/kids, deduplicated)
  // =========================================================================
  if (/\b(sale|sales|revenue|sold|buyer|income)\b/.test(qLower)) {
    let salesList = data.sales.filter(s => inWindow(s.sale_date, win));
    const filters: string[] = [];
    if (mentionedAnimal) {
      salesList = salesList.filter(s => normalizeTag(s.goat_id) === mentionedAnimal.tag);
      filters.push(`Goat = ${mentionedAnimal.tag}`);
    }

    // Deduplicated unified sold animals list (sales records + goats/kids marked Sold)
    type UnifiedSoldRow = {
      id: string;
      tag: string;
      primary: string;
      secondary?: string;
      date?: string;
      price: number;
      buyer: string;
      hasSaleEntry: boolean;
    };
    const soldMap = new Map<string, UnifiedSoldRow>();

    salesList.forEach(s => {
      const tag = normalizeTag(s.goat_id);
      const goat = data.goats.find(g => normalizeTag(g.tag_number) === tag);
      soldMap.set(tag || s.id, {
        id: s.id,
        tag,
        primary: `Goat ${tag}${goat?.name ? ` (${goat.name})` : ''} → ${s.buyer_name || 'Walk-in Buyer'}`,
        secondary: `${goat ? `${goat.breed} • ${goat.gender}` : ''}${s.group ? `${goat ? ' • ' : ''}Group ${s.group}` : ''}` || undefined,
        date: s.sale_date,
        price: Number(s.price) || 0,
        buyer: s.buyer_name || 'Walk-in Buyer',
        hasSaleEntry: true,
      });
    });

    // When asking about sold animals without a narrow date range (or for a specific animal), also include Sold-status goats/kids missing a ledger row
    const includeRegistrySold = !win.start && !win.end;
    if (includeRegistrySold) {
      data.goats
        .filter(g => g.status === 'Sold' && (!mentionedAnimal || normalizeTag(g.tag_number) === mentionedAnimal.tag))
        .forEach(g => {
          const tag = normalizeTag(g.tag_number);
          if (tag && !soldMap.has(tag)) {
            soldMap.set(tag, {
              id: `sold-g-${g.id}`,
              tag,
              primary: `Goat ${tag}${g.name ? ` (${g.name})` : ''} — Marked Sold`,
              secondary: `${g.breed} • ${g.gender}${g.group ? ` • Group ${g.group}` : ''} • Sale price not logged in Sales ledger`,
              price: 0,
              buyer: 'Unrecorded Buyer',
              hasSaleEntry: false,
            });
          }
        });

      data.kidGrowthRecords
        .filter(k => k.status === 'Sold' && (!mentionedAnimal || normalizeTag(k.kid_tag) === mentionedAnimal.tag))
        .forEach(k => {
          const tag = normalizeTag(k.kid_tag);
          if (tag && !soldMap.has(tag)) {
            soldMap.set(tag, {
              id: `sold-k-${k.id}`,
              tag,
              primary: `Kid ${tag} (${k.breed}) — Marked Sold`,
              secondary: `Kids Registry • Dam: ${k.dam_tag || '—'} • Sale price not logged in Sales ledger`,
              date: k.dob,
              price: 0,
              buyer: 'Unrecorded Buyer',
              hasSaleEntry: false,
            });
          }
        });
    }

    const unifiedSold = Array.from(soldMap.values()).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const unloggedPriceCount = unifiedSold.filter(x => !x.hasSaleEntry).length;
    const pricedSales = unifiedSold.filter(x => x.hasSaleEntry && x.price > 0);
    const total = unifiedSold.reduce((s, x) => s + x.price, 0);
    const avg = pricedSales.length > 0 ? total / pricedSales.length : 0;

    let groupedRows: QuestionGroupRow[] | undefined;
    if (groupDim === 'buyer' || pricedSales.length > 0) {
      const byBuyer = new Map<string, { sum: number; count: number }>();
      unifiedSold
        .filter(x => x.hasSaleEntry)
        .forEach(s => {
          const cur = byBuyer.get(s.buyer) || { sum: 0, count: 0 };
          cur.sum += s.price;
          cur.count += 1;
          byBuyer.set(s.buyer, cur);
        });
      if (byBuyer.size > 0) {
        groupedRows = Array.from(byBuyer.entries())
          .map(([buyer, v]) => ({
            group: buyer,
            count: v.count,
            total: formatCurrency(v.sum),
            average: formatCurrency(v.sum / v.count),
          }))
          .sort((a, b) => (byBuyer.get(b.group)?.sum || 0) - (byBuyer.get(a.group)?.sum || 0));
      }
    }

    const salesBriefing: string[] =
      unifiedSold.length === 0
        ? [`No sold animals or sales transactions were recorded during ${win.label}.`]
        : [
            `Found ${pluralize(unifiedSold.length, 'sold animal')} (${win.label}) totaling ${formatCurrency(total)} in recorded revenue${pricedSales.length > 0 ? ` at an average sale price of ${formatCurrency(avg)}` : ''}.`,
            ...(unloggedPriceCount > 0
              ? [`${pluralize(unloggedPriceCount, 'animal')} marked "Sold" in the herd/kids registry do not yet have a matching price entry in the Sales ledger.`]
              : []),
            ...(groupedRows && groupedRows[0]
              ? [`Top buyer: ${groupedRows[0].group} (${pluralize(groupedRows[0].count, 'animal')}, ${groupedRows[0].total}).`]
              : []),
          ];

    const salesAdvice =
      unifiedSold.length === 0
        ? `No animals sold in ${win.label}. Review market-ready bucks and surplus weaned kids if you need cashflow to offset monthly feed expenses.`
        : unloggedPriceCount > 0
        ? `Record missing sale prices and buyer names for the ${pluralize(unloggedPriceCount, 'Sold-status animal')} not in the Sales ledger so your farm profit & loss stays accurate.`
        : groupedRows && groupedRows.length === 1 && unifiedSold.length >= 3
        ? `All ${unifiedSold.length} recorded sales went to a single buyer (${groupedRows[0].group}). Building relationships with 2–3 buyers helps protect your average price (${formatCurrency(avg)}).`
        : `Average sale price stands at ${formatCurrency(avg)} across ${pluralize(unifiedSold.length, 'sold animal')}. Compare sales revenue against feed & vet expenses in Farm Insights → Finances & Costs to protect net margins.`;

    return {
      query,
      headline: `${pluralize(unifiedSold.length, 'sold animal')} (${formatCurrency(total)})`,
      summary: `Average sale price ${formatCurrency(avg)} (${win.label}).`,
      conversationalText:
        unifiedSold.length === 0
          ? `I didn't find any sold animals recorded for ${win.label.toLowerCase()}.`
          : `You have ${pluralize(unifiedSold.length, 'sold animal')} on record (${win.label}), generating ${formatCurrency(total)} at an average of ${formatCurrency(avg)} per priced sale.`,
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
        { label: 'Gross Sales', value: formatCurrency(total) },
        { label: 'Avg Price', value: formatCurrency(avg) },
      ],
      groupedRows,
      records: unifiedSold.slice(0, 50).map(s => ({
        id: s.id,
        primary: s.primary,
        secondary: s.secondary,
        date: s.date,
        value: s.hasSaleEntry ? formatCurrency(s.price) : 'No ledger price',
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
  // =========================================================================

  const asksMedicalCategory = /\b(medication|medications|medicine|medicines|meds|drug|drugs|pharmacy|antibiotic|antibiotics|dewormer|dewormers|vet\s+stocks?)\b/.test(qLower) ||
    (/\bmedical\b/.test(qLower) && /\b(stocks?|inventory|inventories|supply|supplies|remain|remains|remaining|left|available|level|levels|reorder|restock|empty|low|on\s+hand|how\s+much|how\s+many)\b/.test(qLower));
  const asksFodderCategory = /\b(fodder|hay|silage|napier|lucerne|forage)\b/.test(qLower);
  const asksFeedCategory = /\b(feed|feeds|concentrate|pellets|supplement|supplements|mineral|minerals)\b/.test(qLower);
  const asksInputCategory = /\b(farm\s+inputs?|inputs?|supplies)\b/.test(qLower);
  const hasStockIntent =
    /\b(stocks?|inventory|inventories|reorder|restock|low\s+stock|out\s+of\s+stock|empty\s+stock|on\s+hand|remain|remains|remaining)\b/.test(qLower) ||
    asksMedicalCategory ||
    asksFodderCategory ||
    asksFeedCategory ||
    asksInputCategory ||
    specificStockMatches.length > 0;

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
  // 7. VACCINATIONS / QUARANTINE / MORTALITY / CLINICAL STATUSES / CULLED / EQUIPMENT / SUPPLIERS / NURSERY
  // =========================================================================
  if (/\b(vaccin|immuniz|booster)\b/.test(qLower)) {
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

  // 7b. QUARANTINE ANIMALS (merges goats status='Quarantine' + quarantineRecords, deduplicated by tag)
  if (/\b(quarantine|quarantined|isolat)\b/.test(qLower)) {
    const activeOnly = !/\ball|released|history\b/.test(qLower) && !mentionedAnimal;
    type UnifiedQuarantineRow = {
      id: string;
      tag: string;
      primary: string;
      secondary: string;
      date?: string;
      expectedEnd?: string;
      pen: string;
      status: string;
    };
    const qMap = new Map<string, UnifiedQuarantineRow>();

    data.quarantineRecords
      .filter(q => (!activeOnly || q.status === 'Active') && inWindow(q.start_date, win))
      .filter(q => !mentionedAnimal || normalizeTag(q.goat_id) === mentionedAnimal.tag)
      .forEach(q => {
        const tag = normalizeTag(q.goat_id);
        const goat = data.goats.find(g => normalizeTag(g.tag_number) === tag);
        const key = activeOnly ? tag : q.id;
        qMap.set(key, {
          id: q.id,
          tag,
          primary: `Goat ${tag}${goat?.name ? ` (${goat.name})` : ''} — ${q.reason}`,
          secondary: `${q.pen_location}${goat ? ` • ${goat.breed}` : ''} • Target release: ${q.expected_end_date || 'Not set'}`,
          date: q.start_date,
          expectedEnd: q.expected_end_date,
          pen: q.pen_location || 'Isolation Pen',
          status: q.status,
        });
      });

    // Also include goats flagged status='Quarantine' even if no quarantine log row exists yet
    if (activeOnly && !win.start && !win.end) {
      data.goats
        .filter(g => g.status === 'Quarantine' && !isGoatStatusExited(g.status, g.death_date))
        .forEach(g => {
          const tag = normalizeTag(g.tag_number);
          if (tag && !qMap.has(tag)) {
            qMap.set(tag, {
              id: `qr-goat-${g.id}`,
              tag,
              primary: `Goat ${tag}${g.name ? ` (${g.name})` : ''} — Flagged Quarantine`,
              secondary: `${g.breed} • ${g.gender}${g.group ? ` • Group ${g.group}` : ''} • Missing quarantine pen/release entry`,
              pen: 'Unassigned Pen',
              status: 'Active',
            });
          }
        });
    }

    const unifiedQ = Array.from(qMap.values()).sort((a, b) => (a.expectedEnd || '9999').localeCompare(b.expectedEnd || '9999'));
    const pens = new Set(unifiedQ.map(q => q.pen));
    const overdueRelease = unifiedQ.filter(q => q.status === 'Active' && q.expectedEnd && q.expectedEnd < todayStr);
    const missingLogCount = unifiedQ.filter(q => q.pen === 'Unassigned Pen').length;

    const qFilters: string[] = [activeOnly ? 'Status = Active Quarantine (Herd + Quarantine logs)' : 'All quarantine history'];
    if (mentionedAnimal) qFilters.push(`Goat = ${mentionedAnimal.tag}`);

    const quarantineAdvice =
      unifiedQ.length === 0
        ? `No animals are currently in quarantine — good biosecurity status. Remember to isolate any newly purchased goats for at least 14 days before mixing with the main herd.`
        : overdueRelease.length > 0
        ? `${pluralize(overdueRelease.length, 'quarantined animal')} (${overdueRelease.map(x => x.tag).join(', ')}) have passed their target release date. Schedule a Vet clearance check before reintroducing them to prevent relapse or spread.`
        : missingLogCount > 0
        ? `Enforce strict biosecurity (separate feeders/water and service isolation pens last), and log isolation pen + release dates for the ${pluralize(missingLogCount, 'animal')} missing full quarantine entries.`
        : `Keep ${pluralize(unifiedQ.length, 'isolated animal')} strictly separated across ${pluralize(pens.size, 'pen')}, feed/treat them after healthy groups, and schedule Vet clearance on target release dates.`;

    return {
      query,
      headline: mentionedAnimal
        ? `${pluralize(unifiedQ.length, 'quarantine record')} for ${mentionedAnimal.tag}`
        : `${pluralize(unifiedQ.length, activeOnly ? 'animal on quarantine' : 'quarantine record')}`,
      summary:
        unifiedQ.length > 0
          ? `Isolated across ${pluralize(pens.size, 'pen')}${overdueRelease.length > 0 ? ` • ${overdueRelease.length} overdue for release review` : ''}.`
          : 'No animals currently in quarantine.',
      conversationalText:
        unifiedQ.length === 0
          ? mentionedAnimal
            ? `${mentionedAnimal.tag} has no quarantine records on file.`
            : `There are currently 0 animals on quarantine.`
          : mentionedAnimal
          ? `${mentionedAnimal.tag} has ${pluralize(unifiedQ.length, 'quarantine record')} (latest: ${unifiedQ[0].pen} — ${unifiedQ[0].status}).`
          : `There ${unifiedQ.length === 1 ? 'is' : 'are'} currently ${pluralize(unifiedQ.length, 'animal')} on quarantine across ${pluralize(pens.size, 'pen')}: ${unifiedQ.slice(0, 5).map(q => q.tag).join(', ')}${unifiedQ.length > 5 ? ` and ${unifiedQ.length - 5} more` : ''}.`,
      briefing:
        unifiedQ.length === 0
          ? [`There are currently no ${activeOnly ? 'active ' : ''}quarantine records matching your request.`]
          : [
              `${pluralize(unifiedQ.length, 'animal')} listed in quarantine across ${pluralize(pens.size, 'isolation pen')}.`,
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
        status: q.expectedEnd && q.expectedEnd < todayStr && q.status === 'Active' ? 'Review Overdue' : q.status,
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

  // 7c. DEAD / DECEASED / MORTALITY ANIMALS (merges mortalities + Dead/Deceased goats + Dead kids, deduplicated)
  if (/\b(mortality|mortalities|dead|death|deaths|deceased|died)\b/.test(qLower)) {
    type UnifiedDeadRow = {
      id: string;
      tag: string;
      primary: string;
      secondary?: string;
      date?: string;
      cause: string;
      loss: number;
    };
    const deadMap = new Map<string, UnifiedDeadRow>();

    data.mortalities
      .filter(m => inWindow(m.death_date, win))
      .filter(m => !mentionedAnimal || normalizeTag(m.goat_id) === mentionedAnimal.tag)
      .forEach(m => {
        const tag = normalizeTag(m.goat_id);
        const goat = data.goats.find(g => normalizeTag(g.tag_number) === tag);
        deadMap.set(tag || m.id, {
          id: m.id,
          tag,
          primary: `Goat ${tag}${goat?.name ? ` (${goat.name})` : ''} — ${m.death_cause || 'Cause unrecorded'}`,
          secondary: `${goat ? `${goat.breed} • ${goat.gender} • ` : ''}${m.death_examiner ? `Examiner: ${m.death_examiner}` : m.death_notes || 'Logged in Mortality'}`,
          date: m.death_date,
          cause: m.death_cause || 'Unrecorded',
          loss: Number(m.financial_loss ?? m.purchase_price ?? 0),
        });
      });

    // Also capture goats marked Dead/Deceased or having death_date without a separate mortality entry
    data.goats
      .filter(g => (g.status === 'Dead' || g.status === 'Deceased' || Boolean(g.death_date)) && (!win.start || inWindow(g.death_date, win)))
      .filter(g => !mentionedAnimal || normalizeTag(g.tag_number) === mentionedAnimal.tag)
      .forEach(g => {
        const tag = normalizeTag(g.tag_number);
        if (tag && !deadMap.has(tag)) {
          deadMap.set(tag, {
            id: `dead-g-${g.id}`,
            tag,
            primary: `Goat ${tag}${g.name ? ` (${g.name})` : ''} — ${g.death_cause || 'Marked Dead'}`,
            secondary: `${g.breed} • ${g.gender}${g.death_examiner ? ` • Examiner: ${g.death_examiner}` : ' • Herd Registry'}`,
            date: g.death_date,
            cause: g.death_cause || 'Unrecorded',
            loss: Number(g.purchase_price || 0),
          });
        }
      });

    // Also capture kids marked Dead in Kids Registry
    if (!win.start && !win.end) {
      data.kidGrowthRecords
        .filter(k => k.status === 'Dead' && (!mentionedAnimal || normalizeTag(k.kid_tag) === mentionedAnimal.tag))
        .forEach(k => {
          const tag = normalizeTag(k.kid_tag);
          if (tag && !deadMap.has(tag)) {
            deadMap.set(tag, {
              id: `dead-k-${k.id}`,
              tag,
              primary: `Kid ${tag} (${k.breed}) — Deceased`,
              secondary: `Kids Registry • Dam: ${k.dam_tag || '—'}`,
              date: k.dob,
              cause: 'Kid mortality (unrecorded cause)',
              loss: 0,
            });
          }
        });
    }

    const unifiedDead = Array.from(deadMap.values()).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const totalLoss = unifiedDead.reduce((s, m) => s + m.loss, 0);

    const byCause = new Map<string, number>();
    unifiedDead.forEach(d => {
      const c = d.cause || 'Unrecorded';
      byCause.set(c, (byCause.get(c) || 0) + 1);
    });
    const groupedRows: QuestionGroupRow[] | undefined =
      byCause.size > 0
        ? Array.from(byCause.entries())
            .map(([cause, count]) => ({ group: cause, count }))
            .sort((a, b) => b.count - a.count)
        : undefined;
    const topCause = groupedRows?.[0];
    const unrecordedCauseCount = unifiedDead.filter(d => d.cause.toLowerCase().includes('unrecorded')).length;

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
      headline: `${pluralize(unifiedDead.length, 'dead animal')} on record (${formatCurrency(totalLoss)} loss)`,
      summary: `Recorded mortalities across ${win.label}${topCause ? ` • Leading cause: ${topCause.group} (${topCause.count})` : ''}.`,
      conversationalText:
        unifiedDead.length === 0
          ? `There are 0 dead animals recorded for ${win.label.toLowerCase()}.`
          : `There ${unifiedDead.length === 1 ? 'is' : 'are'} ${pluralize(unifiedDead.length, 'dead animal')} on record (${win.label}), representing ${formatCurrency(totalLoss)} in estimated asset loss${topCause ? `, led by ${topCause.group} (${topCause.count})` : ''}.`,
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
      appliedFilters: { domain: 'Mortality & Deceased Animals', dateRangeLabel: win.label, startDate: win.start, endDate: win.end, filters: ['Mortality logs + Dead/Deceased registry'], matchedCount: unifiedDead.length },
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

  if (/\b(equipment|machinery|machine|tool|maintenance|repair)\b/.test(qLower)) {
    const needsOnly = /\b(maintenance|repair|broken|issue|fault)\b/.test(qLower);
    const list = data.machinery.filter(m => !needsOnly || m.status === 'Needs Maintenance' || m.status === 'In Repair');
    const flaggedEquip = list.filter(m => m.status === 'Needs Maintenance' || m.status === 'In Repair');
    return {
      query,
      headline: `${pluralize(list.length, 'equipment item')}${needsOnly ? ' needing maintenance or repair' : ''}`,
      summary: `${flaggedEquip.length} marked for maintenance or repair.`,
      briefing:
        list.length === 0
          ? ['No equipment or machinery items matched your query.']
          : [
              `Tracked ${pluralize(list.length, 'equipment item')}; ${flaggedEquip.length} currently require maintenance or repair.`,
              ...(flaggedEquip.length > 0
                ? [`Needs service: ${flaggedEquip.slice(0, 5).map(m => `${m.name} (${m.status}${m.storage_location ? `, stored at ${m.storage_location}` : ''})`).join('; ')}.`]
                : ['All equipment items are currently operational.']),
            ],
      recommendation:
        flaggedEquip.length > 0
          ? `Schedule repair for ${flaggedEquip.slice(0, 3).map(m => m.name).join(', ')} promptly to avoid feeding, chopping, or watering downtime.`
          : `All tracked machinery is operational — keep preventive servicing dates logged to avoid unexpected breakdowns.`,
      appliedFilters: { domain: 'Equipment & Machinery', dateRangeLabel: 'Current equipment status', filters: [needsOnly ? 'Status = Needs Maintenance / In Repair' : 'All equipment'], matchedCount: list.length },
      metrics: [
        { label: 'Matched Items', value: String(list.length) },
        { label: 'Maintenance / Repair', value: String(flaggedEquip.length) },
      ],
      records: list.map(m => ({
        id: m.id,
        primary: m.name,
        secondary: `${m.category}${m.storage_location ? ` • ${m.storage_location}` : ''}`,
        status: m.status,
        route: { tab: 'feed_supply', subTab: 'machinery' },
      })),
      route: { tab: 'feed_supply', subTab: 'machinery' },
    };
  }

  if (/\b(supplier|suppliers|vendor)\b/.test(qLower)) {
    return {
      query,
      headline: `${pluralize(data.suppliers.length, 'registered supplier')}`,
      summary: `${pluralize(data.supplyTransactions.length, 'recorded supply delivery transaction')}.`,
      recommendation:
        data.suppliers.length <= 1
          ? `Maintain at least two verified suppliers for critical feed and vet medication so you have backup coverage during shortages.`
          : `Keep supplier phone numbers and lead times updated so stock reorder alerts calculate accurate order-by dates.`,
      appliedFilters: { domain: 'Suppliers', dateRangeLabel: win.label, filters: ['All suppliers'], matchedCount: data.suppliers.length },
      metrics: [
        { label: 'Suppliers', value: String(data.suppliers.length) },
        { label: 'Deliveries', value: String(data.supplyTransactions.length) },
      ],
      records: data.suppliers.map(s => ({
        id: s.id,
        primary: s.name,
        secondary: `${s.category}${s.phone ? ` • ${s.phone}` : ''}`,
        status: s.status,
        route: { tab: 'suppliers' },
      })),
      route: { tab: 'suppliers' },
    };
  }

  if (/\b(kid|kids|nursery|wean|nursing)\b/.test(qLower) && !mentionedAnimal) {
    let list = data.kidGrowthRecords.filter(k => inWindow(k.dob, win));
    const filters: string[] = [];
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
  // 8. HEALTH RECORDS / SICK GOATS (supports animal-scoped follow-ups!)
  // =========================================================================
  if (/\b(health|sick|ill|illness|treatment|treatments|clinical|disease|condition|recurring)\b/.test(qLower)) {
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
    if (/\bopen|active|under treatment|critical|sick\b/.test(qLower) && !mentionedAnimal) {
      list = list.filter(h => h.status === 'Under Treatment' || h.status === 'Critical' || h.status === 'Observation');
      filters.push('Status = Under Treatment / Critical / Observation');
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
  // 11. GENERAL STAFF / TEAM ROSTER & ACTIVITIES
  // =========================================================================
  if (/\b(staff|worker|team|employee|activity|activities)\b/.test(qLower)) {
    const actsInWin = data.activities.filter(a => inWindow((a.timestamp || '').slice(0, 10), win)).length;
    return {
      query,
      headline: `${pluralize(data.workers.length, 'registered team member')}`,
      summary: `Type a specific staff or vet name to view their full tasks, reports, and activity history.`,
      recommendation: `Ask "Show tasks for today" to inspect each staff and vet's daily shift activities, or type any team member's name to check their missed tasks and reports.`,
      appliedFilters: { domain: 'Farm Staff & Team', dateRangeLabel: 'Current roster', filters: ['All registered staff'], matchedCount: data.workers.length },
      metrics: [
        { label: 'Total Staff', value: String(data.workers.length) },
        { label: 'Activities Logged', value: String(actsInWin) },
      ],
      records: data.workers.map(w => ({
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
  // 11b. HERD / ANIMALS / ACTIVE ANIMALS (counts, grouping by breed/status/group)
  // =========================================================================
  const soldOrDead = getSoldOrDeadIdentifiers(data.goats, data.sales, data.mortalities);
  const livingGoats = data.goats.filter(
    g => !isGoatStatusExited(g.status, g.death_date) && !isIdentifierSoldOrDead(g.tag_number, soldOrDead)
  );

  if (/\b(animal|animals|goat|goats|herd|doe|does|buck|bucks|female|male|breed|group|active|healthy)\b/.test(qLower)) {
    const asksStrictlyActive = /\b(active|healthy)\b/.test(qLower) && !/\ball\b/.test(qLower);
    let list = asksStrictlyActive
      ? livingGoats.filter(g => (g.status || 'Active') === 'Active')
      : livingGoats;
    const filters: string[] = [asksStrictlyActive ? 'Status = Active (Healthy living herd)' : 'Living herd on farm'];

    if (/\bfemale|doe|does\b/.test(qLower)) {
      list = list.filter(g => g.gender === 'Female');
      filters.push('Gender = Female');
    } else if (/\bmale|buck|bucks\b/.test(qLower)) {
      list = list.filter(g => g.gender === 'Male');
      filters.push('Gender = Male');
    }

    let groupedRows: QuestionGroupRow[] | undefined;
    if (groupDim === 'breed' || groupDim === 'status' || groupDim === 'group') {
      const map = new Map<string, number>();
      list.forEach(g => {
        const k =
          groupDim === 'breed'
            ? g.breed || 'Unknown'
            : groupDim === 'status'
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

    const herdAdvice =
      list.length === 0
        ? `No animals matched this filter. Ask "Show all animal statuses" to see every animal across Active, Pregnant, Quarantine, Under Treatment, Sold, and Dead.`
        : males > 0 && females / males > 30
        ? `Your buck-to-doe ratio is 1:${Math.round(females / males)} (${males} bucks to ${females} does). Consider adding a breeding buck to keep conception rates high.`
        : missingWeights > Math.max(2, Math.floor(list.length * 0.3))
        ? `${pluralize(missingWeights, 'animal')} are missing recorded weights. Schedule a herd weigh-in so medication dosages and feed rations stay accurate.`
        : asksStrictlyActive && nonActiveLiving > 0
        ? `${list.length} animals are in Active status (${nonActiveLiving} other living animals are currently Pregnant, Under Treatment, or in Quarantine). Ask "All animal statuses" for the full breakdown.`
        : `Herd balance looks healthy (${females} females, ${males} males${avgWeight > 0 ? `, avg ${avgWeight.toFixed(1)} kg` : ''}). Keep routine vaccinations and quarterly deworming on schedule.`;

    return {
      query,
      headline: asksStrictlyActive
        ? `${pluralize(list.length, 'active animal')} on farm`
        : `${pluralize(list.length, 'matching animal')} on farm`,
      summary: `${females} females, ${males} males${avgWeight > 0 ? `, average weight ${avgWeight.toFixed(1)} kg` : ''}.`,
      conversationalText: asksStrictlyActive
        ? `You currently have ${pluralize(list.length, 'active animal')} on the farm (${females} females, ${males} males)${nonActiveLiving > 0 ? `, plus ${nonActiveLiving} other living animals in Pregnant, Treatment, or Quarantine status` : ''}.`
        : `I found ${pluralize(list.length, 'living animal')} on the farm (${females} females, ${males} males${avgWeight > 0 ? `, avg weight ${avgWeight.toFixed(1)} kg` : ''}).`,
      briefing: [
        `Your herd currently has ${pluralize(list.length, asksStrictlyActive ? 'active animal' : 'living animal')}: ${females} female and ${males} male${avgWeight > 0 ? `, with an average recorded weight of ${avgWeight.toFixed(1)} kg` : ''}.`,
        ...(asksStrictlyActive && nonActiveLiving > 0
          ? [`Note: ${pluralize(nonActiveLiving, 'additional living animal')} are currently in Pregnant, Under Treatment, Quarantine, or Observation status.`]
          : []),
        ...(groupedRows && groupedRows.length > 0
          ? [`Breakdown: ${groupedRows.slice(0, 5).map(r => `${r.group} (${r.count})`).join(', ')}.`]
          : []),
      ],
      recommendation: herdAdvice,
      appliedFilters: { domain: 'Herd Registry', dateRangeLabel: 'Current active herd', filters, matchedCount: list.length },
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
        secondary: `${g.breed} • ${g.gender}${g.group ? ` • Group ${g.group}` : ''}`,
        value: g.weight_kg ? `${g.weight_kg} kg` : undefined,
        status: g.status || 'Active',
        goatTag: normalizeTag(g.tag_number),
        route: { tab: 'records', subTab: 'goats' },
      })),
      route: { tab: 'records', subTab: 'goats' },
    };
  }

  // =========================================================================
  // 12. UNIVERSAL TOKENIZED + FUZZY FALLBACK ACROSS ALL MODULES
  // =========================================================================
  const hits: QuestionRecordRow[] = [];
  const searchTerms = extractSearchTerms(query);
  const effectiveTerms = searchTerms.length > 0 ? searchTerms : [qLower];
  const matchesFields = (...fields: Array<string | undefined | null>) => {
    const combined = fields.filter(Boolean).join(' ');
    if (!combined) return false;
    const matchedCount = effectiveTerms.filter(t => fuzzyTokenMatchesText(t, combined)).length;
    if (effectiveTerms.length === 1) return matchedCount === 1;
    if (effectiveTerms.length === 2) return matchedCount === 2;
    return matchedCount >= Math.ceil(effectiveTerms.length * 0.7);
  };

  allStockItems.forEach(item => {
    if (matchesFields(item.name, item.category, item.supplier)) {
      hits.push({
        id: `inv-${item.id}`,
        primary: `${item.category}: ${item.name}`,
        secondary: `Min threshold: ${item.min} ${item.unit}${item.supplier ? ` • Supplier: ${item.supplier}` : ''}`,
        value: `${item.qty} ${item.unit}`,
        status: item.qty <= 0 ? 'Empty' : item.qty <= item.min ? 'Low' : 'Healthy',
        route: { tab: 'feed_supply', subTab: 'overview' },
      });
    }
  });
  data.machinery.forEach(m => {
    if (matchesFields(m.name, m.category, m.storage_location, m.notes)) {
      hits.push({
        id: `eq-${m.id}`,
        primary: `Equipment: ${m.name}`,
        secondary: `${m.category}${m.storage_location ? ` • ${m.storage_location}` : ''}`,
        status: m.status,
        route: { tab: 'feed_supply', subTab: 'machinery' },
      });
    }
  });
  data.goats.forEach(g => {
    if (matchesFields(g.tag_number, g.name, g.breed, g.status, g.group, g.notes)) {
      hits.push({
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
    if (matchesFields(k.kid_tag, k.kid_name, k.breed, k.status, k.dam_tag)) {
      hits.push({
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
  data.health.forEach(h => {
    if (matchesFields(h.condition, h.diagnosis, h.treatment, h.goat_id, h.vet_name, h.notes)) {
      hits.push({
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
  data.vaccinationEvents.forEach(v => {
    if (matchesFields(v.vaccine_name, v.target_label, v.dose, v.notes)) {
      hits.push({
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
    if (matchesFields(q.goat_id, q.reason, q.pen_location, q.status)) {
      hits.push({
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
  data.expenses.forEach(e => {
    if (matchesFields(e.title, e.category, e.notes)) {
      hits.push({
        id: `e-${e.id}`,
        primary: `Expense: ${e.title}`,
        secondary: e.category,
        date: e.date,
        value: formatCurrency(e.amount),
        route: { tab: 'reports', subTab: 'expenses' },
      });
    }
  });
  data.sales.forEach(s => {
    if (matchesFields(s.goat_id, s.buyer_name, s.group)) {
      hits.push({
        id: `sale-${s.id}`,
        primary: `Sale: ${normalizeTag(s.goat_id)} → ${s.buyer_name}`,
        date: s.sale_date,
        value: formatCurrency(s.price),
        goatTag: normalizeTag(s.goat_id),
        route: { tab: 'reports', subTab: 'sales' },
      });
    }
  });
  data.suppliers.forEach(s => {
    if (matchesFields(s.name, s.category, s.phone, s.notes)) {
      hits.push({
        id: `sup-${s.id}`,
        primary: `Supplier: ${s.name}`,
        secondary: `${s.category}${s.phone ? ` • ${s.phone}` : ''}`,
        status: s.status,
        route: { tab: 'suppliers' },
      });
    }
  });
  data.farmTasks.forEach(t => {
    if (matchesFields(t.title, t.description, t.assigned_to_name, t.category)) {
      hits.push({
        id: `t-${t.id}`,
        primary: `Task: ${t.title}`,
        secondary: t.assigned_to_name || t.assigned_to_role || 'Staff',
        date: t.due_date,
        status: t.is_completed ? 'Done' : 'Open',
        route: { tab: 'tasks' },
      });
    }
  });
  data.activities.forEach(a => {
    if (matchesFields(a.action, a.details, a.user_name, a.category)) {
      hits.push({
        id: `a-${a.id}`,
        primary: a.action,
        secondary: `${a.user_name} • ${a.category}`,
        date: (a.timestamp || '').slice(0, 10),
        route: { tab: 'activity_logs' },
      });
    }
  });

  return {
    query,
    headline:
      hits.length > 0
        ? `Found ${pluralize(hits.length, 'record')} matching "${query}"`
        : `No records matched "${query}"`,
    summary:
      hits.length > 0
        ? 'Searched inventory, herd, kids, health, vaccinations, quarantine, expenses, sales, suppliers, tasks, and activity logs.'
        : 'Try asking about all animal statuses, quarantine, under treatment, sold or dead animals, stock levels, or tasks for today.',
    conversationalText:
      hits.length > 0
        ? `I found ${pluralize(hits.length, 'saved record')} matching "${query}".`
        : `I couldn't find any saved records matching "${query}". Try asking about all animal statuses, animals on quarantine, under treatment, sold or dead animals, stock levels, or tasks for today.`,
    recommendation:
      hits.length > 0
        ? `Expand supporting details below to inspect all ${pluralize(hits.length, 'matched record')}, or ask a specific question about an ear tag, staff member, or animal status for tailored advice.`
        : `Try asking "All animal statuses", "Animals on quarantine", "Animals under treatment", "Sold animals", "Dead animals", or "Show tasks for today".`,
    appliedFilters: {
      domain: 'All Farm Records',
      dateRangeLabel: win.label,
      filters: [`Keyword = "${effectiveTerms.join(' ')}"`],
      matchedCount: hits.length,
    },
    metrics: [{ label: 'Matches', value: String(hits.length) }],
    records: hits.slice(0, 40),
  };
}

export function buildExampleQuestions(_data: FarmAdvisorDataset): string[] {
  return [
    'Upcoming kidding?',
    'What is my current stock level?',
    'Show tasks for today',
  ];
}
