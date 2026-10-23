import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { GoatRecord, QuarantineRoutineItem } from '../types';
import {
  DEFAULT_QUARANTINE_ROUTINES,
  createInitialQuarantineRoutines,
  getQuarantineProgressPercentage,
  getQuarantineStatus,
  ensureArray,
} from '../utils/quarantineHelper';
import { QuarantineActionModal } from './QuarantineActionModal';
import {
  MapPin,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  Search,
  X,
  ShieldCheck,
  ShieldAlert,
  Plus,
  UserCheck,
  CheckSquare,
  Square,
  Stethoscope,
  Syringe,
  Activity,
  BookOpen,
  Clock,
  Layers,
  ArrowLeft,
} from 'lucide-react';

interface QuarantineMonitorWidgetProps {
  onNavigateToTasks?: () => void;
  onNavigateToHealth?: () => void;
  onNavigateToRecords?: () => void;
  onBack?: () => void;
}

export const QuarantineMonitorWidget: React.FC<QuarantineMonitorWidgetProps> = ({
  onNavigateToTasks,
  onNavigateToHealth,
  onNavigateToRecords,
  onBack,
}) => {
  const {
    goats,
    quarantineRecords,
    releaseGoatFromQuarantine,
    updateQuarantineRoutine,
    updateGoat,
    user,
    activeStaffUser,
    activeRole,
  } = useFarm();
  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();

  // Primary Subtab: 'tasks' (Quarantine Tasks table) vs 'routines' (SOP Protocol reference)
  const [activeTab, setActiveTab] = useState<'tasks' | 'routines'>('tasks');

  // Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_progress' | 'under_review' | 'ready'>('all');
  const [penFilter, setPenFilter] = useState<string>('all');
  const [dateRangeFilter, setDateRangeFilter] = useState<string>('30');

  // Modals State
  const [isIsolateModalOpen, setIsIsolateModalOpen] = useState(false);
  const [selectedGoatForTasks, setSelectedGoatForTasks] = useState<GoatRecord | null>(null);
  const [selectedGoatForClearance, setSelectedGoatForClearance] = useState<GoatRecord | null>(null);

  // Clearance confirmation form state
  const [clearanceTargetGroup, setClearanceTargetGroup] = useState<string>('A');
  const [clearanceTargetPen, setClearanceTargetPen] = useState<string>('Main General Herd Pen');
  const [clearanceExaminer, setClearanceExaminer] = useState<string>('');
  const [clearanceNotes, setClearanceNotes] = useState<string>('');
  const [isSubmittingClearance, setIsSubmittingClearance] = useState(false);

  // Active user display name
  const currentUserName =
    user?.owner_name ||
    activeStaffUser?.full_name ||
    (activeRole === 'Owner' ? 'Farm Owner' : activeRole === 'Vet' ? 'Veterinary Officer' : 'Farm Staff');

  // Keep selectedGoatForTasks in sync with live goats updates from context
  React.useEffect(() => {
    if (selectedGoatForTasks) {
      const selClean = (selectedGoatForTasks.tag_number || '').toUpperCase().trim().replace(/^#/, '');
      const refreshed = goats.find(
        g =>
          g.id === selectedGoatForTasks.id ||
          (g.tag_number || '').toUpperCase().trim().replace(/^#/, '') === selClean
      );
      if (refreshed) {
        setSelectedGoatForTasks(prev => {
          if (!prev) return refreshed;
          return {
            ...refreshed,
            status: 'Quarantine',
            quarantine_routines:
              ensureArray(refreshed.quarantine_routines).length > 0
                ? refreshed.quarantine_routines
                : prev.quarantine_routines,
          };
        });
      }
    }
  }, [goats]);

  // Strictly real quarantined goats from farm database (NO PREPOPULATED DUMMY DATA)
  const activeQuarantineGoats = useMemo(() => {
    const activeQuarantineKeys = new Set(
      quarantineRecords
        .filter(q => q.status === 'Active')
        .flatMap(q => [
          (q.goat_id || '').toUpperCase().trim(),
          (q.goat_id || '').toUpperCase().trim().replace(/^#/, ''),
        ])
    );
    return goats.filter(g => {
      const gTag = (g.tag_number || '').toUpperCase().trim();
      const gTagClean = gTag.replace(/^#/, '');
      const gId = (g.id || '').toUpperCase().trim();
      return (
        g.status === 'Quarantine' ||
        activeQuarantineKeys.has(gTag) ||
        activeQuarantineKeys.has(gTagClean) ||
        activeQuarantineKeys.has(gId)
      );
    });
  }, [goats, quarantineRecords]);

  // Helper to extract quarantine details, pen, 30-day timeline, routines and progress for a goat
  const getGoatQuarantineInfo = (goat: GoatRecord) => {
    const goatTagClean = (goat.tag_number || '').toUpperCase().trim().replace(/^#/, '');
    const matchingRecord = quarantineRecords.find(
      q =>
        q.status === 'Active' &&
        ((q.goat_id || '').toUpperCase().trim().replace(/^#/, '') === goatTagClean ||
          q.goat_id === goat.id)
    );

    const penLocation = matchingRecord?.pen_location || 'Isolation Pen 1';
    const startDateStr =
      goat.quarantine_start_date?.split('T')[0] ||
      matchingRecord?.start_date ||
      new Date().toISOString().split('T')[0];

    // Calculate current day in the 30-day quarantine period
    const startMidnight = new Date(startDateStr).getTime();
    const todayMidnight = new Date(new Date().toISOString().split('T')[0]).getTime();
    const daysDiff = Math.floor((todayMidnight - startMidnight) / (1000 * 60 * 60 * 24));
    const daysElapsed = Math.max(1, Math.min(30, daysDiff + 1));
    const daysRemaining = Math.max(0, 30 - daysElapsed);

    // Routines array: goat's routines or record's routines or generated 30-day baseline routines
    const rawGoatRoutines = ensureArray<QuarantineRoutineItem>(goat.quarantine_routines);
    const rawRecordRoutines = ensureArray<QuarantineRoutineItem>(matchingRecord?.routines);

    const routines: QuarantineRoutineItem[] =
      rawGoatRoutines.length > 0
        ? rawGoatRoutines
        : rawRecordRoutines.length > 0
        ? rawRecordRoutines
        : createInitialQuarantineRoutines(startDateStr);

    const completedCount = routines.filter(r => r.completed).length;
    const totalCount = routines.length;
    const progressPercent = getQuarantineProgressPercentage(completedCount, totalCount);
    const status = getQuarantineStatus(completedCount, totalCount);
    const isAllCompleted = completedCount >= totalCount;

    return {
      matchingRecord,
      penLocation,
      startDateStr,
      daysElapsed,
      daysRemaining,
      routines,
      completedCount,
      totalCount,
      progressPercent,
      status,
      isAllCompleted,
      group: goat.group || matchingRecord?.group || 'A',
      reason: matchingRecord?.reason || goat.quarantine_reason || 'Biosecurity Intake Protocol',
    };
  };

  // Distinct pens dynamically extracted from real active quarantine records
  const availablePens = useMemo(() => {
    const pens = new Set<string>();
    activeQuarantineGoats.forEach(g => {
      const info = getGoatQuarantineInfo(g);
      if (info.penLocation) pens.add(info.penLocation);
    });
    return Array.from(pens);
  }, [activeQuarantineGoats, quarantineRecords]);

  // Filtered goats for table display
  const filteredGoats = useMemo(() => {
    return activeQuarantineGoats.filter(goat => {
      const info = getGoatQuarantineInfo(goat);

      // Search Filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesTag = (goat.tag_number || '').toLowerCase().includes(query);
        const matchesName = (goat.name || '').toLowerCase().includes(query);
        const matchesBreed = (goat.breed || '').toLowerCase().includes(query);
        const matchesPen = info.penLocation.toLowerCase().includes(query);
        if (!matchesTag && !matchesName && !matchesBreed && !matchesPen) {
          return false;
        }
      }

      // Status Filter
      if (statusFilter !== 'all') {
        if (statusFilter === 'in_progress' && info.status !== 'In progress') return false;
        if (statusFilter === 'under_review' && info.status !== 'Under review') return false;
        if (statusFilter === 'ready' && info.status !== 'Ready for clearance') return false;
      }

      // Pen Filter
      if (penFilter !== 'all') {
        if (info.penLocation.toLowerCase() !== penFilter.toLowerCase()) return false;
      }

      return true;
    });
  }, [activeQuarantineGoats, searchQuery, statusFilter, penFilter]);

  // Strictly Real Stat Card Counts
  const totalInQuarantine = activeQuarantineGoats.length;
  const readyForClearanceCount = activeQuarantineGoats.filter(g => getGoatQuarantineInfo(g).isAllCompleted).length;

  // Real Routines Statistics (Total routines scheduled across 30-day work)
  const { totalRoutinesCount, completedRoutinesCount, pendingRoutinesCount } = useMemo(() => {
    let total = 0;
    let completed = 0;
    activeQuarantineGoats.forEach(g => {
      const info = getGoatQuarantineInfo(g);
      total += info.totalCount;
      completed += info.completedCount;
    });
    return {
      totalRoutinesCount: total,
      completedRoutinesCount: completed,
      pendingRoutinesCount: Math.max(0, total - completed),
    };
  }, [activeQuarantineGoats]);

  // Handler: Tap routine checkbox to toggle completion
  // CRITICAL REQUIREMENT: DOES NOT MOVE THE ANIMAL TO HERD!
  const handleToggleRoutine = async (goatTag: string, routineId: string, currentCompleted: boolean) => {
    try {
      const cleanTarget = (goatTag || '').trim().toUpperCase().replace(/^#/, '');
      await runWithLoading(
        () => updateQuarantineRoutine(goatTag, routineId, !currentCompleted),
        !currentCompleted ? `Recording Routine for #${cleanTarget}...` : `Updating Routine for #${cleanTarget}...`,
        'Updating 30-day quarantine biosecurity ledger'
      );

      // If viewing in modal, update modal state immediately using full routine list
      if (selectedGoatForTasks) {
        const selClean = (selectedGoatForTasks.tag_number || '').trim().toUpperCase().replace(/^#/, '');
        if (selClean === cleanTarget || selectedGoatForTasks.id === goatTag) {
          const info = getGoatQuarantineInfo(selectedGoatForTasks);
          const updatedRoutines = info.routines.map(r => {
            if (r.id === routineId) {
              return {
                ...r,
                completed: !currentCompleted,
                completed_date: !currentCompleted ? new Date().toISOString().split('T')[0] : undefined,
                administered_by: !currentCompleted ? currentUserName : undefined,
              };
            }
            return r;
          });
          setSelectedGoatForTasks({
            ...selectedGoatForTasks,
            status: 'Quarantine', // Strictly maintain Quarantine status
            quarantine_routines: updatedRoutines,
          });
        }
      }

      showToast(
        !currentCompleted
          ? `Routine marked complete for #${cleanTarget} (Quarantine status maintained)`
          : `Routine marked pending for #${cleanTarget}`,
        'info'
      );
    } catch (err: any) {
      showToast(err?.message || 'Failed to update routine', 'error');
    }
  };

  // Open clearance modal
  const handleOpenClearance = (goat: GoatRecord) => {
    const info = getGoatQuarantineInfo(goat);
    if (!info.isAllCompleted) {
      showToast('All 6 quarantine activities across the 30-day protocol must be completed before herd clearance.', 'warning');
      return;
    }
    setSelectedGoatForClearance(goat);
    setClearanceTargetGroup(goat.group || 'A');
    setClearanceTargetPen('Main General Herd Pen');
    setClearanceExaminer(currentUserName);
    setClearanceNotes('');
  };

  // Submit Herd Clearance (Releases animal back into general herd)
  const handleConfirmClearance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGoatForClearance) return;

    const info = getGoatQuarantineInfo(selectedGoatForClearance);
    const tag = selectedGoatForClearance.tag_number;

    setIsSubmittingClearance(true);
    try {
      await runWithLoading(
        async () => {
          const targetGroup = selectedGoatForClearance.group || clearanceTargetGroup || 'A';
          const recId = info.matchingRecord?.id || 'temp-' + selectedGoatForClearance.id;
          await releaseGoatFromQuarantine(recId, tag, targetGroup);

          // Ensure goat record is updated to Active status in herd registry
          await updateGoat(selectedGoatForClearance.id, {
            status: 'Active',
            quarantine_start_date: undefined,
            group: targetGroup,
          });
        },
        `Clearing Goat #${tag} to General Herd...`,
        `Biosecurity 30-day isolation completed; Group ${selectedGoatForClearance.group || clearanceTargetGroup || 'A'}`
      );

      showToast(
        `Goat #${tag} cleared all biosecurity protocols and has been moved to General Herd (Group ${clearanceTargetGroup})!`,
        'success'
      );

      setSelectedGoatForClearance(null);
      if (selectedGoatForTasks?.tag_number.toUpperCase() === tag.toUpperCase()) {
        setSelectedGoatForTasks(null);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to clear goat to herd.', 'error');
    } finally {
      setIsSubmittingClearance(false);
    }
  };

  return (
    <div id="biosecurity-quarantine-hub" className="space-y-6 animate-in fade-in duration-200">
      {/* ========================================================================= */}
      {/* 1. TOP HEADER & TABS (MATCHING PICTURE STRUCTURE)                        */}
      {/* ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="p-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 transition-colors shadow-2xs cursor-pointer shrink-0 inline-flex items-center justify-center"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F4C3A] dark:text-emerald-400 font-sans">
            Biosecurity &amp; Quarantine Hub
          </h1>
        </div>

        {/* Quick Action to Isolate Animal (Hidden on Vet side to use WhatsApp-style Floating Action Button) */}
        {activeRole !== 'Vet' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-isolate-animal-hub"
              onClick={() => setIsIsolateModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4 text-white" />
              <span>+ Isolate Animal</span>
            </button>
          </div>
        )}
      </div>

      {/* Pill Subtabs: Quarantine Animals (Active) / Routines (Reference) */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => setActiveTab('tasks')}
          className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'tasks'
              ? 'bg-[#0F4C3A] text-white shadow-xs'
              : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
          }`}
        >
          Quarantine Animals
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('routines')}
          className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'routines'
              ? 'bg-[#0F4C3A] text-white shadow-xs'
              : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
          }`}
        >
          Routines
        </button>
      </div>

      {/* ========================================================================= */}
      {/* 2. THREE STAT CARDS ROW (Hidden for Vet to simplify frontline view)       */}
      {/* ========================================================================= */}
      {activeRole !== 'Vet' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {/* Card 1: In Quarantine */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 rounded-2xl p-5 shadow-2xs flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100/90 dark:bg-emerald-950/70 text-[#0F4C3A] dark:text-emerald-300 flex items-center justify-center shrink-0">
              <svg
                className="w-8 h-8 fill-current"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <circle cx="12" cy="12" r="10" fill="none" />
                <path d="M12 4c-3.5 0-6 2.5-6 6 0 1.8.8 3.5 2 4.6V17c0 .6.4 1 1 1h6c.6 0 1-.4 1-1v-2.4c1.2-1.1 2-2.8 2-4.6 0-3.5-2.5-6-6-6zm-3.5 1.5c.3-.8 1-1.5 2-1.8-.2.8-.5 1.5-1 2.2-.4-.1-.7-.2-1-.4zm7 0c-.3-.2-.6-.3-1-.4-.5-.7-.8-1.4-1-2.2 1 .3 1.7 1 2 1.8zM9 11c-.6 0-1-.4-1-1s.4-1 1-1 1 .4 1 1-.4 1-1 1zm6 0c-.6 0-1-.4-1-1s.4-1 1-1 1 .4 1 1-.4 1-1 1z" />
              </svg>
            </div>
            <div>
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-400 block">
                In Quarantine
              </span>
              <div className="text-3xl sm:text-4xl font-black text-stone-900 dark:text-white mt-0.5 tracking-tight font-sans">
                {totalInQuarantine}
              </div>
            </div>
          </div>

          {/* Card 2: Routines (Functional: tracks all 30-day routines & toggles routines view on click) */}
          <div
            onClick={() => setActiveTab(activeTab === 'routines' ? 'tasks' : 'routines')}
            title="Click to view full 30-Day Biosecurity Protocol & Routines Reference"
            className="bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 hover:border-amber-400 dark:hover:border-amber-600 rounded-2xl p-5 shadow-2xs flex items-center gap-4 transition-all cursor-pointer group"
          >
            <div className="w-14 h-14 rounded-full bg-amber-100/90 dark:bg-amber-950/70 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Stethoscope className="w-7 h-7" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-600 dark:text-stone-400 block">
                  Routines
                </span>
                <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800">
                  30-Day Work
                </span>
              </div>
              <div className="text-3xl sm:text-4xl font-black text-stone-900 dark:text-white mt-0.5 tracking-tight font-sans">
                {totalRoutinesCount}
              </div>
              <span className="text-[11px] text-stone-500 dark:text-stone-400 block mt-0.5">
                {totalRoutinesCount > 0
                  ? `${completedRoutinesCount} completed · ${pendingRoutinesCount} scheduled`
                  : '6 routines per 30-day quarantine'}
              </span>
            </div>
          </div>

          {/* Card 3: Ready for Clearance */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 rounded-2xl p-5 shadow-2xs flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100/90 dark:bg-emerald-950/70 text-[#0F4C3A] dark:text-emerald-300 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-400 block">
                Ready for Clearance
              </span>
              <div className="text-3xl sm:text-4xl font-black text-stone-900 dark:text-white mt-0.5 tracking-tight font-sans">
                {readyForClearanceCount}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. MAIN CONTENT: TASKS VIEW VS ROUTINES SOP VIEW                         */}
      {/* ========================================================================= */}
      {activeTab === 'tasks' ? (
        <div className="space-y-4">
          {/* FILTER & SEARCH BAR */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 rounded-2xl p-3 sm:p-3.5 shadow-2xs flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
            {/* Search Input */}
            <div className="flex-1 relative flex items-center">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by tag number, breed or pen..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-transparent rounded-xl text-stone-900 dark:text-white placeholder-stone-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 text-xs cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter: Status, Pen, Date Range (Hidden for Vet to keep view simplified) */}
            {activeRole !== 'Vet' && (
              <>
                {/* Filter: Status */}
                <div className="px-3 py-1.5 border border-stone-200 dark:border-stone-700/80 rounded-xl bg-white dark:bg-stone-850 flex flex-col justify-center min-w-[140px]">
                  <span className="text-[10px] font-semibold text-stone-400 tracking-wide uppercase">
                    Status
                  </span>
                  <select
                    value={statusFilter}
                    onChange={e => setStatusFilter(e.target.value as any)}
                    className="text-xs font-semibold text-stone-800 dark:text-stone-200 bg-transparent border-none p-0 focus:outline-none cursor-pointer"
                  >
                    <option value="all">All</option>
                    <option value="in_progress">In progress</option>
                    <option value="under_review">Under review</option>
                    <option value="ready">Ready for clearance</option>
                  </select>
                </div>

                {/* Filter: Pen */}
                <div className="px-3 py-1.5 border border-stone-200 dark:border-stone-700/80 rounded-xl bg-white dark:bg-stone-850 flex flex-col justify-center min-w-[140px]">
                  <span className="text-[10px] font-semibold text-stone-400 tracking-wide uppercase">
                    Pen
                  </span>
                  <select
                    value={penFilter}
                    onChange={e => setPenFilter(e.target.value)}
                    className="text-xs font-semibold text-stone-800 dark:text-stone-200 bg-transparent border-none p-0 focus:outline-none cursor-pointer"
                  >
                    <option value="all">All</option>
                    {availablePens.map(pen => (
                      <option key={pen} value={pen}>
                        {pen}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Filter: Date Range */}
                <div className="px-3 py-1.5 border border-stone-200 dark:border-stone-700/80 rounded-xl bg-white dark:bg-stone-850 flex items-center gap-2 min-w-[150px]">
                  <Calendar className="w-4 h-4 text-stone-400 shrink-0" />
                  <div className="flex-1">
                    <span className="text-[10px] font-semibold text-stone-400 tracking-wide uppercase block">
                      Date range
                    </span>
                    <select
                      value={dateRangeFilter}
                      onChange={e => setDateRangeFilter(e.target.value)}
                      className="text-xs font-semibold text-stone-800 dark:text-stone-200 bg-transparent border-none p-0 focus:outline-none cursor-pointer w-full"
                    >
                      <option value="30">Last 30 days</option>
                      <option value="14">Last 14 days</option>
                      <option value="7">Last 7 days</option>
                      <option value="all">All time</option>
                    </select>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* MAIN RECORD DISPLAY: Responsive Mobile Cards (sm:hidden) + Desktop Table (hidden sm:block) */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 rounded-2xl overflow-hidden shadow-2xs">
            {activeQuarantineGoats.length === 0 ? (
              /* CLEAN EMPTY STATE */
              <div className="py-14 text-center">
                <div className="max-w-md mx-auto space-y-3 px-4">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-[#0F4C3A] dark:text-emerald-400 flex items-center justify-center mx-auto shadow-2xs">
                    <ShieldCheck className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-stone-900 dark:text-white">
                      No Animals in Quarantine
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                      All herd animals are currently in general production or pens. Click below to isolate an animal.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsIsolateModalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-white" />
                    <span>Isolate Animal to Quarantine</span>
                  </button>
                </div>
              </div>
            ) : filteredGoats.length === 0 ? (
              <div className="py-12 text-center text-stone-500">
                <Search className="w-8 h-8 text-stone-400 mx-auto mb-2" />
                <span className="font-bold block text-stone-800 dark:text-stone-200">
                  No matching quarantine animals found
                </span>
                <div className="mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                      setPenFilter('all');
                    }}
                    className="text-xs font-bold text-[#0F4C3A] hover:underline cursor-pointer"
                  >
                    Reset filters
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* 1. MOBILE RESPONSIVE CARDS VIEW (Under 640px) */}
                <div className="sm:hidden divide-y divide-stone-200/80 dark:divide-stone-800">
                  {filteredGoats.map(goat => {
                    const info = getGoatQuarantineInfo(goat);
                    const photoSrc =
                      goat.photo_url ||
                      (goat.gender === 'Male'
                        ? 'https://images.unsplash.com/photo-1535083783855-76ae62b2914e?auto=format&fit=crop&w=160&q=80'
                        : 'https://images.unsplash.com/photo-1524024973431-2ad916746881?auto=format&fit=crop&w=160&q=80');

                    return (
                      <div key={goat.id} className="p-4 space-y-3 bg-white dark:bg-stone-900">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <img
                              src={photoSrc}
                              alt={goat.tag_number}
                              className="w-10 h-10 rounded-full object-cover border border-stone-200 dark:border-stone-700 shadow-2xs shrink-0"
                              onError={e => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                            <div>
                              <span className="font-bold text-sm text-stone-900 dark:text-white block font-sans">
                                {goat.tag_number.replace(/^#+/, '')}
                              </span>
                              <span className="text-xs text-stone-500 dark:text-stone-400 block font-normal">
                                {goat.breed || (goat.gender === 'Male' ? 'Buck' : 'Doe')} · Group {info.group}
                              </span>
                            </div>
                          </div>
                          <div>
                            {info.status === 'Ready for clearance' ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                                Ready for clearance
                              </span>
                            ) : info.status === 'Under review' ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                                Under review
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                                In progress
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-300 pt-0.5">
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                            <span>{info.penLocation}</span>
                          </div>
                          <span className="font-mono text-stone-400 text-[11px]">
                            Day {info.daysElapsed} of 30 days
                          </span>
                        </div>

                        {/* Progress */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-stone-500">Routines</span>
                            <span className="font-bold font-mono text-stone-800 dark:text-stone-200">
                              {info.completedCount}/{info.totalCount} ({info.progressPercent}%)
                            </span>
                          </div>
                          <div className="w-full h-2 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                info.isAllCompleted
                                  ? 'bg-[#0F5A47]'
                                  : info.progressPercent < 50
                                  ? 'bg-amber-500'
                                  : 'bg-[#0F5A47]'
                              }`}
                              style={{ width: `${info.progressPercent}%` }}
                            />
                          </div>
                        </div>

                        {/* Action Button */}
                        <div className="pt-1">
                          {info.isAllCompleted ? (
                            <button
                              type="button"
                              onClick={() => handleOpenClearance(goat)}
                              className="w-full py-2 bg-white dark:bg-stone-900 border border-[#0F4C3A] text-[#0F4C3A] dark:border-emerald-500 dark:text-emerald-400 hover:bg-[#0F4C3A] hover:text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                            >
                              <span>Review clearance</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSelectedGoatForTasks(goat)}
                              className="w-full py-2 bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                            >
                              <span>Action</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 2. DESKTOP / TABLET TABLE VIEW (640px and above) */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-stone-50/80 dark:bg-stone-850/80 text-stone-600 dark:text-stone-400 font-bold border-b border-stone-200/90 dark:border-stone-800">
                        <th className="py-3.5 px-5">Animal</th>
                        <th className="py-3.5 px-5">Details</th>
                        <th className="py-3.5 px-5">Routines Progress</th>
                        <th className="py-3.5 px-5">Status</th>
                        <th className="py-3.5 px-5 text-right sm:text-left">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200/80 dark:divide-stone-800">
                      {filteredGoats.map(goat => {
                        const info = getGoatQuarantineInfo(goat);
                        const photoSrc =
                          goat.photo_url ||
                          (goat.gender === 'Male'
                            ? 'https://images.unsplash.com/photo-1535083783855-76ae62b2914e?auto=format&fit=crop&w=160&q=80'
                            : 'https://images.unsplash.com/photo-1524024973431-2ad916746881?auto=format&fit=crop&w=160&q=80');

                        return (
                          <tr
                            key={goat.id}
                            className="hover:bg-stone-50/70 dark:hover:bg-stone-850/50 transition-colors"
                          >
                            {/* Column 1: Animal */}
                            <td className="py-4 px-5">
                              <div className="flex items-center gap-3">
                                <img
                                  src={photoSrc}
                                  alt={goat.tag_number}
                                  className="w-11 h-11 rounded-full object-cover border border-stone-200 dark:border-stone-700 shadow-2xs shrink-0"
                                  onError={e => {
                                    (e.target as HTMLElement).style.display = 'none';
                                  }}
                                />
                                <div>
                                  <span className="font-bold text-sm text-stone-900 dark:text-white block font-sans">
                                    {goat.tag_number}
                                  </span>
                                  <span className="text-xs text-stone-500 dark:text-stone-400 block font-normal">
                                    {goat.breed || (goat.gender === 'Male' ? 'Buck' : 'Doe')}
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* Column 2: Details */}
                            <td className="py-4 px-5">
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5 text-xs text-stone-700 dark:text-stone-300 font-medium">
                                  <MapPin className="w-4 h-4 text-stone-500 dark:text-stone-400 shrink-0" />
                                  <span>{info.penLocation}</span>
                                </div>
                                <span className="text-[11px] text-stone-400 font-mono block pl-5">
                                  Day {info.daysElapsed} of 30 days
                                </span>
                              </div>
                            </td>

                            {/* Column 3: Routines Progress */}
                            <td className="py-4 px-5">
                              <div className="space-y-1.5 max-w-xs">
                                <div className="flex items-center gap-3">
                                  <div className="w-36 sm:w-48 h-2.5 bg-stone-200 dark:bg-stone-750 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all duration-300 ${
                                        info.isAllCompleted
                                          ? 'bg-[#0F5A47]'
                                          : info.progressPercent < 50
                                          ? 'bg-amber-500'
                                          : 'bg-[#0F5A47]'
                                      }`}
                                      style={{ width: `${info.progressPercent}%` }}
                                    />
                                  </div>
                                  <span className="text-xs font-bold text-stone-900 dark:text-white font-mono shrink-0">
                                    {info.progressPercent}%
                                  </span>
                                </div>
                                <span className="text-[11px] text-stone-500 dark:text-stone-400 block font-normal">
                                  {info.isAllCompleted
                                    ? 'All routines complete'
                                    : `${info.completedCount} of ${info.totalCount} routines complete`}
                                </span>
                              </div>
                            </td>

                            {/* Column 4: Status */}
                            <td className="py-4 px-5">
                              {info.status === 'Ready for clearance' ? (
                                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                                  Ready for clearance
                                </span>
                              ) : info.status === 'Under review' ? (
                                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                                  Under review
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                                  In progress
                                </span>
                              )}
                            </td>

                            {/* Column 5: Actions */}
                            <td className="py-4 px-5 text-right sm:text-left">
                              {info.isAllCompleted ? (
                                <button
                                  type="button"
                                  id={`btn-review-clearance-${goat.id}`}
                                  onClick={() => handleOpenClearance(goat)}
                                  className="inline-flex items-center gap-1 px-4 py-2 bg-white dark:bg-stone-900 border border-[#0F4C3A] text-[#0F4C3A] dark:border-emerald-500 dark:text-emerald-400 hover:bg-[#0F4C3A] hover:text-white text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
                                >
                                  <span>Review clearance</span>
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  id={`btn-view-tasks-${goat.id}`}
                                  onClick={() => setSelectedGoatForTasks(goat)}
                                  className="inline-flex items-center gap-1 px-4 py-2 bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
                                >
                                  <span>Action</span>
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* STATUS LEGEND */}
          <div className="flex flex-wrap items-center gap-6 text-xs text-stone-600 dark:text-stone-400 pt-2 px-1">
            <span className="font-bold text-stone-700 dark:text-stone-300">Status:</span>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
              <span>Ready for clearance</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span>In progress</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
              <span>Under review</span>
            </div>
          </div>
        </div>
      ) : (
        /* ========================================================================= */
        /* ROUTINES TAB: STANDARD 30-DAY BIOSECURITY PROTOCOLS & SOP REFERENCE      */
        /* ========================================================================= */
        <div className="bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 rounded-2xl p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-stone-200 dark:border-stone-800">
            <div>
              <h3 className="text-lg font-bold text-stone-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#0F4C3A] dark:text-emerald-400" />
                <span>Standard 30-Day Biosecurity Quarantine Protocol</span>
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Quarantine activities are conducted across a full 30-day clinical observation timeline before releasing livestock to the general herd.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
              30-Day Protocol Work
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {DEFAULT_QUARANTINE_ROUTINES.map((routine, idx) => {
              const icons = [
                <Syringe key="1" className="w-4 h-4 text-emerald-600" />,
                <Stethoscope key="2" className="w-4 h-4 text-blue-600" />,
                <ShieldCheck key="3" className="w-4 h-4 text-amber-600" />,
                <Activity key="4" className="w-4 h-4 text-purple-600" />,
                <CheckSquare key="5" className="w-4 h-4 text-teal-600" />,
                <UserCheck key="6" className="w-4 h-4 text-rose-600" />,
              ];

              return (
                <div
                  key={routine.id}
                  className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-850/60 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-stone-900 dark:text-white flex items-center gap-2">
                      {icons[idx % icons.length]}
                      <span>Routine {idx + 1}</span>
                    </span>
                    <span className="px-2 py-0.5 rounded font-mono font-bold text-[10px] bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900">
                      Day {routine.dayOffset} of 30
                    </span>
                  </div>
                  <h4 className="font-semibold text-stone-800 dark:text-stone-200 text-xs">
                    {routine.name}
                  </h4>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
                    {routine.category === 'deworming' &&
                      'Broad-spectrum anthelmintic drench (e.g., Albendazole or Levamisole) to eliminate internal nematodes and barber pole worms.'}
                    {routine.category === 'checkup' &&
                      'Physical vitals audit: rectal temp (38.5–39.7°C), eye conjunctiva mucous membranes, pulse rate, and rumen motility inspection.'}
                    {routine.category === 'vaccine' &&
                      'Primary or booster CD&T immunization (Clostridium perfringens Types C & D and Tetanus toxoid vaccine).'}
                    {routine.category === 'hoof' &&
                      'Foot rot disinfection with 10% zinc sulfate footbath, hoof wall trimming, and ectoparasite / mange mite skin screening.'}
                    {routine.category === 'clearance' &&
                      'Final veterinary review and clinical health confirmation. Must be completed before release to General Herd.'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. MODAL: QUARANTINE TASKS / ACTIVITIES DRAWER (30-DAY TIMELINE)          */}
      {/* ========================================================================= */}
      {selectedGoatForTasks && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in select-none">
          <div
            className="w-full max-w-xl bg-white dark:bg-stone-900 rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden flex flex-col max-h-[92vh]"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-[#0F4C3A] to-[#146B52] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center font-bold text-lg">
                  {selectedGoatForTasks.gender === 'Male' ? '♂' : '♀'}
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                    <span>30-Day Quarantine Protocol: {selectedGoatForTasks.tag_number.replace(/^#+/, '')}</span>
                    {selectedGoatForTasks.name && (
                      <span className="text-xs font-normal text-white/80">
                        (&ldquo;{selectedGoatForTasks.name}&rdquo;)
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-white/80">
                    {selectedGoatForTasks.breed} · {getGoatQuarantineInfo(selectedGoatForTasks).penLocation} · Day {getGoatQuarantineInfo(selectedGoatForTasks).daysElapsed} of 30
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGoatForTasks(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* Progress Summary Card */}
              {(() => {
                const info = getGoatQuarantineInfo(selectedGoatForTasks);
                return (
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 space-y-3">
                    <div className="flex items-center justify-between font-bold">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#0F4C3A] dark:text-emerald-400" />
                        <span className="text-stone-800 dark:text-stone-200">
                          30-Day Protocol Progress:
                        </span>
                      </div>
                      <span className="font-mono text-sm text-[#0F4C3A] dark:text-emerald-400">
                        {info.completedCount} of {info.totalCount} completed ({info.progressPercent}%)
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-3 bg-stone-200 dark:bg-stone-750 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          info.isAllCompleted
                            ? 'bg-[#0F4C3A]'
                            : info.progressPercent < 50
                            ? 'bg-amber-500'
                            : 'bg-[#0F4C3A]'
                        }`}
                        style={{ width: `${info.progressPercent}%` }}
                      />
                    </div>

                    {/* Explanatory Notice */}
                    {info.isAllCompleted ? (
                      <div className="p-2.5 rounded-xl bg-emerald-100/80 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          <strong>All 30-day activities performed!</strong> This animal is now authorized to be released into the general herd.
                        </span>
                      </div>
                    ) : (
                      <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>
                          <strong>Quarantine Active:</strong> Day {info.daysElapsed} of 30 · {info.completedCount} of {info.totalCount} routines completed.
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* List of 6 Interactive Activities Scheduled Across 30 Days */}
              <div className="space-y-2">
                <span className="font-bold text-stone-800 dark:text-stone-200 block text-xs">
                  Quarantine Activities Across 30 Days (Tap to check / uncheck):
                </span>
                {(() => {
                  const info = getGoatQuarantineInfo(selectedGoatForTasks);
                  const intakeDate = new Date(info.startDateStr);

                  return (
                    <div className="space-y-2">
                      {info.routines.map((routine) => {
                        const targetDate = new Date(intakeDate);
                        targetDate.setDate(targetDate.getDate() + routine.dayOffset);
                        const targetDateStr = targetDate.toISOString().split('T')[0];

                        return (
                          <div
                            key={routine.id}
                            onClick={() =>
                              handleToggleRoutine(
                                selectedGoatForTasks.tag_number,
                                routine.id,
                                routine.completed
                              )
                            }
                            className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-all cursor-pointer ${
                              routine.completed
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-200'
                                : 'bg-white dark:bg-stone-850 border-stone-200 dark:border-stone-750 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              {routine.completed ? (
                                <CheckSquare className="w-5 h-5 text-emerald-600 shrink-0" />
                              ) : (
                                <Square className="w-5 h-5 text-stone-400 shrink-0" />
                              )}
                              <div>
                                <span
                                  className={`font-semibold block ${
                                    routine.completed
                                      ? 'line-through text-stone-500 dark:text-stone-400'
                                      : 'text-stone-900 dark:text-white'
                                  }`}
                                >
                                  {routine.name}
                                </span>
                                <span className="text-[11px] text-stone-500 dark:text-stone-400 font-mono">
                                  {routine.completed
                                    ? `Administered on ${routine.completed_date || targetDateStr} by ${
                                        routine.administered_by || currentUserName
                                      }`
                                    : `Scheduled: Day ${routine.dayOffset} of 30 (${targetDateStr})`}
                                </span>
                              </div>
                            </div>

                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded capitalize shrink-0 ${
                                routine.completed
                                  ? 'bg-emerald-200/80 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-200'
                                  : 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900'
                              }`}
                            >
                              {routine.completed ? 'Done' : `Day ${routine.dayOffset}`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Modal Footer: Move to Herd button (ONLY active when ALL activities complete) */}
            <div className="p-4 bg-stone-50 dark:bg-stone-850/80 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSelectedGoatForTasks(null)}
                className="px-4 py-2 text-stone-600 dark:text-stone-400 hover:text-stone-900 font-semibold text-xs cursor-pointer"
              >
                Close
              </button>

              {(() => {
                const info = getGoatQuarantineInfo(selectedGoatForTasks);
                if (info.isAllCompleted) {
                  return (
                    <button
                      type="button"
                      id="btn-move-to-herd-active"
                      onClick={() => {
                        handleOpenClearance(selectedGoatForTasks);
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer animate-bounce"
                    >
                      <UserCheck className="w-4 h-4 text-white" />
                      <span>Review Clearance &amp; Move to Herd &rarr;</span>
                    </button>
                  );
                }
                return (
                  <button
                    type="button"
                    disabled
                    id="btn-move-to-herd-disabled"
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-stone-200 dark:bg-stone-800 text-stone-400 dark:text-stone-500 font-bold text-xs rounded-xl cursor-not-allowed opacity-60"
                    title="All 6 quarantine activities across the 30-day work must be completed to move animal to herd"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Move to Herd ({info.completedCount}/{info.totalCount} Complete)</span>
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. MODAL: HERD CLEARANCE & RE-INTEGRATION CONFIRMATION                     */}
      {/* ========================================================================= */}
      {selectedGoatForClearance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in select-none">
          <div
            className="w-full max-w-lg bg-white dark:bg-stone-900 rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden flex flex-col max-h-[92vh]"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-emerald-700 to-teal-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center font-bold">
                  <ShieldCheck className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    Herd Clearance Approval
                  </h3>
                  <p className="text-xs text-white/80">
                    Re-integrate Goat {selectedGoatForClearance.tag_number.replace(/^#+/, '')} into General Herd
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGoatForClearance(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleConfirmClearance} className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* Goat Identity Summary */}
              <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between">
                <div>
                  <span className="font-bold text-sm text-stone-900 dark:text-white block font-mono">
                    {selectedGoatForClearance.tag_number.replace(/^#+/, '')}
                    {selectedGoatForClearance.name && (
                      <span className="font-sans font-normal text-xs text-stone-600 dark:text-stone-300 ml-1.5">
                        (&ldquo;{selectedGoatForClearance.name}&rdquo;)
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] text-stone-500">
                    {selectedGoatForClearance.breed} · {selectedGoatForClearance.gender} · Completed 30-Day Protocol
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-600 text-white shadow-2xs">
                  All 6 Routines Verified
                </span>
              </div>

              {/* Destination Group Selection */}
              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Destination Herd Group
                </label>
                {selectedGoatForClearance.group ? (
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                    <span className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold text-xs">
                      Group {selectedGoatForClearance.group}
                    </span>
                    <span className="text-xs text-stone-600 dark:text-stone-400">
                      Carried along from herd registration
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {(['A', 'B', 'C', 'D'] as const).map(grp => (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setClearanceTargetGroup(grp)}
                        className={`py-2 px-3 rounded-xl border text-center font-bold text-xs transition-all cursor-pointer ${
                          clearanceTargetGroup === grp
                            ? 'bg-[#0F4C3A] text-white border-[#0F4C3A] shadow-xs'
                            : 'bg-stone-50 dark:bg-stone-850 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                        }`}
                      >
                        Group {grp}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Destination Pen */}
              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Target Barn / General Pen *
                </label>
                <input
                  type="text"
                  required
                  value={clearanceTargetPen}
                  onChange={e => setClearanceTargetPen(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              {/* Attending Examiner */}
              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Attending Veterinary Examiner / Staff *
                </label>
                <input
                  type="text"
                  required
                  value={clearanceExaminer}
                  onChange={e => setClearanceExaminer(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              {/* Clearance Notes */}
              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Clinical Clearance Notes
                </label>
                <textarea
                  rows={2}
                  value={clearanceNotes}
                  onChange={e => setClearanceNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setSelectedGoatForClearance(null)}
                  className="px-4 py-2 rounded-xl text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800 font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingClearance}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <UserCheck className="w-4 h-4 text-white" />
                  <span>{isSubmittingClearance ? 'Releasing...' : 'Confirm Clearance & Move to Herd'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. MODAL: QUICK QUARANTINE ACTION MODAL (+ ISOLATE ANIMAL)                */}
      {/* ========================================================================= */}
      <QuarantineActionModal
        isOpen={isIsolateModalOpen}
        onClose={() => setIsIsolateModalOpen(false)}
      />

      {/* WhatsApp-Style Floating Action Button for Vet Frontline */}
      {activeRole === 'Vet' && (
        <button
          type="button"
          id="btn-isolate-animal-fab"
          onClick={() => setIsIsolateModalOpen(true)}
          aria-label="Isolate Animal"
          title="Isolate Animal"
          className="fixed bottom-20 right-4 sm:bottom-8 sm:right-8 z-40 w-14 h-14 rounded-2xl bg-[#25D366] hover:bg-[#20ba5a] active:scale-95 text-white flex items-center justify-center shadow-xl shadow-emerald-950/30 hover:shadow-2xl transition-all duration-150 cursor-pointer"
        >
          <Plus className="w-8 h-8 text-white stroke-[2.75]" />
        </button>
      )}
    </div>
  );
};
