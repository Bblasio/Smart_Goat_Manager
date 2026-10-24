import React, { useMemo } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import {
  PawPrint,
  HeartPulse,
  TrendingDown,
  Receipt,
  ArrowUpRight,
  ShieldAlert,
  Stethoscope,
  Eye,
  AlertTriangle,
  Plus,
  Scale,
  Calendar,
  CheckCircle2,
} from 'lucide-react';
import { useUnits } from '../context/UnitsContext';
import { GoatRecord, HealthRecord, BreedingRecord, SaleRecord, ExpenseRecord, MortalityRecord, QuarantineRecord, UserRole } from '../types';

interface DashboardInsightsRowProps {
  role?: UserRole;
  goats: GoatRecord[];
  health: HealthRecord[];
  breeding: BreedingRecord[];
  sales: SaleRecord[];
  expenses?: ExpenseRecord[];
  mortalities?: MortalityRecord[];
  quarantineRecords?: QuarantineRecord[];
  onNavigateToRecords?: () => void;
  onNavigateToHealth?: (subTab?: string) => void;
  onNavigateToBreeding?: () => void;
  onNavigateToReports?: () => void;
  onNavigateToFeedSupply?: () => void;
  onNavigateToTasks?: () => void;
  onOpenAddModal?: () => void;
}

