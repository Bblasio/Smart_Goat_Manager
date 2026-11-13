import React, { useMemo, useState } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import {
  Activity,
  AlertCircle,
  ChevronRight,
  Stethoscope,
  ArrowUpRight,
  FileSpreadsheet,
  CheckSquare,
  Package,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert
} from 'lucide-react';
import { QuarantineActionModal } from '../components/QuarantineActionModal';
import { DashboardBanner } from '../components/DashboardBanner';
import { DashboardInsightsRow } from '../components/DashboardInsightsRow';
import { OneWeekWeatherForecast } from '../components/OneWeekWeatherForecast';
import { WeightTrendsChart } from '../components/WeightTrendsChart';
import { InventoryOverviewRow } from '../components/InventoryOverviewRow';
import { ProgressBar } from '../components/loaders';
import { KidNurseryWidget } from '../components/KidNurseryWidget';
import { FinancialCashFlowWidget } from '../components/FinancialCashFlowWidget';
import { calculateLivestockMetrics } from '../utils/livestockMetrics';

interface DashboardViewProps {
  onNavigateToRecords: () => void;
  onNavigateToFarmStaff?: () => void;
  onNavigateToReports: () => void;
  onNavigateToBreedingEstimator: (subTab?: string) => void;
  onOpenAddModal?: () => void;
  onNavigateToHealth?: (subTab?: string) => void;
  onNavigateToMortality?: () => void;
  onNavigateToTasks?: () => void;
  onNavigateToFeedSupply?: () => void;
  onNavigateToProfile?: () => void;
  onOpenAddHealthModal?: () => void;
  onOpenAddSaleModal?: () => void;
  onOpenAddExpenseModal?: () => void;
  onOpenNotificationModal?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigateToRecords,
  onNavigateToFarmStaff,
  onNavigateToReports,
  onNavigateToBreedingEstimator,
  onOpenAddModal,
  onNavigateToHealth,
  onNavigateToMortality,
  onNavigateToTasks,
  onNavigateToFeedSupply,
  onNavigateToProfile,
  onOpenAddHealthModal,
  onOpenAddSaleModal,
  onOpenAddExpenseModal,
  onOpenNotificationModal,
}) => {
  const {
    farmName,
    daysActive,
    goats,
    breeding,
    health,
    workers,
    sales,
    expenses,
    milk,
    kidGrowthRecords,
    firebaseUser,
    user,
    activeRole,
    activeStaffUser,
    mortalities,
    feeds,
    fodder,
    medications,
    machinery,
    farmInputs,
    stockMovements,
    quarantineRecords,
    logActivity,
    farmTasks,
    toggleTaskDone,
  } = useFarm();

  const { showToast } = useToast();
  const [isQuarantineModalOpen, setIsQuarantineModalOpen] = useState<boolean>(false);

  // Daily staff shift checklist state
  const todayDateStr = new Date().toISOString().split('T')[0];
  const [completedShiftTasks, setCompletedShiftTasks] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`sgm_shift_checklist_${todayDateStr}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleToggleShiftTask = async (taskText: string) => {
    const isCompleted = completedShiftTasks.includes(taskText);
    const updated = isCompleted
      ? completedShiftTasks.filter(t => t !== taskText)
      : [...completedShiftTasks, taskText];
    setCompletedShiftTasks(updated);
    try {
      localStorage.setItem(`sgm_shift_checklist_${todayDateStr}`, JSON.stringify(updated));
    } catch {}

    if (!isCompleted) {
      try {
        await logActivity(`Completed shift chore: ${taskText}`, 'Task', `Shift protocol verified for ${todayDateStr}`);
        showToast('Shift task checked off & logged to recent activities feed!', 'success');
      } catch {
        showToast('Shift task checked off!', 'success');
      }
    } else {
      showToast('Shift task reopened', 'info');
    }
  };

  // Farm Profile Completion Checklist
  const profileFields = [
    { key: 'farm_name', label: 'Farm Name', filled: Boolean(user?.farm_name?.trim() || farmName) },
    { key: 'owner_name', label: 'Owner / Manager', filled: Boolean(user?.owner_name?.trim() || user?.manager_name?.trim()) },
    { key: 'location', label: 'Location / County', filled: Boolean(user?.location?.trim()) },
    { key: 'phone', label: 'Contact Phone', filled: Boolean(user?.phone?.trim()) },
    { key: 'primary_breed', label: 'Primary Breed', filled: Boolean(user?.primary_breed?.trim()) },
    { key: 'farm_size', label: 'Farm Size / Scale', filled: Boolean(user?.farm_size?.trim() || user?.size?.trim()) },
  ];
  const filledCount = profileFields.filter(f => f.filled).length;
  const isProfileIncomplete = filledCount < profileFields.length;
  const completionPercentage = Math.round((filledCount / profileFields.length) * 100);
  const missingFields = profileFields.filter(f => !f.filled);

  // Accurate unified metrics calculation matching Animal Record Registry
  const livestock = useMemo(() => {
    return calculateLivestockMetrics({
      goats,
      sales,
      mortalities,
      breeding,
      quarantine: quarantineRecords,
      kidGrowthRecords,
    });
  }, [goats, sales, mortalities, breeding, quarantineRecords, kidGrowthRecords]);

  // Exclude sold and deceased goats from active on-farm herd metrics
  const soldOrDeadIdentifiers = useMemo(() => {
    const set = new Set<string>();
    goats.forEach(g => {
      const meta = livestock.metaMap.get(g.id);
      if (meta?.effectiveStatus === 'Sold' || meta?.effectiveStatus === 'Dead') {
        if (g.id) set.add(g.id.toUpperCase());
        if (g.tag_number) set.add(g.tag_number.trim().toUpperCase());
        if (g.name) set.add(g.name.trim().toUpperCase());
      }
    });
    return set;
  }, [goats, livestock]);

  const presentGoats = useMemo(() => {
    return goats.filter(g => {
      const meta = livestock.metaMap.get(g.id);
      return meta?.effectiveStatus !== 'Sold' && meta?.effectiveStatus !== 'Dead';
    });
  }, [goats, livestock]);

  // Confirmed active pregnancies strictly from Pregnancy & Kidding records (excluding sold/dead does)
  const confirmedPregnantDoes = useMemo(() => {
    const set = new Set<string>();
    breeding.forEach(b => {
      const isConfirmed = b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed';
      const isActive = b.status === 'Active' || !b.status;
      const notDelivered = b.status !== 'Delivered' && b.status !== 'Failed' && b.conception_status !== 'Failed';
      const cleanDam = (b.female_id || '').trim().toUpperCase();
      if (isConfirmed && isActive && notDelivered && cleanDam && !soldOrDeadIdentifiers.has(cleanDam)) {
        set.add(cleanDam);
      }
    });

    return set;
  }, [breeding, soldOrDeadIdentifiers]);


  const confirmedActiveBreeding = useMemo(() => {
    return breeding.filter(b => {
      const isConfirmed = b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed';
      const isActive = b.status === 'Active' || !b.status;
      const notDelivered = b.status !== 'Delivered' && b.status !== 'Failed';
      const cleanDam = (b.female_id || '').trim().toUpperCase();
      return isConfirmed && isActive && notDelivered && !soldOrDeadIdentifiers.has(cleanDam);
    });
  }, [breeding, soldOrDeadIdentifiers]);

  const isGoatPregnant = (g: any) => {
    const meta = livestock.metaMap.get(g.id);
    return meta?.effectiveStatus === 'Pregnant';
  };

  // Present kids from Nursery / Kid Growth Tracker (strictly excluding sold kids)
  const presentKids = useMemo(() => {
    return (kidGrowthRecords || []).filter(
      k =>
        k.status !== 'Sold' &&
        !soldOrDeadIdentifiers.has((k.kid_tag || '').toUpperCase()) &&
        !soldOrDeadIdentifiers.has((k.id || '').toUpperCase())
    );
  }, [kidGrowthRecords, soldOrDeadIdentifiers]);

  // Per user specification: Remaining number is status not sold, dead, or quarantine
  const totalGoats = livestock.remainingCount;

  // Next expected kidding from confirmed pregnancies (strictly excluding sold does)
  const sortedUpcomingBirths = [...confirmedActiveBreeding]
    .filter(b => Boolean(b.expected_birth))
    .sort((a, b) => new Date(a.expected_birth!).getTime() - new Date(b.expected_birth!).getTime());

  // -------------------------------------------------------------
  // 1. STAFF DASHBOARD: Concise, shift-focused, action-oriented
  // -------------------------------------------------------------
  if (activeRole === 'Staff') {
    const lowFeeds = feeds.filter(f => f.quantity <= (f.min_threshold || 10));
    const quarantinedGoatsCount = goats.filter(g => g.status === 'Quarantine').length;

    return (
      <div className="w-full px-3.5 sm:px-5 lg:px-6 py-4 sm:py-5 space-y-5 animate-in fade-in duration-200">
        {/* Staff Photographic Hero Banner */}
        <DashboardBanner
          farmName={farmName || 'Lula Farm'}
          userName={activeStaffUser?.full_name || 'kipchoge'}
          roleBadgeText="Staff"
          roleBadgeColorClass="bg-emerald-600"
          roleDescription="Field Operations & Livestock Care"
        />

        {/* Unified Population, Shift Health Status & Quick Actions */}
        <DashboardInsightsRow
          role="Staff"
          goats={goats}
          health={health}
          breeding={breeding}
          sales={sales}
          expenses={expenses}
          mortalities={mortalities}
          quarantineRecords={quarantineRecords}
          onNavigateToRecords={onNavigateToRecords}
          onNavigateToHealth={onNavigateToHealth}
          onNavigateToBreeding={(subTab?: string) => onNavigateToBreedingEstimator(typeof subTab === 'string' ? subTab : 'pregnancy_kidding')}
          onNavigateToReports={onNavigateToReports}
          onNavigateToFeedSupply={onNavigateToFeedSupply}
          onNavigateToTasks={onNavigateToTasks}
        />

        {/* 7-Day Weather Forecast Heading & Card */}
        <OneWeekWeatherForecast />

        {/* 3 Shift Priority Panels */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="p-4.5 rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/80 dark:border-emerald-800/50 shadow-2xs hover:border-emerald-400 dark:hover:border-emerald-700 transition-colors">
            <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Kids Nursery</span>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-2">
              {kidGrowthRecords.length}
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
              Growing kids under care
            </p>
          </div>

          <div
            onClick={onNavigateToTasks}
            className="p-4.5 rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/80 dark:border-emerald-800/50 shadow-2xs hover:border-amber-400 dark:hover:border-amber-700 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Shift Tasks</span>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white mt-2">
              Daily
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 flex items-center gap-1">
              <span>Routine chores</span>
              <ArrowUpRight className="w-3 h-3 text-amber-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </p>
          </div>

          <div
            onClick={() => setIsQuarantineModalOpen(true)}
            className="p-4.5 rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/80 dark:border-emerald-800/50 shadow-2xs hover:border-rose-400 dark:hover:border-rose-700 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Quarantine Bay</span>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white mt-2">
              {livestock.quarantineCount}
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
              {livestock.quarantineCount > 0 ? 'Active isolation cases' : 'No active isolation'}
            </p>
          </div>
        </div>

        {/* 4 Direct Work Action Cards */}
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Quick Shift Actions
            </h2>
            <span className="text-[11px] text-stone-400">Operational Shortcuts</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={onNavigateToTasks}
              className="p-4.5 rounded-2xl bg-white dark:bg-stone-900 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 border border-stone-200/90 hover:border-emerald-300 dark:border-stone-800 dark:hover:border-emerald-800 text-left transition-all cursor-pointer group shadow-2xs"
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 shadow-2xs">
                  <CheckSquare className="w-5 h-5" />
                </span>
                <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                Daily Shift Tasks
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 line-clamp-2">
                Scheduled chores, watering, pen cleaning, and grazing schedules.
              </p>
            </button>

            <button
              type="button"
              onClick={onNavigateToFeedSupply}
              className="p-4.5 rounded-2xl bg-white dark:bg-stone-900 hover:bg-amber-50/50 dark:hover:bg-amber-950/20 border border-stone-200/90 hover:border-amber-300 dark:border-stone-800 dark:hover:border-amber-800 text-left transition-all cursor-pointer group shadow-2xs"
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 shadow-2xs">
                  <Package className="w-5 h-5" />
                </span>
                <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-amber-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors">
                Feeding &amp; Supplies
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 line-clamp-2">
                Check feed stockpiles, pasture fodder levels, and daily rations.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateToHealth?.()}
              className="p-4.5 rounded-2xl bg-white dark:bg-[#131F1A] hover:bg-teal-50/50 dark:hover:bg-teal-950/20 border border-emerald-200/85 hover:border-teal-400 dark:border-emerald-800/50 dark:hover:border-teal-700 text-left transition-all cursor-pointer group shadow-2xs"
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="p-2.5 rounded-xl bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 shadow-2xs">
                  <Stethoscope className="w-5 h-5" />
                </span>
                <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-teal-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
                Health &amp; Checkups
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 line-clamp-2">
                Log veterinary observations, treatments, and vaccine doses.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setIsQuarantineModalOpen(true)}
              className="p-4.5 rounded-2xl bg-white dark:bg-[#131F1A] hover:bg-rose-50/50 dark:hover:bg-rose-950/20 border border-emerald-200/85 hover:border-rose-300 dark:border-emerald-800/50 dark:hover:border-rose-800 text-left transition-all cursor-pointer group shadow-2xs"
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 shadow-2xs">
                  <ShieldAlert className="w-5 h-5" />
                </span>
                <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-rose-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-rose-700 dark:group-hover:text-rose-400 transition-colors">
                Quarantine Livestock
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 line-clamp-2">
                Isolate clinical cases or incoming stock into secure biosecurity pens.
              </p>
            </button>
          </div>
        </div>

        {/* Focused Operational Panels for Staff */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Shift Priority Checklist */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-100 dark:border-stone-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                      Today's Standard Shift Checklist
                    </h3>
                    <p className="text-[11px] text-stone-400">5 Daily Operational Protocols</p>
                  </div>
                </div>
                {onNavigateToTasks && (
                  <button
                    type="button"
                    onClick={onNavigateToTasks}
                    className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
                  >
                    View Tasks &rarr;
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {[
                  'Morning herd health & demeanor walk-through in all pens',
                  'Inspect freshwater supply and scrub water troughs',
                  'Nursery supplemental milk and creep feed for young kids',
                  'Paddock rotation inspection and boundary fence check',
                  'Evening head count and secure barn lock-in',
                ].map((task, idx) => {
                  const isDone = completedShiftTasks.includes(task);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleToggleShiftTask(task)}
                      className={`w-full flex items-start gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        isDone
                          ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                          : 'bg-stone-50/80 hover:bg-stone-100/70 dark:bg-stone-800/40 dark:hover:bg-stone-800/70 border-stone-200/60 dark:border-stone-800'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md text-[11px] font-bold border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                          isDone
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white dark:bg-stone-800 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                        }`}
                      >
                        {isDone ? '✓' : idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-xs font-medium leading-relaxed ${
                            isDone
                              ? 'line-through text-stone-400 dark:text-stone-500'
                              : 'text-stone-700 dark:text-stone-300'
                          }`}
                        >
                          {task}
                        </p>
                        {isDone && (
                          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                            Completed this shift
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800 text-[11px] text-stone-400 flex items-center justify-between">
              <span>Standard operating procedure</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold font-mono">Shift Active</span>
            </div>
          </div>

          {/* Assigned Shift Tasks from Database */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-emerald-100 dark:border-emerald-800/40">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold">
                    <CheckSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                      Assigned Shift Chores
                    </h3>
                    <p className="text-[11px] text-stone-400">Scheduled by Manager &amp; Due Today</p>
                  </div>
                </div>
                {onNavigateToTasks && (
                  <button
                    type="button"
                    onClick={onNavigateToTasks}
                    className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
                  >
                    Task Board &rarr;
                  </button>
                )}
              </div>

              {farmTasks.filter(t => !t.is_completed).length > 0 ? (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {farmTasks
                    .filter(t => !t.is_completed)
                    .slice(0, 5)
                    .map(task => (
                      <div
                        key={task.id}
                        className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/70 dark:border-stone-800 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-stone-900 dark:text-white truncate">
                            {task.title}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                            <span className="capitalize">{task.category || 'Routine'}</span>
                            <span>•</span>
                            <span>Due: {task.due_date || 'Today'}</span>
                            {(task.urgency === 'urgent' || task.urgency === 'high' || task.is_important) && (
                              <span className="px-1.5 py-0.2 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 text-[10px] font-bold">
                                High
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await toggleTaskDone(task.id, true, task.title);
                              showToast(`Checked off task: "${task.title}"`, 'success');
                            } catch {
                              showToast('Failed to complete task', 'error');
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors shrink-0 cursor-pointer shadow-2xs"
                        >
                          Mark Done
                        </button>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/80 dark:border-stone-800 text-center">
                  <ShieldCheck className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                  <p className="text-xs font-bold text-stone-900 dark:text-stone-200">
                    All scheduled tasks up to date!
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    No pending chore alerts in the system for this shift.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800 text-[11px] text-stone-400 flex items-center justify-between">
              <span>Realtime chore sync</span>
              <span className="text-stone-700 dark:text-stone-300 font-semibold font-mono">
                {farmTasks.filter(t => !t.is_completed).length} pending chore(s)
              </span>
            </div>
          </div>
        </div>

        {/* Quarantine Bay Watch & Recent Shift Activities Stream */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Active Quarantine Bay Watch */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-100 dark:border-stone-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 flex items-center justify-center font-bold">
                    <ShieldAlert className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                      Active Quarantine &amp; Isolation Watch
                    </h3>
                    <p className="text-[11px] text-stone-400">Biosecurity &amp; Livestock Isolation Pen Monitoring</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsQuarantineModalOpen(true)}
                  className="text-xs text-rose-600 dark:text-rose-400 hover:underline font-semibold cursor-pointer"
                >
                  Manage Bay &rarr;
                </button>
              </div>

              {quarantineRecords.filter(q => q.status === 'Active').length > 0 ? (
                <div className="space-y-2.5">
                  {quarantineRecords
                    .filter(q => q.status === 'Active')
                    .map(q => (
                      <div
                        key={q.id}
                        className="p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/50 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-bold text-rose-950 dark:text-rose-200">
                            Goat {q.goat_id?.replace(/^#+/, '')} {q.goat_name ? `(${q.goat_name})` : ''}
                          </p>
                          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                            Pen: {q.pen_location} • Reason: {q.reason}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-200 dark:bg-rose-900/60 text-rose-900 dark:text-rose-200">
                          Isolation
                        </span>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/80 dark:border-stone-800 text-center">
                  <ShieldCheck className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                  <p className="text-xs font-bold text-stone-900 dark:text-stone-200">
                    No animals in quarantine
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    Biosecurity status clear. All livestock are in general pens.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800 text-[11px] text-stone-400 flex items-center justify-between">
              <span>Biosecurity Protocol</span>
              <span className="text-rose-600 dark:text-rose-400 font-semibold font-mono">
                {livestock.quarantineCount} in isolation
              </span>
            </div>
          </div>
        </div>

        {/* Quarantine Action Modal */}
        <QuarantineActionModal
          isOpen={isQuarantineModalOpen}
          onClose={() => setIsQuarantineModalOpen(false)}
        />
      </div>
    );
  }

  // -------------------------------------------------------------
  // 2. MANAGER DASHBOARD: Flock supervision & inventory control
  // -------------------------------------------------------------
  if ((activeRole as string) === 'Manager') {
    const lowFeeds = feeds.filter(f => f.quantity <= (f.min_threshold || 10));
    const totalAnimals = presentGoats.length + kidGrowthRecords.length;
    const quarantinedGoatsCount = goats.filter(g => g.status === 'Quarantine').length;

    return (
      <div className="w-full px-3.5 sm:px-5 lg:px-6 py-4 sm:py-5 space-y-5 animate-in fade-in duration-200">
        {/* Manager Photographic Hero Banner */}
        <DashboardBanner
          farmName={farmName || 'Lula Farm'}
          userName={activeStaffUser?.full_name || user?.owner_name || 'kipchoge'}
          roleBadgeText="Manager"
          roleBadgeColorClass="bg-emerald-700"
          roleDescription="Flock Supervisor"
        />

        {/* Unified Population, Shift Health Status & Quick Actions */}
        <DashboardInsightsRow
          role="Staff"
          goats={goats}
          health={health}
          breeding={breeding}
          sales={sales}
          expenses={expenses}
          mortalities={mortalities}
          quarantineRecords={quarantineRecords}
          onNavigateToRecords={onNavigateToRecords}
          onNavigateToHealth={onNavigateToHealth}
          onNavigateToBreeding={(subTab?: string) => onNavigateToBreedingEstimator(typeof subTab === 'string' ? subTab : 'pregnancy_kidding')}
          onNavigateToReports={onNavigateToReports}
          onNavigateToFeedSupply={onNavigateToFeedSupply}
          onNavigateToTasks={onNavigateToTasks}
        />

        {/* 7-Day Weather Forecast Heading & Card */}
        <OneWeekWeatherForecast />

        {/* 3 Manager Oversight KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div
            onClick={() => setIsQuarantineModalOpen(true)}
            className="p-4.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 shadow-2xs hover:border-amber-400 dark:hover:border-amber-700 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Quarantine Bay</span>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white mt-2">
              {livestock.quarantineCount}
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 flex items-center gap-1">
              <span>{livestock.quarantineCount > 0 ? 'Active isolation cases' : 'No active quarantine'}</span>
              <ArrowUpRight className="w-3 h-3 text-amber-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </p>
          </div>

          <div
            onClick={onNavigateToFeedSupply}
            className="p-4.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 shadow-2xs hover:border-amber-400 dark:hover:border-amber-700 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Feed Stockpile</span>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white mt-2">
              {feeds.length + fodder.length} Items
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
              {lowFeeds.length > 0 ? `${lowFeeds.length} items low stock` : 'Healthy stockpile'}
            </p>
          </div>

          <div
            onClick={onNavigateToTasks}
            className="p-4.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 shadow-2xs hover:border-emerald-400 dark:hover:border-emerald-700 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Staff Operations</span>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white mt-2">
              Active Shift
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
              Operational supervision
            </p>
          </div>
        </div>

        {/* Manager Quick Navigation Shortcuts */}
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Managerial Shortcuts
            </h2>
            <span className="text-[11px] text-stone-400">Oversight &amp; Auditing</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={onNavigateToTasks}
              className="p-4.5 rounded-2xl bg-white dark:bg-stone-900 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 border border-stone-200/90 hover:border-emerald-300 dark:border-stone-800 dark:hover:border-emerald-800 text-left transition-all cursor-pointer group shadow-2xs"
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 shadow-2xs">
                  <CheckSquare className="w-5 h-5" />
                </span>
                <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                Staff Task Supervision
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 line-clamp-2">
                Assign and inspect chores, pen assignments, and task completion.
              </p>
            </button>

            <button
              type="button"
              onClick={onNavigateToFeedSupply}
              className="p-4.5 rounded-2xl bg-white dark:bg-stone-900 hover:bg-amber-50/50 dark:hover:bg-amber-950/20 border border-stone-200/90 hover:border-amber-300 dark:border-stone-800 dark:hover:border-amber-800 text-left transition-all cursor-pointer group shadow-2xs"
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 shadow-2xs">
                  <Package className="w-5 h-5" />
                </span>
                <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-amber-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors">
                Feed Stockpile Audit
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 line-clamp-2">
                Verify fodder levels, restock alerts, and daily rations.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateToHealth?.()}
              className="p-4.5 rounded-2xl bg-white dark:bg-[#131F1A] hover:bg-teal-50/50 dark:hover:bg-teal-950/20 border border-emerald-200/85 hover:border-teal-400 dark:border-emerald-800/50 dark:hover:border-teal-700 text-left transition-all cursor-pointer group shadow-2xs"
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="p-2.5 rounded-xl bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 shadow-2xs">
                  <Stethoscope className="w-5 h-5" />
                </span>
                <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-teal-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
                Veterinary &amp; Health Care
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 line-clamp-2">
                Clinical observations, treatments, and herd vaccination logs.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setIsQuarantineModalOpen(true)}
              className="p-4.5 rounded-2xl bg-white dark:bg-stone-900 hover:bg-rose-50/50 dark:hover:bg-rose-950/20 border border-stone-200/90 hover:border-rose-300 dark:border-stone-800 dark:hover:border-rose-800 text-left transition-all cursor-pointer group shadow-2xs"
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 shadow-2xs">
                  <ShieldAlert className="w-5 h-5" />
                </span>
                <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-rose-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-rose-700 dark:group-hover:text-rose-400 transition-colors">
                Quarantine &amp; Biosecurity
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 line-clamp-2">
                Isolate clinical cases or incoming stock into monitored isolation.
              </p>
            </button>
          </div>
        </div>

        {/* 4 Focused Managerial Operational Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Staff Task Supervision & Chores Progress */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-100 dark:border-stone-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold">
                    <CheckSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                      Staff Operations Supervision
                    </h3>
                    <p className="text-[11px] text-stone-400">Shift Execution &amp; Task Completion Rate</p>
                  </div>
                </div>
                {onNavigateToTasks && (
                  <button
                    type="button"
                    onClick={onNavigateToTasks}
                    className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
                  >
                    Manage Tasks &rarr;
                  </button>
                )}
              </div>

              {/* Progress Summary */}
              {(() => {
                const total = farmTasks.length;
                const completed = farmTasks.filter(t => t.is_completed).length;
                const pending = total - completed;
                const pct = total > 0 ? Math.round((completed / total) * 100) : 100;
                return (
                  <div className="mb-4">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-stone-600 dark:text-stone-300">
                        Shift Chore Progress
                      </span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                        {pct}% ({completed}/{total} Done)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })()}

              {farmTasks.filter(t => !t.is_completed).length > 0 ? (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {farmTasks
                    .filter(t => !t.is_completed)
                    .slice(0, 4)
                    .map(task => (
                      <div
                        key={task.id}
                        className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/70 dark:border-stone-800 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-stone-900 dark:text-white truncate">
                            {task.title}
                          </p>
                          <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-0.5">
                            Scheduled by: <strong className="text-stone-700 dark:text-stone-300">{task.created_by || 'Manager'}</strong> • Due: {task.due_date}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 shrink-0">
                          Pending
                        </span>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/80 dark:border-stone-800 text-center">
                  <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto mb-1" />
                  <p className="text-xs font-bold text-stone-800 dark:text-stone-200">
                    All assigned tasks completed
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800 text-[11px] text-stone-400 flex items-center justify-between">
              <span>Staff Chore Supervision</span>
              <span className="text-stone-700 dark:text-stone-300 font-semibold font-mono">
                {workers.filter(w => w.role === 'Staff').length} field staff active
              </span>
            </div>
          </div>

          {/* Active Gestation & Upcoming Deliveries */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-emerald-100 dark:border-emerald-800/40">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                      Live Gestation &amp; Kidding Watch
                    </h3>
                    <p className="text-[11px] text-stone-400">Pregnancy Countdown &amp; Nursery Prep</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateToBreedingEstimator('pregnancy_kidding')}
                  className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
                >
                  Breeding Hub &rarr;
                </button>
              </div>

              {sortedUpcomingBirths.length > 0 ? (
                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {sortedUpcomingBirths.slice(0, 4).map(b => {
                    const daysLeft = b.expected_birth
                      ? Math.ceil((new Date(b.expected_birth).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
                      : null;
                    return (
                      <div
                        key={b.id}
                        className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-bold text-emerald-950 dark:text-emerald-200">
                            Doe {b.female_id?.replace(/^#+/, '')}
                          </p>
                          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                            Sire {b.male_id ? b.male_id.replace(/^#+/, '') : 'Buck'} • Due: {b.expected_birth}
                          </p>
                        </div>
                        <span className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                          daysLeft !== null && daysLeft <= 7
                            ? 'bg-rose-200 dark:bg-rose-900/60 text-rose-900 dark:text-rose-200'
                            : 'bg-emerald-200 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200'
                        }`}>
                          {daysLeft !== null ? (daysLeft <= 0 ? 'Due Today' : `${daysLeft}d to delivery`) : 'Confirmed'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40 text-center">
                  <Activity className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                  <p className="text-xs font-bold text-stone-900 dark:text-stone-200">
                    No confirmed kiddings pending
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    Schedule matings in the Breeding Estimator to track gestation cycles.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-emerald-100 dark:border-emerald-800/40 text-[11px] text-stone-400 flex items-center justify-between">
              <span>Reproductive Cycle</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold font-mono">
                {confirmedPregnantDoes.size} pregnant does confirmed
              </span>
            </div>
          </div>
        </div>

        {/* 2 Additional Manager Oversight Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Feed & Inventory Reorder Watch */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-100 dark:border-stone-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center font-bold">
                    <Package className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                      Feed &amp; Inventory Watch
                    </h3>
                    <p className="text-[11px] text-stone-400">Stockpile &amp; Restock Thresholds</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onNavigateToFeedSupply}
                  className="text-xs text-amber-600 dark:text-amber-400 hover:underline font-semibold"
                >
                  Feed Ledger &rarr;
                </button>
              </div>

              {lowFeeds.length > 0 ? (
                <div className="space-y-2">
                  {lowFeeds.map(f => (
                    <div
                      key={f.id}
                      className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-bold text-amber-950 dark:text-amber-200">
                          {f.name}
                        </span>
                        <span className="text-stone-500 dark:text-stone-400 ml-2">
                          {f.category || 'Feed'}
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-amber-200 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200">
                        {f.quantity} {f.unit} left
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/80 dark:border-stone-800 text-center">
                  <ShieldCheck className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                  <p className="text-xs font-bold text-stone-900 dark:text-stone-200">
                    Stock levels are adequate
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    All feed items are currently above minimum reorder thresholds.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800 text-[11px] text-stone-400 flex items-center justify-between">
              <span>Automated inventory monitor</span>
              <span className="text-stone-600 dark:text-stone-400 font-semibold font-mono">{feeds.length + fodder.length} items tracked</span>
            </div>
          </div>
        </div>

        {/* Quarantine Action Modal */}
        <QuarantineActionModal
          isOpen={isQuarantineModalOpen}
          onClose={() => setIsQuarantineModalOpen(false)}
        />
      </div>
    );
  }

  // -------------------------------------------------------------
  // 3. OWNER / EXECUTIVE DASHBOARD (Default full dashboard)
  // -------------------------------------------------------------
  return (
    <div className="w-full px-3.5 sm:px-5 lg:px-6 py-4 sm:py-5 space-y-4 sm:space-y-5">
      {/* Photographic Hero Banner matching reference */}
      <DashboardBanner
        farmName={farmName || 'Lula Farm'}
        userName={user?.owner_name || 'kipchoge'}
        roleBadgeText="Admin"
        roleBadgeColorClass="bg-emerald-700"
        roleDescription="Executive Herd Operations & Strategy"
      />

      {/* Unified Population, Health Alerts & Quick Summary (Replaces Executive Summary) */}
      <DashboardInsightsRow
        role="Owner"
        goats={goats}
        health={health}
        breeding={breeding}
        sales={sales}
        expenses={expenses}
        mortalities={mortalities}
        quarantineRecords={quarantineRecords}
        onNavigateToRecords={onNavigateToRecords}
        onNavigateToHealth={onNavigateToHealth}
        onNavigateToBreeding={(subTab?: string) => onNavigateToBreedingEstimator(typeof subTab === 'string' ? subTab : 'pregnancy_kidding')}
        onNavigateToReports={onNavigateToReports}
        onNavigateToFeedSupply={onNavigateToFeedSupply}
        onNavigateToTasks={onNavigateToTasks}
      />

      {/* 7-Day Weather Forecast Heading & Card */}
      <OneWeekWeatherForecast />

      {/* Secondary Alerts & Profile Prompt if needed */}
      <div>
        {/* Farmer Profile Completion Notification for Newly Created / Incomplete Accounts */}
        {isProfileIncomplete && (
          <div className="mt-6 p-5 sm:p-6 rounded-2xl bg-[#FAEEDA] dark:bg-[#412402] border border-[#E3E1D8] dark:border-[#33322E] shadow-none">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-xl bg-[#854F0B] dark:bg-[#EF9F27] text-white">
                    <AlertCircle className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-medium tracking-wide uppercase text-[#854F0B] dark:text-[#EF9F27]">
                    Action Required: Complete Farm Profile ({filledCount}/{profileFields.length} Completed • {completionPercentage}%)
                  </span>
                </div>
                <h3 className="text-base font-medium text-[#1F1F1D] dark:text-[#F1F0EA]">
                  Finish setting up your farm details to unlock full reports & certificates
                </h3>
                <p className="text-xs text-[#5F5E5A] dark:text-[#B4B2A9] leading-relaxed">
                  Your account is created, but key farm profile details ({missingFields.map(f => f.label).join(', ')}) are not filled yet. Complete your profile to ensure official pedigree export sheets, veterinary receipts, and sales contracts show verified farm contact information.
                </p>
                <ProgressBar
                  value={completionPercentage}
                  max={100}
                  className="w-full sm:w-72 mt-2"
                  trackClassName="bg-[#E3E1D8] dark:bg-[#33322E]"
                  barClassName="bg-[#854F0B] dark:bg-[#EF9F27]"
                />
              </div>
              {onNavigateToProfile && (
                <button
                  type="button"
                  id="btn-dashboard-complete-profile"
                  onClick={onNavigateToProfile}
                  className="px-4 py-2.5 bg-[#854F0B] hover:bg-[#6e4109] dark:bg-[#EF9F27] dark:hover:bg-[#db8f1f] text-white dark:text-[#161615] rounded-xl text-xs font-medium transition-all shrink-0 flex items-center gap-1.5"
                >
                  <span>Complete Farm Profile</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Empty Herd State for New Accounts */}
        {totalGoats === 0 && (
          <div className="mt-6 p-6 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-2xs mb-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                  Farm Records Ready
                </div>
                <h3 className="text-lg font-bold text-stone-900 dark:text-white">
                  Welcome to Your Farm Management System!
                </h3>
                <p className="text-stone-600 dark:text-stone-300 text-xs mt-1 max-w-xl leading-relaxed">
                  Your farm records are ready. You can inspect your herd records or import existing spreadsheet records (Excel/CSV) into your real-time database.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  id="btn-empty-import-excel"
                  onClick={onNavigateToRecords}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors shadow-xs flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-white" />
                  <span>Go to Herd Records</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Inventory Overview (Replaces Feed & Veterinary Supply Status, structured with 3 cards taking data from stock overview) */}
      <InventoryOverviewRow
        feeds={feeds}
        machinery={machinery}
        farmInputs={farmInputs}
        stockMovements={stockMovements}
        fodder={fodder}
        medications={medications}
        onNavigateToFeedSupply={onNavigateToFeedSupply || onNavigateToRecords}
      />

      {/* Feature: Kid Nursery & Average Daily Gain (ADG) Benchmark */}
      <KidNurseryWidget
        onNavigateToRecords={onNavigateToRecords}
        onNavigateToBreeding={onNavigateToBreedingEstimator}
      />

      {/* Primary Analytical Row: 6-Month Weight Trends Chart */}
      <WeightTrendsChart goats={goats} healthRecords={health} />

      {/* 6-Month Cash Flow Trend & Operating Expense Distribution (As per reference) */}
      <FinancialCashFlowWidget
        onNavigateToReports={onNavigateToReports}
        onNavigateToRecords={onNavigateToRecords}
        onOpenAddSaleModal={onOpenAddSaleModal}
        onOpenAddExpenseModal={onOpenAddExpenseModal}
      />

      {/* Quarantine Action Modal */}
      <QuarantineActionModal
        isOpen={isQuarantineModalOpen}
        onClose={() => setIsQuarantineModalOpen(false)}
      />
    </div>
  );
};
