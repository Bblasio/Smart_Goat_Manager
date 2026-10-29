import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { useUnits } from '../context/UnitsContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import {
  FeedRecord,
  MedicationRecord,
  FeedCategory,
  MedicationCategory,
  FeedUnit,
  MedicationUnit,
  FodderRecord,
  FodderType,
  FodderGrowthStage,
  FodderUnit,
  FodderProductionSource,
  MachineryRecord,
  FarmInputRecord,
} from '../types';
import {
  Package,
  AlertTriangle,
  ArrowLeft,
  Plus,
  Search,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowDownRight,
  ArrowUpRight,
  Trash2,
  Edit2,
  X,
  Pill,
  MapPin,
  Clock,
  ShieldAlert,
  HelpCircle,
  Truck,
  Wheat,
  Scissors,
  Sprout,
  Droplets,
  Wrench,
  CheckSquare,
  Square,
  Filter,
  MoreHorizontal,
  Image as ImageIcon,
} from 'lucide-react';
import { StatCard } from '../components/StatCard';
import { StockOverviewTab } from '../components/inventory/StockOverviewTab';
import { MachineryTab } from '../components/inventory/MachineryTab';
import { FarmInputsTab } from '../components/inventory/FarmInputsTab';
import {
  AddEditMachineryModal,
  AddEditFarmInputModal,
  UseRestockFarmInputModal,
  BatchDeleteConfirmModal,
} from '../components/inventory/InventoryModals';

export type InventoryTabType =
  | 'overview'
  | 'feeds'
  | 'machinery'
  | 'farm_inputs'
  | 'fodder'
  | 'meds'
  | 'alerts';

interface FeedSupplyViewProps {
  initialTab?: InventoryTabType;
  onNavigateTab?: (tab: InventoryTabType) => void;
}

