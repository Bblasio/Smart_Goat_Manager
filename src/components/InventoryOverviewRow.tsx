import React, { useMemo } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import {
  Package,
  AlertTriangle,
  Clock,
  Wrench,
  ShieldAlert,
  TrendingUp,
  Wheat,
  Truck,
  ArrowRight,
  ArrowRightLeft,
  ArrowUpRight,
  Pill,
  Sparkles,
} from 'lucide-react';
import { useUnits } from '../context/UnitsContext';
import {
  FeedRecord,
  MachineryRecord,
  FarmInputRecord,
  StockMovementRecord,
  FodderRecord,
  MedicationRecord,
} from '../types';

interface InventoryOverviewRowProps {
  feeds?: FeedRecord[];
  machinery?: MachineryRecord[];
  farmInputs?: FarmInputRecord[];
  stockMovements?: StockMovementRecord[];
  fodder?: FodderRecord[];
  medications?: MedicationRecord[];
  onNavigateToFeedSupply?: () => void;
}

export const InventoryOverviewRow: React.FC<InventoryOverviewRowProps> = ({
  feeds = [],
  machinery = [],
  farmInputs = [],
  stockMovements = [],
  fodder = [],
  medications = [],
  onNavigateToFeedSupply,
}) => {
  const { formatCurrency } = useUnits();

  // Low stock calculations across modules
  const lowStockFeeds = useMemo(
    () => feeds.filter(f => Number(f.quantity) <= (Number(f.min_threshold) || 10)),
    [feeds]
  );
  const lowStockInputs = useMemo(
    () => farmInputs.filter(i => Number(i.quantity) <= (Number(i.min_threshold) || 5)),
    [farmInputs]
  );
  const lowStockMeds = useMemo(
    () => medications.filter(m => Number(m.quantity) <= (Number(m.min_threshold) || 5)),
    [medications]
  );
  const lowStockFodder = useMemo(
    () => fodder.filter(f => Number(f.quantity) <= (Number(f.min_threshold) || 100)),
    [fodder]
  );
  const totalLowStockCount =
    lowStockFeeds.length + lowStockInputs.length + lowStockMeds.length + lowStockFodder.length;

  // Expiring medications within 60 days
  const expiringMeds = useMemo(() => {
    return medications.filter(m => {
      if (!m.expiry_date) return false;
      const diffMs = new Date(m.expiry_date).getTime() - new Date().getTime();
      const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      return diffDays >= 0 && diffDays <= 60;
    });
  }, [medications]);

  // Depleted (zero stock)
  const depletedStockCount = useMemo(() => {
    const zeroFeeds = feeds.filter(f => Number(f.quantity) <= 0).length;
    const zeroInputs = farmInputs.filter(i => Number(i.quantity) <= 0).length;
    const zeroMeds = medications.filter(m => Number(m.quantity) <= 0).length;
    const zeroFodder = fodder.filter(f => Number(f.quantity) <= 0).length;
    return zeroFeeds + zeroInputs + zeroMeds + zeroFodder;
  }, [feeds, farmInputs, medications, fodder]);

  // Machinery maintenance status
  const maintenanceMachinery = useMemo(
    () =>
      machinery.filter(
        m => m.status === 'Needs Maintenance' || m.status === 'In Repair'
      ),
    [machinery]
  );
  const operationalMachineryCount = useMemo(
    () => machinery.filter(m => m.status === 'Operational').length,
    [machinery]
  );

  // Total stock items count
  const totalStockItemsCount =
    feeds.length + machinery.length + farmInputs.length + fodder.length + medications.length;

  // Total valuation calculation
  const totalStockValue = useMemo(() => {
    const feedsVal = feeds.reduce((sum, f) => sum + (Number(f.quantity) * (Number(f.cost_per_unit) || 0)), 0);
    const inputsVal = farmInputs.reduce((sum, i) => sum + (Number(i.quantity) * (Number(i.cost_per_unit) || 0)), 0);
    const machineryVal = machinery.reduce((sum, m) => sum + (Number(m.purchase_cost) || 0), 0);
    const fodderVal = fodder.reduce((sum, f) => sum + (Number(f.quantity) * (Number(f.cost_per_unit) || 0)), 0);
    const medsVal = medications.reduce((sum, m) => sum + (Number(m.quantity) * (Number(m.cost_per_unit) || 0)), 0);
    return feedsVal + inputsVal + machineryVal + fodderVal + medsVal;
  }, [feeds, farmInputs, machinery, fodder, medications]);

  const machineryCapitalValue = useMemo(() => {
    return machinery.reduce((sum, m) => sum + (Number(m.purchase_cost) || 0), 0);
  }, [machinery]);

  // Pie chart distribution
  const categoriesList = useMemo(() => [
    { name: 'Feeds', value: feeds.length, color: '#10b981' }, // emerald
    { name: 'Veterinary', value: medications.length, color: '#0ea5e9' }, // sky
    { name: 'Fodder', value: fodder.length, color: '#84cc16' }, // lime
    { name: 'Inputs & Tools', value: farmInputs.length, color: '#f59e0b' }, // amber
    { name: 'Machinery', value: machinery.length, color: '#8b5cf6' }, // purple
  ], [feeds.length, medications.length, fodder.length, farmInputs.length, machinery.length]);

  const pieData = useMemo(() => {
    const activeCategories = categoriesList.filter(c => c.value > 0);
    if (activeCategories.length === 0) {
      return [{ name: 'Empty', value: 1, color: '#94a3b8' }];
    }
    return activeCategories;
  }, [categoriesList]);

  return (
    <div className="space-y-3.5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-xs transition-colors">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-stone-900 dark:text-white tracking-tight">
                Inventory Overview
              </h3>
              {totalLowStockCount > 0 ? (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500 text-white shadow-2xs animate-pulse">
                  {totalLowStockCount} Low-Stock Alert{totalLowStockCount > 1 ? 's' : ''}
                </span>
              ) : totalStockItemsCount > 0 ? (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-600 text-white shadow-2xs">
                  Reserves Optimal
                </span>
              ) : (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-stone-500 text-white shadow-2xs">
                  Ready for Setup
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Stock composition, reorder thresholds, equipment status, and asset valuation across 5 farm modules
            </p>
          </div>
        </div>

        {onNavigateToFeedSupply && (
          <button
            type="button"
            id="btn-inventory-overview-open"
            onClick={onNavigateToFeedSupply}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold transition-all shadow-2xs cursor-pointer shrink-0 self-start sm:self-auto"
          >
            <span>Open Inventory Hub</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* 3-Card Grid Matching First Page Row (DashboardInsightsRow) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full">
        {/* Card 1: Stock Items Distribution (Donut Chart matching Goat Population Overview) */}
        <div className="lg:col-span-4 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between transition-colors">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <Package className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-stone-900 dark:text-white tracking-tight">
                Stock Distribution
              </h3>
            </div>
            <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 font-mono">
              5 Modules
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 py-1">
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
                      <Cell key={`cell-inventory-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              {/* Center Absolute Label */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                <span className="text-2xl font-extrabold font-mono text-stone-900 dark:text-white leading-none">
                  {totalStockItemsCount}
                </span>
                <span className="text-[10px] text-stone-500 dark:text-stone-400 mt-0.5 font-medium">
                  Total Items
                </span>
              </div>
            </div>

            {/* Legend Items on Right */}
            <div className="space-y-2 flex-1 pl-1">
              {categoriesList.map(cat => {
                const percent =
                  totalStockItemsCount > 0
                    ? Math.round((cat.value / totalStockItemsCount) * 100)
                    : 0;
                return (
                  <div key={cat.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-xs font-medium text-stone-700 dark:text-stone-300 truncate">
                        {cat.name}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-stone-900 dark:text-white font-mono shrink-0 ml-1">
                      {cat.value}{' '}
                      <span className="text-stone-400 font-normal">({percent}%)</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400 mt-2">
            <span>Aggregated catalog records</span>
            {onNavigateToFeedSupply && (
              <button
                type="button"
                onClick={onNavigateToFeedSupply}
                className="text-emerald-600 dark:text-emerald-400 hover:underline font-semibold flex items-center gap-0.5 cursor-pointer"
              >
                Stock Overview <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Card 2: Inventory Alerts (4-Quadrant Box matching Health Alerts) */}
        <div className="lg:col-span-4 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between transition-colors">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/80 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-stone-900 dark:text-white tracking-tight">
                Inventory Alerts
              </h3>
            </div>
            {onNavigateToFeedSupply && (
              <button
                type="button"
                onClick={onNavigateToFeedSupply}
                className="text-xs text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white font-medium cursor-pointer"
              >
                Stock Alerts &rarr;
              </button>
            )}
          </div>

          {/* 4 Quadrants strictly structured like Health Alerts / Quick Summary */}
          <div className="grid grid-cols-2 gap-3 flex-1">
            {/* 1. Low-Stock Items */}
            <div
              onClick={onNavigateToFeedSupply}
              className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-950/90 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center">
                  <AlertTriangle className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                  Reorder
                </span>
              </div>
              <div className="mt-2">
                <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                  Low-Stock Items
                </span>
                <span className={`text-base font-bold font-mono mt-0.5 block ${totalLowStockCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-stone-900 dark:text-white'}`}>
                  {totalLowStockCount}
                </span>
              </div>
            </div>

            {/* 2. Expiring Meds */}
            <div
              onClick={onNavigateToFeedSupply}
              className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-950/90 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 flex items-center justify-center">
                  <Clock className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold">
                  &le; 60 Days
                </span>
              </div>
              <div className="mt-2">
                <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                  Expiring Meds
                </span>
                <span className={`text-base font-bold font-mono mt-0.5 block ${expiringMeds.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-stone-900 dark:text-white'}`}>
                  {expiringMeds.length}
                </span>
              </div>
            </div>

            {/* 3. Machinery Service */}
            <div
              onClick={onNavigateToFeedSupply}
              className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950/90 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-500/30 flex items-center justify-center">
                  <Wrench className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold">
                  Equipment
                </span>
              </div>
              <div className="mt-2">
                <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                  Needs Service
                </span>
                <span className={`text-base font-bold font-mono mt-0.5 block ${maintenanceMachinery.length > 0 ? 'text-blue-600 dark:text-blue-400' : 'text-stone-900 dark:text-white'}`}>
                  {maintenanceMachinery.length}
                </span>
              </div>
            </div>

            {/* 4. Depleted (Zero) Stock */}
            <div
              onClick={onNavigateToFeedSupply}
              className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-300 dark:border-stone-700 flex items-center justify-center">
                  <ShieldAlert className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] text-stone-500 dark:text-stone-400 font-semibold">
                  Zero Qty
                </span>
              </div>
              <div className="mt-2">
                <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                  Depleted Items
                </span>
                <span className={`text-base font-bold font-mono mt-0.5 block ${depletedStockCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-stone-900 dark:text-white'}`}>
                  {depletedStockCount}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Quick Inventory Summary & Valuation (4-Quadrant Box matching Quick Summary) */}
        <div className="lg:col-span-4 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between transition-colors">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/80 border border-teal-200 dark:border-teal-500/30 flex items-center justify-center text-teal-600 dark:text-teal-400">
                <TrendingUp className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-stone-900 dark:text-white tracking-tight">
                Inventory Summary
              </h3>
            </div>
            {onNavigateToFeedSupply && (
              <button
                type="button"
                onClick={onNavigateToFeedSupply}
                className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
              >
                View Catalog
              </button>
            )}
          </div>

          {/* 4 Quadrants strictly structured like Quick Summary */}
          <div className="grid grid-cols-2 gap-3 flex-1">
            {/* 1. Total Stock Value */}
            <div
              onClick={onNavigateToFeedSupply}
              className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/90 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center">
                  <TrendingUp className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  Assets
                </span>
              </div>
              <div className="mt-2">
                <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                  Total Valuation
                </span>
                <span className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 block truncate">
                  {formatCurrency(totalStockValue)}
                </span>
              </div>
            </div>

            {/* 2. Feed & Forage Varieties */}
            <div
              onClick={onNavigateToFeedSupply}
              className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-lime-100 dark:bg-lime-950/90 text-lime-700 dark:text-lime-400 border border-lime-200 dark:border-lime-500/30 flex items-center justify-center">
                  <Wheat className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] text-lime-700 dark:text-lime-400 font-semibold">
                  Forage
                </span>
              </div>
              <div className="mt-2">
                <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                  Feeds &amp; Fodder
                </span>
                <span className="text-base font-bold font-mono text-stone-900 dark:text-white mt-0.5 block">
                  {feeds.length + fodder.length}{' '}
                  <span className="text-xs font-normal text-stone-500">lines</span>
                </span>
              </div>
            </div>

            {/* 3. Machinery Fleet */}
            <div
              onClick={onNavigateToFeedSupply}
              className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-purple-100 dark:bg-purple-950/90 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-500/30 flex items-center justify-center">
                  <Truck className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] text-purple-600 dark:text-purple-400 font-semibold">
                  Fleet
                </span>
              </div>
              <div className="mt-2">
                <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                  Active Equipment
                </span>
                <span className="text-base font-bold font-mono text-stone-900 dark:text-white mt-0.5 block truncate">
                  {operationalMachineryCount} / {machinery.length}{' '}
                  <span className="text-xs font-normal text-stone-500">Ready</span>
                </span>
              </div>
            </div>

            {/* 4. Movements Logged */}
            <div
              onClick={onNavigateToFeedSupply}
              className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-950/60 hover:bg-stone-100 dark:hover:bg-stone-950/90 border border-stone-200/80 dark:border-stone-800 transition-all cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-cyan-100 dark:bg-cyan-950/90 text-cyan-700 dark:text-cyan-400 border border-cyan-200 dark:border-cyan-500/30 flex items-center justify-center">
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                </div>
                <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-semibold">
                  Audit
                </span>
              </div>
              <div className="mt-2">
                <span className="text-[11px] text-stone-600 dark:text-stone-400 font-medium block">
                  Movements
                </span>
                <span className="text-base font-bold font-mono text-stone-900 dark:text-white mt-0.5 block">
                  {stockMovements.length}{' '}
                  <span className="text-xs font-normal text-stone-500">logged</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
