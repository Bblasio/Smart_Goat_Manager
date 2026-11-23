import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFarm } from '../context/FarmContext';
import { useUnits } from '../context/UnitsContext';
import { useToast } from '../context/ToastContext';
import { AppView, GoatRecord } from '../types';
import {
  AdvisorLinkedFollowUp,
  AdvisorPeriodDays,
  AdvisorTaskDraft,
  buildFarmAdvisorReport,
  FarmAdvisorDataset,
  normalizeTag,
} from '../utils/farmAdvisorEngine';
import { buildExampleQuestions } from '../utils/farmAdvisorQuestion';
import {
  AdvisorMessage,
  AdvisorThread,
  ClarificationOption,
  createEmptyThread,
  loadAdvisorThreads,
  QuickReplyOption,
  runConversationalAdvisorTurn,
  saveAdvisorThreads,
} from '../utils/farmAdvisorConversation';
import { OwnerExportMenu } from './OwnerExportMenu';
import { exportBrandedSectionPDF } from '../utils/pdfExport';
import { downloadBrandedExcel } from '../utils/excelExport';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Droplets,
  FileWarning,
  HeartPulse,
  History,
  Lightbulb,
  MessageSquarePlus,
  Package,
  Plus,
  Search,
  Send,
  ShoppingCart,
  Stethoscope,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
  Wrench,
  X,
} from 'lucide-react';

interface FarmAdvisorViewProps {
  onNavigate?: (tab: AppView, subTab?: string) => void;
  onSelectGoatRecord?: (goat: GoatRecord) => void;
}

type AdvisorTab = 'attention' | 'plan' | 'herd' | 'stock' | 'finances' | 'team';

