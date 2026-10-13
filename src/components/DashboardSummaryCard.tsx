import React from 'react';
import {
  PawPrint,
  Activity,
  HeartPulse,
  DollarSign,
  ChevronRight,
  ArrowUpRight,
  Package,
  Droplet,
  CheckSquare,
} from 'lucide-react';
import { GoatRecord, BreedingRecord, HealthRecord, MilkRecord, SaleRecord, ExpenseRecord, KidGrowthRecord } from '../types';
import { StatCard } from './StatCard';
import { useUnits } from '../context/UnitsContext';
import { useFarm } from '../context/FarmContext';

import { calculateLivestockMetrics } from '../utils/livestockMetrics';
import { getActiveConfirmedPregnancies } from '../utils/breedingHelper';

interface DashboardSummaryCardProps {
  goats: GoatRecord[];
  breeding: BreedingRecord[];
  health: HealthRecord[];
  milk: MilkRecord[];
  sales?: SaleRecord[];
  expenses?: ExpenseRecord[];
  kidGrowthRecords?: KidGrowthRecord[];
  onNavigateToRecords?: () => void;
  onNavigateToBreedingEstimator?: (subTab?: string) => void;
  onNavigateToTasks?: () => void;
  onNavigateToHealth?: () => void;
  onNavigateToReports?: () => void;
  role?: 'Owner' | 'Manager' | 'Staff';
}

