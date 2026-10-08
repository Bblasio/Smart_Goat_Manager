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
import { getUnifiedMedicalTreatmentSummary } from '../utils/healthMetricsHelper';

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
  const mortalitiesToUse = farm.mortalities || [];

  // Unified medical treatment & quarantine calculations across Dashboard, Health & Vet, Herd Records, and Reports
  const medicalSummary = getUnifiedMedicalTreatmentSummary(
    goats,
    health,
    salesToUse,
    mortalitiesToUse,
    kidsToUse
  );
  const soldOrDeadIdentifiers = medicalSummary.soldOrDeadSet;

  // Present on-farm adult goats (strictly excluding sold and deceased goats)
  const presentGoats = goats.filter(
    g =>
      g.status !== 'Sold' &&
      g.status !== 'Dead' &&
      !soldOrDeadIdentifiers.has((g.tag_number || '').trim().toUpperCase()) &&
      !soldOrDeadIdentifiers.has((g.id || '').trim().toUpperCase())
  );

  // Present on-farm kids from nursery / kid growth records (strictly excluding sold kids)
  const presentKids = kidsToUse.filter(
    k =>
      k.status !== 'Sold' &&
      !soldOrDeadIdentifiers.has((k.kid_tag || '').trim().toUpperCase()) &&
      !soldOrDeadIdentifiers.has((k.id || '').trim().toUpperCase())
  );

  // Deduplicate kids already present in goats array to avoid double-counting
  const presentGoatTags = new Set(
    presentGoats.map(g => (g.tag_number || '').trim().toUpperCase()).filter(Boolean)
  );
  const presentGoatIds = new Set(
    presentGoats.map(g => (g.id || '').trim().toUpperCase()).filter(Boolean)
  );

  const additionalPresentKids = presentKids.filter(k => {
    const cleanTag = (k.kid_tag || '').trim().toUpperCase();
    const cleanId = (k.id || '').trim().toUpperCase();
    return !presentGoatTags.has(cleanTag) && !presentGoatIds.has(cleanId);
  });

  // Total remaining on the farm including kids as long as the status is not dead or sold
  const totalHerdCount = presentGoats.length + additionalPresentKids.length;

  // Active confirmed breeding does (strictly from confirmed list on pregnancy & kidding records + pregnant herd status, excluding sold/dead does)
  const confirmedPregnantDoes = new Set<string>();
  breeding.forEach(b => {
    const isConfirmed = b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed';
    const isActive = b.status === 'Active' || !b.status;
    const notDelivered = b.status !== 'Delivered' && b.status !== 'Failed';
    const cleanDam = (b.female_id || '').trim().toUpperCase();
    if (isConfirmed && isActive && notDelivered && cleanDam && !soldOrDeadIdentifiers.has(cleanDam)) {
      confirmedPregnantDoes.add(cleanDam);
    }
  });

  goats.forEach(g => {
    if (g.status === 'Pregnant' && g.gender?.toLowerCase().startsWith('f')) {
      const cleanTag = (g.tag_number || '').trim().toUpperCase();
      const cleanId = (g.id || '').trim().toUpperCase();
      if (!soldOrDeadIdentifiers.has(cleanTag) && !soldOrDeadIdentifiers.has(cleanId)) {
        if (cleanTag) confirmedPregnantDoes.add(cleanTag);
        else if (cleanId) confirmedPregnantDoes.add(cleanId);
      }
    }
  });

  const pregnantGoatsCount = confirmedPregnantDoes.size;
  const quarantineGoats = medicalSummary.quarantinedCount;

  // Inner categories:
  // 1. Active: healthy on-farm animals not pregnant and not in quarantine
  const activeAdults = presentGoats.filter(
    g =>
      !confirmedPregnantDoes.has((g.tag_number || '').trim().toUpperCase()) &&
      !confirmedPregnantDoes.has((g.id || '').trim().toUpperCase()) &&
      g.status !== 'Quarantine'
  ).length;
  const activeKids = additionalPresentKids.length;
  const activeGoats = activeAdults + activeKids;

  // 2. Kids: All living kids on the farm
  const kidsOnFarmCount = presentKids.length;

  // 3. Bucks: All male animals remaining on farm (adult bucks + male kids)
  const adultMales = presentGoats.filter(g => (g.gender || '').toLowerCase().startsWith('m')).length;
  const kidMales = additionalPresentKids.filter(k => (k.gender || '').toLowerCase().startsWith('m')).length;
  const males = adultMales + kidMales;

  // 4. Does: All female animals remaining on farm (adult does + female kids)
  const females = totalHerdCount - males;

  // Synchronized Under Treatment count matching Medical Treatment records & Reports
  const underTreatmentCount = medicalSummary.underTreatmentRecordsCount;

  const deceasedTags = new Set<string>();
  goats.filter(g => g.status === 'Dead').forEach(g => {
    if (g.tag_number) deceasedTags.add(g.tag_number.trim().toUpperCase());
  });
  mortalitiesToUse.forEach(m => {
    if (m.goat_id) deceasedTags.add(m.goat_id.trim().toUpperCase());
  });
  const deceasedGoatsCount = deceasedTags.size || goats.filter(g => g.status === 'Dead').length;
  const totalHealthFlags = medicalSummary.combinedCareCount;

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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold transition-colors shadow-2xs"
            >
              <span>View Tasks & Schedules</span>
              <ChevronRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            </button>
          )}
        </div>
      </div>

      {/* 4 Core Metric Panels using unified colored StatCard */}
      <div className="stat-grid pt-4">
        {/* Metric 1: Herd Records (Inside: Total headcounts, Active, Kids, Bucks, Does) */}
        <StatCard
          id="summary-herd-records"
          onClick={onNavigateToRecords}
          variant="emerald"
          label="Herd Records"
          value={totalHerdCount}
          unit={`${activeGoats} active`}
          icon={<PawPrint className="w-4 h-4" />}
          footer={
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-stone-700 dark:text-stone-300 text-xs font-normal flex-wrap gap-x-2.5 gap-y-0.5">
                <span>Active: <strong className="text-stone-900 dark:text-white font-mono font-bold">{activeGoats}</strong></span>
                <span>Kids: <strong className="text-emerald-700 dark:text-emerald-300 font-mono font-bold">{kidsOnFarmCount}</strong></span>
                <span>Bucks: <strong className="text-stone-900 dark:text-white font-mono font-bold">{males}</strong></span>
                <span>Does: <strong className="text-stone-900 dark:text-white font-mono font-bold">{females}</strong></span>
              </div>
              <div className="flex items-center justify-end text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold group-hover:underline">
                <span>Herd Records</span> <ArrowUpRight className="w-3 h-3 ml-0.5" />
              </div>
            </div>
          }
        />

        {/* Metric 2: Active Pregnancies (Only show the number of pregnant does) */}
        <StatCard
          id="summary-active-pregnancies"
          onClick={() => onNavigateToBreedingEstimator?.('pregnancy_kidding')}
          variant="indigo"
          label="Active Pregnancies"
          value={pregnantGoatsCount}
          unit="pregnant does"
          icon={<Activity className="w-4 h-4" />}
          footer={
            <div className="flex items-center justify-between text-xs text-indigo-700 dark:text-indigo-300 font-semibold">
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
          variant={totalHealthFlags > 0 ? 'rose' : 'amber'}
          label="Health & Medical Care"
          value={underTreatmentCount}
          unit={underTreatmentCount === 1 ? 'under treatment' : 'under treatment'}
          icon={<HeartPulse className="w-4 h-4" />}
          footer={
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs font-normal text-stone-700 dark:text-stone-300 flex-wrap gap-x-2">
                <span>Mortality: <strong className="text-stone-900 dark:text-white font-mono font-bold">{deceasedGoatsCount}</strong></span>
                <span>Quarantine: <strong className="text-amber-700 dark:text-amber-300 font-mono font-bold">{quarantineGoats}</strong></span>
                <span>Under Treatment: <strong className="text-rose-700 dark:text-rose-300 font-mono font-bold">{underTreatmentCount}</strong></span>
              </div>
              <div className="flex items-center justify-end text-[11px] text-rose-700 dark:text-rose-300 font-semibold group-hover:underline">
                Health & Vet <ArrowUpRight className="w-3 h-3 ml-0.5" />
              </div>
            </div>
          }
        />

        {/* Metric 4: Financial (Inside: Sales, Expenditure) */}
        <StatCard
          id="summary-financial"
          onClick={onNavigateToReports}
          variant="blue"
          label="Financial"
          value={formatCurrency(netFinancialBalance)}
          unit={netFinancialBalance >= 0 ? 'net balance' : 'net deficit'}
          icon={<DollarSign className="w-4 h-4" />}
          footer={
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs font-normal text-stone-700 dark:text-stone-300">
                <span>Sales: <strong className="text-emerald-700 dark:text-emerald-300 font-mono font-bold">{formatCurrency(totalSalesAmount)}</strong></span>
                <span>Expenditure: <strong className="text-rose-700 dark:text-rose-300 font-mono font-bold">{formatCurrency(totalExpensesAmount)}</strong></span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-stone-600 dark:text-stone-400">
                <span>{salesToUse.length} sales • {expensesToUse.length} expenses</span>
                <span className="text-sky-700 dark:text-sky-300 font-semibold group-hover:underline flex items-center">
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