export const DashboardInsightsRow: React.FC<DashboardInsightsRowProps> = ({
  role = 'Owner',
  goats = [],
  health = [],
  breeding = [],
  sales = [],
  expenses = [],
  mortalities = [],
  quarantineRecords = [],
  onNavigateToRecords,
  onNavigateToHealth,
  onNavigateToBreeding,
  onNavigateToReports,
  onNavigateToFeedSupply,
  onNavigateToTasks,
  onOpenAddModal,
}) => {
  const { formatCurrency } = useUnits();
  const isAdminOrOwner = role === 'Owner';

  // Set of deceased goat tags/IDs (from Mortality module records, status Dead/Deceased, death_date)
  const deadGoatIds = useMemo(() => {
    const set = new Set<string>();
    (mortalities || []).forEach(m => {
      const tag = (m.goat_id || (m as any).tag_number || m.id || '').trim().toUpperCase();
      if (tag) set.add(tag);
    });
    (goats || []).forEach(g => {
      const st = (g.status || '').toLowerCase();
      if (st === 'dead' || st === 'deceased' || Boolean(g.death_date)) {
        if (g.id) set.add(g.id.trim().toUpperCase());
        if (g.tag_number) set.add(g.tag_number.trim().toUpperCase());
      }
    });
    return set;
  }, [mortalities, goats]);

  // Set of sold goat tags/IDs (from Sales records and status Sold)
  const soldGoatIds = useMemo(() => {
    const set = new Set<string>();
    (sales || []).forEach(s => {
      const tag = (s.goat_id || (s as any).tag_number || s.id || '').trim().toUpperCase();
      if (tag) set.add(tag);
    });
    (goats || []).forEach(g => {
      const st = (g.status || '').toLowerCase();
      if (st === 'sold') {
        if (g.id) set.add(g.id.trim().toUpperCase());
        if (g.tag_number) set.add(g.tag_number.trim().toUpperCase());
      }
    });
    return set;
  }, [sales, goats]);

  // 1. Population Overview: Strictly living, on-farm herd (excluding deceased & sold animals, and ghost tags)
  const livingHerd = useMemo(() => {
    return (goats || []).filter(g => {
      const cleanTag = (g.tag_number || '').trim().toUpperCase();
      const cleanId = (g.id || '').trim().toUpperCase();
      if (/^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(cleanTag)) return false;
      if (deadGoatIds.has(cleanTag) || deadGoatIds.has(cleanId)) return false;
      if (soldGoatIds.has(cleanTag) || soldGoatIds.has(cleanId)) return false;
      const st = (g.status || '').toLowerCase();
      if (st === 'dead' || st === 'deceased' || st === 'sold') return false;
      return true;
    });
  }, [goats, deadGoatIds, soldGoatIds]);

  // Active flock on main pasture (living goats not in isolation quarantine)
  const activeFlock = useMemo(() => {
    return livingHerd.filter(g => g.status !== 'Quarantine');
  }, [livingHerd]);

  const totalLivingGoats = livingHerd.length;
  const females = livingHerd.filter(g => (g.gender || '').toLowerCase().startsWith('f')).length;
  const males = livingHerd.filter(g => (g.gender || '').toLowerCase().startsWith('m')).length;
  const femalePercent = totalLivingGoats > 0 ? Math.round((females / totalLivingGoats) * 100) : 0;
  const malePercent = totalLivingGoats > 0 ? Math.round((males / totalLivingGoats) * 100) : 0;

  const pieData = useMemo(() => {
    if (totalLivingGoats === 0) {
      return [{ name: 'None', value: 1, color: '#94a3b8' }];
    }
    return [
      { name: 'Female', value: females, color: '#10b981' },
      { name: 'Male', value: males, color: '#0ea5e9' },
    ];
  }, [females, males, totalLivingGoats]);

  // Map of latest health record per goat tag/id
  const latestHealthMap = useMemo(() => {
    const map = new Map<string, HealthRecord>();
    const sorted = [...(health || [])].sort(
      (a, b) => new Date(b.checkup_date || 0).getTime() - new Date(a.checkup_date || 0).getTime()
    );
    sorted.forEach(h => {
      const tag = (h.goat_id || '').trim().toUpperCase().replace(/^#/, '');
      if (tag && !map.has(tag)) {
        map.set(tag, h);
      }
    });
    return map;
  }, [health]);

  // -------------------------------------------------------------
  // Card 2: Health Alerts (Quarantine, Undertreatment, Critical, Observation)
  // Structured to fetch directly from Quarantine module and Health records with respective status
  // -------------------------------------------------------------
  // Isolation / Quarantine: strictly living herd members currently in quarantine (matches Quarantine page)
  const quarantineCount = useMemo(() => {
    const activeQuarantineKeys = new Set(
      (quarantineRecords || [])
        .filter(q => q.status === 'Active')
        .flatMap(q => [
          (q.goat_id || '').toUpperCase().trim(),
          (q.goat_id || '').toUpperCase().trim().replace(/^#/, ''),
        ])
    );
    return (goats || []).filter(g => {
      const st = (g.status || '').toLowerCase();
      if (st === 'dead' || st === 'deceased' || st === 'sold') return false;
      const gTag = (g.tag_number || '').toUpperCase().trim();
      const gTagClean = gTag.replace(/^#/, '');
      const gId = (g.id || '').toUpperCase().trim();
      if (soldGoatIds.has(gTag) || soldGoatIds.has(gTagClean) || soldGoatIds.has(gId)) return false;
      if (deadGoatIds.has(gTag) || deadGoatIds.has(gTagClean) || deadGoatIds.has(gId)) return false;
      if (/^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(gTag)) return false;
      return (
        g.status === 'Quarantine' ||
        activeQuarantineKeys.has(gTag) ||
        activeQuarantineKeys.has(gTagClean) ||
        activeQuarantineKeys.has(gId)
      );
    }).length;
  }, [goats, quarantineRecords, soldGoatIds, deadGoatIds]);

  // Under Treatment: fetched directly from Health records with status 'Under Treatment'
  const underTreatmentCount = useMemo(() => {
    return (health || []).filter(h => {
      const st = (h.status || '').toLowerCase().trim();
      return st === 'under treatment' || st === 'treatment';
    }).length;
  }, [health]);

  // Critical: fetched directly from Health records with status 'Critical'
  const criticalCount = useMemo(() => {
    return (health || []).filter(h => {
      const st = (h.status || '').toLowerCase().trim();
      return st === 'critical';
    }).length;
  }, [health]);

  // Observation: fetched directly from Health records with status 'Observation'
  const observationCount = useMemo(() => {
    return (health || []).filter(h => {
      const st = (h.status || '').toLowerCase().trim();
      return st === 'observation' || st === 'under observation';
    }).length;
  }, [health]);

  // -------------------------------------------------------------
  // Card 3: Quick Summary (For Admin / Owner)
  // -------------------------------------------------------------
  const pregnantDoesCount = useMemo(() => {
    return breeding.filter(
      b => (b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed') && b.status !== 'Delivered' && b.status !== 'Failed'
    ).length;
  }, [breeding]);

  const totalExpenseAmount = useMemo(() => {
    return expenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  }, [expenses]);

  const salesThisMonthAmount = useMemo(() => {
    const currentMonth = new Date().toISOString().slice(0, 7);
    return sales
      .filter(s => (s.sale_date || (s as any).date || '').startsWith(currentMonth))
      .reduce((acc, s) => acc + (Number(s.price) || 0), 0);
  }, [sales]);

  // Mortality count: fetched directly from Mortality module records
  const mortalityCount = useMemo(() => {
    return (mortalities || []).length;
  }, [mortalities]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full">
      {/* 1. Goat Population Overview Card (Consistent across roles) */}
      <div className="lg:col-span-4 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between transition-colors">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <PawPrint className="w-4 h-4" />
          </div>
          <h3 className="text-base font-bold text-stone-900 dark:text-white tracking-tight">
            Goat Population Overview
          </h3>
        </div>

        <div className="flex items-center justify-between gap-4 py-2">
          {/* Donut Chart with center total count */}
          <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={62}
                  stroke="none"
                  paddingAngle={3}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            {/* Center Absolute Label */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
              <span className="text-2xl font-extrabold font-mono text-stone-900 dark:text-white leading-none">
                {totalLivingGoats}
              </span>
              <span className="text-[10px] text-stone-500 dark:text-stone-400 mt-0.5 font-medium">
                Total Herds
              </span>
            </div>
          </div>

          {/* Legend Items on Right */}
          <div className="space-y-3.5 flex-1 pl-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#10b981] inline-block shrink-0" />
                <span className="text-xs font-medium text-stone-700 dark:text-stone-300">Female</span>
              </div>
              <div className="text-xs font-bold text-stone-900 dark:text-white font-mono">
                {females} <span className="text-stone-400 font-normal">({femalePercent}%)</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#0ea5e9] inline-block shrink-0" />
                <span className="text-xs font-medium text-stone-700 dark:text-stone-300">Male</span>
              </div>
              <div className="text-xs font-bold text-stone-900 dark:text-white font-mono">
                {males} <span className="text-stone-400 font-normal">({malePercent}%)</span>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
          <span>Active: {activeFlock.length} &bull; Quarantine: {quarantineCount}</span>
          {onNavigateToRecords && (
            <button
              type="button"
              onClick={onNavigateToRecords}
              className="text-emerald-600 dark:text-emerald-400 hover:underline font-semibold flex items-center gap-0.5 cursor-pointer"
            >
              Herd Records <ArrowUpRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Middle Card:
          - If Admin/Owner: Health Alerts 4-quadrant box (Quarantine, Under Treatment, Critical, Observation)
          - If Manager/Staff: Shift Priorities / Operational Status (avoids repeating Recent Activities) */}
      <div className="lg:col-span-4 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between transition-colors">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/80 border border-rose-200 dark:border-rose-500/30 flex items-center justify-center text-rose-600 dark:text-rose-400">
              <HeartPulse className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-stone-900 dark:text-white tracking-tight">
              {isAdminOrOwner ? 'Health Alerts' : 'Shift Health Status'}
            </h3>
          </div>
          {onNavigateToHealth && (
            <button
              type="button"
              onClick={() => onNavigateToHealth()}
              className="text-xs text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white font-medium cursor-pointer"
            >
              Health & Vet &rarr;
            </button>
          )}
        </div>

        {/* 4 Quadrants strictly structured like Quick Summary */}
        <div className="grid grid-cols-2 gap-3 flex-1">
          {/* Quarantine */}
          <div
            onClick={() => onNavigateToHealth ? onNavigateToHealth('quarantine') : undefined}
            className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-950/90 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center">
                <ShieldAlert className="w-3.5 h-3.5" />
              </div>
              <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                Isolation
              </span>
            </div>
            <div className="mt-2">
              <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                Quarantine
              </span>
              <span className="text-base font-bold font-mono text-stone-900 dark:text-white mt-0.5 block">
                {quarantineCount}
              </span>
            </div>
          </div>

          {/* Under Treatment */}
          <div
            onClick={() => onNavigateToHealth ? onNavigateToHealth('treatments') : undefined}
            className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950/90 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-500/30 flex items-center justify-center">
                <Stethoscope className="w-3.5 h-3.5" />
              </div>
              <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold">
                Clinical
              </span>
            </div>
            <div className="mt-2">
              <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                Undertreatment
              </span>
              <span className="text-base font-bold font-mono text-stone-900 dark:text-white mt-0.5 block">
                {underTreatmentCount}
              </span>
            </div>
          </div>

          {/* Critical */}
          <div
            onClick={() => onNavigateToHealth ? onNavigateToHealth('treatments') : undefined}
            className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-950/90 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 flex items-center justify-center">
                <AlertTriangle className="w-3.5 h-3.5" />
              </div>
              <span className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold">
                Urgent
              </span>
            </div>
            <div className="mt-2">
              <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                Critical
              </span>
              <span className="text-base font-bold font-mono text-stone-900 dark:text-white mt-0.5 block">
                {criticalCount}
              </span>
            </div>
          </div>

          {/* Observation */}
          <div
            onClick={() => onNavigateToHealth ? onNavigateToHealth('checkups') : undefined}
            className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="w-7 h-7 rounded-lg bg-purple-100 dark:bg-purple-950/90 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-500/30 flex items-center justify-center">
                <Eye className="w-3.5 h-3.5" />
              </div>
              <span className="text-[10px] text-purple-600 dark:text-purple-400 font-semibold">
                Watch
              </span>
            </div>
            <div className="mt-2">
              <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                Observation
              </span>
              <span className="text-base font-bold font-mono text-stone-900 dark:text-white mt-0.5 block">
                {observationCount}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Right Card:
          - If Admin/Owner: Quick Summary with:
             1. Pregnant Does (replaces Feed stock)
             2. Expense Value (replaces Health alerts)
             3. Sales This Month
             4. Mortality (replaces Due dates)
             Header "View Reports" takes user DIRECTLY to Reports module!
          - If Managers/Staff: Quick Action card with relevant recording & restocking operations */}
      <div className="lg:col-span-4 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between transition-colors">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <Receipt className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-stone-900 dark:text-white tracking-tight">
              {isAdminOrOwner ? 'Quick Summary' : 'Quick Actions'}
            </h3>
          </div>
          {isAdminOrOwner ? (
            <button
              type="button"
              onClick={onNavigateToReports}
              className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
            >
              View Reports
            </button>
          ) : (
            <span className="text-xs text-stone-400 font-medium">Shift Tools</span>
          )}
        </div>

        {isAdminOrOwner ? (
          /* Admin / Owner Quick Summary Quadrants */
          <div className="grid grid-cols-2 gap-3 flex-1">
            {/* 1. Pregnant Does (Replaces Feed Stock) */}
            <div
              onClick={onNavigateToBreeding}
              className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/90 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center">
                  <HeartPulse className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  Gestating
                </span>
              </div>
              <div className="mt-2">
                <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                  Pregnant Does
                </span>
                <span className="text-base font-bold font-mono text-stone-900 dark:text-white mt-0.5 block">
                  {pregnantDoesCount}
                </span>
              </div>
            </div>

            {/* 2. Expense Value (Replaces Health alerts) */}
            <div
              onClick={onNavigateToReports}
              className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-950/90 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 flex items-center justify-center">
                  <TrendingDown className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold">
                  Expenditure
                </span>
              </div>
              <div className="mt-2">
                <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                  Expense Value
                </span>
                <span className="text-base font-bold font-mono text-stone-900 dark:text-white mt-0.5 block truncate">
                  {formatCurrency(totalExpenseAmount)}
                </span>
              </div>
            </div>

            {/* 3. Sales This Month */}
            <div
              onClick={onNavigateToReports}
              className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-cyan-100 dark:bg-cyan-950/90 text-cyan-700 dark:text-cyan-400 border border-cyan-200 dark:border-cyan-500/30 flex items-center justify-center">
                  <Receipt className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  Revenue
                </span>
              </div>
              <div className="mt-2">
                <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                  Sales This Month
                </span>
                <span className="text-base font-bold font-mono text-stone-900 dark:text-white mt-0.5 block truncate">
                  {formatCurrency(salesThisMonthAmount)}
                </span>
              </div>
            </div>

            {/* 4. Mortality (Replaces Due Dates) */}
            <div
              onClick={() => onNavigateToHealth ? onNavigateToHealth('mortality') : undefined}
              className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-300 dark:border-stone-700 flex items-center justify-center">
                  <AlertTriangle className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] text-stone-500 dark:text-stone-400 font-semibold">
                  Audit
                </span>
              </div>
              <div className="mt-2">
                <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                  Mortality
                </span>
                <span className="text-base font-bold font-mono text-stone-900 dark:text-white mt-0.5 block">
                  {mortalityCount}
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Managers & Staff: Quick Actions grid (record health, restock feed, record mating/birth, daily tasks) */
          <div className="grid grid-cols-2 gap-3 flex-1">
            {/* Record Health Checkup */}
            <button
              type="button"
              onClick={() => onNavigateToHealth ? onNavigateToHealth('checkups') : undefined}
              className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/80 text-left transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                <Stethoscope className="w-3.5 h-3.5" />
              </div>
              <div className="mt-2">
                <span className="text-xs font-bold text-stone-900 dark:text-white block">
                  Log Health Check
                </span>
                <span className="text-[10px] text-stone-500 dark:text-stone-400 block mt-0.5">
                  Record exam or treatment
                </span>
              </div>
            </button>

            {/* Restock & Feed Supply */}
            <button
              type="button"
              onClick={onNavigateToFeedSupply}
              className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 border border-amber-200 dark:border-amber-800/80 text-left transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div className="w-7 h-7 rounded-lg bg-amber-600 text-white flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                <Plus className="w-3.5 h-3.5" />
              </div>
              <div className="mt-2">
                <span className="text-xs font-bold text-stone-900 dark:text-white block">
                  Restock Supply
                </span>
                <span className="text-[10px] text-stone-500 dark:text-stone-400 block mt-0.5">
                  Feed & inputs restock
                </span>
              </div>
            </button>

            {/* Record Kidding / Mating */}
            <button
              type="button"
              onClick={onNavigateToBreeding}
              className="p-3.5 rounded-xl bg-purple-50/80 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-950/70 border border-purple-200 dark:border-purple-800/80 text-left transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div className="w-7 h-7 rounded-lg bg-purple-600 text-white flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                <HeartPulse className="w-3.5 h-3.5" />
              </div>
              <div className="mt-2">
                <span className="text-xs font-bold text-stone-900 dark:text-white block">
                  Record Mating / Birth
                </span>
                <span className="text-[10px] text-stone-500 dark:text-stone-400 block mt-0.5">
                  Register new kids
                </span>
              </div>
            </button>

            {/* Shift Tasks */}
            <button
              type="button"
              onClick={onNavigateToTasks}
              className="p-3.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-950/70 border border-blue-200 dark:border-blue-800/80 text-left transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
              <div className="mt-2">
                <span className="text-xs font-bold text-stone-900 dark:text-white block">
                  Shift Tasks
                </span>
                <span className="text-[10px] text-stone-500 dark:text-stone-400 block mt-0.5">
                  View daily checklists
                </span>
              </div>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
