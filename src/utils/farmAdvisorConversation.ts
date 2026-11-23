import { FarmAdvisorDataset } from './farmAdvisorEngine';
import {
  FarmAdvisorQuestionResult,
  findAllMatchingAnimals,
  findAllMatchingWorkers,
  runFarmAdvisorQuestion,
} from './farmAdvisorQuestion';

export type AdvisorDomainKey =
  | 'kidding'
  | 'milk'
  | 'tasks'
  | 'expenses'
  | 'sales'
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
  lastOfferedQuery?: string;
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

function extractDateHint(qLower: string): string | undefined {
  if (/\btoday\b/.test(qLower)) return 'today';
  if (/\byesterday\b/.test(qLower)) return 'yesterday';
  if (/\bthis week\b/.test(qLower)) return 'this week';
  if (/\blast week\b/.test(qLower)) return 'last week';
  if (/\bthis month\b/.test(qLower)) return 'this month';
  if (/\blast month\b/.test(qLower)) return 'last month';
  if (/\bthis year\b/.test(qLower)) return 'this year';
  const lastN = qLower.match(/\b(?:last|past)\s+(\d+)\s*days?\b/);
  if (lastN) return `last ${lastN[1]} days`;
  const nextN = qLower.match(/\bnext\s+(\d+)\s*days?\b/);
  if (nextN) return `next ${nextN[1]} days`;
  return undefined;
}

function inferDomainKey(res: FarmAdvisorQuestionResult): AdvisorDomainKey {
  const d = (res.appliedFilters.domain || '').toLowerCase();
  if (d.includes('insight')) return 'insights';
  if (d.includes('animal')) return 'animal';
  if (d.includes('staff performance') || d.includes('farm staff')) return 'staff';
  if (d.includes('breeding') || d.includes('kidding')) return 'kidding';
  if (d.includes('milk')) return 'milk';
  if (d.includes('task')) return 'tasks';
  if (d.includes('expense')) return 'expenses';
  if (d.includes('sale')) return 'sales';
  if (d.includes('inventory') || d.includes('stock')) return 'stock';
  if (d.includes('health')) return 'health';
  if (d.includes('vaccin')) return 'vaccinations';
  if (d.includes('quarantine')) return 'quarantine';
  if (d.includes('mortality')) return 'mortality';
  if (d.includes('equipment')) return 'equipment';
  if (d.includes('supplier')) return 'suppliers';
  if (d.includes('nursery')) return 'nursery';
  if (d.includes('staff & vet reports')) return 'staff';
  if (d.includes('herd')) return 'herd';
  return 'general';
}