export const DashboardSummaryCard: React.FC<DashboardSummaryCardProps> = ({
  goats,
  breeding,
  health,
  milk,
  sales,
  expenses,
  kidGrowthRecords,
  onNavigateToRecords,
  onNavigateToBreedingEstimator,
  onNavigateToTasks,
  onNavigateToHealth,
  onNavigateToReports,
  role = 'Owner',
}) => {
  const { formatCurrency } = useUnits();
  const farm = useFarm();

  const salesToUse = sales || farm.sales || [];
  const expensesToUse = expenses || farm.expenses || [];
  const kidsToUse = kidGrowthRecords || farm.kidGrowthRecords || [];

  // Accurate unified metrics calculation exactly matching the Animal Record Registry
  const livestock = React.useMemo(() => {
    return calculateLivestockMetrics({
      goats,
      sales: salesToUse,
      mortalities: farm.mortalities,
      breeding,
      quarantine: farm.quarantineRecords,
      kidGrowthRecords: kidsToUse,
    });
  }, [goats, salesToUse, farm.mortalities, breeding, farm.quarantineRecords, kidsToUse]);

  // Definitively fetch confirmed active pregnancies from Pregnancy & Kidding module
  const activeConfirmedPregnanciesList = React.useMemo(() => {
    return getActiveConfirmedPregnancies(breeding, goats, kidsToUse);
  }, [breeding, goats, kidsToUse]);
  const pregnantGoatsCount = activeConfirmedPregnanciesList.length;
  const quarantineGoats = livestock.quarantineCount;
  const activeGoats = livestock.activeCount;
  const deceasedGoatsCount = (farm.mortalities || []).length;
  const soldGoatsCount = livestock.soldCount;
  const males = livestock.malesCount;
  const females = livestock.femalesCount;
  const kidsOnFarmCount = kidsToUse.filter(k => k.status !== 'Sold').length;

  // Active mature does currently in pre-breeding flushing
  const flushingDoesCount = React.useMemo(() => {
    const userKey = farm.user?.uid ? `sgm_doe_flushing_records_${farm.user.uid}` : null;
    let records: Array<{ doe_tag: string; status?: string }> = [];

    try {
      if (userKey) {
        const saved = localStorage.getItem(userKey);
        if (saved) records = JSON.parse(saved);
      }
      if (!records || records.length === 0) {
        const savedGlobal = localStorage.getItem('sgm_doe_flushing_records');
        if (savedGlobal) records = JSON.parse(savedGlobal);
      }
      if (!records || records.length === 0) {
        const savedAnon = localStorage.getItem('sgm_doe_flushing_records_anon');
        if (savedAnon) records = JSON.parse(savedAnon);
      }
    } catch {}

    // Exclude does that are already mated or pregnant
    const matedTags = new Set(
      breeding
        .filter(b => b.status === 'Active' || b.conception_status === 'Confirmed')
        .map(b => (b.female_id || '').trim().toUpperCase())
    );

    if (records && records.length > 0) {
      const activeFlushing = records.filter(r => {
        const tag = (r.doe_tag || '').trim().toUpperCase();
        if (matedTags.has(tag)) return false;
        if (r.status && r.status !== 'Ongoing') return false;
        return true;
      });
      return activeFlushing.length;
    }

    // Fallback: check goats with flushing_status or active mature female goats
    const flushingFromGoats = goats.filter(g =>
      g.gender === 'Female' &&
      g.status === 'Active' &&
      g.flushing_status === 'In Progress' &&
      !matedTags.has((g.tag_number || '').trim().toUpperCase())
    );
    if (flushingFromGoats.length > 0) {
      return flushingFromGoats.length;
    }

    const activeAdultDoes = goats.filter(g =>
      g.gender === 'Female' &&
      g.status === 'Active' &&
      !matedTags.has((g.tag_number || '').trim().toUpperCase())
    );
    return activeAdultDoes.length > 0 ? 1 : 0;
  }, [farm.user?.uid, breeding, goats]);

  // Filter out sold and deceased goats/kids from active on-farm herd metrics
  const soldOrDeadIdentifiers = new Set<string>();
  goats.forEach(g => {
    const meta = livestock.metaMap.get(g.id);
    if (meta?.effectiveStatus === 'Sold' || meta?.effectiveStatus === 'Dead') {
      if (g.id) soldOrDeadIdentifiers.add(g.id.toUpperCase());
      if (g.tag_number) soldOrDeadIdentifiers.add(g.tag_number.trim().toUpperCase());
      if (g.name) soldOrDeadIdentifiers.add(g.name.trim().toUpperCase());
    }
  });

  // Clinical medical treatment count strictly fetched from Health & Vet module (Medical Treatment category)
  const underTreatmentCount = React.useMemo(() => {
    return health.filter(h => {
      const cleanGoat = (h.goat_id || '').trim().toUpperCase();
      if (soldOrDeadIdentifiers.has(cleanGoat)) return false;
      return (
        h.checkup_type === 'Illness' ||
        h.checkup_type === 'Deworming' ||
        h.status === 'Under Treatment' ||
        h.status === 'Critical' ||
        h.status === 'Observation'
      );
    }).length;
  }, [health, soldOrDeadIdentifiers]);

  // Total active clinical flags: active veterinary clinical treatments plus animals isolated in quarantine
  const totalHealthFlags = underTreatmentCount + quarantineGoats;

  // Financial totals: Sales & Expenditure
  const totalSalesAmount = salesToUse.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
  const totalExpensesAmount = expensesToUse.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const netFinancialBalance = totalSalesAmount - totalExpensesAmount;

  // Staff & Manager operational metrics
  const todayDateStr = new Date().toISOString().split('T')[0];
  const todayMilkTotal = (milk || farm.milk || [])
    .filter((m: MilkRecord) => m.date === todayDateStr)
    .reduce((sum: number, m: MilkRecord) => sum + (Number(m.total_liters) || 0), 0);
  const totalFeedsCount = (farm.feeds?.length || 0) + (farm.fodder?.length || 0);
  const lowFeedsCount = (farm.feeds || []).filter(f => f.quantity <= (f.min_threshold || 10)).length;
  const pendingStaffTasksCount = (farm.farmTasks || []).filter(t => !t.is_completed).length;

  return (
    <div
      id="dashboard-summary-card"
      className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs transition-all duration-200"
    >
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100 dark:border-stone-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Live Herd Vitality Metrics
            </span>
          </div>
          <h3 className="text-xl font-bold text-stone-900 dark:text-stone-100 mt-1 tracking-tight">
            {role === 'Staff' ? 'Daily Shift & Herd Care' : role === 'Manager' ? 'Flock Operations & Supply Summary' : 'Executive Farm Summary'}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {onNavigateToTasks && (
            <button
              type="button"
              onClick={onNavigateToTasks}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 text-xs font-semibold transition-colors shadow-2xs"
            >
              <span>View Tasks & Schedules</span>
              <ChevronRight className="w-3.5 h-3.5 text-stone-500" />
            </button>
          )}
        </div>
      </div>

      {/* 4 Core Metric Panels using unified StatCard */}
      <div className="stat-grid pt-4">
        {/* Metric 1: Live Stock */}
        <StatCard
          id="summary-herd-records"
          onClick={onNavigateToRecords}
          label="Live Stock"
          value={livestock.remainingCount}
          unit="remaining on herd"
          icon={<PawPrint className="w-4 h-4" />}
          iconBgColor="bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5]"
          footer={
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[#5F5E5A] dark:text-[#B4B2A9] text-xs font-normal flex-wrap gap-x-2.5 gap-y-0.5">
                <span>Active: <strong className="text-emerald-700 dark:text-emerald-400 font-mono font-bold">{livestock.activeCount}</strong></span>
                <span>Does: <strong className="text-stone-900 dark:text-stone-100 font-mono font-bold">{livestock.doesCount}</strong></span>
                <span>Bucks: <strong className="text-stone-900 dark:text-stone-100 font-mono font-bold">{livestock.bucksCount}</strong></span>
                <span>Kids: <strong className="text-stone-900 dark:text-stone-100 font-mono font-bold">{livestock.kidsCount}</strong></span>
              </div>
              <div className="flex items-center justify-end text-[11px]">
                <span className="text-[#0F6E56] dark:text-[#5DCAA5] font-medium group-hover:underline flex items-center">
                  Herd Registry <ArrowUpRight className="w-3 h-3 ml-0.5" />
                </span>
              </div>
            </div>
          }
        />

        {/* Metric 2: Active Pregnancy */}
        <StatCard
          id="summary-active-pregnancies"
          onClick={() => onNavigateToBreedingEstimator?.('pregnancy_kidding')}
          variant="brand"
          label="Active Pregnancy"
          value={pregnantGoatsCount}
          icon={<Activity className="w-4 h-4" />}
          iconBgColor="bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5]"
          footer={
            <div className="flex items-center justify-between text-xs text-[#0F6E56] dark:text-[#5DCAA5] font-medium">
              <span>{flushingDoesCount} doe{flushingDoesCount === 1 ? '' : 's'} in flushing</span>
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateToBreedingEstimator?.('pre_breeding');
                }}
                className="group-hover:underline flex items-center shrink-0 cursor-pointer"
              >
                Doe Flushing <ArrowUpRight className="w-3 h-3 ml-0.5" />
              </span>
            </div>
          }
        />

        {/* Metric 3: Health */}
        <StatCard
          id="summary-health"
          onClick={onNavigateToHealth || onNavigateToTasks}
          variant={totalHealthFlags > 0 ? 'rose' : 'default'}
          label="Health"
          value={totalHealthFlags}
          unit={totalHealthFlags > 0 ? 'active flags' : 'all healthy'}
          icon={<HeartPulse className="w-4 h-4" />}
          iconBgColor={totalHealthFlags > 0 ? 'bg-[#FCEBEB] dark:bg-[#501313] text-[#A32D2D] dark:text-[#F09595]' : 'bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5]'}
          footer={
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs font-normal text-[#5F5E5A] dark:text-[#B4B2A9] flex-wrap gap-x-2">
                <span>Mortality: <strong className="text-stone-900 dark:text-white font-mono font-bold">{deceasedGoatsCount}</strong></span>
                <span>Quarantine: <strong className="text-amber-700 dark:text-amber-400 font-mono font-bold">{quarantineGoats}</strong></span>
                <span>Under Treatment: <strong className="text-rose-700 dark:text-rose-400 font-mono font-bold">{underTreatmentCount}</strong></span>
              </div>
              <div className="flex items-center justify-end text-[11px] text-[#0F6E56] dark:text-[#5DCAA5] font-medium group-hover:underline">
                Health & Vet <ArrowUpRight className="w-3 h-3 ml-0.5" />
              </div>
            </div>
          }
        />

        {/* Metric 4: Role Specific (Staff = Daily Milking & Care; Manager = Feed & Inventory Stockpile; Owner = Financial) */}
        {role === 'Staff' ? (
          <StatCard
            id="summary-staff-tasks"
            onClick={onNavigateToTasks}
            variant="default"
            label="Daily Shift & Milking"
            value={`${todayMilkTotal} L`}
            unit="milk recorded today"
            icon={<Droplet className="w-4 h-4" />}
            iconBgColor="bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400"
            footer={
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-normal text-[#5F5E5A] dark:text-[#B4B2A9]">
                  <span>Pending Tasks: <strong className="text-amber-700 dark:text-amber-400 font-mono font-bold">{pendingStaffTasksCount}</strong></span>
                  <span>Shift: <strong className="text-emerald-700 dark:text-emerald-400 font-bold">Active</strong></span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#8A897F] dark:text-[#7C7A72]">
                  <span>Field Operations</span>
                  <span className="text-blue-600 dark:text-blue-400 font-medium group-hover:underline flex items-center">
                    Shift Tasks <ArrowUpRight className="w-3 h-3 ml-0.5" />
                  </span>
                </div>
              </div>
            }
          />
        ) : role === 'Manager' ? (
          <StatCard
            id="summary-manager-inventory"
            onClick={onNavigateToTasks}
            variant="default"
            label="Inventory & Stockpile"
            value={totalFeedsCount}
            unit="feed & input items"
            icon={<Package className="w-4 h-4" />}
            iconBgColor="bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400"
            footer={
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-normal text-[#5F5E5A] dark:text-[#B4B2A9]">
                  <span>Low Stock: <strong className={lowFeedsCount > 0 ? "text-amber-600 font-mono font-bold" : "text-emerald-600 font-mono font-bold"}>{lowFeedsCount} items</strong></span>
                  <span>Tasks: <strong className="text-stone-800 dark:text-stone-200 font-mono font-bold">{pendingStaffTasksCount} open</strong></span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#8A897F] dark:text-[#7C7A72]">
                  <span>Flock Oversight</span>
                  <span className="text-amber-600 dark:text-amber-400 font-medium group-hover:underline flex items-center">
                    Feed Supply <ArrowUpRight className="w-3 h-3 ml-0.5" />
                  </span>
                </div>
              </div>
            }
          />
        ) : (
          <StatCard
            id="summary-financial"
            onClick={onNavigateToReports}
            variant="default"
            label="Financial"
            value={formatCurrency(netFinancialBalance)}
            unit={netFinancialBalance >= 0 ? 'net balance' : 'net deficit'}
            icon={<DollarSign className="w-4 h-4" />}
            iconBgColor="bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5]"
            footer={
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-normal text-[#5F5E5A] dark:text-[#B4B2A9]">
                  <span>Sales: <strong className="text-emerald-700 dark:text-emerald-400 font-mono font-bold">{formatCurrency(totalSalesAmount)}</strong></span>
                  <span>Expenditure: <strong className="text-stone-800 dark:text-stone-200 font-mono font-bold">{formatCurrency(totalExpensesAmount)}</strong></span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#8A897F] dark:text-[#7C7A72]">
                  <span>{salesToUse.length} sales • {expensesToUse.length} expenses</span>
                  <span className="text-[#0F6E56] dark:text-[#5DCAA5] font-medium group-hover:underline flex items-center">
                    Reports <ArrowUpRight className="w-3 h-3 ml-0.5" />
                  </span>
                </div>
              </div>
            }
          />
        )}
      </div>
    </div>
  );
};
