import React, { useMemo, useState } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import {
  PawPrint,
  Users,
  Baby,
  Activity,
  AlertTriangle,
  AlertCircle,
  TrendingUp,
  PieChart as PieIcon,
  BarChart3,
  Calendar,
  ChevronRight,
  Droplet,
  Stethoscope,
  ArrowUpRight,
  FileSpreadsheet,
  Bell,
  Pin,
  SlidersHorizontal,
  LayoutGrid,
  CheckSquare,
  Package,
  ClipboardList,
  HeartPulse,
  CheckCircle2,
  Clock,
  ShieldCheck,
  ShieldAlert
} from 'lucide-react';
import { QuarantineActionModal } from '../components/QuarantineActionModal';
import { RecentActivitiesSection } from '../components/RecentActivitiesSection';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid
} from 'recharts';
import { DashboardSummaryCard } from '../components/DashboardSummaryCard';
import { WeightTrendsChart } from '../components/WeightTrendsChart';
import { RecentActivities } from '../components/RecentActivities';
import { LocalFarmWeatherWidget } from '../components/LocalFarmWeatherWidget';
import { RecentSalesFeed } from '../components/RecentSalesFeed';
import { FeedSupplyAlertWidget } from '../components/FeedSupplyAlertWidget';
import { QuarantineMonitorWidget } from '../components/QuarantineMonitorWidget';
import { KidNurseryWidget } from '../components/KidNurseryWidget';
import { FinancialCashFlowWidget } from '../components/FinancialCashFlowWidget';
import { RecentUsersMonitor } from '../components/RecentUsersMonitor';
import {
  DashboardCustomizerModal,
  DashboardWidgetId,
  DEFAULT_PINNED_WIDGETS,
  ALL_DASHBOARD_WIDGETS
} from '../components/DashboardCustomizerModal';
import { formatActiveDuration } from '../utils/dateHelper';
import { calculateLivestockMetrics } from '../utils/livestockMetrics';

interface DashboardViewProps {
  onNavigateToRecords: () => void;
  onNavigateToFarmStaff?: () => void;
  onNavigateToReports: () => void;
  onNavigateToBreedingEstimator: (subTab?: string) => void;
  onOpenAddModal?: () => void;
  onNavigateToHealth?: () => void;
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

  // Confirmed active pregnancies from Pregnancy & Kidding records + herd pregnant status (strictly excluding sold/dead does)
  const confirmedPregnantDoes = useMemo(() => {
    const set = new Set<string>();
    breeding.forEach(b => {
      const isConfirmed = b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed';
      const isActive = b.status === 'Active' || !b.status;
      const notDelivered = b.status !== 'Delivered' && b.status !== 'Failed';
      const cleanDam = (b.female_id || '').trim().toUpperCase();
      if (isConfirmed && isActive && notDelivered && cleanDam && !soldOrDeadIdentifiers.has(cleanDam)) {
        set.add(cleanDam);
      }
    });

    goats.forEach(g => {
      if (g.status === 'Pregnant' && g.gender?.toLowerCase().startsWith('f')) {
        const cleanTag = (g.tag_number || '').trim().toUpperCase();
        const cleanId = (g.id || '').trim().toUpperCase();
        if (!soldOrDeadIdentifiers.has(cleanTag) && !soldOrDeadIdentifiers.has(cleanId)) {
          if (cleanTag) set.add(cleanTag);
          else if (cleanId) set.add(cleanId);
        }
      }
    });

    return set;
  }, [breeding, goats, soldOrDeadIdentifiers]);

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
  const totalHerdRemaining = livestock.remainingCount;
  const totalGoats = livestock.remainingCount;
  const pregnantCount = livestock.pregnantCount;
  const activeGoats = livestock.activeCount;
  const males = livestock.malesCount;
  const females = livestock.femalesCount;
  const totalWorkers = workers.length;

  const today = new Date();

