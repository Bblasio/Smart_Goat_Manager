import React from 'react';
import {
  PawPrint,
  Activity,
  HeartPulse,
  DollarSign,
  ChevronRight,
  ArrowUpRight
} from 'lucide-react';
import { GoatRecord, BreedingRecord, HealthRecord, MilkRecord, SaleRecord, ExpenseRecord, KidGrowthRecord } from '../types';
import { StatCard } from './StatCard';
import { useUnits } from '../context/UnitsContext';
import { useFarm } from '../context/FarmContext';

import { calculateLivestockMetrics } from '../utils/livestockMetrics';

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
}

export const DashboardSummaryCard: React.FC<DashboardSummaryCardProps> = ({
  goats,
  breeding,
  health,
  sales,
  expenses,
  kidGrowthRecords,
  onNavigateToRecords,
  onNavigateToBreedingEstimator,
  onNavigateToTasks,
  onNavigateToHealth,
  onNavigateToReports,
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

  const pregnantGoatsCount = livestock.pregnantCount;
  const quarantineGoats = livestock.quarantineCount;
  const activeGoats = livestock.activeCount;
  const deceasedGoatsCount = livestock.deceasedCount;
  const soldGoatsCount = livestock.soldCount;
  const males = livestock.malesCount;
  const females = livestock.femalesCount;
  const kidsOnFarmCount = kidsToUse.filter(k => k.status !== 'Sold').length;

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

  // Under treatment calculation (excluding sold/deceased goats)
  const underTreatmentCount = health.filter(h => {
    const cleanGoat = (h.goat_id || '').trim().toUpperCase();
    if (soldOrDeadIdentifiers.has(cleanGoat)) return false;
    return (
      h.status === 'Under Treatment' ||
      h.status === 'Critical' ||
      h.checkup_type === 'Illness' ||
      Boolean(h.treatment && h.treatment.trim() !== '' && h.status !== 'Recovered')
    );
  }).length;

  const totalHealthFlags = quarantineGoats + underTreatmentCount;

  // Financial totals: Sales & Expenditure
  const totalSalesAmount = salesToUse.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
  const totalExpensesAmount = expensesToUse.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const netFinancialBalance = totalSalesAmount - totalExpensesAmount;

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
            Executive Farm Summary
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
        {/* Metric 1: Remaining Livestock (Status: not sold, dead or quarantine) */}
        <StatCard
          id="summary-herd-records"
          onClick={onNavigateToRecords}
          label="Remaining Livestock"
          value={livestock.remainingCount}
          unit={`${activeGoats} active`}
          icon={<PawPrint className="w-4 h-4" />}
          iconBgColor="bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5]"
          footer={
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[#5F5E5A] dark:text-[#B4B2A9] text-xs font-normal flex-wrap gap-x-2.5 gap-y-0.5">
                <span>Active: <strong className="text-emerald-700 dark:text-emerald-400 font-mono font-bold">{livestock.activeCount}</strong></span>
                <span>Pregnant: <strong className="text-teal-700 dark:text-teal-400 font-mono font-bold">{livestock.pregnantCount}</strong></span>
                <span>Quarantine: <strong className="text-amber-700 dark:text-amber-400 font-mono font-bold">{livestock.quarantineCount}</strong></span>
                <span>Sold: <strong className="text-stone-600 dark:text-stone-400 font-mono font-bold">{livestock.soldCount}</strong></span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#5F5E5A] dark:text-[#B4B2A9]">
                <span>Total Registered: <strong className="font-mono font-bold text-stone-900 dark:text-white">{livestock.totalRegistered}</strong></span>
                <span className="text-[#0F6E56] dark:text-[#5DCAA5] font-medium group-hover:underline flex items-center">
                  Herd Records <ArrowUpRight className="w-3 h-3 ml-0.5" />
                </span>
              </div>
            </div>
          }
        />

        {/* Metric 2: Active Pregnancies (Only show the number of pregnant does) */}
        <StatCard
          id="summary-active-pregnancies"
          onClick={() => onNavigateToBreedingEstimator?.('pregnancy_kidding')}
          variant="brand"
          label="Active Pregnancies"
          value={pregnantGoatsCount}
          unit="pregnant does"
          icon={<Activity className="w-4 h-4" />}
          iconBgColor="bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5]"
          footer={
            <div className="flex items-center justify-between text-xs text-[#0F6E56] dark:text-[#5DCAA5] font-medium">
              <span>{pregnantGoatsCount} pregnant doe{pregnantGoatsCount === 1 ? '' : 's'}</span>
              <span className="group-hover:underline flex items-center shrink-0">
                Pregnancy &amp; Kidding <ArrowUpRight className="w-3 h-3 ml-0.5" />
              </span>
            </div>
          }
        />

        {/* Metric 3: Health (Inside: Mortality, Quarantine, Under Treatment) */}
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

        {/* Metric 4: Financial (Inside: Sales, Expenditure) */}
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
      </div>
    </div>
  );
};
