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
import { exportBrandedSectionPDF } from '../utils/pdfExport';
import { downloadBrandedExcel } from '../utils/excelExport';
import { OwnerExportMenu } from '../components/OwnerExportMenu';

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
    user,
    farmName,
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

  // Dynamic Medication Categories
  const medicationCategories = useMemo(() => {
    const defaultCats = [
      'Dewormer',
      'Antibiotic',
      'Vaccine',
      'Vitamin & Mineral',
      'Antiseptic',
      'Pain Relief',
      'Tick & Parasite Control (dips, sprays, pour-ons)',
      'Reproductive & Hormonal',
      'Syringes & Medical Supplies',
      'Other',
    ];
    const itemCats = medications.map(m => m.category).filter(Boolean);
    return Array.from(new Set([...defaultCats, ...itemCats]));
  }, [medications]);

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
    <div className="w-full px-3.5 sm:px-5 lg:px-6 py-4 sm:py-6 space-y-6">
      {/* Back to Stock Overview button when viewing a specific module */}
      {activeTab !== 'overview' && (
        <div className="flex items-center justify-between pb-1">
          <button
            type="button"
            id="btn-back-to-stock-overview"
            onClick={() => handleTabChange('overview')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-stone-100 dark:bg-[#131F1A] dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 border border-stone-200/85 dark:border-stone-700 text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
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
                {activeTab === 'feeds' && 'Feeding & Supplements'}
                {activeTab === 'fodder' && 'Fodder Management'}
                {activeTab === 'meds' && 'Medical Inventory'}
                {activeTab === 'alerts' && 'Low-Stock & Expiry Alerts'}
              </h2>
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
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-white text-emerald-700 dark:text-emerald-300'
                            : 'border-white dark:border-stone-800 bg-white dark:bg-[#131F1A] text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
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
                    <span>Add Forage</span>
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0e382c] hover:bg-[#0B6B50] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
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
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-white text-emerald-700 dark:text-emerald-300'
                            : 'border-white dark:border-stone-800 bg-white dark:bg-[#131F1A] text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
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
                          className="px-2.5 py-2 text-xs font-medium rounded-xl border border-white dark:border-stone-800 bg-white dark:bg-[#131F1A] text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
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
                    <span>Add Feed</span>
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

              <OwnerExportMenu
                onExportPDF={async () => {
                  const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                  const commonInfo = {
                    orientation: 'landscape' as const,
                    farmName: resolvedFarmName,
                    userEmail: user?.email || 'farmlula7@gmail.com',
                    farmLocation: user?.location || 'Sidindi, Kenya',
                    farmLogo: user?.logo_url,
                  };

                  if (activeTab === 'feeds') {
                    if (filteredFeeds.length === 0) {
                      showToast('No feed stock records match the current filter.', 'info');
                      return;
                    }
                    const totalVal = filteredFeeds.reduce((s, f) => s + Number(f.quantity) * Number(f.cost_per_unit || 0), 0);
                    const ok = await exportBrandedSectionPDF({
                      ...commonInfo,
                      title: 'FEEDS & SUPPLEMENTS',
                      subtitle: `${filteredFeeds.length} feed ration(s)`,
                      filename: 'feeds_supplements_inventory',
                      sections: [
                        {
                          headers: ['NO', 'FEED NAME', 'CATEGORY', 'QTY', 'MIN THRESHOLD', 'STATUS', 'BATCH #', 'SUPPLIER', 'STORAGE', `VALUE (${currency})`],
                          rows: filteredFeeds.map((f, idx) => [
                            idx + 1,
                            f.name,
                            f.category,
                            `${f.quantity} ${f.unit}`,
                            `${f.min_threshold} ${f.unit}`,
                            f.quantity <= f.min_threshold ? 'Low Stock' : 'In Stock',
                            f.batch_number || '—',
                            f.supplier || '—',
                            f.storage_location || '—',
                            (Number(f.quantity) * Number(f.cost_per_unit || 0)).toLocaleString(),
                          ]),
                          statusColumnIndexes: [5],
                          rightAlignColumnIndexes: [9],
                          totalsRow: [
                            { content: 'TOTAL FEED VALUE', colSpan: 9, styles: { halign: 'right', fontStyle: 'bold' } },
                            { content: `${currency} ${totalVal.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } },
                          ],
                        },
                      ],
                    });
                    if (ok) showToast(`Exported ${filteredFeeds.length} feed records to PDF.`, 'success');
                  } else if (activeTab === 'fodder') {
                    if (filteredFodder.length === 0) {
                      showToast('No fodder records match the current filter.', 'info');
                      return;
                    }
                    const totalVal = filteredFodder.reduce((s, f) => s + Number(f.quantity) * Number(f.cost_per_unit || 0), 0);
                    const ok = await exportBrandedSectionPDF({
                      ...commonInfo,
                      title: 'FODDER & FORAGE MANAGEMENT',
                      subtitle: `${filteredFodder.length} forage lot(s)`,
                      filename: 'fodder_forage_inventory',
                      sections: [
                        {
                          headers: ['NO', 'FORAGE NAME', 'FODDER TYPE', 'GROWTH STAGE', 'AVAILABLE', 'PRODUCED', 'FED TO DATE', 'PLOT / FIELD', 'STORAGE', `VALUE (${currency})`],
                          rows: filteredFodder.map((f, idx) => [
                            idx + 1,
                            f.name,
                            f.fodder_type,
                            f.growth_stage || '—',
                            `${f.quantity} ${f.unit}`,
                            `${f.total_produced || f.quantity} ${f.unit}`,
                            `${f.total_used || 0} ${f.unit}`,
                            f.plot_source || f.field_source || '—',
                            f.storage_location || '—',
                            (Number(f.quantity) * Number(f.cost_per_unit || 0)).toLocaleString(),
                          ]),
                          rightAlignColumnIndexes: [9],
                          totalsRow: [
                            { content: 'TOTAL FODDER VALUE', colSpan: 9, styles: { halign: 'right', fontStyle: 'bold' } },
                            { content: `${currency} ${totalVal.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } },
                          ],
                        },
                      ],
                    });
                    if (ok) showToast(`Exported ${filteredFodder.length} fodder records to PDF.`, 'success');
                  } else if (activeTab === 'meds') {
                    if (filteredMeds.length === 0) {
                      showToast('No medication records match the current filter.', 'info');
                      return;
                    }
                    const totalVal = filteredMeds.reduce((s, m) => s + Number(m.quantity) * Number(m.cost_per_unit || 0), 0);
                    const ok = await exportBrandedSectionPDF({
                      ...commonInfo,
                      title: 'MEDICAL INVENTORY',
                      subtitle: `${filteredMeds.length} veterinary item(s)`,
                      filename: 'medical_inventory_registry',
                      sections: [
                        {
                          headers: ['NO', 'MEDICATION', 'CATEGORY', 'STOCK QTY', 'MIN', 'STATUS', 'BATCH #', 'EXPIRY DATE', 'WITHDRAWAL', `VALUE (${currency})`],
                          rows: filteredMeds.map((m, idx) => {
                            const isExp = m.expiry_date && m.expiry_date <= todayStr;
                            const statusStr = isExp ? 'Expired' : m.quantity <= m.min_threshold ? 'Low Stock' : 'In Stock';
                            return [
                              idx + 1,
                              m.name,
                              m.category,
                              `${m.quantity} ${m.unit}`,
                              m.min_threshold,
                              statusStr,
                              m.batch_number || '—',
                              m.expiry_date || '—',
                              m.withdrawal_period_days != null ? `${m.withdrawal_period_days}d` : '—',
                              (Number(m.quantity) * Number(m.cost_per_unit || 0)).toLocaleString(),
                            ];
                          }),
                          statusColumnIndexes: [5],
                          centerAlignColumnIndexes: [0, 7, 8],
                          rightAlignColumnIndexes: [4, 9],
                          totalsRow: [
                            { content: 'TOTAL MEDICAL STOCK VALUE', colSpan: 9, styles: { halign: 'right', fontStyle: 'bold' } },
                            { content: `${currency} ${totalVal.toLocaleString()}`, styles: { halign: 'right', fontStyle: 'bold' } },
                          ],
                        },
                      ],
                    });
                    if (ok) showToast(`Exported ${filteredMeds.length} medical inventory items to PDF.`, 'success');
                  } else if (activeTab === 'alerts') {
                    if (totalAlertsCount === 0) {
                      showToast('No low-stock or expiry alerts to export.', 'info');
                      return;
                    }
                    const lowStockRows = [
                      ...lowStockFeeds.map((f, idx) => [
                        idx + 1,
                        'Feed',
                        f.name,
                        `${f.quantity} ${f.unit}`,
                        `${f.min_threshold} ${f.unit}`,
                        'Low Stock',
                        f.supplier || '—',
                      ]),
                      ...lowStockMeds.map((m, idx) => [
                        lowStockFeeds.length + idx + 1,
                        'Medication',
                        m.name,
                        `${m.quantity} ${m.unit}`,
                        `${m.min_threshold} ${m.unit}`,
                        'Low Stock',
                        m.supplier || '—',
                      ]),
                    ];
                    const ok = await exportBrandedSectionPDF({
                      ...commonInfo,
                      title: 'LOW-STOCK & EXPIRY ALERTS',
                      subtitle: `${totalAlertsCount} active inventory alert(s)`,
                      filename: 'inventory_stock_expiry_alerts',
                      sections: [
                        {
                          sectionTitle: 'LOW STOCK ITEMS',
                          headers: ['NO', 'TYPE', 'ITEM NAME', 'CURRENT QTY', 'MIN THRESHOLD', 'ALERT STATUS', 'SUPPLIER'],
                          rows: lowStockRows,
                          statusColumnIndexes: [5],
                        },
                        {
                          sectionTitle: 'EXPIRING / EXPIRED MEDICATIONS (WITHIN 60 DAYS)',
                          headers: ['NO', 'MEDICATION', 'CATEGORY', 'STOCK QTY', 'BATCH #', 'EXPIRY DATE', 'STATUS'],
                          rows: expiringMeds.map((m, idx) => [
                            idx + 1,
                            m.name,
                            m.category,
                            `${m.quantity} ${m.unit}`,
                            m.batch_number || '—',
                            m.expiry_date || '—',
                            m.expiry_date && m.expiry_date <= todayStr ? 'Expired' : 'Expiring Soon',
                          ]),
                          statusColumnIndexes: [6],
                          centerAlignColumnIndexes: [0, 5],
                        },
                      ],
                    });
                    if (ok) showToast(`Exported ${totalAlertsCount} inventory alerts to PDF.`, 'success');
                  }
                }}
                onExportExcel={async () => {
                  const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';

                  if (activeTab === 'feeds') {
                    if (filteredFeeds.length === 0) {
                      showToast('No feed stock records match the current filter.', 'info');
                      return;
                    }
                    const totalVal = filteredFeeds.reduce((s, f) => s + Number(f.quantity) * Number(f.cost_per_unit || 0), 0);
                    const ok = await downloadBrandedExcel({
                      farmName: resolvedFarmName,
                      filename: 'feeds_supplements_inventory',
                      sheets: [
                        {
                          sheetName: 'Feeds & Supplements',
                          title: 'Feeds & Supplements Inventory',
                          columns: [
                            { header: 'No', width: 7, align: 'center' },
                            { header: 'Feed Name', width: 26, align: 'left', bold: true },
                            { header: 'Category', width: 18, align: 'left' },
                            { header: 'Quantity', width: 12, align: 'right', numFmt: '#,##0.##' },
                            { header: 'Unit', width: 10, align: 'center' },
                            { header: 'Min Threshold', width: 14, align: 'right' },
                            { header: 'Status', width: 14, align: 'left', statusStyled: true },
                            { header: 'Batch #', width: 14, align: 'left' },
                            { header: 'Expiry Date', width: 14, align: 'center' },
                            { header: 'Supplier', width: 20, align: 'left' },
                            { header: 'Storage Location', width: 20, align: 'left' },
                            { header: `Unit Cost (${currency})`, width: 15, align: 'right', numFmt: '#,##0' },
                            { header: `Total Value (${currency})`, width: 18, align: 'right', numFmt: '#,##0', bold: true },
                          ],
                          rows: filteredFeeds.map((f, idx) => [
                            idx + 1,
                            f.name,
                            f.category,
                            Number(f.quantity) || 0,
                            f.unit,
                            Number(f.min_threshold) || 0,
                            f.quantity <= f.min_threshold ? 'Low Stock' : 'In Stock',
                            f.batch_number || '—',
                            f.expiry_date || '—',
                            f.supplier || '—',
                            f.storage_location || '—',
                            Number(f.cost_per_unit || 0),
                            Number(f.quantity) * Number(f.cost_per_unit || 0),
                          ]),
                          totalsRow: [
                            { colIndex: 1, colEndIndex: 12, value: 'TOTAL FEED VALUE', align: 'right' },
                            { colIndex: 13, value: totalVal, align: 'right', numFmt: '#,##0' },
                          ],
                        },
                      ],
                    });
                    if (ok) showToast(`Exported ${filteredFeeds.length} feed records to Excel (.xlsx).`, 'success');
                  } else if (activeTab === 'fodder') {
                    if (filteredFodder.length === 0) {
                      showToast('No fodder records match the current filter.', 'info');
                      return;
                    }
                    const totalVal = filteredFodder.reduce((s, f) => s + Number(f.quantity) * Number(f.cost_per_unit || 0), 0);
                    const ok = await downloadBrandedExcel({
                      farmName: resolvedFarmName,
                      filename: 'fodder_forage_inventory',
                      sheets: [
                        {
                          sheetName: 'Fodder Management',
                          title: 'Fodder & Forage Inventory',
                          columns: [
                            { header: 'No', width: 7, align: 'center' },
                            { header: 'Forage Name', width: 26, align: 'left', bold: true },
                            { header: 'Fodder Type', width: 18, align: 'left' },
                            { header: 'Growth Stage', width: 20, align: 'left' },
                            { header: 'Available Qty', width: 14, align: 'right', numFmt: '#,##0.##' },
                            { header: 'Unit', width: 10, align: 'center' },
                            { header: 'Total Produced', width: 15, align: 'right', numFmt: '#,##0.##' },
                            { header: 'Total Fed', width: 13, align: 'right', numFmt: '#,##0.##' },
                            { header: 'Plot / Field', width: 18, align: 'left' },
                            { header: 'Storage Location', width: 20, align: 'left' },
                            { header: `Est. Value (${currency})`, width: 18, align: 'right', numFmt: '#,##0', bold: true },
                          ],
                          rows: filteredFodder.map((f, idx) => [
                            idx + 1,
                            f.name,
                            f.fodder_type,
                            f.growth_stage || '—',
                            Number(f.quantity) || 0,
                            f.unit,
                            Number(f.total_produced || f.quantity || 0),
                            Number(f.total_used || 0),
                            f.plot_source || f.field_source || '—',
                            f.storage_location || '—',
                            Number(f.quantity) * Number(f.cost_per_unit || 0),
                          ]),
                          totalsRow: [
                            { colIndex: 1, colEndIndex: 10, value: 'TOTAL FODDER VALUE', align: 'right' },
                            { colIndex: 11, value: totalVal, align: 'right', numFmt: '#,##0' },
                          ],
                        },
                      ],
                    });
                    if (ok) showToast(`Exported ${filteredFodder.length} fodder records to Excel (.xlsx).`, 'success');
                  } else if (activeTab === 'meds') {
                    if (filteredMeds.length === 0) {
                      showToast('No medication records match the current filter.', 'info');
                      return;
                    }
                    const totalVal = filteredMeds.reduce((s, m) => s + Number(m.quantity) * Number(m.cost_per_unit || 0), 0);
                    const ok = await downloadBrandedExcel({
                      farmName: resolvedFarmName,
                      filename: 'medical_inventory_registry',
                      sheets: [
                        {
                          sheetName: 'Medical Inventory',
                          title: 'Medical & Veterinary Inventory',
                          columns: [
                            { header: 'No', width: 7, align: 'center' },
                            { header: 'Medication Name', width: 26, align: 'left', bold: true },
                            { header: 'Category', width: 22, align: 'left' },
                            { header: 'Stock Qty', width: 12, align: 'right', numFmt: '#,##0.##' },
                            { header: 'Unit', width: 10, align: 'center' },
                            { header: 'Min Threshold', width: 14, align: 'right' },
                            { header: 'Status', width: 14, align: 'left', statusStyled: true },
                            { header: 'Batch #', width: 15, align: 'left' },
                            { header: 'Expiry Date', width: 14, align: 'center' },
                            { header: 'Withdrawal (Days)', width: 16, align: 'center' },
                            { header: 'Target Diseases', width: 24, align: 'left' },
                            { header: `Unit Cost (${currency})`, width: 15, align: 'right', numFmt: '#,##0' },
                            { header: `Total Value (${currency})`, width: 18, align: 'right', numFmt: '#,##0', bold: true },
                          ],
                          rows: filteredMeds.map((m, idx) => {
                            const isExp = m.expiry_date && m.expiry_date <= todayStr;
                            const statusStr = isExp ? 'Expired' : m.quantity <= m.min_threshold ? 'Low Stock' : 'In Stock';
                            return [
                              idx + 1,
                              m.name,
                              m.category,
                              Number(m.quantity) || 0,
                              m.unit,
                              Number(m.min_threshold) || 0,
                              statusStr,
                              m.batch_number || '—',
                              m.expiry_date || '—',
                              m.withdrawal_period_days != null ? m.withdrawal_period_days : '—',
                              m.target_diseases || '—',
                              Number(m.cost_per_unit || 0),
                              Number(m.quantity) * Number(m.cost_per_unit || 0),
                            ];
                          }),
                          totalsRow: [
                            { colIndex: 1, colEndIndex: 12, value: 'TOTAL MEDICAL STOCK VALUE', align: 'right' },
                            { colIndex: 13, value: totalVal, align: 'right', numFmt: '#,##0' },
                          ],
                        },
                      ],
                    });
                    if (ok) showToast(`Exported ${filteredMeds.length} medical inventory items to Excel (.xlsx).`, 'success');
                  } else if (activeTab === 'alerts') {
                    if (totalAlertsCount === 0) {
                      showToast('No low-stock or expiry alerts to export.', 'info');
                      return;
                    }
                    const lowStockRows = [
                      ...lowStockFeeds.map((f, idx) => [
                        idx + 1,
                        'Feed',
                        f.name,
                        Number(f.quantity) || 0,
                        f.unit,
                        Number(f.min_threshold) || 0,
                        'Low Stock',
                        f.supplier || '—',
                      ]),
                      ...lowStockMeds.map((m, idx) => [
                        lowStockFeeds.length + idx + 1,
                        'Medication',
                        m.name,
                        Number(m.quantity) || 0,
                        m.unit,
                        Number(m.min_threshold) || 0,
                        'Low Stock',
                        m.supplier || '—',
                      ]),
                    ];
                    const ok = await downloadBrandedExcel({
                      farmName: resolvedFarmName,
                      filename: 'inventory_stock_expiry_alerts',
                      sheets: [
                        {
                          sheetName: 'Low Stock Alerts',
                          title: 'Inventory Low-Stock Alerts',
                          columns: [
                            { header: 'No', width: 7, align: 'center' },
                            { header: 'Type', width: 14, align: 'left' },
                            { header: 'Item Name', width: 26, align: 'left', bold: true },
                            { header: 'Current Qty', width: 14, align: 'right', numFmt: '#,##0.##' },
                            { header: 'Unit', width: 10, align: 'center' },
                            { header: 'Min Threshold', width: 14, align: 'right' },
                            { header: 'Status', width: 14, align: 'left', statusStyled: true },
                            { header: 'Supplier', width: 22, align: 'left' },
                          ],
                          rows: lowStockRows,
                        },
                        {
                          sheetName: 'Expiring Medications',
                          title: 'Expiring & Expired Medications',
                          columns: [
                            { header: 'No', width: 7, align: 'center' },
                            { header: 'Medication Name', width: 26, align: 'left', bold: true },
                            { header: 'Category', width: 20, align: 'left' },
                            { header: 'Stock Qty', width: 12, align: 'right', numFmt: '#,##0.##' },
                            { header: 'Unit', width: 10, align: 'center' },
                            { header: 'Batch #', width: 15, align: 'left' },
                            { header: 'Expiry Date', width: 14, align: 'center' },
                            { header: 'Status', width: 16, align: 'left', statusStyled: true },
                          ],
                          rows: expiringMeds.map((m, idx) => [
                            idx + 1,
                            m.name,
                            m.category,
                            Number(m.quantity) || 0,
                            m.unit,
                            m.batch_number || '—',
                            m.expiry_date || '—',
                            m.expiry_date && m.expiry_date <= todayStr ? 'Expired' : 'Expiring Soon',
                          ]),
                        },
                      ],
                    });
                    if (ok) showToast(`Exported ${totalAlertsCount} inventory alerts to Excel (.xlsx).`, 'success');
                  }
                }}
              />
            </div>
          </div>

      {/* Metrics Row tailored specifically per sub-page */}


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
      <div className="bg-white dark:bg-[#131F1A] rounded-2xl border border-white dark:border-stone-800 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-emerald-600/70 dark:text-emerald-400/70" />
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
              className="w-full h-9 pl-9 pr-4 text-xs sm:text-sm bg-emerald-50/35 dark:bg-[#0F1B16] border border-stone-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600 text-stone-900 dark:text-stone-100"
            />
          </div>
        </div>

        {/* Fodder Forage Type Filters */}
        {activeTab === 'fodder' && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <span className="text-emerald-800/75 dark:text-emerald-300/75 font-medium whitespace-nowrap">Forage Type:</span>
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
                    ? 'bg-[#0F6E56] dark:bg-emerald-600 text-white font-bold shadow-2xs'
                    : 'bg-white dark:bg-[#0F1B16] text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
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
            <span className="text-emerald-800/75 dark:text-emerald-300/75 font-medium whitespace-nowrap">Filter category:</span>
            {['All', 'Fodder & Hay', 'Concentrate', 'Mineral & Salt', 'Silage', 'Supplement'].map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedFeedCategory(cat)}
                className={`px-3 py-1 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  selectedFeedCategory === cat
                    ? 'bg-[#0F6E56] dark:bg-emerald-600 text-white font-bold shadow-2xs'
                    : 'bg-white dark:bg-[#0F1B16] text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {activeTab === 'meds' && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <span className="text-emerald-800/75 dark:text-emerald-300/75 font-medium whitespace-nowrap">Filter category:</span>
            {['All', ...medicationCategories].map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedMedCategory(cat)}
                className={`px-3 py-1 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  selectedMedCategory === cat
                    ? 'bg-[#0F6E56] dark:bg-emerald-600 text-white font-bold shadow-2xs'
                    : 'bg-white dark:bg-[#0F1B16] text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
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

              return (
                <div
                  key={item.id}
                  id={`fodder-card-${item.id}`}
                  className={`bg-white dark:bg-[#131F1A] rounded-2xl border overflow-hidden shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between relative ${
                    isDepleted
                      ? 'border-rose-300 dark:border-rose-900/60'
                      : isLow
                      ? 'border-amber-300 dark:border-amber-900/60'
                      : 'border-white dark:border-stone-800'
                  }`}
                >
                  <div>
                    {/* Top Product Image Stage */}
                    <div className="w-full h-28 sm:h-32 bg-emerald-50/35 dark:bg-[#0F1B16] relative overflow-hidden flex items-center justify-center p-1 sm:p-1.5 border-b border-white dark:border-stone-800 group">
                      {Boolean(item.photo_url || item.image_url) ? (
                        <img
                          src={item.photo_url || item.image_url}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain object-center rounded-md transition-transform duration-200 group-hover:scale-[1.02]"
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
                        <ImageIcon className="w-5 h-5 stroke-1 text-stone-300 dark:text-stone-500" />
                        <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium mt-0.5">No photo</span>
                      </div>

                      {/* Floating status badge */}
                      <span className={`absolute top-1.5 right-1.5 sm:top-2 sm:right-2 z-10 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-bold rounded-full shadow-xs backdrop-blur-xs border ${
                        isDepleted
                          ? 'bg-rose-50/95 text-rose-700 border-rose-200 dark:bg-rose-950/90 dark:text-rose-300 dark:border-rose-800'
                          : isLow
                          ? 'bg-amber-50/95 text-amber-700 border-amber-200 dark:bg-amber-950/90 dark:text-amber-300 dark:border-amber-800'
                          : 'bg-emerald-50/95 text-emerald-700 border-white dark:bg-emerald-950/90 dark:text-emerald-300 dark:border-stone-800'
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
                          className="absolute top-2 left-2 z-10 p-1.5 rounded-lg bg-white/90 dark:bg-stone-900/90 shadow-xs cursor-pointer text-stone-600 dark:text-stone-300"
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
                    <div className="px-2.5 pt-2 pb-2 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block truncate leading-tight">
                        {item.growth_stage || item.fodder_type || 'Forage & Fodder'}
                      </span>

                      <h3 className="text-[14px] sm:text-[15px] font-bold text-stone-900 dark:text-stone-100 truncate leading-snug" title={item.name}>
                        {item.name}
                      </h3>

                      {/* Prominent Stock Quantity & Availability */}
                      <div className="flex items-baseline justify-between gap-1.5 pt-0.5">
                        <div className="flex items-baseline gap-1 min-w-0">
                          <span className="text-[15px] sm:text-[16px] font-extrabold text-stone-900 dark:text-white font-mono tabular-nums leading-tight">
                            {item.quantity}
                          </span>
                          <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                            {item.unit}
                          </span>
                          <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400 truncate">
                            {item.plot_acres ? 'available' : 'remaining'}
                          </span>
                        </div>
                      </div>

                      {/* Dual mini-stats */}
                      <div className="flex items-center justify-between gap-2 text-[11px] text-stone-600 dark:text-stone-400 pt-1 border-t border-white dark:border-stone-800">
                        <div className="flex items-center gap-1 truncate">
                          <Wheat className="w-3 h-3 text-amber-600 shrink-0" />
                          <span className="text-stone-500 dark:text-stone-400">Cut:</span>
                          <strong className="text-stone-800 dark:text-stone-200 font-mono tabular-nums">{item.total_produced || item.quantity} {item.unit}</strong>
                        </div>
                        <div className="flex items-center gap-1 truncate shrink-0">
                          <Sprout className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span className="text-stone-500 dark:text-stone-400">Fed:</span>
                          <strong className="text-stone-800 dark:text-stone-200 font-mono tabular-nums">{item.total_used || 0} {item.unit}</strong>
                        </div>
                      </div>

                      {/* Location Pin */}
                      <div className="flex items-center gap-1 text-[11px] text-stone-500 dark:text-stone-400 truncate">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{item.storage_location || item.plot_source || 'Storage Shed'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom: Action buttons and Three Dots */}
                  <div className="px-2.5 py-2 flex items-center justify-between gap-1.5 border-t border-white dark:border-stone-800">
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <button
                        type="button"
                        id={`btn-harvest-item-${item.id}`}
                        onClick={() => {
                          setHarvestFodderItem(item);
                          setFodderHarvestAmount(50);
                          setFodderActionNotes('');
                        }}
                        className="flex-1 py-1 px-1.5 text-[11px] font-semibold bg-white hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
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
            <div className="py-12 text-center bg-white dark:bg-[#131F1A] rounded-2xl border border-dashed border-white dark:border-stone-800 p-8">
              <Wheat className="w-10 h-10 mx-auto text-amber-600 dark:text-amber-400" />
              <p className="mt-2 text-base font-bold text-stone-900 dark:text-stone-100">
                {fodder.length === 0 ? 'No Forage Records' : 'No Matching Forage Records'}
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
                    <span>Add Forage</span>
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

            return (
              <div
                key={feed.id}
                id={`feed-card-${feed.id}`}
                className={`bg-white dark:bg-[#131F1A] rounded-2xl border overflow-hidden shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between relative ${
                  isDepleted
                    ? 'border-rose-300 dark:border-rose-900/60'
                    : isLow
                    ? 'border-amber-300 dark:border-amber-900/60'
                    : 'border-white dark:border-stone-800'
                }`}
              >
                <div>
                  {/* Top Product Image Stage */}
                  <div className="w-full h-28 sm:h-32 bg-emerald-50/35 dark:bg-[#0F1B16] relative overflow-hidden flex items-center justify-center p-1 sm:p-1.5 border-b border-white dark:border-stone-800 group">
                    {Boolean(feed.photo_url || feed.image_url) ? (
                      <img
                        src={feed.photo_url || feed.image_url}
                        alt={feed.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain object-center rounded-md transition-transform duration-200 group-hover:scale-[1.02]"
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
                      <ImageIcon className="w-5 h-5 stroke-1 text-stone-300 dark:text-stone-500" />
                      <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium mt-0.5">No photo</span>
                    </div>

                    {/* Floating status badge */}
                    <span className={`absolute top-1.5 right-1.5 sm:top-2 sm:right-2 z-10 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-bold rounded-full shadow-xs backdrop-blur-xs border ${
                      isDepleted
                        ? 'bg-rose-50/95 text-rose-700 border-rose-200 dark:bg-rose-950/90 dark:text-rose-300 dark:border-rose-800'
                        : isLow
                        ? 'bg-amber-50/95 text-amber-700 border-amber-200 dark:bg-amber-950/90 dark:text-amber-300 dark:border-amber-800'
                        : 'bg-emerald-50/95 text-emerald-700 border-white dark:bg-emerald-950/90 dark:text-emerald-300 dark:border-stone-800'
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
                        className="absolute top-2 left-2 z-10 p-1.5 rounded-lg bg-white/90 dark:bg-stone-900/90 shadow-xs cursor-pointer text-stone-600 dark:text-stone-300"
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
                  <div className="px-2.5 pt-2 pb-2 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block truncate leading-tight">
                      {feed.category}
                    </span>

                    <h3 className="text-[14px] sm:text-[15px] font-bold text-stone-900 dark:text-stone-100 truncate leading-snug" title={feed.name}>
                      {feed.name}
                    </h3>

                    {/* Prominent Stock Quantity & Availability */}
                    <div className="flex items-baseline justify-between gap-1.5 pt-0.5">
                      <div className="flex items-baseline gap-1 min-w-0">
                        <span className="text-[15px] sm:text-[16px] font-extrabold text-stone-900 dark:text-white font-mono tabular-nums leading-tight">
                          {feed.quantity}
                        </span>
                        <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                          {feed.unit}
                        </span>
                        <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400 truncate">
                          remaining
                        </span>
                      </div>
                    </div>

                    {/* Dual mini-stats */}
                    <div className="flex items-center justify-between gap-2 text-[11px] text-stone-600 dark:text-stone-400 pt-1 border-t border-white dark:border-stone-800">
                      <div className="flex items-center gap-1 truncate">
                        <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                        <span className="text-stone-500 dark:text-stone-400">Min:</span>
                        <strong className="text-stone-800 dark:text-stone-200 font-mono tabular-nums">{feed.min_threshold} {feed.unit}</strong>
                      </div>
                      <div className="flex items-center gap-1 truncate shrink-0">
                        <span className="text-stone-500 dark:text-stone-400">Cost:</span>
                        <strong className="text-stone-800 dark:text-stone-200 font-mono tabular-nums">
                          {feed.cost_per_unit ? formatCurrency(Number(feed.cost_per_unit)) : '—'}
                        </strong>
                      </div>
                    </div>

                    {/* Location Pin */}
                    <div className="flex items-center gap-1 text-[11px] text-stone-500 dark:text-stone-400 truncate">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{feed.storage_location || 'Feed Store'}</span>
                    </div>
                  </div>
                </div>

                {/* Bottom: Action buttons and Three Dots */}
                <div className="px-2.5 py-2 flex items-center justify-between gap-1.5 border-t border-white dark:border-stone-800">
                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                    <button
                      type="button"
                      id={`btn-feed-restock-${feed.id}`}
                      onClick={() => {
                        setRestockItem({ type: 'feed', item: feed });
                        setRestockCost(feed.cost_per_unit ? String(feed.cost_per_unit) : '');
                      }}
                      className="flex-1 py-1 px-1.5 text-[11px] font-semibold bg-white hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
                    >
                      <ArrowUpRight className="w-3 h-3 text-emerald-600" />
                      <span>Restock</span>
                    </button>

                    <button
                      type="button"
                      id={`btn-feed-use-${feed.id}`}
                      onClick={() => setUsageItem({ type: 'feed', item: feed })}
                      className="flex-1 py-1 px-1.5 text-[11px] font-semibold bg-white hover:bg-stone-100 dark:bg-[#0F1B16] dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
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
            <div className="col-span-full py-16 px-6 text-center bg-white dark:bg-[#131F1A] rounded-2xl border border-dashed border-white dark:border-stone-800">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mb-3">
                <Package className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                {feeds.length === 0 ? 'No Feed Stock Records' : 'No Matching Feed Stocks'}
              </h3>
              <div className="mt-5 flex items-center justify-center gap-3">
                {feeds.length === 0 ? (
                  <button
                    id="btn-add-first-feed-stock"
                    onClick={() => {
                      setEditingFeed(null);
                      setIsAddFeedOpen(true);
                    }}
                    className="px-5 py-2.5 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold rounded-xl shadow-xs inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Feed</span>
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

            return (
              <div
                key={med.id}
                id={`med-card-${med.id}`}
                className={`bg-white dark:bg-[#131F1A] rounded-2xl border overflow-hidden shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between relative ${
                  isExpired || isDepleted
                    ? 'border-rose-300 dark:border-rose-900/60'
                    : isExpiringSoon || isLow
                    ? 'border-amber-300 dark:border-amber-900/60'
                    : 'border-white dark:border-stone-800'
                }`}
              >
                <div>
                  {/* Top Product Image Stage */}
                  <div className="w-full h-28 sm:h-32 bg-emerald-50/35 dark:bg-[#0F1B16] relative overflow-hidden flex items-center justify-center p-1 sm:p-1.5 border-b border-white dark:border-stone-800 group">
                    {Boolean(med.photo_url || med.image_url) ? (
                      <img
                        src={med.photo_url || med.image_url}
                        alt={med.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain object-center rounded-md transition-transform duration-200 group-hover:scale-[1.02]"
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
                      <ImageIcon className="w-5 h-5 stroke-1 text-stone-300 dark:text-stone-500" />
                      <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium mt-0.5">No photo</span>
                    </div>

                    {/* Floating status badge */}
                    <span className={`absolute top-1.5 right-1.5 sm:top-2 sm:right-2 z-10 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-bold rounded-full shadow-xs backdrop-blur-xs border ${
                      isExpired
                        ? 'bg-rose-50/95 text-rose-700 border-rose-200 dark:bg-rose-950/90 dark:text-rose-300 dark:border-rose-800'
                        : isExpiringSoon || isLow
                        ? 'bg-amber-50/95 text-amber-700 border-amber-200 dark:bg-amber-950/90 dark:text-amber-300 dark:border-amber-800'
                        : 'bg-emerald-50/95 text-emerald-700 border-white dark:bg-emerald-950/90 dark:text-emerald-300 dark:border-stone-800'
                    }`}>
                      {isExpired ? 'Expired' : isExpiringSoon ? `Exp in ${daysToExpiry}d` : isLow ? 'Low Stock' : 'Stocked'}
                    </span>
                  </div>

                  {/* Card Body Content */}
                  <div className="px-2.5 pt-2 pb-2 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400 block truncate leading-tight">
                      {med.category}
                    </span>

                    <h3 className="text-[14px] sm:text-[15px] font-bold text-stone-900 dark:text-stone-100 truncate leading-snug" title={med.name}>
                      {med.name}
                    </h3>

                    {/* Prominent Stock Quantity & Availability */}
                    <div className="flex items-baseline justify-between gap-1.5 pt-0.5">
                      <div className="flex items-baseline gap-1 min-w-0">
                        <span className="text-[15px] sm:text-[16px] font-extrabold text-stone-900 dark:text-white font-mono tabular-nums leading-tight">
                          {med.quantity}
                        </span>
                        <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                          {med.unit}
                        </span>
                        <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400 truncate">
                          in cabinet
                        </span>
                      </div>
                    </div>

                    {/* Dual mini-stats */}
                    <div className="flex items-center justify-between gap-2 text-[11px] text-stone-600 dark:text-stone-400 pt-1 border-t border-white dark:border-stone-800">
                      <div className="flex items-center gap-1 truncate">
                        <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                        <span className="text-stone-500 dark:text-stone-400">Min:</span>
                        <strong className="text-stone-800 dark:text-stone-200 font-mono tabular-nums">{med.min_threshold} {med.unit}</strong>
                      </div>
                      <div className="flex items-center gap-1 truncate shrink-0">
                        <Clock className="w-3 h-3 text-stone-400 shrink-0" />
                        <span className="text-stone-500 dark:text-stone-400">Exp:</span>
                        <strong className={`font-mono tabular-nums font-medium ${isExpired ? 'text-rose-600 dark:text-rose-400' : isExpiringSoon ? 'text-amber-600 dark:text-amber-400' : 'text-stone-800 dark:text-stone-200'}`}>
                          {med.expiry_date || '—'}
                        </strong>
                      </div>
                    </div>

                    {/* Location Pin */}
                    <div className="flex items-center gap-1 text-[11px] text-stone-500 dark:text-stone-400 truncate">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{med.storage_requirements || 'Vet Cabinet'}</span>
                      {med.batch_number && (
                        <span className="font-mono text-stone-500 dark:text-stone-400 ml-auto shrink-0">#{med.batch_number}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom: Action buttons and Three Dots */}
                <div className="px-2.5 py-2 flex items-center justify-between gap-1.5 border-t border-white dark:border-stone-800">
                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                    <button
                      type="button"
                      id={`btn-med-restock-${med.id}`}
                      onClick={() => {
                        setRestockItem({ type: 'med', item: med });
                        setRestockCost(med.cost_per_unit ? String(med.cost_per_unit) : '');
                      }}
                      className="flex-1 py-1 px-1.5 text-[11px] font-semibold bg-white hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
                    >
                      <ArrowUpRight className="w-3 h-3 text-emerald-600" />
                      <span>Restock</span>
                    </button>

                    <button
                      type="button"
                      id={`btn-med-administer-${med.id}`}
                      onClick={() => setUsageItem({ type: 'med', item: med })}
                      className="flex-1 py-1 px-1.5 text-[11px] font-semibold bg-white hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700 rounded-lg flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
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
            <div className="col-span-full py-12 text-center bg-white dark:bg-[#131F1A] rounded-2xl border border-dashed border-white dark:border-stone-800">
              <Pill className="w-10 h-10 mx-auto text-emerald-500/70" />
              <p className="mt-2 text-base font-semibold text-stone-700 dark:text-stone-300">
                No medication records found
              </p>
              <button
                onClick={() => setIsAddMedOpen(true)}
                className="mt-3 px-4 py-2 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Add Medication
              </button>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Alerts & Low-Stock Focus */}
      {activeTab === 'alerts' && (
        <div className="space-y-6">
          {totalAlertsCount === 0 ? (
            <div className="py-16 text-center bg-white dark:bg-[#131F1A] rounded-2xl border border-white dark:border-stone-800 p-8 shadow-xs">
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
                <div className="bg-white dark:bg-[#131F1A] rounded-2xl border border-amber-200 dark:border-amber-900/60 p-5 shadow-xs">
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
                            <span className="text-xs px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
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
                <div className="bg-white dark:bg-[#131F1A] rounded-2xl border border-white dark:border-stone-800 p-5 shadow-xs">
                  <div className="flex items-center gap-2 mb-4">
                    <Pill className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                    <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                      Low Veterinary Medication Stocks ({lowStockMeds.length})
                    </h3>
                  </div>

                  <div className="divide-y divide-white dark:divide-stone-800">
                    {lowStockMeds.map(med => (
                      <div key={med.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-stone-900 dark:text-stone-100">
                              {med.name}
                            </span>
                            <span className="text-xs px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300">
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
                          className="self-start sm:self-center px-3 py-1.5 bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5"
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
                <div className="bg-white dark:bg-[#131F1A] rounded-2xl border border-[#E3E1D8] dark:border-[#33322E] p-5 shadow-none">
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
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white dark:bg-[#131F1A] w-full max-w-2xl lg:max-w-3xl rounded-2xl sm:rounded-3xl border border-white dark:border-stone-800 shadow-2xl overflow-hidden my-4 sm:my-8 animate-in fade-in zoom-in-95 duration-150">
            {/* Classy Dark Green Header */}
            <div className="bg-[#0e382c] text-white px-5 sm:px-7 py-4 sm:py-5 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight leading-snug">
                  {editingFeed ? 'Edit Feed Record' : 'Add Feed Stock'}
                </h2>
                <p className="text-xs text-emerald-100/80 font-normal mt-0.5">
                  Nutritional concentrates, commercial feeds, hay & supplements
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddFeedOpen(false)}
                className="text-white/70 hover:text-white p-1.5 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFeed} className="p-5 sm:p-7 space-y-6 max-h-[calc(88vh-130px)] overflow-y-auto">
              {/* SECTION 1: Feed Information */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0e382c] dark:text-emerald-400 uppercase tracking-wider shrink-0">
                    Feed Information
                  </h4>
                  <div className="h-px bg-[#0e382c]/20 dark:bg-emerald-500/30 flex-1"></div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Feed / Forage Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      required
                      defaultValue={editingFeed?.name || ''}
                      placeholder="e.g., Alfalfa Hay Bales, Dairy Goat Pellets 16%, Mineral Block"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:bg-white dark:focus:bg-stone-800 focus:border-stone-400 dark:focus:border-stone-500 focus:ring-1 focus:ring-stone-400 outline-none transition-all font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Category <span className="text-rose-500">*</span>
                    </label>
                    <select
                      name="category"
                      required
                      defaultValue={editingFeed?.category || 'Fodder & Hay'}
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 focus:bg-white dark:focus:bg-stone-800 focus:border-stone-400 dark:focus:border-stone-500 focus:ring-1 focus:ring-stone-400 outline-none transition-all font-medium cursor-pointer"
                    >
                      <option value="Fodder & Hay">Fodder & Hay</option>
                      <option value="Concentrate">Concentrate</option>
                      <option value="Mineral & Salt">Mineral & Salt</option>
                      <option value="Silage">Silage</option>
                      <option value="Supplement">Supplement</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Unit of Measurement <span className="text-rose-500">*</span>
                    </label>
                    <select
                      name="unit"
                      required
                      defaultValue={editingFeed?.unit || 'bales'}
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 font-medium cursor-pointer"
                    >
                      <option value="bales">bales</option>
                      <option value="bags">bags</option>
                      <option value="kg">kg</option>
                      <option value="tons">tons</option>
                      <option value="blocks">blocks</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* SECTION 2: Stock & Quantity Management */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0e382c] dark:text-emerald-400 uppercase tracking-wider shrink-0">
                    Stock & Quantity Management
                  </h4>
                  <div className="h-px bg-[#0e382c]/20 dark:bg-emerald-500/30 flex-1"></div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Current Quantity <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="quantity"
                      step="any"
                      required
                      defaultValue={editingFeed ? editingFeed.quantity : ''}
                      placeholder="e.g., 50"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 font-bold font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Low-Stock Alert Level <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="min_threshold"
                      step="any"
                      required
                      defaultValue={editingFeed ? editingFeed.min_threshold : ''}
                      placeholder="e.g., 10"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Cost per Unit ({currency})
                    </label>
                    <input
                      type="number"
                      name="cost_per_unit"
                      step="any"
                      defaultValue={editingFeed?.cost_per_unit || ''}
                      placeholder="e.g., 850"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Storage Location
                    </label>
                    <input
                      type="text"
                      name="storage_location"
                      defaultValue={editingFeed?.storage_location || ''}
                      placeholder="e.g., Barn Shed A, Silo 1"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                    Expiry Date (Optional)
                  </label>
                  <input
                    type="date"
                    name="expiry_date"
                    defaultValue={editingFeed?.expiry_date || ''}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 font-mono"
                  />
                </div>
              </div>

              {/* SECTION 3: Supplier & Procurement */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0e382c] dark:text-emerald-400 uppercase tracking-wider shrink-0">
                    Supplier & Procurement
                  </h4>
                  <div className="h-px bg-[#0e382c]/20 dark:bg-emerald-500/30 flex-1"></div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                    Supplier (Select from Suppliers Module)
                  </label>
                  {suppliers && suppliers.length > 0 ? (
                    <select
                      name="supplier"
                      defaultValue={editingFeed?.supplier || ''}
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl font-medium focus:bg-white dark:focus:bg-stone-800 focus:border-stone-400 outline-none cursor-pointer"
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
                    <input
                      type="text"
                      name="supplier"
                      defaultValue={editingFeed?.supplier || ''}
                      placeholder="e.g., Unga Farm Care, Kenya Seed, Local Agrovet"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
                    />
                  )}
                </div>
              </div>

              {/* SECTION 4: Additional Information */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0e382c] dark:text-emerald-400 uppercase tracking-wider shrink-0">
                    Additional Information
                  </h4>
                  <div className="h-px bg-[#0e382c]/20 dark:bg-emerald-500/30 flex-1"></div>
                </div>

                <div className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Photo / Image URL (Optional)
                    </label>
                    <input
                      type="url"
                      name="photo_url"
                      defaultValue={editingFeed?.photo_url || editingFeed?.image_url || ''}
                      placeholder="https://example.com/feed-photo.jpg"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Notes & Nutrient Specifications
                    </label>
                    <textarea
                      name="notes"
                      rows={3}
                      defaultValue={editingFeed?.notes || ''}
                      placeholder="e.g., 18% crude protein, fed twice daily to lactation group"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 resize-none leading-relaxed"
                    />
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="pt-4 pb-1 border-t border-white dark:border-stone-800 flex items-center justify-end gap-3 sticky bottom-0 bg-white/95 dark:bg-[#131F1A]/95 backdrop-blur-xs">
                <button
                  type="button"
                  onClick={() => setIsAddFeedOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-750 text-stone-700 dark:text-stone-300 text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#0e382c] hover:bg-[#144f3e] text-white text-xs font-bold transition-all shadow-sm active:scale-98 cursor-pointer flex items-center gap-1.5"
                >
                  <span>{editingFeed ? 'Update Feed' : 'Save Feed Stock'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Medication Modal */}
      {isAddMedOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#131F1A] w-full max-w-2xl lg:max-w-3xl rounded-2xl sm:rounded-3xl border border-white dark:border-stone-800 shadow-2xl overflow-hidden my-auto transition-all">
            {/* Modal Header */}
            <div className="bg-[#0e382c] px-5 sm:px-7 py-4 sm:py-5 flex items-center justify-between text-white">
              <div>
                <h3 className="text-base sm:text-lg font-bold tracking-tight text-white">
                  {editingMed ? 'Edit Medication Record' : 'Add Veterinary Medication'}
                </h3>
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  Clinical drugs, vaccines, dewormers & medical supplies
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddMedOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white/90 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveMed} className="p-5 sm:p-6 space-y-6 max-h-[calc(88vh-130px)] overflow-y-auto">
              {/* SECTION 1: Medication Details */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0e382c] dark:text-emerald-400 uppercase tracking-wider shrink-0">
                    Medication Details
                  </h4>
                  <div className="h-px bg-[#0e382c]/20 dark:bg-emerald-500/30 flex-1"></div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Medication Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      required
                      defaultValue={editingMed?.name || ''}
                      placeholder="e.g., Albendazole 10%, Oxytetracycline 20%, CD/T Vaccine"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:bg-white dark:focus:bg-stone-800 focus:border-stone-400 dark:focus:border-stone-500 focus:ring-1 focus:ring-stone-400 outline-none transition-all font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Category <span className="text-rose-500">*</span>
                    </label>
                    <select
                      name="category"
                      id="select-med-category"
                      required
                      defaultValue={editingMed?.category || 'Dewormer'}
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 focus:bg-white dark:focus:bg-stone-800 focus:border-stone-400 dark:focus:border-stone-500 focus:ring-1 focus:ring-stone-400 outline-none transition-all font-medium cursor-pointer"
                    >
                      {medicationCategories.map(cat => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Unit of Dispensing <span className="text-rose-500">*</span>
                    </label>
                    <select
                      name="unit"
                      required
                      defaultValue={editingMed?.unit || 'vials'}
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 font-medium cursor-pointer"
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
              </div>

              {/* SECTION 2: Stock & Expiry Tracking */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0e382c] dark:text-emerald-400 uppercase tracking-wider shrink-0">
                    Stock & Expiry Tracking
                  </h4>
                  <div className="h-px bg-[#0e382c]/20 dark:bg-emerald-500/30 flex-1"></div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Available Stock <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="quantity"
                      step="any"
                      required
                      defaultValue={editingMed ? editingMed.quantity : ''}
                      placeholder="e.g., 10"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 font-bold font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Low-Stock Alert Level <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="min_threshold"
                      step="any"
                      required
                      defaultValue={editingMed ? editingMed.min_threshold : ''}
                      placeholder="e.g., 2"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Cost per Unit ({currency})
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      name="cost_per_unit"
                      defaultValue={editingMed?.cost_per_unit || ''}
                      placeholder="e.g., 450"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Batch Code
                    </label>
                    <input
                      type="text"
                      name="batch_number"
                      defaultValue={editingMed?.batch_number || ''}
                      placeholder="e.g., BATCH-2026-X"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                    Expiry Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="expiry_date"
                    required
                    defaultValue={editingMed?.expiry_date || '2027-06-30'}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 font-mono"
                  />
                </div>
              </div>

              {/* SECTION 3: Clinical Indications & Storage */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0e382c] dark:text-emerald-400 uppercase tracking-wider shrink-0">
                    Clinical Indications & Storage
                  </h4>
                  <div className="h-px bg-[#0e382c]/20 dark:bg-emerald-500/30 flex-1"></div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Indications / Target Conditions
                    </label>
                    <input
                      type="text"
                      name="target_diseases"
                      defaultValue={editingMed?.target_diseases || ''}
                      placeholder="e.g., Barber pole worm, Pneumonia, Mastitis, Foot rot"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Storage Requirement
                    </label>
                    <input
                      type="text"
                      name="storage_requirements"
                      defaultValue={editingMed?.storage_requirements || ''}
                      placeholder="e.g., Refrigerate 2-8°C, Cool Dark Cabinet"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 4: Additional Information */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0e382c] dark:text-emerald-400 uppercase tracking-wider shrink-0">
                    Additional Information
                  </h4>
                  <div className="h-px bg-[#0e382c]/20 dark:bg-emerald-500/30 flex-1"></div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Photo / Image URL (Optional)
                    </label>
                    <input
                      type="url"
                      name="photo_url"
                      defaultValue={editingMed?.photo_url || editingMed?.image_url || ''}
                      placeholder="https://example.com/medication-photo.jpg"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 font-mono text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Dosage Instructions & Notes
                    </label>
                    <textarea
                      name="notes"
                      rows={2}
                      defaultValue={editingMed?.notes || ''}
                      placeholder="e.g., 1ml per 10kg body weight subcutaneously; repeat in 21 days."
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:bg-white dark:focus:bg-stone-800 focus:border-stone-400 outline-none transition-all resize-none"
                    />
                  </div>
                </div>
              </div>

              {/* Modal Actions Footer */}
              <div className="pt-4 border-t border-white dark:border-stone-800 flex items-center justify-end gap-3 sticky bottom-0 bg-white/95 dark:bg-[#131F1A]/95 backdrop-blur-xs">
                <button
                  type="button"
                  onClick={() => setIsAddMedOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-bold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#0e382c] hover:bg-[#144f3e] text-white text-xs font-bold transition-all shadow-sm active:scale-98 cursor-pointer flex items-center gap-1.5"
                >
                  <span>{editingMed ? 'Update Medication' : 'Save Medication'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Usage / Administer Modal */}
      {usageItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#131F1A] w-full max-w-md rounded-2xl border border-white dark:border-stone-800 shadow-xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-white dark:border-stone-800">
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
          <div className="bg-white dark:bg-[#131F1A] w-full max-w-md rounded-2xl border border-white dark:border-stone-800 shadow-xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-white dark:border-stone-800">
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
          <div className="bg-white dark:bg-[#131F1A] w-full max-w-sm rounded-2xl border border-white dark:border-stone-800 shadow-xl p-6 animate-in fade-in zoom-in-95 duration-150">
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
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white dark:bg-[#131F1A] w-full max-w-2xl lg:max-w-3xl rounded-2xl sm:rounded-3xl border border-white dark:border-stone-800 shadow-2xl overflow-hidden my-4 sm:my-8 animate-in fade-in zoom-in-95 duration-150">
            {/* Classy Dark Green Header */}
            <div className="bg-[#0e382c] text-white px-5 sm:px-7 py-4 sm:py-5 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight leading-snug">
                  {editingFodder ? 'Edit Fodder Resource' : 'Add Fodder Resource'}
                </h2>
                <p className="text-xs text-emerald-100/80 font-normal mt-0.5">
                  Record forage crop, harvest, and storage details
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAddFodderOpen(false);
                  setEditingFodder(null);
                }}
                className="text-white/70 hover:text-white p-1.5 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFodder} className="p-5 sm:p-7 space-y-6 max-h-[calc(88vh-130px)] overflow-y-auto">
              {/* SECTION 1: Fodder Details */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0e382c] dark:text-emerald-400 uppercase tracking-wider shrink-0">
                    Fodder Details
                  </h4>
                  <div className="h-px bg-[#0e382c]/20 dark:bg-emerald-500/30 flex-1"></div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Fodder Variety / Resource Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      required
                      defaultValue={editingFodder?.name || ''}
                      placeholder="e.g., Super Napier, Boma Rhodes, Maize Fodder"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:bg-white dark:focus:bg-stone-800 focus:border-stone-400 dark:focus:border-stone-500 focus:ring-1 focus:ring-stone-400 outline-none transition-all font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Fodder Type <span className="text-rose-500">*</span>
                    </label>
                    <select
                      name="fodder_type"
                      required
                      defaultValue={editingFodder?.fodder_type || 'Napier'}
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 focus:bg-white dark:focus:bg-stone-800 focus:border-stone-400 dark:focus:border-stone-500 focus:ring-1 focus:ring-stone-400 outline-none transition-all font-medium cursor-pointer"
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
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Growth / Lifecycle Stage <span className="text-rose-500">*</span>
                    </label>
                    <select
                      name="growth_stage"
                      required
                      defaultValue={editingFodder?.growth_stage || 'Harvested & Stored'}
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 focus:bg-white dark:focus:bg-stone-850 focus:border-stone-400 dark:focus:border-stone-500 focus:ring-1 focus:ring-stone-400 outline-none transition-all font-medium cursor-pointer"
                    >
                      <option value="Growing / Vegetative">Growing / Vegetative</option>
                      <option value="Ready for Harvest">Ready for Harvest</option>
                      <option value="Regrowing / Stubble">Regrowing / Stubble</option>
                      <option value="Harvested & Stored">Harvested & Stored</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Plot / Field Source
                    </label>
                    <input
                      type="text"
                      name="plot_source"
                      defaultValue={editingFodder?.plot_source || editingFodder?.field_source || ''}
                      placeholder="e.g., Plot A – River Paddock"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:bg-white dark:focus:bg-stone-800 focus:border-stone-400 dark:focus:border-stone-500 focus:ring-1 focus:ring-stone-400 outline-none transition-all font-medium"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 2: Production & Quantity */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0e382c] dark:text-emerald-400 uppercase tracking-wider shrink-0">
                    Production & Quantity
                  </h4>
                  <div className="h-px bg-[#0e382c]/20 dark:bg-emerald-500/30 flex-1"></div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Cultivation Acres
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      name="plot_acres"
                      defaultValue={editingFodder?.plot_acres || ''}
                      placeholder="e.g., 2.5"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Available Quantity <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="quantity"
                      step="any"
                      required
                      defaultValue={editingFodder ? editingFodder.quantity : ''}
                      placeholder="e.g., 450"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 font-bold font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Unit <span className="text-rose-500">*</span>
                    </label>
                    <select
                      name="unit"
                      required
                      defaultValue={editingFodder?.unit || 'kg'}
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 font-medium cursor-pointer"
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
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Min Threshold <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="min_threshold"
                      step="any"
                      required
                      defaultValue={editingFodder ? editingFodder.min_threshold : 100}
                      placeholder="e.g., 100"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Cumulative Harvested
                    </label>
                    <input
                      type="number"
                      name="total_produced"
                      step="any"
                      defaultValue={editingFodder?.total_produced || editingFodder?.quantity || ''}
                      placeholder="e.g., 1200"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Cumulative Fed to Animals
                    </label>
                    <input
                      type="number"
                      name="total_used"
                      step="any"
                      defaultValue={editingFodder?.total_used || 0}
                      placeholder="0"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 3: Storage & Quality */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0e382c] dark:text-emerald-400 uppercase tracking-wider shrink-0">
                    Storage & Quality
                  </h4>
                  <div className="h-px bg-[#0e382c]/20 dark:bg-emerald-500/30 flex-1"></div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Storage Location
                    </label>
                    <input
                      type="text"
                      name="storage_location"
                      defaultValue={editingFodder?.storage_location || ''}
                      placeholder="e.g., Green Chop Shed, Barn"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Dry Matter % (DM)
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="5"
                      max="100"
                      name="dry_matter_percentage"
                      defaultValue={editingFodder?.dry_matter_percentage || ''}
                      placeholder="e.g., 22% fresh / 88% hay"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 4: Valuation & Dates */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0e382c] dark:text-emerald-400 uppercase tracking-wider shrink-0">
                    Valuation & Dates
                  </h4>
                  <div className="h-px bg-[#0e382c]/20 dark:bg-emerald-500/30 flex-1"></div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Valuation per Unit ({currency || 'Ksh'})
                    </label>
                    <input
                      type="number"
                      step="any"
                      name="cost_per_unit"
                      defaultValue={editingFodder?.cost_per_unit || ''}
                      placeholder="e.g., 5"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Last Cut / Harvest Date
                    </label>
                    <input
                      type="date"
                      name="harvest_date"
                      defaultValue={editingFodder?.harvest_date || new Date().toISOString().split('T')[0]}
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 5: Additional Information */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <h4 className="text-xs sm:text-sm font-bold text-[#0e382c] dark:text-emerald-400 uppercase tracking-wider shrink-0">
                    Additional Information
                  </h4>
                  <div className="h-px bg-[#0e382c]/20 dark:bg-emerald-500/30 flex-1"></div>
                </div>

                <div className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Photo / Image URL (Optional)
                    </label>
                    <input
                      type="url"
                      name="photo_url"
                      defaultValue={editingFodder?.photo_url || editingFodder?.image_url || ''}
                      placeholder="https://example.com/fodder.jpg"
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                      Agronomic Notes & Feeding Guidelines
                    </label>
                    <textarea
                      name="notes"
                      rows={3}
                      defaultValue={editingFodder?.notes || ''}
                      placeholder="e.g., Wilt before chopping to reduce moisture, feed with high-protein legumes."
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-stone-50/70 dark:bg-stone-850/60 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder:text-stone-400 resize-none leading-relaxed"
                    />
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="pt-4 pb-1 border-t border-white dark:border-stone-800 flex items-center justify-end gap-3 sticky bottom-0 bg-white/95 dark:bg-[#131F1A]/95 backdrop-blur-xs">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddFodderOpen(false);
                    setEditingFodder(null);
                  }}
                  className="px-5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-750 text-stone-700 dark:text-stone-300 text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#0e382c] hover:bg-[#144f3e] text-white text-xs font-bold transition-all shadow-sm active:scale-98 cursor-pointer flex items-center gap-1.5"
                >
                  <span>{editingFodder ? 'Update Fodder' : 'Save Fodder'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Harvest Fodder Modal */}
      {harvestFodderItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#131F1A] w-full max-w-md rounded-2xl border border-white dark:border-stone-800 shadow-xl p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-white dark:border-stone-800">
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
          <div className="bg-white dark:bg-[#131F1A] w-full max-w-md rounded-2xl border border-white dark:border-stone-800 shadow-xl p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-white dark:border-stone-800">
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
              <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-white dark:border-stone-800 text-xs">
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
          <div className="bg-white dark:bg-[#131F1A] w-full max-w-sm rounded-2xl border border-white dark:border-stone-800 shadow-xl p-6 animate-in fade-in zoom-in-95 duration-150">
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
