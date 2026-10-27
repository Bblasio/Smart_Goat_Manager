import React from 'react';
import {
  Package,
  AlertTriangle,
  Wrench,
  TrendingUp,
  ArrowRight,
  Wheat,
  Plus,
  Truck,
  Sprout,
  Pill,
  Clock,
  ShieldAlert,
  CheckCircle2,
  Calendar,
  Layers,
} from 'lucide-react';
import {
  FeedRecord,
  MachineryRecord,
  FarmInputRecord,
  FodderRecord,
  MedicationRecord,
} from '../../types';
import { useUnits } from '../../context/UnitsContext';

interface StockOverviewTabProps {
  feeds: FeedRecord[];
  machinery: MachineryRecord[];
  farmInputs: FarmInputRecord[];
  fodder: FodderRecord[];
  medications: MedicationRecord[];
  onNavigateTab: (tab: 'feeds' | 'machinery' | 'farm_inputs' | 'fodder' | 'meds') => void;
  onOpenAddModal: (defaultCategory?: string) => void;
  isOwnerOrManager: boolean;
  onOpenRestockModal?: (item: FeedRecord | MedicationRecord | FarmInputRecord, type: 'feed' | 'med' | 'input') => void;
}

export const StockOverviewTab: React.FC<StockOverviewTabProps> = ({
  feeds,
  machinery,
  farmInputs,
  fodder,
  medications,
  onNavigateTab,
  onOpenAddModal,
  isOwnerOrManager,
  onOpenRestockModal,
}) => {
  const { formatCurrency } = useUnits();

  // Low stock calculations
  const lowStockFeeds = feeds.filter(f => f.quantity <= (f.min_threshold || 10));
  const lowStockInputs = farmInputs.filter(i => i.quantity <= (i.min_threshold || 5));
  const lowStockMeds = medications.filter(m => m.quantity <= (m.min_threshold || 5));
  const lowStockFodder = fodder.filter(f => f.quantity <= (f.min_threshold || 100));
  const totalLowStockCount = lowStockFeeds.length + lowStockInputs.length + lowStockMeds.length + lowStockFodder.length;

  // Machinery maintenance status
  const maintenanceMachinery = machinery.filter(
    m => m.status === 'Needs Maintenance' || m.status === 'In Repair'
  );

  // Total stock items count
  const totalStockItemsCount =
    feeds.length + machinery.length + farmInputs.length + fodder.length + medications.length;

  // Estimated inventory asset valuation in KES
  const feedsValue = feeds.reduce((sum, f) => sum + (f.quantity * (f.cost_per_unit || 0)), 0);
  const inputsValue = farmInputs.reduce((sum, i) => sum + (i.quantity * (i.cost_per_unit || 0)), 0);
  const machineryValue = machinery.reduce((sum, m) => sum + (m.purchase_cost || 0), 0);
  const fodderValue = fodder.reduce((sum, f) => sum + (f.quantity * (f.cost_per_unit || 0)), 0);
  const medsValue = medications.reduce((sum, m) => sum + (m.quantity * (m.cost_per_unit || 0)), 0);
  const totalStockValue = feedsValue + inputsValue + machineryValue + fodderValue + medsValue;


  return (
    <div className="space-y-6">
      {/* 4 Primary Stock KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {/* KPI 1: Total Stock Items */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs hover:border-emerald-300 dark:hover:border-emerald-700 transition-all">
          <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
            <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Total Stock Items</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-2xs">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-stone-900 dark:text-white mt-2">
            {totalStockItemsCount}
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1 flex items-center gap-1.5 flex-wrap">
            <span>Across 5 inventory modules</span>
          </p>
        </div>

        {/* KPI 2: Low-Stock Alerts */}
        <div className={`p-4 sm:p-5 rounded-2xl bg-white dark:bg-stone-900 border shadow-2xs transition-all ${
          totalLowStockCount > 0
            ? 'border-amber-400 dark:border-amber-600/80 bg-amber-50/20 dark:bg-amber-950/10'
            : 'border-stone-200/90 dark:border-stone-800'
        }`}>
          <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
            <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Low-Stock Alerts</span>
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shadow-2xs ${
              totalLowStockCount > 0 ? 'bg-amber-500 text-white animate-pulse' : 'bg-emerald-600 text-white'
            }`}>
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-stone-900 dark:text-white mt-2">
            {totalLowStockCount}
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
            {totalLowStockCount > 0 ? 'Items below safety threshold' : 'All stockpiles healthy'}
          </p>
        </div>

        {/* KPI 3: Stock Valuation */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs hover:border-emerald-300 dark:hover:border-emerald-700 transition-all">
          <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
            <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Total Stock Value</span>
            <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-2xs">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-2 truncate">
            {formatCurrency(totalStockValue)}
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
            Combined capital &amp; feed assets
          </p>
        </div>

        {/* KPI 4: Machinery Condition */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs hover:border-blue-300 dark:hover:border-blue-700 transition-all">
          <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
            <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Machinery &amp; Tools</span>
            <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-2xs">
              <Wrench className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-stone-900 dark:text-white mt-2">
            {machinery.length}
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
            {maintenanceMachinery.length > 0
              ? `${maintenanceMachinery.length} need maintenance`
              : `${machinery.filter(m => m.status === 'Operational').length} Operational`}
          </p>
        </div>
      </div>

      {/* Category Summaries Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-bold text-stone-900 dark:text-white tracking-tight">
              Inventory Category Summaries
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Select any inventory category below to manage specific items, batches, and records.
            </p>
          </div>
          <button
            type="button"
            id="btn-overview-add-item"
            onClick={() => onOpenAddModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 active:scale-98 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Add Item / Batch</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* 1. Feeds & Supplements */}
          <div
            onClick={() => onNavigateTab('feeds')}
            className="p-5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs hover:border-emerald-400 dark:hover:border-emerald-600 transition-all cursor-pointer group flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shadow-2xs">
                    <Wheat className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      Feeds &amp; Supplements
                    </h4>
                    <span className="text-[11px] text-stone-500 dark:text-stone-400">Purchased nutrition &amp; minerals</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-stone-400 group-hover:translate-x-1 group-hover:text-emerald-600 transition-all" />
              </div>
              <div className="grid grid-cols-3 gap-2 py-2.5 my-2 border-y border-stone-100 dark:border-stone-800 text-center">
                <div>
                  <span className="text-xs text-stone-400 block">Items</span>
                  <span className="text-sm font-bold font-mono text-stone-900 dark:text-stone-100">{feeds.length}</span>
                </div>
                <div>
                  <span className="text-xs text-stone-400 block">Low Stock</span>
                  <span className={`text-sm font-bold font-mono ${lowStockFeeds.length > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {lowStockFeeds.length}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-stone-400 block">Value</span>
                  <span className="text-xs font-bold font-mono text-stone-800 dark:text-stone-200 truncate block">
                    {formatCurrency(feedsValue)}
                  </span>
                </div>
              </div>
            </div>
            <div className="pt-2 flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
              <span>Manage Feeds &amp; Batches</span>
              <span className="text-[11px] text-stone-400 font-normal">Concentrates, dairy meal &amp; salts</span>
            </div>
          </div>

          {/* 2. Machinery & Equipment */}
          <div
            onClick={() => onNavigateTab('machinery')}
            className="p-5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs hover:border-blue-400 dark:hover:border-blue-600 transition-all cursor-pointer group flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 flex items-center justify-center shadow-2xs">
                    <Wrench className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      Machinery &amp; Equipment
                    </h4>
                    <span className="text-[11px] text-stone-500 dark:text-stone-400">Tractors, cutters, milkers &amp; tools</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-stone-400 group-hover:translate-x-1 group-hover:text-blue-600 transition-all" />
              </div>
              <div className="grid grid-cols-3 gap-2 py-2.5 my-2 border-y border-stone-100 dark:border-stone-800 text-center">
                <div>
                  <span className="text-xs text-stone-400 block">Machines</span>
                  <span className="text-sm font-bold font-mono text-stone-900 dark:text-stone-100">{machinery.length}</span>
                </div>
                <div>
                  <span className="text-xs text-stone-400 block">Operational</span>
                  <span className="text-sm font-bold font-mono text-emerald-600">
                    {machinery.filter(m => m.status === 'Operational').length}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-stone-400 block">Service Due</span>
                  <span className={`text-sm font-bold font-mono ${maintenanceMachinery.length > 0 ? 'text-rose-600' : 'text-stone-500'}`}>
                    {maintenanceMachinery.length}
                  </span>
                </div>
              </div>
            </div>
            <div className="pt-2 flex items-center justify-between text-xs text-blue-600 dark:text-blue-400 font-semibold">
              <span>View Machinery Registry</span>
              <span className="text-[11px] text-stone-400 font-normal">Service logs &amp; spare parts</span>
            </div>
          </div>

          {/* 3. Farm Inputs */}
          <div
            onClick={() => onNavigateTab('farm_inputs')}
            className="p-5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs hover:border-amber-400 dark:hover:border-amber-600 transition-all cursor-pointer group flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shadow-2xs">
                    <Sprout className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                      Farm Inputs
                    </h4>
                    <span className="text-[11px] text-stone-500 dark:text-stone-400">Fertilizers, seeds, crop supplies</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-stone-400 group-hover:translate-x-1 group-hover:text-amber-600 transition-all" />
              </div>
              <div className="grid grid-cols-3 gap-2 py-2.5 my-2 border-y border-stone-100 dark:border-stone-800 text-center">
                <div>
                  <span className="text-xs text-stone-400 block">Inputs</span>
                  <span className="text-sm font-bold font-mono text-stone-900 dark:text-stone-100">{farmInputs.length}</span>
                </div>
                <div>
                  <span className="text-xs text-stone-400 block">Low Stock</span>
                  <span className={`text-sm font-bold font-mono ${lowStockInputs.length > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {lowStockInputs.length}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-stone-400 block">Value</span>
                  <span className="text-xs font-bold font-mono text-stone-800 dark:text-stone-200 truncate block">
                    {formatCurrency(inputsValue)}
                  </span>
                </div>
              </div>
            </div>
            <div className="pt-2 flex items-center justify-between text-xs text-amber-600 dark:text-amber-400 font-semibold">
              <span>Manage Crop Inputs</span>
              <span className="text-[11px] text-stone-400 font-normal">Fertilizers &amp; seed lots</span>
            </div>
          </div>



          {/* 5. Fodder Management */}
          <div
            onClick={() => onNavigateTab('fodder')}
            className="p-5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs hover:border-teal-400 dark:hover:border-teal-600 transition-all cursor-pointer group flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center shadow-2xs">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">
                      Fodder Management
                    </h4>
                    <span className="text-[11px] text-stone-500 dark:text-stone-400">On-farm planting &amp; harvest yields</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-stone-400 group-hover:translate-x-1 group-hover:text-teal-600 transition-all" />
              </div>
              <div className="grid grid-cols-3 gap-2 py-2.5 my-2 border-y border-stone-100 dark:border-stone-800 text-center">
                <div>
                  <span className="text-xs text-stone-400 block">Plots</span>
                  <span className="text-sm font-bold font-mono text-stone-900 dark:text-stone-100">{fodder.length}</span>
                </div>
                <div>
                  <span className="text-xs text-stone-400 block">Available</span>
                  <span className="text-sm font-bold font-mono text-teal-600">
                    {fodder.reduce((sum, f) => sum + f.quantity, 0)} kg
                  </span>
                </div>
                <div>
                  <span className="text-xs text-stone-400 block">Harvested</span>
                  <span className="text-sm font-bold font-mono text-stone-800 dark:text-stone-200">
                    {fodder.reduce((sum, f) => sum + (f.total_produced || 0), 0)} kg
                  </span>
                </div>
              </div>
            </div>
            <div className="pt-2 flex items-center justify-between text-xs text-teal-600 dark:text-teal-400 font-semibold">
              <span>Manage Forage Plots</span>
              <span className="text-[11px] text-stone-400 font-normal">Super Napier, Lucerne, Rhodes</span>
            </div>
          </div>

          {/* 6. Veterinary Supplies */}
          <div
            onClick={() => onNavigateTab('meds')}
            className="p-5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs hover:border-rose-400 dark:hover:border-rose-600 transition-all cursor-pointer group flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 flex items-center justify-center shadow-2xs">
                    <Pill className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                      Veterinary Supplies
                    </h4>
                    <span className="text-[11px] text-stone-500 dark:text-stone-400">Vaccines, dewormers &amp; medicals</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-stone-400 group-hover:translate-x-1 group-hover:text-rose-600 transition-all" />
              </div>
              <div className="grid grid-cols-3 gap-2 py-2.5 my-2 border-y border-stone-100 dark:border-stone-800 text-center">
                <div>
                  <span className="text-xs text-stone-400 block">Meds</span>
                  <span className="text-sm font-bold font-mono text-stone-900 dark:text-stone-100">{medications.length}</span>
                </div>
                <div>
                  <span className="text-xs text-stone-400 block">Low Stock</span>
                  <span className={`text-sm font-bold font-mono ${lowStockMeds.length > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {lowStockMeds.length}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-stone-400 block">Value</span>
                  <span className="text-xs font-bold font-mono text-stone-800 dark:text-stone-200 truncate block">
                    {formatCurrency(medsValue)}
                  </span>
                </div>
              </div>
            </div>
            <div className="pt-2 flex items-center justify-between text-xs text-rose-600 dark:text-rose-400 font-semibold">
              <span>View Drug Pharmacy</span>
              <span className="text-[11px] text-stone-400 font-normal">Active batches &amp; expiry dates</span>
            </div>
          </div>
        </div>
      </div>

      {/* Critical Stock Alerts and Recent Movements Dual Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Critical Low-Stock Alerts */}
        <div className="p-5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-2xs">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                Low-Stock Attention Required ({totalLowStockCount})
              </h4>
            </div>
          </div>

          {totalLowStockCount === 0 ? (
            <div className="p-6 text-center rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-800/40">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
              <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                All Stockpiles Are Above Thresholds
              </p>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                Feeds, crop inputs, and medical reserves are well stocked.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-stone-800 max-h-72 overflow-y-auto">
              {lowStockFeeds.map(f => (
                <div key={f.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="font-bold text-stone-900 dark:text-white block truncate">
                      {f.name}
                    </span>
                    <span className="text-[11px] text-stone-500">
                      Category: Feeds • Min threshold: {f.min_threshold} {f.unit}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800">
                      {f.quantity} {f.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenRestockModal) {
                          onOpenRestockModal(f, 'feed');
                        } else {
                          onNavigateTab('feeds');
                        }
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors cursor-pointer"
                    >
                      Restock
                    </button>
                  </div>
                </div>
              ))}

              {lowStockInputs.map(i => (
                <div key={i.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="font-bold text-stone-900 dark:text-white block truncate">
                      {i.name}
                    </span>
                    <span className="text-[11px] text-stone-500">
                      Category: Farm Input • Min threshold: {i.min_threshold} {i.unit}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800">
                      {i.quantity} {i.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenRestockModal) {
                          onOpenRestockModal(i, 'input');
                        } else {
                          onNavigateTab('farm_inputs');
                        }
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded-lg transition-colors cursor-pointer"
                    >
                      Restock
                    </button>
                  </div>
                </div>
              ))}

              {lowStockMeds.map(m => (
                <div key={m.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="font-bold text-stone-900 dark:text-white block truncate">
                      {m.name}
                    </span>
                    <span className="text-[11px] text-stone-500">
                      Category: Medicine • Min threshold: {m.min_threshold} {m.unit}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800">
                      {m.quantity} {m.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenRestockModal) {
                          onOpenRestockModal(m, 'med');
                        } else {
                          onNavigateTab('meds');
                        }
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded-lg transition-colors cursor-pointer"
                    >
                      Restock
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Inventory Category Breakdown & Valuation */}
        <div className="p-5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-teal-600 text-white flex items-center justify-center shadow-2xs">
                <TrendingUp className="w-4 h-4" />
              </div>
              <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                Inventory Asset Valuation
              </h4>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
              {formatCurrency(totalStockValue)} Total
            </span>
          </div>

          <div className="space-y-2.5 pt-1">
            {/* Feeds */}
            <div
              onClick={() => onNavigateTab('feeds')}
              className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <div>
                  <span className="text-xs font-bold text-stone-900 dark:text-stone-100 block">Feeds & Concentrates</span>
                  <span className="text-[11px] text-stone-500">{feeds.length} items registered</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-stone-900 dark:text-stone-100 block">
                  {formatCurrency(feedsValue)}
                </span>
                <span className={`text-[10px] font-medium ${lowStockFeeds.length > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                  {lowStockFeeds.length > 0 ? `${lowStockFeeds.length} low stock` : 'Healthy stock'}
                </span>
              </div>
            </div>

            {/* Machinery */}
            <div
              onClick={() => onNavigateTab('machinery')}
              className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                <div>
                  <span className="text-xs font-bold text-stone-900 dark:text-stone-100 block">Machinery & Equipment</span>
                  <span className="text-[11px] text-stone-500">{machinery.length} machines</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-stone-900 dark:text-stone-100 block">
                  {formatCurrency(machineryValue)}
                </span>
                <span className="text-[10px] text-stone-500">
                  {machinery.filter(m => m.status === 'Operational').length} active
                </span>
              </div>
            </div>

            {/* Farm Inputs */}
            <div
              onClick={() => onNavigateTab('farm_inputs')}
              className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <div>
                  <span className="text-xs font-bold text-stone-900 dark:text-stone-100 block">Farm Inputs & Seeds</span>
                  <span className="text-[11px] text-stone-500">{farmInputs.length} items registered</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-stone-900 dark:text-stone-100 block">
                  {formatCurrency(inputsValue)}
                </span>
                <span className={`text-[10px] font-medium ${lowStockInputs.length > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                  {lowStockInputs.length > 0 ? `${lowStockInputs.length} low stock` : 'Healthy stock'}
                </span>
              </div>
            </div>

            {/* Medications */}
            <div
              onClick={() => onNavigateTab('meds')}
              className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <div>
                  <span className="text-xs font-bold text-stone-900 dark:text-stone-100 block">Veterinary Medicine</span>
                  <span className="text-[11px] text-stone-500">{medications.length} medical supplies</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-stone-900 dark:text-stone-100 block">
                  {formatCurrency(medsValue)}
                </span>
                <span className={`text-[10px] font-medium ${lowStockMeds.length > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {lowStockMeds.length > 0 ? `${lowStockMeds.length} low stock` : 'Healthy stock'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
