import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { RecordType, AppView, GoatRecord, SaleRecord, HealthRecord, BreedingRecord, UserRole } from '../types';
import {
  Trash2,
  Plus,
  Search,
  AlertCircle,
  CheckCircle2,
  DollarSign,
  HeartPulse,
  Lock,
  Users,
  Download,
  Milk,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  FileSpreadsheet,
  Upload,
  X,
  Filter,
  Tag,
  AlertTriangle,
  Activity,
  FileText,
  Calendar,
  Printer,
  CheckSquare,
  Square,
  Layers,
  Edit,
  GitFork,
  ShieldCheck,
  Briefcase,
  UserCheck,
  Shield,
  Copy,
  Eye,
  EyeOff,
  Key,
  Sparkles,
  Package,
  Stethoscope,
  BadgeCheck,
  Baby,
} from 'lucide-react';
import { ExcelImportModal } from '../components/ExcelImportModal';
import { FarmReportModal } from '../components/FarmReportModal';
import { PedigreeTreeModal } from '../components/PedigreeTreeModal';
import { HerdRecordsHeaderTemplate } from '../components/HerdRecordsHeaderTemplate';
import { GoatRecordsTableTemplate } from '../components/GoatRecordsTableTemplate';
import { KidGrowthTracker } from '../components/KidGrowthTracker';
import { Pagination } from '../components/Pagination';
import { RecordKiddingModal } from '../components/RecordKiddingModal';
import { GoatKidIcon } from '../components/GoatKidIcon';
import { SalesInvoiceModal } from '../components/SalesInvoiceModal';
import { PeriodFilterControls } from '../components/DatePeriodFilterBar';
import {
  DateFilterState,
  createDefaultDateFilter,
  matchesDateFilter,
} from '../utils/dateFilter';
import { useUnits } from '../context/UnitsContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import {
  formatGoatsForExcel,
  formatBreedingForExcel,
  formatHealthForExcel,
  formatMilkForExcel,
  formatSalesForExcel,
  downloadCsvWithProperHeadings,
  downloadHerdRegistryExcel,
  downloadHerdRegistryCSV,
  downloadBrandedExcel,
  downloadSalesReportExcel,
} from '../utils/excelExport';
import {
  exportHerdRegistryPDF,
  exportBrandedSectionPDF,
  exportSalesReportPDF,
  resolveFarmLogoDataUrl,
} from '../utils/pdfExport';

export type TabType = 'goats' | 'kids' | 'breeding' | 'health' | 'milk' | 'sales' | 'advisor';

interface RecordsViewProps {
  onOpenAddModal: (type?: RecordType) => void;
  onNavigate?: (view: AppView) => void;
  onOpenNotificationModal?: () => void;
  initialTab?: TabType;
  initialSearchQuery?: string;
  onSelectGoatRecord?: (goat: GoatRecord) => void;
}

