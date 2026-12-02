import { FarmAdvisorDataset } from './farmAdvisorEngine';
import { extractDateHintFromText } from './farmAdvisorFilters';
import {
  FarmAdvisorQuestionResult,
  findAllMatchingAnimals,
  findAllMatchingWorkers,
  runFarmAdvisorQuestion,
} from './farmAdvisorQuestion';

export type AdvisorDomainKey =
  | 'report'
  | 'kidding'
  | 'milk'
  | 'tasks'
  | 'expenses'
  | 'sales'
  | 'finances'
  | 'stock'
  | 'health'
  | 'vaccinations'
  | 'quarantine'
  | 'mortality'
  | 'equipment'
  | 'suppliers'
  | 'nursery'
  | 'herd'
  | 'staff'
  | 'animal'
  | 'insights'
  | 'general';

export interface ClarificationOption {
  id: string;
  label: string;
  sublabel?: string;
  resolveQuery: string;
  entityType: 'animal' | 'staff';
  entityValue: string;
}

export interface QuickReplyOption {
  label: string;
  query: string;
  openInsightsTab?: 'attention' | 'plan' | 'herd' | 'stock' | 'finances' | 'team';
}

export interface AdvisorConversationContext {
  activeGoatTag?: string;
  activeGoatLabel?: string;
  activeStaffName?: string;
  activeStaffRole?: string;
  activeDomain?: AdvisorDomainKey;
  activeDateHint?: string;
  lastQuery?: string;
  lastOfferedQuery?: string;
  lastAdviceText?: string;
  pendingClarification?: {
    originalQuery: string;
    kind: 'animal' | 'staff';
    options: ClarificationOption[];
  };
}

export interface AdvisorMessage {
  id: string;
  role: 'user' | 'advisor';
  text: string;
  timestamp: string;
  resolvedQuery?: string;
  result?: FarmAdvisorQuestionResult;
  clarification?: {
    prompt: string;
    options: ClarificationOption[];
  };
  quickReplies?: QuickReplyOption[];
}

export interface AdvisorThread {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  context: AdvisorConversationContext;
  messages: AdvisorMessage[];
}

const MAX_SAVED_THREADS = 20;

export function getAdvisorStorageKey(ownerKey?: string): string {
  const safe = (ownerKey || 'owner').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `lula_farm_advisor_threads_${safe}`;
}

