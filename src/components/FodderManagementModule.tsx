import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useUnits } from '../context/UnitsContext';
import {
  FodderRecord,
  FodderType,
  FodderUnit,
  FodderGrowthStage,
  FodderUsageLog
} from '../types';
import {
  Sprout,
  Scissors,
  Layers,
  Scale,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  MapPin,
  Warehouse,
  History,
  Info,
  Trash2,
  Edit3,
  ArrowRight,
  TrendingUp,
  Leaf,
  Check,
  X,
  FileSpreadsheet
} from 'lucide-react';

const FODDER_TYPES: { type: FodderType; label: string; icon: string; description: string; color: string }[] = [
  { type: 'Napier', label: 'Napier', icon: '🌿', description: 'High-biomass forage grass (Pakchong, Bana, Super Napier)', color: 'emerald' },
  { type: 'Fresh grass', label: 'Fresh grass', icon: '🌱', description: 'Pasture cuts, Brachiaria, Kikuyu, natural green pasture', color: 'green' },
  { type: 'Hay', label: 'Hay', icon: '🌾', description: 'Sun-cured roughage (Boma Rhodes hay, oat hay, grass bales)', color: 'amber' },
  { type: 'Lucerne', label: 'Lucerne', icon: '☘️', description: 'Alfalfa high-protein legume forage (18-22% crude protein)', color: 'teal' },
  { type: 'Rhodes grass', label: 'Rhodes grass', icon: '🌾', description: 'Chloris gayana pasture, green chop, and standing roughage', color: 'lime' },
  { type: 'Maize fodder', label: 'Maize fodder', icon: '🌽', description: 'Green maize stover, chopped sweet stalk, cereal forage', color: 'yellow' },
  { type: 'Silage', label: 'Silage', icon: '🥫', description: 'Anaerobically fermented bunker or tube silage (maize/sorghum)', color: 'cyan' },
  { type: 'Crop residues', label: 'Crop residues', icon: '🍂', description: 'Sweet potato vines, bean haulms, groundnut straw', color: 'orange' },
  { type: 'Tree fodder', label: 'Tree fodder', icon: '🌳', description: 'Nutritious browse trees (Calliandra, Leucaena, Sesbania, Mulberry)', color: 'emerald' },
];

const TARGET_GOAT_GROUPS = [
  'Milking Does',
  'Bucks in Conditioning',
  'Weaner Kids & Nursery',
  'Flushing Does',
  'Dry Does / Maintenance',
  'Sick Bay / Quarantine',
  'Entire Herd',
];

const FEEDING_METHODS = [
  'Chaffed green chop in feed bunks',
  'Raised hay racks',
  'Trough feeding',
  'Hanging tree browse bundles',
  'Wilting racks feeding',
  'Silage ration mix',
];