export const FarmAdvisorView: React.FC<FarmAdvisorViewProps> = () => {
  const {
    activeRole,
    farmName,
    user,
    goats,
    breeding,
    health,
    sales,
    expenses,
    workers,
    milk,
    feeds,
    fodder,
    medications,
    machinery,
    farmInputs,
    stockMovements,
    kidGrowthRecords,
    mortalities,
    activities,
    quarantineRecords,
    farmTasks,
    vaccinationEvents,
    suppliers,
    supplyTransactions,
    dailyReports,
    addFarmTask,
    acknowledgeDailyReport,
  } = useFarm();

  const { formatCurrency } = useUnits();
  const { showToast } = useToast();

  const ownerStorageKey = user?.uid || user?.email || farmName || 'owner';

  const [periodDays, setPeriodDays] = useState<AdvisorPeriodDays>(30);
  const [leadTimeDays, setLeadTimeDays] = useState<number>(5);
  const [showInsights, setShowInsights] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<AdvisorTab>('attention');

  // Conversational chat & history state
  const [queryText, setQueryText] = useState('');
  const [threads, setThreads] = useState<AdvisorThread[]>(() => loadAdvisorThreads(ownerStorageKey));
  const [activeThread, setActiveThread] = useState<AdvisorThread>(() => createEmptyThread());
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [expandedMessageIds, setExpandedMessageIds] = useState<Record<string, boolean>>({});
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Expanded underlying records state (Farm Insights)
  const [expandedFindingIds, setExpandedFindingIds] = useState<Record<string, boolean>>({});
  const [expandedIllnessTags, setExpandedIllnessTags] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setThreads(loadAdvisorThreads(ownerStorageKey));
  }, [ownerStorageKey]);

  useEffect(() => {
    if (!showInsights && activeThread.messages.length > 0) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeThread.messages.length, showInsights]);

  // Custom editable reorder quantities keyed by stock item id
  const [customReorderQtys, setCustomReorderQtys] = useState<Record<string, number>>({});

  // Draft Task Modal state
  const [draftModal, setDraftModal] = useState<{
    findingKey: string;
    title: string;
    description: string;
    dueDate: string;
    category: AdvisorTaskDraft['category'];
    assignedRole: 'Staff' | 'Vet' | 'All';
    assignedName: string;
    goatId: string;
    urgency: AdvisorTaskDraft['urgency'];
  } | null>(null);
  const [savingTask, setSavingTask] = useState(false);

  const dataset: FarmAdvisorDataset = useMemo(
    () => ({
      goats,
      breeding,
      health,
      sales,
      expenses,
      workers,
      milk,
      feeds,
      fodder,
      medications,
      machinery,
      farmInputs,
      stockMovements,
      kidGrowthRecords,
      mortalities,
      activities,
      quarantineRecords,
      farmTasks,
      vaccinationEvents,
      suppliers,
      supplyTransactions,
      dailyReports,
      ownerName: user?.owner_name,
    }),
    [
      goats,
      breeding,
      health,
      sales,
      expenses,
      workers,
      milk,
      feeds,
      fodder,
      medications,
      machinery,
      farmInputs,
      stockMovements,
      kidGrowthRecords,
      mortalities,
      activities,
      quarantineRecords,
      farmTasks,
      vaccinationEvents,
      suppliers,
      supplyTransactions,
      dailyReports,
      user?.owner_name,
    ]
  );

  const report = useMemo(
    () => buildFarmAdvisorReport(dataset, periodDays, leadTimeDays),
    [dataset, periodDays, leadTimeDays]
  );

  const exampleQuestions = useMemo(() => buildExampleQuestions(dataset), [dataset]);

  const goatByTag = useMemo(() => {
    const map = new Map<string, GoatRecord>();
    goats.forEach(g => {
      const t = normalizeTag(g.tag_number);
      if (t) map.set(t, g);
    });
    return map;
  }, [goats]);

  if (activeRole !== 'Owner') {
    return null;
  }

  const inspectAnimalInAdvisor = (tag?: string) => {
    if (!tag) return;
    const clean = normalizeTag(tag);
    if (!clean) return;
    runLookup(`Check animal ${clean}`);
  };

  const openDraftTaskModal = (draft: AdvisorTaskDraft, defaultAssigneeName?: string) => {
    setDraftModal({
      findingKey: draft.findingKey,
      title: draft.title,
      description: draft.description,
      dueDate: draft.due_date || report.todayStr,
      category: draft.category || 'routine',
      assignedRole: draft.assigned_to_role || 'Staff',
      assignedName: defaultAssigneeName || '',
      goatId: draft.goat_id || '',
      urgency: draft.urgency || 'normal',
    });
  };

  const handleSaveDraftTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftModal || !draftModal.title.trim()) return;
    setSavingTask(true);
    try {
      await addFarmTask({
        title: draftModal.title.trim(),
        description: draftModal.description.trim() || undefined,
        category: draftModal.category,
        due_date: draftModal.dueDate,
        assigned_to_role: draftModal.assignedRole,
        assigned_to_name: draftModal.assignedName.trim() || undefined,
        goat_id: draftModal.goatId.trim() || undefined,
        tag: draftModal.goatId.trim() || undefined,
        urgency: draftModal.urgency,
        is_important: draftModal.urgency === 'urgent' || draftModal.urgency === 'high',
        is_completed: false,
        advisor_finding_key: draftModal.findingKey,
      });
      showToast('Task saved to Daily Tasks.', 'success');
      setDraftModal(null);
    } catch (err: any) {
      showToast(err?.message || 'Could not save task.', 'error');
    } finally {
      setSavingTask(false);
    }
  };

  const handleAcknowledgeReport = async (reportId: string) => {
    try {
      await acknowledgeDailyReport(reportId);
      showToast('Daily report acknowledged.', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to acknowledge report.', 'error');
    }
  };

  const persistThreadUpdate = (updatedThread: AdvisorThread) => {
    setActiveThread(updatedThread);
    if (updatedThread.messages.length === 0) return;
    setThreads(prev => {
      const next = [updatedThread, ...prev.filter(t => t.id !== updatedThread.id)].slice(0, 20);
      saveAdvisorThreads(next, ownerStorageKey);
      return next;
    });
  };

  const runLookup = (q: string, clarificationOption?: ClarificationOption, displayLabel?: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;

    const userText = displayLabel || trimmed;
    const now = new Date().toISOString();
    const userMsg: AdvisorMessage = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: userText,
      timestamp: now,
    };

    const turn = runConversationalAdvisorTurn(
      trimmed,
      activeThread.context,
      dataset,
      formatCurrency,
      clarificationOption
    );

    const updatedThread: AdvisorThread = {
      ...activeThread,
      title:
        activeThread.messages.length === 0
          ? userText.length > 52
            ? `${userText.slice(0, 52)}...`
            : userText
          : activeThread.title,
      updatedAt: now,
      context: turn.nextContext,
      messages: [...activeThread.messages, userMsg, turn.advisorMessage],
    };

    persistThreadUpdate(updatedThread);
    setQueryText('');
    setShowHistory(false);

    if (turn.openInsightsTab) {
      setActiveTab(turn.openInsightsTab);
      setShowInsights(true);
    } else {
      setShowInsights(false);
    }
  };

  const handleQuickReplyClick = (opt: QuickReplyOption) => {
    if (opt.openInsightsTab) {
      setActiveTab(opt.openInsightsTab);
      setShowInsights(true);
      return;
    }
    runLookup(opt.query, undefined, opt.label);
  };

  const handleStartNewChat = () => {
    setActiveThread(createEmptyThread());
    setQueryText('');
    setShowHistory(false);
    setShowInsights(false);
  };

  const handleReopenThread = (thread: AdvisorThread) => {
    setActiveThread(thread);
    setShowHistory(false);
    setShowInsights(false);
  };

  const handleDeleteThread = (threadId: string) => {
    setThreads(prev => {
      const next = prev.filter(t => t.id !== threadId);
      saveAdvisorThreads(next, ownerStorageKey);
      return next;
    });
    if (activeThread.id === threadId) {
      setActiveThread(createEmptyThread());
    }
  };

  const handleClearContext = () => {
    persistThreadUpdate({
      ...activeThread,
      context: {},
    });
  };

  const handleCreateFullReorderTask = () => {
    if (report.reorderDraft.length === 0) return;
    const lines = report.reorderDraft.map(item => {
      const qty = customReorderQtys[item.id] ?? item.recommendedReorderQty;
      const supplierPart = item.supplierName ? ` (${item.supplierName})` : '';
      const byPart = item.orderByDate ? ` by ${item.orderByDate}` : '';
      return `${item.itemName}: ${qty} ${item.unit}${byPart}${supplierPart}`;
    });
    openDraftTaskModal({
      findingKey: `reorder-batch-${report.todayStr}`,
      title: `Place stock reorder (${report.reorderDraft.length} items)`,
      description: `Draft reorder list:\n${lines.join('\n')}`,
      category: 'feeding',
      due_date: report.reorderDraft[0]?.orderByDate || report.todayStr,
      assigned_to_role: 'Staff',
      urgency: report.reorderDraft.some(i => i.status === 'Empty') ? 'urgent' : 'high',
    });
  };

  const renderFollowUpBadge = (followUp?: AdvisorLinkedFollowUp) => {
    if (!followUp) return null;
    const tone =
      followUp.status === 'Done'
        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
        : followUp.status === 'Overdue'
        ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
        : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';

    return (
      <div className={`mt-2 px-2.5 py-1.5 rounded-lg border text-xs flex flex-wrap items-center gap-x-3 gap-y-1 ${tone}`}>
        <span className="font-semibold">
          Follow-up: {followUp.status}
        </span>
        <span>Owner: {followUp.ownerLabel}</span>
        <span>Due: {followUp.dueDate}</span>
        {followUp.outcomeText && <span className="truncate max-w-md">Outcome: {followUp.outcomeText}</span>}
      </div>
    );
  };

  const severityClasses = (sev: 'critical' | 'warning' | 'info' | 'normal') => {
    if (sev === 'critical')
      return 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800';
    if (sev === 'warning')
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
    return 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700';
  };

  const handleExportPDF = async () => {
    const ok = await exportBrandedSectionPDF({
      title: 'FARM ADVISOR SUMMARY',
      subtitle: `Period: ${report.periodStart} to ${report.periodEnd} (${report.periodDays} days)`,
      farmName: user?.farm_name || farmName || 'Lula Farm',
      userEmail: user?.email || '',
      farmLocation: user?.location || '',
      farmLogo: user?.logo_url,
      filename: `farm_advisor_${report.todayStr}`,
      kpis: [
        { label: 'Needs Attention', value: String(report.needsAttention.length) },
        { label: '7-Day Actions', value: String(report.sevenDayPlan.length) },
        { label: 'Reorder Items', value: String(report.reorderDraft.length) },
        { label: 'Record Gaps', value: String(report.recordGaps.length) },
      ],
      sections: [
        {
          sectionTitle: 'Needs Attention',
          headers: ['SEVERITY', 'CATEGORY', 'FINDING', 'DETAILS'],
          rows:
            report.needsAttention.length > 0
              ? report.needsAttention.map(f => [f.severity.toUpperCase(), f.category, f.title, f.summary])
              : [['—', '—', 'No open alerts', 'All checks clear']],
        },
        {
          sectionTitle: '7-Day Farm Plan',
          headers: ['DATE', 'TYPE', 'PRIORITY', 'ACTION', 'DETAILS'],
          rows:
            report.sevenDayPlan.length > 0
              ? report.sevenDayPlan.map(p => [p.date, p.type, p.priority.toUpperCase(), p.title, p.detail])
              : [['—', '—', '—', 'No scheduled items in next 7 days', '']],
        },
        {
          sectionTitle: 'Stock Reorder Draft',
          headers: ['ITEM', 'CATEGORY', 'ON HAND', 'DAYS LEFT', 'REORDER QTY', 'ORDER BY', 'SUPPLIER'],
          rows:
            report.reorderDraft.length > 0
              ? report.reorderDraft.map(s => [
                  s.itemName,
                  s.category,
                  `${s.onHand} ${s.unit}`,
                  s.daysRemaining !== null ? `${s.daysRemaining}d` : '—',
                  `${customReorderQtys[s.id] ?? s.recommendedReorderQty} ${s.unit}`,
                  s.orderByDate || '—',
                  s.supplierName || '—',
                ])
              : [['—', '—', '—', '—', '—', '—', 'No items need reorder']],
        },
      ],
    });
    if (ok) showToast('Exported Farm Advisor report to PDF.', 'success');
  };

  const handleExportExcel = async () => {
    const ok = await downloadBrandedExcel({
      farmName: user?.farm_name || farmName || 'Lula Farm',
      filename: `farm_advisor_${report.todayStr}`,
      sheets: [
        {
          sheetName: 'Needs Attention',
          title: 'Farm Advisor — Needs Attention',
          subtitle: `Period: ${report.periodStart} to ${report.periodEnd}`,
          columns: [
            { header: 'Severity', width: 12, align: 'center' },
            { header: 'Category', width: 14, align: 'left' },
            { header: 'Finding', width: 34, align: 'left', bold: true },
            { header: 'Summary', width: 46, align: 'left' },
            { header: 'Follow-Up Status', width: 22, align: 'center' },
          ],
          rows: report.needsAttention.map(f => [
            f.severity.toUpperCase(),
            f.category,
            f.title,
            f.summary,
            f.followUp ? `${f.followUp.status} (${f.followUp.ownerLabel})` : 'Not Assigned',
          ]),
        },
        {
          sheetName: '7-Day Plan',
          title: 'Seven-Day Farm Plan',
          columns: [
            { header: 'Date', width: 14, align: 'center' },
            { header: 'Type', width: 18, align: 'left' },
            { header: 'Priority', width: 12, align: 'center' },
            { header: 'Action', width: 34, align: 'left', bold: true },
            { header: 'Details', width: 46, align: 'left' },
          ],
          rows: report.sevenDayPlan.map(p => [p.date, p.type, p.priority.toUpperCase(), p.title, p.detail]),
        },
        {
          sheetName: 'Reorder Draft',
          title: 'Actionable Stock Reorder List',
          columns: [
            { header: 'Item', width: 24, align: 'left', bold: true },
            { header: 'Category', width: 14, align: 'left' },
            { header: 'On Hand', width: 14, align: 'right' },
            { header: 'Days Remaining', width: 16, align: 'center' },
            { header: 'On Order', width: 12, align: 'right' },
            { header: 'Reorder Qty', width: 14, align: 'right' },
            { header: 'Order By', width: 14, align: 'center' },
            { header: 'Supplier', width: 22, align: 'left' },
          ],
          rows: report.reorderDraft.map(s => [
            s.itemName,
            s.category,
            `${s.onHand} ${s.unit}`,
            s.daysRemaining !== null ? `${s.daysRemaining}d` : 'N/A',
            `${s.onOrderQty} ${s.unit}`,
            `${customReorderQtys[s.id] ?? s.recommendedReorderQty} ${s.unit}`,
            s.orderByDate || '—',
            s.supplierName || '—',
          ]),
        },
      ],
    });
    if (ok) showToast('Exported Farm Advisor report to Excel (.xlsx).', 'success');
  };

  const totalEstimatedReorderCost = report.reorderDraft.reduce((sum, item) => {
    const qty = customReorderQtys[item.id] ?? item.recommendedReorderQty;
    return sum + (item.unitCost ? qty * item.unitCost : 0);
  }, 0);

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {showInsights && (
            <button
              type="button"
              onClick={() => setShowInsights(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#131F1A] border border-stone-200 dark:border-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Ask</span>
            </button>
          )}
          <h2 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
            Farm Advisor
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Switcher: Ask Advisor vs Farm Insights */}
          <div className="inline-flex items-center bg-white dark:bg-[#131F1A] border border-stone-200 dark:border-stone-800 rounded-xl p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setShowInsights(false)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                !showInsights
                  ? 'bg-[#0F6E56] text-white'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Ask Advisor</span>
            </button>
            <button
              type="button"
              onClick={() => setShowInsights(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                showInsights
                  ? 'bg-[#0F6E56] text-white'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Farm Insights</span>
              {report.needsAttention.length > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-md text-[10px] font-bold font-mono ${
                    showInsights
                      ? 'bg-white/20 text-white'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  {report.needsAttention.length}
                </span>
              )}
            </button>
          </div>

          {!showInsights && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowHistory(prev => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  showHistory
                    ? 'bg-emerald-50 text-[#0F6E56] border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-white dark:bg-[#131F1A] border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>History{threads.length > 0 ? ` (${threads.length})` : ''}</span>
              </button>
              {activeThread.messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleStartNewChat}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#131F1A] border border-stone-200 dark:border-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>New chat</span>
                </button>
              )}
            </div>
          )}

          {showInsights && (
            <>
              <div className="inline-flex items-center bg-white dark:bg-[#131F1A] border border-stone-200 dark:border-stone-800 rounded-xl p-1 text-xs font-semibold">
                {([7, 14, 30, 90] as AdvisorPeriodDays[]).map(d => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setPeriodDays(d)}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      periodDays === d
                        ? 'bg-[#0F6E56] text-white'
                        : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
              <OwnerExportMenu onExportPDF={handleExportPDF} onExportExcel={handleExportExcel} compact />
            </>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* ASK ADVISOR VIEW (CONVERSATIONAL THREAD + CONTEXT + HISTORY)        */}
      {/* =================================================================== */}
      {!showInsights && (
        <div className="space-y-3">
          {/* Saved Conversation History Drawer */}
          {showHistory && (
            <div className="bg-white dark:bg-[#131F1A] border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wide text-stone-600 dark:text-stone-300">
                  Saved Conversations ({threads.length})
                </div>
                <button
                  type="button"
                  onClick={() => setShowHistory(false)}
                  className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                  aria-label="Close history"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {threads.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Your conversations with Farm Advisor will be saved here so you can reopen and continue them anytime.
                </p>
              ) : (
                <div className="divide-y divide-stone-100 dark:divide-stone-800 max-h-60 overflow-y-auto">
                  {threads.map(t => {
                    const isCurrent = t.id === activeThread.id;
                    return (
                      <div
                        key={t.id}
                        className={`py-2 flex items-center justify-between gap-2 text-xs ${
                          isCurrent ? 'bg-emerald-50/50 dark:bg-emerald-950/20 -mx-2 px-2 rounded-lg' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleReopenThread(t)}
                          className="text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <div className="font-semibold text-stone-900 dark:text-white truncate">
                            {t.title}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-stone-400">
                            {Math.ceil(t.messages.length / 2)} turn(s) · {t.updatedAt.slice(0, 10)}
                            {t.context.activeGoatTag ? ` · Goat ${t.context.activeGoatTag}` : ''}
                            {t.context.activeStaffName ? ` · ${t.context.activeStaffName}` : ''}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteThread(t.id)}
                          aria-label="Delete conversation"
                          className="p-1.5 text-stone-400 hover:text-rose-600 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Main Conversational Card */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
            {/* Continuous Message Thread */}
            {activeThread.messages.length > 0 && (
              <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
                {activeThread.messages.map((msg, msgIdx) => {
                  const isLatestAdvisor =
                    msg.role === 'advisor' && msgIdx === activeThread.messages.length - 1;

                  if (msg.role === 'user') {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-[85%] sm:max-w-[75%] px-3.5 py-2.5 rounded-2xl rounded-br-sm bg-[#0F6E56] text-white text-xs sm:text-sm leading-relaxed shadow-xs">
                          {msg.text}
                        </div>
                      </div>
                    );
                  }

                  const res = msg.result;
                  const hasDetails = Boolean(
                    res &&
                      (res.records.length > 0 ||
                        (res.groupedRows && res.groupedRows.length > 0) ||
                        (res.briefing && res.briefing.length > 0) ||
                        res.animalDossier ||
                        res.staffDossier)
                  );
                  const autoExpand = Boolean(
                    res &&
                      ((res.animalDossier || res.staffDossier) ||
                        (res.groupedRows && res.groupedRows.length > 0) ||
                        (res.records.length > 0 && res.records.length <= 3))
                  );
                  const isDetailsOpen =
                    expandedMessageIds[msg.id] !== undefined
                      ? expandedMessageIds[msg.id]
                      : autoExpand;

                  return (
                    <div key={msg.id} className="flex justify-start">
                      <div className="w-full sm:max-w-[94%] rounded-2xl rounded-bl-sm bg-stone-50/90 dark:bg-stone-900/70 border border-stone-200/90 dark:border-stone-800 p-3.5 sm:p-4 space-y-3">
                        {/* Natural Conversational Reply + Primary Actions */}
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div className="space-y-1">
                            <p className="text-xs sm:text-sm font-medium text-stone-900 dark:text-stone-100 leading-relaxed">
                              {msg.text}
                            </p>
                            {msg.resolvedQuery && (
                              <div className="text-[11px] text-stone-500 dark:text-stone-400">
                                Interpreted as: <span className="font-medium text-stone-700 dark:text-stone-300">{msg.resolvedQuery}</span>
                              </div>
                            )}
                          </div>

                          {res && (res.draftTask || res.insightsAction) && (
                            <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                              {res.insightsAction && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveTab(res.insightsAction!.tab);
                                    setShowInsights(true);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#0F6E56] border border-emerald-200 text-xs font-semibold cursor-pointer"
                                >
                                  <ClipboardList className="w-3.5 h-3.5" />
                                  <span>{res.insightsAction.label}</span>
                                </button>
                              )}
                              {res.draftTask && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openDraftTaskModal(res.draftTask!, res.staffDossier?.name)
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Draft Task</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Clarification Options when multiple records match */}
                        {msg.clarification && msg.clarification.options.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {msg.clarification.options.map(opt => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => runLookup(opt.resolveQuery, opt, opt.label)}
                                className="text-left px-3 py-2 rounded-xl bg-white dark:bg-[#131F1A] border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                              >
                                <div className="text-xs font-bold text-[#0F6E56] dark:text-emerald-300">
                                  {opt.label}
                                </div>
                                {opt.sublabel && (
                                  <div className="text-[11px] text-stone-500 dark:text-stone-400">
                                    {opt.sublabel}
                                  </div>
                                )}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Compact Key Metrics */}
                        {res && res.metrics.length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {res.metrics.map(m => (
                              <div
                                key={m.label}
                                className="px-2.5 py-2 rounded-xl bg-white dark:bg-[#131F1A] border border-stone-200/80 dark:border-stone-800"
                              >
                                <div className="text-[10px] font-semibold uppercase text-stone-500 dark:text-stone-400">
                                  {m.label}
                                </div>
                                <div className="text-sm font-bold font-mono text-stone-900 dark:text-white mt-0.5">
                                  {m.value}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Always-visible Advisor Advice */}
                        {res && res.recommendation && (
                          <div className="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60 flex items-start gap-2 text-xs text-[#085041] dark:text-emerald-200 leading-relaxed">
                            <Lightbulb className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-bold">Advisor Advice: </span>
                              <span>{res.recommendation}</span>
                            </div>
                          </div>
                        )}

                        {/* Progressive Details Toggle */}
                        {res && hasDetails && (
                          <div className="space-y-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedMessageIds(prev => ({
                                  ...prev,
                                  [msg.id]: !isDetailsOpen,
                                }))
                              }
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F6E56] dark:text-emerald-400 hover:underline cursor-pointer"
                            >
                              {isDetailsOpen ? (
                                <>
                                  <ChevronUp className="w-3.5 h-3.5" />
                                  <span>Hide supporting details</span>
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="w-3.5 h-3.5" />
                                  <span>
                                    Show supporting details
                                    {res.records.length > 0
                                      ? res.records.length < res.appliedFilters.matchedCount
                                        ? ` (showing ${res.records.length} of ${res.appliedFilters.matchedCount} records)`
                                        : ` (${res.records.length} ${res.records.length === 1 ? 'record' : 'records'})`
                                      : ''}
                                  </span>
                                </>
                              )}
                            </button>

                            {isDetailsOpen && (
                              <div className="space-y-3 pt-1">
                                {/* Detailed Advisor Report Notes */}
                                {res.briefing && res.briefing.length > 0 && (
                                  <div className="p-3 rounded-xl bg-white dark:bg-[#131F1A] border border-stone-200 dark:border-stone-800 space-y-1 text-xs text-stone-800 dark:text-stone-200 leading-relaxed">
                                    {res.briefing.map((line, idx) => (
                                      <p key={idx}>{line}</p>
                                    ))}
                                  </div>
                                )}

                                {/* Animal Dossier Card */}
                                {res.animalDossier && (
                                  <div className="p-3 rounded-xl bg-white dark:bg-[#131F1A] border border-stone-200 dark:border-stone-800 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                                    <div>
                                      <span className="text-stone-500 block text-[10px] uppercase">Registry &amp; Breed</span>
                                      <span className="font-semibold text-stone-900 dark:text-white">
                                        {res.animalDossier.breed} ({res.animalDossier.gender})
                                      </span>
                                    </div>
                                    <div>
                                      <span className="text-stone-500 block text-[10px] uppercase">Weight &amp; Group</span>
                                      <span className="font-semibold text-stone-900 dark:text-white">
                                        {res.animalDossier.weight}
                                        {res.animalDossier.group ? ` • ${res.animalDossier.group}` : ''}
                                      </span>
                                    </div>
                                    <div>
                                      <span className="text-stone-500 block text-[10px] uppercase">Breeding / Pregnancy</span>
                                      <span className="font-semibold text-stone-900 dark:text-white">
                                        {res.animalDossier.activePregnancy ||
                                          `${res.animalDossier.breedingCount} ${res.animalDossier.breedingCount === 1 ? 'record' : 'records'}`}
                                      </span>
                                    </div>
                                    <div>
                                      <span className="text-stone-500 block text-[10px] uppercase">Latest Health / Quarantine</span>
                                      <span className="font-semibold text-stone-900 dark:text-white">
                                        {res.animalDossier.quarantineStatus || res.animalDossier.latestHealth || 'No active issues'}
                                      </span>
                                    </div>
                                  </div>
                                )}

                                {/* Staff Dossier Card */}
                                {res.staffDossier && (
                                  <div className="p-3 rounded-xl bg-white dark:bg-[#131F1A] border border-stone-200 dark:border-stone-800 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                                    <div>
                                      <span className="text-stone-500 block text-[10px] uppercase">Role &amp; Contact</span>
                                      <span className="font-semibold text-stone-900 dark:text-white">
                                        {res.staffDossier.role}
                                        {res.staffDossier.phone ? ` • ${res.staffDossier.phone}` : ''}
                                      </span>
                                    </div>
                                    <div>
                                      <span className="text-stone-500 block text-[10px] uppercase">Unreviewed Reports</span>
                                      <span className="font-semibold text-stone-900 dark:text-white">
                                        {res.staffDossier.reportsUnacknowledged} of {res.staffDossier.reportsSubmitted}
                                      </span>
                                    </div>
                                    <div>
                                      <span className="text-stone-500 block text-[10px] uppercase">Health Handled</span>
                                      <span className="font-semibold text-stone-900 dark:text-white">
                                        {res.staffDossier.healthRecordsHandled}
                                      </span>
                                    </div>
                                    <div>
                                      <span className="text-stone-500 block text-[10px] uppercase">Stock Handled</span>
                                      <span className="font-semibold text-stone-900 dark:text-white">
                                        {res.staffDossier.stockMovementsHandled}
                                      </span>
                                    </div>
                                  </div>
                                )}

                                {/* Grouped Breakdown */}
                                {res.groupedRows && res.groupedRows.length > 0 && (
                                  <div className="overflow-x-auto rounded-xl bg-white dark:bg-[#131F1A] border border-stone-200 dark:border-stone-800">
                                    <table className="w-full text-xs text-left">
                                      <thead className="bg-stone-50 dark:bg-stone-900/70 text-stone-600 dark:text-stone-300 font-semibold">
                                        <tr>
                                          <th className="px-3 py-2">Group</th>
                                          <th className="px-3 py-2 text-right">Count</th>
                                          {res.groupedRows.some(r => r.total) && <th className="px-3 py-2 text-right">Total / Flag</th>}
                                          {res.groupedRows.some(r => r.average) && <th className="px-3 py-2 text-right">Average</th>}
                                          {res.groupedRows.some(r => r.extra) && <th className="px-3 py-2 text-right">Details</th>}
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                                        {res.groupedRows.slice(0, 15).map(row => (
                                          <tr key={row.group} className="hover:bg-stone-50/70 dark:hover:bg-stone-900/40">
                                            <td className="px-3 py-2 font-semibold text-stone-900 dark:text-white">{row.group}</td>
                                            <td className="px-3 py-2 text-right font-mono text-stone-700 dark:text-stone-300">{row.count}</td>
                                            {res.groupedRows!.some(r => r.total) && (
                                              <td className="px-3 py-2 text-right font-mono font-semibold text-stone-900 dark:text-white">
                                                {row.total || '—'}
                                              </td>
                                            )}
                                            {res.groupedRows!.some(r => r.average) && (
                                              <td className="px-3 py-2 text-right font-mono text-stone-600 dark:text-stone-400">
                                                {row.average || '—'}
                                              </td>
                                            )}
                                            {res.groupedRows!.some(r => r.extra) && (
                                              <td className="px-3 py-2 text-right text-stone-500 dark:text-stone-400">{row.extra || '—'}</td>
                                            )}
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}

                                {/* Supporting Records */}
                                {res.records.length > 0 && (
                                  <div className="rounded-xl bg-white dark:bg-[#131F1A] border border-stone-200 dark:border-stone-800 divide-y divide-stone-100 dark:divide-stone-800 max-h-64 overflow-y-auto">
                                    {res.records.map(rec => (
                                      <div
                                        key={rec.id}
                                        className="px-3 py-2 flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 text-xs hover:bg-stone-50/70 dark:hover:bg-stone-900/40"
                                      >
                                        <div className="min-w-0 flex-1 space-y-0.5">
                                          <div className="font-semibold text-stone-900 dark:text-white leading-snug">{rec.primary}</div>
                                          {rec.secondary && (
                                            <div className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed">{rec.secondary}</div>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                          {rec.date && <span className="font-mono text-[11px] text-stone-500">{rec.date}</span>}
                                          {rec.value && (
                                            <span className="font-mono font-semibold text-stone-900 dark:text-white">{rec.value}</span>
                                          )}
                                          {rec.status && (
                                            <span className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-[10px] font-semibold text-stone-700 dark:text-stone-300">
                                              {rec.status}
                                            </span>
                                          )}
                                          {rec.goatTag && !res.animalDossier && goatByTag.has(rec.goatTag) && (
                                            <button
                                              type="button"
                                              onClick={() => inspectAnimalInAdvisor(rec.goatTag)}
                                              className="text-[#0F6E56] dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                                            >
                                              Animal report
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {/* Applied Filters Strip */}
                                <div className="px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-[#131F1A] border border-stone-200/70 dark:border-stone-800 text-[10px] text-stone-500 dark:text-stone-400 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                                  <span><strong>Source:</strong> {res.appliedFilters.domain}</span>
                                  <span><strong>Range:</strong> {res.appliedFilters.dateRangeLabel}</span>
                                  <span><strong>Filters:</strong> {res.appliedFilters.filters.join(' · ')}</span>
                                  <span><strong>Matched:</strong> {res.appliedFilters.matchedCount}</span>
                                  {res.records.length > 0 && res.records.length < res.appliedFilters.matchedCount && (
                                    <span><strong>Showing:</strong> {res.records.length} latest</span>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Contextual Quick Replies (shown on latest advisor turn) */}
                        {isLatestAdvisor && msg.quickReplies && msg.quickReplies.length > 0 && (
                          <div className="pt-2 border-t border-stone-200/70 dark:border-stone-800 flex flex-wrap gap-1.5">
                            {msg.quickReplies.map(qr => (
                              <button
                                key={qr.label}
                                type="button"
                                onClick={() => handleQuickReplyClick(qr)}
                                className="text-xs px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-50 text-[#0F6E56] border border-emerald-200/90 dark:bg-[#131F1A] dark:hover:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 font-medium transition-colors cursor-pointer"
                              >
                                {qr.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>
            )}

            {/* Active Conversation Context Indicator */}
            {(activeThread.context.activeGoatTag ||
              activeThread.context.activeStaffName ||
              activeThread.context.activeDateHint) && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-stone-500 dark:text-stone-400">Context:</span>
                {activeThread.context.activeGoatTag && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-[#0F6E56] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold">
                    Goat {activeThread.context.activeGoatLabel || activeThread.context.activeGoatTag}
                  </span>
                )}
                {activeThread.context.activeStaffName && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-[#0F6E56] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold">
                    {activeThread.context.activeStaffName}
                  </span>
                )}
                {activeThread.context.activeDateHint && (
                  <span className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-medium">
                    {activeThread.context.activeDateHint}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleClearContext}
                  className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 inline-flex items-center gap-0.5 cursor-pointer ml-1"
                >
                  <X className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              </div>
            )}

            {/* Advisor Prompt Textarea */}
            <form
              onSubmit={e => {
                e.preventDefault();
                runLookup(queryText);
              }}
              className="space-y-2.5"
            >
              <div className="relative">
                <textarea
                  rows={activeThread.messages.length > 0 ? 2 : 3}
                  value={queryText}
                  onChange={e => setQueryText(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      runLookup(queryText);
                    }
                  }}
                  placeholder={
                    activeThread.context.activeGoatTag
                      ? `Ask a follow-up about ${activeThread.context.activeGoatTag} (e.g. "What about its health?", "Her milk this week?") or ask anything else...`
                      : activeThread.context.activeStaffName
                      ? `Ask a follow-up about ${activeThread.context.activeStaffName} (e.g. "What tasks did they miss?", "Daily reports?") or ask anything else...`
                      : 'Ask about upcoming kidding, stock levels, tasks missed by staff, a goat tag (#G017), or "Farm insights"...'
                  }
                  className="w-full px-3.5 py-3 pr-10 text-sm bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#0F6E56] resize-none"
                />
                {queryText && (
                  <button
                    type="button"
                    onClick={() => setQueryText('')}
                    aria-label="Clear"
                    className="absolute right-2.5 top-2.5 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-stone-400 dark:text-stone-500">
                  Press Enter to send
                </span>
                <button
                  type="submit"
                  disabled={!queryText.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F6E56] hover:bg-[#085041] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Ask</span>
                </button>
              </div>
            </form>

            {/* Clickable Common Example Questions */}
            <div className="pt-2 border-t border-stone-100 dark:border-stone-800/80 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                Common questions
              </div>
              <div className="flex flex-wrap gap-2">
                {exampleQuestions.map(q => {
                  const isInsightsBtn = q.toLowerCase() === 'farm insights';
                  return (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        if (isInsightsBtn) {
                          setActiveTab('attention');
                          setShowInsights(true);
                        } else {
                          runLookup(q);
                        }
                      }}
                      className={`text-xs px-3 py-1.5 rounded-xl border transition-colors cursor-pointer font-medium ${
                        isInsightsBtn
                          ? 'bg-emerald-50 hover:bg-emerald-100 text-[#0F6E56] border-emerald-200 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800 font-semibold'
                          : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-900 dark:hover:bg-stone-800 dark:text-stone-200 dark:border-stone-700'
                      }`}
                    >
                      {isInsightsBtn && report.needsAttention.length > 0
                        ? `Farm insights (${report.needsAttention.length})`
                        : q}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* FARM INSIGHTS VIEW (ON-DEMAND)                                      */}
      {/* =================================================================== */}
      {showInsights && (
        <div className="space-y-4">
          {/* Executive Advisor Briefing */}
          <div className="bg-white dark:bg-[#131F1A] border border-emerald-200/80 dark:border-emerald-900/60 rounded-2xl p-4 sm:p-5 shadow-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wide text-[#0F6E56] dark:text-emerald-400">
                Farm Advisor Briefing
              </div>
              <span className="text-[11px] font-mono text-stone-500 dark:text-stone-400">
                {report.periodStart} to {report.periodEnd}
              </span>
            </div>
            <div className="space-y-1.5 text-xs sm:text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
              <p>
                <strong className="text-stone-900 dark:text-white">Immediate priorities:</strong>{' '}
                {report.needsAttention.length === 0
                  ? 'All key farm checks are clear right now with no urgent issues flagged.'
                  : `${report.needsAttention.length} item(s) currently need attention (${
                      report.needsAttention.filter(f => f.severity === 'critical').length
                    } critical, ${
                      report.needsAttention.filter(f => f.severity === 'warning').length
                    } warning), with ${report.sevenDayPlan.length} scheduled action(s) over the next 7 days.`}
              </p>
              <p>
                <strong className="text-stone-900 dark:text-white">Herd &amp; Kidding:</strong>{' '}
                {report.upcomingKidding.length > 0
                  ? `${report.upcomingKidding.length} doe(s) are due to kid within 14 days or overdue (${
                      report.upcomingKidding.filter(k => k.penPrepStatus !== 'Complete').length
                    } still needing maternity pen prep).`
                  : 'No does are due to kid in the next 14 days.'}{' '}
                {report.recurringIllness.length > 0
                  ? `${report.recurringIllness.length} goat(s) have recurring illness episodes.`
                  : 'No recurring illness clusters detected.'}{' '}
                {report.milkDrops.length > 0
                  ? `${report.milkDrops.length} milking doe(s) show a sustained drop in milk yield.`
                  : ''}
              </p>
              <p>
                <strong className="text-stone-900 dark:text-white">Stock &amp; Finances:</strong>{' '}
                {report.reorderDraft.length > 0
                  ? `${report.reorderDraft.length} stock item(s) need reordering${
                      totalEstimatedReorderCost > 0
                        ? ` (estimated restock cost ${formatCurrency(totalEstimatedReorderCost)})`
                        : ''
                    }.`
                  : 'All tracked feed, fodder, medication, and farm input stock levels are healthy.'}{' '}
                Operating expenses for the last {report.periodDays} days totaled{' '}
                <strong className="font-mono text-stone-900 dark:text-white">
                  {formatCurrency(report.expenseTrends.currentTotal)}
                </strong>{' '}
                against sales of{' '}
                <strong className="font-mono text-stone-900 dark:text-white">
                  {formatCurrency(report.financialDrivers.currentSales)}
                </strong>
                {report.expenseTrends.deltaPercent !== null
                  ? ` (operating spend ${
                      report.expenseTrends.deltaAmount >= 0 ? 'up' : 'down'
                    } ${Math.abs(report.expenseTrends.deltaPercent)}% vs prior ${report.periodDays}d)`
                  : ''}
                .
              </p>
              <p>
                <strong className="text-stone-900 dark:text-white">Team &amp; Records:</strong>{' '}
                {report.teamReports.awaitingReports.length > 0
                  ? `${report.teamReports.awaitingReports.length} staff/vet daily report(s) are waiting for your review.`
                  : 'All submitted daily team reports have been reviewed.'}{' '}
                {report.recordGaps.length > 0
                  ? `${report.recordGaps.length} record gap(s) were detected (such as missing outcomes, missed weigh-ins, or duplicate tags).`
                  : 'No record gaps detected.'}
              </p>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('attention')}
          className="text-left bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-3.5 shadow-xs hover:border-stone-300 dark:hover:border-stone-700 cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">Needs Attention</div>
          <div className="text-2xl font-bold font-mono text-stone-900 dark:text-white mt-1">
            {report.needsAttention.length}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('plan')}
          className="text-left bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-3.5 shadow-xs hover:border-stone-300 dark:hover:border-stone-700 cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">7-Day Plan</div>
          <div className="text-2xl font-bold font-mono text-stone-900 dark:text-white mt-1">
            {report.sevenDayPlan.length}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('herd')}
          className="text-left bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-3.5 shadow-xs hover:border-stone-300 dark:hover:border-stone-700 cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">Due Kidding (14d)</div>
          <div className="text-2xl font-bold font-mono text-stone-900 dark:text-white mt-1">
            {report.upcomingKidding.length}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('stock')}
          className="text-left bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-3.5 shadow-xs hover:border-stone-300 dark:hover:border-stone-700 cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">Stock Reorder</div>
          <div className="text-2xl font-bold font-mono text-stone-900 dark:text-white mt-1">
            {report.reorderDraft.length}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('finances')}
          className="text-left bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-3.5 shadow-xs hover:border-stone-300 dark:hover:border-stone-700 cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">Period Expenses</div>
          <div className="text-lg font-bold font-mono text-stone-900 dark:text-white mt-1 truncate">
            {formatCurrency(report.expenseTrends.currentTotal)}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('team')}
          className="text-left bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-3.5 shadow-xs hover:border-stone-300 dark:hover:border-stone-700 cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">Record Gaps</div>
          <div className="text-2xl font-bold font-mono text-stone-900 dark:text-white mt-1">
            {report.recordGaps.length}
          </div>
        </button>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-1 border-b border-stone-200 dark:border-stone-800 overflow-x-auto">
        {(
          [
            { id: 'attention', label: `Needs Attention (${report.needsAttention.length})` },
            { id: 'plan', label: `7-Day Plan (${report.sevenDayPlan.length})` },
            { id: 'herd', label: 'Herd, Health & Kids' },
            { id: 'stock', label: `Stock & Reorder (${report.reorderDraft.length})` },
            { id: 'finances', label: 'Finances & Costs' },
            { id: 'team', label: `Team & Record Gaps (${report.recordGaps.length})` },
          ] as { id: AdvisorTab; label: string }[]
        ).map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'border-[#0F6E56] text-[#0F6E56] dark:text-emerald-400 dark:border-emerald-400'
                : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: NEEDS ATTENTION                                              */}
      {/* =================================================================== */}
      {activeTab === 'attention' && (
        <div className="space-y-3">
          {report.needsAttention.length === 0 ? (
            <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-8 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-stone-900 dark:text-white">
                No urgent items flagged right now.
              </p>
            </div>
          ) : (
            report.needsAttention.map(finding => {
              const isExpanded = !!expandedFindingIds[finding.id];
              return (
                <div
                  key={finding.id}
                  className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-4 shadow-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${severityClasses(
                            finding.severity
                          )}`}
                        >
                          {finding.severity}
                        </span>
                        <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                          {finding.category}
                        </span>
                        {finding.date && (
                          <span className="text-[11px] font-mono text-stone-500 dark:text-stone-400">
                            · {finding.date}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white mt-1">
                        {finding.title}
                      </h4>
                      <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">{finding.summary}</p>
                      {renderFollowUpBadge(finding.followUp)}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      {finding.canAcknowledgeReport && finding.reportId && (
                        <button
                          type="button"
                          onClick={() => handleAcknowledgeReport(finding.reportId!)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Acknowledge</span>
                        </button>
                      )}
                      {finding.draftTask && (
                        <button
                          type="button"
                          onClick={() => openDraftTaskModal(finding.draftTask!)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{finding.canAcknowledgeReport ? 'Request Follow-up' : 'Draft Task'}</span>
                        </button>
                      )}
                      {finding.records.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedFindingIds(prev => ({ ...prev, [finding.id]: !prev[finding.id] }))
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                        >
                          <span>Details ({finding.records.length})</span>
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                  </div>

                  {(isExpanded || finding.records.length <= 2) && finding.records.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-stone-100 dark:border-stone-800 divide-y divide-stone-100 dark:divide-stone-800">
                      {finding.records.map(r => (
                        <div key={r.id} className="py-2 flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 text-xs">
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-semibold text-stone-900 dark:text-white">{r.label}</div>
                            {r.sublabel && (
                              <div className="text-stone-600 dark:text-stone-400 leading-relaxed">{r.sublabel}</div>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0 flex-wrap">
                            {r.date && <span className="font-mono text-[11px] text-stone-500">{r.date}</span>}
                            {r.status && (
                              <span className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-[10px] font-semibold text-stone-700 dark:text-stone-300">
                                {r.status}
                              </span>
                            )}
                            {r.goatTag && goatByTag.has(r.goatTag) && (
                              <button
                                type="button"
                                onClick={() => inspectAnimalInAdvisor(r.goatTag)}
                                className="text-[#0F6E56] dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                              >
                                Animal report
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: SEVEN-DAY FARM PLAN                                          */}
      {/* =================================================================== */}
      {activeTab === 'plan' && (
        <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400" />
                <span>Seven-Day Farm Plan</span>
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Kidding prep, vaccinations, quarantine reviews, weigh-ins, stockouts, and open tasks ordered by urgency.
              </p>
            </div>
          </div>

          {report.sevenDayPlan.length === 0 ? (
            <div className="p-8 text-center text-sm text-stone-500 dark:text-stone-400">
              No scheduled actions due in the next 7 days.
            </div>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {report.sevenDayPlan.map(item => {
                const whenLabel =
                  item.dayOffset < 0
                    ? `${Math.abs(item.dayOffset)}d overdue`
                    : item.dayOffset === 0
                    ? 'Today'
                    : `In ${item.dayOffset}d`;
                return (
                  <div
                    key={item.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${severityClasses(
                            item.priority
                          )}`}
                        >
                          {whenLabel}
                        </span>
                        <span className="text-[11px] font-semibold text-stone-600 dark:text-stone-300">
                          {item.type}
                        </span>
                        <span className="text-[11px] font-mono text-stone-500">{item.date}</span>
                      </div>
                      <div className="text-sm font-bold text-stone-900 dark:text-white mt-1">{item.title}</div>
                      <div className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">{item.detail}</div>
                      {renderFollowUpBadge(item.followUp)}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      {item.draftTask && (
                        <button
                          type="button"
                          onClick={() => openDraftTaskModal(item.draftTask!)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Draft Task</span>
                        </button>
                      )}
                      {item.goatTag && goatByTag.has(item.goatTag) && (
                        <button
                          type="button"
                          onClick={() => inspectAnimalInAdvisor(item.goatTag)}
                          className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 cursor-pointer"
                        >
                          Animal report
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: HERD, HEALTH & KIDS                                          */}
      {/* =================================================================== */}
      {activeTab === 'herd' && (
        <div className="space-y-5">
          {/* Upcoming Kidding (14 Days) */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400" />
                <span>Upcoming Kidding (Next 14 Days & Overdue)</span>
              </h3>
              <span className="text-xs font-mono font-semibold text-stone-500">
                {report.upcomingKidding.length} doe(s)
              </span>
            </div>
            {report.upcomingKidding.length === 0 ? (
              <div className="p-6 text-xs text-stone-500 dark:text-stone-400">
                No does expected to kid in the next 14 days.
              </div>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800">
                {report.upcomingKidding.map(k => (
                  <div key={k.breedingId} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => inspectAnimalInAdvisor(k.doeTag)}
                          className="font-mono font-bold text-sm text-[#0F6E56] dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          Doe {k.doeTag}
                        </button>
                        <span className="text-xs text-stone-500">× Sire {k.sireTag}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            k.penPrepStatus === 'Complete'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                              : k.penPrepStatus === 'Pending'
                              ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                              : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                          }`}
                        >
                          Pen Prep: {k.penPrepStatus}
                        </span>
                      </div>
                      <div className="text-xs text-stone-600 dark:text-stone-400 mt-1">
                        Expected {k.expectedBirth} ({k.isOverdue ? `${Math.abs(k.daysUntilDue)}d overdue` : `in ${k.daysUntilDue}d`}) · {k.penPrepDetail}
                      </div>
                      {renderFollowUpBadge(k.followUp)}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {k.penPrepStatus !== 'Complete' && (
                        <button
                          type="button"
                          onClick={() => openDraftTaskModal(k.draftTask)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Draft Task</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recurring Illness */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>Recurring Illness</span>
              </h3>
              <span className="text-xs font-mono font-semibold text-stone-500">
                {report.recurringIllness.length} goat(s)
              </span>
            </div>
            {report.recurringIllness.length === 0 ? (
              <div className="p-6 text-xs text-stone-500 dark:text-stone-400">
                No goats with multiple illness episodes found.
              </div>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800">
                {report.recurringIllness.map(item => {
                  const open = !!expandedIllnessTags[item.goatTag];
                  return (
                    <div key={item.goatTag} className="p-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => inspectAnimalInAdvisor(item.goatTag)}
                              className="font-mono font-bold text-sm text-[#0F6E56] dark:text-emerald-400 hover:underline cursor-pointer"
                            >
                              {item.goatTag}
                              {item.goatName ? ` (${item.goatName})` : ''}
                            </button>
                            <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 text-[10px] font-bold">
                              {item.episodeCount} episodes ({item.entryCount} logs)
                            </span>
                            <span className="text-xs text-stone-500">{item.currentStatus}</span>
                          </div>
                          <div className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">
                            Conditions: {item.conditions.join(', ')} · {item.firstDate} to {item.latestDate}
                          </div>
                          {renderFollowUpBadge(item.followUp)}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openDraftTaskModal(item.draftTask)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Draft Vet Task</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedIllnessTags(prev => ({ ...prev, [item.goatTag]: !prev[item.goatTag] }))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 cursor-pointer"
                          >
                            <span>Treatment History</span>
                            {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      {open && (
                        <div className="mt-3 pt-2.5 border-t border-stone-100 dark:border-stone-800 space-y-1.5">
                          {item.history.map(h => (
                            <div
                              key={h.id}
                              className="text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-1 px-2.5 rounded-lg bg-stone-50 dark:bg-stone-900/60"
                            >
                              <div>
                                <span className="font-mono text-stone-500 mr-2">
                                  {(h.checkup_date || h.date || '').slice(0, 10)}
                                </span>
                                <span className="font-semibold text-stone-900 dark:text-white">{h.condition}</span>
                                <span className="text-stone-500 ml-2">→ {h.treatment || 'Observation'}</span>
                              </div>
                              <span className="text-[11px] font-semibold text-stone-600 dark:text-stone-300">
                                {h.status || 'Logged'}
                                {h.vet_name ? ` · ${h.vet_name}` : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Kid Growth & Weigh-Ins */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
                <HeartPulse className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400" />
                <span>Kid Growth & Weigh-Ins</span>
              </h3>
              <span className="text-xs font-mono text-stone-500">
                {report.kidGrowth.filter(k => k.flags.length > 0).length} flagged / {report.kidGrowth.length} active
              </span>
            </div>
            {report.kidGrowth.length === 0 ? (
              <div className="p-6 text-xs text-stone-500 dark:text-stone-400">
                No active kids in Kids Nursery.
              </div>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800">
                {report.kidGrowth.slice(0, 20).map(k => (
                  <div key={k.kidId} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-sm text-stone-900 dark:text-white">{k.kidTag}</span>
                        <span className="text-xs text-stone-500">
                          {k.breed} · {k.ageDays}d old · {k.status}
                        </span>
                        {k.flags.map(fl => (
                          <span
                            key={fl}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${severityClasses(
                              fl === 'Weight Loss' ? 'critical' : 'warning'
                            )}`}
                          >
                            {fl}
                          </span>
                        ))}
                      </div>
                      <div className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">{k.summary}</div>
                      {renderFollowUpBadge(k.followUp)}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {k.flags.length > 0 && (
                        <button
                          type="button"
                          onClick={() => openDraftTaskModal(k.draftTask)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Draft Task</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sustained Milk Drops */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
                <Droplets className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>Sustained Milk Yield Drops</span>
              </h3>
              <span className="text-xs font-mono text-stone-500">{report.milkDrops.length} flagged</span>
            </div>
            {report.milkDrops.length === 0 ? (
              <div className="p-6 text-xs text-stone-500 dark:text-stone-400">
                No sustained milk yield drops detected across goats with recent milking logs.
              </div>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800">
                {report.milkDrops.map(md => (
                  <div key={md.goatTag} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => inspectAnimalInAdvisor(md.goatTag)}
                          className="font-mono font-bold text-sm text-[#0F6E56] dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          Doe {md.goatTag}
                          {md.goatName ? ` (${md.goatName})` : ''}
                        </button>
                        <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 text-[10px] font-bold">
                          -{md.dropPercent}%
                        </span>
                      </div>
                      <div className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">
                        Baseline {md.baselineAvgLiters} L/day ({md.baselineDaysCount} logs) → Recent {md.recentAvgLiters} L/day ({md.recentDaysCount} logs, latest {md.latestDate})
                      </div>
                      {renderFollowUpBadge(md.followUp)}
                    </div>
                    <button
                      type="button"
                      onClick={() => openDraftTaskModal(md.draftTask)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Draft Vet Task</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: STOCK LEVELS, INPUT USAGE & ACTIONABLE REORDER LIST          */}
      {/* =================================================================== */}
      {activeTab === 'stock' && (
        <div className="space-y-5">
          {/* Actionable Draft Reorder List */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400" />
                  <span>Draft Reorder List</span>
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Calculated from 14-day recorded usage, supplier lead time, and stock already on order.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <label className="inline-flex items-center gap-1.5 text-xs text-stone-600 dark:text-stone-300">
                  <span>Lead time (days):</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={leadTimeDays}
                    onChange={e => setLeadTimeDays(Math.max(1, Math.min(30, Number(e.target.value) || 5)))}
                    className="w-14 px-2 py-1 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-xs font-mono text-stone-900 dark:text-white"
                  />
                </label>
                {report.reorderDraft.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCreateFullReorderTask}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Reorder Task</span>
                  </button>
                )}
              </div>
            </div>

            {report.reorderDraft.length === 0 ? (
              <div className="p-6 text-xs text-stone-500 dark:text-stone-400">
                No stock items currently require reordering.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-stone-50 dark:bg-stone-900/70 text-stone-600 dark:text-stone-300 font-semibold">
                      <tr>
                        <th className="px-4 py-2.5">Item</th>
                        <th className="px-3 py-2.5 text-right">On Hand</th>
                        <th className="px-3 py-2.5 text-right">On Order</th>
                        <th className="px-3 py-2.5 text-center">Days Left</th>
                        <th className="px-3 py-2.5 text-center">Order By</th>
                        <th className="px-3 py-2.5 text-right">Reorder Qty</th>
                        <th className="px-3 py-2.5">Supplier</th>
                        <th className="px-3 py-2.5 text-right">Est. Cost</th>
                        <th className="px-3 py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                      {report.reorderDraft.map(item => {
                        const qty = customReorderQtys[item.id] ?? item.recommendedReorderQty;
                        const estCost = item.unitCost ? qty * item.unitCost : undefined;
                        return (
                          <tr key={item.id}>
                            <td className="px-4 py-2.5">
                              <div className="font-semibold text-stone-900 dark:text-white">{item.itemName}</div>
                              <div className="text-[11px] text-stone-500">
                                {item.category} · {item.status}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono">
                              {item.onHand} {item.unit}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-stone-600 dark:text-stone-400">
                              {item.onOrderQty > 0 ? `${item.onOrderQty} ${item.unit}` : '0'}
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono">
                              {item.daysRemaining !== null ? `${item.daysRemaining}d` : '—'}
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono font-semibold text-rose-700 dark:text-rose-400">
                              {item.orderByDate || 'Now'}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <div className="inline-flex items-center gap-1">
                                <input
                                  type="number"
                                  min={1}
                                  value={qty}
                                  onChange={e =>
                                    setCustomReorderQtys(prev => ({
                                      ...prev,
                                      [item.id]: Math.max(1, Number(e.target.value) || 1),
                                    }))
                                  }
                                  className="w-16 px-2 py-1 text-right rounded border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 font-mono text-stone-900 dark:text-white"
                                />
                                <span className="text-stone-500">{item.unit}</span>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-stone-700 dark:text-stone-300">
                              <div>{item.supplierName || '—'}</div>
                              {item.supplierPhone && (
                                <div className="text-[10px] font-mono text-stone-500">{item.supplierPhone}</div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono">
                              {estCost !== undefined ? formatCurrency(estCost) : '—'}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  openDraftTaskModal({
                                    ...item.draftTask,
                                    title: `Reorder ${item.itemName} (${qty} ${item.unit})`,
                                  })
                                }
                                className="text-[#0F6E56] dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                              >
                                Task
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {totalEstimatedReorderCost > 0 && (
                  <div className="px-4 py-2.5 bg-stone-50 dark:bg-stone-900/60 border-t border-stone-100 dark:border-stone-800 text-xs flex justify-end gap-2">
                    <span className="text-stone-600 dark:text-stone-400">Estimated Reorder Total (items with unit cost):</span>
                    <span className="font-mono font-bold text-stone-900 dark:text-white">
                      {formatCurrency(totalEstimatedReorderCost)}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* All Stock Levels */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400" />
                <span>Stock Levels & 14-Day Burn Estimate</span>
              </h3>
              <span className="text-xs font-mono text-stone-500">{report.stockLevels.length} item(s)</span>
            </div>
            {report.stockLevels.length === 0 ? (
              <div className="p-6 text-xs text-stone-500">No inventory items recorded yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-stone-50 dark:bg-stone-900/70 text-stone-600 dark:text-stone-300 font-semibold">
                    <tr>
                      <th className="px-4 py-2.5">Item</th>
                      <th className="px-3 py-2.5">Category</th>
                      <th className="px-3 py-2.5 text-right">On Hand</th>
                      <th className="px-3 py-2.5 text-right">Min</th>
                      <th className="px-3 py-2.5 text-right">Used (14d)</th>
                      <th className="px-3 py-2.5 text-center">Est. Days Left</th>
                      <th className="px-3 py-2.5 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                    {report.stockLevels.map(s => (
                      <tr key={s.id}>
                        <td className="px-4 py-2 font-semibold text-stone-900 dark:text-white">{s.itemName}</td>
                        <td className="px-3 py-2 text-stone-600 dark:text-stone-400">{s.category}</td>
                        <td className="px-3 py-2 text-right font-mono">
                          {s.onHand} {s.unit}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-stone-500">{s.minThreshold}</td>
                        <td className="px-3 py-2 text-right font-mono text-stone-600 dark:text-stone-400">
                          {s.usedLast14Days > 0 ? `${s.usedLast14Days} ${s.unit}` : '—'}
                        </td>
                        <td className="px-3 py-2 text-center font-mono">
                          {s.daysRemaining !== null ? `${s.daysRemaining}d` : 'Insufficient data'}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                              s.status === 'Empty'
                                ? severityClasses('critical')
                                : s.status === 'Low'
                                ? severityClasses('warning')
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Input Usage */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white">
                Input Usage ({report.periodDays}d)
              </h3>
              <span className="text-xs font-mono text-stone-500">{report.inputUsage.length} item(s) used</span>
            </div>
            {report.inputUsage.length === 0 ? (
              <div className="p-6 text-xs text-stone-500">
                No feed, fodder, medication, or input usage recorded in the last {report.periodDays} days.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-stone-50 dark:bg-stone-900/70 text-stone-600 dark:text-stone-300 font-semibold">
                    <tr>
                      <th className="px-4 py-2.5">Item</th>
                      <th className="px-3 py-2.5">Category</th>
                      <th className="px-3 py-2.5 text-right">Uses Logged</th>
                      <th className="px-3 py-2.5 text-right">Total Used</th>
                      <th className="px-3 py-2.5 text-right">Unit Price</th>
                      <th className="px-3 py-2.5 text-right">Est. Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                    {report.inputUsage.map(u => (
                      <tr key={u.key}>
                        <td className="px-4 py-2 font-semibold text-stone-900 dark:text-white">{u.itemName}</td>
                        <td className="px-3 py-2 text-stone-600 dark:text-stone-400">{u.category}</td>
                        <td className="px-3 py-2 text-right font-mono">{u.usageCount}</td>
                        <td className="px-3 py-2 text-right font-mono font-semibold">
                          {u.totalUsed} {u.unit}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-stone-500">
                          {u.unitCost != null ? formatCurrency(u.unitCost) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-stone-900 dark:text-white">
                          {u.estimatedCost != null ? formatCurrency(u.estimatedCost) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 5: EXPENSE TRENDS & FINANCIAL DRIVERS                           */}
      {/* =================================================================== */}
      {activeTab === 'finances' && (
        <div className="space-y-5">
          {/* Financial Result Drivers */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white">
                  What Drove Period Financial Results ({report.periodDays}d vs Previous {report.periodDays}d)
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Compares {report.periodStart}–{report.periodEnd} against {report.previousPeriodStart}–{report.previousPeriodEnd}.
                </p>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-stone-500">Net Change vs Previous Period</div>
                <div
                  className={`text-base font-bold font-mono ${
                    report.financialDrivers.netDelta >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {report.financialDrivers.netDelta >= 0 ? '+' : ''}
                  {formatCurrency(report.financialDrivers.netDelta)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800">
                <div className="text-[11px] text-stone-500">Sales Revenue</div>
                <div className="text-base font-bold font-mono text-stone-900 dark:text-white mt-0.5">
                  {formatCurrency(report.financialDrivers.currentSales)}
                </div>
                <div className="text-[11px] text-stone-500">
                  Prev: {formatCurrency(report.financialDrivers.previousSales)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800">
                <div className="text-[11px] text-stone-500">Operating Expenses</div>
                <div className="text-base font-bold font-mono text-stone-900 dark:text-white mt-0.5">
                  {formatCurrency(report.financialDrivers.currentOperatingExpenses)}
                </div>
                <div className="text-[11px] text-stone-500">
                  Prev: {formatCurrency(report.financialDrivers.previousOperatingExpenses)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800">
                <div className="text-[11px] text-stone-500">Net Period Result</div>
                <div className="text-base font-bold font-mono text-stone-900 dark:text-white mt-0.5">
                  {formatCurrency(report.financialDrivers.currentNet)}
                </div>
                <div className="text-[11px] text-stone-500">
                  Prev: {formatCurrency(report.financialDrivers.previousNet)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
              <table className="w-full text-xs text-left">
                <thead className="bg-stone-50 dark:bg-stone-900/70 text-stone-600 dark:text-stone-300 font-semibold">
                  <tr>
                    <th className="px-4 py-2.5">Driver</th>
                    <th className="px-3 py-2.5 text-right">Current</th>
                    <th className="px-3 py-2.5 text-right">Previous</th>
                    <th className="px-3 py-2.5 text-right">Net Impact</th>
                    <th className="px-3 py-2.5">Explanation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {report.financialDrivers.drivers.map(d => (
                    <tr key={d.label}>
                      <td className="px-4 py-2 font-semibold text-stone-900 dark:text-white">{d.label}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatCurrency(d.currentAmount)}</td>
                      <td className="px-3 py-2 text-right font-mono text-stone-500">
                        {formatCurrency(d.previousAmount)}
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-mono font-semibold ${
                          d.impactOnNet >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {d.impactOnNet >= 0 ? '+' : ''}
                        {formatCurrency(d.impactOnNet)}
                      </td>
                      <td className="px-3 py-2 text-stone-600 dark:text-stone-400">{d.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Operating Expense Category Trends */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
                {report.expenseTrends.deltaAmount > 0 ? (
                  <TrendingUp className="w-4 h-4 text-rose-600" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-emerald-600" />
                )}
                <span>Operating Expense Trends by Category</span>
              </h3>
              <span className="text-xs font-mono font-semibold text-stone-600 dark:text-stone-300">
                Change: {report.expenseTrends.deltaAmount >= 0 ? '+' : ''}
                {formatCurrency(report.expenseTrends.deltaAmount)}
                {report.expenseTrends.deltaPercent !== null ? ` (${report.expenseTrends.deltaPercent}%)` : ''}
              </span>
            </div>
            {report.expenseTrends.categories.length === 0 ? (
              <div className="p-6 text-xs text-stone-500">No operating expenses logged in either period.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-stone-50 dark:bg-stone-900/70 text-stone-600 dark:text-stone-300 font-semibold">
                    <tr>
                      <th className="px-4 py-2.5">Category</th>
                      <th className="px-3 py-2.5 text-right">Entries</th>
                      <th className="px-3 py-2.5 text-right">Current ({report.periodDays}d)</th>
                      <th className="px-3 py-2.5 text-right">Previous ({report.periodDays}d)</th>
                      <th className="px-3 py-2.5 text-right">Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                    {report.expenseTrends.categories.map(c => (
                      <tr key={c.category}>
                        <td className="px-4 py-2 font-semibold text-stone-900 dark:text-white">{c.category}</td>
                        <td className="px-3 py-2 text-right font-mono text-stone-500">{c.currentCount}</td>
                        <td className="px-3 py-2 text-right font-mono font-semibold">
                          {formatCurrency(c.currentAmount)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-stone-500">
                          {formatCurrency(c.previousAmount)}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-mono font-semibold ${
                            c.deltaAmount > 0
                              ? 'text-rose-700 dark:text-rose-400'
                              : c.deltaAmount < 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-stone-500'
                          }`}
                        >
                          {c.deltaAmount >= 0 ? '+' : ''}
                          {formatCurrency(c.deltaAmount)}
                          {c.deltaPercent !== null ? ` (${c.deltaPercent}%)` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 6: STAFF & VET REPORTS, EQUIPMENT & RECORD GAPS                 */}
      {/* =================================================================== */}
      {activeTab === 'team' && (
        <div className="space-y-5">
          {/* Staff & Vet Reports Awaiting Review */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400" />
                <span>Staff & Vet Daily Reports</span>
              </h3>
              <span className="text-xs font-mono text-stone-500">
                {report.teamReports.awaitingReports.length} awaiting acknowledgment
              </span>
            </div>
            {report.teamReports.recentSubmittedReports.length === 0 ? (
              <div className="p-6 text-xs text-stone-500">No submitted daily reports yet.</div>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800">
                {report.teamReports.recentSubmittedReports.map(rep => (
                  <div key={rep.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-stone-900 dark:text-white">
                          {rep.role} — {rep.reporter_name}
                        </span>
                        <span className="font-mono text-xs text-stone-500">{rep.date}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            rep.is_acknowledged
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                              : severityClasses('warning')
                          }`}
                        >
                          {rep.is_acknowledged ? 'Acknowledged' : 'Awaiting Review'}
                        </span>
                      </div>
                      {rep.reported_issues && rep.reported_issues.length > 0 && (
                        <div className="text-xs text-rose-700 dark:text-rose-400 mt-1">
                          Issues: {rep.reported_issues.join(' · ')}
                        </div>
                      )}
                      {rep.notes && <div className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">{rep.notes}</div>}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!rep.is_acknowledged && (
                        <button
                          type="button"
                          onClick={() => handleAcknowledgeReport(rep.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Acknowledge</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          openDraftTaskModal(
                            {
                              findingKey: `followup-report-${rep.id}`,
                              title: `Follow up on ${rep.role} report (${rep.date})`,
                              description: rep.reported_issues?.length
                                ? `Resolve reported issues: ${rep.reported_issues.join('; ')}`
                                : rep.notes || `Follow up on ${rep.reporter_name}'s daily report (${rep.date}).`,
                              category: rep.role === 'Vet' ? 'medical' : 'routine',
                              due_date: report.todayStr,
                              assigned_to_role: rep.role,
                              urgency: 'normal',
                            },
                            rep.reporter_name
                          )
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 cursor-pointer"
                      >
                        Request Follow-up
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Checklist Completion & Equipment Maintenance */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-4 shadow-xs space-y-3">
              <h3 className="text-sm font-bold text-stone-900 dark:text-white flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400" />
                <span>Checklist Completion ({report.periodDays}d)</span>
              </h3>
              <div className="space-y-2">
                {report.teamReports.checklistStats.map(s => (
                  <div
                    key={s.role}
                    className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-stone-900 dark:text-white">
                        {s.role === 'All' ? 'Staff & Vet' : s.role}
                      </span>
                      <span className="text-stone-500 ml-2">
                        {s.completed}/{s.total} done · {s.overdue} overdue
                      </span>
                    </div>
                    <span className="font-mono font-bold text-[#0F6E56] dark:text-emerald-400">
                      {s.completionRate}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-stone-900 dark:text-white flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-amber-600" />
                  <span>Equipment Maintenance / Repair</span>
                </h3>
                <span className="text-xs font-mono text-stone-500">
                  {report.teamReports.equipmentNeedingAttention.length} item(s)
                </span>
              </div>
              {report.teamReports.equipmentNeedingAttention.length === 0 ? (
                <p className="text-xs text-stone-500">No machinery currently marked for maintenance or repair.</p>
              ) : (
                <div className="space-y-2">
                  {report.teamReports.equipmentNeedingAttention.map(m => (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-stone-900 dark:text-white">{m.name}</div>
                        <div className="text-[11px] text-stone-500">
                          {m.status}
                          {m.storage_location ? ` · ${m.storage_location}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          openDraftTaskModal({
                            findingKey: `equip-${m.id}`,
                            title: `Service equipment: ${m.name}`,
                            description: `${m.name} is marked "${m.status}". Inspect and arrange maintenance or repair.`,
                            category: 'routine',
                            due_date: report.todayStr,
                            assigned_to_role: 'Staff',
                            urgency: 'high',
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#0F6E56] text-white text-xs font-semibold cursor-pointer"
                      >
                        Draft Task
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Record Gaps */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
                <FileWarning className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>Record Gaps</span>
              </h3>
              <span className="text-xs font-mono text-stone-500">{report.recordGaps.length} issue(s)</span>
            </div>
            {report.recordGaps.length === 0 ? (
              <div className="p-6 text-xs text-stone-500">
                No duplicate tags, negative stock balances, missing health outcomes, missed weigh-ins, or overdue kidding outcomes found.
              </div>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800">
                {report.recordGaps.map(gap => (
                  <div key={gap.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${severityClasses(
                            gap.severity
                          )}`}
                        >
                          {gap.gapType}
                        </span>
                        <span className="font-semibold text-sm text-stone-900 dark:text-white">{gap.title}</span>
                      </div>
                      <div className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">{gap.detail}</div>
                      {renderFollowUpBadge(gap.followUp)}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openDraftTaskModal(gap.draftTask)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Draft Task</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Team Activities */}
          {report.teamReports.recentActivities.length > 0 && (
            <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
                <h3 className="text-sm font-bold text-stone-900 dark:text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-stone-500" />
                  <span>Recent Recorded Team Activities</span>
                </h3>
                <span className="text-xs font-mono text-stone-500">
                  {report.teamReports.recentActivities.length} logged
                </span>
              </div>
              <div className="divide-y divide-stone-100 dark:divide-stone-800 max-h-64 overflow-y-auto">
                {report.teamReports.recentActivities.slice(0, 12).map(a => (
                  <div key={a.id} className="px-4 py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-stone-900 dark:text-white">{a.action}</span>
                      <span className="text-stone-500 ml-2">
                        · {a.user_name} ({a.user_role})
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-stone-500 shrink-0">
                      {(a.timestamp || '').slice(0, 10)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
        </div>
      )}

      {/* =================================================================== */}
      {/* DRAFT DAILY TASK MODAL                                              */}
      {/* =================================================================== */}
      {draftModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#131F1A] border border-stone-200 dark:border-stone-800 rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
              <h3 className="text-base font-bold text-stone-900 dark:text-white">
                Draft Daily Task
              </h3>
              <button
                type="button"
                onClick={() => setDraftModal(null)}
                className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDraftTask} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Task Title *
                </label>
                <input
                  type="text"
                  required
                  value={draftModal.title}
                  onChange={e => setDraftModal({ ...draftModal, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Instructions
                </label>
                <textarea
                  rows={3}
                  value={draftModal.description}
                  onChange={e => setDraftModal({ ...draftModal, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Due Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={draftModal.dueDate}
                    onChange={e => setDraftModal({ ...draftModal, dueDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Assign To Role *
                  </label>
                  <select
                    value={draftModal.assignedRole}
                    onChange={e =>
                      setDraftModal({
                        ...draftModal,
                        assignedRole: e.target.value as 'Staff' | 'Vet' | 'All',
                      })
                    }
                    className="w-full px-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-white"
                  >
                    <option value="Staff">Staff</option>
                    <option value="Vet">Vet</option>
                    <option value="All">Both (Staff &amp; Vet)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Specific Team Member (Optional)
                  </label>
                  <select
                    value={draftModal.assignedName}
                    onChange={e => setDraftModal({ ...draftModal, assignedName: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-white"
                  >
                    <option value="">Any in selected role</option>
                    {workers.map(w => (
                      <option key={w.id} value={w.full_name}>
                        {w.full_name} ({w.role || 'Staff'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Animal Tag (Optional)
                  </label>
                  <input
                    type="text"
                    value={draftModal.goatId}
                    onChange={e => setDraftModal({ ...draftModal, goatId: e.target.value })}
                    placeholder="e.g. G-017"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setDraftModal(null)}
                  className="px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTask}
                  className="px-4 py-2 rounded-xl bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {savingTask ? 'Saving...' : 'Save to Daily Tasks'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