function buildNaturalResponseText(res: FarmAdvisorQuestionResult): string {
  if (res.conversationalText) return res.conversationalText;

  const domain = (res.appliedFilters.domain || '').toLowerCase();
  const count = res.appliedFilters.matchedCount;

  if (domain.includes('animal') && !res.animalDossier && count === 0) {
    return `I couldn't find a goat matching that identifier. Would you like to search by ear tag, breed, or group?`;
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
    return parts.join(' ');
  }
  if (domain.includes('staff performance') && res.staffDossier) {
    const s = res.staffDossier;
    return `${s.name} (${s.role}) has ${count} ${count === 1 ? 'record' : 'records'} on file, including ${s.tasksCompleted} of ${s.tasksAssigned} assigned tasks completed${
      s.tasksOverdue > 0 ? ` (${s.tasksOverdue} overdue)` : ''
    } and ${s.reportsSubmitted} daily ${s.reportsSubmitted === 1 ? 'report' : 'reports'}.`;
  }
  if (domain.includes('breeding') || domain.includes('kidding')) {
    if (count === 0) {
      return `No does are expected to kid in this window based on your saved breeding records.`;
    }
    return `I found ${count} doe${count === 1 ? '' : 's'} due for kidding. ${res.summary}`;
  }
  if (domain.includes('milk')) {
    if (count === 0) {
      return `I didn't find any milking logs for ${res.appliedFilters.dateRangeLabel.toLowerCase()}.`;
    }
    return `${res.headline}. ${res.summary}`;
  }
  if (domain.includes('expense')) {
    if (count === 0) {
      return `No operating expenses were logged for ${res.appliedFilters.dateRangeLabel.toLowerCase()}.`;
    }
    return `Operating expenses came to ${res.metrics[0]?.value || '0'} across ${count} ${count === 1 ? 'entry' : 'entries'} (${res.appliedFilters.dateRangeLabel.toLowerCase()}).`;
  }
  if (domain.includes('sale')) {
    if (count === 0) {
      return `No goat sales were recorded for ${res.appliedFilters.dateRangeLabel.toLowerCase()}.`;
    }
    return `You recorded ${count} goat sale${count === 1 ? '' : 's'} totaling ${res.metrics[0]?.value || '0'} (${res.appliedFilters.dateRangeLabel.toLowerCase()}).`;
  }
  if (domain.includes('herd')) {
    if (count === 0) {
      return `I couldn't find any goats matching that filter. Would you like to view the full active herd?`;
    }
    return `I found ${count} matching goat${count === 1 ? '' : 's'} on the farm (${res.summary}).`;
  }
  if (count === 0) {
    return `I couldn't find any saved records matching "${res.query}". Try asking about upcoming kidding, stock levels, tasks, an ear tag, or a staff member.`;
  }
  return `${res.headline}. ${res.summary}`;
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
    if (domain !== 'health') replies.push({ label: 'View health history', query: `Health records for ${tag}` });
    if (domain !== 'kidding') replies.push({ label: 'Show breeding records', query: `Breeding records for ${tag}` });
    if (domain !== 'milk') replies.push({ label: 'Milk output this week', query: `How much milk did #${tag} produce this week?` });
    if (domain !== 'quarantine') replies.push({ label: 'Quarantine status', query: `Quarantine for ${tag}` });
    if (domain !== 'animal') replies.push({ label: `Full report for ${tag}`, query: `Check animal ${tag}` });
    return { replies: replies.slice(0, 4) };
  }

  if (staff && (domain === 'staff' || domain === 'tasks')) {
    const replies: QuickReplyOption[] = [
      { label: 'Open tasks', query: `Open tasks for ${staff}` },
      { label: 'Activity logs', query: `Activity logs for ${staff}` },
      { label: 'Missed tasks', query: `What tasks did ${staff} miss?` },
      { label: `Full summary for ${staff}`, query: `Check staff ${staff}` },
    ];
    return { replies: replies.slice(0, 4), offeredQuery: `Open tasks for ${staff}` };
  }

  if (domain === 'stock') {
    const hasGrouped = Boolean(res.groupedRows && res.groupedRows.length > 0);
    const isMovementView = (res.appliedFilters.domain || '').toLowerCase().includes('movement');
    const replies: QuickReplyOption[] = [];
    if (!isMovementView) {
      replies.push({ label: 'Stock movements', query: 'Show stock movements' });
    } else {
      replies.push({ label: 'Current stock levels', query: 'What is my current stock level?' });
    }
    if (!hasGrouped && !isMovementView) {
      replies.push({ label: 'Breakdown by category', query: 'Stock breakdown by category' });
    }
    replies.push({ label: 'Medical stock', query: 'Medical stock' });
    replies.push({ label: 'Low & empty stock', query: 'Low stock items' });
    replies.push({ label: 'Open Reorder Draft', query: 'Open reorder draft', openInsightsTab: 'stock' });
    return {
      replies: replies.slice(0, 4),
      offeredQuery: !isMovementView ? 'Stock breakdown by category' : 'What is my current stock level?',
    };
  }

  if (domain === 'tasks') {
    const replies: QuickReplyOption[] = [
      { label: 'Open today tasks', query: 'Open today tasks' },
      { label: 'Show tasks for today', query: 'Show tasks for today' },
      { label: 'Activity logs today', query: 'Activity logs today' },
      { label: 'Which tasks are overdue?', query: 'Which tasks are overdue?' },
    ];
    return {
      replies: replies.slice(0, 4),
      offeredQuery: 'Open today tasks',
    };
  }

  if (domain === 'kidding') {
    return {
      replies: [
        { label: 'Pregnant animals', query: 'Pregnant animals' },
        { label: 'Kids in nursery', query: 'Show nursing kids' },
        { label: 'All animal statuses', query: 'All animal statuses' },
        { label: '7-Day Farm Plan', query: '7-day plan', openInsightsTab: 'plan' },
      ],
    };
  }

  if (domain === 'expenses') {
    return {
      replies: [
        { label: 'Compare last month', query: 'Expenses by category last month' },
        { label: 'Feed expenses this month', query: 'Feed expenses this month' },
        { label: 'Sold animals', query: 'Sold animals' },
        { label: 'Finances & Costs Insights', query: 'Finances insights', openInsightsTab: 'finances' },
      ],
      offeredQuery: 'Expenses by category last month',
    };
  }

  if (domain === 'sales') {
    return {
      replies: [
        { label: 'Sales last month', query: 'Sales last month' },
        { label: 'All animal statuses', query: 'All animal statuses' },
        { label: 'Expenses this month', query: 'Expenses by category this month' },
        { label: 'Finances & Costs Insights', query: 'Finances insights', openInsightsTab: 'finances' },
      ],
    };
  }

  if (domain === 'milk') {
    return {
      replies: [
        { label: 'Milk by goat this week', query: 'Milk by goat this week' },
        { label: 'Milk last week', query: 'Milk by goat last week' },
        { label: 'Check milk drops', query: 'Milk drops', openInsightsTab: 'herd' },
      ],
      offeredQuery: 'Milk by goat last week',
    };
  }

  if (domain === 'quarantine' || domain === 'health' || domain === 'mortality') {
    const replies: QuickReplyOption[] = [];
    if (domain !== 'quarantine') replies.push({ label: 'Animals on quarantine', query: 'Animals on quarantine' });
    if (domain !== 'health') replies.push({ label: 'Under treatment', query: 'Animals under treatment' });
    if (domain !== 'mortality') replies.push({ label: 'Dead animals', query: 'Dead animals' });
    replies.push({ label: 'All animal statuses', query: 'All animal statuses' });
    replies.push({ label: 'Active animals', query: 'Active animals' });
    return {
      replies: replies.slice(0, 4),
      offeredQuery: 'All animal statuses',
    };
  }

  if (domain === 'herd') {
    const isWeightAge = (res.appliedFilters.domain || '').toLowerCase().includes('weight');
    if (isWeightAge) {
      return {
        replies: [
          { label: 'Animals 30 kg+', query: 'Animals with weight of 30 kg and above' },
          { label: 'Animals 20 kg+', query: 'Animals with weight of 20 kg and above' },
          { label: 'Kids 10 kg+', query: 'Kids above 10 kg' },
          { label: 'All animal statuses', query: 'All animal statuses' },
        ],
        offeredQuery: 'All animal statuses',
      };
    }
    return {
      replies: [
        { label: 'All animal statuses', query: 'All animal statuses' },
        { label: 'Animals 30 kg+', query: 'Animals with weight of 30 kg and above' },
        { label: 'Animals on quarantine', query: 'Animals on quarantine' },
        { label: 'Under treatment', query: 'Animals under treatment' },
      ],
      offeredQuery: 'All animal statuses',
    };
  }

  return {
    replies: [
      { label: 'All animal statuses', query: 'All animal statuses' },
      { label: 'Upcoming kidding?', query: 'Upcoming kidding?' },
      { label: 'What is my current stock level?', query: 'What is my current stock level?' },
      { label: 'Show tasks for today', query: 'Show tasks for today' },
    ],
  };
}