  // Next expected kidding from confirmed pregnancies (strictly excluding sold does)
  const sortedUpcomingBirths = [...confirmedActiveBreeding]
    .filter(b => Boolean(b.expected_birth))
    .sort((a, b) => new Date(a.expected_birth!).getTime() - new Date(b.expected_birth!).getTime());
  const nextDelivery = sortedUpcomingBirths[0];
  const nextDeliveryDays = nextDelivery
    ? Math.ceil((new Date(nextDelivery.expected_birth).getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
    : null;

  // Today's milk production
  const todayStr = today.toISOString().split('T')[0];
  const todayMilk = milk
    .filter(m => m.date === todayStr)
    .reduce((sum, m) => sum + (m.total_liters || 0), 0);

  // Gender Chart Data (reflecting only active, unsold herd including kids)
  const genderData = [
    { name: 'Female Goats & Kids', value: females, color: '#10b981' },
    { name: 'Male Goats & Kids', value: males, color: '#3b82f6' },
  ].filter(d => d.value > 0);

  // Breeding Activity Trend by Month
  const monthCounts: Record<string, number> = {};
  breeding.forEach(b => {
    const dStr = b.mating_date;
    if (!dStr) return;
    try {
      const date = new Date(dStr);
      const monthStr = date.toLocaleString('default', { month: 'short' });
      monthCounts[monthStr] = (monthCounts[monthStr] || 0) + 1;
    } catch {
      // ignore
    }
  });

  const breedingTrendData = Object.entries(monthCounts).map(([month, count]) => ({
    month,
    Matings: count,
  }));

  // Customizable Dashboard Pinned Widgets State (Graphs & Activity Summaries)
  const [pinnedWidgetIds, setPinnedWidgetIds] = useState<DashboardWidgetId[]>(() => {
    try {
      const saved = localStorage.getItem('smartgoat_pinned_widgets_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_PINNED_WIDGETS;
  });

  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);

  const handleSavePinnedWidgets = (newIds: DashboardWidgetId[]) => {
    setPinnedWidgetIds(newIds);
    try {
      localStorage.setItem('smartgoat_pinned_widgets_v2', JSON.stringify(newIds));
    } catch {
      // ignore
    }
  };

  const handleTogglePin = (id: DashboardWidgetId) => {
    const next = pinnedWidgetIds.includes(id)
      ? pinnedWidgetIds.filter(item => item !== id)
      : [...pinnedWidgetIds, id];
    handleSavePinnedWidgets(next);
  };

  const renderDemographicsCard = () => (
    <div className="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs transition-colors flex flex-col justify-between">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h4 className="text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
            <PieIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Herd Demographics</span>
          </h4>
          <p className="text-xs text-stone-500 dark:text-stone-400">Gender ratio for reproduction management</p>
        </div>
        {!pinnedWidgetIds.includes('demographics') && (
          <button
            type="button"
            onClick={() => handleTogglePin('demographics')}
            className="text-[11px] text-stone-400 hover:text-emerald-600 dark:hover:text-emerald-400 font-semibold px-2 py-1 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center gap-1"
            title="Pin to top"
          >
            <Pin className="w-3 h-3" />
            <span>Pin</span>
          </button>
        )}
      </div>

      <div className="h-60 w-full flex items-center justify-center">
        {genderData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={genderData}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={80}
                paddingAngle={4}
                dataKey="value"
              >
                {genderData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1c1917',
                  color: '#fff',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Legend verticalAlign="bottom" height={36} iconType="circle" />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-xs text-stone-400 dark:text-stone-500">No goats recorded yet.</div>
        )}
      </div>

      <div className="pt-3 border-t border-stone-100 dark:border-stone-800 text-xs text-stone-500 dark:text-stone-400 flex justify-between">
        <span>Females: {females} ({totalGoats > 0 ? Math.round((females / totalGoats) * 100) : 0}%)</span>
        <span>Males: {males} ({totalGoats > 0 ? Math.round((males / totalGoats) * 100) : 0}%)</span>
      </div>
    </div>
  );

  const renderBreedingActivityCard = () => (
    <div className="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs transition-colors">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h4 className="text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Monthly Breeding Activity</span>
          </h4>
          <p className="text-xs text-stone-500 dark:text-stone-400">Number of logged services / matings</p>
        </div>
        {!pinnedWidgetIds.includes('breeding_trends') && (
          <button
            type="button"
            onClick={() => handleTogglePin('breeding_trends')}
            className="text-[11px] text-stone-400 hover:text-emerald-600 dark:hover:text-emerald-400 font-semibold px-2 py-1 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center gap-1"
            title="Pin to top"
          >
            <Pin className="w-3 h-3" />
            <span>Pin</span>
          </button>
        )}
      </div>

      <div className="h-60 w-full">
        {breedingTrendData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={breedingTrendData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-stone-100 dark:text-stone-800" />
              <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} />
              <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1c1917',
                  color: '#fff',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="Matings" fill="#10b981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex items-center justify-center h-full text-xs text-stone-400 dark:text-stone-500">
            No monthly breeding history available.
          </div>
        )}
      </div>
    </div>
  );

  const renderWidgetContent = (id: DashboardWidgetId) => {
    switch (id) {
      case 'weight_trends':
        return <WeightTrendsChart goats={goats} healthRecords={health} />;
      case 'recent_activity':
        return (
          <RecentActivities
            onNavigateToRecords={onNavigateToRecords}
            onNavigateToHealth={onNavigateToHealth}
            onNavigateToBreeding={onNavigateToBreedingEstimator}
          />
        );
      case 'cash_flow':
        return (
          <FinancialCashFlowWidget
            onNavigateToReports={onNavigateToReports}
            onNavigateToRecords={onNavigateToRecords}
            onOpenAddSaleModal={onOpenAddSaleModal}
            onOpenAddExpenseModal={onOpenAddExpenseModal}
          />
        );
      case 'recent_sales':
        return (
          <RecentSalesFeed
            sales={sales}
            goats={goats}
            onNavigateToRecords={onNavigateToRecords}
            onOpenAddSale={onOpenAddSaleModal}
          />
        );
      case 'demographics':
        return renderDemographicsCard();
      case 'breeding_trends':
        return renderBreedingActivityCard();
      case 'kid_nursery':
        return (
          <KidNurseryWidget
            onNavigateToRecords={onNavigateToRecords}
            onNavigateToBreeding={onNavigateToBreedingEstimator}
          />
        );
      case 'feed_alerts':
        return (
          <FeedSupplyAlertWidget
            onNavigateToFeedSupply={onNavigateToFeedSupply || onNavigateToRecords}
          />
        );
      case 'quarantine_monitor':
        return (
          <QuarantineMonitorWidget
            onNavigateToTasks={onNavigateToTasks}
            onNavigateToHealth={onNavigateToHealth}
            onNavigateToRecords={onNavigateToRecords}
          />
        );
      case 'weather_advisory':
        return (
          <LocalFarmWeatherWidget
            customLocation={user?.location || farmName || undefined}
          />
        );
      default:
        return null;
    }
  };

  // -------------------------------------------------------------
  // 1. STAFF DASHBOARD: Concise, shift-focused, action-oriented
  // -------------------------------------------------------------
  if (activeRole === 'Staff') {
    const lowFeeds = feeds.filter(f => f.quantity <= (f.min_threshold || 10));
    const quarantinedGoatsCount = goats.filter(g => g.status === 'Quarantine').length;

    return (
      <div className="max-w-7xl mx-auto px-3.5 sm:px-5 lg:px-6 py-4 sm:py-5 space-y-5 animate-in fade-in duration-200">
        {/* Staff Shift Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-xs">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            {/* Image on welcome - placed left before the word welcome */}
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden border border-emerald-500/60 shadow-xs shrink-0 bg-stone-100 dark:bg-stone-800 flex items-center justify-center" title="Lula Farm Livestock">
              <img
                src="/images/nav/dashboard.jpg"
                alt="Farm Operations Goat"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              {/* User badge placed on the left before the word welcome */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-white text-xs uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-600 shadow-2xs shrink-0">
                  Staff
                </span>
                <h1 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-white tracking-tight truncate">
                  Welcome back, {activeStaffUser?.full_name || 'Staff Member'}...
                </h1>
              </div>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">
                  {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
                {/* Goat icon on the right of the date as in admin */}
                <div className="w-5 h-5 rounded-full overflow-hidden border border-emerald-500/60 shadow-2xs shrink-0 inline-flex items-center justify-center" title="Lula Farm Livestock">
                  <img
                    src="/images/nav/dashboard.jpg"
                    alt="Goat Icon"
                    className="w-full h-full object-cover"
                  />
                </div>
                <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">·</span>
                <span className="text-xs font-medium text-stone-700 dark:text-stone-300">{farmName || 'Lula Farm'}</span>
                <span className="text-stone-300 dark:text-stone-700">·</span>
                <span className="text-xs text-stone-500 dark:text-stone-400">Daily Operations &amp; Livestock Care</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
            {onNavigateToTasks && (
              <button
                type="button"
                onClick={onNavigateToTasks}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white text-xs font-semibold transition-all shadow-xs cursor-pointer"
              >
                <CheckSquare className="w-4 h-4 text-emerald-100" />
                <span>Today's Tasks</span>
              </button>
            )}
          </div>
        </div>

        {/* Core Live Herd Vitality Metrics (Role-tailored for Staff) */}
        <DashboardSummaryCard
          role="Staff"
          goats={goats}
          breeding={breeding}
          health={health}
          milk={milk}
          sales={sales}
          expenses={expenses}
          kidGrowthRecords={kidGrowthRecords}
          onNavigateToRecords={onNavigateToRecords}
          onNavigateToBreedingEstimator={onNavigateToBreedingEstimator}
          onNavigateToTasks={onNavigateToTasks}
          onNavigateToHealth={onNavigateToHealth}
          onNavigateToReports={onNavigateToReports}
        />

        {/* 3 Shift Priority Panels */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="p-4.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 shadow-2xs hover:border-blue-300 dark:hover:border-blue-800 transition-colors">
            <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Kids Nursery</span>
              <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-2xs">
                <Baby className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white mt-2">
              {kidGrowthRecords.length}
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
              Growing kids under care
            </p>
          </div>

          <div
            onClick={onNavigateToTasks}
            className="p-4.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 shadow-2xs hover:border-amber-400 dark:hover:border-amber-700 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Shift Tasks</span>
              <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center group-hover:scale-105 transition-transform shadow-2xs">
                <Clock className="w-3.5 h-3.5" />
              </div>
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
            className="p-4.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 shadow-2xs hover:border-rose-400 dark:hover:border-rose-700 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Quarantine Bay</span>
              <div className="w-7 h-7 rounded-lg bg-rose-600 text-white flex items-center justify-center group-hover:scale-105 transition-transform shadow-2xs">
                <ShieldAlert className="w-3.5 h-3.5" />
              </div>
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
              onClick={onNavigateToHealth}
              className="p-4.5 rounded-2xl bg-white dark:bg-stone-900 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 border border-stone-200/90 hover:border-blue-300 dark:border-stone-800 dark:hover:border-blue-800 text-left transition-all cursor-pointer group shadow-2xs"
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="p-2.5 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 shadow-2xs">
                  <Stethoscope className="w-5 h-5" />
                </span>
                <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-blue-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                Health &amp; Checkups
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 line-clamp-2">
                Log veterinary observations, treatments, and vaccine doses.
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
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs flex flex-col justify-between">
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
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-100 dark:border-stone-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center font-bold">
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
                    className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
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
                            Goat #{q.goat_id} {q.goat_name ? `(${q.goat_name})` : ''}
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

          {/* Recent Team Activities Stream */}
          <RecentActivitiesSection title="Recent Shift Activities" />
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
  if (activeRole === 'Manager') {
    const lowFeeds = feeds.filter(f => f.quantity <= (f.min_threshold || 10));
    const totalAnimals = presentGoats.length + kidGrowthRecords.length;
    const quarantinedGoatsCount = goats.filter(g => g.status === 'Quarantine').length;

    return (
      <div className="max-w-7xl mx-auto px-3.5 sm:px-5 lg:px-6 py-4 sm:py-5 space-y-5 animate-in fade-in duration-200">
        {/* Manager Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-xs">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            {/* Image on welcome - placed left before the word welcome */}
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden border border-blue-500/60 shadow-xs shrink-0 bg-stone-100 dark:bg-stone-800 flex items-center justify-center" title="Lula Farm Livestock">
              <img
                src="/images/nav/dashboard.jpg"
                alt="Farm Operations Goat"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              {/* User badge placed on the left before the word welcome */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-white text-xs uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-600 shadow-2xs shrink-0">
                  Manager
                </span>
                <h1 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-white tracking-tight truncate">
                  Welcome back, {activeStaffUser?.full_name || user?.owner_name || 'Farm Manager'}...
                </h1>
              </div>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">
                  {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
                {/* Goat icon on the right of the date as in admin */}
                <div className="w-5 h-5 rounded-full overflow-hidden border border-blue-500/60 shadow-2xs shrink-0 inline-flex items-center justify-center" title="Lula Farm Livestock">
                  <img
                    src="/images/nav/dashboard.jpg"
                    alt="Goat Icon"
                    className="w-full h-full object-cover"
                  />
                </div>
                <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">·</span>
                <span className="text-xs font-medium text-stone-700 dark:text-stone-300">{farmName || 'Lula Farm'}</span>
                <span className="text-stone-300 dark:text-stone-700">·</span>
                <span className="text-xs text-stone-500 dark:text-stone-400">Flock Supervision, Inventory Control &amp; Biosecurity</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
            {onNavigateToTasks && (
              <button
                type="button"
                onClick={onNavigateToTasks}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white text-xs font-semibold transition-all shadow-xs cursor-pointer"
              >
                <CheckSquare className="w-4 h-4 text-blue-100" />
                <span>Today's Tasks</span>
              </button>
            )}
          </div>
        </div>

        {/* Core Live Herd Vitality Metrics (Role-tailored for Manager) */}
        <DashboardSummaryCard
          role="Manager"
          goats={goats}
          breeding={breeding}
          health={health}
          milk={milk}
          sales={sales}
          expenses={expenses}
          kidGrowthRecords={kidGrowthRecords}
          onNavigateToRecords={onNavigateToRecords}
          onNavigateToBreedingEstimator={onNavigateToBreedingEstimator}
          onNavigateToTasks={onNavigateToTasks}
          onNavigateToHealth={onNavigateToHealth}
          onNavigateToReports={onNavigateToReports}
        />

        {/* 3 Manager Oversight KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div
            onClick={() => setIsQuarantineModalOpen(true)}
            className="p-4.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 shadow-2xs hover:border-amber-400 dark:hover:border-amber-700 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Quarantine Bay</span>
              <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center group-hover:scale-105 transition-transform shadow-2xs">
                <ShieldAlert className="w-3.5 h-3.5" />
              </div>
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
              <div className="w-7 h-7 rounded-lg bg-amber-600 text-white flex items-center justify-center group-hover:scale-105 transition-transform shadow-2xs">
                <Package className="w-3.5 h-3.5" />
              </div>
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
              <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center group-hover:scale-105 transition-transform shadow-2xs">
                <Users className="w-3.5 h-3.5" />
              </div>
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
              onClick={onNavigateToHealth}
              className="p-4.5 rounded-2xl bg-white dark:bg-stone-900 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 border border-stone-200/90 hover:border-blue-300 dark:border-stone-800 dark:hover:border-blue-800 text-left transition-all cursor-pointer group shadow-2xs"
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="p-2.5 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 shadow-2xs">
                  <Stethoscope className="w-5 h-5" />
                </span>
                <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-blue-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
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
          <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-100 dark:border-stone-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center font-bold">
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
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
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
                        className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/50 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-bold text-blue-950 dark:text-blue-200">
                            Doe #{b.female_id}
                          </p>
                          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                            Sire #{b.male_id || 'Buck'} • Due: {b.expected_birth}
                          </p>
                        </div>
                        <span className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                          daysLeft !== null && daysLeft <= 7
                            ? 'bg-rose-200 dark:bg-rose-900/60 text-rose-900 dark:text-rose-200'
                            : 'bg-blue-200 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200'
                        }`}>
                          {daysLeft !== null ? (daysLeft <= 0 ? 'Due Today' : `${daysLeft}d to delivery`) : 'Confirmed'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/80 dark:border-stone-800 text-center">
                  <Activity className="w-8 h-8 text-blue-600 dark:text-blue-400 mx-auto mb-2" />
                  <p className="text-xs font-bold text-stone-900 dark:text-stone-200">
                    No confirmed kiddings pending
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    Schedule matings in the Breeding Estimator to track gestation cycles.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800 text-[11px] text-stone-400 flex items-center justify-between">
              <span>Reproductive Cycle</span>
              <span className="text-blue-600 dark:text-blue-400 font-semibold font-mono">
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

          {/* Recent Team Activities & Audit */}
          <RecentActivitiesSection title="Recent Team Activities & Audit" />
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
    <div className="max-w-7xl mx-auto px-3.5 sm:px-5 lg:px-6 py-4 sm:py-5 space-y-4 sm:space-y-5">
      {/* Header and Summary Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden border border-purple-500/60 shadow-xs shrink-0 bg-stone-100 dark:bg-stone-800 flex items-center justify-center" title="Lula Farm Livestock">
            <img
              src="/images/nav/dashboard.jpg"
              alt="Farm Operations Dashboard"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-white text-xs uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-purple-600 shadow-2xs shrink-0">
                Admin
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-white tracking-tight truncate">
                Welcome back, {user?.owner_name || 'Farm Owner'}...
              </h1>
            </div>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">
                {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
              <div className="w-5 h-5 rounded-full overflow-hidden border border-purple-500/60 shadow-2xs shrink-0 inline-flex items-center justify-center" title="Lula Farm Livestock">
                <img
                  src="/images/nav/dashboard.jpg"
                  alt="Goat Icon"
                  className="w-full h-full object-cover"
                />
              </div>
              <span aria-hidden="true" className="text-stone-300 dark:text-stone-700">·</span>
              <span className="text-xs font-medium text-stone-700 dark:text-stone-300">{farmName || 'Lula Farm'}</span>
              <span className="text-stone-300 dark:text-stone-700">·</span>
              <span className="text-xs text-stone-500 dark:text-stone-400">Executive Herd Operations &amp; Strategy</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            id="btn-customize-dashboard"
            onClick={() => setIsCustomizerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 text-xs font-semibold hover:bg-stone-50 dark:hover:bg-stone-700 shadow-2xs transition-colors"
            title="Pin, unpin, and reorder dashboard widgets"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-stone-500 dark:text-stone-400" />
            <span>Customize</span>
          </button>
        </div>
      </div>

      <DashboardSummaryCard
        role="Owner"
        goats={goats}
        breeding={breeding}
        health={health}
        milk={milk}
        sales={sales}
        expenses={expenses}
        kidGrowthRecords={kidGrowthRecords}
        onNavigateToRecords={onNavigateToRecords}
        onNavigateToBreedingEstimator={onNavigateToBreedingEstimator}
        onNavigateToTasks={onNavigateToTasks}
        onNavigateToHealth={onNavigateToHealth}
        onNavigateToReports={onNavigateToReports}
      />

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
                <div className="w-full sm:w-72 bg-[#E3E1D8] dark:bg-[#33322E] rounded-full h-2 overflow-hidden mt-2">
                  <div
                    className="bg-[#854F0B] dark:bg-[#EF9F27] h-2 rounded-full transition-all duration-500"
                    style={{ width: `${completionPercentage}%` }}
                  />
                </div>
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

      {/* Customizable Pinned Widgets Section: Allows users to pin specific graphs or recent activity summaries to see first */}
      <div id="dashboard-customizable-widget-section" className="space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 p-3 sm:p-3.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center font-bold shrink-0 shadow-2xs">
              <Pin className="w-3.5 h-3.5 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                  Pinned Highlights
                </h3>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-600 text-white shadow-2xs">
                  {pinnedWidgetIds.length} Pinned First
                </span>
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Your prioritized graphs &amp; recent activity summaries displayed first
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              id="btn-customize-dashboard-widgets"
              onClick={() => setIsCustomizerOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-black dark:bg-stone-100 dark:hover:bg-white text-white dark:text-stone-900 text-xs font-bold shadow-xs transition-colors w-full sm:w-auto"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>Customize Widgets</span>
            </button>
          </div>
        </div>

        {/* Pinned Widgets List */}
        {pinnedWidgetIds.length > 0 ? (
          <div className="space-y-3.5">
            {pinnedWidgetIds.map((widgetId, idx) => {
              const widgetMeta = ALL_DASHBOARD_WIDGETS.find(w => w.id === widgetId);
              return (
                <div key={`pinned-${widgetId}`} className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-white bg-emerald-600 px-2.5 py-0.5 rounded-full shadow-2xs">
                        <Pin className="w-2.5 h-2.5 fill-current" />
                        <span>Pinned #{idx + 1}</span>
                      </span>
                      <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                        {widgetMeta?.title}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTogglePin(widgetId)}
                      className="text-[11px] text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 font-medium px-2 py-0.5 rounded-md hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                      title="Unpin widget from top section"
                    >
                      Unpin
                    </button>
                  </div>
                  {renderWidgetContent(widgetId)}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-8 rounded-2xl bg-white dark:bg-stone-900 border border-dashed border-stone-300 dark:border-stone-700 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-stone-400">
              <Pin className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-stone-800 dark:text-stone-200">No widgets pinned to top</h4>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-md mx-auto">
                Customize your dashboard by pinning weight graphs, financial cash flow, or recent activity feeds to see them right here first.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsCustomizerOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-xs"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Choose Widgets to Pin</span>
            </button>
          </div>
        )}
      </div>

      {/* Local Farm Weather & Micro-Climate Advisory Widget (Live Forecast) */}
      {!pinnedWidgetIds.includes('weather_advisory') && (
        <LocalFarmWeatherWidget
          customLocation={user?.location || farmName || undefined}
        />
      )}

      {/* Feed & Veterinary Supply Status & Low-Stock Alerts */}
      {!pinnedWidgetIds.includes('feed_alerts') && (
        <FeedSupplyAlertWidget
          onNavigateToFeedSupply={onNavigateToFeedSupply || onNavigateToRecords}
        />
      )}

      {/* Feature 1: Biosecurity & Active Quarantine Monitor */}
      {!pinnedWidgetIds.includes('quarantine_monitor') && (
        <QuarantineMonitorWidget
          onNavigateToTasks={onNavigateToTasks}
          onNavigateToHealth={onNavigateToHealth}
          onNavigateToRecords={onNavigateToRecords}
        />
      )}

      {/* Featured Banner: Breeding & Kidding Predictor Widget */}
      <div className="bg-[#0F6E56] dark:bg-[#04342C] rounded-2xl p-6 text-white border border-[#E3E1D8] dark:border-[#33322E] shadow-none relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-700 text-white shadow-2xs">
            <Activity className="w-3.5 h-3.5 text-[#5DCAA5]" />
            <span>Caprine Gestation Tracker</span>
          </div>
          <h3 className="text-[22px] font-medium leading-[1.3] tracking-tight">
            Breeding & Kidding Date Predictor
          </h3>
          <p className="text-xs sm:text-sm text-[#E7F4EE]/90 leading-relaxed">
            Input mating dates or veterinarian ultrasound gestation age to forecast delivery windows (±3 days),
            clinical trimester care milestones, and CD/T booster vaccine dates.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 shrink-0">
          {nextDelivery && (
            <div className="p-3.5 bg-black/20 rounded-xl border border-white/10 text-left">
              <div className="text-[11px] text-[#C3E6D6] uppercase font-medium">
                Next Expected Kid ({nextDelivery.female_id})
              </div>
              <div className="text-[18px] font-mono tabular-nums font-medium text-white mt-0.5">
                {nextDeliveryDays !== null && nextDeliveryDays >= 0
                  ? `In ${nextDeliveryDays} days`
                  : 'Overdue'}
              </div>
            </div>
          )}

          <button
            type="button"
            id="btn-banner-estimator"
            onClick={() => onNavigateToBreedingEstimator('pregnancy_kidding')}
            className="flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-[#0F6E56] font-medium text-sm hover:bg-[#E7F4EE] transition-colors shadow-none"
          >
            <span>Launch Predictor</span>
            <ArrowUpRight className="w-4 h-4 text-[#0F6E56]" />
          </button>
        </div>
      </div>

      {/* Daily Farm Operations & Bio-Security Protocol (Companion module) */}
      <div className="bg-white dark:bg-[#1F1F1D] border border-[#E3E1D8] dark:border-[#33322E] rounded-2xl p-6 shadow-none transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-[18px] font-medium text-[#1F1F1D] dark:text-[#F1F0EA]">
                Daily Herd Operations & Bio-Security Protocol
              </h4>
              <p className="text-[13px] text-[#5F5E5A] dark:text-[#B4B2A9]">
                Morning & evening livestock management standards
              </p>
            </div>
          </div>
          {onNavigateToTasks && (
            <button
              type="button"
              onClick={onNavigateToTasks}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border border-[#C3E6D6] dark:border-[#085041] hover:bg-[#C3E6D6] dark:hover:bg-[#085041] text-xs font-medium transition-colors"
            >
              <span>Go to Tasks Hub</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-xl bg-[#F7F6F2] dark:bg-[#161615] border border-[#E3E1D8] dark:border-[#33322E]">
            <div className="flex items-center justify-between text-xs font-medium text-[#1F1F1D] dark:text-[#F1F0EA] mb-1">
              <span>🌾 Rumen Nutrition</span>
              <span className="text-[#3B6D11] dark:text-[#97C459]">Optimal</span>
            </div>
            <p className="text-[11px] text-[#5F5E5A] dark:text-[#B4B2A9] leading-relaxed">
              Legume hay + dry roughage for rumen flora. Salt lick blocks accessible.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F7F6F2] dark:bg-[#161615] border border-[#E3E1D8] dark:border-[#33322E]">
            <div className="flex items-center justify-between text-xs font-medium text-[#1F1F1D] dark:text-[#F1F0EA] mb-1">
              <span>💧 Fresh Water Supply</span>
              <span className="text-[#0F6E56] dark:text-[#5DCAA5]">Inspected</span>
            </div>
            <p className="text-[11px] text-[#5F5E5A] dark:text-[#B4B2A9] leading-relaxed">
              Troughs scrubbed & refilled. Clean water stimulates higher daily lactation.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F7F6F2] dark:bg-[#161615] border border-[#E3E1D8] dark:border-[#33322E]">
            <div className="flex items-center justify-between text-xs font-medium text-[#1F1F1D] dark:text-[#F1F0EA] mb-1">
              <span>🛡️ Biosecurity Protocol</span>
              <span className="text-[#0F6E56] dark:text-[#5DCAA5]">Active</span>
            </div>
            <p className="text-[11px] text-[#5F5E5A] dark:text-[#B4B2A9] leading-relaxed">
              Footbaths at barn entryways. Isolation pens ready for new stock quarantine.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F7F6F2] dark:bg-[#161615] border border-[#E3E1D8] dark:border-[#33322E]">
            <div className="flex items-center justify-between text-xs font-medium text-[#1F1F1D] dark:text-[#F1F0EA] mb-1">
              <span>🍼 Colostrum Bank</span>
              <span className="text-[#0F6E56] dark:text-[#5DCAA5]">Prepared</span>
            </div>
            <p className="text-[11px] text-[#5F5E5A] dark:text-[#B4B2A9] leading-relaxed">
              Frozen quality colostrum available for newborn kids within first 2-4 hours.
            </p>
          </div>
        </div>
      </div>

      {/* Recent Users Monitor: Dedicated Section for Admin to Monitor Last Login & Active Users */}
      <RecentUsersMonitor
        workers={workers}
        currentUser={user}
        activeRole={activeRole}
        activeStaffUser={activeStaffUser}
        onNavigateToUserManagement={onNavigateToFarmStaff}
      />

      {/* Feature 2: Kid Nursery & Average Daily Gain (ADG) Benchmark */}
      {!pinnedWidgetIds.includes('kid_nursery') && (
        <KidNurseryWidget
          onNavigateToRecords={onNavigateToRecords}
          onNavigateToBreeding={onNavigateToBreedingEstimator}
        />
      )}

      {/* Primary Analytical Row: 6-Month Weight Trends Chart */}
      {!pinnedWidgetIds.includes('weight_trends') && (
        <WeightTrendsChart goats={goats} healthRecords={health} />
      )}

      {/* Feature 4: Financial Summary & Cash Flow Sparkline */}
      {!pinnedWidgetIds.includes('cash_flow') && (
        <FinancialCashFlowWidget
          onNavigateToReports={onNavigateToReports}
          onNavigateToRecords={onNavigateToRecords}
          onOpenAddSaleModal={onOpenAddSaleModal}
          onOpenAddExpenseModal={onOpenAddExpenseModal}
        />
      )}

      {/* Recent Sales Activity Feed: Last 5 Transactions & Quick Financial Insights */}
      {!pinnedWidgetIds.includes('recent_sales') && (
        <RecentSalesFeed
          sales={sales}
          goats={goats}
          onNavigateToRecords={onNavigateToRecords}
          onOpenAddSale={onOpenAddSaleModal}
        />
      )}

      {/* Secondary Dashboard Grid: Recent Activities & Herd Demographics */}
      {(!pinnedWidgetIds.includes('recent_activity') || !pinnedWidgetIds.includes('demographics')) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {!pinnedWidgetIds.includes('recent_activity') && (
            <div className={!pinnedWidgetIds.includes('demographics') ? 'lg:col-span-7' : 'lg:col-span-12'}>
              <RecentActivities
                onNavigateToRecords={onNavigateToRecords}
                onNavigateToHealth={onNavigateToHealth}
                onNavigateToBreeding={onNavigateToBreedingEstimator}
              />
            </div>
          )}

          {!pinnedWidgetIds.includes('demographics') && (
            <div className={!pinnedWidgetIds.includes('recent_activity') ? 'lg:col-span-5' : 'lg:col-span-12'}>
              {renderDemographicsCard()}
            </div>
          )}
        </div>
      )}

      {/* Real-time Team Activity & Shift Operations Log */}
      <RecentActivitiesSection title="Recent Team Activities" />

      {/* Monthly Breeding Activity Bar Chart */}
      {!pinnedWidgetIds.includes('breeding_trends') && renderBreedingActivityCard()}

      {/* Quarantine Action Modal */}
      <QuarantineActionModal
        isOpen={isQuarantineModalOpen}
        onClose={() => setIsQuarantineModalOpen(false)}
      />

      {/* Dashboard Customizer Modal for Pinning & Ordering Preferred Widgets */}
      <DashboardCustomizerModal
        isOpen={isCustomizerOpen}
        onClose={() => setIsCustomizerOpen(false)}
        pinnedWidgetIds={pinnedWidgetIds}
        onSavePinnedWidgets={handleSavePinnedWidgets}
      />
    </div>
  );
};