export const FodderManagementModule: React.FC = () => {
  const {
    fodder,
    fodderLogs,
    addFodder,
    updateFodder,
    deleteFodder,
    consumeFodder,
    harvestFodder,
    clearAllFodder,
    goats
  } = useFarm();
  const { showToast } = useToast();
  const { formatCurrency } = useUnits();

  // Active view tab within Fodder module
  const [activeFodderView, setActiveFodderView] = useState<'inventory' | 'pipeline' | 'plots' | 'feeding_logs' | 'harvest_logs'>('inventory');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('All');

  // Modals state
  const [isFeedAnimalsModalOpen, setIsFeedAnimalsModalOpen] = useState(false);
  const [isHarvestModalOpen, setIsHarvestModalOpen] = useState(false);
  const [isAddEditModalOpen, setIsAddEditModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FodderRecord | null>(null);
  const [selectedItemForAction, setSelectedItemForAction] = useState<FodderRecord | null>(null);
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<FodderRecord | null>(null);
  const [isClearAllModalOpen, setIsClearAllModalOpen] = useState(false);

  // Form states - Feed Animals
  const [feedFodderId, setFeedFodderId] = useState('');
  const [feedAmount, setFeedAmount] = useState<number>(20);
  const [feedTargetGroup, setFeedTargetGroup] = useState(TARGET_GOAT_GROUPS[0]);
  const [feedMethod, setFeedMethod] = useState(FEEDING_METHODS[0]);
  const [feedStaff, setFeedStaff] = useState('Elijah (Herdsman)');
  const [feedNotes, setFeedNotes] = useState('');

  // Form states - Harvest Forage
  const [harvestFodderId, setHarvestFodderId] = useState('');
  const [harvestAmount, setHarvestAmount] = useState<number>(100);
  const [harvestPlot, setHarvestPlot] = useState('');
  const [harvestCutCycle, setHarvestCutCycle] = useState('Cut #1 (Fresh Regrowth)');
  const [harvestDate, setHarvestDate] = useState(new Date().toISOString().split('T')[0]);
  const [harvestNotes, setHarvestNotes] = useState('');

  // Form states - Add/Edit Fodder
  const [formData, setFormData] = useState<{
    name: string;
    fodder_type: FodderType;
    quantity: number;
    unit: FodderUnit;
    min_threshold: number;
    storage_location: string;
    field_source: string;
    growth_stage: FodderGrowthStage;
    acreage_or_trees: string;
    estimated_yield: number;
    dry_matter_percentage: number;
    cost_per_unit: number;
    notes: string;
  }>({
    name: '',
    fodder_type: 'Napier',
    quantity: 100,
    unit: 'kg',
    min_threshold: 30,
    storage_location: 'Green Chop Shed',
    field_source: 'Plot 1',
    growth_stage: 'Ready to Harvest',
    acreage_or_trees: '1.0 acre',
    estimated_yield: 500,
    dry_matter_percentage: 25,
    cost_per_unit: 4,
    notes: '',
  });

  // KPI Calculations
  const metrics = useMemo(() => {
    let totalKgAvailable = 0;
    let totalBalesAvailable = 0;
    let totalHarvestedKgEquiv = 0;
    let totalConsumedKgEquiv = 0;
    let lowStockCount = 0;

    fodder.forEach(f => {
      if (f.unit === 'kg') {
        totalKgAvailable += f.quantity;
        totalHarvestedKgEquiv += (f.total_harvested || f.quantity);
        totalConsumedKgEquiv += (f.total_consumed || 0);
      } else if (f.unit === 'bales') {
        totalBalesAvailable += f.quantity;
        // ~18kg per bale conversion for rough aggregate
        totalHarvestedKgEquiv += (f.total_harvested || f.quantity) * 18;
        totalConsumedKgEquiv += (f.total_consumed || 0) * 18;
      } else if (f.unit === 'tonnes') {
        totalKgAvailable += f.quantity * 1000;
        totalHarvestedKgEquiv += (f.total_harvested || f.quantity) * 1000;
        totalConsumedKgEquiv += (f.total_consumed || 0) * 1000;
      } else {
        totalKgAvailable += f.quantity;
        totalHarvestedKgEquiv += (f.total_harvested || f.quantity);
        totalConsumedKgEquiv += (f.total_consumed || 0);
      }

      if (f.quantity <= f.min_threshold) {
        lowStockCount++;
      }
    });

    // Approximate daily consumption from logs or animal count
    const recentFeedLogs = (fodderLogs || []).filter(l => l.type === 'used');
    const totalFedLogged = recentFeedLogs.reduce((acc, curr) => acc + curr.quantity, 0);
    const avgDailyKg = recentFeedLogs.length > 0 ? Math.round(totalFedLogged / 7) || 45 : 45;
    const estDaysRemaining = avgDailyKg > 0 ? Math.round(totalKgAvailable / avgDailyKg) : 30;

    return {
      totalKgAvailable,
      totalBalesAvailable,
      totalHarvestedKgEquiv,
      totalConsumedKgEquiv,
      lowStockCount,
      avgDailyKg,
      estDaysRemaining,
      totalPlots: fodder.filter(f => f.field_source).length,
      readyToHarvestPlots: fodder.filter(f => f.growth_stage === 'Ready to Harvest').length,
    };
  }, [fodder, fodderLogs]);

  // Filtered Fodder records
  const filteredFodder = useMemo(() => {
    return fodder.filter(f => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        f.name.toLowerCase().includes(q) ||
        f.fodder_type.toLowerCase().includes(q) ||
        (f.field_source && f.field_source.toLowerCase().includes(q)) ||
        (f.storage_location && f.storage_location.toLowerCase().includes(q)) ||
        (f.notes && f.notes.toLowerCase().includes(q));

      const matchesType =
        selectedTypeFilter === 'All' ||
        f.fodder_type === selectedTypeFilter ||
        (selectedTypeFilter === 'Napier' && f.fodder_type.toLowerCase().includes('napier')) ||
        (selectedTypeFilter === 'Hay' && f.fodder_type.toLowerCase().includes('hay')) ||
        (selectedTypeFilter === 'Lucerne' && f.fodder_type.toLowerCase().includes('lucerne')) ||
        (selectedTypeFilter === 'Silage' && f.fodder_type.toLowerCase().includes('silage'));

      return matchesSearch && matchesType;
    });
  }, [fodder, searchQuery, selectedTypeFilter]);

  // Open feed modal with specific item
  const handleOpenFeedModal = (item?: FodderRecord) => {
    const target = item || (filteredFodder.length > 0 ? filteredFodder[0] : fodder[0]);
    if (target) {
      setFeedFodderId(target.id);
      setFeedAmount(target.unit === 'bales' ? 1 : Math.min(25, target.quantity));
    }
    setIsFeedAnimalsModalOpen(true);
  };

  // Open harvest modal with specific item
  const handleOpenHarvestModal = (item?: FodderRecord) => {
    const target = item || (filteredFodder.length > 0 ? filteredFodder[0] : fodder[0]);
    if (target) {
      setHarvestFodderId(target.id);
      setHarvestPlot(target.field_source || '');
      setHarvestAmount(target.unit === 'bales' ? 15 : 150);
    }
    setHarvestDate(new Date().toISOString().split('T')[0]);
    setIsHarvestModalOpen(true);
  };

  // Open Add/Edit modal
  const handleOpenAddModal = () => {
    setEditingItem(null);
    setFormData({
      name: '',
      fodder_type: 'Napier',
      quantity: 150,
      unit: 'kg',
      min_threshold: 40,
      storage_location: 'Green Chop Chopping Shed',
      field_source: 'Plot A - River Paddock',
      growth_stage: 'Ready to Harvest',
      acreage_or_trees: '1.5 acres',
      estimated_yield: 600,
      dry_matter_percentage: 24,
      cost_per_unit: 4,
      notes: '',
    });
    setIsAddEditModalOpen(true);
  };

  const handleOpenEditModal = (item: FodderRecord) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      fodder_type: item.fodder_type,
      quantity: item.quantity,
      unit: item.unit,
      min_threshold: item.min_threshold,
      storage_location: item.storage_location || '',
      field_source: item.field_source || '',
      growth_stage: item.growth_stage || 'Ready to Harvest',
      acreage_or_trees: item.acreage_or_trees || '',
      estimated_yield: item.estimated_yield || 0,
      dry_matter_percentage: item.dry_matter_percentage || 25,
      cost_per_unit: item.cost_per_unit || 0,
      notes: item.notes || '',
    });
    setIsAddEditModalOpen(true);
  };

  // Submit Feed Animals
  const handleFeedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = fodder.find(f => f.id === feedFodderId);
    if (!target) {
      showToast('Please select a valid fodder resource', 'error');
      return;
    }
    if (feedAmount <= 0) {
      showToast('Please enter an amount greater than 0', 'error');
      return;
    }
    if (feedAmount > target.quantity) {
      showToast(`Cannot feed ${feedAmount} ${target.unit}. Only ${target.quantity} ${target.unit} currently remaining.`, 'error');
      return;
    }

    try {
      await consumeFodder(target.id, feedAmount, feedNotes, feedTargetGroup, feedStaff, feedMethod);
      showToast(`Fed ${feedAmount} ${target.unit} of ${target.name} to ${feedTargetGroup}. Remaining: ${target.quantity - feedAmount} ${target.unit}.`, 'success');
      setIsFeedAnimalsModalOpen(false);
      setFeedNotes('');
    } catch (err: any) {
      showToast(err?.message || 'Failed to record feeding', 'error');
    }
  };

  // Submit Harvest
  const handleHarvestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = fodder.find(f => f.id === harvestFodderId);
    if (!target) {
      showToast('Please select a valid fodder resource to harvest', 'error');
      return;
    }
    if (harvestAmount <= 0) {
      showToast('Please enter an amount greater than 0', 'error');
      return;
    }

    try {
      const notesWithCycle = `${harvestCutCycle}${harvestNotes ? ` - ${harvestNotes}` : ''}`;
      await harvestFodder(target.id, harvestAmount, notesWithCycle, harvestPlot, harvestDate);
      showToast(`Harvested ${harvestAmount} ${target.unit} of ${target.name}. Stockpile updated to ${target.quantity + harvestAmount} ${target.unit}.`, 'success');
      setIsHarvestModalOpen(false);
      setHarvestNotes('');
    } catch (err: any) {
      showToast(err?.message || 'Failed to record harvest', 'error');
    }
  };

  // Submit Add / Edit Fodder
  const handleSaveFodder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showToast('Please enter a fodder name', 'error');
      return;
    }

    try {
      if (editingItem) {
        await updateFodder(editingItem.id, {
          ...formData,
        });
        showToast(`Updated ${formData.name}`, 'success');
      } else {
        await addFodder({
          ...formData,
          source: 'Harvested on Farm',
          total_harvested: formData.quantity,
          total_consumed: 0,
        });
        showToast(`Added ${formData.name} to farm forage resources`, 'success');
      }
      setIsAddEditModalOpen(false);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save fodder', 'error');
    }
  };

  // Handle Delete Fodder
  const handleDeleteFodder = async () => {
    if (!deleteConfirmItem) return;
    try {
      await deleteFodder(deleteConfirmItem.id);
      showToast(`Removed ${deleteConfirmItem.name}`, 'success');
      setDeleteConfirmItem(null);
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete fodder', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Philosophy: Direct answers to user workflow */}
      <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 rounded-3xl p-6 text-white shadow-sm border border-emerald-700/50">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-700/60 border border-emerald-500/40 text-emerald-200 text-xs font-semibold uppercase tracking-wider">
              <Sprout className="w-3.5 h-3.5 text-emerald-300" />
              <span>Farm-Produced & Forage Vegetation Management</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Fodder Management
            </h2>
            <p className="text-emerald-100/90 text-xs sm:text-sm leading-relaxed">
              Manages all farm-produced, forage-based vegetation resources (Napier, Fresh grass, Hay, Lucerne, Rhodes grass, Maize fodder, Silage, Crop residues & Tree fodder).
              Answers: <strong className="text-white font-semibold">&ldquo;What fodder do we have available from our farm resources, and how much has been used?&rdquo;</strong>
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap shrink-0">
            <button
              type="button"
              id="btn-feed-animals-top"
              onClick={() => handleOpenFeedModal()}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-stone-950 font-bold text-xs sm:text-sm rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <Leaf className="w-4 h-4" />
              <span>Feed Animals</span>
            </button>

            <button
              type="button"
              id="btn-harvest-top"
              onClick={() => handleOpenHarvestModal()}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 text-stone-950 font-bold text-xs sm:text-sm rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <Scissors className="w-4 h-4" />
              <span>Harvest Forage</span>
            </button>

            <button
              type="button"
              id="btn-add-fodder-top"
              onClick={handleOpenAddModal}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-white/10 hover:bg-white/20 text-white font-medium text-xs sm:text-sm rounded-xl border border-white/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Resource</span>
            </button>
          </div>
        </div>

        {/* 5-Step Visual Workflow: Produce/Grow -> Harvest -> Available -> Feed Animals -> Remaining */}
        <div className="mt-6 pt-5 border-t border-emerald-700/60">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300/90 mb-3 flex items-center justify-between">
            <span>Forage Lifecycle Workflow</span>
            <span className="text-emerald-200/70 font-normal normal-case">Click any step to inspect</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3 text-xs">
            {/* Step 1: Produce/Grow */}
            <div
              onClick={() => setActiveFodderView('plots')}
              className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                activeFodderView === 'plots'
                  ? 'bg-emerald-700/80 border-emerald-400 shadow-sm ring-2 ring-emerald-300/40'
                  : 'bg-emerald-950/40 border-emerald-700/50 hover:bg-emerald-800/40'
              }`}
            >
              <div className="flex items-center justify-between text-emerald-300 mb-1">
                <span className="font-bold text-[10px] uppercase">1. Produce / Grow</span>
                <Sprout className="w-3.5 h-3.5" />
              </div>
              <div className="font-bold text-white text-sm">
                {metrics.totalPlots} Active Plots
              </div>
              <div className="text-[11px] text-emerald-200/80 truncate">
                {metrics.readyToHarvestPlots} ready to cut
              </div>
            </div>

            {/* Step 2: Harvest */}
            <div
              onClick={() => setActiveFodderView('harvest_logs')}
              className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                activeFodderView === 'harvest_logs'
                  ? 'bg-emerald-700/80 border-emerald-400 shadow-sm ring-2 ring-emerald-300/40'
                  : 'bg-emerald-950/40 border-emerald-700/50 hover:bg-emerald-800/40'
              }`}
            >
              <div className="flex items-center justify-between text-emerald-300 mb-1">
                <span className="font-bold text-[10px] uppercase">2. Harvest</span>
                <Scissors className="w-3.5 h-3.5" />
              </div>
              <div className="font-bold text-white text-sm truncate">
                {metrics.totalHarvestedKgEquiv.toLocaleString()} kg
              </div>
              <div className="text-[11px] text-emerald-200/80 truncate">
                Produced on farm
              </div>
            </div>

            {/* Step 3: Available Fodder */}
            <div
              onClick={() => setActiveFodderView('inventory')}
              className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                activeFodderView === 'inventory'
                  ? 'bg-emerald-700/80 border-emerald-400 shadow-sm ring-2 ring-emerald-300/40'
                  : 'bg-emerald-950/40 border-emerald-700/50 hover:bg-emerald-800/40'
              }`}
            >
              <div className="flex items-center justify-between text-emerald-300 mb-1">
                <span className="font-bold text-[10px] uppercase">3. Available Stock</span>
                <Warehouse className="w-3.5 h-3.5" />
              </div>
              <div className="font-bold text-white text-sm">
                {metrics.totalKgAvailable.toLocaleString()} kg
              </div>
              <div className="text-[11px] text-emerald-200/80">
                + {metrics.totalBalesAvailable} bales hay
              </div>
            </div>

            {/* Step 4: Feed Animals */}
            <div
              onClick={() => setActiveFodderView('feeding_logs')}
              className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                activeFodderView === 'feeding_logs'
                  ? 'bg-emerald-700/80 border-emerald-400 shadow-sm ring-2 ring-emerald-300/40'
                  : 'bg-emerald-950/40 border-emerald-700/50 hover:bg-emerald-800/40'
              }`}
            >
              <div className="flex items-center justify-between text-amber-300 mb-1">
                <span className="font-bold text-[10px] uppercase">4. Feed Animals</span>
                <Leaf className="w-3.5 h-3.5" />
              </div>
              <div className="font-bold text-white text-sm truncate">
                {metrics.totalConsumedKgEquiv.toLocaleString()} kg
              </div>
              <div className="text-[11px] text-emerald-200/80 truncate">
                Used / consumed
              </div>
            </div>

            {/* Step 5: Remaining Fodder */}
            <div
              onClick={() => setActiveFodderView('inventory')}
              className="p-3 rounded-2xl border bg-gradient-to-br from-emerald-600/90 to-teal-700/90 border-emerald-300/80 shadow-md col-span-2 sm:col-span-1"
            >
              <div className="flex items-center justify-between text-emerald-100 mb-1">
                <span className="font-bold text-[10px] uppercase">5. Remaining</span>
                <Scale className="w-3.5 h-3.5" />
              </div>
              <div className="font-black text-white text-base sm:text-sm">
                ~{metrics.estDaysRemaining} Days
              </div>
              <div className="text-[11px] text-emerald-100/90">
                Reserves on hand
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Stats Row: Directly answering "What do we have available and how much has been used?" */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Available Stockpile */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Available Fodder</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-stone-900 dark:text-stone-100">
              {metrics.totalKgAvailable.toLocaleString()}
            </span>
            <span className="text-xs text-stone-500">kg roughage</span>
          </div>
          <div className="mt-1 text-xs text-stone-600 dark:text-stone-400 flex items-center gap-1.5">
            <span>+ {metrics.totalBalesAvailable} bales hay/lucerne</span>
            {metrics.lowStockCount > 0 && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                {metrics.lowStockCount} low
              </span>
            )}
          </div>
        </div>

        {/* Total Used / Fed */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Total Used / Fed</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 flex items-center justify-center">
              <Leaf className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-stone-900 dark:text-stone-100">
              {metrics.totalConsumedKgEquiv.toLocaleString()}
            </span>
            <span className="text-xs text-stone-500">kg fed</span>
          </div>
          <div className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            Across {goats.length} animals on farm
          </div>
        </div>

        {/* Total Harvested on Farm */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Farm-Produced</span>
            <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400 flex items-center justify-center">
              <Scissors className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-stone-900 dark:text-stone-100">
              {metrics.totalHarvestedKgEquiv.toLocaleString()}
            </span>
            <span className="text-xs text-stone-500">kg harvested</span>
          </div>
          <div className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            From {metrics.totalPlots} forage paddocks/stands
          </div>
        </div>

        {/* Days of Self-Sufficiency */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Reserve Duration</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-stone-900 dark:text-stone-100">
              ~{metrics.estDaysRemaining}
            </span>
            <span className="text-xs text-stone-500">days of forage</span>
          </div>
          <div className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            At ~{metrics.avgDailyKg} kg/day consumption
          </div>
        </div>
      </div>

      {/* Module Navigation Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setActiveFodderView('inventory')}
            className={`px-3 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              activeFodderView === 'inventory'
                ? 'bg-[#0F6E56] text-white font-semibold shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            Available & Remaining Stock ({fodder.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveFodderView('plots')}
            className={`px-3 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              activeFodderView === 'plots'
                ? 'bg-[#0F6E56] text-white font-semibold shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            Forage Plots & Cultivation ({metrics.totalPlots})
          </button>
          <button
            type="button"
            onClick={() => setActiveFodderView('feeding_logs')}
            className={`px-3 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              activeFodderView === 'feeding_logs'
                ? 'bg-[#0F6E56] text-white font-semibold shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            Feeding History ({fodderLogs.filter(l => l.type === 'used').length})
          </button>
          <button
            type="button"
            onClick={() => setActiveFodderView('harvest_logs')}
            className={`px-3 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              activeFodderView === 'harvest_logs'
                ? 'bg-[#0F6E56] text-white font-semibold shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            Harvest Records ({fodderLogs.filter(l => l.type === 'harvested').length})
          </button>
        </div>

        {fodder.length > 0 && (
          <button
            type="button"
            onClick={() => setIsClearAllModalOpen(true)}
            className="text-xs text-stone-400 hover:text-rose-600 flex items-center gap-1 shrink-0 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Reset Fodder</span>
          </button>
        )}
      </div>

      {/* Search & Category Filter Pills */}
      {activeFodderView === 'inventory' && (
        <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-4 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                placeholder="Search Napier, Lucerne, silage, plots..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="text-xs text-stone-500 font-medium">
              Showing {filteredFodder.length} of {fodder.length} vegetation resources
            </div>
          </div>

          {/* 9 Explicit Fodder Categories */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <span className="text-stone-500 font-medium whitespace-nowrap mr-1">Types:</span>
            <button
              onClick={() => setSelectedTypeFilter('All')}
              className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition-colors cursor-pointer ${
                selectedTypeFilter === 'All'
                  ? 'bg-[#0F6E56] text-white shadow-xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200'
              }`}
            >
              All Types
            </button>
            {FODDER_TYPES.map(ft => (
              <button
                key={ft.type}
                onClick={() => setSelectedTypeFilter(ft.type)}
                className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
                  selectedTypeFilter === ft.type
                    ? 'bg-[#0F6E56] text-white shadow-xs'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200'
                }`}
              >
                <span>{ft.icon}</span>
                <span>{ft.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 1: Available & Remaining Inventory */}
      {activeFodderView === 'inventory' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFodder.map(item => {
            const isLow = item.quantity <= item.min_threshold;
            const typeInfo = FODDER_TYPES.find(t => t.type === item.fodder_type) || FODDER_TYPES[0];
            const stockPct = Math.min(100, Math.round((item.quantity / (item.min_threshold * 2.5 || 100)) * 100));

            return (
              <div
                key={item.id}
                className={`bg-white dark:bg-stone-900 rounded-2xl border p-5 shadow-xs flex flex-col justify-between transition-all ${
                  isLow
                    ? 'border-amber-300 dark:border-amber-900/60 ring-1 ring-amber-400/30'
                    : 'border-stone-200 dark:border-stone-800 hover:border-emerald-500/50'
                }`}
              >
                <div>
                  {/* Category & Status Badges */}
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-800/40">
                      <span>{typeInfo.icon}</span>
                      <span>{item.fodder_type}</span>
                    </span>

                    {isLow ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-bold rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                        <AlertTriangle className="w-3 h-3" />
                        Low Reserve
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="w-3 h-3" />
                        Available
                      </span>
                    )}
                  </div>

                  {/* Title & Plot */}
                  <h3 className="mt-3 text-base font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                    {item.name}
                  </h3>

                  {item.field_source && (
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{item.field_source} {item.acreage_or_trees ? `(${item.acreage_or_trees})` : ''}</span>
                    </div>
                  )}

                  {/* Remaining Available Counter */}
                  <div className="mt-4 p-3 bg-stone-50 dark:bg-stone-800/50 rounded-xl border border-stone-100 dark:border-stone-800">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <div className="text-[10px] uppercase font-bold text-stone-500 tracking-wide">
                          Remaining Available
                        </div>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <span className="text-2xl font-black text-stone-900 dark:text-white">
                            {item.quantity.toLocaleString()}
                          </span>
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            {item.unit}
                          </span>
                        </div>
                      </div>

                      <div className="text-right text-[11px] text-stone-500">
                        <div>Safety reserve:</div>
                        <div className="font-semibold text-stone-700 dark:text-stone-300">
                          {item.min_threshold} {item.unit}
                        </div>
                      </div>
                    </div>

                    {/* Stock Bar */}
                    <div className="w-full bg-stone-200 dark:bg-stone-700 h-1.5 rounded-full mt-2.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isLow ? 'bg-amber-500' : 'bg-[#0F6E56]'
                        }`}
                        style={{ width: `${Math.max(8, stockPct)}%` }}
                      />
                    </div>
                  </div>

                  {/* Cumulative Production & Consumption */}
                  <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-stone-600 dark:text-stone-400">
                    <div className="p-2 rounded-lg bg-stone-50 dark:bg-stone-800/40">
                      <span className="text-stone-400 block text-[10px]">Harvested:</span>
                      <strong className="text-stone-800 dark:text-stone-200 font-semibold">
                        {(item.total_harvested || item.quantity).toLocaleString()} {item.unit}
                      </strong>
                    </div>
                    <div className="p-2 rounded-lg bg-stone-50 dark:bg-stone-800/40">
                      <span className="text-stone-400 block text-[10px]">Fed to Animals:</span>
                      <strong className="text-stone-800 dark:text-stone-200 font-semibold">
                        {(item.total_consumed || 0).toLocaleString()} {item.unit}
                      </strong>
                    </div>
                  </div>

                  {/* Details / Storage */}
                  <div className="mt-3 space-y-1 text-xs text-stone-500 dark:text-stone-400">
                    <div className="flex items-center gap-1.5">
                      <Warehouse className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                      <span className="truncate">{item.storage_location || 'Storage shed'}</span>
                    </div>
                    {item.dry_matter_percentage && (
                      <div className="flex items-center gap-1.5">
                        <Scale className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        <span>Dry Matter: {item.dry_matter_percentage}%</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Actions */}
                <div className="mt-5 pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenFeedModal(item)}
                      className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-stone-950 text-xs font-bold rounded-lg shadow-2xs transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <Leaf className="w-3 h-3" />
                      <span>Feed</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenHarvestModal(item)}
                      className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <Scissors className="w-3 h-3" />
                      <span>Harvest</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(item)}
                      className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg transition-colors cursor-pointer"
                      title="Edit Fodder"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmItem(item)}
                      className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 2: Forage Plots & Cultivation (Produce / Grow stage) */}
      {activeFodderView === 'plots' && (
        <div className="space-y-4">
          <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl p-4 flex items-center justify-between">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-emerald-950 dark:text-emerald-200">
                Produce &amp; Grow Stage: Farm Forage Stands
              </h4>
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                Monitor standing vegetation plots, vegetative regrowth cycles, and cutting readiness.
              </p>
            </div>
            <button
              onClick={handleOpenAddModal}
              className="px-3 py-1.5 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-medium rounded-xl shadow-xs transition-colors cursor-pointer shrink-0"
            >
              + Register New Stand
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {fodder.map(item => (
              <div
                key={item.id}
                className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                      {item.fodder_type} Stand
                    </span>
                    <h4 className="text-base font-bold text-stone-900 dark:text-white mt-0.5">
                      {item.field_source || item.name}
                    </h4>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                    item.growth_stage === 'Ready to Harvest'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : item.growth_stage === 'Ratoon / Regrowth'
                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                      : 'bg-stone-100 text-stone-800 dark:bg-stone-800 dark:text-stone-300'
                  }`}>
                    {item.growth_stage || 'Ready to Harvest'}
                  </span>
                </div>

                <div className="space-y-1 text-xs text-stone-600 dark:text-stone-400">
                  <div className="flex justify-between">
                    <span>Acreage / Trees:</span>
                    <strong className="text-stone-900 dark:text-white">{item.acreage_or_trees || '1.0 acre'}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Crop Resource:</span>
                    <strong className="text-stone-900 dark:text-white">{item.name}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Estimated Standing Yield:</span>
                    <strong className="text-emerald-700 dark:text-emerald-400 font-bold">
                      {item.estimated_yield ? `${item.estimated_yield} ${item.unit}` : 'Optimal'}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Last Cut / Harvest Date:</span>
                    <span>{item.last_harvested_date || item.harvest_date || 'Recent'}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between">
                  <span className="text-xs text-stone-500">
                    In Stockpile: <strong className="text-stone-800 dark:text-stone-200">{item.quantity} {item.unit}</strong>
                  </span>
                  <button
                    onClick={() => handleOpenHarvestModal(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>Cut / Harvest</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 3: Feeding History Logs (Feed Animals stage) */}
      {activeFodderView === 'feeding_logs' && (
        <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Feeding Logs &amp; Herd Consumption
              </h3>
              <p className="text-xs text-stone-500">
                Detailed records of farm-produced forage fed to goats by target group and ration.
              </p>
            </div>
            <button
              onClick={() => handleOpenFeedModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Animal Feeding</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-stone-600 dark:text-stone-300">
              <thead className="bg-stone-50 dark:bg-stone-800/60 text-stone-700 dark:text-stone-300 text-[11px] font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Fodder Resource</th>
                  <th className="py-3 px-4">Amount Fed</th>
                  <th className="py-3 px-4">Target Goat Cohort</th>
                  <th className="py-3 px-4">Feeding Method</th>
                  <th className="py-3 px-4">Fed By</th>
                  <th className="py-3 px-4">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {fodderLogs.filter(l => l.type === 'used').length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-stone-400">
                      No feeding events logged yet. Click &ldquo;Log Animal Feeding&rdquo; to record rations.
                    </td>
                  </tr>
                ) : (
                  fodderLogs
                    .filter(l => l.type === 'used')
                    .map(log => (
                      <tr key={log.id} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
                        <td className="py-3 px-4 font-medium text-stone-900 dark:text-stone-100 whitespace-nowrap">
                          {log.date}
                        </td>
                        <td className="py-3 px-4 font-semibold text-stone-800 dark:text-stone-200">
                          {log.fodder_name}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-bold text-amber-700 dark:text-amber-400">
                            {log.quantity} {log.unit}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-medium">
                            {log.target_group || 'Entire Herd'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-stone-500">
                          {log.feeding_method || 'Bunk feeding'}
                        </td>
                        <td className="py-3 px-4 text-stone-500">
                          {log.fed_by || 'Staff'}
                        </td>
                        <td className="py-3 px-4 text-stone-500 italic max-w-xs truncate">
                          {log.notes || '—'}
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 4: Harvest Records (Harvest stage) */}
      {activeFodderView === 'harvest_logs' && (
        <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Forage Harvest &amp; Cutting Log
              </h3>
              <p className="text-xs text-stone-500">
                Farm vegetation harvest cuts, ratoon yields, and storage deposits.
              </p>
            </div>
            <button
              onClick={() => handleOpenHarvestModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Record New Harvest</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-stone-600 dark:text-stone-300">
              <thead className="bg-stone-50 dark:bg-stone-800/60 text-stone-700 dark:text-stone-300 text-[11px] font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Forage Resource</th>
                  <th className="py-3 px-4">Yield Cut</th>
                  <th className="py-3 px-4">Plot / Field Source</th>
                  <th className="py-3 px-4">Cut Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                {fodderLogs.filter(l => l.type === 'harvested').length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-stone-400">
                      No harvest cuts logged yet.
                    </td>
                  </tr>
                ) : (
                  fodderLogs
                    .filter(l => l.type === 'harvested')
                    .map(log => (
                      <tr key={log.id} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
                        <td className="py-3 px-4 font-medium text-stone-900 dark:text-stone-100 whitespace-nowrap">
                          {log.date}
                        </td>
                        <td className="py-3 px-4 font-semibold text-stone-800 dark:text-stone-200">
                          {log.fodder_name}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-bold text-emerald-700 dark:text-emerald-400">
                            +{log.quantity} {log.unit}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="flex items-center gap-1 text-stone-600 dark:text-stone-300">
                            <MapPin className="w-3 h-3 text-emerald-600" />
                            <span>{log.field_source || 'Farm Plot'}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 text-stone-500 italic max-w-xs truncate">
                          {log.notes || 'Routine cut'}
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: FEED ANIMALS MODAL                                               */}
      {/* ========================================================================= */}
      {isFeedAnimalsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 flex items-center justify-center">
                  <Leaf className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                    Feed Animals with Fodder
                  </h3>
                  <p className="text-xs text-stone-500">
                    Deduct from available stock and log goat group consumption
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsFeedAnimalsModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleFeedSubmit} className="space-y-4">
              {/* Select Fodder */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Select Fodder Resource *
                </label>
                <select
                  value={feedFodderId}
                  onChange={e => setFeedFodderId(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                >
                  {fodder.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.name} — ({f.quantity} {f.unit} remaining)
                    </option>
                  ))}
                </select>
              </div>

              {/* Amount to Feed */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Amount to Feed ({fodder.find(f => f.id === feedFodderId)?.unit || 'kg'}) *
                </label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  required
                  value={feedAmount}
                  onChange={e => setFeedAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                />
              </div>

              {/* Target Goat Cohort */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Target Goat Cohort *
                </label>
                <select
                  value={feedTargetGroup}
                  onChange={e => setFeedTargetGroup(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                >
                  {TARGET_GOAT_GROUPS.map(grp => (
                    <option key={grp} value={grp}>{grp}</option>
                  ))}
                </select>
              </div>

              {/* Feeding Method */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Feeding Method
                </label>
                <select
                  value={feedMethod}
                  onChange={e => setFeedMethod(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                >
                  {FEEDING_METHODS.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              {/* Fed By */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Fed By (Staff)
                </label>
                <input
                  type="text"
                  value={feedStaff}
                  onChange={e => setFeedStaff(e.target.value)}
                  placeholder="e.g. Elijah (Herdsman)"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Notes (Palatability / Refusal)
                </label>
                <input
                  type="text"
                  value={feedNotes}
                  onChange={e => setFeedNotes(e.target.value)}
                  placeholder="e.g. Morning ration, high intake, no bloat"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsFeedAnimalsModalOpen(false)}
                  className="px-4 py-2 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold rounded-xl text-xs shadow-xs transition-colors cursor-pointer"
                >
                  Record Animal Feed
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: HARVEST FORAGE MODAL                                             */}
      {/* ========================================================================= */}
      {isHarvestModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex items-center justify-center">
                  <Scissors className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                    Record Forage Harvest
                  </h3>
                  <p className="text-xs text-stone-500">
                    Harvest from farm stands and replenish available stockpile
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsHarvestModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleHarvestSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Select Fodder Crop *
                </label>
                <select
                  value={harvestFodderId}
                  onChange={e => {
                    setHarvestFodderId(e.target.value);
                    const selected = fodder.find(f => f.id === e.target.value);
                    if (selected && selected.field_source) setHarvestPlot(selected.field_source);
                  }}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                >
                  {fodder.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.fodder_type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Quantity Harvested ({fodder.find(f => f.id === harvestFodderId)?.unit || 'kg'}) *
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={harvestAmount}
                  onChange={e => setHarvestAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Plot / Paddock Source
                </label>
                <input
                  type="text"
                  value={harvestPlot}
                  onChange={e => setHarvestPlot(e.target.value)}
                  placeholder="e.g. Plot A - River Paddock"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Harvest Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={harvestDate}
                    onChange={e => setHarvestDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Cut / Ratoon Cycle
                  </label>
                  <input
                    type="text"
                    value={harvestCutCycle}
                    onChange={e => setHarvestCutCycle(e.target.value)}
                    placeholder="e.g. Cut #2 Ratoon"
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={harvestNotes}
                  onChange={e => setHarvestNotes(e.target.value)}
                  placeholder="e.g. Chaffed green chop at 1.2m height"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsHarvestModalOpen(false)}
                  className="px-4 py-2 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-xs transition-colors cursor-pointer"
                >
                  Record Harvest
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: ADD / EDIT FODDER RESOURCE                                       */}
      {/* ========================================================================= */}
      {isAddEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-4 my-8 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                  {editingItem ? 'Edit Fodder Resource' : 'Add New Fodder Resource / Stand'}
                </h3>
                <p className="text-xs text-stone-500">
                  Define vegetation resource properties, cultivation plot, and reserve alerts
                </p>
              </div>
              <button
                onClick={() => setIsAddEditModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFodder} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Resource Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Super Napier Grass (Pakchong 1), Lucerne Bales"
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100 text-xs sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Fodder Type *
                  </label>
                  <select
                    value={formData.fodder_type}
                    onChange={e => setFormData({ ...formData, fodder_type: e.target.value as FodderType })}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                  >
                    {FODDER_TYPES.map(ft => (
                      <option key={ft.type} value={ft.type}>{ft.icon} {ft.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Measurement Unit *
                  </label>
                  <select
                    value={formData.unit}
                    onChange={e => setFormData({ ...formData, unit: e.target.value as FodderUnit })}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                  >
                    <option value="kg">Kilograms (kg)</option>
                    <option value="bales">Bales</option>
                    <option value="bundles">Bundles</option>
                    <option value="tonnes">Tonnes</option>
                    <option value="bags">Bags</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Available Remaining Quantity *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    required
                    value={formData.quantity}
                    onChange={e => setFormData({ ...formData, quantity: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Min Safety Alert Threshold *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    required
                    value={formData.min_threshold}
                    onChange={e => setFormData({ ...formData, min_threshold: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Storage Location
                  </label>
                  <input
                    type="text"
                    value={formData.storage_location}
                    onChange={e => setFormData({ ...formData, storage_location: e.target.value })}
                    placeholder="e.g. Green Chop Shed, Hay Barn Bay 2"
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Field / Plot Origin
                  </label>
                  <input
                    type="text"
                    value={formData.field_source}
                    onChange={e => setFormData({ ...formData, field_source: e.target.value })}
                    placeholder="e.g. Plot A - River Paddock"
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Growth / Stand Stage
                  </label>
                  <select
                    value={formData.growth_stage}
                    onChange={e => setFormData({ ...formData, growth_stage: e.target.value as FodderGrowthStage })}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                  >
                    <option value="Ready to Harvest">Ready to Harvest / Cutting</option>
                    <option value="Planted / Vegetative">Planted / Vegetative Growth</option>
                    <option value="Ratoon / Regrowth">Ratoon / Regrowth Cycle</option>
                    <option value="Stored / Available">Stored / In Stockpile</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Acreage or Tree Count
                  </label>
                  <input
                    type="text"
                    value={formData.acreage_or_trees}
                    onChange={e => setFormData({ ...formData, acreage_or_trees: e.target.value })}
                    placeholder="e.g. 1.5 acres, 120 trees"
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Feed processing (chaffed, sun-cured, ensiled), crude protein or quality observations..."
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddEditModalOpen(false)}
                  className="px-4 py-2 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0F6E56] hover:bg-[#085041] text-white font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  {editingItem ? 'Update Fodder' : 'Save Fodder Resource'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-stone-900 rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-4">
            <h4 className="text-base font-bold text-stone-900 dark:text-white">
              Delete Fodder Resource?
            </h4>
            <p className="text-xs text-stone-500">
              Are you sure you want to delete <strong className="text-stone-800 dark:text-stone-200">{deleteConfirmItem.name}</strong>?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmItem(null)}
                className="px-3 py-1.5 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 rounded-xl text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteFodder}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirmation Modal */}
      {isClearAllModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-stone-900 rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-4">
            <h4 className="text-base font-bold text-stone-900 dark:text-white">
              Reset Fodder Records?
            </h4>
            <p className="text-xs text-stone-500">
              This will remove custom fodder records. You can reload sample records from the bottom of the navigation sidebar at any time.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsClearAllModalOpen(false)}
                className="px-3 py-1.5 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 rounded-xl text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await clearAllFodder();
                  setIsClearAllModalOpen(false);
                  showToast('Fodder records reset', 'info');
                }}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
              >
                Reset All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