/**
 * Rewrites short contextual follow-up queries using the conversation state,
 * while preventing stale context from leaking when the user clearly switches topics.
 */
function resolveFollowUpQuery(
  rawQuery: string,
  ctx: AdvisorConversationContext
): { effectiveQuery: string; keepEntityContext: boolean } {
  const q = rawQuery.trim();
  const qLower = q.toLowerCase();

  // 1. Direct "yes" / "sure" / "ok" accepting the Advisor's offered follow-up
  if (/^(yes|yeah|yep|sure|ok|okay|please|go ahead|show me|yes please)[.!]?$/.test(qLower) && ctx.lastOfferedQuery) {
    return { effectiveQuery: ctx.lastOfferedQuery, keepEntityContext: true };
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
      /\b(upcoming kidding|current stock|stock level|stocks|medical stock|low stock|stock\s+movements?|inventory\s+movements?|stock\s+usage|movement\s+logs?|expenses by category|tasks for today|today'?s tasks|today'?s activities|open\s+today'?s?\s+tasks?|open\s+tasks?|pending\s+tasks?|daily\s+tasks?|activity\s+logs?|today\s+activity|staff\s+activities|vet\s+activities|which tasks are overdue|farm insights|7[\s-]?day plan|all goats|total sales|all\s+status(?:es)?|animal\s+status(?:es)?|animals\s+by\s+status|herd\s+status|animals?\s+on\s+quarantine|on\s+quarantine|under\s+treatment|active\s+animals?|healthy\s+animals?|sold\s+animals?|dead\s+animals?|animals?\s+dead|deceased\s+animals?|pregnant\s+animals?|culled\s+animals?|awaiting\s+vet|heaviest|lightest|oldest|youngest|older\s+than|younger\s+than)\b/.test(
        qLower
      ) ||
      (/\b(weight|weighing|kg|kgs|kilos?|years?|months?|weeks?)\b/.test(qLower) &&
        /\b(animals?|goats?|kids?|adults?|pregnant|does?|bucks?|above|below|over|under|between)\b/.test(qLower)));
  if (explicitNewTopic) {
    return { effectiveQuery: q, keepEntityContext: false };
  }

  // 3. Animal follow-up resolution when discussing a specific goat
  if (ctx.activeGoatTag) {
    const mentionsDifferentAnimal = /#[A-Za-z0-9-]+|\b[A-Za-z]{1,3}-?\d{2,5}\b/.test(q);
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
      if (/\b(breed|breeding|pregnan|kidding|due|mate|mating|deliver)\b/.test(qLower) && (hasPronoun || q.split(/\s+/).length <= 6)) {
        return { effectiveQuery: `Breeding records for ${ctx.activeGoatTag}`, keepEntityContext: true };
      }
      if (/\b(quarantine|isolat)\b/.test(qLower) && (hasPronoun || q.split(/\s+/).length <= 5)) {
        return { effectiveQuery: `Quarantine for ${ctx.activeGoatTag}`, keepEntityContext: true };
      }
      if (/\b(task|tasks|chore|todo|overdue)\b/.test(qLower) && (hasPronoun || q.split(/\s+/).length <= 4) && !/\b(today|open|pending|staff|vet)\b/.test(qLower)) {
        return { effectiveQuery: `Tasks for ${ctx.activeGoatTag}`, keepEntityContext: true };
      }
      // Pure time-window shift while looking at goat's milk (e.g. "What about last week?")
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

  // 5. Domain follow-ups (breakdown, assignee, date switch)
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
  }

  if (ctx.activeDomain === 'tasks') {
    if (/\b(who|assigned|assignee|by staff|by role|by person)\b/.test(qLower) && q.split(/\s+/).length <= 7) {
      return { effectiveQuery: 'Overdue tasks by staff', keepEntityContext: true };
    }
  }

  if (ctx.activeDomain === 'expenses') {
    const newDate = extractDateHint(qLower);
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

  if (ctx.activeDomain === 'sales') {
    const newDate = extractDateHint(qLower);
    if (newDate && q.split(/\s+/).length <= 5) {
      return { effectiveQuery: `Sales ${newDate}`, keepEntityContext: true };
    }
  }

  if (ctx.activeDomain === 'milk' && !ctx.activeGoatTag) {
    const newDate = extractDateHint(qLower);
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

  // 1. If the user clicked a clarification option button, execute its exact resolved query
  if (explicitClarificationOption) {
    const res = runFarmAdvisorQuestion(explicitClarificationOption.resolveQuery, data, formatCurrency);
    const domain = inferDomainKey(res);
    const nextCtx: AdvisorConversationContext = {
      activeDomain: domain,
      activeDateHint: extractDateHint(explicitClarificationOption.resolveQuery.toLowerCase()) || currentContext.activeDateHint,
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
        resolvedQuery: explicitClarificationOption.resolveQuery,
        result: res,
        quickReplies: replies,
      },
      nextContext: nextCtx,
      openInsightsTab: res.insightsAction?.autoOpen ? res.insightsAction.tab : undefined,
    };
  }

  // 2. If there is a pending clarification and the user typed a choice (e.g. "1", "G-017", "John Mwangi")
  if (currentContext.pendingClarification) {
    const qClean = rawUserText.trim().toLowerCase();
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

  // 3. Resolve follow-ups against conversation state
  const { effectiveQuery, keepEntityContext } = resolveFollowUpQuery(rawUserText, currentContext);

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
    const prompt = `I found ${ambiguousAnimals.length} animals matching "${rawUserText.trim()}". Which one are you asking about?`;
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

  // 5. Run deterministic query engine
  const res = runFarmAdvisorQuestion(effectiveQuery, data, formatCurrency);
  const domain = inferDomainKey(res);
  const detectedDateHint = extractDateHint(effectiveQuery.toLowerCase());

  // 6. Compute updated conversation context (clearing stale entities on topic switch)
  const nextCtx: AdvisorConversationContext = {
    activeDomain: domain,
    activeDateHint: detectedDateHint || (keepEntityContext ? currentContext.activeDateHint : undefined),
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
      text: buildNaturalResponseText(res),
      timestamp: now,
      resolvedQuery: effectiveQuery !== rawUserText.trim() ? effectiveQuery : undefined,
      result: res,
      quickReplies: replies,
    },
    nextContext: nextCtx,
    openInsightsTab: res.insightsAction?.autoOpen ? res.insightsAction.tab : undefined,
  };
}