export const FeedSupplyView: React.FC<FeedSupplyViewProps> = ({
  initialTab = 'overview',
  onNavigateTab,
}) => {
  const {
    feeds,
    fodder,
    medications,
    machinery,
    farmInputs,
    suppliers,
    addFeed,
    updateFeed,
    deleteFeed,
    clearAllFeeds,
    bulkDeleteFeeds,
    consumeFeed,
    restockFeed,
    addFodder,
    updateFodder,
    deleteFodder,
    clearAllFodder,
    bulkDeleteFodder,
    consumeFodder,
    harvestFodder,
    addMedication,
    updateMedication,
    deleteMedication,
    clearAllMedications,
    bulkDeleteMedications,
    consumeMedication,
    restockMedication,
    addMachinery,
    updateMachinery,
    deleteMachinery,
    bulkDeleteMachinery,
    clearAllMachinery,
    addFarmInput,
    updateFarmInput,
    restockFarmInput,
    deleteFarmInput,
    bulkDeleteFarmInput,
    clearAllFarmInputs,
    goats,
    activeRole,
  } = useFarm();
  const isOwner = activeRole === 'Owner';
  const isOwnerOrManager = activeRole === 'Owner' || activeRole === 'Vet';
  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();
  const { currency, formatCurrency } = useUnits();
  const { confirmDelete } = useConfirmDialog();

  const [activeTab, setActiveTab] = useState<InventoryTabType>(initialTab);

  // Keep activeTab in sync if parent navigates to a subTab
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const handleTabChange = (tab: InventoryTabType) => {
    setActiveTab(tab);
    onNavigateTab?.(tab);
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFeedCategory, setSelectedFeedCategory] = useState<string>('All');
  const [selectedMedCategory, setSelectedMedCategory] = useState<string>('All');

  // Batch Selection State for Feeds
  const [isFeedBatchMode, setIsFeedBatchMode] = useState(false);
  const [selectedFeedIds, setSelectedFeedIds] = useState<string[]>([]);

  // Batch Selection State for Fodder
  const [isFodderBatchMode, setIsFodderBatchMode] = useState(false);
  const [selectedFodderIds, setSelectedFodderIds] = useState<string[]>([]);

  // Batch Delete Confirmation Modal state
  const [batchDeleteModal, setBatchDeleteModal] = useState<{
    count: number;
    label: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Modals state for Machinery, Farm Inputs, Stock Movements
  const [isAddMachineryOpen, setIsAddMachineryOpen] = useState(false);
  const [editingMachinery, setEditingMachinery] = useState<MachineryRecord | null>(null);

  const [isAddFarmInputOpen, setIsAddFarmInputOpen] = useState(false);
  const [editingFarmInput, setEditingFarmInput] = useState<FarmInputRecord | null>(null);
  const [farmInputUsageModal, setFarmInputUsageModal] = useState<{
    item: FarmInputRecord;
    mode: 'use' | 'restock';
  } | null>(null);

  // Delete Confirmation State
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<{
    type: 'feed' | 'med';
    id: string;
    name: string;
    unit?: string;
  } | null>(null);
  const [isClearAllFeedsOpen, setIsClearAllFeedsOpen] = useState(false);

  // Modals state
  const [isAddFeedOpen, setIsAddFeedOpen] = useState(false);
  const [isAddMedOpen, setIsAddMedOpen] = useState(false);
  const [editingFeed, setEditingFeed] = useState<FeedRecord | null>(null);
  const [editingMed, setEditingMed] = useState<MedicationRecord | null>(null);

  // Fodder Management State & Modals
  const [selectedFodderType, setSelectedFodderType] = useState<string>('All');
  const [isAddFodderOpen, setIsAddFodderOpen] = useState(false);
  const [editingFodder, setEditingFodder] = useState<FodderRecord | null>(null);
  const [harvestFodderItem, setHarvestFodderItem] = useState<FodderRecord | null>(null);
  const [fodderHarvestAmount, setFodderHarvestAmount] = useState<number>(50);
  const [feedFodderItem, setFeedFodderItem] = useState<FodderRecord | null>(null);
  const [fodderFeedAmount, setFodderFeedAmount] = useState<number>(20);
  const [fodderFeedGroup, setFodderFeedGroup] = useState<string>('Milking Does');
  const [fodderActionNotes, setFodderActionNotes] = useState<string>('');
  const [deleteConfirmFodder, setDeleteConfirmFodder] = useState<FodderRecord | null>(null);
  const [isClearAllFodderOpen, setIsClearAllFodderOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  useEffect(() => {
    const handleGlobalClick = () => setOpenMenuId(null);
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, []);

  // Quick Action Modals
  const [usageItem, setUsageItem] = useState<{ type: 'feed' | 'med'; item: FeedRecord | MedicationRecord } | null>(null);
  const [usageAmount, setUsageAmount] = useState<number>(1);
  const [usageNotes, setUsageNotes] = useState<string>('');
  const [usageGoatId, setUsageGoatId] = useState<string>('');

  const [restockItem, setRestockItem] = useState<{ type: 'feed' | 'med'; item: FeedRecord | MedicationRecord } | null>(null);
  const [restockAmount, setRestockAmount] = useState<number>(10);
  const [restockCost, setRestockCost] = useState<string>('');

  // Low stock calculations
  const lowStockFeeds = useMemo(() => feeds.filter(f => f.quantity <= f.min_threshold), [feeds]);
  const lowStockMeds = useMemo(() => medications.filter(m => m.quantity <= m.min_threshold), [medications]);
  
  // Expiry calculations
  const todayStr = new Date().toISOString().split('T')[0];
  const expiringMeds = useMemo(() => {
    return medications.filter(m => {
      if (!m.expiry_date) return false;
      const diffMs = new Date(m.expiry_date).getTime() - new Date().getTime();
      const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      return diffDays <= 60; // within 60 days
    });
  }, [medications]);

  const totalAlertsCount = lowStockFeeds.length + lowStockMeds.length + expiringMeds.length;

  // Filtered feeds
  const filteredFeeds = useMemo(() => {
    return feeds.filter(f => {
      const matchesSearch = f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (f.supplier && f.supplier.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (f.storage_location && f.storage_location.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesCat = selectedFeedCategory === 'All' || f.category === selectedFeedCategory;
      return matchesSearch && matchesCat;
    });
  }, [feeds, searchQuery, selectedFeedCategory]);

  // Filtered meds
  const filteredMeds = useMemo(() => {
    return medications.filter(m => {
      const matchesSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (m.target_diseases && m.target_diseases.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (m.batch_number && m.batch_number.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesCat = selectedMedCategory === 'All' || m.category === selectedMedCategory;
      return matchesSearch && matchesCat;
    });
  }, [medications, searchQuery, selectedMedCategory]);

  // Filtered Fodder (Vegetation / Farm-Produced)
  const filteredFodder = useMemo(() => {
    return fodder.filter(f => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        f.name.toLowerCase().includes(q) ||
        (f.plot_source && f.plot_source.toLowerCase().includes(q)) ||
        (f.field_source && f.field_source.toLowerCase().includes(q)) ||
        (f.storage_location && f.storage_location.toLowerCase().includes(q)) ||
        f.fodder_type.toLowerCase().includes(q);
      const matchesType = selectedFodderType === 'All' || f.fodder_type === selectedFodderType;
      return matchesSearch && matchesType;
    });
  }, [fodder, searchQuery, selectedFodderType]);

  const fodderStats = useMemo(() => {
    let totalAvailableKg = 0;
    let totalHarvestedKg = 0;
    let totalUsedKg = 0;
    let totalPlots = 0;
    let totalAcres = 0;
    const lowReserveItems: FodderRecord[] = [];

    fodder.forEach(f => {
      totalAvailableKg += Number(f.quantity) || 0;
      totalHarvestedKg += Number(f.total_produced || f.quantity) || 0;
      totalUsedKg += Number(f.total_used) || 0;
      if (f.plot_acres) totalAcres += Number(f.plot_acres);
      if (f.plot_source || f.field_source) totalPlots++;
      if (f.quantity <= f.min_threshold) {
        lowReserveItems.push(f);
      }
    });

    return {
      totalAvailableKg,
      totalHarvestedKg,
      totalUsedKg,
      totalPlots,
      totalAcres: Number(totalAcres.toFixed(1)),
      lowReserveItems,
    };
  }, [fodder]);

  // Handle Feed Submit
  const handleSaveFeed = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      const form = e.currentTarget;
      const formData = new FormData(form);

      const name = ((formData.get('name') as string) || '').trim();
      if (!name) {
        showToast('Please enter a feed name', 'error');
        return;
      }

      const rawCost = formData.get('cost_per_unit') as string;
      const numCost = rawCost ? parseFloat(rawCost) : undefined;
      const photo_url = ((formData.get('photo_url') as string) || (formData.get('image_url') as string) || '').trim();

      const payload: Omit<FeedRecord, 'id'> = {
        name,
        category: (formData.get('category') as FeedCategory) || 'Fodder & Hay',
        quantity: Math.max(0, parseFloat(formData.get('quantity') as string) || 0),
        unit: (formData.get('unit') as FeedUnit) || 'bales',
        min_threshold: Math.max(0, parseFloat(formData.get('min_threshold') as string) || 0),
        cost_per_unit: numCost !== undefined && !isNaN(numCost) ? numCost : undefined,
        supplier: ((formData.get('supplier') as string) || '').trim() || undefined,
        storage_location: ((formData.get('storage_location') as string) || '').trim() || undefined,
        expiry_date: ((formData.get('expiry_date') as string) || '').trim() || undefined,
        photo_url: photo_url || undefined,
        image_url: photo_url || undefined,
        notes: ((formData.get('notes') as string) || '').trim() || undefined,
        last_restocked: editingFeed?.last_restocked || new Date().toISOString().split('T')[0],
      };

      if (editingFeed) {
        await runWithLoading(() => updateFeed(editingFeed.id, payload), `Updating feed ${name}...`, 'Updating feed stock and farm ledger');
        showToast(`Feed "${name}" updated successfully`, 'success');
        setEditingFeed(null);
      } else {
        await runWithLoading(() => addFeed(payload), `Adding feed ${name}...`, 'Adding feed inventory to stock ledger');
        showToast(`Feed "${name}" added to inventory`, 'success');
      }
      setIsAddFeedOpen(false);
    } catch (err: any) {
      console.error('Error saving feed:', err);
      showToast(err?.message || 'Failed to save feed record', 'error');
    }
  };

  // Handle Med Submit
  const handleSaveMed = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      const form = e.currentTarget;
      const formData = new FormData(form);

      const name = ((formData.get('name') as string) || '').trim();
      if (!name) {
        showToast('Please enter a medication name', 'error');
        return;
      }

      const rawCost = formData.get('cost_per_unit') as string;
      const numCost = rawCost ? parseFloat(rawCost) : undefined;
      const photo_url = ((formData.get('photo_url') as string) || (formData.get('image_url') as string) || '').trim();

      const payload: Omit<MedicationRecord, 'id'> = {
        name,
        category: (formData.get('category') as MedicationCategory) || 'Antibiotic',
        quantity: Math.max(0, parseFloat(formData.get('quantity') as string) || 0),
        unit: (formData.get('unit') as MedicationUnit) || 'ml',
        min_threshold: Math.max(0, parseFloat(formData.get('min_threshold') as string) || 0),
        cost_per_unit: numCost !== undefined && !isNaN(numCost) && numCost > 0 ? numCost : undefined,
        batch_number: ((formData.get('batch_number') as string) || '').trim() || undefined,
        expiry_date: (formData.get('expiry_date') as string) || '',
        target_diseases: ((formData.get('target_diseases') as string) || '').trim() || undefined,
        storage_requirements: ((formData.get('storage_requirements') as string) || '').trim() || undefined,
        supplier: ((formData.get('supplier') as string) || '').trim() || undefined,
        photo_url: photo_url || undefined,
        image_url: photo_url || undefined,
        notes: ((formData.get('notes') as string) || '').trim() || undefined,
        last_restocked: editingMed?.last_restocked || new Date().toISOString().split('T')[0],
      };

      if (editingMed) {
        await runWithLoading(() => updateMedication(editingMed.id, payload), `Updating medication ${name}...`, 'Updating clinical veterinary supply');
        showToast(`Medication "${name}" updated successfully`, 'success');
        setEditingMed(null);
      } else {
        await runWithLoading(() => addMedication(payload), `Adding medication ${name}...`, 'Registering veterinary inventory to stock ledger');
        showToast(`Medication "${name}" added to inventory`, 'success');
      }
      setIsAddMedOpen(false);
    } catch (err: any) {
      console.error('Error saving medication:', err);
      showToast(err?.message || 'Failed to save medication record', 'error');
    }
  };

  const handleConfirmUsage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usageItem || usageAmount <= 0) return;

    if (usageAmount > (usageItem.item.quantity || 0)) {
      showToast(
        `Cannot exceed available stock (${usageItem.item.quantity} ${usageItem.item.unit}). Requested: ${usageAmount}`,
        'error'
      );
      return;
    }

    await runWithLoading(
      async () => {
        if (usageItem.type === 'feed') {
          await consumeFeed(usageItem.item.id, usageAmount, usageNotes);
        } else {
          await consumeMedication(usageItem.item.id, usageAmount, usageGoatId || undefined, usageNotes);
        }
      },
      `Logging consumption: ${usageItem.item.name}...`,
      'Updating stock quantities and ledger'
    );
    setUsageItem(null);
    setUsageAmount(1);
    setUsageNotes('');
    setUsageGoatId('');
  };

  // Restock confirmation
  const handleConfirmRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockItem || restockAmount <= 0) return;

    const cost =
      restockCost && !isNaN(Number(restockCost)) && Number(restockCost) > 0
        ? Number(restockCost)
        : restockItem.item.cost_per_unit && Number(restockItem.item.cost_per_unit) > 0
        ? Number(restockItem.item.cost_per_unit)
        : undefined;

    await runWithLoading(
      async () => {
        if (restockItem.type === 'feed') {
          await restockFeed(restockItem.item.id, restockAmount, cost);
        } else {
          await restockMedication(restockItem.item.id, restockAmount, cost);
        }
      },
      `Restocking ${restockItem.item.name}...`,
      'Updating farm inventory stock and financial ledger'
    );
    showToast(
      `Restocked ${restockAmount} ${restockItem.item.unit} of ${restockItem.item.name}${
        cost && cost > 0
          ? ` (Added ${formatCurrency(Math.round(restockAmount * cost))} to ${
              restockItem.type === 'feed' ? 'Feed' : 'Vet'
            } expenses)`
          : ''
      }`,
      'success'
    );
    setRestockItem(null);
    setRestockAmount(10);
    setRestockCost('');
  };

  // Handle Save Fodder (Add or Edit)
  const handleSaveFodder = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      const form = e.currentTarget;
      const formData = new FormData(form);
      const name = ((formData.get('name') as string) || '').trim();
      if (!name) {
        showToast('Please enter a fodder name.', 'error');
        return;
      }
      const fodder_type = (formData.get('fodder_type') as FodderType) || 'Napier';
      const growth_stage = (formData.get('growth_stage') as FodderGrowthStage) || 'Harvested & Stored';
      const plot_source = ((formData.get('plot_source') as string) || '').trim();
      const plot_acres = formData.get('plot_acres') ? Number(formData.get('plot_acres')) : undefined;
      const quantity = Number(formData.get('quantity')) || 0;
      const total_produced = formData.get('total_produced') ? Number(formData.get('total_produced')) : quantity;
      const total_used = formData.get('total_used') ? Number(formData.get('total_used')) : 0;
      const unit = (formData.get('unit') as FodderUnit) || 'kg';
      const min_threshold = Number(formData.get('min_threshold')) || 20;
      const storage_location = ((formData.get('storage_location') as string) || 'Storage Shed').trim();
      const source = (formData.get('source') as FodderProductionSource) || 'Harvested on Farm';
      const harvest_date = (formData.get('harvest_date') as string) || new Date().toISOString().split('T')[0];
      const dry_matter_percentage = formData.get('dry_matter_percentage') ? Number(formData.get('dry_matter_percentage')) : undefined;
      const cost_per_unit = formData.get('cost_per_unit') ? Number(formData.get('cost_per_unit')) : undefined;
      const photo_url = ((formData.get('photo_url') as string) || (formData.get('image_url') as string) || '').trim();
      const notes = ((formData.get('notes') as string) || '').trim();

      const payload: Omit<FodderRecord, 'id' | 'created_at'> = {
        name,
        fodder_type,
        growth_stage,
        plot_source,
        field_source: plot_source,
        plot_acres,
        total_produced,
        total_used,
        quantity,
        unit,
        min_threshold,
        storage_location,
        source,
        harvest_date,
        dry_matter_percentage,
        cost_per_unit,
        photo_url: photo_url || undefined,
        image_url: photo_url || undefined,
        notes,
      };

      if (editingFodder) {
        await runWithLoading(() => updateFodder(editingFodder.id, payload), `Updating forage ${name}...`, 'Updating forage plots and stockpile ledger');
        showToast(`Fodder resource "${name}" updated successfully.`, 'success');
      } else {
        await runWithLoading(() => addFodder(payload), `Adding forage ${name}...`, 'Registering forage resource to inventory');
        showToast(`Fodder resource "${name}" added to forage inventory.`, 'success');
      }

      setIsAddFodderOpen(false);
      setEditingFodder(null);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save fodder resource.', 'error');
    }
  };

  const handleConfirmHarvestFodder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!harvestFodderItem || fodderHarvestAmount <= 0) return;
    try {
      await runWithLoading(
        () => harvestFodder(harvestFodderItem.id, fodderHarvestAmount, fodderActionNotes),
        `Harvesting ${fodderHarvestAmount} ${harvestFodderItem.unit} of ${harvestFodderItem.name}...`,
        'Updating harvested yield and stockpile ledger'
      );
      showToast(
        `Harvested ${fodderHarvestAmount} ${harvestFodderItem.unit} of ${harvestFodderItem.name} into available storage.`,
        'success'
      );
      setHarvestFodderItem(null);
      setFodderHarvestAmount(50);
      setFodderActionNotes('');
    } catch (err: any) {
      showToast(err?.message || 'Failed to record harvest.', 'error');
    }
  };

  const handleConfirmFeedFodder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedFodderItem || fodderFeedAmount <= 0) return;

    if (fodderFeedAmount > (feedFodderItem.quantity || 0)) {
      showToast(
        `Cannot exceed available forage stock (${feedFodderItem.quantity} ${feedFodderItem.unit || 'kg'}). Requested: ${fodderFeedAmount}`,
        'error'
      );
      return;
    }
    try {
      await runWithLoading(
        () => consumeFodder(feedFodderItem.id, fodderFeedAmount, fodderActionNotes, fodderFeedGroup),
        `Feeding ${fodderFeedAmount} ${feedFodderItem.unit} to ${fodderFeedGroup}...`,
        'Updating forage inventory balance'
      );
      showToast(
        `Fed ${fodderFeedAmount} ${feedFodderItem.unit} of ${feedFodderItem.name} to ${fodderFeedGroup}. Available stock updated.`,
        'success'
      );
      setFeedFodderItem(null);
      setFodderFeedAmount(20);
      setFodderActionNotes('');
    } catch (err: any) {
      showToast(err?.message || 'Failed to record feeding.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Back to Stock Overview button when viewing a specific module */}
      {activeTab !== 'overview' && (
        <div className="flex items-center justify-between pb-1">
          <button
            type="button"
            id="btn-back-to-stock-overview"
            onClick={() => handleTabChange('overview')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Stock Overview</span>
          </button>
        </div>
      )}

      {/* 1. STOCK OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <StockOverviewTab
          feeds={feeds}
          machinery={machinery}
          farmInputs={farmInputs}
          fodder={fodder}
          medications={medications}
          onNavigateTab={(tab) => handleTabChange(tab as any)}
          onOpenAddModal={(category) => {
            if (category === 'Machinery') setIsAddMachineryOpen(true);
            else if (category === 'Farm Inputs') setIsAddFarmInputOpen(true);
            else if (category === 'Fodder') setIsAddFodderOpen(true);
            else setIsAddFeedOpen(true);
          }}
          onOpenRestockModal={(item, type) => {
            if (type === 'feed') {
              setRestockItem({ type: 'feed', item: item as FeedRecord });
              setRestockAmount(10);
              setRestockCost((item as FeedRecord).cost_per_unit ? String((item as FeedRecord).cost_per_unit) : '');
            } else if (type === 'med') {
              setRestockItem({ type: 'med', item: item as MedicationRecord });
              setRestockAmount(5);
              setRestockCost((item as MedicationRecord).cost_per_unit ? String((item as MedicationRecord).cost_per_unit) : '');
            } else if (type === 'input') {
              setFarmInputUsageModal({ item: item as FarmInputRecord, mode: 'restock' });
            }
          }}
          isOwnerOrManager={isOwnerOrManager}
        />
      )}

      {/* 2. MACHINERY & EQUIPMENT TAB */}
      {activeTab === 'machinery' && (
        <MachineryTab
          machinery={machinery}
          onOpenAddModal={() => {
            setEditingMachinery(null);
            setIsAddMachineryOpen(true);
          }}
          onOpenEditModal={(item) => {
            setEditingMachinery(item);
            setIsAddMachineryOpen(true);
          }}
          onDeleteItem={(id, name) => {
            confirmDelete({
              title: 'Delete Record?',
              itemName: `Machinery: ${name}`,
              message: 'Are you sure you want to delete this record? This action cannot be undone.',
              confirmText: 'Delete',
              cancelText: 'Cancel',
              onConfirm: async () => {
                await runWithLoading(
                  () => deleteMachinery(id),
                  `Deleting equipment: ${name}...`,
                  'Removing equipment record from machinery inventory'
                );
                showToast(`Deleted equipment: ${name}`, 'info');
              },
            });
          }}
          onBulkDelete={async (ids) => {
            setBatchDeleteModal({
              count: ids.length,
              label: 'Machinery / Equipment Items',
              onConfirm: async () => {
                await runWithLoading(
                  () => bulkDeleteMachinery(ids),
                  `Deleting ${ids.length} machinery items...`,
                  'Removing equipment assets from farm database'
                );
                showToast(`Deleted ${ids.length} machinery items from database`, 'success');
              },
            });
          }}
          isOwnerOrManager={isOwnerOrManager}
        />
      )}

      {/* 3. FARM INPUTS TAB */}
      {activeTab === 'farm_inputs' && (
        <FarmInputsTab
          farmInputs={farmInputs}
          onOpenAddModal={() => {
            setEditingFarmInput(null);
            setIsAddFarmInputOpen(true);
          }}
          onOpenEditModal={(item) => {
            setEditingFarmInput(item);
            setIsAddFarmInputOpen(true);
          }}
          onDeleteItem={(id, name) => {
            confirmDelete({
              title: 'Delete Record?',
              itemName: `Farm Input: ${name}`,
              message: 'Are you sure you want to delete this record? This action cannot be undone.',
              confirmText: 'Delete',
              cancelText: 'Cancel',
              onConfirm: async () => {
                await runWithLoading(
                  () => deleteFarmInput(id),
                  `Deleting input: ${name}...`,
                  'Removing supply record from farm catalog'
                );
                showToast(`Deleted input: ${name}`, 'info');
              },
            });
          }}
          onBulkDelete={async (ids) => {
            setBatchDeleteModal({
              count: ids.length,
              label: 'Farm Input Items',
              onConfirm: async () => {
                await runWithLoading(
                  () => bulkDeleteFarmInput(ids),
                  `Deleting ${ids.length} farm input items...`,
                  'Removing supplies from farm records'
                );
                showToast(`Deleted ${ids.length} farm input items from database`, 'success');
              },
            });
          }}
          onUseInput={(item) => {
            setFarmInputUsageModal({ item, mode: 'use' });
          }}
          onRestockInput={(item) => {
            setFarmInputUsageModal({ item, mode: 'restock' });
          }}
          isOwnerOrManager={isOwnerOrManager}
        />
      )}

      {/* FEEDS, FODDER, MEDS, ALERTS VIEWS */}
      {(activeTab === 'feeds' || activeTab === 'fodder' || activeTab === 'meds' || activeTab === 'alerts') && (
        <>
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-[22px] sm:text-2xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                {activeTab === 'feeds' && 'Feeds & Supplements Stockpile'}
                {activeTab === 'fodder' && 'Fodder & Forage Production Module'}
                {activeTab === 'meds' && 'Medication Inventory'}
                {activeTab === 'alerts' && 'Low-Stock & Expiry Alerts'}
              </h2>
              <p className="text-stone-600 dark:text-stone-400 text-sm mt-1 max-w-2xl font-normal">
                {activeTab === 'feeds' && 'Purchased concentrates, minerals, supplements & safety reserves.'}
                {activeTab === 'fodder' && 'Separate production module for planting, growth tracking, harvesting, yields & forage availability.'}
                {activeTab === 'meds' && 'Track veterinary medicines, vaccinations, antibiotics, and active batches.'}
                {activeTab === 'alerts' && 'Inventory items below safety threshold or nearing manufacturer expiration.'}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {activeTab === 'fodder' ? (
                <div className="flex items-center gap-2 flex-wrap">
                  {isOwnerOrManager && fodder.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setIsFodderBatchMode(!isFodderBatchMode);
                          if (isFodderBatchMode) setSelectedFodderIds([]);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                          isFodderBatchMode
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                            : 'border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-50'
                        }`}
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                        <span>{isFodderBatchMode ? 'Exit Batch' : 'Batch Select'}</span>
                      </button>

                      {selectedFodderIds.length > 0 && (
                        <button
                          type="button"
                          id="btn-confirm-batch-delete-fodder"
                          onClick={() => {
                            setBatchDeleteModal({
                              count: selectedFodderIds.length,
                              label: 'Forage Resources',
                              onConfirm: async () => {
                                await bulkDeleteFodder(selectedFodderIds);
                                showToast(`Deleted ${selectedFodderIds.length} forage resources from database`, 'success');
                                setSelectedFodderIds([]);
                                setIsFodderBatchMode(false);
                              },
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete Selected ({selectedFodderIds.length})</span>
                        </button>
                      )}
                    </>
                  )}

                  <button
                    id="btn-add-fodder-resource"
                    type="button"
                    onClick={() => {
                      setEditingFodder(null);
                      setIsAddFodderOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Add Forage Resource</span>
                  </button>

                  <button
                    id="btn-harvest-fodder"
                    type="button"
                    onClick={() => {
                      if (fodder.length === 0) {
                        showToast('Please add a fodder resource first before logging a harvest.', 'info');
                        return;
                      }
                      setHarvestFodderItem(fodder[0]);
                      setFodderHarvestAmount(50);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>Log Harvest</span>
                  </button>

                  <button
                    id="btn-feed-animals"
                    type="button"
                    onClick={() => {
                      if (fodder.length === 0) {
                        showToast('No fodder resources in inventory yet.', 'info');
                        return;
                      }
                      setFeedFodderItem(fodder[0]);
                      setFodderFeedAmount(20);
                      setFodderFeedGroup('Milking Does');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-stone-900 hover:bg-black dark:bg-stone-100 dark:hover:bg-white text-white dark:text-stone-900 text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    <Sprout className="w-3.5 h-3.5" />
                    <span>Feed Animals</span>
                  </button>
                </div>
              ) : activeTab === 'feeds' ? (
                <div className="flex items-center gap-2 flex-wrap">
                  {isOwnerOrManager && feeds.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setIsFeedBatchMode(!isFeedBatchMode);
                          if (isFeedBatchMode) setSelectedFeedIds([]);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                          isFeedBatchMode
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                            : 'border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-50'
                        }`}
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                        <span>{isFeedBatchMode ? 'Exit Batch' : 'Batch Select'}</span>
                      </button>

                      {isFeedBatchMode && (
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedFeedIds.length === filteredFeeds.length) {
                              setSelectedFeedIds([]);
                            } else {
                              setSelectedFeedIds(filteredFeeds.map(f => f.id));
                            }
                          }}
                          className="px-2.5 py-2 text-xs font-medium rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-50 cursor-pointer"
                        >
                          {selectedFeedIds.length === filteredFeeds.length ? 'Deselect All' : 'Select All'}
                        </button>
                      )}

                      {selectedFeedIds.length > 0 && (
                        <button
                          type="button"
                          id="btn-confirm-batch-delete-feeds"
                          onClick={() => {
                            setBatchDeleteModal({
                              count: selectedFeedIds.length,
                              label: 'Feed Items',
                              onConfirm: async () => {
                                await bulkDeleteFeeds(selectedFeedIds);
                                showToast(`Deleted ${selectedFeedIds.length} feed item(s) from database`, 'success');
                                setSelectedFeedIds([]);
                                setIsFeedBatchMode(false);
                              },
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete Selected ({selectedFeedIds.length})</span>
                        </button>
                      )}
                    </>
                  )}

                  <button
                    id="btn-add-feed-stock"
                    onClick={() => {
                      setEditingFeed(null);
                      setIsAddFeedOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs sm:text-sm font-medium rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Feed Stock</span>
                  </button>
                </div>
              ) : activeTab === 'meds' ? (
                <button
                  id="btn-add-medication"
                  onClick={() => {
                    setEditingMed(null);
                    setIsAddMedOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs sm:text-sm font-medium rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Medication</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setEditingFeed(null);
                      setIsAddFeedOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-medium rounded-xl shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Feed</span>
                  </button>
                  <button
                    onClick={() => {
                      setEditingMed(null);
                      setIsAddMedOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-medium rounded-xl shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Med</span>
                  </button>
                </div>
              )}
            </div>
          </div>

      {/* Metrics Row tailored specifically per sub-page */}
      {activeTab === 'fodder' && (
        <div className="space-y-4">
          {/* Fodder Management Workflow: Produce/grow → Harvest → Available fodder → Feed animals → Remaining fodder */}
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-50/80 via-amber-50/60 to-teal-50/80 dark:from-emerald-950/30 dark:via-amber-950/20 dark:to-teal-950/30 border border-emerald-200/80 dark:border-emerald-800/60 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-white flex items-center gap-1.5">
                  <Wheat className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span>Forage Resource Lifecycle Workflow</span>
                </h4>
                <p className="text-[11px] text-stone-600 dark:text-stone-300">
                  Track farm-produced forage from field cultivation to harvesting, available storage, herd consumption, and remaining reserve balance.
                </p>
              </div>
              <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-white/80 dark:bg-stone-900/80 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-bold shrink-0">
                {fodder.length} Forage Varieties Managed
              </span>
            </div>

            {/* 5-Step Pipeline Steps */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1 text-xs">
              <div className="p-2.5 rounded-xl bg-white/90 dark:bg-stone-900/90 border border-emerald-200/70 dark:border-emerald-800/70">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  1. Produce / Grow
                </div>
                <div className="font-extrabold text-sm text-stone-900 dark:text-white mt-1">
                  {fodderStats.totalAcres} Acres
                </div>
                <div className="text-[10px] text-stone-500 mt-0.5">
                  Napier, Rhodes, Maize &amp; Trees
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-white/90 dark:bg-stone-900/90 border border-amber-200/70 dark:border-amber-800/70">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  2. Harvest
                </div>
                <div className="font-extrabold text-sm text-stone-900 dark:text-white mt-1">
                  {fodderStats.totalHarvestedKg} Units
                </div>
                <div className="text-[10px] text-stone-500 mt-0.5">
                  Chop, bale, or ensile
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-white/90 dark:bg-stone-900/90 border border-blue-200/70 dark:border-blue-800/70">
                <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  3. Available Fodder
                </div>
                <div className="font-extrabold text-sm text-stone-900 dark:text-white mt-1">
                  {fodderStats.totalAvailableKg} Units
                </div>
                <div className="text-[10px] text-stone-500 mt-0.5">
                  In stores &amp; silos now
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-white/90 dark:bg-stone-900/90 border border-indigo-200/70 dark:border-indigo-800/70">
                <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                  4. Feed Animals
                </div>
                <div className="font-extrabold text-sm text-stone-900 dark:text-white mt-1">
                  {fodderStats.totalUsedKg} Units
                </div>
                <div className="text-[10px] text-stone-500 mt-0.5">
                  Does, Bucks &amp; Weaners
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-white/90 dark:bg-stone-900/90 border border-emerald-300 dark:border-emerald-700 col-span-2 sm:col-span-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  5. Remaining Fodder
                </div>
                <div className="font-extrabold text-sm text-emerald-900 dark:text-emerald-100 mt-1">
                  {fodderStats.totalAvailableKg} Units
                </div>
                <div className="text-[10px] text-stone-500 mt-0.5">
                  Net safety reserve
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <StatCard
              label="Available Fodder (Now)"
              value={fodderStats.totalAvailableKg}
              unit="units in reserve"
              icon={<Wheat className="w-4 h-4 text-emerald-600" />}
              iconBgColor="bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400"
              subtext="Available forage ready to feed goats"
            />

            <StatCard
              label="Total Farm Harvest"
              value={fodderStats.totalHarvestedKg}
              unit="units produced"
              icon={<Scissors className="w-4 h-4 text-amber-600" />}
              variant="amber"
              subtext="Cumulative cut from farm plots"
            />

            <StatCard
              label="Total Fed to Animals"
              value={fodderStats.totalUsedKg}
              unit="units consumed"
              icon={<Sprout className="w-4 h-4 text-teal-600" />}
              iconBgColor="bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400"
              subtext="Fed to does, bucks and weaners"
            />

            <StatCard
              label="Active Forage Plots"
              value={fodderStats.totalPlots || fodder.length}
              unit={`plots (${fodderStats.totalAcres} ac)`}
              icon={<MapPin className="w-4 h-4 text-blue-600" />}
              variant="blue"
              subtext="Land dedicated to forage production"
            />
          </div>
        </div>
      )}

      {activeTab === 'feeds' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Feed Inventory"
            value={feeds.length}
            unit="items stocked"
            icon={<Layers className="w-4 h-4" />}
            iconBgColor="bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400"
            subtext={
              lowStockFeeds.length > 0 ? (
                <span className="text-amber-600 dark:text-amber-400 font-medium">
                  {lowStockFeeds.length} items below safety threshold
                </span>
              ) : (
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">All feed reserves safe</span>
              )
            }
          />

          <StatCard
            label="Low Feed Warnings"
            value={lowStockFeeds.length}
            unit="items need reordering"
            icon={<AlertTriangle className="w-4 h-4" />}
            variant={lowStockFeeds.length > 0 ? 'amber' : 'default'}
            subtext={
              lowStockFeeds.length > 0
                ? 'Immediate ration restock recommended'
                : 'All feeds above minimum threshold'
            }
          />

          <StatCard
            label="Feed Categories"
            value={new Set(feeds.map(f => f.category)).size}
            unit="categories active"
            icon={<Package className="w-4 h-4" />}
            iconBgColor="bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400"
            subtext="Fodder, concentrates, supplements"
          />
        </div>
      )}

      {activeTab === 'meds' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Veterinary Medicine"
            value={medications.length}
            unit="pharmaceuticals"
            icon={<Pill className="w-4 h-4" />}
            variant="blue"
            subtext={
              lowStockMeds.length > 0 ? (
                <span className="text-amber-600 dark:text-amber-400 font-medium">
                  {lowStockMeds.length} vials/packs low in cabinet
                </span>
              ) : (
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">Vet cabinet well-provisioned</span>
              )
            }
          />

          <StatCard
            label="Low Stock Medicines"
            value={lowStockMeds.length}
            unit="items need reordering"
            icon={<AlertTriangle className="w-4 h-4" />}
            variant={lowStockMeds.length > 0 ? 'amber' : 'default'}
            subtext={
              lowStockMeds.length > 0
                ? 'Restock critical pharmaceuticals'
                : 'Sufficient clinic supply'
            }
          />

          <StatCard
            label="Expiring Supplies"
            value={expiringMeds.length}
            unit="within 60 days"
            icon={<Clock className="w-4 h-4" />}
            variant="amber"
            subtext={expiringMeds.length > 0 ? 'Prioritize before shelf expiry' : 'Zero expired medications'}
          />
        </div>
      )}

      {activeTab === 'alerts' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Low Stock Feeds"
            value={lowStockFeeds.length}
            unit="rations low"
            icon={<AlertTriangle className="w-4 h-4" />}
            variant={lowStockFeeds.length > 0 ? 'amber' : 'default'}
            subtext="Feeds below minimum threshold"
          />

          <StatCard
            label="Low Stock Medicines"
            value={lowStockMeds.length}
            unit="meds low"
            icon={<AlertTriangle className="w-4 h-4" />}
            variant={lowStockMeds.length > 0 ? 'amber' : 'default'}
            subtext="Pharmaceuticals below safety threshold"
          />

          <StatCard
            label="Expiring Medications"
            value={expiringMeds.length}
            unit="within 60 days"
            icon={<Clock className="w-4 h-4" />}
            variant="amber"
            subtext={expiringMeds.length > 0 ? 'Check expiration dates' : 'All medications shelf stable'}
          />
        </div>
      )}

      {/* Search & Category Filter Bar */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              id="input-supply-search"
              placeholder={
                activeTab === 'meds'
                  ? 'Search medicines, diseases, batches...'
                  : activeTab === 'fodder'
                  ? 'Search forage, plot, Napier, hay, silage...'
                  : 'Search items, ingredients, suppliers...'
              }
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
            />
          </div>
        </div>

        {/* Fodder Forage Type Filters */}
        {activeTab === 'fodder' && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <span className="text-stone-500 font-medium whitespace-nowrap">Forage Type:</span>
            {[
              'All',
              'Napier',
              'Fresh grass',
              'Hay',
              'Lucerne',
              'Rhodes grass',
              'Maize fodder',
              'Silage',
              'Crop residues',
              'Tree fodder',
            ].map(ft => (
              <button
                key={ft}
                type="button"
                onClick={() => setSelectedFodderType(ft)}
                className={`px-3 py-1 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  selectedFodderType === ft
                    ? 'bg-[#0F6E56] text-white font-bold'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                }`}
              >
                {ft}
              </button>
            ))}
          </div>
        )}

        {/* Category Filters */}
        {activeTab === 'feeds' && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <span className="text-stone-500 font-medium whitespace-nowrap">Filter category:</span>
            {['All', 'Fodder & Hay', 'Concentrate', 'Mineral & Salt', 'Silage', 'Supplement'].map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedFeedCategory(cat)}
                className={`px-3 py-1 rounded-lg font-medium whitespace-nowrap transition-colors ${
                  selectedFeedCategory === cat
                    ? 'bg-[#0F6E56] text-white'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {activeTab === 'meds' && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <span className="text-stone-500 font-medium whitespace-nowrap">Filter category:</span>
            {['All', 'Dewormer', 'Antibiotic', 'Vaccine', 'Vitamin & Mineral', 'Antiseptic', 'Pain Relief'].map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedMedCategory(cat)}
                className={`px-3 py-1 rounded-lg font-medium whitespace-nowrap transition-colors ${
                  selectedMedCategory === cat
                    ? 'bg-[#0F6E56] text-white'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab: Fodder & Forage Management Content */}
      {activeTab === 'fodder' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {filteredFodder.map(item => {
              const isLow = item.quantity <= item.min_threshold;
              const isDepleted = item.quantity === 0;
              const totalProd = Number(item.total_produced || item.quantity) || 1;
              const usedAmount = Number(item.total_used) || 0;
              const remainingPct = Math.min(100, Math.max(0, Math.round((item.quantity / (totalProd || (item.quantity + usedAmount) || 1)) * 100)));

              return (
                <div
                  key={item.id}
                  id={`fodder-card-${item.id}`}
                  className={`bg-white dark:bg-stone-900 rounded-2xl border overflow-hidden shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between relative ${
                    isDepleted
                      ? 'border-rose-300 dark:border-rose-900/60'
                      : isLow
                      ? 'border-amber-300 dark:border-amber-900/60'
                      : 'border-stone-200/90 dark:border-stone-800'
                  }`}
                >
                  <div>
                    {/* Top Full-Width Photo Banner (Menu style) */}
                    <div className="w-full h-28 sm:h-32 bg-stone-100 dark:bg-stone-800/80 relative overflow-hidden flex items-center justify-center">
                      {Boolean(item.photo_url || item.image_url) ? (
                        <img
                          src={item.photo_url || item.image_url}
                          alt={item.name}
                          className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                            const parent = e.currentTarget.parentElement;
                            if (parent) {
                              const fallback = parent.querySelector('.photo-fallback');
                              if (fallback) (fallback as HTMLElement).style.display = 'flex';
                            }
                          }}
                        />
                      ) : null}
                      <div className={`photo-fallback w-full h-full flex flex-col items-center justify-center text-stone-300 dark:text-stone-600 ${Boolean(item.photo_url || item.image_url) ? 'hidden' : 'flex'}`}>
                        <ImageIcon className="w-6 h-6 stroke-1 text-stone-300 dark:text-stone-500" />
                        <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium mt-0.5">No photo</span>
                      </div>

                      {/* Floating status badge */}
                      <span className={`absolute top-2 right-2 px-2 py-0.5 text-[10px] font-bold rounded-full shadow-xs backdrop-blur-xs border ${
                        isDepleted
                          ? 'bg-rose-50/95 text-rose-700 border-rose-200 dark:bg-rose-950/90 dark:text-rose-300 dark:border-rose-800'
                          : isLow
                          ? 'bg-amber-50/95 text-amber-700 border-amber-200 dark:bg-amber-950/90 dark:text-amber-300 dark:border-amber-800'
                          : 'bg-emerald-50/95 text-emerald-700 border-emerald-200 dark:bg-emerald-950/90 dark:text-emerald-300 dark:border-emerald-800'
                      }`}>
                        {isDepleted ? 'Depleted' : isLow ? 'Low Reserve' : 'Available'}
                      </span>

                      {/* Batch checkbox */}
                      {isFodderBatchMode && (
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedFodderIds.includes(item.id)) {
                              setSelectedFodderIds(selectedFodderIds.filter(id => id !== item.id));
                            } else {
                              setSelectedFodderIds([...selectedFodderIds, item.id]);
                            }
                          }}
                          className="absolute top-2 left-2 p-1.5 rounded-lg bg-white/90 dark:bg-stone-900/90 shadow-xs cursor-pointer text-stone-600 dark:text-stone-300"
                        >
                          {selectedFodderIds.includes(item.id) ? (
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-stone-400" />
                          )}
                        </button>
                      )}
                    </div>

                    {/* Card Body Content */}
                    <div className="p-3 space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block truncate">
                        {item.growth_stage || item.fodder_type || 'Forage & Fodder'}
                      </span>

                      <h3 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 truncate" title={item.name}>
                        {item.name}
                      </h3>

                      {/* Stock Quantity */}
                      <div className="flex items-baseline justify-between gap-1 pt-0.5">
                        <div className="flex items-baseline gap-1">
                          <span className="text-sm sm:text-base font-extrabold text-stone-900 dark:text-stone-100 font-mono">
                            {item.quantity}
                          </span>
                          <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                            {item.unit}
                          </span>
                          <span className="text-[10px] text-stone-400">
                            {item.plot_acres ? 'available' : 'remaining'}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-stone-500 font-semibold">
                          {remainingPct}%
                        </span>
                      </div>

                      {/* Progress Meter */}
                      <div className="w-full h-1 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isDepleted ? 'bg-rose-500' : isLow ? 'bg-amber-500' : 'bg-emerald-600'
                          }`}
                          style={{ width: `${remainingPct}%` }}
                        />
                      </div>

                      {/* Dual mini-stats */}
                      <div className="flex items-center justify-between text-[10px] text-stone-500 pt-1 border-t border-stone-100 dark:border-stone-800/80">
                        <div className="flex items-center gap-1 truncate">
                          <Wheat className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                          <span className="text-stone-400">Cut:</span>
                          <strong className="text-stone-700 dark:text-stone-300 font-mono">{item.total_produced || item.quantity} {item.unit}</strong>
                        </div>
                        <div className="flex items-center gap-1 truncate">
                          <Sprout className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                          <span className="text-stone-400">Fed:</span>
                          <strong className="text-stone-700 dark:text-stone-300 font-mono">{item.total_used || 0} {item.unit}</strong>
                        </div>
                      </div>

                      {/* Location Pin */}
                      <div className="flex items-center gap-1 text-[10px] text-stone-400 truncate">
                        <MapPin className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">{item.storage_location || item.plot_source || 'Storage Shed'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom: Action buttons and Three Dots */}
                  <div className="p-3 pt-0 flex items-center justify-between gap-1.5 border-t border-stone-100 dark:border-stone-800/80 mt-1">
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <button
                        type="button"
                        id={`btn-harvest-item-${item.id}`}
                        onClick={() => {
                          setHarvestFodderItem(item);
                          setFodderHarvestAmount(50);
                          setFodderActionNotes('');
                        }}
                        className="flex-1 py-1 px-1.5 text-[11px] font-semibold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
                      >
                        <Scissors className="w-3 h-3" />
                        <span>Harvest</span>
                      </button>

                      <button
                        type="button"
                        id={`btn-feed-item-${item.id}`}
                        onClick={() => {
                          setFeedFodderItem(item);
                          setFodderFeedAmount(Math.min(item.quantity, 20));
                          setFodderFeedGroup('Milking Does');
                          setFodderActionNotes('');
                        }}
                        className="flex-1 py-1 px-1.5 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
                      >
                        <Sprout className="w-3 h-3" />
                        <span>Feed</span>
                      </button>
                    </div>

                    {/* Three-dots menu */}
                    <div className="relative shrink-0">
                      <button
                        type="button"
                        id={`btn-fodder-menu-${item.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuId(openMenuId === item.id ? null : item.id);
                        }}
                        className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                        title="More options"
                      >
                        <MoreHorizontal className="w-3.5 h-3.5" />
                      </button>

                      {openMenuId === item.id && (
                        <div
                          className="absolute right-0 bottom-full mb-1 w-28 bg-white dark:bg-stone-800 rounded-xl shadow-lg border border-stone-200 dark:border-stone-700 py-1 z-30 animate-in fade-in zoom-in-95 duration-100"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setEditingFodder(item);
                              setIsAddFodderOpen(true);
                            }}
                            className="w-full text-left px-2.5 py-1.5 text-xs text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 flex items-center gap-1.5 cursor-pointer"
                          >
                            <Edit2 className="w-3 h-3 text-stone-400" />
                            <span>Edit</span>
                          </button>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setDeleteConfirmFodder(item);
                              }}
                              className="w-full text-left px-2.5 py-1.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1.5 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredFodder.length === 0 && (
            <div className="py-12 text-center bg-white dark:bg-stone-900 rounded-2xl border border-dashed border-stone-300 dark:border-stone-700 p-8">
              <Wheat className="w-10 h-10 mx-auto text-amber-600 dark:text-amber-400" />
              <p className="mt-2 text-base font-bold text-stone-900 dark:text-stone-100">
                {fodder.length === 0 ? 'No Forage or Fodder Resources Recorded Yet' : 'No Forage Records Match Filter'}
              </p>
              <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto mt-1">
                {fodder.length === 0
                  ? 'Manage farm-produced vegetative nutrition: Napier grass, Rhodes grass, fresh pasture, hay bales, Lucerne, silage, maize fodder, crop residues, and tree fodder.'
                  : `No entries found for "${searchQuery || selectedFodderType}". Try clearing search filters.`}
              </p>
              <div className="mt-4 flex items-center justify-center gap-2">
                {fodder.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFodder(null);
                      setIsAddFodderOpen(true);
                    }}
                    className="px-4 py-2 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-bold rounded-xl shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Add First Forage Variety</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedFodderType('All');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-[#0F6E56] dark:text-[#5DCAA5] hover:underline cursor-pointer"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 1: Feeds Content */}
      {activeTab === 'feeds' && (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {filteredFeeds.map(feed => {
            const isLow = feed.quantity <= feed.min_threshold;
            const isDepleted = feed.quantity === 0;
            const stockPct = Math.min(100, Math.max(0, Math.round((feed.quantity / (feed.min_threshold * 2 || 1)) * 100)));

            return (
              <div
                key={feed.id}
                id={`feed-card-${feed.id}`}
                className={`bg-white dark:bg-stone-900 rounded-2xl border overflow-hidden shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between relative ${
                  isDepleted
                    ? 'border-rose-300 dark:border-rose-900/60'
                    : isLow
                    ? 'border-amber-300 dark:border-amber-900/60'
                    : 'border-stone-200/90 dark:border-stone-800'
                }`}
              >
                <div>
                  {/* Top Full-Width Photo Banner (Menu style) */}
                  <div className="w-full h-28 sm:h-32 bg-stone-100 dark:bg-stone-800/80 relative overflow-hidden flex items-center justify-center">
                    {Boolean(feed.photo_url || feed.image_url) ? (
                      <img
                        src={feed.photo_url || feed.image_url}
                        alt={feed.name}
                        className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                        onError={(e) => {
                          (e.currentTarget as HTMLElement).style.display = 'none';
                          const parent = e.currentTarget.parentElement;
                          if (parent) {
                            const fallback = parent.querySelector('.photo-fallback');
                            if (fallback) (fallback as HTMLElement).style.display = 'flex';
                          }
                        }}
                      />
                    ) : null}
                    <div className={`photo-fallback w-full h-full flex flex-col items-center justify-center text-stone-300 dark:text-stone-600 ${Boolean(feed.photo_url || feed.image_url) ? 'hidden' : 'flex'}`}>
                      <ImageIcon className="w-6 h-6 stroke-1 text-stone-300 dark:text-stone-500" />
                      <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium mt-0.5">No photo</span>
                    </div>

                    {/* Floating status badge */}
                    <span className={`absolute top-2 right-2 px-2 py-0.5 text-[10px] font-bold rounded-full shadow-xs backdrop-blur-xs border ${
                      isDepleted
                        ? 'bg-rose-50/95 text-rose-700 border-rose-200 dark:bg-rose-950/90 dark:text-rose-300 dark:border-rose-800'
                        : isLow
                        ? 'bg-amber-50/95 text-amber-700 border-amber-200 dark:bg-amber-950/90 dark:text-amber-300 dark:border-amber-800'
                        : 'bg-emerald-50/95 text-emerald-700 border-emerald-200 dark:bg-emerald-950/90 dark:text-emerald-300 dark:border-emerald-800'
                    }`}>
                      {isDepleted ? 'Depleted' : isLow ? 'Low Reserve' : 'Available'}
                    </span>

                    {/* Batch checkbox */}
                    {isFeedBatchMode && (
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedFeedIds.includes(feed.id)) {
                            setSelectedFeedIds(selectedFeedIds.filter(id => id !== feed.id));
                          } else {
                            setSelectedFeedIds([...selectedFeedIds, feed.id]);
                          }
                        }}
                        className="absolute top-2 left-2 p-1.5 rounded-lg bg-white/90 dark:bg-stone-900/90 shadow-xs cursor-pointer text-stone-600 dark:text-stone-300"
                      >
                        {selectedFeedIds.includes(feed.id) ? (
                          <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-stone-400" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Card Body Content */}
                  <div className="p-3 space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block truncate">
                      {feed.category}
                    </span>

                    <h3 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 truncate" title={feed.name}>
                      {feed.name}
                    </h3>

                    {/* Stock Quantity */}
                    <div className="flex items-baseline justify-between gap-1 pt-0.5">
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm sm:text-base font-extrabold text-stone-900 dark:text-stone-100 font-mono">
                          {feed.quantity}
                        </span>
                        <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                          {feed.unit}
                        </span>
                        <span className="text-[10px] text-stone-400">
                          remaining
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-stone-500 font-semibold">
                        {stockPct}%
                      </span>
                    </div>

                    {/* Progress Meter */}
                    <div className="w-full h-1 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isDepleted ? 'bg-rose-500' : isLow ? 'bg-amber-500' : 'bg-emerald-600'
                        }`}
                        style={{ width: `${Math.max(5, stockPct)}%` }}
                      />
                    </div>

                    {/* Dual mini-stats */}
                    <div className="flex items-center justify-between text-[10px] text-stone-500 pt-1 border-t border-stone-100 dark:border-stone-800/80">
                      <div className="flex items-center gap-1 truncate">
                        <AlertTriangle className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                        <span className="text-stone-400">Min:</span>
                        <strong className="text-stone-700 dark:text-stone-300 font-mono">{feed.min_threshold} {feed.unit}</strong>
                      </div>
                      <div className="flex items-center gap-1 truncate">
                        <span className="text-stone-400">Cost:</span>
                        <strong className="text-stone-700 dark:text-stone-300 font-medium">
                          {feed.cost_per_unit ? formatCurrency(Number(feed.cost_per_unit)) : '—'}
                        </strong>
                      </div>
                    </div>

                    {/* Location Pin */}
                    <div className="flex items-center gap-1 text-[10px] text-stone-400 truncate">
                      <MapPin className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{feed.storage_location || 'Feed Store'}</span>
                    </div>
                  </div>
                </div>

                {/* Bottom: Action buttons and Three Dots */}
                <div className="p-3 pt-0 flex items-center justify-between gap-1.5 border-t border-stone-100 dark:border-stone-800/80 mt-1">
                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                    <button
                      type="button"
                      id={`btn-feed-restock-${feed.id}`}
                      onClick={() => {
                        setRestockItem({ type: 'feed', item: feed });
                        setRestockCost(feed.cost_per_unit ? String(feed.cost_per_unit) : '');
                      }}
                      className="flex-1 py-1 px-1.5 text-[11px] font-semibold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
                    >
                      <ArrowUpRight className="w-3 h-3 text-emerald-600" />
                      <span>Restock</span>
                    </button>

                    <button
                      type="button"
                      id={`btn-feed-use-${feed.id}`}
                      onClick={() => setUsageItem({ type: 'feed', item: feed })}
                      className="flex-1 py-1 px-1.5 text-[11px] font-semibold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
                    >
                      <ArrowDownRight className="w-3 h-3 text-rose-500" />
                      <span>Feed</span>
                    </button>
                  </div>

                  {/* Three-dots menu */}
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      id={`btn-feed-menu-${feed.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuId(openMenuId === feed.id ? null : feed.id);
                      }}
                      className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                      title="More options"
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>

                    {openMenuId === feed.id && (
                      <div
                        className="absolute right-0 bottom-full mb-1 w-28 bg-white dark:bg-stone-800 rounded-xl shadow-lg border border-stone-200 dark:border-stone-700 py-1 z-30 animate-in fade-in zoom-in-95 duration-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            setEditingFeed(feed);
                            setIsAddFeedOpen(true);
                          }}
                          className="w-full text-left px-2.5 py-1.5 text-xs text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3 text-stone-400" />
                          <span>Edit</span>
                        </button>
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setDeleteConfirmItem({
                                type: 'feed',
                                id: feed.id,
                                name: feed.name,
                                unit: feed.unit,
                              });
                            }}
                            className="w-full text-left px-2.5 py-1.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {filteredFeeds.length === 0 && (
            <div className="col-span-full py-16 px-6 text-center bg-white dark:bg-stone-900 rounded-2xl border border-dashed border-stone-300 dark:border-stone-700">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mb-3">
                <Package className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                {feeds.length === 0 ? 'No Feed Stock Records Yet' : 'No Matching Feed Stocks'}
              </h3>
              <p className="mt-1.5 text-sm text-stone-500 dark:text-stone-400 max-w-md mx-auto">
                {feeds.length === 0
                  ? "Feed inventory is not predefined. Enter your farm's own hay, grains, concentrate pellets, silage, or supplements below."
                  : 'Try adjusting your search keywords or category filters.'}
              </p>
              <div className="mt-5 flex items-center justify-center gap-3">
                {feeds.length === 0 ? (
                  <button
                    id="btn-add-first-feed-stock"
                    onClick={() => {
                      setEditingFeed(null);
                      setIsAddFeedOpen(true);
                    }}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-xs inline-flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Add First Feed Item</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedFeedCategory('All');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Medications Content */}
      {activeTab === 'meds' && (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {filteredMeds.map(med => {
            const isLow = med.quantity <= med.min_threshold;
            const isDepleted = med.quantity === 0;
            const expiryDate = new Date(med.expiry_date);
            const isExpired = expiryDate.getTime() < Date.now();
            const daysToExpiry = Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
            const isExpiringSoon = daysToExpiry > 0 && daysToExpiry <= 60;
            const stockPct = Math.min(100, Math.max(0, Math.round((med.quantity / (med.min_threshold * 2 || 1)) * 100)));

            return (
              <div
                key={med.id}
                id={`med-card-${med.id}`}
                className={`bg-white dark:bg-stone-900 rounded-2xl border overflow-hidden shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between relative ${
                  isExpired || isDepleted
                    ? 'border-rose-300 dark:border-rose-900/60'
                    : isExpiringSoon || isLow
                    ? 'border-amber-300 dark:border-amber-900/60'
                    : 'border-stone-200/90 dark:border-stone-800'
                }`}
              >
                <div>
                  {/* Top Full-Width Photo Banner (Menu style) */}
                  <div className="w-full h-28 sm:h-32 bg-stone-100 dark:bg-stone-800/80 relative overflow-hidden flex items-center justify-center">
                    {Boolean(med.photo_url || med.image_url) ? (
                      <img
                        src={med.photo_url || med.image_url}
                        alt={med.name}
                        className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                        onError={(e) => {
                          (e.currentTarget as HTMLElement).style.display = 'none';
                          const parent = e.currentTarget.parentElement;
                          if (parent) {
                            const fallback = parent.querySelector('.photo-fallback');
                            if (fallback) (fallback as HTMLElement).style.display = 'flex';
                          }
                        }}
                      />
                    ) : null}
                    <div className={`photo-fallback w-full h-full flex flex-col items-center justify-center text-stone-300 dark:text-stone-600 ${Boolean(med.photo_url || med.image_url) ? 'hidden' : 'flex'}`}>
                      <ImageIcon className="w-6 h-6 stroke-1 text-stone-300 dark:text-stone-500" />
                      <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium mt-0.5">No photo</span>
                    </div>

                    {/* Floating status badge */}
                    <span className={`absolute top-2 right-2 px-2 py-0.5 text-[10px] font-bold rounded-full shadow-xs backdrop-blur-xs border ${
                      isExpired
                        ? 'bg-rose-50/95 text-rose-700 border-rose-200 dark:bg-rose-950/90 dark:text-rose-300 dark:border-rose-800'
                        : isExpiringSoon || isLow
                        ? 'bg-amber-50/95 text-amber-700 border-amber-200 dark:bg-amber-950/90 dark:text-amber-300 dark:border-amber-800'
                        : 'bg-emerald-50/95 text-emerald-700 border-emerald-200 dark:bg-emerald-950/90 dark:text-emerald-300 dark:border-emerald-800'
                    }`}>
                      {isExpired ? 'Expired' : isExpiringSoon ? `Exp in ${daysToExpiry}d` : isLow ? 'Low Stock' : 'Stocked'}
                    </span>
                  </div>

                  {/* Card Body Content */}
                  <div className="p-3 space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400 block truncate">
                      {med.category}
                    </span>

                    <h3 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 truncate" title={med.name}>
                      {med.name}
                    </h3>

                    {/* Stock Quantity */}
                    <div className="flex items-baseline justify-between gap-1 pt-0.5">
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm sm:text-base font-extrabold text-stone-900 dark:text-stone-100 font-mono">
                          {med.quantity}
                        </span>
                        <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                          {med.unit}
                        </span>
                        <span className="text-[10px] text-stone-400">
                          in cabinet
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-stone-500 font-semibold">
                        {stockPct}%
                      </span>
                    </div>

                    {/* Progress Meter */}
                    <div className="w-full h-1 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isExpired || isDepleted ? 'bg-rose-500' : isLow ? 'bg-amber-500' : 'bg-blue-600'
                        }`}
                        style={{ width: `${Math.max(5, stockPct)}%` }}
                      />
                    </div>

                    {/* Dual mini-stats */}
                    <div className="flex items-center justify-between text-[10px] text-stone-500 pt-1 border-t border-stone-100 dark:border-stone-800/80">
                      <div className="flex items-center gap-1 truncate">
                        <AlertTriangle className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                        <span className="text-stone-400">Min:</span>
                        <strong className="text-stone-700 dark:text-stone-300 font-mono">{med.min_threshold} {med.unit}</strong>
                      </div>
                      <div className="flex items-center gap-1 truncate">
                        <Clock className="w-2.5 h-2.5 text-stone-400 shrink-0" />
                        <span className="text-stone-400">Exp:</span>
                        <strong className={`font-medium ${isExpired ? 'text-rose-600' : isExpiringSoon ? 'text-amber-600' : 'text-stone-700 dark:text-stone-300'}`}>
                          {med.expiry_date}
                        </strong>
                      </div>
                    </div>

                    {/* Location Pin */}
                    <div className="flex items-center gap-1 text-[10px] text-stone-400 truncate">
                      <MapPin className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{med.storage_requirements || 'Vet Cabinet'}</span>
                      {med.batch_number && (
                        <span className="font-mono text-stone-400 ml-auto">#{med.batch_number}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom: Action buttons and Three Dots */}
                <div className="p-3 pt-0 flex items-center justify-between gap-1.5 border-t border-stone-100 dark:border-stone-800/80 mt-1">
                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                    <button
                      type="button"
                      id={`btn-med-restock-${med.id}`}
                      onClick={() => {
                        setRestockItem({ type: 'med', item: med });
                        setRestockCost(med.cost_per_unit ? String(med.cost_per_unit) : '');
                      }}
                      className="flex-1 py-1 px-1.5 text-[11px] font-semibold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
                    >
                      <ArrowUpRight className="w-3 h-3 text-emerald-600" />
                      <span>Restock</span>
                    </button>

                    <button
                      type="button"
                      id={`btn-med-administer-${med.id}`}
                      onClick={() => setUsageItem({ type: 'med', item: med })}
                      className="flex-1 py-1 px-1.5 text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
                    >
                      <Pill className="w-3 h-3" />
                      <span>Administer</span>
                    </button>
                  </div>

                  {/* Three-dots menu */}
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      id={`btn-med-menu-${med.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuId(openMenuId === med.id ? null : med.id);
                      }}
                      className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                      title="More options"
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>

                    {openMenuId === med.id && (
                      <div
                        className="absolute right-0 bottom-full mb-1 w-28 bg-white dark:bg-stone-800 rounded-xl shadow-lg border border-stone-200 dark:border-stone-700 py-1 z-30 animate-in fade-in zoom-in-95 duration-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            setEditingMed(med);
                            setIsAddMedOpen(true);
                          }}
                          className="w-full text-left px-2.5 py-1.5 text-xs text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3 text-stone-400" />
                          <span>Edit</span>
                        </button>
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setDeleteConfirmItem({
                                type: 'med',
                                id: med.id,
                                name: med.name,
                                unit: med.unit,
                              });
                            }}
                            className="w-full text-left px-2.5 py-1.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {filteredMeds.length === 0 && (
            <div className="col-span-full py-12 text-center bg-white dark:bg-stone-900 rounded-2xl border border-dashed border-stone-300 dark:border-stone-700">
              <Pill className="w-10 h-10 mx-auto text-stone-400" />
              <p className="mt-2 text-base font-semibold text-stone-700 dark:text-stone-300">
                No medication records found
              </p>
              <p className="text-sm text-stone-500">
                Track dewormers, antibiotics, CD/T vaccines, and antiseptic sprays.
              </p>
              <button
                onClick={() => setIsAddMedOpen(true)}
                className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl"
              >
                + Add Medication
              </button>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Alerts & Low-Stock Focus */}
      {activeTab === 'alerts' && (
        <div className="space-y-6">
          {totalAlertsCount === 0 ? (
            <div className="py-16 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-8 shadow-xs">
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-stone-900 dark:text-stone-100">
                All Farm Supplies are Adequately Stocked
              </h2>
              <p className="mt-1 text-sm text-stone-500 max-w-md mx-auto">
                No feed reserves or veterinary medicines are currently below their minimum safety thresholds or expiring within 60 days.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Low stock feeds */}
              {lowStockFeeds.length > 0 && (
                <div className="bg-white dark:bg-stone-900 rounded-2xl border border-amber-200 dark:border-amber-900/60 p-5 shadow-xs">
                  <div className="flex items-center gap-2 mb-4">
                    <AlertTriangle className="w-5 h-5 text-amber-600" />
                    <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                      Low Feed & Forage Reserves ({lowStockFeeds.length})
                    </h3>
                  </div>

                  <div className="divide-y divide-stone-100 dark:divide-stone-800">
                    {lowStockFeeds.map(feed => (
                      <div key={feed.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-stone-900 dark:text-stone-100">
                              {feed.name}
                            </span>
                            <span className="text-xs px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-600">
                              {feed.category}
                            </span>
                          </div>
                          <div className="mt-1 text-xs text-stone-500 flex items-center gap-3">
                            <span>Current: <strong className="text-amber-600">{feed.quantity} {feed.unit}</strong></span>
                            <span>Min Safe: {feed.min_threshold} {feed.unit}</span>
                            {feed.supplier && <span>Supplier: {feed.supplier}</span>}
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            setRestockItem({ type: 'feed', item: feed });
                            setRestockCost(feed.cost_per_unit ? String(feed.cost_per_unit) : '');
                          }}
                          className="self-start sm:self-center px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          <span>Restock Now</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Low stock meds */}
              {lowStockMeds.length > 0 && (
                <div className="bg-white dark:bg-stone-900 rounded-2xl border border-blue-200 dark:border-blue-900/60 p-5 shadow-xs">
                  <div className="flex items-center gap-2 mb-4">
                    <Pill className="w-5 h-5 text-blue-600" />
                    <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                      Low Veterinary Medication Stocks ({lowStockMeds.length})
                    </h3>
                  </div>

                  <div className="divide-y divide-stone-100 dark:divide-stone-800">
                    {lowStockMeds.map(med => (
                      <div key={med.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-stone-900 dark:text-stone-100">
                              {med.name}
                            </span>
                            <span className="text-xs px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-700">
                              {med.category}
                            </span>
                          </div>
                          <div className="mt-1 text-xs text-stone-500 flex items-center gap-3">
                            <span>Remaining: <strong className="text-rose-600">{med.quantity} {med.unit}</strong></span>
                            <span>Min Threshold: {med.min_threshold} {med.unit}</span>
                            <span>Expiry: {med.expiry_date}</span>
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            setRestockItem({ type: 'med', item: med });
                            setRestockCost(med.cost_per_unit ? String(med.cost_per_unit) : '');
                          }}
                          className="self-start sm:self-center px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          <span>Restock Cabinet</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Expiring meds */}
              {expiringMeds.length > 0 && (
                <div className="bg-white dark:bg-stone-900 rounded-2xl border border-[#E3E1D8] dark:border-[#33322E] p-5 shadow-none">
                  <div className="flex items-center gap-2 mb-4">
                    <Clock className="w-5 h-5 text-[#854F0B] dark:text-[#EF9F27]" />
                    <h3 className="text-base font-medium text-[#1F1F1D] dark:text-[#F1F0EA]">
                      Pharmaceuticals Expiring Soon ({expiringMeds.length})
                    </h3>
                  </div>

                  <div className="divide-y divide-stone-100 dark:divide-stone-800">
                    {expiringMeds.map(med => (
                      <div key={med.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <span className="font-medium text-[#1F1F1D] dark:text-[#F1F0EA]">
                            {med.name}
                          </span>
                          <p className="text-xs text-stone-500">
                            Expires on <strong className="text-[#854F0B] dark:text-[#EF9F27] font-medium">{med.expiry_date}</strong>. Batch: {med.batch_number || 'N/A'}. Quantity: {med.quantity} {med.unit}.
                          </p>
                        </div>
                        <span className="text-xs px-2.5 py-1 bg-[#FAEEDA] dark:bg-[#412402] text-[#854F0B] dark:text-[#EF9F27] border border-[#E3E1D8] dark:border-[#33322E] rounded-lg font-medium">
                          Use or Replace
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Feed Modal */}
      {isAddFeedOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-stone-900 w-full max-w-lg rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-stone-100 dark:border-stone-800">
              <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <Package className="w-5 h-5 text-emerald-600" />
                <span>{editingFeed ? 'Edit Feed Record' : 'Add Feed Stock'}</span>
              </h2>
              <button
                onClick={() => setIsAddFeedOpen(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFeed} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Feed / Forage Name *
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  defaultValue={editingFeed?.name || ''}
                  placeholder="e.g., Alfalfa Hay Bales, Dairy Goat Pellets 16%"
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Category *
                  </label>
                  <select
                    name="category"
                    required
                    defaultValue={editingFeed?.category || 'Fodder & Hay'}
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  >
                    <option value="Fodder & Hay">Fodder & Hay</option>
                    <option value="Concentrate">Concentrate</option>
                    <option value="Mineral & Salt">Mineral & Salt</option>
                    <option value="Silage">Silage</option>
                    <option value="Supplement">Supplement</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Unit of Measurement *
                  </label>
                  <select
                    name="unit"
                    required
                    defaultValue={editingFeed?.unit || 'bales'}
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  >
                    <option value="bales">bales</option>
                    <option value="bags">bags</option>
                    <option value="kg">kg</option>
                    <option value="tons">tons</option>
                    <option value="blocks">blocks</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Current Quantity *
                  </label>
                  <input
                    type="number"
                    name="quantity"
                    step="any"
                    required
                    defaultValue={editingFeed ? editingFeed.quantity : ''}
                    placeholder="e.g. 50"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Low-Stock Alert Level *
                  </label>
                  <input
                    type="number"
                    name="min_threshold"
                    step="any"
                    required
                    defaultValue={editingFeed ? editingFeed.min_threshold : ''}
                    placeholder="e.g. 10"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Cost per Unit ({currency})
                  </label>
                  <input
                    type="number"
                    name="cost_per_unit"
                    step="any"
                    defaultValue={editingFeed?.cost_per_unit || ''}
                    placeholder="e.g. 850"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Storage Location
                  </label>
                  <input
                    type="text"
                    name="storage_location"
                    defaultValue={editingFeed?.storage_location || ''}
                    placeholder="e.g. Barn Shed A, Silo 1"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Supplier (Select from Suppliers Module)
                </label>
                {suppliers && suppliers.length > 0 ? (
                  <select
                    name="supplier"
                    defaultValue={editingFeed?.supplier || ''}
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-medium focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">-- Choose Supplier from Suppliers Module --</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.name}>
                        {s.name} ({s.category}){s.location ? ` • ${s.location}` : ''}
                      </option>
                    ))}
                    {editingFeed?.supplier && !suppliers.some(s => s.name === editingFeed.supplier) && (
                      <option value={editingFeed.supplier}>{editingFeed.supplier} (Custom)</option>
                    )}
                  </select>
                ) : (
                  <div className="space-y-1">
                    <input
                      type="text"
                      name="supplier"
                      defaultValue={editingFeed?.supplier || ''}
                      placeholder="e.g. Unga Farm Care, Kenya Seed"
                      className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                    />
                    <p className="text-[11px] text-amber-600 dark:text-amber-400">
                      Tip: Register your vendors in the <strong>Suppliers</strong> module to select them from a dropdown here.
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Photo / Image URL (Optional)
                </label>
                <input
                  type="url"
                  name="photo_url"
                  defaultValue={editingFeed?.photo_url || editingFeed?.image_url || ''}
                  placeholder="https://example.com/feed-photo.jpg"
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Notes & Nutrient Specifications
                </label>
                <textarea
                  name="notes"
                  rows={2}
                  defaultValue={editingFeed?.notes || ''}
                  placeholder="e.g., 18% crude protein, fed twice daily to lactation group"
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                />
              </div>

              <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddFeedOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs"
                >
                  {editingFeed ? 'Update Feed' : 'Save Feed Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Medication Modal */}
      {isAddMedOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-stone-900 w-full max-w-lg rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-stone-100 dark:border-stone-800">
              <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <Pill className="w-5 h-5 text-blue-600" />
                <span>{editingMed ? 'Edit Medication Record' : 'Add Veterinary Medication'}</span>
              </h2>
              <button
                onClick={() => setIsAddMedOpen(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMed} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Medication Name *
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  defaultValue={editingMed?.name || ''}
                  placeholder="e.g., Albendazole 10%, Oxytetracycline 20%, CD/T Vaccine"
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Category *
                  </label>
                  <select
                    name="category"
                    required
                    defaultValue={editingMed?.category || 'Dewormer'}
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  >
                    <option value="Dewormer">Dewormer</option>
                    <option value="Antibiotic">Antibiotic</option>
                    <option value="Vaccine">Vaccine</option>
                    <option value="Vitamin & Mineral">Vitamin & Mineral</option>
                    <option value="Antiseptic">Antiseptic</option>
                    <option value="Pain Relief">Pain Relief</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Unit *
                  </label>
                  <select
                    name="unit"
                    required
                    defaultValue={editingMed?.unit || 'vials'}
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  >
                    <option value="vials">vials</option>
                    <option value="bottles">bottles</option>
                    <option value="ml">ml</option>
                    <option value="doses">doses</option>
                    <option value="tubes">tubes</option>
                    <option value="bolus">bolus</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Quantity Stocked *
                  </label>
                  <input
                    type="number"
                    name="quantity"
                    required
                    defaultValue={editingMed ? editingMed.quantity : ''}
                    placeholder="e.g. 10"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Low-Stock Alert Level *
                  </label>
                  <input
                    type="number"
                    name="min_threshold"
                    required
                    defaultValue={editingMed ? editingMed.min_threshold : ''}
                    placeholder="e.g. 2"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Expiry Date *
                  </label>
                  <input
                    type="date"
                    name="expiry_date"
                    required
                    defaultValue={editingMed?.expiry_date || '2027-06-30'}
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Batch Code
                  </label>
                  <input
                    type="text"
                    name="batch_number"
                    defaultValue={editingMed?.batch_number || ''}
                    placeholder="e.g. BATCH-2026-X"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Cost per Unit (Optional, {currency})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    name="cost_per_unit"
                    defaultValue={editingMed?.cost_per_unit || ''}
                    placeholder="e.g. 450"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Storage Requirement
                  </label>
                  <input
                    type="text"
                    name="storage_requirements"
                    defaultValue={editingMed?.storage_requirements || ''}
                    placeholder="e.g. Refrigerate 2-8°C, Cool Dark Cabinet"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Indications / Target Conditions
                </label>
                <input
                  type="text"
                  name="target_diseases"
                  defaultValue={editingMed?.target_diseases || ''}
                  placeholder="e.g. Barber pole worm, Pneumonia, Mastitis, Foot rot"
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Photo / Image URL (Optional)
                </label>
                <input
                  type="url"
                  name="photo_url"
                  defaultValue={editingMed?.photo_url || editingMed?.image_url || ''}
                  placeholder="https://example.com/medication-photo.jpg"
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                />
              </div>

              <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddMedOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-stone-600 dark:text-stone-400 hover:bg-stone-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-xs"
                >
                  {editingMed ? 'Update Medication' : 'Save Medication'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Usage / Administer Modal */}
      {usageItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-stone-900 w-full max-w-md rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <ArrowDownRight className="w-5 h-5 text-rose-500" />
                <span>Log {usageItem.type === 'feed' ? 'Feed Consumption' : 'Dose Administration'}</span>
              </h2>
              <button
                onClick={() => setUsageItem(null)}
                className="p-1 text-stone-400 hover:text-stone-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmUsage} className="mt-4 space-y-4">
              <p className="text-xs text-stone-500">
                Item: <strong className="text-stone-800 dark:text-stone-200">{usageItem.item.name}</strong>
                <br />
                Currently in stock: <strong>{usageItem.item.quantity} {usageItem.item.unit}</strong>
              </p>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Amount to Deduct ({usageItem.item.unit}) *
                  </label>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Max: {usageItem.item.quantity} {usageItem.item.unit}
                  </span>
                </div>
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  max={usageItem.item.quantity}
                  required
                  value={usageAmount}
                  onChange={e => setUsageAmount(Number(e.target.value))}
                  className={`w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border rounded-xl ${
                    usageAmount > usageItem.item.quantity
                      ? 'border-rose-500 text-rose-700 dark:text-rose-400 bg-rose-50/40 dark:bg-rose-950/20'
                      : 'border-stone-200 dark:border-stone-700'
                  }`}
                />
                {usageAmount > usageItem.item.quantity && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold mt-1">
                    Cannot exceed available stock of {usageItem.item.quantity} {usageItem.item.unit}
                  </p>
                )}
              </div>

              {usageItem.type === 'med' && (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Recipient Goat (Optional)
                  </label>
                  <select
                    value={usageGoatId}
                    onChange={e => setUsageGoatId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                  >
                    <option value="">-- General Herd Treatment --</option>
                    {goats.map(g => (
                      <option key={g.id} value={g.tag_number}>
                        {g.tag_number} ({g.name || g.breed})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Usage Notes / Purpose
                </label>
                <input
                  type="text"
                  value={usageNotes}
                  onChange={e => setUsageNotes(e.target.value)}
                  placeholder="e.g., Morning paddock feeding, deworming batch"
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                />
              </div>

              <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setUsageItem(null)}
                  className="px-4 py-2 text-xs font-medium text-stone-600 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={usageAmount <= 0 || usageAmount > usageItem.item.quantity}
                  className="px-5 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl shadow-xs cursor-pointer"
                >
                  Confirm & Deduct Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Restock Modal */}
      {restockItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-stone-900 w-full max-w-md rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <ArrowUpRight className="w-5 h-5 text-emerald-600" />
                <span>Restock {restockItem.item.name}</span>
              </h2>
              <button
                onClick={() => setRestockItem(null)}
                className="p-1 text-stone-400 hover:text-stone-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmRestock} className="mt-4 space-y-4">
              <p className="text-xs text-stone-500">
                Currently in stock: <strong>{restockItem.item.quantity} {restockItem.item.unit}</strong>
              </p>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Quantity to Add ({restockItem.item.unit}) *
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  required
                  value={restockAmount}
                  onChange={e => setRestockAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Cost per Unit ({currency}) — Auto-records Farm Expense
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={restockCost}
                  onChange={e => setRestockCost(e.target.value)}
                  placeholder={
                    restockItem.item.cost_per_unit
                      ? String(restockItem.item.cost_per_unit)
                      : restockItem.type === 'feed'
                      ? 'e.g. 850'
                      : 'e.g. 450'
                  }
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl"
                />
                {(() => {
                  const effective =
                    restockCost && !isNaN(Number(restockCost)) && Number(restockCost) > 0
                      ? Number(restockCost)
                      : restockItem.item.cost_per_unit && Number(restockItem.item.cost_per_unit) > 0
                      ? Number(restockItem.item.cost_per_unit)
                      : 0;
                  return effective > 0 ? (
                    <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                      Will add {formatCurrency(Math.round(restockAmount * effective))} to farm expenses ({restockItem.type === 'feed' ? 'Feed' : 'Vet & Medication'}).
                    </p>
                  ) : null;
                })()}
              </div>

              <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRestockItem(null)}
                  className="px-4 py-2 text-xs font-medium text-stone-600 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs"
                >
                  Confirm Restock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Item Confirmation Modal */}
      {deleteConfirmItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-stone-900 w-full max-w-sm rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xl p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-center text-stone-900 dark:text-stone-100">
              Delete Record?
            </h3>
            <p className="mt-2 text-xs text-center text-stone-500 dark:text-stone-400">
              Are you sure you want to delete this record? This action cannot be undone.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmItem(null)}
                className="flex-1 px-4 py-2 text-xs font-medium bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                id="btn-confirm-delete-item"
                onClick={async () => {
                  const item = deleteConfirmItem;
                  setDeleteConfirmItem(null);
                  if (!item) return;
                  await runWithLoading(
                    async () => {
                      if (item.type === 'feed') {
                        await deleteFeed(item.id);
                      } else {
                        await deleteMedication(item.id);
                      }
                    },
                    `Deleting ${item.name}...`,
                    'Removing inventory record from database'
                  );
                  showToast(`Deleted ${item.name} from inventory`, 'info');
                }}
                className="flex-1 px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Fodder Modal */}
      {isAddFodderOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-stone-900 w-full max-w-lg rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xl p-6 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  <Wheat className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                    {editingFodder ? 'Edit Forage Resource' : 'Add Forage / Fodder Resource'}
                  </h2>
                  <p className="text-xs text-stone-500">
                    Vegetative nutrition & farm forage crops
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAddFodderOpen(false);
                  setEditingFodder(null);
                }}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFodder} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Forage Variety / Resource Name *
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  defaultValue={editingFodder?.name || ''}
                  placeholder="e.g., Super Napier Grass (Pakchong 1), Boma Rhodes Bales, Maize Silage"
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-[#0F6E56] text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Forage Type *
                  </label>
                  <select
                    name="fodder_type"
                    required
                    defaultValue={editingFodder?.fodder_type || 'Napier'}
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                  >
                    <option value="Napier">Napier</option>
                    <option value="Fresh grass">Fresh grass</option>
                    <option value="Hay">Hay</option>
                    <option value="Lucerne">Lucerne</option>
                    <option value="Rhodes grass">Rhodes grass</option>
                    <option value="Maize fodder">Maize fodder</option>
                    <option value="Silage">Silage</option>
                    <option value="Crop residues">Crop residues</option>
                    <option value="Tree fodder">Tree fodder</option>
                    <option value="Other Forage">Other Forage</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Growth / Lifecycle Stage *
                  </label>
                  <select
                    name="growth_stage"
                    required
                    defaultValue={editingFodder?.growth_stage || 'Harvested & Stored'}
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                  >
                    <option value="Growing / Vegetative">Growing / Vegetative</option>
                    <option value="Ready for Harvest">Ready for Harvest</option>
                    <option value="Regrowing / Stubble">Regrowing / Stubble</option>
                    <option value="Harvested & Stored">Harvested & Stored</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Plot / Field Source
                  </label>
                  <input
                    type="text"
                    name="plot_source"
                    defaultValue={editingFodder?.plot_source || editingFodder?.field_source || ''}
                    placeholder="e.g. Plot A - River Paddock"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Cultivation Acres
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    name="plot_acres"
                    defaultValue={editingFodder?.plot_acres || ''}
                    placeholder="e.g. 2.5"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Available Quantity *
                  </label>
                  <input
                    type="number"
                    name="quantity"
                    step="any"
                    required
                    defaultValue={editingFodder ? editingFodder.quantity : ''}
                    placeholder="e.g. 450"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Unit *
                  </label>
                  <select
                    name="unit"
                    required
                    defaultValue={editingFodder?.unit || 'kg'}
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                  >
                    <option value="kg">kg</option>
                    <option value="bales">bales</option>
                    <option value="bundles">bundles</option>
                    <option value="tonnes">tonnes</option>
                    <option value="bags">bags</option>
                    <option value="sacks">sacks</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Min Threshold *
                  </label>
                  <input
                    type="number"
                    name="min_threshold"
                    step="any"
                    required
                    defaultValue={editingFodder ? editingFodder.min_threshold : 100}
                    placeholder="e.g. 100"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Cumulative Harvested
                  </label>
                  <input
                    type="number"
                    name="total_produced"
                    step="any"
                    defaultValue={editingFodder?.total_produced || editingFodder?.quantity || ''}
                    placeholder="e.g. 1200"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Cumulative Fed to Animals
                  </label>
                  <input
                    type="number"
                    name="total_used"
                    step="any"
                    defaultValue={editingFodder?.total_used || 0}
                    placeholder="e.g. 750"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Storage Location
                  </label>
                  <input
                    type="text"
                    name="storage_location"
                    defaultValue={editingFodder?.storage_location || ''}
                    placeholder="e.g. Green Chop Shed, Hay Barn Bay 1"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Dry Matter % (DM)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="5"
                    max="100"
                    name="dry_matter_percentage"
                    defaultValue={editingFodder?.dry_matter_percentage || ''}
                    placeholder="e.g. 22% fresh / 88% hay"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Valuation per Unit ({currency})
                  </label>
                  <input
                    type="number"
                    step="any"
                    name="cost_per_unit"
                    defaultValue={editingFodder?.cost_per_unit || ''}
                    placeholder="e.g. 5"
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Last Cut / Harvest Date
                  </label>
                  <input
                    type="date"
                    name="harvest_date"
                    defaultValue={editingFodder?.harvest_date || new Date().toISOString().split('T')[0]}
                    className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Photo / Image URL (Optional)
                </label>
                <input
                  type="url"
                  name="photo_url"
                  defaultValue={editingFodder?.photo_url || editingFodder?.image_url || ''}
                  placeholder="https://example.com/fodder-plot.jpg"
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Agronomic Notes & Feeding Guidelines
                </label>
                <textarea
                  name="notes"
                  rows={2}
                  defaultValue={editingFodder?.notes || ''}
                  placeholder="e.g., Wilt before chopping to reduce moisture, fed alongside high-protein legumes."
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddFodderOpen(false);
                    setEditingFodder(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-[#0F6E56] hover:bg-[#085041] text-white rounded-xl shadow-xs cursor-pointer"
                >
                  {editingFodder ? 'Update Forage Resource' : 'Save Forage Resource'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Harvest Fodder Modal */}
      {harvestFodderItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-stone-900 w-full max-w-md rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xl p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 flex items-center justify-center">
                  <Scissors className="w-4 h-4" />
                </div>
                <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Log Forage Harvest
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setHarvestFodderItem(null)}
                className="p-1 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmHarvestFodder} className="mt-4 space-y-4">
              <div className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 text-xs">
                <div className="font-bold text-stone-900 dark:text-stone-100">
                  {harvestFodderItem.name}
                </div>
                <div className="text-stone-500 mt-0.5 flex items-center gap-2">
                  <span>Type: <strong className="text-stone-700 dark:text-stone-300">{harvestFodderItem.fodder_type}</strong></span>
                  <span>·</span>
                  <span>Currently Available: <strong className="text-emerald-700 dark:text-emerald-400 font-mono">{harvestFodderItem.quantity} {harvestFodderItem.unit}</strong></span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Select Forage to Harvest
                </label>
                <select
                  value={harvestFodderItem.id}
                  onChange={e => {
                    const found = fodder.find(f => f.id === e.target.value);
                    if (found) setHarvestFodderItem(found);
                  }}
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                >
                  {fodder.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.fodder_type} - {f.quantity} {f.unit} available)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Quantity Harvested ({harvestFodderItem.unit}) *
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  required
                  value={fodderHarvestAmount}
                  onChange={e => setFodderHarvestAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl font-mono text-stone-900 dark:text-stone-100 font-bold"
                />
                <p className="mt-1 text-[11px] text-stone-500">
                  This quantity will be added into available stock and cumulative harvested production.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Harvest Notes / Cutting Plot
                </label>
                <input
                  type="text"
                  value={fodderActionNotes}
                  onChange={e => setFodderActionNotes(e.target.value)}
                  placeholder={`e.g. Cut from ${harvestFodderItem.plot_source || 'field'}, chaffed fresh`}
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setHarvestFodderItem(null)}
                  className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-xs cursor-pointer"
                >
                  Confirm Harvest
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Feed Animals Modal */}
      {feedFodderItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-stone-900 w-full max-w-md rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xl p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  <Sprout className="w-4 h-4" />
                </div>
                <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Feed Forage to Animals
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setFeedFodderItem(null)}
                className="p-1 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmFeedFodder} className="mt-4 space-y-4">
              <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40 text-xs">
                <div className="font-bold text-stone-900 dark:text-stone-100">
                  {feedFodderItem.name}
                </div>
                <div className="text-stone-500 mt-0.5 flex items-center gap-2">
                  <span>Type: <strong className="text-stone-700 dark:text-stone-300">{feedFodderItem.fodder_type}</strong></span>
                  <span>·</span>
                  <span>Available in Store: <strong className="text-emerald-700 dark:text-emerald-400 font-mono">{feedFodderItem.quantity} {feedFodderItem.unit}</strong></span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Select Forage Resource
                </label>
                <select
                  value={feedFodderItem.id}
                  onChange={e => {
                    const found = fodder.find(f => f.id === e.target.value);
                    if (found) {
                      setFeedFodderItem(found);
                      setFodderFeedAmount(Math.min(found.quantity, 20));
                    }
                  }}
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                >
                  {fodder.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.quantity} {f.unit} in store)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Amount to Feed ({feedFodderItem.unit}) *
                  </label>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Available: {feedFodderItem.quantity} {feedFodderItem.unit}
                  </span>
                </div>
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  max={feedFodderItem.quantity}
                  required
                  value={fodderFeedAmount}
                  onChange={e => setFodderFeedAmount(Number(e.target.value))}
                  className={`w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border rounded-xl font-mono text-stone-900 dark:text-stone-100 font-bold ${
                    fodderFeedAmount > feedFodderItem.quantity
                      ? 'border-rose-500 text-rose-700 dark:text-rose-400 bg-rose-50/40 dark:bg-rose-950/20'
                      : 'border-stone-200 dark:border-stone-700'
                  }`}
                />
                {fodderFeedAmount > feedFodderItem.quantity ? (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold mt-1">
                    Cannot exceed available stockpile of {feedFodderItem.quantity} {feedFodderItem.unit}
                  </p>
                ) : (
                  <div className="flex justify-between items-center text-[11px] text-stone-500 mt-1">
                    <span>Remaining after feeding:</span>
                    <span className="font-mono font-bold text-stone-700 dark:text-stone-300">
                      {Math.max(0, feedFodderItem.quantity - fodderFeedAmount)} {feedFodderItem.unit}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Target Goat Group *
                </label>
                <select
                  value={fodderFeedGroup}
                  onChange={e => setFodderFeedGroup(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                >
                  <option value="Milking Does">Milking Does</option>
                  <option value="Pregnant & Dry Does">Pregnant & Dry Does</option>
                  <option value="Breeding Bucks">Breeding Bucks</option>
                  <option value="Nursery & Weaned Kids">Nursery & Weaned Kids</option>
                  <option value="Sick / Quarantine Pen">Sick / Quarantine Pen</option>
                  <option value="Entire Herd">Entire Herd</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Feeding Notes
                </label>
                <input
                  type="text"
                  value={fodderActionNotes}
                  onChange={e => setFodderActionNotes(e.target.value)}
                  placeholder="e.g. Afternoon feed, mixed with dry hay"
                  className="w-full px-3 py-2 text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFeedFodderItem(null)}
                  className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={fodderFeedAmount <= 0 || fodderFeedAmount > feedFodderItem.quantity}
                  className="px-5 py-2 text-xs font-bold bg-[#0F6E56] hover:bg-[#085041] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl shadow-xs cursor-pointer"
                >
                  Confirm & Deduct Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Fodder Confirmation Modal */}
      {deleteConfirmFodder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-stone-900 w-full max-w-sm rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xl p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-center text-stone-900 dark:text-stone-100">
              Delete Record?
            </h3>
            <p className="mt-2 text-xs text-center text-stone-500 dark:text-stone-400">
              Are you sure you want to delete this record? This action cannot be undone.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmFodder(null)}
                className="flex-1 px-4 py-2 text-xs font-medium bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                id="btn-confirm-delete-fodder"
                onClick={async () => {
                  const target = deleteConfirmFodder;
                  setDeleteConfirmFodder(null);
                  await runWithLoading(
                    () => deleteFodder(target.id),
                    `Deleting forage ${target.name}...`,
                    'Removing forage plot from farm records'
                  );
                }}
                className="flex-1 px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}


      </>
      )}

      {/* Machinery Modal */}
      <AddEditMachineryModal
        isOpen={isAddMachineryOpen}
        item={editingMachinery}
        onClose={() => {
          setIsAddMachineryOpen(false);
          setEditingMachinery(null);
        }}
        onSave={async (data) => {
          if (editingMachinery) {
            await runWithLoading(
              () => updateMachinery(editingMachinery.id, data),
              `Updating equipment: ${data.name}...`,
              'Saving equipment modifications and maintenance logs'
            );
            showToast(`Updated equipment: ${data.name}`, 'success');
          } else {
            await runWithLoading(
              () => addMachinery(data),
              `Adding equipment: ${data.name}...`,
              'Registering machinery asset to equipment inventory'
            );
            showToast(`Added equipment: ${data.name}`, 'success');
          }
        }}
      />

      {/* Farm Input Modal */}
      <AddEditFarmInputModal
        isOpen={isAddFarmInputOpen}
        item={editingFarmInput}
        onClose={() => {
          setIsAddFarmInputOpen(false);
          setEditingFarmInput(null);
        }}
        onSave={async (data) => {
          if (editingFarmInput) {
            await runWithLoading(
              () => updateFarmInput(editingFarmInput.id, data),
              `Updating input: ${data.name}...`,
              'Updating farm supply catalogue and stock units'
            );
            showToast(`Updated input: ${data.name}`, 'success');
          } else {
            await runWithLoading(
              () => addFarmInput(data),
              `Adding input: ${data.name}...`,
              'Registering farm input supplies to inventory'
            );
            showToast(`Added input: ${data.name}`, 'success');
          }
        }}
      />

      {/* Use / Restock Farm Input Modal */}
      <UseRestockFarmInputModal
        isOpen={Boolean(farmInputUsageModal)}
        item={farmInputUsageModal?.item || null}
        mode={farmInputUsageModal?.mode || 'use'}
        onClose={() => setFarmInputUsageModal(null)}
        onConfirm={async (amount, notes, cost) => {
          if (!farmInputUsageModal) return;
          const { item, mode } = farmInputUsageModal;
          if (mode === 'use') {
            if (amount > item.quantity) {
              showToast(
                `Cannot exceed available stock (${item.quantity} ${item.unit}). Requested: ${amount}`,
                'error'
              );
              return;
            }
            const newQty = Math.max(0, item.quantity - amount);
            await runWithLoading(
              () => updateFarmInput(item.id, {
                quantity: newQty,
                notes: notes ? `${notes}` : item.notes,
              }),
              `Recording usage of ${item.name}...`,
              'Updating farm supplies and inventory ledger'
            );
            showToast(`Deducted ${amount} ${item.unit} from ${item.name}`, 'success');
          } else {
            const effectiveCost =
              cost !== undefined && cost !== null && !isNaN(cost) && cost > 0
                ? cost
                : item.cost_per_unit && item.cost_per_unit > 0
                ? item.cost_per_unit
                : 0;

            await runWithLoading(
              () => restockFarmInput(item.id, amount, cost, notes),
              `Restocking ${item.name}...`,
              'Updating stock levels and automatically recording farm input expense'
            );

            showToast(
              `Restocked ${amount} ${item.unit} of ${item.name}${
                effectiveCost > 0
                  ? ` (Added ${formatCurrency(Math.round(amount * effectiveCost))} to Farm Expenses)`
                  : ''
              }`,
              'success'
            );
          }
        }}
      />



      {/* Batch Delete Confirmation Modal */}
      <BatchDeleteConfirmModal
        isOpen={Boolean(batchDeleteModal)}
        count={batchDeleteModal?.count || 0}
        itemTypeLabel={batchDeleteModal?.label || 'Items'}
        onClose={() => setBatchDeleteModal(null)}
        onConfirm={async () => {
          if (batchDeleteModal) {
            await batchDeleteModal.onConfirm();
          }
        }}
      />
    </div>
  );
};