export const RecordsView: React.FC<RecordsViewProps> = ({
  onOpenAddModal,
  onNavigate,
  onOpenNotificationModal,
  initialTab,
  initialSearchQuery,
  onSelectGoatRecord,
}) => {
  const {
    farmName,
    user,
    goats,
    addGoat,
    updateGoat,
    bulkUpdateGoats,
    bulkDeleteGoats,
    deleteGoat,
    breeding,
    deleteBreeding,
    health,
    deleteHealth,
    sales,
    deleteSale,
    activeRole,
    milk,
    deleteMilk,
    kidGrowthRecords,
    addKidGrowthRecord,
    updateBreeding,
    mortalities = [],
    logActivity,
  } = useFarm();
  const isOwner = activeRole === 'Owner';
  const isManagement = activeRole === 'Owner' || activeRole === 'Vet';
  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();
  const { confirmDelete } = useConfirmDialog();
  const { currency, weightUnit, milkUnit, formatCurrency, formatWeight, formatMilk } = useUnits();

  const [activeTab, setActiveTab] = useState<TabType>(initialTab || 'goats');


  useEffect(() => {
    if (initialTab) {
      if ((initialTab as string) === 'workers') {
        setActiveTab('goats');
      } else {
        setActiveTab(initialTab);
      }
    }
  }, [initialTab]);
  const [isBulkMode, setIsBulkMode] = useState(false);
  const [selectedGoatIds, setSelectedGoatIds] = useState<string[]>([]);
  const [bulkStatusTarget, setBulkStatusTarget] = useState<'Active' | 'Pregnant' | 'Quarantine' | 'Sold' | 'Dead'>('Quarantine');
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const [isBatchDeleting, setIsBatchDeleting] = useState(false);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);
  const [isBatchEditModalOpen, setIsBatchEditModalOpen] = useState(false);
  const [selectedBreedingForDelivery, setSelectedBreedingForDelivery] = useState<BreedingRecord | null>(null);
  const [batchEditForm, setBatchEditForm] = useState<{
    updateStatus: boolean;
    status: 'Active' | 'Pregnant' | 'Quarantine' | 'Sold' | 'Dead';
    updateBreed: boolean;
    breed: string;
    updateGender: boolean;
    gender: 'Male' | 'Female';
    updateWeight: boolean;
    weightMode: 'set' | 'adjust_add' | 'adjust_sub';
    weightValue: string;
  }>({
    updateStatus: false,
    status: 'Active',
    updateBreed: false,
    breed: '',
    updateGender: false,
    gender: 'Female',
    updateWeight: false,
    weightMode: 'set',
    weightValue: '',
  });
  const [bulkSuccessMsg, setBulkSuccessMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery || '');

  useEffect(() => {
    if (initialSearchQuery !== undefined) {
      setSearchQuery(initialSearchQuery);
    }
  }, [initialSearchQuery]);
  const [goatStatusFilter, setGoatStatusFilter] = useState<'all' | 'remaining' | 'Active' | 'Pregnant' | 'Quarantine' | 'Sold' | 'Dead'>('all');
  const [goatGroupFilter, setGoatGroupFilter] = useState<'all' | 'A' | 'B' | 'C' | 'D'>('all');
  const [goatHealthFilter, setGoatHealthFilter] = useState<'all' | 'Healthy' | 'Under Treatment' | 'Critical' | 'Observation' | 'Pregnant'>('all');
  const [goatBreedFilter, setGoatBreedFilter] = useState<string>('all');
  const [healthStatusFilter, setHealthStatusFilter] = useState<'all' | 'Healthy' | 'Under Treatment' | 'Critical' | 'Pregnancy Check'>('all');
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);
  const [excelCategory, setExcelCategory] = useState<'goats' | 'breeding' | 'health' | 'milk'>('goats');
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [pedigreeTargetGoat, setPedigreeTargetGoat] = useState<GoatRecord | null>(null);
  const [dateFilter, setDateFilter] = useState<DateFilterState>(() => createDefaultDateFilter('all'));
  const [invoiceSales, setInvoiceSales] = useState<SaleRecord[] | null>(null);

  const openInvoiceForSale = (sale: SaleRecord) => {
    const inv = sale.invoice_number?.trim();
    if (inv) {
      const grouped = sales.filter((s) => s.invoice_number?.trim() === inv);
      setInvoiceSales(grouped.length > 0 ? grouped : [sale]);
    } else {
      setInvoiceSales([sale]);
    }
  };

  const [isImportMenuOpen, setIsImportMenuOpen] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
  const [isBreedMenuOpen, setIsBreedMenuOpen] = useState(false);
  const importMenuRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const statusMenuRef = useRef<HTMLDivElement>(null);
  const breedMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (importMenuRef.current && !importMenuRef.current.contains(e.target as Node)) {
        setIsImportMenuOpen(false);
      }
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setIsExportMenuOpen(false);
      }
      if (statusMenuRef.current && !statusMenuRef.current.contains(e.target as Node)) {
        setIsStatusMenuOpen(false);
      }
      if (breedMenuRef.current && !breedMenuRef.current.contains(e.target as Node)) {
        setIsBreedMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsImportMenuOpen(false);
        setIsExportMenuOpen(false);
        setIsStatusMenuOpen(false);
        setIsBreedMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleOpenTabExcelUpload = (category: 'goats' | 'breeding' | 'health' | 'milk') => {
    setExcelCategory(category);
    setIsExcelModalOpen(true);
  };

  const handleApplyBatchEdit = async () => {
    if (selectedGoatIds.length === 0) return;
    setIsBulkUpdating(true);
    try {
      const updates: Partial<GoatRecord> = {};
      if (batchEditForm.updateStatus) {
        updates.status = batchEditForm.status;
      }
      if (batchEditForm.updateBreed && batchEditForm.breed.trim()) {
        updates.breed = batchEditForm.breed.trim();
      }
      if (batchEditForm.updateGender) {
        updates.gender = batchEditForm.gender;
      }

      await runWithLoading(
        async () => {
          if (batchEditForm.updateWeight && batchEditForm.weightValue !== '') {
            const val = parseFloat(batchEditForm.weightValue);
            if (!isNaN(val)) {
              if (batchEditForm.weightMode === 'set') {
                updates.weight_kg = val;
                await bulkUpdateGoats(selectedGoatIds, updates);
              } else {
                // Per-goat relative calculation for add or subtract
                for (const id of selectedGoatIds) {
                  const target = goats.find(g => g.id === id);
                  if (target) {
                    const currentW = target.weight_kg || 0;
                    const nextW = batchEditForm.weightMode === 'adjust_add' ? currentW + val : Math.max(0, currentW - val);
                    await updateGoat(id, { ...updates, weight_kg: parseFloat(nextW.toFixed(1)) });
                  }
                }
              }
            } else {
              await bulkUpdateGoats(selectedGoatIds, updates);
            }
          } else {
            await bulkUpdateGoats(selectedGoatIds, updates);
          }
        },
        `Updating ${selectedGoatIds.length} goat record(s)...`,
        'Applying bulk edits and synchronizing herd records'
      );

      showToast(`Updated ${selectedGoatIds.length} goat record(s).`, 'success');
      setBulkSuccessMsg(`Updated ${selectedGoatIds.length} goat(s).`);
      setIsBatchEditModalOpen(false);
      setSelectedGoatIds([]);
      setTimeout(() => setBulkSuccessMsg(null), 4500);
    } catch (err: any) {
      showToast(err.message || 'Failed to apply batch updates', 'error');
    } finally {
      setIsBulkUpdating(false);
    }
  };

  // Fast indexed lookups for sales, breeding and health
  const salesMap = useMemo(() => {
    const map = new Map<string, SaleRecord>();
    for (const s of sales) {
      if (s.goat_id) {
        map.set(s.goat_id.trim().toUpperCase(), s);
      }
    }
    return map;
  }, [sales]);

  const activeBreedingMap = useMemo(() => {
    const map = new Map<string, BreedingRecord>();
    for (const b of breeding) {
      const isConfirmed = b.conception_status === 'Confirmed' || (b as any).status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed';
      const isActive = b.status === 'Active' || !b.status || (b as any).status === 'Confirmed';
      const notDelivered = b.status !== 'Delivered' && b.status !== 'Failed';
      if (b.female_id && isConfirmed && isActive && notDelivered) {
        map.set(b.female_id.trim().toUpperCase(), b);
      }
    }
    return map;
  }, [breeding]);

  const latestHealthMap = useMemo(() => {
    const map = new Map<string, HealthRecord>();
    const sorted = [...health].sort((a, b) => new Date(b.checkup_date).getTime() - new Date(a.checkup_date).getTime());
    for (const h of sorted) {
      const key = (h.goat_id || '').trim().toUpperCase();
      if (key && !map.has(key)) {
        map.set(key, h);
      }
    }
    return map;
  }, [health]);

  // Helper to determine effective goat status, fetching from sales if sold
  const getGoatEffectiveStatus = (goat: GoatRecord): 'Active' | 'Pregnant' | 'Quarantine' | 'Sold' | 'Dead' | 'Deceased' | 'Observation' | 'Under Treatment' | 'Critical' | 'Awaiting Vet' | 'Culled' | 'Culling' => {
    if (goat.status === 'Dead' || (goat.status as any) === 'Deceased') return 'Dead';
    if (goat.status === 'Sold') return 'Sold';
    const cleanTag = goat.tag_number.toUpperCase();
    const cleanName = goat.name ? goat.name.trim().toUpperCase() : '';
    const saleRecord = salesMap.get(cleanTag) || salesMap.get(goat.id.toUpperCase()) || (cleanName ? salesMap.get(cleanName) : undefined);
    if (saleRecord) return 'Sold';
    if (goat.status === 'Quarantine') return 'Quarantine';
    const isCurrentlyBreeding = activeBreedingMap.has(cleanTag) || activeBreedingMap.has(goat.id.toUpperCase());
    if (isCurrentlyBreeding && goat.gender === 'Female') return 'Pregnant';
    if (goat.status === 'Pregnant' && !isCurrentlyBreeding) return 'Active';
    return (goat.status as any) || 'Active';
  };

  const getGoatSaleRecord = (goat: GoatRecord) => {
    const cleanTag = goat.tag_number.toUpperCase();
    const cleanName = goat.name ? goat.name.trim().toUpperCase() : '';
    return salesMap.get(cleanTag) || salesMap.get(goat.id.toUpperCase()) || (cleanName ? salesMap.get(cleanName) : undefined);
  };

  const renderGoatStatusBadge = (status?: string, saleInfo?: SaleRecord) => {
    const s = status || 'Active';
    switch (s) {
      case 'Active':
        return (
          <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-emerald-600 text-white shadow-2xs">
            <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-white shrink-0" />
            <span>Active</span>
          </span>
        );
      case 'Pregnant':
        return (
          <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-teal-600 text-white shadow-2xs">
            <span>Pregnant</span>
          </span>
        );
      case 'Quarantine':
        return (
          <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-amber-500 text-white shadow-2xs">
            <AlertTriangle className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-white shrink-0" />
            <span>Quarantine</span>
          </span>
        );
      case 'Sold':
        return (
          <div className="inline-flex flex-col">
            <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-stone-500 text-white shadow-2xs">
              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-stone-200 shrink-0" />
              <span>Sold</span>
            </span>
            {saleInfo && (
              <span className="text-[9px] sm:text-[10px] text-stone-500 dark:text-stone-400 font-mono mt-0.5">
                {formatCurrency(saleInfo.price)}
              </span>
            )}
          </div>
        );
      case 'Dead':
      case 'Deceased':
        return (
          <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-rose-600 text-white shadow-2xs">
            <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-white shrink-0" />
            <span>Dead / Deceased</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-emerald-600 text-white shadow-2xs">
            <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-white shrink-0" />
            <span>{s}</span>
          </span>
        );
    }
  };

  const getGoatLatestHealth = (goat: GoatRecord): HealthRecord | undefined => {
    const cleanTag = goat.tag_number.trim().toUpperCase();
    const cleanName = goat.name ? goat.name.trim().toUpperCase() : '';
    return latestHealthMap.get(cleanTag) || latestHealthMap.get(goat.id.toUpperCase()) || (cleanName ? latestHealthMap.get(cleanName) : undefined);
  };

  const getGoatHealthStatus = (goat: GoatRecord): {
    status: 'Healthy' | 'Under Treatment' | 'Critical' | 'Observation' | 'Pregnant' | 'Deceased';
    condition?: string;
    treatment?: string;
    date?: string;
    isPregnant?: boolean;
  } => {
    const effectiveHerdStatus = getGoatEffectiveStatus(goat);
    if (effectiveHerdStatus === 'Dead') {
      return { status: 'Deceased', condition: 'Deceased' };
    }

    const latest = getGoatLatestHealth(goat);
    if (latest) {
      const condLower = (latest.condition || '').toLowerCase();

      if (latest.status === 'Critical' || condLower.includes('critical')) {
        return { status: 'Critical', condition: latest.condition, treatment: latest.treatment, date: latest.checkup_date, isPregnant: latest.is_pregnant };
      }
      if (
        latest.status === 'Under Treatment' ||
        condLower.includes('sick') ||
        condLower.includes('fever') ||
        condLower.includes('infection') ||
        condLower.includes('mastitis') ||
        condLower.includes('pneumonia') ||
        condLower.includes('bloat') ||
        condLower.includes('weak')
      ) {
        return { status: 'Under Treatment', condition: latest.condition, treatment: latest.treatment, date: latest.checkup_date, isPregnant: latest.is_pregnant };
      }
      if (latest.status === 'Observation' || effectiveHerdStatus === 'Quarantine') {
        return { status: 'Observation', condition: latest.condition || 'Quarantine protocol', treatment: latest.treatment, date: latest.checkup_date, isPregnant: latest.is_pregnant };
      }
      const cleanTag = goat.tag_number.toUpperCase();
      const isBreeding = activeBreedingMap.has(cleanTag) || activeBreedingMap.has(goat.id.toUpperCase());
      if (
        effectiveHerdStatus === 'Pregnant' ||
        (isBreeding && (latest.is_pregnant || latest.checkup_type === 'Pregnancy Check'))
      ) {
        return { status: 'Pregnant', condition: latest.condition || 'Confirmed In-Kid', treatment: latest.treatment, date: latest.checkup_date, isPregnant: true };
      }
      return { status: 'Healthy', condition: latest.condition || 'Sound & Normal', treatment: latest.treatment, date: latest.checkup_date };
    }

    if (effectiveHerdStatus === 'Quarantine') {
      return { status: 'Observation', condition: 'Quarantine / Isolation' };
    }
    if (effectiveHerdStatus === 'Pregnant') {
      return { status: 'Pregnant', condition: 'Gestation underway', isPregnant: true };
    }

    return { status: 'Healthy', condition: 'Sound & Normal' };
  };

  const renderGoatHealthBadge = (healthInfo: ReturnType<typeof getGoatHealthStatus>) => {
    switch (healthInfo.status) {
      case 'Healthy':
        return (
          <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-emerald-600 text-white shadow-2xs">
            <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-white shrink-0" />
            <span>Healthy</span>
          </span>
        );
      case 'Under Treatment':
        return (
          <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-rose-600 text-white shadow-2xs">
            <HeartPulse className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-white shrink-0" />
            <span>Under Treatment</span>
          </span>
        );
      case 'Critical':
        return (
          <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-rose-700 text-white shadow-2xs">
            <AlertCircle className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-white shrink-0" />
            <span>Critical</span>
          </span>
        );
      case 'Observation':
        return (
          <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-amber-500 text-white shadow-2xs">
            <Activity className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-white shrink-0" />
            <span>Observation</span>
          </span>
        );
      case 'Pregnant':
        return (
          <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-teal-600 text-white shadow-2xs">
            <span>Pregnant</span>
          </span>
        );
      case 'Deceased':
        return (
          <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-stone-600 text-white shadow-2xs">
            <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-stone-300 shrink-0" />
            <span>Deceased</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-stone-600 text-white shadow-2xs">
            <span>{healthInfo.status}</span>
          </span>
        );
    }
  };

  const getGoatStatusDotClass = (status?: string) => {
    switch (status) {
      case 'Pregnant':
        return 'bg-[#0F6E56] dark:bg-[#5DCAA5]';
      case 'Quarantine':
        return 'bg-[#854F0B] dark:bg-[#EF9F27]';
      case 'Sold':
        return 'bg-stone-400';
      case 'Dead':
      case 'Deceased':
        return 'bg-[#A32D2D] dark:bg-[#F09595]';
      case 'Active':
      default:
        return 'bg-[#0F6E56] dark:bg-[#5DCAA5]';
    }
  };

  const today = useMemo(() => new Date(), []);

  const dueSoon = useMemo(() => {
    return breeding.filter(b => {
      if (!b.expected_birth) return false;
      const exp = new Date(b.expected_birth);
      const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return diffDays >= 0 && diffDays <= 7;
    });
  }, [breeding, today]);

  const sickGoats = useMemo(() => {
    return health.filter(
      h =>
        h.condition.toLowerCase().includes('sick') ||
        h.condition.toLowerCase().includes('weak') ||
        h.condition.toLowerCase().includes('fever') ||
        h.status === 'Under Treatment' ||
        h.status === 'Critical'
    );
  }, [health]);

  const totalSalesRevenue = useMemo(() => {
    return sales.reduce((sum, s) => sum + (s.price || 0), 0);
  }, [sales]);

  // Single-pass computation of goat metadata, census metrics and filter counts
  const goatCalculations = useMemo(() => {
    const metaMap = new Map<string, {
      effectiveStatus: ReturnType<typeof getGoatEffectiveStatus>;
      healthInfo: ReturnType<typeof getGoatHealthStatus>;
      saleRecord?: SaleRecord;
    }>();

    let sold = 0;
    let dead = 0;
    let active = 0;
    let pregnant = 0;
    let quarantine = 0;

    const healthCounts = {
      Healthy: 0,
      'Under Treatment': 0,
      Critical: 0,
      Observation: 0,
      Pregnant: 0,
    };

    const breedCounts = new Map<string, number>();

    for (const g of goats) {
      const cleanTag = g.tag_number.toUpperCase();
      const cleanName = g.name ? g.name.trim().toUpperCase() : '';
      const saleRecord = salesMap.get(cleanTag) || salesMap.get(g.id.toUpperCase()) || (cleanName ? salesMap.get(cleanName) : undefined);
      const effectiveStatus = getGoatEffectiveStatus(g);
      const healthInfo = getGoatHealthStatus(g);

      metaMap.set(g.id, { effectiveStatus, healthInfo, saleRecord });

      if (effectiveStatus === 'Sold') sold++;
      else if (effectiveStatus === 'Dead') dead++;
      else if (effectiveStatus === 'Active') active++;
      else if (effectiveStatus === 'Pregnant') pregnant++;
      else if (effectiveStatus === 'Quarantine') quarantine++;

      if (healthInfo.status === 'Healthy') healthCounts.Healthy++;
      else if (healthInfo.status === 'Under Treatment') healthCounts['Under Treatment']++;
      else if (healthInfo.status === 'Critical') healthCounts.Critical++;
      else if (healthInfo.status === 'Observation') healthCounts.Observation++;

      if (healthInfo.status === 'Pregnant' || healthInfo.isPregnant || effectiveStatus === 'Pregnant') {
        healthCounts.Pregnant++;
      }

      if (g.breed) {
        breedCounts.set(g.breed, (breedCounts.get(g.breed) || 0) + 1);
      }
    }

    // Remaining livestock: strictly animals which are not sold, dead, or in quarantine
    const remaining = Math.max(0, active + pregnant);
    const breeds = Array.from(breedCounts.keys()).sort();

    return {
      metaMap,
      soldCount: sold,
      deadGoatCount: dead,
      deceasedCount: (mortalities || []).length,
      activeCount: active,
      pregnantCount: pregnant,
      quarantineCount: quarantine,
      remainingHeadCount: remaining,
      healthCounts,
      breedCounts,
      availableBreeds: breeds,
    };
  }, [goats, salesMap, activeBreedingMap, latestHealthMap, mortalities]);

  // Herd Head Count & Census Reconciliation
  const totalHerdRegistered = goats.length;
  const soldCount = goatCalculations.soldCount;
  const deceasedCount = goatCalculations.deceasedCount;
  const remainingHeadCount = goatCalculations.remainingHeadCount;
  const kidsCount = kidGrowthRecords.length;
  const nursingKidsCount = useMemo(() => kidGrowthRecords.filter(k => k.status === 'Nursing').length, [kidGrowthRecords]);
  const weanedKidsCount = useMemo(() => kidGrowthRecords.filter(k => k.status === 'Weaned').length, [kidGrowthRecords]);

  // Map goats by tag for quick name and detail lookup
  const goatMap = useMemo(() => {
    const map = new Map<string, GoatRecord>();
    for (const g of goats) {
      map.set(g.tag_number.toUpperCase(), g);
      map.set(g.id, g);
      if (g.name) map.set(g.name.trim().toUpperCase(), g);
    }
    return map;
  }, [goats]);

  const availableBreeds = goatCalculations.availableBreeds;

  // Herd Group Performance & Statistics (Groups A, B, C, D)
  const groupStats = useMemo(() => {
    const stats: Record<'A' | 'B' | 'C' | 'D', { count: number; active: number; quarantine: number; totalValue: number }> = {
      A: { count: 0, active: 0, quarantine: 0, totalValue: 0 },
      B: { count: 0, active: 0, quarantine: 0, totalValue: 0 },
      C: { count: 0, active: 0, quarantine: 0, totalValue: 0 },
      D: { count: 0, active: 0, quarantine: 0, totalValue: 0 },
    };
    goats.forEach(g => {
      const raw = (g.group || 'A').toUpperCase();
      const grp = (raw === 'B' || raw === 'C' || raw === 'D') ? (raw as 'B' | 'C' | 'D') : 'A';
      stats[grp].count += 1;
      if (g.status === 'Quarantine') {
        stats[grp].quarantine += 1;
      } else if (g.status !== 'Sold' && g.status !== 'Dead') {
        stats[grp].active += 1;
      }
      stats[grp].totalValue += Number(g.purchase_price) || 0;
    });
    return stats;
  }, [goats]);

  // Search & Status filters
  const filteredGoats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const seen = new Set<string>();
    return goats.filter(g => {
      if (!g || !g.id) return false;
      if (seen.has(g.id)) return false;

      const meta = goatCalculations.metaMap.get(g.id);
      const effectiveStatus = meta?.effectiveStatus || 'Active';
      const healthInfo = meta?.healthInfo || { status: 'Healthy' as const };

      // Filter by ID, Breed, or Current Health Status / Condition / Treatment
      const matchesSearch =
        !q ||
        (g.tag_number || '').toLowerCase().includes(q) ||
        (g.name && g.name.toLowerCase().includes(q)) ||
        (g.breed || '').toLowerCase().includes(q) ||
        (g.gender || '').toLowerCase().includes(q) ||
        (g.seller_name && g.seller_name.toLowerCase().includes(q)) ||
        healthInfo.status.toLowerCase().includes(q) ||
        (healthInfo.condition && healthInfo.condition.toLowerCase().includes(q)) ||
        (healthInfo.treatment && healthInfo.treatment.toLowerCase().includes(q)) ||
        effectiveStatus.toLowerCase().includes(q);

      // Herd Status Filter
      const matchesHerdStatus =
        goatStatusFilter === 'all' ||
        (goatStatusFilter === 'remaining'
          ? effectiveStatus !== 'Sold' && effectiveStatus !== 'Dead' && effectiveStatus !== 'Quarantine'
          : effectiveStatus.toLowerCase() === goatStatusFilter.toLowerCase());

      // Herd Group Filter (Groups A, B, C, D)
      const rawGrp = (g.group || 'A').toUpperCase();
      const effectiveGrp = (rawGrp === 'B' || rawGrp === 'C' || rawGrp === 'D') ? rawGrp : 'A';
      const matchesGroup =
        goatGroupFilter === 'all' || effectiveGrp === goatGroupFilter;

      // Health Status Filter
      const matchesHealthStatus =
        goatHealthFilter === 'all' ||
        (goatHealthFilter === 'Healthy' && healthInfo.status === 'Healthy') ||
        (goatHealthFilter === 'Under Treatment' && healthInfo.status === 'Under Treatment') ||
        (goatHealthFilter === 'Critical' && healthInfo.status === 'Critical') ||
        (goatHealthFilter === 'Observation' && healthInfo.status === 'Observation') ||
        (goatHealthFilter === 'Pregnant' && (healthInfo.status === 'Pregnant' || healthInfo.isPregnant || effectiveStatus === 'Pregnant'));

      // Breed Filter
      const matchesBreed =
        goatBreedFilter === 'all' ||
        (g.breed || '').toLowerCase() === goatBreedFilter.toLowerCase();

      const isMatch = matchesSearch && matchesHerdStatus && matchesGroup && matchesHealthStatus && matchesBreed;
      if (isMatch) {
        seen.add(g.id);
        return true;
      }
      return false;
    });
  }, [goats, goatCalculations.metaMap, searchQuery, goatStatusFilter, goatGroupFilter, goatHealthFilter, goatBreedFilter]);

  const handleOpenKiddingModal = (b: BreedingRecord) => {
    setSelectedBreedingForDelivery(b);
  };

  const filteredBreeding = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const todayMidnight = new Date();
    todayMidnight.setHours(0, 0, 0, 0);

    return breeding
      .filter(b => {
        // Delivered does are removed from breeding records
        if (b.status === 'Delivered') return false;
        if (!matchesDateFilter(b.mating_date, dateFilter)) return false;
        const female = goatMap.get(b.female_id.toUpperCase());
        const male = goatMap.get(b.male_id.toUpperCase());
        return (
          !q ||
          b.female_id.toLowerCase().includes(q) ||
          b.male_id.toLowerCase().includes(q) ||
          (female?.name && female.name.toLowerCase().includes(q)) ||
          (male?.name && male.name.toLowerCase().includes(q)) ||
          (b.status && b.status.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        const getRemaining = (rec: BreedingRecord) => {
          if (!rec.expected_birth) return 99999;
          const exp = new Date(rec.expected_birth);
          exp.setHours(0, 0, 0, 0);
          return Math.ceil((exp.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
        };
        return getRemaining(a) - getRemaining(b);
      });
  }, [breeding, searchQuery, goatMap, dateFilter]);

  const filteredHealth = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return health.filter(h => {
      const matchedGoat = goatMap.get(h.goat_id.toUpperCase());
      const goatName = matchedGoat?.name || '';

      const matchesSearch =
        !q ||
        h.goat_id.toLowerCase().includes(q) ||
        goatName.toLowerCase().includes(q) ||
        (h.status && h.status.toLowerCase().includes(q)) ||
        h.condition.toLowerCase().includes(q) ||
        h.treatment.toLowerCase().includes(q) ||
        (h.checkup_type && h.checkup_type.toLowerCase().includes(q)) ||
        (h.vet_name && h.vet_name.toLowerCase().includes(q)) ||
        (h.is_pregnant && 'pregnant'.includes(q));

      const matchesStatus =
        healthStatusFilter === 'all' ||
        (healthStatusFilter === 'Healthy' && (h.status === 'Healthy' || h.condition.toLowerCase().includes('healthy') || h.condition.toLowerCase().includes('good'))) ||
        (healthStatusFilter === 'Under Treatment' && (h.status === 'Under Treatment' || h.condition.toLowerCase().includes('sick') || h.condition.toLowerCase().includes('weak') || h.condition.toLowerCase().includes('fever'))) ||
        (healthStatusFilter === 'Pregnancy Check' && (h.checkup_type === 'Pregnancy Check' || h.is_pregnant)) ||
        (healthStatusFilter === 'Critical' && (h.status === 'Critical' || h.condition.toLowerCase().includes('critical')));

      return matchesSearch && matchesStatus && matchesDateFilter(h.checkup_date || (h as any).date, dateFilter);
    });
  }, [health, searchQuery, healthStatusFilter, goatMap, dateFilter]);

  const filteredMilk = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return milk.filter(m => {
      if (!matchesDateFilter(m.date, dateFilter)) return false;
      if (!q) return true;
      return (
        m.goat_id.toLowerCase().includes(q) ||
        m.date.toLowerCase().includes(q)
      );
    });
  }, [milk, searchQuery, dateFilter]);

  const filteredSales = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return sales.filter(s => {
      if (!matchesDateFilter(s.sale_date, dateFilter)) return false;
      if (!q) return true;
      return (
        s.goat_id.toLowerCase().includes(q) ||
        s.buyer_name.toLowerCase().includes(q) ||
        (s.invoice_number || '').toLowerCase().includes(q)
      );
    });
  }, [sales, searchQuery, dateFilter]);

  const healthFilterCounts = useMemo(() => {
    let healthy = 0;
    let underTreatment = 0;
    let pregnancyCheck = 0;
    let critical = 0;

    for (const h of health) {
      const condLower = h.condition.toLowerCase();
      if (h.status === 'Healthy' || condLower.includes('healthy') || condLower.includes('good')) {
        healthy++;
      }
      if (h.status === 'Under Treatment' || condLower.includes('sick') || condLower.includes('weak') || condLower.includes('fever')) {
        underTreatment++;
      }
      if (h.checkup_type === 'Pregnancy Check' || h.is_pregnant) {
        pregnancyCheck++;
      }
      if (h.status === 'Critical' || condLower.includes('critical')) {
        critical++;
      }
    }

    return {
      Healthy: healthy,
      'Under Treatment': underTreatment,
      'Pregnancy Check': pregnancyCheck,
      Critical: critical,
    };
  }, [health]);

  // High quality Excel, CSV & PDF export with defined headings
  const handleExportData = async (
    tab: TabType | 'selected-goats',
    format: 'excel' | 'csv' | 'pdf' = 'excel',
    customData?: any[]
  ) => {
    let rows: Record<string, any>[] = [];
    let baseFilename = '';
    let sheetTitle = '';

    // Special handling for Herd Registry (Goats) to match exact PDF & Excel user templates
    if (tab === 'goats' || tab === 'selected-goats') {
      const targetGoats: GoatRecord[] = customData || (tab === 'selected-goats' ? goats : (filteredGoats.length > 0 ? filteredGoats : goats));
      if (!targetGoats || targetGoats.length === 0) {
        showToast('No herd records available to export.', 'info');
        return;
      }
      const baseFilename = tab === 'selected-goats' ? 'selected_goats_registry' : 'herd_goats_registry';

      if (format === 'excel') {
        downloadHerdRegistryExcel(
          targetGoats,
          user?.farm_name || farmName || 'Lula Farm'
        );
        showToast(`Exported ${targetGoats.length} herd records to Excel (.xlsx) matching official template.`, 'success');
        return;
      }

      if (format === 'pdf') {
        exportHerdRegistryPDF({
          goats: targetGoats,
          farmName: user?.farm_name || farmName || 'Lula Farm',
          userEmail: user?.email || 'farmlula7@gmail.com',
          farmLocation: user?.location || 'Sidindi, Kenya',
          farmLogo: user?.logo_url,
          filename: baseFilename,
        });
        showToast(`Downloaded official PDF for ${targetGoats.length} herd records.`, 'success');
        return;
      }

      if (format === 'csv') {
        downloadHerdRegistryCSV(targetGoats, baseFilename);
        showToast(`Exported ${targetGoats.length} herd records to CSV.`, 'success');
        return;
      }
    }

    if (tab === 'selected-goats' || (tab === 'goats' && customData)) {
      const targetGoats = customData || goats;
      rows = formatGoatsForExcel(targetGoats);
      baseFilename = `selected_goats_registry`;
      sheetTitle = 'Selected Goats';
    } else if (tab === 'goats') {
      const targetGoats = customData || (filteredGoats.length > 0 ? filteredGoats : goats);
      rows = formatGoatsForExcel(targetGoats);
      baseFilename = `herd_goats_registry`;
      sheetTitle = 'Herd Registry';
    } else if (tab === 'breeding') {
      const targetBreeding = customData || (filteredBreeding.length > 0 ? filteredBreeding : breeding);
      rows = formatBreedingForExcel(targetBreeding, goats);
      baseFilename = `breeding_gestation_records`;
      sheetTitle = 'Breeding Records';
    } else if (tab === 'health') {
      const targetHealth = customData || (filteredHealth.length > 0 ? filteredHealth : health);
      rows = formatHealthForExcel(targetHealth, goats);
      baseFilename = `health_veterinary_records`;
      sheetTitle = 'Health Records';
    } else if (tab === 'milk') {
      const targetMilk = customData || (filteredMilk.length > 0 ? filteredMilk : milk);
      rows = formatMilkForExcel(targetMilk, goats);
      baseFilename = `milk_production_harvests`;
      sheetTitle = 'Milk Records';
    } else if (tab === 'sales') {
      const targetSales = customData || (filteredSales.length > 0 ? filteredSales : sales);
      rows = formatSalesForExcel(targetSales, goats);
      baseFilename = `sales_dispatches_ledger`;
      sheetTitle = 'Sales Ledger';
    } else if (tab === 'kids') {
      const targetKids = customData || kidGrowthRecords;
      rows = targetKids.map((k: any) => ({
        'Kid Tag': k.kid_tag,
        'Name': k.kid_name || '—',
        'Gender': k.gender,
        'Breed': k.breed,
        'Date of Birth': k.dob,
        'Birth Weight (kg)': k.birth_weight_kg,
        'Current Weight (kg)': k.current_weight_kg || '—',
        'Dam Tag': k.dam_tag || '—',
        'Sire Tag': k.sire_tag || '—',
        'Nursery Status': k.status,
        'Notes': k.notes || '—',
      }));
      baseFilename = `nursery_kids_growth_records`;
      sheetTitle = 'Kids Nursery Records';
    }

    if (rows.length === 0) {
      showToast(`No ${tab} records available to export.`, 'info');
      return;
    }

    const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';

    if (tab === 'sales') {
      const targetSales = customData || (filteredSales.length > 0 ? filteredSales : sales);
      if (format === 'excel') {
        await downloadSalesReportExcel(targetSales, goats, resolvedFarmName, undefined, `${targetSales.length} Sale(s)`, baseFilename);
        showToast(`Exported ${targetSales.length} Sales records to Excel (.xlsx).`, 'success');
        return;
      }
      if (format === 'pdf') {
        const logoData = await resolveFarmLogoDataUrl(user?.logo_url);
        exportSalesReportPDF({
          sales: targetSales,
          goats,
          farmName: resolvedFarmName,
          userEmail: user?.email || 'farmlula7@gmail.com',
          farmLocation: user?.location || 'Sidindi, Kenya',
          farmLogo: logoData || undefined,
          periodStr: `${targetSales.length} Sale(s)`,
          filename: baseFilename,
        });
        showToast(`Downloaded branded PDF for ${targetSales.length} Sales records.`, 'success');
        return;
      }
    }

    const headers = Object.keys(rows[0]);
    const statusColIdx = headers.findIndex(h => /status|pregnant/i.test(h));
    const numericColIndexes = headers
      .map((h, i) => (typeof rows[0][h] === 'number' || /\(l\)|liters|\(kes\)|weight/i.test(h) ? i : -1))
      .filter(i => i >= 0);

    if (format === 'excel') {
      const ok = await downloadBrandedExcel({
        farmName: resolvedFarmName,
        filename: baseFilename,
        sheets: [
          {
            sheetName: sheetTitle,
            title: sheetTitle,
            columns: [
              { header: 'No', width: 7, align: 'center' },
              ...headers.map((h, idx) => ({
                header: h,
                width: Math.min(Math.max(h.length + 5, 16), 30),
                align: (numericColIndexes.includes(idx) ? 'right' : 'left') as 'left' | 'right',
                bold: idx === 0,
                statusStyled: idx === statusColIdx,
                numFmt: typeof rows[0][h] === 'number' ? '#,##0.##' : undefined,
              })),
            ],
            rows: rows.map((r, idx) => [idx + 1, ...headers.map(h => r[h] ?? '—')]),
          },
        ],
      });
      if (ok) {
        showToast(`Exported ${rows.length} ${sheetTitle} records to Excel (.xlsx).`, 'success');
      }
    } else if (format === 'csv') {
      downloadCsvWithProperHeadings(rows, baseFilename);
      showToast(`Exported ${rows.length} ${sheetTitle} records to CSV.`, 'success');
    } else if (format === 'pdf') {
      const filterSummary = searchQuery ? `Filter: "${searchQuery}"` : `${rows.length} Total Records`;
      const ok = await exportBrandedSectionPDF({
        title: sheetTitle.toUpperCase(),
        subtitle: filterSummary,
        orientation: 'landscape',
        farmName: resolvedFarmName,
        userEmail: user?.email || 'farmlula7@gmail.com',
        farmLocation: user?.location || 'Sidindi, Kenya',
        farmLogo: user?.logo_url,
        filename: baseFilename,
        sections: [
          {
            headers: ['NO', ...headers.map(h => h.toUpperCase())],
            rows: rows.map((r, idx) => [idx + 1, ...headers.map(h => r[h] ?? '—')]),
            statusColumnIndexes: statusColIdx >= 0 ? [statusColIdx + 1] : [],
            rightAlignColumnIndexes: numericColIndexes.map(i => i + 1),
          },
        ],
      });
      if (ok) {
        showToast(`Downloaded branded PDF for ${rows.length} ${sheetTitle} records.`, 'success');
      }
    }
  };

  // Backwards compatible exportToCSV
  const exportToCSV = (data: any[], filename: string) => {
    handleExportData(activeTab, 'csv', data);
  };

  // -------------------------------------------------------------
  // HERD RECORDS: KIDS
  // -------------------------------------------------------------
  if ((activeTab as string) === "kids") {
    return (
      <div className="w-full px-3.5 sm:px-5 lg:px-6 py-4 sm:py-6 space-y-6 animate-in fade-in duration-200">
        <HerdRecordsHeaderTemplate
          farmName={farmName}
          userName={user?.owner_name}
          activeTab="kids"
          isOwner={isOwner}
        />
                {/* Kids Tracker Component */}
        <KidGrowthTracker />
      </div>
    );
  }


  // -------------------------------------------------------------
  // HERD RECORDS: GOATS REGISTRY (Contains all animals on the farm)
  // -------------------------------------------------------------
  return (
    <div className="w-full px-3.5 sm:px-5 lg:px-6 py-4 sm:py-6 space-y-6">
      {/* Header */}
      <HerdRecordsHeaderTemplate
        farmName={farmName}
        userName={user?.owner_name}
        activeTab="goats"
        isOwner={isOwner}
      />

      {/* Action Toolbar & Filters */}
      <div className="flex flex-col gap-3">
        {activeTab !== 'advisor' && (
          <div className="flex flex-col gap-2.5 bg-emerald-50/45 dark:bg-[#131F1A] p-3 rounded-2xl border border-white dark:border-stone-800">
            {/* Row 1: Period Filter + Search Input + Status & Breed Dropdown Filters */}
            <div className="flex flex-wrap items-center gap-2.5">
              {activeTab !== 'goats' && (
                <PeriodFilterControls
                  value={dateFilter}
                  onApply={setDateFilter}
                  idPrefix={`records-${activeTab}-period`}
                />
              )}
              {/* Search Bar */}
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-emerald-600/70 dark:text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="input-record-search"
                  type="text"
                  placeholder="Search tag, breed, or name..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-9 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs sm:text-sm text-stone-800 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600 shadow-2xs transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    id="btn-clear-search"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-full hover:bg-stone-100 dark:hover:bg-stone-700 cursor-pointer"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Herd Records Status & Breed Dropdowns */}
              {activeTab === 'goats' && (() => {
                const activeStatusKey =
                  goatHealthFilter !== 'all'
                    ? `health:${goatHealthFilter}`
                    : goatStatusFilter !== 'all'
                    ? `status:${goatStatusFilter}`
                    : 'all';

                const activeStatusLabel =
                  goatHealthFilter !== 'all'
                    ? goatHealthFilter
                    : goatStatusFilter === 'all'
                    ? 'All Statuses'
                    : goatStatusFilter === 'remaining'
                    ? 'Active & Pregnant'
                    : goatStatusFilter;

                const statusOptions: Array<{
                  key: string;
                  label: string;
                  count: number;
                  onSelect: () => void;
                }> = [
                  {
                    key: 'all',
                    label: 'All Statuses',
                    count: goats.length,
                    onSelect: () => {
                      setGoatStatusFilter('all');
                      setGoatHealthFilter('all');
                    },
                  },
                  {
                    key: 'status:Active',
                    label: 'Active',
                    count: goatCalculations.activeCount,
                    onSelect: () => {
                      setGoatStatusFilter('Active');
                      setGoatHealthFilter('all');
                    },
                  },
                  {
                    key: 'status:Pregnant',
                    label: 'Pregnant',
                    count: goatCalculations.pregnantCount,
                    onSelect: () => {
                      setGoatStatusFilter('Pregnant');
                      setGoatHealthFilter('all');
                    },
                  },
                  {
                    key: 'status:Quarantine',
                    label: 'Quarantine',
                    count: goatCalculations.quarantineCount,
                    onSelect: () => {
                      setGoatStatusFilter('Quarantine');
                      setGoatHealthFilter('all');
                    },
                  },
                  {
                    key: 'health:Under Treatment',
                    label: 'Under Treatment',
                    count: goatCalculations.healthCounts['Under Treatment'],
                    onSelect: () => {
                      setGoatStatusFilter('all');
                      setGoatHealthFilter('Under Treatment');
                    },
                  },
                  {
                    key: 'health:Observation',
                    label: 'Observation',
                    count: goatCalculations.healthCounts.Observation,
                    onSelect: () => {
                      setGoatStatusFilter('all');
                      setGoatHealthFilter('Observation');
                    },
                  },
                  {
                    key: 'health:Critical',
                    label: 'Critical',
                    count: goatCalculations.healthCounts.Critical,
                    onSelect: () => {
                      setGoatStatusFilter('all');
                      setGoatHealthFilter('Critical');
                    },
                  },
                  {
                    key: 'status:Sold',
                    label: 'Sold',
                    count: goatCalculations.soldCount,
                    onSelect: () => {
                      setGoatStatusFilter('Sold');
                      setGoatHealthFilter('all');
                    },
                  },
                  {
                    key: 'status:Dead',
                    label: 'Dead',
                    count: goatCalculations.deadGoatCount,
                    onSelect: () => {
                      setGoatStatusFilter('Dead');
                      setGoatHealthFilter('all');
                    },
                  },
                ];

                const isStatusFiltered = activeStatusKey !== 'all';
                const isBreedFiltered = goatBreedFilter !== 'all';
                const hasAnyFilter =
                  isStatusFiltered || isBreedFiltered || goatGroupFilter !== 'all' || Boolean(searchQuery.trim());

                return (
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                    {/* Status Filter Dropdown */}
                    <div className="relative flex-1 sm:flex-none" ref={statusMenuRef}>
                      <button
                        type="button"
                        id="btn-filter-status-dropdown"
                        onClick={() => {
                          setIsStatusMenuOpen(prev => !prev);
                          setIsBreedMenuOpen(false);
                        }}
                        aria-haspopup="listbox"
                        aria-expanded={isStatusMenuOpen}
                        className={`w-full sm:w-auto sm:min-w-[162px] inline-flex items-center justify-between gap-2 px-3 py-2 bg-white dark:bg-stone-800 rounded-xl text-xs sm:text-sm font-medium transition-all shadow-2xs cursor-pointer border ${
                          isStatusMenuOpen || isStatusFiltered
                            ? 'border-emerald-600 dark:border-emerald-500 ring-2 ring-emerald-500/15 text-stone-900 dark:text-white'
                            : 'border-stone-200 dark:border-stone-700 hover:border-stone-300 dark:hover:border-stone-600 text-stone-700 dark:text-stone-200'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 truncate">
                          <Filter
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isStatusMenuOpen || isStatusFiltered
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-stone-400 dark:text-stone-500'
                            }`}
                          />
                          <span className="truncate">{activeStatusLabel}</span>
                        </span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 shrink-0 text-stone-400 transition-transform ${
                            isStatusMenuOpen ? 'rotate-180 text-emerald-600 dark:text-emerald-400' : ''
                          }`}
                        />
                      </button>

                      {isStatusMenuOpen && (
                        <div
                          role="listbox"
                          aria-label="Filter herd by status"
                          className="absolute right-0 left-0 sm:left-auto mt-1.5 sm:w-56 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 shadow-xl py-1 z-30 max-h-72 overflow-y-auto animate-in fade-in zoom-in-95 duration-100"
                        >
                          {statusOptions.map(opt => {
                            const isSelected = activeStatusKey === opt.key;
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => {
                                  opt.onSelect();
                                  setIsStatusMenuOpen(false);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs sm:text-sm transition-colors text-left cursor-pointer ${
                                  isSelected
                                    ? 'bg-emerald-600 text-white font-semibold'
                                    : 'text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                                }`}
                              >
                                <span className="truncate">{opt.label}</span>
                                <span
                                  className={`text-[11px] font-mono tabular-nums ${
                                    isSelected ? 'text-emerald-100' : 'text-stone-400 dark:text-stone-500'
                                  }`}
                                >
                                  {opt.count}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Breed Filter Dropdown */}
                    <div className="relative flex-1 sm:flex-none" ref={breedMenuRef}>
                      <button
                        type="button"
                        id="btn-filter-breed-dropdown"
                        onClick={() => {
                          setIsBreedMenuOpen(prev => !prev);
                          setIsStatusMenuOpen(false);
                        }}
                        aria-haspopup="listbox"
                        aria-expanded={isBreedMenuOpen}
                        className={`w-full sm:w-auto sm:min-w-[158px] inline-flex items-center justify-between gap-2 px-3 py-2 bg-white dark:bg-stone-800 rounded-xl text-xs sm:text-sm font-medium transition-all shadow-2xs cursor-pointer border ${
                          isBreedMenuOpen || isBreedFiltered
                            ? 'border-emerald-600 dark:border-emerald-500 ring-2 ring-emerald-500/15 text-stone-900 dark:text-white'
                            : 'border-stone-200 dark:border-stone-700 hover:border-stone-300 dark:hover:border-stone-600 text-stone-700 dark:text-stone-200'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 truncate">
                          <Tag
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isBreedMenuOpen || isBreedFiltered
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-stone-400 dark:text-stone-500'
                            }`}
                          />
                          <span className="truncate">
                            {isBreedFiltered ? goatBreedFilter : 'All Breeds'}
                          </span>
                        </span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 shrink-0 text-stone-400 transition-transform ${
                            isBreedMenuOpen ? 'rotate-180 text-emerald-600 dark:text-emerald-400' : ''
                          }`}
                        />
                      </button>

                      {isBreedMenuOpen && (
                        <div
                          role="listbox"
                          aria-label="Filter herd by breed"
                          className="absolute right-0 left-0 sm:left-auto mt-1.5 sm:w-56 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 shadow-xl py-1 z-30 max-h-72 overflow-y-auto animate-in fade-in zoom-in-95 duration-100"
                        >
                          <button
                            type="button"
                            role="option"
                            aria-selected={goatBreedFilter === 'all'}
                            onClick={() => {
                              setGoatBreedFilter('all');
                              setIsBreedMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs sm:text-sm transition-colors text-left cursor-pointer ${
                              goatBreedFilter === 'all'
                                ? 'bg-emerald-600 text-white font-semibold'
                                : 'text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                            }`}
                          >
                            <span className="truncate">All Breeds</span>
                            <span
                              className={`text-[11px] font-mono tabular-nums ${
                                goatBreedFilter === 'all' ? 'text-emerald-100' : 'text-stone-400 dark:text-stone-500'
                              }`}
                            >
                              {goats.length}
                            </span>
                          </button>

                          {availableBreeds.map(breed => {
                            const isSelected = goatBreedFilter.toLowerCase() === breed.toLowerCase();
                            const count = goatCalculations.breedCounts.get(breed) || 0;
                            return (
                              <button
                                key={breed}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => {
                                  setGoatBreedFilter(breed);
                                  setIsBreedMenuOpen(false);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs sm:text-sm transition-colors text-left cursor-pointer ${
                                  isSelected
                                    ? 'bg-emerald-600 text-white font-semibold'
                                    : 'text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                                }`}
                              >
                                <span className="truncate">{breed}</span>
                                <span
                                  className={`text-[11px] font-mono tabular-nums ${
                                    isSelected ? 'text-emerald-100' : 'text-stone-400 dark:text-stone-500'
                                  }`}
                                >
                                  {count}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {hasAnyFilter && (
                      <button
                        type="button"
                        id="btn-reset-herd-filters"
                        onClick={() => {
                          setSearchQuery('');
                          setGoatStatusFilter('all');
                          setGoatHealthFilter('all');
                          setGoatBreedFilter('all');
                          setGoatGroupFilter('all');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white hover:bg-white dark:hover:bg-stone-800 border border-transparent hover:border-stone-200 dark:hover:border-stone-700 transition-colors cursor-pointer shrink-0"
                        title="Reset all herd filters"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Row 2: Live Filtered Count + Actions (Add Goat, Import, Export, Batch Select) */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
                {activeTab === 'goats' ? (
                  <span>
                    Showing <span className="font-bold text-stone-800 dark:text-stone-100 font-mono">{filteredGoats.length}</span> of{' '}
                    <span className="font-semibold font-mono">{goats.length}</span> animals
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {/* Primary Add Button */}
                <button
                  type="button"
                  id="btn-tab-add-manually"
                  onClick={() => onOpenAddModal('goat')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Goat</span>
                </button>

                {/* Import Dropdown */}
                {activeTab === 'goats' && (
                  <div className="relative" ref={importMenuRef}>
                    <button
                      type="button"
                      id={`btn-import-${activeTab}`}
                      onClick={() => setIsImportMenuOpen(prev => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 border border-white dark:border-stone-800 text-stone-700 dark:text-stone-200 text-xs font-semibold rounded-xl transition-colors shadow-2xs cursor-pointer shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Import</span>
                      <ChevronDown className={`w-3 h-3 text-stone-400 transition-transform ${isImportMenuOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {isImportMenuOpen && (
                      <div className="absolute right-0 mt-1.5 w-48 rounded-xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-xl py-1 z-30 animate-in fade-in zoom-in-95 duration-100">
                        <button
                          type="button"
                          id={`btn-upload-${activeTab}-tab`}
                          onClick={() => {
                            setIsImportMenuOpen(false);
                            handleOpenTabExcelUpload(activeTab);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-xs text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-black dark:hover:text-white transition-colors text-left cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Upload (Excel/CSV)</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Export Dropdown (Excel, CSV, PDF, Duration Report) */}
                <div className="relative" ref={exportMenuRef}>
                  <button
                    type="button"
                    id="btn-export-dropdown"
                    onClick={() => setIsExportMenuOpen(prev => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 border border-white dark:border-stone-800 text-stone-700 dark:text-stone-200 text-xs font-semibold rounded-xl transition-colors shadow-2xs cursor-pointer shrink-0"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Export</span>
                    <ChevronDown className={`w-3 h-3 text-stone-400 transition-transform ${isExportMenuOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isExportMenuOpen && (
                    <div className="absolute right-0 mt-1.5 w-48 rounded-xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-xl py-1 z-30 animate-in fade-in zoom-in-95 duration-100">
                      <button
                        type="button"
                        id="btn-export-excel-tab"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          handleExportData(activeTab, 'excel');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-black dark:hover:text-white transition-colors text-left cursor-pointer"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Excel (.xlsx)</span>
                      </button>
                      <button
                        type="button"
                        id="btn-export-csv"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          handleExportData(activeTab, 'csv');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors text-left cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-stone-500" />
                        <span>CSV (.csv)</span>
                      </button>
                      <button
                        type="button"
                        id="btn-export-pdf-tab"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          handleExportData(activeTab, 'pdf');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-stone-700 dark:text-stone-200 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-300 transition-colors text-left cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-rose-500" />
                        <span>PDF Document</span>
                      </button>
                      <div className="h-px bg-stone-100 dark:bg-stone-700 my-1" />
                      <button
                        type="button"
                        id="btn-tab-open-report"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          setIsReportModalOpen(true);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors text-left cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-stone-600 dark:text-stone-400" />
                        <span>Duration Report</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Batch Select (when on goats tab) */}
                {activeTab === 'goats' && (
                  <button
                    type="button"
                    id="btn-toggle-bulk-mode"
                    onClick={() => {
                      setIsBulkMode(prev => !prev);
                      setSelectedGoatIds([]);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors shadow-2xs cursor-pointer shrink-0 ${
                      isBulkMode
                        ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/20'
                        : 'bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 border border-white dark:border-stone-800'
                    }`}
                    title="Toggle batch selection checkboxes"
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>{isBulkMode ? 'Batch (Active)' : 'Batch Select'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* HERD GROUPS HUB: Automated Group Distribution (Groups A, B, C, D) */}
            {activeTab === 'goats' && (
              <div className="pt-2.5 pb-2 border-t border-white dark:border-stone-800">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-xs font-bold text-stone-800 dark:text-stone-200 uppercase tracking-wider">
                      Herd Groups
                    </span>
                    <span className="text-[11px] text-stone-500 dark:text-stone-400">
                      (4 Production Groups: A, B, C, D)
                    </span>
                  </div>
                  {goatGroupFilter !== 'all' && (
                    <button
                      type="button"
                      id="btn-show-all-groups"
                      onClick={() => setGoatGroupFilter('all')}
                      className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      View All Groups
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <button
                    type="button"
                    id="btn-group-filter-all"
                    onClick={() => setGoatGroupFilter('all')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      goatGroupFilter === 'all'
                        ? 'bg-[#0e382c] text-white dark:bg-emerald-600 dark:text-white border-transparent shadow-xs'
                        : 'bg-white dark:bg-stone-850 hover:bg-stone-100/70 dark:hover:bg-stone-800/50 text-stone-700 dark:text-stone-300 border-white dark:border-stone-800'
                    }`}
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wider opacity-80">All Stock</div>
                    <div className="text-lg font-black font-mono mt-0.5">{goats.length}</div>
                    <div className="text-[10px] opacity-75">All 4 groups combined</div>
                  </button>

                  {(['A', 'B', 'C', 'D'] as const).map(grp => {
                    const stats = groupStats[grp];
                    const isSelected = goatGroupFilter === grp;
                    const colorScheme =
                      grp === 'A'
                        ? { border: 'border-white dark:border-stone-800', selected: 'bg-[#0e382c] text-white border-transparent', text: 'text-emerald-800 dark:text-emerald-300', bg: 'bg-emerald-50/70 dark:bg-emerald-950/30' }
                        : grp === 'B'
                        ? { border: 'border-white dark:border-stone-800', selected: 'bg-teal-700 text-white border-transparent', text: 'text-teal-700 dark:text-teal-300', bg: 'bg-teal-50/70 dark:bg-teal-950/30' }
                        : grp === 'C'
                        ? { border: 'border-amber-200 dark:border-amber-800', selected: 'bg-amber-600 text-white border-transparent', text: 'text-amber-700 dark:text-amber-300', bg: 'bg-amber-50/50 dark:bg-amber-950/20' }
                        : { border: 'border-white dark:border-stone-800', selected: 'bg-emerald-700 text-white border-transparent', text: 'text-emerald-700 dark:text-emerald-300', bg: 'bg-emerald-50/50 dark:bg-emerald-950/20' };

                    return (
                      <button
                        key={grp}
                        type="button"
                        id={`btn-group-filter-${grp}`}
                        onClick={() => setGoatGroupFilter(grp)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? `${colorScheme.selected} shadow-xs font-bold`
                            : `${colorScheme.bg} hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 ${colorScheme.border}`
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wider">Group {grp}</span>
                          {stats.quarantine > 0 && (
                            <span className={`text-[8px] sm:text-[9px] px-1 sm:px-1.5 py-0.2 rounded-full font-bold ${
                              isSelected ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            }`}>
                              {stats.quarantine} in 30d Q
                            </span>
                          )}
                        </div>
                        <div className="text-lg font-black font-mono mt-0.5">{stats.count}</div>
                        <div className={`text-[10px] truncate ${isSelected ? 'text-white/80' : 'text-stone-500 dark:text-stone-400'}`}>
                          {stats.active} active
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}


          </div>
        )}
      </div>

      {/* Animated Tab Content Container */}
      <div key={activeTab} className="animate-in fade-in duration-200">
        {/* TAB 1: GOATS */}
        {activeTab === 'goats' && (
        <>
          {/* Enhanced Batch Action Bar for Goats */}
          {selectedGoatIds.length > 0 && (
            <div className="sticky top-16 z-20 bg-[#062E24] dark:bg-[#0B231C] text-white border border-white rounded-2xl p-4 mb-4 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-white">
                  <Layers className="w-5 h-5 text-emerald-400" />
                </span>
                <div>
                  <div className="text-xs font-bold text-white flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span>Batch Selection Active</span>
                    <span className="px-1.5 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-bold bg-emerald-500 text-stone-950">
                      {selectedGoatIds.length} of {filteredGoats.length} Selected
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-300">
                    Apply bulk status modifications or permanently delete selected goat records.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
                <button
                  type="button"
                  id="btn-batch-select-all"
                  onClick={() => {
                    if (selectedGoatIds.length === filteredGoats.length) {
                      setSelectedGoatIds([]);
                    } else {
                      setSelectedGoatIds(filteredGoats.map(g => g.id));
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 transition-colors"
                >
                  {selectedGoatIds.length === filteredGoats.length && filteredGoats.length > 0 ? 'Deselect All' : 'Select All Filtered'}
                </button>

                {/* Batch Status Dropdown & Apply */}
                {isOwner && (
                  <>
                    <div className="flex items-center gap-1.5 bg-stone-800 border border-stone-700 rounded-xl px-2.5 py-1">
                      <span className="text-xs font-medium text-stone-400">Status:</span>
                      <select
                        id="select-bulk-status"
                        value={bulkStatusTarget}
                        onChange={e => setBulkStatusTarget(e.target.value as any)}
                        className="text-xs font-bold bg-transparent text-white focus:outline-none cursor-pointer"
                      >
                        <option value="Quarantine" className="bg-stone-900 text-white">Quarantine</option>
                        <option value="Active" className="bg-stone-900 text-white">Active</option>
                        <option value="Pregnant" className="bg-stone-900 text-white">Pregnant</option>
                        <option value="Sold" className="bg-stone-900 text-white">Sold</option>
                        <option value="Dead" className="bg-stone-900 text-white">Dead (Culled / Deceased)</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      id="btn-apply-bulk-update"
                      disabled={selectedGoatIds.length === 0 || isBulkUpdating}
                      onClick={async () => {
                        if (selectedGoatIds.length === 0) return;
                        setIsBulkUpdating(true);
                        try {
                          await runWithLoading(
                            () => bulkUpdateGoats(selectedGoatIds, { status: bulkStatusTarget }),
                            `Updating ${selectedGoatIds.length} goat(s) to "${bulkStatusTarget}"...`,
                            'Syncing herd status with farm ledger'
                          );
                          showToast(`Updated herd status to "${bulkStatusTarget}" for ${selectedGoatIds.length} goat(s).`, 'success');
                          if (bulkStatusTarget === 'Quarantine') {
                            setBulkSuccessMsg(`Isolated ${selectedGoatIds.length} goat(s) to "Quarantine". Automated 7-day and 14-day checkup tasks scheduled.`);
                          } else {
                            setBulkSuccessMsg(`Successfully updated ${selectedGoatIds.length} goat(s) to "${bulkStatusTarget}".`);
                          }
                          setSelectedGoatIds([]);
                          setTimeout(() => setBulkSuccessMsg(null), 4500);
                        } catch (e: any) {
                          showToast(e.message || 'Failed to update selected goats', 'error');
                        } finally {
                          setIsBulkUpdating(false);
                        }
                      }}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold text-white transition-all shadow-xs flex items-center gap-1.5 ${
                        selectedGoatIds.length === 0 || isBulkUpdating
                          ? 'bg-stone-700 text-stone-400 cursor-not-allowed opacity-60'
                          : 'bg-emerald-600 hover:bg-emerald-500 active:scale-98'
                      }`}
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                      <span>{isBulkUpdating ? 'Updating...' : `Update Status (${selectedGoatIds.length})`}</span>
                    </button>

                    {/* Batch Edit Details Modal Trigger */}
                    <button
                      type="button"
                      id="btn-open-batch-edit-modal"
                      disabled={selectedGoatIds.length === 0 || isBulkUpdating}
                      onClick={() => setIsBatchEditModalOpen(true)}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-500 active:scale-98 text-white transition-all shadow-xs flex items-center gap-1.5"
                      title="Update multiple fields (status, breed, gender, weight) across selected goats"
                    >
                      <Edit className="w-3.5 h-3.5" />
                      <span>Edit Details ({selectedGoatIds.length})</span>
                    </button>
                  </>
                )}

                {/* Batch Delete Button (Owner Only) */}
                {isOwner && (
                  <button
                    type="button"
                    id="btn-open-batch-delete-modal"
                    disabled={selectedGoatIds.length === 0 || isBulkUpdating}
                    onClick={() => setIsBatchDeleteModalOpen(true)}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 active:scale-98 text-white transition-all shadow-xs flex items-center gap-1.5"
                    title="Permanently delete all selected goat records"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Selected ({selectedGoatIds.length})</span>
                  </button>
                )}

                {/* Export Selected to Excel & CSV */}
                <button
                  type="button"
                  id="btn-export-selected-excel"
                  onClick={() => {
                    const selectedRecords = goats.filter(g => selectedGoatIds.includes(g.id));
                    handleExportData('selected-goats', 'excel', selectedRecords);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-emerald-800 hover:bg-emerald-700 text-emerald-100 border border-transparent transition-colors flex items-center gap-1.5"
                  title="Export only selected goats to formatted Excel file"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" />
                  <span className="hidden sm:inline">Excel</span>
                </button>

                <button
                  type="button"
                  id="btn-export-selected-goats"
                  onClick={() => {
                    const selectedRecords = goats.filter(g => selectedGoatIds.includes(g.id));
                    handleExportData('selected-goats', 'csv', selectedRecords);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 transition-colors flex items-center gap-1.5"
                  title="Export only selected goats to CSV"
                >
                  <Download className="w-3.5 h-3.5 text-stone-400" />
                  <span className="hidden sm:inline">CSV</span>
                </button>

                <button
                  type="button"
                  id="btn-export-selected-pdf"
                  onClick={() => {
                    const selectedRecords = goats.filter(g => selectedGoatIds.includes(g.id));
                    handleExportData('selected-goats', 'pdf', selectedRecords);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-rose-800 hover:bg-rose-700 text-rose-100 border border-rose-600 transition-colors flex items-center gap-1.5"
                  title="Export only selected goats as a formatted PDF document"
                >
                  <Printer className="w-3.5 h-3.5 text-rose-300" />
                  <span className="hidden sm:inline">PDF</span>
                </button>

                {/* Clear selection */}
                <button
                  type="button"
                  onClick={() => setSelectedGoatIds([])}
                  className="p-1.5 text-stone-400 hover:text-white rounded-lg hover:bg-stone-800 transition-colors"
                  title="Clear selection"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {bulkSuccessMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-white dark:border-stone-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{bulkSuccessMsg}</span>
              </div>
              <button onClick={() => setBulkSuccessMsg(null)} className="text-emerald-700 hover:text-emerald-900">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <GoatRecordsTableTemplate
            goats={filteredGoats}
            health={health}
            breeding={breeding}
            sales={sales}
            isBulkMode={isBulkMode}
            selectedGoatIds={selectedGoatIds}
            onToggleSelectGoat={(id) => {
              setSelectedGoatIds(prev =>
                prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
              );
            }}
            onSelectAllFiltered={(checked) => {
              if (checked) {
                setSelectedGoatIds(filteredGoats.map(g => g.id));
              } else {
                setSelectedGoatIds([]);
              }
            }}
            onUpdateGoatStatus={async (id, newStatus) => {
              await runWithLoading(
                () => updateGoat(id, { status: newStatus }),
                `Updating goat status to "${newStatus}"...`,
                'Syncing status change with database'
              );
              showToast(`Updated status to "${newStatus}"`, 'success');
            }}
            onEditGoat={async (updatedGoat) => {
              if (!isOwner) {
                showToast('Only the Farm Owner can edit goat records.', 'error');
                return;
              }
              await runWithLoading(
                () => updateGoat(updatedGoat.id, updatedGoat),
                `Updating goat ${updatedGoat.tag_number}...`,
                'Saving animal details to herd records'
              );
              showToast(`Updated goat ${updatedGoat.tag_number}`, 'success');
            }}
            onDeleteGoat={isOwner ? async (id) => {
              await runWithLoading(
                () => deleteGoat(id),
                'Deleting goat record...',
                'Removing animal from herd ledger and syncing database'
              );
              showToast(`Goat record deleted`, 'info');
            } : undefined}
            isOwner={isOwner}
            onViewPedigree={(goat) => {
              setPedigreeTargetGoat(goat);
            }}
            onNavigateToHealthWithGoat={(goatTag) => {
              setActiveTab('health');
              setSearchQuery(goatTag);
            }}
            onViewGoatRecord={onSelectGoatRecord}
          />
        </>
      )}

      {/* TAB 2: BREEDING */}
      {activeTab === 'breeding' && (
        <>
          {/* Mobile Cards (< 768px) */}
          <div className="md:hidden space-y-2.5">
            {filteredBreeding.length > 0 ? (
              filteredBreeding.map(item => {
                const todayMidnight = new Date();
                todayMidnight.setHours(0, 0, 0, 0);
                const exp = new Date(item.expected_birth);
                const expMidnight = new Date(exp);
                expMidnight.setHours(0, 0, 0, 0);
                const diffDays = Math.ceil((expMidnight.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
                const isDue = diffDays <= 0;
                const isDueSoon = diffDays > 0 && diffDays <= 7;

                return (
                  <div
                    key={`mob-breed-${item.id}`}
                    className="p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm text-stone-900 dark:text-stone-100 font-mono">
                          ♀ {item.female_id || '—'} <span className="text-stone-400 font-sans">×</span> ♂ {item.male_id || '—'}
                        </div>
                        <div className="text-xs text-stone-500 font-mono mt-0.5">
                          Mated: {item.mating_date || '—'} • {item.gestation_days || 150}d
                        </div>
                      </div>
                      {item.status === 'Delivered' ? (
                        <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-white shrink-0">
                          Delivered ({item.kids_born || item.registered_kids?.length || (item.kid_tags ? item.kid_tags.length : 1)})
                        </span>
                      ) : isDue ? (
                        <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300 shrink-0">
                          Due
                        </span>
                      ) : isDueSoon ? (
                        <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 shrink-0">
                          Due in {diffDays}d
                        </span>
                      ) : (
                        <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-white shrink-0">
                          {diffDays}d left
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-stone-100 dark:border-stone-800">
                      <span className="text-stone-500">Expected: <strong className="font-mono text-stone-800 dark:text-stone-200">{item.expected_birth || '—'}</strong></span>
                      <div className="flex items-center gap-1.5">
                        {item.status === 'Delivered' ? (
                          <button
                            type="button"
                            onClick={() => handleOpenKiddingModal(item)}
                            className="px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 text-xs font-semibold cursor-pointer"
                          >
                            Manage Kids
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenKiddingModal(item)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                          >
                            {isDue ? 'Goat Gave Birth' : 'Record Birth'}
                          </button>
                        )}
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => {
                              confirmDelete({
                                title: 'Delete Record?',
                                itemName: `Breeding Record: Sire ${item.male_id} x Dam ${item.female_id}`,
                                message: 'Are you sure you want to delete this record? This action cannot be undone.',
                                confirmText: 'Delete',
                                cancelText: 'Cancel',
                                onConfirm: async () => {
                                  try {
                                    await runWithLoading(() => deleteBreeding(item.id), 'Deleting breeding record...', 'Removing mating entry from farm ledger');
                                    showToast('Breeding record deleted', 'info');
                                  } catch (err: any) {
                                    showToast(err?.message || 'Failed to delete breeding record', 'error');
                                  }
                                },
                              });
                            }}
                            className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg cursor-pointer"
                            title="Delete record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-8 text-center bg-white dark:bg-[#131F1A] rounded-2xl border border-white dark:border-stone-800 text-stone-400 text-xs">
                No breeding records found.
              </div>
            )}
          </div>

          <div className="hidden md:block bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
              <table className="w-full text-left text-sm border-collapse record-table-grid">
              <thead className="sticky top-0 z-20 select-none bg-[#0F6E56]-[#0B5643] text-xs font-bold text-white uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Female Tag (Dam)</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Male Tag (Sire)</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Mating Date</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Gestation Period</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Expected Delivery</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Status</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-[#131F1A] divide-white dark:divide-stone-800">
                {filteredBreeding.length > 0 ? (
                  filteredBreeding.map((item, index) => {
                    const todayMidnight = new Date();
                    todayMidnight.setHours(0, 0, 0, 0);
                    const exp = new Date(item.expected_birth);
                    const expMidnight = new Date(exp);
                    expMidnight.setHours(0, 0, 0, 0);
                    const diffDays = Math.ceil(
                      (expMidnight.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24)
                    );
                    const isDue = diffDays <= 0;
                    const isDueSoon = diffDays > 0 && diffDays <= 7;
                    const isEven = index % 2 === 1;

                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          isEven ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'
                        } hover:bg-stone-100/70 dark:hover:bg-stone-800/40`}
                      >
                        <td className="px-6 py-[15px] font-bold text-stone-900 dark:text-stone-100">
                          {item.female_id || <span className="italic text-[#b7bab2] text-xs font-normal">—</span>}
                        </td>
                        <td className="px-6 py-[15px] text-stone-700 dark:text-stone-300">
                          {item.male_id || <span className="italic text-[#b7bab2] text-xs font-normal">—</span>}
                        </td>
                        <td className="px-6 py-[15px] text-stone-600 dark:text-stone-400 font-mono text-xs">
                          {item.mating_date || <span className="italic text-[#b7bab2] text-xs font-normal">—</span>}
                        </td>
                        <td className="px-6 py-[15px] font-mono text-xs text-stone-600 dark:text-stone-400">
                          {item.gestation_days ? `${item.gestation_days} days` : '150 days'}
                        </td>
                        <td className="px-6 py-[15px] font-mono text-xs">
                          {item.expected_birth ? (
                            <span
                              className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-medium ${
                                isDueSoon
                                  ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 font-bold'
                                  : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                              }`}
                            >
                              {isDueSoon && <span>Due soon ({diffDays}d)!</span>}
                              <span>{item.expected_birth}</span>
                            </span>
                          ) : (
                            <span className="italic text-[#b7bab2] text-xs font-normal">—</span>
                          )}
                        </td>
                        <td className="px-6 py-[15px]">
                          {item.status === 'Delivered' ? (
                            <div>
                              <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-black dark:text-white border border-white dark:border-stone-800">
                                <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-black dark:text-white" />
                                <span>Delivered ({item.kids_born || item.registered_kids?.length || (item.kid_tags ? item.kid_tags.length : 1)} kid{((item.kids_born || item.registered_kids?.length || (item.kid_tags ? item.kid_tags.length : 1)) === 1 ? '' : 's')})</span>
                              </span>
                              {item.actual_birth_date && (
                                <span className="block text-[11px] text-stone-500 dark:text-stone-400 font-mono mt-0.5">
                                  Born: {item.actual_birth_date}
                                </span>
                              )}
                            </div>
                          ) : isDue ? (
                            <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-700">
                              <span>Due for Kidding</span>
                            </span>
                          ) : isDueSoon ? (
                            <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                              <span>Due in {diffDays}d</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 text-black dark:text-white border border-white dark:border-stone-800">
                              <span>In Gestation ({diffDays}d left)</span>
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-[15px] text-right flex items-center justify-end gap-2">
                          {item.status === 'Delivered' ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenKiddingModal(item)}
                                className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition-all cursor-pointer inline-flex items-center gap-1"
                                title="View and edit registered kids for this delivery"
                              >
                                <GoatKidIcon className="w-3.5 h-3.5" />
                                <span>Manage Kids ({item.kids_born || item.registered_kids?.length || (item.kid_tags ? item.kid_tags.length : 1)})</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTab('kids');
                                  setSearchQuery(item.female_id);
                                }}
                                className="px-2 py-1 text-xs font-semibold rounded-lg bg-white hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700 transition-all cursor-pointer"
                                title="View newborn kids in Nursery & Growth Tracker"
                              >
                                <span>Nursery</span>
                              </button>
                            </div>
                          ) : isDue ? (
                            <button
                              type="button"
                              id={`btn-record-kidding-${item.id}`}
                              onClick={() => handleOpenKiddingModal(item)}
                              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 transition-all shadow-2xs ring-2 ring-stone-400/20 cursor-pointer animate-pulse"
                              title="Expected kidding date reached! Click to record delivery & add kid"
                            >
                              <GoatKidIcon className="w-3.5 h-3.5" />
                              <span>Goat Gave Birth</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled
                                className="px-2 py-1 text-xs font-semibold rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-400 dark:text-stone-500 border border-stone-200 dark:border-stone-700 flex items-center gap-1.5 cursor-not-allowed opacity-80"
                                title={`Gestation in progress (${diffDays} days remaining). Activates on due date (${item.expected_birth}).`}
                              >
                                <Lock className="w-3 h-3 text-stone-400 dark:text-stone-500" />
                                <span>Active ({diffDays}d)</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenKiddingModal(item)}
                                className="text-[11px] text-emerald-600 dark:text-emerald-400 underline hover:text-emerald-700 dark:hover:text-emerald-300 cursor-pointer"
                                title="Click to record delivery if goat gave birth early"
                              >
                                Early?
                              </button>
                            </div>
                          )}
                          {onNavigate && (
                            <button
                              type="button"
                              onClick={() => onNavigate('breeding_estimator')}
                              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
                              title="Predict kidding date"
                            >
                              <span>Predict</span>
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          )}
                          {isOwner && (
                            <button
                              id={`btn-del-breed-${item.id}`}
                              onClick={() => {
                                confirmDelete({
                                  title: 'Delete Record?',
                                  itemName: `Breeding Record: Sire ${item.male_id} x Dam ${item.female_id}`,
                                  message: 'Are you sure you want to delete this record? This action cannot be undone.',
                                  confirmText: 'Delete',
                                  cancelText: 'Cancel',
                                  onConfirm: async () => {
                                    try {
                                      await runWithLoading(
                                        () => deleteBreeding(item.id),
                                        'Deleting breeding record...',
                                        'Removing mating entry from farm ledger'
                                      );
                                      showToast('Breeding record deleted', 'info');
                                    } catch (err: any) {
                                      showToast(err?.message || 'Failed to delete breeding record', 'error');
                                    }
                                  },
                                });
                              }}
                              className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors cursor-pointer"
                              title="Delete record"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center">
                      <div className="max-w-md mx-auto text-center space-y-3">
                        <p className="text-stone-700 dark:text-stone-300 font-semibold">No breeding records found</p>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          Track mating events, gestation timelines, and kidding forecasts.
                        </p>
                        <div className="flex items-center justify-center gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => onOpenAddModal('breeding')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-2xs transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Breeding Manually</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenTabExcelUpload('breeding')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Upload Breeding (Excel/CSV)</span>
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {/* TAB 3: HEALTH */}
      {activeTab === 'health' && (
        <>
          {/* Mobile Cards (< 768px) */}
          <div className="md:hidden space-y-2.5">
            {filteredHealth.length > 0 ? (
              filteredHealth.map(item => {
                const matchedGoat = goatMap.get(item.goat_id.toUpperCase());
                const isUnderTreatment =
                  item.status === 'Under Treatment' ||
                  item.condition.toLowerCase().includes('sick') ||
                  item.condition.toLowerCase().includes('weak') ||
                  item.condition.toLowerCase().includes('fever');
                const isCritical = item.status === 'Critical' || item.condition.toLowerCase().includes('critical');
                return (
                  <div
                    key={`mob-health-${item.id}`}
                    className="p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-sm text-stone-900 dark:text-stone-100">
                          {item.goat_id}
                        </span>
                        {matchedGoat?.name && (
                          <span className="ml-1.5 text-xs text-stone-500">({matchedGoat.name})</span>
                        )}
                        <div className="text-xs font-semibold text-stone-800 dark:text-stone-200 mt-0.5">
                          {item.condition || '—'}
                        </div>
                      </div>
                      <span
                        className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold border shrink-0 ${
                          isCritical
                            ? 'bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border-rose-200'
                            : isUnderTreatment
                            ? 'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border-amber-200'
                            : 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border-white'
                        }`}
                      >
                        {item.status || (isCritical ? 'Critical' : isUnderTreatment ? 'Under Treatment' : 'Healthy')}
                      </span>
                    </div>

                    <div className="text-xs text-stone-600 dark:text-stone-400">
                      Treatment: <strong className="text-stone-800 dark:text-stone-200">{item.treatment || '—'}</strong>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-stone-100 dark:border-stone-800">
                      <span className="font-mono text-stone-500">{item.checkup_date || '—'} • {item.vet_name || 'Staff Attendant'}</span>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            confirmDelete({
                              title: 'Delete Record?',
                              itemName: `Health Record: Goat ${item.goat_id} (${item.condition || item.treatment || 'Treatment'})`,
                              message: 'Are you sure you want to delete this record? This action cannot be undone.',
                              confirmText: 'Delete',
                              cancelText: 'Cancel',
                              onConfirm: async () => {
                                try {
                                  await runWithLoading(() => deleteHealth(item.id), 'Deleting health record...', 'Removing clinical treatment from veterinary ledger');
                                  showToast('Health record deleted', 'info');
                                } catch (err: any) {
                                  showToast(err?.message || 'Failed to delete health record', 'error');
                                }
                              },
                            });
                          }}
                          className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg cursor-pointer"
                          title="Delete record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-8 text-center bg-white dark:bg-[#131F1A] rounded-2xl border border-white dark:border-stone-800 text-stone-400 text-xs">
                No health records found.
              </div>
            )}
          </div>

          <div className="hidden md:block bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
              <table className="w-full text-left text-sm border-collapse record-table-grid">
              <thead className="sticky top-0 z-20 select-none bg-[#0F6E56]-[#0B5643] text-xs font-bold text-white uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Goat Tag & Name</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Health Status</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Checkup Date</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Condition & Type</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Treatment / Medication</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Gestation / Ultrasound</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Attending Vet</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-[#131F1A] divide-white dark:divide-stone-800">
                {filteredHealth.length > 0 ? (
                  filteredHealth.map((item, index) => {
                    const matchedGoat = goatMap.get(item.goat_id.toUpperCase());
                    const isUnderTreatment =
                      item.status === 'Under Treatment' ||
                      item.condition.toLowerCase().includes('sick') ||
                      item.condition.toLowerCase().includes('weak') ||
                      item.condition.toLowerCase().includes('fever');
                    const isCritical = item.status === 'Critical' || item.condition.toLowerCase().includes('critical');
                    const isHealthy =
                      !isUnderTreatment && !isCritical && (item.status === 'Healthy' || item.condition.toLowerCase().includes('healthy') || item.condition.toLowerCase().includes('good'));
                    const isEven = index % 2 === 1;

                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          isEven ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'
                        } hover:bg-stone-100/70 dark:hover:bg-stone-800/40`}
                      >
                        <td className="px-6 py-[15px]">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-stone-900 dark:text-stone-100 font-mono text-sm">{item.goat_id}</span>
                            {matchedGoat?.name ? (
                              <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-xs font-semibold bg-emerald-50 dark:bg-emerald-950 text-black dark:text-white border border-white dark:border-stone-800">
                                <Tag className="w-2.5 h-2.5 text-black dark:text-white" />
                                {matchedGoat.name}
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-6 py-[15px]">
                          <span
                            className={`inline-flex items-center px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-medium border ${
                              isCritical
                                ? 'bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                                : isUnderTreatment
                                ? 'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                : 'bg-emerald-50 dark:bg-emerald-950 text-black dark:text-white border-white dark:border-stone-800'
                            }`}
                          >
                            {item.status || (isCritical ? 'Critical' : isUnderTreatment ? 'Under Treatment' : 'Healthy')}
                          </span>
                        </td>
                        <td className="px-6 py-[15px] text-stone-600 dark:text-stone-400 font-mono text-xs">
                          {item.checkup_date || <span className="italic text-[#b7bab2] text-xs font-normal">—</span>}
                        </td>
                        <td className="px-6 py-[15px]">
                          <div className="flex flex-col gap-1">
                            <span className="text-stone-800 dark:text-stone-200 font-medium text-xs">
                              {item.condition || <span className="italic text-[#b7bab2] text-xs font-normal">—</span>}
                            </span>
                            {item.checkup_type && (
                              <span className="text-[10px] text-stone-500 dark:text-stone-400 font-mono">
                                Type: {item.checkup_type}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-[15px] text-stone-700 dark:text-stone-300 text-xs max-w-xs">
                          {item.treatment || <span className="italic text-[#b7bab2] text-xs font-normal">—</span>}
                        </td>
                        <td className="px-6 py-[15px]">
                          {item.fetal_age_days ? (
                            <span className="px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-medium bg-[#E7F4EE] dark:bg-[#04342C] text-black dark:text-white border border-white dark:border-stone-800">
                              {item.fetal_age_days}d fetal age
                            </span>
                          ) : item.is_pregnant ? (
                            <span className="px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-medium bg-[#E7F4EE] dark:bg-[#04342C] text-black dark:text-white border border-white dark:border-stone-800">
                              Pregnant
                            </span>
                          ) : (
                            <span className="italic text-[#b7bab2] text-xs font-normal">—</span>
                          )}
                        </td>
                        <td className="px-6 py-[15px] text-stone-600 dark:text-stone-400 text-xs font-medium">
                          {item.vet_name || 'Staff Attendant'}
                        </td>
                        <td className="px-6 py-[15px] text-right">
                          {isOwner ? (
                            <button
                              id={`btn-del-health-${item.id}`}
                              onClick={() => {
                                confirmDelete({
                                  title: 'Delete Record?',
                                  itemName: `Health Record: Goat ${item.goat_id} (${item.condition || item.treatment || 'Treatment'})`,
                                  message: 'Are you sure you want to delete this record? This action cannot be undone.',
                                  confirmText: 'Delete',
                                  cancelText: 'Cancel',
                                  onConfirm: async () => {
                                    try {
                                      await runWithLoading(
                                        () => deleteHealth(item.id),
                                        'Deleting health record...',
                                        'Removing clinical treatment from veterinary ledger'
                                      );
                                      showToast('Health record deleted', 'info');
                                    } catch (err: any) {
                                      showToast(err?.message || 'Failed to delete health record', 'error');
                                    }
                                  },
                                });
                              }}
                              className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors cursor-pointer"
                              title="Delete record"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ) : (
                            <span className="text-stone-300 dark:text-stone-600 text-xs">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center">
                      <div className="max-w-md mx-auto text-center space-y-3">
                        <p className="text-stone-700 dark:text-stone-300 font-semibold">No health records found</p>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          Log treatments, vaccinations, and veterinary checkups manually or upload health spreadsheets.
                        </p>
                        <div className="flex items-center justify-center gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => onOpenAddModal('health')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-2xs transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Health Manually</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenTabExcelUpload('health')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Upload Health (Excel/CSV)</span>
                          </button>
                        </div>
                        <button
                          onClick={() => {
                            setSearchQuery('');
                            setHealthStatusFilter('all');
                          }}
                          className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-block"
                        >
                          Clear Search & Filters
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {/* TAB 4: MILK YIELD */}
      {activeTab === 'milk' && (
        <>
          {/* Mobile Cards (< 768px) */}
          <div className="md:hidden space-y-2.5">
            {filteredMilk.length > 0 ? (
              filteredMilk.map(m => (
                <div
                  key={`mob-milk-${m.id}`}
                  className="p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-sm text-stone-900 dark:text-stone-100">{m.goat_id}</span>
                      <span className="block font-mono text-xs text-stone-500">{m.date}</span>
                    </div>
                    <span className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-black dark:text-white font-mono">
                      {formatMilk(m.total_liters)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-stone-100 dark:border-stone-800 text-stone-600 dark:text-stone-300">
                    <span>Morning: <strong className="font-mono">{formatMilk(m.morning_liters)}</strong> • Evening: <strong className="font-mono">{formatMilk(m.evening_liters)}</strong></span>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => {
                          confirmDelete({
                            title: 'Delete Record?',
                            itemName: `Milk Log: Doe ${m.goat_id} (${m.date})`,
                            message: 'Are you sure you want to delete this record? This action cannot be undone.',
                            confirmText: 'Delete',
                            cancelText: 'Cancel',
                            onConfirm: async () => {
                              try {
                                await runWithLoading(() => deleteMilk(m.id), 'Deleting milk log record...', 'Updating milk production ledger');
                                showToast('Milk log deleted', 'info');
                              } catch (err: any) {
                                showToast(err?.message || 'Failed to delete milk log', 'error');
                              }
                            },
                          });
                        }}
                        className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg cursor-pointer"
                        title="Delete record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center bg-white dark:bg-[#131F1A] rounded-2xl border border-white dark:border-stone-800 text-stone-400 text-xs">
                No milk yield logs found.
              </div>
            )}
          </div>

          <div className="hidden md:block bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
              <table className="w-full text-left text-sm border-collapse record-table-grid">
              <thead className="sticky top-0 z-20 select-none bg-[#0F6E56]-[#0B5643] text-xs font-bold text-white uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Doe Tag</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Log Date</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Morning Yield</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Evening Yield</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Total Daily Yield ({milkUnit})</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-[#131F1A] divide-white dark:divide-stone-800">
                {filteredMilk.length > 0 ? (
                  filteredMilk.map((m, index) => {
                    const isEven = index % 2 === 1;
                    return (
                      <tr
                        key={m.id}
                        className={`transition-colors ${
                          isEven ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'
                        } hover:bg-stone-100/70 dark:hover:bg-stone-800/40`}
                      >
                        <td className="px-6 py-[15px] font-bold text-stone-900 dark:text-stone-100">{m.goat_id}</td>
                        <td className="px-6 py-[15px] text-stone-600 dark:text-stone-400 font-mono text-xs">{m.date}</td>
                        <td className="px-6 py-[15px] font-mono text-xs text-stone-700 dark:text-stone-300">{formatMilk(m.morning_liters)}</td>
                        <td className="px-6 py-[15px] font-mono text-xs text-stone-700 dark:text-stone-300">{formatMilk(m.evening_liters)}</td>
                        <td className="px-6 py-[15px]">
                          <span className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-black dark:text-white font-mono">
                            {formatMilk(m.total_liters)}
                          </span>
                        </td>
                        <td className="px-6 py-[15px] text-right">
                          {isOwner ? (
                            <button
                              id={`btn-del-milk-${m.id}`}
                              onClick={() => {
                                confirmDelete({
                                  title: 'Delete Record?',
                                  itemName: `Milk Log: Doe ${m.goat_id} (${m.date})`,
                                  message: 'Are you sure you want to delete this record? This action cannot be undone.',
                                  confirmText: 'Delete',
                                  cancelText: 'Cancel',
                                  onConfirm: async () => {
                                    try {
                                      await runWithLoading(
                                        () => deleteMilk(m.id),
                                        'Deleting milk log record...',
                                        'Updating milk production ledger'
                                      );
                                      showToast('Milk log deleted', 'info');
                                    } catch (err: any) {
                                      showToast(err?.message || 'Failed to delete milk log', 'error');
                                    }
                                  },
                                });
                              }}
                              className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors cursor-pointer"
                              title="Delete record"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ) : (
                            <span className="text-stone-300 dark:text-stone-600 text-xs">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center">
                      <div className="max-w-md mx-auto text-center space-y-3">
                        <p className="text-stone-700 dark:text-stone-300 font-semibold">No milk yield logs found</p>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          Record morning and evening milk production per doe manually or upload milk spreadsheets.
                        </p>
                        <div className="flex items-center justify-center gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => onOpenAddModal('milk')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-2xs transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Record Milk Manually</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenTabExcelUpload('milk')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Upload Milk (Excel/CSV)</span>
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {/* TAB 5: SALES */}
      {activeTab === 'sales' && (
        <>
          {/* Mobile Cards (< 768px) */}
          <div className="md:hidden space-y-2.5">
            {filteredSales.length > 0 ? (
              filteredSales.map(item => (
                <div
                  key={`mob-sale-${item.id}`}
                  className="p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-xs space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-sm text-stone-900 dark:text-stone-100">{item.goat_id}</span>
                      {item.invoice_number && (
                        <span className="block font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          {item.invoice_number}
                        </span>
                      )}
                      <span className="block text-xs text-stone-500 mt-0.5">{item.buyer_name || 'Buyer —'}</span>
                    </div>
                    <span className="font-mono font-bold text-sm text-black dark:text-white">
                      {formatCurrency(item.price)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-stone-100 dark:border-stone-800">
                    <span className="font-mono text-stone-500">{item.sale_date || '—'}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openInvoiceForSale(item)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 rounded-lg cursor-pointer"
                        title="Generate invoice"
                      >
                        <FileText className="w-3 h-3" />
                        <span>Invoice</span>
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            confirmDelete({
                            title: 'Delete Sale Record?',
                            itemName: `Sale Record: Goat ${item.goat_id} (${formatCurrency(item.price)})`,
                            message: 'Do you want to return this animal back to the farm herd, or delete only the transaction record?',
                            confirmText: 'Delete Record',
                            cancelText: 'Back to the farm',
                            onCancel: async () => {
                              try {
                                await runWithLoading(() => deleteSale(item.id, true), `Returning Goat ${item.goat_id} back to the farm herd...`, 'Reintegrating animal into active herd records and removing sale entry');
                                showToast(`Goat ${item.goat_id} returned back to the farm herd.`, 'success');
                              } catch (err: any) {
                                showToast(err?.message || 'Failed to return animal to herd', 'error');
                              }
                            },
                            onConfirm: async () => {
                              try {
                                await runWithLoading(() => deleteSale(item.id, false), 'Deleting sale record...', 'Updating revenue and transaction records');
                                showToast('Sale record deleted', 'info');
                              } catch (err: any) {
                                showToast(err?.message || 'Failed to delete sale record', 'error');
                              }
                            },
                          });
                        }}
                        className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg cursor-pointer"
                        title="Delete record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center bg-white dark:bg-[#131F1A] rounded-2xl border border-white dark:border-stone-800 text-stone-400 text-xs">
                No sales records found.
              </div>
            )}
          </div>

          <div className="hidden md:block bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
              <table className="w-full text-left text-sm border-collapse record-table-grid">
              <thead className="sticky top-0 z-20 select-none bg-[#0F6E56]-[#0B5643] text-xs font-bold text-white uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Invoice #</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Goat Tag</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Buyer Name</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold">Sale Date</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold text-right">Price ({currency})</th>
                  <th className="px-6 py-3.5 bg-[#0F6E56] text-white font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-[#131F1A] divide-white dark:divide-stone-800">
                {filteredSales.length > 0 ? (
                  filteredSales.map((item, index) => {
                    const isEven = index % 2 === 1;
                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          isEven ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'
                        } hover:bg-stone-100/70 dark:hover:bg-stone-800/40`}
                      >
                        <td className="px-6 py-[15px] font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          {item.invoice_number || <span className="italic text-[#b7bab2] font-normal">—</span>}
                        </td>
                        <td className="px-6 py-[15px] font-bold text-stone-900 dark:text-stone-100">{item.goat_id}</td>
                        <td className="px-6 py-[15px] text-stone-700 dark:text-stone-300">
                          {item.buyer_name || <span className="italic text-[#b7bab2] text-xs font-normal">—</span>}
                        </td>
                        <td className="px-6 py-[15px] text-stone-600 dark:text-stone-400 font-mono text-xs">
                          {item.sale_date || <span className="italic text-[#b7bab2] text-xs font-normal">—</span>}
                        </td>
                        <td className="px-6 py-[15px] font-bold text-black dark:text-white font-mono text-right">
                          {formatCurrency(item.price)}
                        </td>
                        <td className="px-6 py-[15px] text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              id={`btn-inv-sale-${item.id}`}
                              type="button"
                              onClick={() => openInvoiceForSale(item)}
                              className="p-1.5 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-lg transition-colors cursor-pointer"
                              title="Generate invoice"
                            >
                              <FileText className="w-4 h-4" />
                            </button>
                            {isOwner && (
                              <button
                                id={`btn-del-sale-${item.id}`}
                                onClick={() => {
                                  confirmDelete({
                                    title: 'Delete Sale Record?',
                                    itemName: `Sale Record: Goat ${item.goat_id} (${formatCurrency(item.price)})`,
                                  message: 'Do you want to return this animal back to the farm herd, or delete only the transaction record?',
                                  confirmText: 'Delete Record',
                                  cancelText: 'Back to the farm',
                                  onCancel: async () => {
                                    try {
                                      await runWithLoading(
                                        () => deleteSale(item.id, true),
                                        `Returning Goat ${item.goat_id} back to the farm herd...`,
                                        'Reintegrating animal into active herd records and removing sale entry'
                                      );
                                      showToast(`Goat ${item.goat_id} returned back to the farm herd.`, 'success');
                                    } catch (err: any) {
                                      showToast(err?.message || 'Failed to return animal to herd', 'error');
                                    }
                                  },
                                  onConfirm: async () => {
                                    try {
                                      await runWithLoading(
                                        () => deleteSale(item.id, false),
                                        'Deleting sale record...',
                                        'Updating revenue and transaction records'
                                      );
                                      showToast('Sale record deleted', 'info');
                                    } catch (err: any) {
                                      showToast(err?.message || 'Failed to delete sale record', 'error');
                                    }
                                  },
                                });
                              }}
                              className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors cursor-pointer"
                              title="Delete record"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-stone-400 dark:text-stone-500">
                      No sales records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}


      {/* TAB 7: FARM ADVISOR INSIGHTS */}
      {activeTab === 'advisor' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-[#131F1A] p-5 border border-white dark:border-stone-800 rounded-2xl shadow-xs">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase text-stone-500 dark:text-stone-400">
                <GoatKidIcon className="w-4 h-4 text-amber-600" />
                <span>Kidding Soon</span>
              </div>
              <div className="text-2xl font-bold text-stone-900 dark:text-white mt-2">
                {dueSoon.length} Does
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Due within the next 7 days. Prepare kidding pens and sterilized equipment.
              </p>
            </div>

            <div className="bg-white dark:bg-[#131F1A] p-5 border border-rose-200/85 dark:border-rose-900/50 rounded-2xl shadow-xs">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase text-stone-500 dark:text-stone-400">
                <HeartPulse className="w-4 h-4 text-rose-600" />
                <span>Health Warnings</span>
              </div>
              <div className="text-2xl font-bold text-rose-700 dark:text-rose-400 mt-2">
                {sickGoats.length} Goats
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Currently recorded with fever, weakness, or under medical observation.
              </p>
            </div>

            <div className="bg-white dark:bg-[#131F1A] p-5 border border-white dark:border-stone-800 rounded-2xl shadow-xs">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase text-stone-500 dark:text-stone-400">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                <span>Total Recorded Revenue</span>
              </div>
              <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-2 font-mono">
                {formatCurrency(totalSalesRevenue)}
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Cumulative livestock sales recorded in your farm ledger.
              </p>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Excel & Spreadsheet Document Import Modal */}
      <ExcelImportModal
        isOpen={isExcelModalOpen}
        onClose={() => setIsExcelModalOpen(false)}
        defaultCategory={excelCategory}
      />

      {/* Farm Duration Performance & Operational Report Modal */}
      <FarmReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
      />

      {/* Multi-Generational Pedigree & Inbreeding Safety Tree Modal */}
      <PedigreeTreeModal
        isOpen={!!pedigreeTargetGoat}
        onClose={() => setPedigreeTargetGoat(null)}
        rootSubject={pedigreeTargetGoat}
        allGoats={goats}
      />

      {/* Batch Edit Modal */}
      {isBatchEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-white dark:border-stone-800">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400">
                  <Edit className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                    Batch Update {selectedGoatIds.length} Goat Records
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Select the fields you want to update across all selected goats.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsBatchEditModalOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Selected goats preview chips */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Targeted Goats ({selectedGoatIds.length}):
              </div>
              <div className="max-h-24 overflow-y-auto p-2 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-700/60 flex flex-wrap gap-1.5">
                {goats
                  .filter(g => selectedGoatIds.includes(g.id))
                  .map(g => (
                    <span
                      key={g.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-mono font-bold bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-600 shadow-2xs"
                    >
                      <span>{g.tag_number}</span>
                      {g.name && <span className="font-sans font-normal text-stone-500 dark:text-stone-400 text-[10px]">({g.name})</span>}
                    </span>
                  ))}
              </div>
            </div>

            {/* Form Fields to Update */}
            <div className="space-y-3.5 divide-y divide-stone-100 dark:divide-stone-800">
              {/* 1. Status Update */}
              <div className="pt-2 flex items-start gap-3">
                <input
                  type="checkbox"
                  id="batch-update-status-check"
                  checked={batchEditForm.updateStatus}
                  onChange={e => setBatchEditForm(prev => ({ ...prev, updateStatus: e.target.checked }))}
                  className="mt-1 rounded border-stone-300 text-emerald-600 focus:ring-stone-400 w-4 h-4 cursor-pointer"
                />
                <div className="flex-1 space-y-1.5">
                  <label htmlFor="batch-update-status-check" className="text-xs font-bold text-stone-900 dark:text-stone-100 cursor-pointer">
                    Update Herd Status
                  </label>
                  <select
                    disabled={!batchEditForm.updateStatus}
                    value={batchEditForm.status}
                    onChange={e => setBatchEditForm(prev => ({ ...prev, status: e.target.value as any }))}
                    className={`w-full text-xs font-medium rounded-xl border p-2 bg-white dark:bg-stone-800 transition-colors ${
                      batchEditForm.updateStatus
                        ? 'border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-stone-400/20'
                        : 'border-stone-200 dark:border-stone-800 text-stone-400 dark:text-stone-600 cursor-not-allowed bg-stone-50 dark:bg-stone-800/40'
                    }`}
                  >
                    <option value="Active">Active (Healthy Herd)</option>
                    <option value="Pregnant">Pregnant</option>
                    <option value="Quarantine">Quarantine (Isolation)</option>
                    <option value="Sold">Sold</option>
                    <option value="Dead">Dead (Deceased / Culled)</option>
                  </select>
                </div>
              </div>

              {/* 2. Breed Update */}
              <div className="pt-3 flex items-start gap-3">
                <input
                  type="checkbox"
                  id="batch-update-breed-check"
                  checked={batchEditForm.updateBreed}
                  onChange={e => setBatchEditForm(prev => ({ ...prev, updateBreed: e.target.checked }))}
                  className="mt-1 rounded border-stone-300 text-emerald-600 focus:ring-stone-400 w-4 h-4 cursor-pointer"
                />
                <div className="flex-1 space-y-1.5">
                  <label htmlFor="batch-update-breed-check" className="text-xs font-bold text-stone-900 dark:text-stone-100 cursor-pointer">
                    Update Breed
                  </label>
                  <input
                    type="text"
                    list="batch-breed-suggestions"
                    disabled={!batchEditForm.updateBreed}
                    value={batchEditForm.breed}
                    onChange={e => setBatchEditForm(prev => ({ ...prev, breed: e.target.value }))}
                    placeholder="e.g. Boer, Anglo-Nubian, Saanen..."
                    className={`w-full text-xs font-medium rounded-xl border p-2 bg-white dark:bg-stone-800 transition-colors ${
                      batchEditForm.updateBreed
                        ? 'border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-stone-400/20'
                        : 'border-stone-200 dark:border-stone-800 text-stone-400 dark:text-stone-600 cursor-not-allowed bg-stone-50 dark:bg-stone-800/40'
                    }`}
                  />
                  <datalist id="batch-breed-suggestions">
                    {availableBreeds.map(b => (
                      <option key={b} value={b} />
                    ))}
                    <option value="Boer" />
                    <option value="Anglo-Nubian" />
                    <option value="Saanen" />
                    <option value="Alpine" />
                    <option value="Kiko" />
                    <option value="LaMancha" />
                    <option value="Nigerian Dwarf" />
                    <option value="Kalahari Red" />
                    <option value="Crossbreed" />
                  </datalist>
                </div>
              </div>

              {/* 3. Gender Update */}
              <div className="pt-3 flex items-start gap-3">
                <input
                  type="checkbox"
                  id="batch-update-gender-check"
                  checked={batchEditForm.updateGender}
                  onChange={e => setBatchEditForm(prev => ({ ...prev, updateGender: e.target.checked }))}
                  className="mt-1 rounded border-stone-300 text-emerald-600 focus:ring-stone-400 w-4 h-4 cursor-pointer"
                />
                <div className="flex-1 space-y-1.5">
                  <label htmlFor="batch-update-gender-check" className="text-xs font-bold text-stone-900 dark:text-stone-100 cursor-pointer">
                    Update Gender
                  </label>
                  <div className="flex items-center gap-4">
                    <label className={`inline-flex items-center gap-1.5 text-xs ${batchEditForm.updateGender ? 'cursor-pointer text-stone-800 dark:text-stone-200' : 'text-stone-400 dark:text-stone-600 cursor-not-allowed'}`}>
                      <input
                        type="radio"
                        name="batch-gender"
                        value="Female"
                        disabled={!batchEditForm.updateGender}
                        checked={batchEditForm.gender === 'Female'}
                        onChange={() => setBatchEditForm(prev => ({ ...prev, gender: 'Female' }))}
                        className="text-emerald-600 focus:ring-stone-400"
                      />
                      <span>Female (Doe)</span>
                    </label>
                    <label className={`inline-flex items-center gap-1.5 text-xs ${batchEditForm.updateGender ? 'cursor-pointer text-stone-800 dark:text-stone-200' : 'text-stone-400 dark:text-stone-600 cursor-not-allowed'}`}>
                      <input
                        type="radio"
                        name="batch-gender"
                        value="Male"
                        disabled={!batchEditForm.updateGender}
                        checked={batchEditForm.gender === 'Male'}
                        onChange={() => setBatchEditForm(prev => ({ ...prev, gender: 'Male' }))}
                        className="text-emerald-600 focus:ring-stone-400"
                      />
                      <span>Male (Buck)</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* 4. Weight Update */}
              <div className="pt-3 flex items-start gap-3">
                <input
                  type="checkbox"
                  id="batch-update-weight-check"
                  checked={batchEditForm.updateWeight}
                  onChange={e => setBatchEditForm(prev => ({ ...prev, updateWeight: e.target.checked }))}
                  className="mt-1 rounded border-stone-300 text-emerald-600 focus:ring-stone-400 w-4 h-4 cursor-pointer"
                />
                <div className="flex-1 space-y-2">
                  <label htmlFor="batch-update-weight-check" className="text-xs font-bold text-stone-900 dark:text-stone-100 cursor-pointer">
                    Update Weight (kg)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      disabled={!batchEditForm.updateWeight}
                      value={batchEditForm.weightMode}
                      onChange={e => setBatchEditForm(prev => ({ ...prev, weightMode: e.target.value as any }))}
                      className={`text-xs font-medium rounded-xl border p-2 bg-white dark:bg-stone-800 transition-colors ${
                        batchEditForm.updateWeight
                          ? 'border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100'
                          : 'border-stone-200 dark:border-stone-800 text-stone-400 dark:text-stone-600 cursor-not-allowed bg-stone-50 dark:bg-stone-800/40'
                      }`}
                    >
                      <option value="set">Set exact weight</option>
                      <option value="adjust_add">Add weight (+ kg)</option>
                      <option value="adjust_sub">Subtract weight (- kg)</option>
                    </select>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      disabled={!batchEditForm.updateWeight}
                      value={batchEditForm.weightValue}
                      onChange={e => setBatchEditForm(prev => ({ ...prev, weightValue: e.target.value }))}
                      placeholder="e.g. 35.5"
                      className={`text-xs font-medium rounded-xl border p-2 bg-white dark:bg-stone-800 transition-colors ${
                        batchEditForm.updateWeight
                          ? 'border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100'
                          : 'border-stone-200 dark:border-stone-800 text-stone-400 dark:text-stone-600 cursor-not-allowed bg-stone-50 dark:bg-stone-800/40'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-stone-100 dark:border-stone-800">
              <button
                type="button"
                onClick={() => setIsBatchEditModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                id="btn-confirm-batch-edit"
                disabled={
                  isBulkUpdating ||
                  (!batchEditForm.updateStatus &&
                    !batchEditForm.updateBreed &&
                    !batchEditForm.updateGender &&
                    !batchEditForm.updateWeight)
                }
                onClick={handleApplyBatchEdit}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 active:scale-98 text-white transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isBulkUpdating ? 'Saving Changes...' : `Apply Updates (${selectedGoatIds.length} Goats)`}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Delete Confirmation Modal */}
      {isBatchDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                  Delete {selectedGoatIds.length} Goat Records?
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  This action is permanent and cannot be undone.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-900 dark:text-rose-200 leading-relaxed">
              You are about to permanently remove <strong className="font-bold text-rose-950 dark:text-rose-100">{selectedGoatIds.length} goat(s)</strong> from your herd. These records will be erased from your active registry, health logs, weight charts, and cloud database.
            </div>

            {/* List of tags to be deleted */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Selected Goats for Deletion:
              </div>
              <div className="max-h-36 overflow-y-auto p-2 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-700/60 flex flex-wrap gap-1.5">
                {goats
                  .filter(g => selectedGoatIds.includes(g.id))
                  .map(g => (
                    <span
                      key={g.id}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-mono font-bold bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-600 shadow-2xs"
                    >
                      <span>{g.tag_number}</span>
                      {g.name && <span className="font-sans font-normal text-stone-500 dark:text-stone-400 text-[11px]">({g.name})</span>}
                    </span>
                  ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100 dark:border-stone-800">
              <button
                type="button"
                disabled={isBatchDeleting}
                onClick={() => setIsBatchDeleteModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                id="btn-confirm-batch-delete"
                disabled={isBatchDeleting}
                onClick={async () => {
                  setIsBatchDeleting(true);
                  try {
                    const count = selectedGoatIds.length;
                    await runWithLoading(
                      () => bulkDeleteGoats(selectedGoatIds),
                      `Deleting ${count} goat(s)...`,
                      'Permanently removing animals from herd registry'
                    );
                    showToast(`Deleted ${count} goat(s) from herd.`, 'success');
                    setSelectedGoatIds([]);
                    setIsBatchDeleteModalOpen(false);
                  } catch (err: any) {
                    showToast(err.message || 'Failed to delete selected goats', 'error');
                  } finally {
                    setIsBatchDeleting(false);
                  }
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-all shadow-xs flex items-center gap-1.5 active:scale-98 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isBatchDeleting ? 'Deleting Goats...' : `Confirm Delete (${selectedGoatIds.length})`}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Kidding / Delivery Modal */}
      <RecordKiddingModal

        isOpen={!!selectedBreedingForDelivery}
        onClose={() => setSelectedBreedingForDelivery(null)}
        breedingRecord={selectedBreedingForDelivery}
        onSuccess={() => {
          setSelectedBreedingForDelivery(null);
        }}
      />

      {/* Sales Invoice Preview & PDF Modal */}
      <SalesInvoiceModal
        isOpen={!!invoiceSales && invoiceSales.length > 0}
        onClose={() => setInvoiceSales(null)}
        sales={invoiceSales || []}
        goats={goats}
        kids={kidGrowthRecords}
      />
    </div>
  );
};