export function loadAdvisorThreads(ownerKey?: string): AdvisorThread[] {
  try {
    const raw = localStorage.getItem(getAdvisorStorageKey(ownerKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_SAVED_THREADS);
  } catch {
    return [];
  }
}

export function saveAdvisorThreads(threads: AdvisorThread[], ownerKey?: string): void {
  try {
    const trimmed = threads.slice(0, MAX_SAVED_THREADS);
    localStorage.setItem(getAdvisorStorageKey(ownerKey), JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function createEmptyThread(): AdvisorThread {
  const now = new Date().toISOString();
  return {
    id: `thread-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: 'New conversation',
    createdAt: now,
    updatedAt: now,
    context: {},
    messages: [],
  };
}

/**
 * Normalizes common typos and casual shorthand before running the query engine
 * so natural farm questions resolve reliably.
 */
function normalizeCasualQuery(raw: string): string {
  return raw
    .replace(/\bquarntine\b|\bquaratine\b|\bqurantine\b/gi, 'quarantine')
    .replace(/\bpregnat\b|\bpreganant\b|\bpregg?o\b/gi, 'pregnant')
    .replace(/\bvacinat(e|ion|ions)\b/gi, 'vaccinat$1')
    .replace(/\bexpences?\b/gi, 'expenses')
    .replace(/\bkiding\b/gi, 'kidding')
    .replace(/\btaks\b/gi, 'tasks')
    .replace(/\banimls?\b/gi, 'animals')
    .replace(/\bdecesed\b/gi, 'deceased')
    .replace(/\bmeds\b/gi, 'medications')
    .replace(/\btreatmnt\b/gi, 'treatment')
    .replace(/\bmortalty\b|\bmortalites\b/gi, 'mortality')
    .replace(/\bmachinry\b|\bmachinary\b/gi, 'machinery')
    .replace(/\bequipmnt\b|\bequipments\b/gi, 'equipment')
    .replace(/\bsupliers?\b/gi, 'suppliers')
    .replace(/\bdelivries\b/gi, 'deliveries')
    .replace(/\bwheing\b|\bweghing\b/gi, 'weighing')
    .replace(/\bvacines?\b/gi, 'vaccines')
    .replace(/\btodays\b/gi, "today's")
    .replace(/\byesterdays\b/gi, "yesterday's")
    .replace(/\breprot\b|\breoprts?\b/gi, 'report')
    .replace(/\bbrede\b|\bbreedes\b/gi, 'breed')
    .replace(/\bsales?\s+and\s+expenses?\b/gi, 'sales vs expenses')
    .replace(/\bexpenses?\s+and\s+sales?\b/gi, 'sales vs expenses')
    .trim();
}

/**
 * Detects pure greetings, introductions, capabilities checks, gratitude, and farewells
 * so the advisor responds naturally and intelligently without dumping farm telemetry.
 */
function tryHandleConversationalSmallTalk(
  rawText: string
): { reply: string; isPureSmallTalk: boolean; greetingPrefix?: string; remainder?: string } | null {
  const trimmed = rawText.trim();
  const clean = trimmed.replace(/[!?.,]+$/g, '').trim();
  const lower = clean.toLowerCase();

  // Pure greetings
  if (/^(good\s+morning)(\s+(farm\s+)?advisor|\s+there|\s+team|\s+buddy)?$/i.test(lower)) {
    return {
      isPureSmallTalk: true,
      reply: 'Good morning! I am your Farm Advisor. How can I assist you today?',
    };
  }
  if (/^(good\s+afternoon)(\s+(farm\s+)?advisor|\s+there|\s+team)?$/i.test(lower)) {
    return {
      isPureSmallTalk: true,
      reply: 'Good afternoon! I am your Farm Advisor. How can I assist you today?',
    };
  }
  if (/^(good\s+evening)(\s+(farm\s+)?advisor|\s+there|\s+team)?$/i.test(lower)) {
    return {
      isPureSmallTalk: true,
      reply: 'Good evening! I am your Farm Advisor. How can I assist you today?',
    };
  }
  if (/^(hi+|hey+|hello+|hola|jambo|habari|sasa|mambo|greetings|yo|sup)(\s+(there|farm\s+advisor|advisor|assistant|friend))?$/i.test(lower)) {
    return {
      isPureSmallTalk: true,
      reply: 'Hello! I am your Farm Advisor. How can I assist you today?',
    };
  }
  if (/^(hi+|hey+|hello+|good\s+(?:morning|afternoon|evening))[\s,]+how\s+(?:are\s+you|is\s+it\s+going|are\s+you\s+doing)\b/i.test(lower) || /^how\s+(?:are\s+you|are\s+you\s+doing|is\s+it\s+going|do\s+you\s+do)$/i.test(lower)) {
    return {
      isPureSmallTalk: true,
      reply: "I'm doing well, thank you! I am your Farm Advisor — how can I assist you today?",
    };
  }

  // Identity / introduction
  if (/^(who\s+are\s+you|what\s+are\s+you|introduce\s+yourself|tell\s+me\s+about\s+yourself|your\s+name|what\s+is\s+your\s+name)$/i.test(lower)) {
    return {
      isPureSmallTalk: true,
      reply:
        'I am your Farm Advisor. I help you stay on top of your herd, health and quarantine records, breeding and kidding, milk production, stock levels, daily tasks, and finances. How can I assist you today?',
    };
  }

  // Capabilities / help
  if (/^(what\s+can\s+you\s+do|help|how\s+can\s+you\s+help|what\s+can\s+i\s+ask|capabilities|menu)$/i.test(lower)) {
    return {
      isPureSmallTalk: true,
      reply:
        'I am your Farm Advisor — you can ask me anything about your farm in plain language, such as herd counts and statuses, animals on quarantine or under treatment, weights and ages, upcoming kiddings, milk output, stock levels and movements, daily tasks for staff or vets, and sales or expenses. What would you like to check first?',
    };
  }

  // Gratitude / acknowledgment
  if (/^(thanks?|thank\s+you|thx|asante|appreciate\s+it|much\s+appreciated|awesome|great|nice|cool|perfect|got\s+it|alright|noted)(\s+(so\s+much|a\s+lot|advisor))?$/i.test(lower)) {
    return {
      isPureSmallTalk: true,
      reply: "You're welcome! Let me know anytime you'd like to check anything else on the farm.",
    };
  }

  // Farewell
  if (/^(bye|goodbye|good\s+night|see\s+you|see\s+ya|catch\s+you\s+later|talk\s+later|later)$/i.test(lower)) {
    return {
      isPureSmallTalk: true,
      reply: "Goodbye! I'm here whenever you need an update on your farm.",
    };
  }

  // Combined greeting + actual question (e.g. "Good morning, how many goats are in quarantine?")
  const combinedMatch = trimmed.match(
    /^(good\s+morning|good\s+afternoon|good\s+evening|hello|hi|hey|jambo|habari|sasa)(?:\s+(?:farm\s+)?advisor)?[\s,!.-]+(.{3,})$/i
  );
  if (combinedMatch) {
    const rawGreet = combinedMatch[1].trim();
    const formattedGreet = rawGreet.charAt(0).toUpperCase() + rawGreet.slice(1).toLowerCase();
    return {
      isPureSmallTalk: false,
      reply: '',
      greetingPrefix: `${formattedGreet}! `,
      remainder: combinedMatch[2].trim(),
    };
  }

  return null;
}

function extractDateHint(qLower: string): string | undefined {
  return extractDateHintFromText(qLower);
}

function inferDomainKey(res: FarmAdvisorQuestionResult): AdvisorDomainKey {
  const d = (res.appliedFilters.domain || '').toLowerCase();
  if (d.includes('period report')) return 'report';
  if (d.includes('insight') || d.includes('overview')) return 'insights';
  if (d.includes('finances') || d.includes('cash flow')) return 'finances';
  if (d.includes('sale')) return 'sales';
  if (d.includes('expense')) return 'expenses';
  if (d.includes('mortality')) return 'mortality';
  if (d.includes('quarantine')) return 'quarantine';
  if (d.includes('vaccin')) return 'vaccinations';
  if (d.includes('health')) return 'health';
  if (d.includes('breeding') || d.includes('kidding')) return 'kidding';
  if (d.includes('milk')) return 'milk';
  if (d.includes('task')) return 'tasks';
  if (d.includes('inventory') || d.includes('stock')) return 'stock';
  if (d.includes('equipment')) return 'equipment';
  if (d.includes('supplier')) return 'suppliers';
  if (d.includes('nursery')) return 'nursery';
  if (d.includes('staff performance') || d.includes('farm staff') || d.includes('staff & vet reports')) return 'staff';
  if (d.includes('herd')) return 'herd';
  if (d.includes('animal')) return 'animal';
  return 'general';
}

/**
 * Decides whether a question genuinely warrants an Advice callout.
 * Simple factual lookups and clean zero-issue results do NOT get unsolicited advice.
 */
function shouldShowAdvice(rawUserText: string, res: FarmAdvisorQuestionResult): boolean {
  const rec = (res.recommendation || '').trim();
  if (!rec) return false;

  const qLower = rawUserText.toLowerCase();

  // Always show advice when the user explicitly asks for advice, evaluation, or recommendations
  const explicitlyRequestedAdvice =
    /\b(advise|advice|recommend|recommendation|suggest|suggestion|what\s+should|how\s+(?:do|can|should)\s+i|improve|fix|risks?|concerns?|priorit(?:y|ies)|focus|needs?\s+attention|urgent|how\s+is\s+(?:the|my)\s+farm|farm\s+overview|farm\s+health|farm\s+status|what\s+to\s+do)\b/.test(
      qLower
    );
  if (explicitlyRequestedAdvice) return true;

  // Suppress generic filler recommendations on clean/empty lookups
  if (
    /^(try asking|no animals are currently|no \w+ matched|everything looks|herd balance looks healthy|all \d+ stock items look healthy|good biosecurity status)/i.test(
      rec
    )
  ) {
    return false;
  }

  const domain = (res.appliedFilters.domain || '').toLowerCase();
  const count = res.appliedFilters.matchedCount;

  // Never show unsolicited advice on zero-result factual lookups
  if (count === 0) return false;

  // Check for real actionable/urgent signals inside metrics or records
  const hasUrgentMetric = res.metrics.some(m => {
    const lbl = m.label.toLowerCase();
    const num = parseFloat(m.value.replace(/[^0-9.-]/g, ''));
    if (isNaN(num)) return false;
    if (/(overdue|missed|critical|empty|low|deficit|under treatment|alert|urgent)/i.test(lbl) && num > 0) {
      return true;
    }
    if (lbl.includes('net deficit')) return true;
    return false;
  });

  const hasUrgentRecord = res.records.some(r =>
    /(critical|under treatment|overdue|empty|low|broken|maintenance due|review overdue|missed|urgent)/i.test(
      r.status || ''
    )
  );

  // Domains that warrant advice ONLY when an actual operational issue is present
  if (
    domain.includes('health') ||
    domain.includes('clinical') ||
    domain.includes('mortality') ||
    domain.includes('equipment')
  ) {
    return hasUrgentMetric || hasUrgentRecord;
  }

  if (domain.includes('quarantine')) {
    return hasUrgentMetric || hasUrgentRecord;
  }

  if (domain.includes('stock') || domain.includes('inventory')) {
    return hasUrgentMetric || hasUrgentRecord;
  }

  if (domain.includes('task')) {
    return hasUrgentMetric || hasUrgentRecord;
  }

  if (domain.includes('kidding') || domain.includes('breeding')) {
    return hasUrgentMetric || hasUrgentRecord;
  }

  if (domain.includes('finances') || domain.includes('cash flow')) {
    return hasUrgentMetric;
  }

  if (domain.includes('animal') && res.animalDossier) {
    return res.animalDossier.openHealthCount > 0;
  }

  if (domain.includes('staff') && res.staffDossier) {
    return res.staffDossier.tasksOverdue > 0;
  }

  // Simple factual lookups (herd list, weight/age search, sales total, expenses total, milk total, active animals, etc.)
  return false;
}

function buildNaturalResponseText(res: FarmAdvisorQuestionResult, greetingPrefix: string = ''): string {
  const prepend = (text: string) => (greetingPrefix ? `${greetingPrefix}${text}` : text);

  if (res.conversationalText) return prepend(res.conversationalText);

  const domain = (res.appliedFilters.domain || '').toLowerCase();
  const count = res.appliedFilters.matchedCount;

  if (domain.includes('animal') && !res.animalDossier && count === 0) {
    return prepend(`I couldn't find an animal matching that tag or name. Try checking the ear tag number or searching by breed.`);
  }
  if (domain.includes('animal') && res.animalDossier) {
    const a = res.animalDossier;
    const article = /^[aeiou]/i.test(a.status || '') ? 'an' : 'a';
    const parts: string[] = [
      `${a.tag}${a.name ? ` (${a.name})` : ''} is ${article} ${a.status} ${a.gender} ${a.breed}${a.group ? ` in ${a.group}` : ''}${a.weight ? ` weighing ${a.weight}` : ''}.`,
    ];
    if (a.openHealthCount > 0) {
      parts.push(`It currently has ${a.openHealthCount} active health case${a.openHealthCount === 1 ? '' : 's'}.`);
    } else if (a.activePregnancy) {
      parts.push(`Breeding status: ${a.activePregnancy}.`);
    } else if (a.milkTotalLiters > 0) {
      parts.push(`Total recorded milk is ${a.milkTotalLiters} L.`);
    }
    return prepend(parts.join(' '));
  }
  if (domain.includes('staff performance') && res.staffDossier) {
    const s = res.staffDossier;
    return prepend(
      `${s.name} (${s.role}) has ${count} ${count === 1 ? 'record' : 'records'} on file, including ${s.tasksCompleted} of ${s.tasksAssigned} assigned tasks completed${
        s.tasksOverdue > 0 ? ` (${s.tasksOverdue} overdue)` : ''
      } and ${s.reportsSubmitted} daily ${s.reportsSubmitted === 1 ? 'report' : 'reports'}.`
    );
  }
  if (domain.includes('breeding') || domain.includes('kidding')) {
    if (count === 0) {
      return prepend(`No does are expected to kid in this period based on your breeding records.`);
    }
    return prepend(`There ${count === 1 ? 'is' : 'are'} ${count} doe${count === 1 ? '' : 's'} due for kidding. ${res.summary}`);
  }
  if (domain.includes('milk')) {
    if (count === 0) {
      return prepend(`There are no milking logs recorded for ${res.appliedFilters.dateRangeLabel.toLowerCase()}.`);
    }
    return prepend(`${res.headline}. ${res.summary}`);
  }
  if (domain.includes('expense')) {
    if (count === 0) {
      return prepend(`No operating expenses were logged for ${res.appliedFilters.dateRangeLabel.toLowerCase()}.`);
    }
    return prepend(`Operating expenses totaled ${res.metrics[0]?.value || '0'} across ${count} ${count === 1 ? 'entry' : 'entries'} (${res.appliedFilters.dateRangeLabel.toLowerCase()}).`);
  }
  if (domain.includes('sale')) {
    if (count === 0) {
      return prepend(`No goat sales were recorded for ${res.appliedFilters.dateRangeLabel.toLowerCase()}.`);
    }
    return prepend(`You recorded ${count} goat sale${count === 1 ? '' : 's'} totaling ${res.metrics[0]?.value || '0'} (${res.appliedFilters.dateRangeLabel.toLowerCase()}).`);
  }
  if (domain.includes('herd')) {
    if (count === 0) {
      return prepend(`No animals matched that filter.`);
    }
    return prepend(`You have ${count} matching goat${count === 1 ? '' : 's'} on the farm (${res.summary}).`);
  }
  if (count === 0) {
    return prepend(`I couldn't find any farm records matching "${res.query}".`);
  }
  return prepend(`${res.headline}. ${res.summary}`);
}

function buildQuickReplies(
  res: FarmAdvisorQuestionResult,
  nextCtx: AdvisorConversationContext
): { replies: QuickReplyOption[]; offeredQuery?: string } {
  const domain = nextCtx.activeDomain;
  const tag = nextCtx.activeGoatTag;
  const staff = nextCtx.activeStaffName;

  if (tag && (domain === 'animal' || domain === 'health' || domain === 'milk' || domain === 'kidding' || domain === 'quarantine')) {
    const replies: QuickReplyOption[] = [];
    if (domain !== 'health') replies.push({ label: 'Health history', query: `Health records for ${tag}` });
    if (domain !== 'kidding') replies.push({ label: 'Breeding records', query: `Breeding records for ${tag}` });
    if (domain !== 'milk') replies.push({ label: 'Milk this week', query: `How much milk did #${tag} produce this week?` });
    if (domain !== 'quarantine') replies.push({ label: 'Quarantine status', query: `Quarantine for ${tag}` });
    return { replies: replies.slice(0, 3) };
  }

  if (staff && (domain === 'staff' || domain === 'tasks')) {
    const replies: QuickReplyOption[] = [
      { label: 'Open tasks', query: `Open tasks for ${staff}` },
      { label: 'Activity logs', query: `Activity logs for ${staff}` },
      { label: 'Missed tasks', query: `What tasks did ${staff} miss?` },
    ];
    return { replies, offeredQuery: `Open tasks for ${staff}` };
  }

  if (domain === 'stock') {
    const isMovementView = (res.appliedFilters.domain || '').toLowerCase().includes('movement');
    const replies: QuickReplyOption[] = [
      isMovementView
        ? { label: 'Current stock levels', query: 'What is my current stock level?' }
        : { label: 'Stock movements', query: 'Show stock movements' },
      { label: 'Low & empty stock', query: 'Low stock items' },
      { label: 'Medical stock', query: 'Medical stock' },
    ];
    return {
      replies,
      offeredQuery: !isMovementView ? 'Low stock items' : 'What is my current stock level?',
    };
  }

  if (domain === 'tasks') {
    return {
      replies: [
        { label: 'Open today tasks', query: 'Open today tasks' },
        { label: 'Activity logs today', query: 'Activity logs today' },
        { label: 'Overdue tasks', query: 'Which tasks are overdue?' },
      ],
      offeredQuery: 'Open today tasks',
    };
  }

  if (domain === 'finances' || domain === 'expenses' || domain === 'sales') {
    return {
      replies: [
        { label: 'Profit & cash flow', query: 'What is my profit this month?' },
        { label: 'Expenses by category', query: 'Expenses by category this month' },
        { label: 'Sales this month', query: 'Sales this month' },
      ],
      offeredQuery: 'Expenses by category last month',
    };
  }

  if (domain === 'quarantine' || domain === 'health' || domain === 'mortality') {
    const replies: QuickReplyOption[] = [];
    if (domain !== 'quarantine') replies.push({ label: 'On quarantine', query: 'Animals on quarantine' });
    if (domain !== 'health') replies.push({ label: 'Under treatment', query: 'Animals under treatment' });
    replies.push({ label: 'All animal statuses', query: 'All animal statuses' });
    return { replies: replies.slice(0, 3), offeredQuery: 'All animal statuses' };
  }

  if (domain === 'herd') {
    return {
      replies: [
        { label: 'All animal statuses', query: 'All animal statuses' },
        { label: 'Goats by breed', query: 'Goats by breed' },
        { label: 'Animals 30 kg+', query: 'Animals with weight of 30 kg and above' },
      ],
      offeredQuery: 'All animal statuses',
    };
  }

  if (domain === 'equipment') {
    return {
      replies: [
        { label: 'Needs maintenance', query: 'Machines needing maintenance' },
        { label: 'Operational', query: 'Operational machines' },
        { label: 'By category', query: 'Machines by category' },
      ],
      offeredQuery: 'Machines needing maintenance',
    };
  }

  if (domain === 'suppliers') {
    return {
      replies: [
        { label: 'All suppliers', query: 'List all suppliers' },
        { label: 'Recent deliveries', query: 'Supply deliveries this month' },
        { label: 'Pending payments', query: 'Unpaid supply deliveries' },
      ],
      offeredQuery: 'Supply deliveries this month',
    };
  }

  if (domain === 'report') {
    const dateSuffix = nextCtx.activeDateHint ? ` ${nextCtx.activeDateHint}` : ' today';
    return {
      replies: [
        { label: 'Sales breakdown', query: `Sales${dateSuffix}` },
        { label: 'Expenses breakdown', query: `Expenses${dateSuffix}` },
        { label: 'This week report', query: 'Weekly farm report' },
      ],
      offeredQuery: `Sales${dateSuffix}`,
    };
  }

  return { replies: [] };
}

/**
 * Rewrites short contextual follow-up queries using invisible conversation state,
 * while preventing stale context from leaking when the user clearly switches topics.
 */
function resolveFollowUpQuery(
  rawQuery: string,
  ctx: AdvisorConversationContext
): { effectiveQuery: string; keepEntityContext: boolean; isAdviceFollowUp?: boolean } {
  const q = rawQuery.trim();
  const qLower = q.toLowerCase();

  // 1. Direct "yes" / "sure" / "ok" accepting the Advisor's offered follow-up
  if (/^(yes|yeah|yep|sure|ok|okay|please|go ahead|show me|yes please)[.!]?$/.test(qLower) && ctx.lastOfferedQuery) {
    return { effectiveQuery: ctx.lastOfferedQuery, keepEntityContext: true };
  }

  // 1b. "Any advice?" / "What should I do?" follow-up on the active topic
  if (
    /^(any\s+advice|what\s+(?:should\s+i\s+do|do\s+you\s+advise|do\s+you\s+recommend)|give\s+me\s+advice|your\s+advice|recommendations?)[?!.]?$/i.test(
      qLower
    )
  ) {
    if (ctx.lastQuery && ctx.activeDomain && ctx.activeDomain !== 'general') {
      return {
        effectiveQuery: `${ctx.lastQuery} — give advice`,
        keepEntityContext: true,
        isAdviceFollowUp: true,
      };
    }
    return { effectiveQuery: 'How is my farm doing and what do you recommend?', keepEntityContext: false, isAdviceFollowUp: true };
  }

  // 2. Detect explicit topic switch (standalone farm-wide query that does not use pronouns)
  const hasPronoun = /\b(it|its|her|hers|she|he|his|him|they|their|them|that|those|this one|same)\b/.test(qLower);
  const mentionsExplicitPersonTarget =
    /\b(?:for|by)\s+[a-z]{3,}\b/.test(qLower) &&
    !/\b(?:for|by)\s+(?:today|tomorrow|yesterday|now|me|us|this|that|last|next|all|her|him|them|it|its|sale|kidding|breeding|quarantine|treatment|vaccination|status|category|breed|group|weight|age)\b/.test(
      qLower
    );
  const explicitNewTopic =
    !hasPronoun &&
    (mentionsExplicitPersonTarget ||
      /\b(how\s+is\s+(?:my|the)\s+farm|farm\s+overview|farm\s+status|farm\s+report|daily\s+report|weekly\s+report|monthly\s+report|today'?s\s+report|yesterday'?s\s+report|period\s+report|what\s+happened|profit|cash\s*flow|net\s+income|herd\s+value|upcoming kidding|current stock|stock level|stocks|medical stock|low stock|stock\s+movements?|inventory\s+movements?|stock\s+usage|movement\s+logs?|machines?|machinery|equipment|tools?|suppliers?|vendors?|deliveries|flushing|conditioning|regular\s+illness|recurring\s+illness|chronic\s+illness|frequently\s+sick|expenses by category|tasks for today|today'?s tasks|today'?s activities|open\s+today'?s?\s+tasks?|open\s+tasks?|pending\s+tasks?|daily\s+tasks?|activity\s+logs?|today\s+activity|staff\s+activities|vet\s+activities|which tasks are overdue|farm insights|7[\s-]?day plan|all goats|total sales|sales\s+record|sales\s+report|all\s+status(?:es)?|animal\s+status(?:es)?|animals\s+by\s+status|herd\s+status|animals?\s+(?:on|in|under)\s+quarantine|on\s+quarantine|under\s+quarantine|under\s+treatment|active\s+animals?|healthy\s+animals?|sold\s+animals?|dead\s+animals?|animals?\s+dead|deceased\s+animals?|kids?\s+born|pregnant\s+animals?|culled\s+animals?|awaiting\s+vet|heaviest|lightest|oldest|youngest|older\s+than|younger\s+than)\b/.test(
        qLower
      ) ||
      (/\b(weight|weighing|kg|kgs|kilos?|years?|months?|weeks?)\b/.test(qLower) &&
        /\b(animals?|goats?|kids?|adults?|pregnant|does?|bucks?|above|below|over|under|between)\b/.test(qLower)));
  if (explicitNewTopic) {
    return { effectiveQuery: q, keepEntityContext: false };
  }

  // 3. Animal follow-up resolution when discussing a specific goat
  if (ctx.activeGoatTag) {
    const mentionsDifferentAnimal =
      /#[A-Za-z0-9-]+|\b[A-Za-z]{1,3}-?\d{2,5}\b|\b(?:goat|doe|buck|kid|animal|tag)(?:\s+(?:number|no\.?))?\s+\d{1,5}\b/i.test(
        q
      );
    if (!mentionsDifferentAnimal && !mentionsExplicitPersonTarget) {
      const dateHint = extractDateHint(qLower) || ctx.activeDateHint;
      if (/\b(health|sick|ill|treatment|vet|clinical|disease|condition)\b/.test(qLower) && (hasPronoun || q.split(/\s+/).length <= 5)) {
        return { effectiveQuery: `Health records for ${ctx.activeGoatTag}`, keepEntityContext: true };
      }
      if (/\b(milk|yield|liters?|litres?|milking|produce)\b/.test(qLower) && (hasPronoun || q.split(/\s+/).length <= 6)) {
        return {
          effectiveQuery: `How much milk did #${ctx.activeGoatTag} produce${dateHint ? ` ${dateHint}` : ''}?`,
          keepEntityContext: true,
        };
      }
      if (/\b(breed|breeding|pregnan|kidding|due|mate|mating|deliver|kids?|offspring|sire|dam)\b/.test(qLower) && (hasPronoun || q.split(/\s+/).length <= 6)) {
        return { effectiveQuery: `Breeding records for ${ctx.activeGoatTag}`, keepEntityContext: true };
      }
      if (/\b(quarantine|isolat)\b/.test(qLower) && (hasPronoun || q.split(/\s+/).length <= 5)) {
        return { effectiveQuery: `Quarantine for ${ctx.activeGoatTag}`, keepEntityContext: true };
      }
      if (/\b(task|tasks|chore|todo|overdue)\b/.test(qLower) && (hasPronoun || q.split(/\s+/).length <= 4) && !/\b(today|open|pending|staff|vet)\b/.test(qLower)) {
        return { effectiveQuery: `Tasks for ${ctx.activeGoatTag}`, keepEntityContext: true };
      }
      if (ctx.activeDomain === 'milk' && extractDateHint(qLower) && q.split(/\s+/).length <= 5) {
        return {
          effectiveQuery: `How much milk did #${ctx.activeGoatTag} produce ${extractDateHint(qLower)}?`,
          keepEntityContext: true,
        };
      }
    }
  }

  // 4. Staff follow-up resolution when discussing a specific team member
  if (ctx.activeStaffName && !mentionsExplicitPersonTarget) {
    const dateHint = extractDateHint(qLower);
    if (/\b(miss|missed|overdue|skipped|uncompleted|not done)\b/.test(qLower) && (hasPronoun || q.split(/\s+/).length <= 5)) {
      return {
        effectiveQuery: `What tasks did ${ctx.activeStaffName} miss${dateHint ? ` ${dateHint}` : ''}?`,
        keepEntityContext: true,
      };
    }
    if (/\b(daily report|reports?)\b/.test(qLower) && (hasPronoun || q.split(/\s+/).length <= 5)) {
      return {
        effectiveQuery: `Daily reports by ${ctx.activeStaffName}${dateHint ? ` ${dateHint}` : ''}`,
        keepEntityContext: true,
      };
    }
    if (/\b(activity|activities|activity logs?)\b/.test(qLower) && (hasPronoun || q.split(/\s+/).length <= 5)) {
      return {
        effectiveQuery: `Activity logs for ${ctx.activeStaffName}${dateHint ? ` ${dateHint}` : ''}`,
        keepEntityContext: true,
      };
    }
    if (/\b(task|tasks|today)\b/.test(qLower) && hasPronoun) {
      return {
        effectiveQuery: `Show tasks${dateHint ? ` ${dateHint}` : ''} for ${ctx.activeStaffName}`,
        keepEntityContext: true,
      };
    }
  }

  // 5. Domain follow-ups (date shifts, gender refinements, category drills)
  const newDate = extractDateHint(qLower);
  if (ctx.activeDomain === 'stock') {
    if (/\b(breakdown|by category|categories)\b/.test(qLower)) {
      return { effectiveQuery: 'Stock breakdown by category', keepEntityContext: true };
    }
    if (/\b(low|empty|shortage|reorder|only low)\b/.test(qLower) && q.split(/\s+/).length <= 5) {
      return { effectiveQuery: 'Low stock items', keepEntityContext: true };
    }
    if (/\b(how long|days left|days remaining|last|run out)\b/.test(qLower)) {
      return { effectiveQuery: 'How long will my stock last?', keepEntityContext: true };
    }
    if (newDate && q.split(/\s+/).length <= 5) {
      return { effectiveQuery: `Stock movements ${newDate}`, keepEntityContext: true };
    }
  }

  if (ctx.activeDomain === 'tasks') {
    if (/\b(who|assigned|assignee|by staff|by role|by person)\b/.test(qLower) && q.split(/\s+/).length <= 7) {
      return { effectiveQuery: 'Overdue tasks by staff', keepEntityContext: true };
    }
    if (newDate && q.split(/\s+/).length <= 5) {
      return { effectiveQuery: `Show tasks for ${newDate}`, keepEntityContext: true };
    }
  }

  if (ctx.activeDomain === 'finances') {
    if (newDate && q.split(/\s+/).length <= 5) {
      return { effectiveQuery: `Profit and cash flow ${newDate}`, keepEntityContext: true };
    }
  }

  if (ctx.activeDomain === 'expenses') {
    if (newDate && q.split(/\s+/).length <= 5) {
      return { effectiveQuery: `Expenses by category ${newDate}`, keepEntityContext: true };
    }
    const catOnly = qLower.match(/^(?:only\s+|just\s+|what about\s+)?(feed|vet|equipment|labor|other)\b/);
    if (catOnly && q.split(/\s+/).length <= 5) {
      return {
        effectiveQuery: `${catOnly[1]} expenses${ctx.activeDateHint ? ` ${ctx.activeDateHint}` : ''}`,
        keepEntityContext: true,
      };
    }
  }

  if (ctx.activeDomain === 'report') {
    if (newDate && q.split(/\s+/).length <= 6) {
      return { effectiveQuery: `Farm report ${newDate}`, keepEntityContext: true };
    }
  }

  if (ctx.activeDomain === 'sales') {
    if (newDate && q.split(/\s+/).length <= 6) {
      return { effectiveQuery: `Sales ${newDate}`, keepEntityContext: true };
    }
  }

  if (ctx.activeDomain === 'mortality') {
    if (newDate && q.split(/\s+/).length <= 6) {
      return { effectiveQuery: `Dead animals ${newDate}`, keepEntityContext: true };
    }
  }

  if (ctx.activeDomain === 'health' && !ctx.activeGoatTag) {
    if (newDate && q.split(/\s+/).length <= 6) {
      return { effectiveQuery: `Health records ${newDate}`, keepEntityContext: true };
    }
  }

  if (ctx.activeDomain === 'quarantine' && !ctx.activeGoatTag) {
    if (newDate && q.split(/\s+/).length <= 6) {
      return { effectiveQuery: `Quarantine ${newDate}`, keepEntityContext: true };
    }
  }

  if (ctx.activeDomain === 'milk' && !ctx.activeGoatTag) {
    if (newDate && q.split(/\s+/).length <= 5) {
      return { effectiveQuery: `Milk by goat ${newDate}`, keepEntityContext: true };
    }
    if (/\b(by goat|per goat|breakdown)\b/.test(qLower)) {
      return {
        effectiveQuery: `Milk by goat${ctx.activeDateHint ? ` ${ctx.activeDateHint}` : ''}`,
        keepEntityContext: true,
      };
    }
  }

  if (ctx.activeDomain === 'herd') {
    if (/\b(by breed|breed)\b/.test(qLower) && q.split(/\s+/).length <= 4) {
      return { effectiveQuery: 'Goats by breed', keepEntityContext: true };
    }
    if (/\b(by group|group)\b/.test(qLower) && q.split(/\s+/).length <= 4) {
      return { effectiveQuery: 'Goats by group', keepEntityContext: true };
    }
    if (/^(?:what about\s+|only\s+|just\s+|how many\s+(?:are\s+)?)?(females?|does?)\b/.test(qLower) && q.split(/\s+/).length <= 5) {
      return { effectiveQuery: 'Female goats', keepEntityContext: true };
    }
    if (/^(?:what about\s+|only\s+|just\s+|how many\s+(?:are\s+)?)?(males?|bucks?)\b/.test(qLower) && q.split(/\s+/).length <= 5) {
      return { effectiveQuery: 'Male goats', keepEntityContext: true };
    }
  }

  return { effectiveQuery: q, keepEntityContext: false };
}

export interface ConversationalTurnOutput {
  advisorMessage: AdvisorMessage;
  nextContext: AdvisorConversationContext;
  openInsightsTab?: 'attention' | 'plan' | 'herd' | 'stock' | 'finances' | 'team';
}

export function runConversationalAdvisorTurn(
  rawUserText: string,
  currentContext: AdvisorConversationContext,
  data: FarmAdvisorDataset,
  formatCurrency: (n: number) => string,
  explicitClarificationOption?: ClarificationOption
): ConversationalTurnOutput {
  const now = new Date().toISOString();
  const makeId = () => `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  // 0. Handle natural greetings, identity, help, gratitude, and farewells cleanly
  let greetingPrefix = '';
  let workingUserText = rawUserText.trim();

  if (!explicitClarificationOption) {
    const smallTalk = tryHandleConversationalSmallTalk(workingUserText);
    if (smallTalk?.isPureSmallTalk) {
      return {
        advisorMessage: {
          id: makeId(),
          role: 'advisor',
          text: smallTalk.reply,
          timestamp: now,
        },
        nextContext: currentContext,
      };
    }
    if (smallTalk && !smallTalk.isPureSmallTalk && smallTalk.remainder) {
      greetingPrefix = smallTalk.greetingPrefix || '';
      workingUserText = smallTalk.remainder;
    }
  }

  const normalizedInput = normalizeCasualQuery(workingUserText);

  // 1. If the user clicked a clarification option button, execute its exact resolved query
  if (explicitClarificationOption) {
    const rawRes = runFarmAdvisorQuestion(explicitClarificationOption.resolveQuery, data, formatCurrency);
    const includeAdvice = shouldShowAdvice(explicitClarificationOption.resolveQuery, rawRes);
    const res: FarmAdvisorQuestionResult = {
      ...rawRes,
      recommendation: includeAdvice ? rawRes.recommendation : undefined,
    };
    const domain = inferDomainKey(res);
    const nextCtx: AdvisorConversationContext = {
      activeDomain: domain,
      activeDateHint: extractDateHint(explicitClarificationOption.resolveQuery.toLowerCase()) || currentContext.activeDateHint,
      lastQuery: explicitClarificationOption.resolveQuery,
      lastAdviceText: rawRes.recommendation,
      ...(explicitClarificationOption.entityType === 'animal'
        ? {
            activeGoatTag: explicitClarificationOption.entityValue,
            activeGoatLabel: explicitClarificationOption.label,
          }
        : {
            activeStaffName: explicitClarificationOption.entityValue,
            activeStaffRole: explicitClarificationOption.sublabel,
          }),
    };
    const { replies, offeredQuery } = buildQuickReplies(res, nextCtx);
    nextCtx.lastOfferedQuery = offeredQuery;
    return {
      advisorMessage: {
        id: makeId(),
        role: 'advisor',
        text: buildNaturalResponseText(res),
        timestamp: now,
        result: res,
        quickReplies: replies,
      },
      nextContext: nextCtx,
      openInsightsTab: res.insightsAction?.autoOpen ? res.insightsAction.tab : undefined,
    };
  }

  // 2. If there is a pending clarification and the user typed a choice (e.g. "1", "G-017", "John Mwangi")
  if (currentContext.pendingClarification) {
    const qClean = normalizedInput.toLowerCase();
    const numChoice = qClean.match(/^#?(\d+)$/);
    let matchedOpt: ClarificationOption | undefined;
    if (numChoice) {
      const idx = parseInt(numChoice[1], 10) - 1;
      if (idx >= 0 && idx < currentContext.pendingClarification.options.length) {
        matchedOpt = currentContext.pendingClarification.options[idx];
      }
    }
    if (!matchedOpt) {
      matchedOpt = currentContext.pendingClarification.options.find(
        opt =>
          opt.entityValue.toLowerCase() === qClean ||
          opt.label.toLowerCase().includes(qClean) ||
          qClean.includes(opt.entityValue.toLowerCase())
      );
    }
    if (matchedOpt) {
      return runConversationalAdvisorTurn(rawUserText, currentContext, data, formatCurrency, matchedOpt);
    }
  }

  // 3. Resolve follow-ups against invisible conversation state
  const { effectiveQuery, keepEntityContext, isAdviceFollowUp } = resolveFollowUpQuery(normalizedInput, currentContext);

  // If the user simply asked "Any advice?" after an answer that already computed advice, give it directly
  if (isAdviceFollowUp && currentContext.lastAdviceText && currentContext.activeDomain !== 'general') {
    return {
      advisorMessage: {
        id: makeId(),
        role: 'advisor',
        text: currentContext.lastAdviceText,
        timestamp: now,
      },
      nextContext: currentContext,
    };
  }

  // 4. Check for multi-match ambiguity (animals or staff) before answering
  const ambiguousAnimals = findAllMatchingAnimals(effectiveQuery, data);
  if (ambiguousAnimals.length > 1) {
    const options: ClarificationOption[] = ambiguousAnimals.slice(0, 6).map(a => ({
      id: `clar-a-${a.source}-${a.tag}`,
      label: `${a.tag}${a.name ? ` (${a.name})` : ''}`,
      sublabel: `${a.breed} · ${a.gender} · ${a.status} (${a.source})`,
      resolveQuery: /\b(health|milk|breed|breeding|quarantine|task)\b/i.test(effectiveQuery)
        ? `${effectiveQuery.replace(/\b[A-Za-z]{0,2}-?\d{1,4}\b/, a.tag)}`
        : `Check animal ${a.tag}`,
      entityType: 'animal',
      entityValue: a.tag,
    }));
    const prompt = `I found ${ambiguousAnimals.length} animals matching "${workingUserText}". Which one are you asking about?`;
    return {
      advisorMessage: {
        id: makeId(),
        role: 'advisor',
        text: prompt,
        timestamp: now,
        clarification: { prompt, options },
      },
      nextContext: {
        ...currentContext,
        pendingClarification: {
          originalQuery: effectiveQuery,
          kind: 'animal',
          options,
        },
      },
    };
  }

  const ambiguousWorkers = findAllMatchingWorkers(effectiveQuery, data);
  if (ambiguousWorkers.length > 1) {
    const options: ClarificationOption[] = ambiguousWorkers.slice(0, 6).map(w => ({
      id: `clar-w-${w.name}`,
      label: w.name,
      sublabel: w.role,
      resolveQuery: /\b(miss|missed|task|report)\b/i.test(effectiveQuery)
        ? `${effectiveQuery} (${w.name})`
        : `Check staff ${w.name}`,
      entityType: 'staff',
      entityValue: w.name,
    }));
    const prompt = `I found ${ambiguousWorkers.length} team members matching that name. Which one did you mean?`;
    return {
      advisorMessage: {
        id: makeId(),
        role: 'advisor',
        text: prompt,
        timestamp: now,
        clarification: { prompt, options },
      },
      nextContext: {
        ...currentContext,
        pendingClarification: {
          originalQuery: effectiveQuery,
          kind: 'staff',
          options,
        },
      },
    };
  }

  // 5. Run deterministic query engine + apply selective advice gating
  const rawRes = runFarmAdvisorQuestion(effectiveQuery, data, formatCurrency);
  const includeAdvice = Boolean(isAdviceFollowUp) || shouldShowAdvice(normalizedInput, rawRes);
  const res: FarmAdvisorQuestionResult = {
    ...rawRes,
    recommendation: includeAdvice ? rawRes.recommendation : undefined,
  };
  const domain = inferDomainKey(res);
  const detectedDateHint = extractDateHint(effectiveQuery.toLowerCase());

  // 6. Compute updated invisible conversation context (clearing stale entities on topic switch)
  const nextCtx: AdvisorConversationContext = {
    activeDomain: domain,
    activeDateHint: detectedDateHint || (keepEntityContext ? currentContext.activeDateHint : undefined),
    lastQuery: effectiveQuery,
    lastAdviceText: rawRes.recommendation,
  };

  if (res.animalDossier) {
    nextCtx.activeGoatTag = res.animalDossier.tag;
    nextCtx.activeGoatLabel = res.animalDossier.name
      ? `${res.animalDossier.tag} (${res.animalDossier.name})`
      : res.animalDossier.tag;
  } else if (keepEntityContext && currentContext.activeGoatTag && ['health', 'milk', 'kidding', 'quarantine', 'tasks'].includes(domain)) {
    nextCtx.activeGoatTag = currentContext.activeGoatTag;
    nextCtx.activeGoatLabel = currentContext.activeGoatLabel;
  } else if (res.appliedFilters.filters.some(f => f.startsWith('Goat = ') || f.startsWith('Doe = ') || f.startsWith('Tag = '))) {
    const tagFilter = res.appliedFilters.filters.find(f => f.startsWith('Goat = ') || f.startsWith('Doe = ') || f.startsWith('Tag = '));
    const extracted = tagFilter?.split('=')[1]?.trim();
    if (extracted) {
      nextCtx.activeGoatTag = extracted;
      nextCtx.activeGoatLabel = extracted;
    }
  }

  if (res.staffDossier) {
    nextCtx.activeStaffName = res.staffDossier.name;
    nextCtx.activeStaffRole = res.staffDossier.role;
  } else if (keepEntityContext && currentContext.activeStaffName && ['staff', 'tasks'].includes(domain)) {
    nextCtx.activeStaffName = currentContext.activeStaffName;
    nextCtx.activeStaffRole = currentContext.activeStaffRole;
  } else if (res.appliedFilters.filters.some(f => f.startsWith('Assignee = ') || f.startsWith('Reporter = ') || f.startsWith('Person = '))) {
    const staffFilter = res.appliedFilters.filters.find(
      f => f.startsWith('Assignee = ') || f.startsWith('Reporter = ') || f.startsWith('Person = ')
    );
    const extracted = staffFilter?.split('=')[1]?.split('(')[0]?.trim();
    if (extracted) {
      nextCtx.activeStaffName = extracted;
    }
  }

  const { replies, offeredQuery } = buildQuickReplies(res, nextCtx);
  nextCtx.lastOfferedQuery = offeredQuery;

  return {
    advisorMessage: {
      id: makeId(),
      role: 'advisor',
      text: buildNaturalResponseText(res, greetingPrefix),
      timestamp: now,
      result: res,
      quickReplies: replies,
    },
    nextContext: nextCtx,
    openInsightsTab: res.insightsAction?.autoOpen ? res.insightsAction.tab : undefined,
  };
}
