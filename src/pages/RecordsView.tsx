import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { RecordType, AppView, GoatRecord, SaleRecord, HealthRecord, BreedingRecord, UserRole, WorkerRecord } from '../types';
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
  BadgeCheck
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
import { useUnits } from '../context/UnitsContext';
import {
  formatGoatsForExcel,
  formatBreedingForExcel,
  formatHealthForExcel,
  formatMilkForExcel,
  formatSalesForExcel,
  formatWorkersForExcel,
  downloadExcelFile,
  downloadCsvWithProperHeadings,
} from '../utils/excelExport';
import { exportTableToPDF } from '../utils/pdfExport';

export type TabType = 'goats' | 'kids' | 'breeding' | 'health' | 'milk' | 'sales' | 'workers' | 'advisor';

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
    workers,
    deleteWorker,
    addWorker,
    updateWorker,
    activeRole,
    setActiveRole,
    setActiveStaffUser,
    milk,
    deleteMilk,
    kidGrowthRecords,
    addKidGrowthRecord,
    updateBreeding,
  } = useFarm();
  const isOwner = activeRole === 'Owner';
  const isManagement = activeRole === 'Owner' || activeRole === 'Manager';
  const { showToast } = useToast();
  const { currency, weightUnit, milkUnit, formatCurrency, formatWeight, formatMilk } = useUnits();

  const [activeTab, setActiveTab] = useState<TabType>(initialTab || 'goats');

  useEffect(() => {
    if (initialTab) {
      if (initialTab === 'workers' && !isManagement) {
        setActiveTab('goats');
      } else {
        setActiveTab(initialTab);
      }
    }
  }, [initialTab, isManagement]);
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
  const [goatHealthFilter, setGoatHealthFilter] = useState<'all' | 'Healthy' | 'Under Treatment' | 'Critical' | 'Observation' | 'Pregnant'>('all');
  const [goatBreedFilter, setGoatBreedFilter] = useState<string>('all');
  const [healthStatusFilter, setHealthStatusFilter] = useState<'all' | 'Healthy' | 'Under Treatment' | 'Critical' | 'Pregnancy Check'>('all');
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);
  const [excelCategory, setExcelCategory] = useState<'goats' | 'breeding' | 'health' | 'milk'>('goats');
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [pedigreeTargetGoat, setPedigreeTargetGoat] = useState<GoatRecord | null>(null);

  // Staff RBAC Modals State
  const ALL_PRIVILEGES = [
    { id: 'tasks', label: 'Daily Tasks', desc: 'Routine tasks and chores check-off' },
    { id: 'records', label: 'Herd Records', desc: 'Goats registry and kid growth nursery' },
    { id: 'feeding', label: 'Feeding & Supplies', desc: 'Feed stockpile and fodder management' },
    { id: 'health', label: 'Health & Vet', desc: 'Clinical checkups, vaccines and meds' },
    { id: 'breeding', label: 'Breeding', desc: 'Mating and gestation tracking' },
    { id: 'finances', label: 'Sales & Expenses', desc: 'Record sales and operating expenses' },
    { id: 'reports', label: 'Farm Reports', desc: 'Analytical reports and livestock audits' },
    { id: 'settings', label: 'Settings', desc: 'Farm configuration and preferences' },
  ];

  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});
  const togglePasswordReveal = (id: string) => {
    setRevealedPasswords(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyCredentials = (worker: WorkerRecord) => {
    const creds = `Farm Account: ${farmName || 'Lula Farm'}\nStaff Member: ${worker.full_name}\nAssigned Role: ${worker.role || 'Staff'}\nSystem Login ID: ${worker.email || ''}\nPassword: ${worker.password || 'password123'}`;
    navigator.clipboard.writeText(creds);
    showToast(`Login credentials for ${worker.full_name} copied to clipboard!`, 'success');
  };

  const [isEditWorkerModalOpen, setIsEditWorkerModalOpen] = useState(false);
  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState(false);
  const [editingWorkerId, setEditingWorkerId] = useState<string | null>(null);
  const [staffForm, setStaffForm] = useState<{
    full_name: string;
    username: string;
    phone: string;
    location: string;
    role: UserRole;
    email: string;
    password?: string;
    permissions: string[];
  }>({
    full_name: '',
    username: '',
    phone: '',
    location: '',
    role: 'Staff',
    email: '',
    password: '',
    permissions: ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances'],
  });

  const handleOpenAddStaff = () => {
    setStaffForm({
      full_name: '',
      username: '',
      phone: '',
      location: 'Barn 1 - Main Yard',
      role: 'Staff',
      email: '',
      password: 'password123',
      permissions: ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances'],
    });
    setIsAddStaffModalOpen(true);
  };

  const handleOpenEditStaff = (worker: WorkerRecord) => {
    setEditingWorkerId(worker.id);
    setStaffForm({
      full_name: worker.full_name,
      username: worker.username || (worker.email ? worker.email.split('@')[0] : ''),
      phone: worker.phone || '',
      location: worker.location || '',
      role: worker.role || 'Staff',
      email: worker.email || '',
      password: worker.password || 'password123',
      permissions: worker.permissions || (worker.role === 'Owner' ? ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances', 'reports', 'settings'] : worker.role === 'Manager' ? ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances', 'reports'] : ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances']),
    });
    setIsEditWorkerModalOpen(true);
  };

  const handleSaveStaffForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.full_name.trim()) {
      showToast('Staff full name is required', 'error');
      return;
    }
    if (!staffForm.email.trim()) {
      showToast('Staff email address is required for system login', 'error');
      return;
    }
    if (!staffForm.password?.trim()) {
      showToast('Assigned login password is required', 'error');
      return;
    }
    const resolvedUsername = staffForm.username.trim() || (staffForm.email ? staffForm.email.trim().split('@')[0] : '');
    try {
      if (isEditWorkerModalOpen && editingWorkerId) {
        await updateWorker(editingWorkerId, {
          full_name: staffForm.full_name.trim(),
          username: resolvedUsername,
          phone: staffForm.phone.trim() || '—',
          location: staffForm.location.trim() || 'Main Farm',
          role: staffForm.role,
          email: staffForm.email.trim(),
          password: staffForm.password.trim(),
          permissions: staffForm.permissions,
        });
        showToast(`Staff profile for ${staffForm.full_name.trim()} updated with role: ${staffForm.role}`, 'success');
        setIsEditWorkerModalOpen(false);
        setEditingWorkerId(null);
      } else if (isAddStaffModalOpen) {
        await addWorker({
          full_name: staffForm.full_name.trim(),
          username: resolvedUsername,
          phone: staffForm.phone.trim() || '—',
          location: staffForm.location.trim() || 'Main Farm',
          role: staffForm.role,
          email: staffForm.email.trim(),
          password: staffForm.password.trim(),
          permissions: staffForm.permissions,
        });
        showToast(`New staff member ${staffForm.full_name.trim()} added with role: ${staffForm.role}!`, 'success');
        setIsAddStaffModalOpen(false);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to save staff member', 'error');
    }
  };

  const handleGeneratePassword = () => {
    const pin = Math.floor(1000 + Math.random() * 9000);
    setStaffForm(prev => ({ ...prev, password: `Staff@${pin}` }));
    showToast(`Generated password: Staff@${pin}`, 'info');
  };

  const togglePermission = (permId: string) => {
    setStaffForm(prev => {
      const exists = prev.permissions.includes(permId);
      const next = exists ? prev.permissions.filter(p => p !== permId) : [...prev.permissions, permId];
      return { ...prev, permissions: next };
    });
  };

  const applyPermissionPreset = (preset: 'staff' | 'manager' | 'all') => {
    if (preset === 'staff') {
      setStaffForm(prev => ({
        ...prev,
        role: 'Staff',
        permissions: ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances'],
      }));
    } else if (preset === 'manager') {
      setStaffForm(prev => ({
        ...prev,
        role: 'Manager',
        permissions: ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances', 'reports'],
      }));
    } else {
      setStaffForm(prev => ({
        ...prev,
        permissions: ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances', 'reports', 'settings'],
      }));
    }
  };

  const handleTestStaffView = (worker: WorkerRecord) => {
    const targetRole = worker.role || 'Staff';
    setActiveRole(targetRole);
    setActiveStaffUser(worker);
    showToast(`Signed into farm view as staff: ${worker.full_name} (${targetRole})`, 'info');
    if (targetRole === 'Staff') {
      onNavigate?.('tasks');
    }
  };

  const [isImportMenuOpen, setIsImportMenuOpen] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const importMenuRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (importMenuRef.current && !importMenuRef.current.contains(e.target as Node)) {
        setIsImportMenuOpen(false);
      }
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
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
  const getGoatEffectiveStatus = (goat: GoatRecord): 'Active' | 'Pregnant' | 'Quarantine' | 'Sold' | 'Dead' => {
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
    return goat.status || 'Active';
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
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span>Active</span>
          </span>
        );
      case 'Pregnant':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border border-[#C3E6D6] dark:border-[#085041] shadow-none">
            <span>Pregnant</span>
          </span>
        );
      case 'Quarantine':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700 shadow-2xs">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>Quarantine</span>
          </span>
        );
      case 'Sold':
        return (
          <div className="inline-flex flex-col">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-300 dark:border-stone-600 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-stone-500 shrink-0" />
              <span>Sold</span>
            </span>
            {saleInfo && (
              <span className="text-[10px] text-stone-500 dark:text-stone-400 font-mono mt-0.5">
                {formatCurrency(saleInfo.price)}
              </span>
            )}
          </div>
        );
      case 'Dead':
      case 'Deceased':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-700 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" />
            <span>Dead / Deceased</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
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
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span>Healthy</span>
          </span>
        );
      case 'Under Treatment':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 shadow-2xs">
            <HeartPulse className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 animate-pulse" />
            <span>Under Treatment</span>
          </span>
        );
      case 'Critical':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-700 shadow-2xs">
            <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>Critical</span>
          </span>
        );
      case 'Observation':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-yellow-50 dark:bg-yellow-950/60 text-yellow-800 dark:text-yellow-300 border border-yellow-300 dark:border-yellow-700 shadow-2xs">
            <Activity className="w-3.5 h-3.5 text-yellow-600 dark:text-yellow-400 shrink-0" />
            <span>Observation</span>
          </span>
        );
      case 'Pregnant':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border border-[#C3E6D6] dark:border-[#085041] shadow-none">
            <span>Pregnant</span>
          </span>
        );
      case 'Deceased':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 border border-stone-300 dark:border-stone-700 shadow-none">
            <span className="w-2 h-2 rounded-full bg-stone-400 shrink-0" />
            <span>Deceased</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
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
      effectiveStatus: 'Active' | 'Pregnant' | 'Quarantine' | 'Sold' | 'Dead';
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

    const remaining = Math.max(0, goats.length - (sold + dead));
    const breeds = Array.from(breedCounts.keys()).sort();

    return {
      metaMap,
      soldCount: sold,
      deceasedCount: dead,
      activeCount: active,
      pregnantCount: pregnant,
      quarantineCount: quarantine,
      remainingHeadCount: remaining,
      healthCounts,
      breedCounts,
      availableBreeds: breeds,
    };
  }, [goats, salesMap, activeBreedingMap, latestHealthMap]);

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
        g.tag_number.toLowerCase().includes(q) ||
        (g.name && g.name.toLowerCase().includes(q)) ||
        g.breed.toLowerCase().includes(q) ||
        g.gender.toLowerCase().includes(q) ||
        healthInfo.status.toLowerCase().includes(q) ||
        (healthInfo.condition && healthInfo.condition.toLowerCase().includes(q)) ||
        (healthInfo.treatment && healthInfo.treatment.toLowerCase().includes(q)) ||
        effectiveStatus.toLowerCase().includes(q);

      // Herd Status Filter
      const matchesHerdStatus =
        goatStatusFilter === 'all' ||
        (goatStatusFilter === 'remaining'
          ? effectiveStatus !== 'Sold' && effectiveStatus !== 'Dead'
          : effectiveStatus.toLowerCase() === goatStatusFilter.toLowerCase());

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
        g.breed.toLowerCase() === goatBreedFilter.toLowerCase();

      const isMatch = matchesSearch && matchesHerdStatus && matchesHealthStatus && matchesBreed;
      if (isMatch) {
        seen.add(g.id);
        return true;
      }
      return false;
    });
  }, [goats, goatCalculations.metaMap, searchQuery, goatStatusFilter, goatHealthFilter, goatBreedFilter]);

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
  }, [breeding, searchQuery, goatMap]);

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

      return matchesSearch && matchesStatus;
    });
  }, [health, searchQuery, healthStatusFilter, goatMap]);

  const filteredMilk = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return milk;
    return milk.filter(
      m =>
        m.goat_id.toLowerCase().includes(q) ||
        m.date.toLowerCase().includes(q)
    );
  }, [milk, searchQuery]);

  const filteredSales = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return sales;
    return sales.filter(
      s =>
        s.goat_id.toLowerCase().includes(q) ||
        s.buyer_name.toLowerCase().includes(q)
    );
  }, [sales, searchQuery]);

  const filteredWorkers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return workers;
    return workers.filter(
      w =>
        w.full_name.toLowerCase().includes(q) ||
        w.location.toLowerCase().includes(q)
    );
  }, [workers, searchQuery]);

  const [workerPage, setWorkerPage] = useState(1);
  const [workerPageSize, setWorkerPageSize] = useState<number | 'all'>(25);

  const totalWorkerPages = workerPageSize === 'all' ? 1 : Math.max(1, Math.ceil(filteredWorkers.length / workerPageSize));

  const paginatedWorkers = useMemo(() => {
    if (workerPageSize === 'all') return filteredWorkers;
    const start = (workerPage - 1) * workerPageSize;
    return filteredWorkers.slice(start, start + workerPageSize);
  }, [filteredWorkers, workerPage, workerPageSize]);

  useEffect(() => {
    setWorkerPage(1);
  }, [workers.length, searchQuery]);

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
  const handleExportData = (
    tab: TabType | 'selected-goats',
    format: 'excel' | 'csv' | 'pdf' = 'excel',
    customData?: any[]
  ) => {
    let rows: Record<string, any>[] = [];
    let baseFilename = '';
    let sheetTitle = '';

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
    } else if (tab === 'workers') {
      const targetWorkers = customData || (filteredWorkers.length > 0 ? filteredWorkers : workers);
      rows = formatWorkersForExcel(targetWorkers);
      baseFilename = `farm_staff_directory`;
      sheetTitle = 'Farm Workers';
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

    if (format === 'excel') {
      downloadExcelFile(rows, sheetTitle, baseFilename);
      showToast(`Exported ${rows.length} ${sheetTitle} records to Excel (.xlsx) with defined headings.`, 'success');
    } else if (format === 'csv') {
      downloadCsvWithProperHeadings(rows, baseFilename);
      showToast(`Exported ${rows.length} ${sheetTitle} records to CSV with defined headings.`, 'success');
    } else if (format === 'pdf') {
      const filterSummary =
        tab === 'goats'
          ? [
              goatStatusFilter !== 'all' ? `Status: ${goatStatusFilter}` : '',
              goatHealthFilter !== 'all' ? `Health: ${goatHealthFilter}` : '',
              goatBreedFilter !== 'all' ? `Breed: ${goatBreedFilter}` : '',
              searchQuery ? `Search: "${searchQuery}"` : '',
            ].filter(Boolean).join(' • ')
          : searchQuery ? `Search: "${searchQuery}"` : '';

      exportTableToPDF({
        title: `${sheetTitle} Document`,
        subtitle: `Official Caprine Herd Registry • ${rows.length} Total Records`,
        records: rows,
        filename: baseFilename,
        farmName: user?.farm_name || farmName || 'Smart Goat Manager Farm',
        userEmail: user?.email || '',
        farmLocation: user?.location || '',
        farmLogo: user?.logo_url,
        filtersApplied: filterSummary,
      });
      showToast(`Generating formatted PDF document for ${rows.length} ${sheetTitle} records...`, 'success');
    }
  };

  // Backwards compatible exportToCSV
  const exportToCSV = (data: any[], filename: string) => {
    handleExportData(activeTab, 'csv', data);
  };

  // -------------------------------------------------------------
  // HERD RECORDS: FARM STAFF & ACCESS PRIVILEGES (OWNER ONLY)
  // -------------------------------------------------------------
  if ((activeTab as string) === 'workers') {
    if (!isManagement) {
      return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <HerdRecordsHeaderTemplate
            farmName={farmName}
            userName={user?.owner_name}
            activeTab="goats"
            isOwner={isManagement}
          />
          <div className="p-8 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-center space-y-3">
            <Shield className="w-10 h-10 text-amber-500 mx-auto" />
            <h2 className="text-lg font-bold text-stone-900 dark:text-white">Restricted Access</h2>
            <p className="text-sm text-stone-600 dark:text-stone-400 max-w-md mx-auto">
              Farm Staff records and system login credentials are restricted to Farm Management (Owner &amp; Managers).
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('goats')}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold cursor-pointer"
            >
              Go to Goats Registry
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-in fade-in duration-200">
        <HerdRecordsHeaderTemplate
          farmName={farmName}
          userName={user?.owner_name}
          activeTab="workers"
          onSelectTab={(tabId: string) => setActiveTab(tabId as TabType)}
          isOwner={isOwner}
        />

        {/* Overview Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Total Farm Personnel</p>
              <Users className="w-4 h-4 text-stone-400" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100 mt-1">{workers.length}</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Active Login Accounts</p>
              <Key className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {workers.filter(w => w.email && w.password).length}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Supervisors / Managers</p>
              <Briefcase className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
              {workers.filter(w => w.role === 'Manager').length}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">General Farm Staff</p>
              <UserCheck className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">
              {workers.filter(w => w.role === 'Staff' || !w.role).length}
            </p>
          </div>
        </div>

        {/* Farm Staff Action & Search Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-stone-900 p-3 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              id="input-worker-search"
              placeholder="Search staff by name, login email, assigned barn, phone, or role..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-9 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs sm:text-sm text-stone-800 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {isOwner && (
            <button
              type="button"
              id="btn-add-worker-main"
              onClick={handleOpenAddStaff}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Staff &amp; Assign Privileges</span>
            </button>
          )}
        </div>

        {/* Farm Staff Roster Table */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
            <table className="w-full text-left text-sm border-collapse record-table-grid">
              <thead className="sticky top-0 z-20 select-none bg-emerald-50/90 dark:bg-emerald-950/70 border-b border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-900 dark:text-emerald-200 uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3.5 bg-emerald-50/90 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800">
                    Staff Member
                  </th>
                  <th className="px-5 py-3.5 bg-emerald-50/90 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800">
                    System Login Details
                  </th>
                  <th className="px-5 py-3.5 bg-emerald-50/90 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800">
                    Assigned Role
                  </th>
                  <th className="px-5 py-3.5 bg-emerald-50/90 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800">
                    Assigned Privileges
                  </th>
                  {isOwner && (
                    <th className="px-5 py-3.5 bg-emerald-50/90 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800 text-right">
                      Owner Controls
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/50 dark:divide-stone-800/80">
                {paginatedWorkers.length > 0 ? (
                  paginatedWorkers.map((item, index) => {
                    const isEven = index % 2 === 1;
                    const role = item.role || 'Staff';
                    const isPasswordRevealed = Boolean(revealedPasswords[item.id]);
                    const itemPermissions = item.permissions || (role === 'Owner' ? ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances', 'reports', 'settings'] : role === 'Manager' ? ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances', 'reports'] : ['tasks', 'records', 'feeding', 'health', 'breeding', 'finances']);

                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          isEven ? 'bg-[#fbfbf9] dark:bg-stone-900/60' : 'bg-white dark:bg-stone-900'
                        } hover:bg-[#e7f3ec] dark:hover:bg-emerald-950/35`}
                      >
                        {/* Member Details */}
                        <td className="px-5 py-3.5">
                          <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 flex items-center justify-center font-bold text-sm shrink-0">
                              {item.full_name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                                <span>{item.full_name}</span>
                              </div>
                              <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 flex flex-wrap items-center gap-2">
                                {item.location && <span>📍 {item.location}</span>}
                                {item.phone && (
                                  <a
                                    href={`tel:${item.phone}`}
                                    className="hover:text-emerald-600 dark:hover:text-emerald-400 font-mono transition-colors"
                                  >
                                    📞 {item.phone}
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* System Login Details (Email / Username & Password) */}
                        <td className="px-5 py-3.5">
                          <div className="space-y-1.5">
                            {/* Login ID / Username & Email */}
                            <div className="space-y-1">
                              {item.username && (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] font-semibold text-stone-500 dark:text-stone-400">User:</span>
                                  <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold">
                                    @{item.username}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(item.username || '');
                                      showToast(`Copied username: ${item.username}`, 'info');
                                    }}
                                    className="p-1 text-stone-400 hover:text-emerald-600 transition-colors cursor-pointer"
                                    title="Copy Username"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-semibold text-stone-500 dark:text-stone-400">Email:</span>
                                <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700">
                                  {item.email || '—'}
                                </span>
                                {item.email && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(item.email || '');
                                      showToast(`Copied login email: ${item.email}`, 'info');
                                    }}
                                    className="p-1 text-stone-400 hover:text-emerald-600 transition-colors cursor-pointer"
                                    title="Copy Login Email"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Password */}
                            {isOwner ? (
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">Pass:</span>
                                <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700">
                                  {isPasswordRevealed ? (item.password || 'password123') : '••••••••'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => togglePasswordReveal(item.id)}
                                  className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition-colors cursor-pointer"
                                  title={isPasswordRevealed ? 'Hide Password' : 'Show Password'}
                                >
                                  {isPasswordRevealed ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(item.password || 'password123');
                                    showToast('Copied password to clipboard', 'info');
                                  }}
                                  className="p-1 text-stone-400 hover:text-emerald-600 transition-colors cursor-pointer"
                                  title="Copy Password"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <div className="text-xs text-stone-400 font-mono">•••••••• (Secured)</div>
                            )}
                          </div>
                        </td>

                        {/* Assigned Role */}
                        <td className="px-5 py-3.5">
                          {isOwner ? (
                            <div className="flex items-center gap-2">
                              <select
                                id={`select-role-worker-${item.id}`}
                                value={role}
                                onChange={async (e) => {
                                  const newRole = e.target.value as UserRole;
                                  await updateWorker(item.id, { role: newRole });
                                  showToast(`Assigned ${newRole} role to ${item.full_name}`, 'success');
                                }}
                                className={`text-xs font-bold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                                  role === 'Owner'
                                    ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-800'
                                    : role === 'Manager'
                                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-800'
                                    : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                                }`}
                                title="Change assigned role"
                              >
                                <option value="Owner">Owner (Admin)</option>
                                <option value="Manager">Manager</option>
                                <option value="Staff">Staff</option>
                              </select>
                            </div>
                          ) : (
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                              role === 'Owner'
                                ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                                : role === 'Manager'
                                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                                : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            }`}>
                              {role === 'Owner' && <ShieldCheck className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />}
                              {role === 'Manager' && <Briefcase className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
                              {role === 'Staff' && <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                              <span>{role}</span>
                            </span>
                          )}
                        </td>

                        {/* Assigned Privileges */}
                        <td className="px-5 py-3.5">
                          <div className="flex flex-wrap items-center gap-1 max-w-xs">
                            {itemPermissions.map((perm) => {
                              const pDef = ALL_PRIVILEGES.find(p => p.id === perm);
                              return (
                                <span
                                  key={perm}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700"
                                  title={pDef?.desc || perm}
                                >
                                  <span>{pDef?.label || perm}</span>
                                </span>
                              );
                            })}
                          </div>
                        </td>

                        {/* Owner Controls */}
                        {isOwner && (
                          <td className="px-5 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Quick Test Staff View */}
                              <button
                                type="button"
                                id={`btn-test-staff-${item.id}`}
                                onClick={() => handleTestStaffView(item)}
                                className="p-1.5 text-stone-500 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-lg transition-colors cursor-pointer"
                                title={`Test Farm View as ${item.full_name}`}
                              >
                                <UserCheck className="w-4 h-4" />
                              </button>

                              {/* Copy Full Credentials Slip */}
                              <button
                                type="button"
                                id={`btn-copy-creds-${item.id}`}
                                onClick={() => handleCopyCredentials(item)}
                                className="p-1.5 text-stone-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors cursor-pointer"
                                title="Copy full login credentials slip"
                              >
                                <Copy className="w-4 h-4" />
                              </button>

                              {/* Edit Staff & Privileges */}
                              <button
                                type="button"
                                id={`btn-edit-worker-${item.id}`}
                                onClick={() => handleOpenEditStaff(item)}
                                className="p-1.5 text-stone-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-lg transition-colors cursor-pointer"
                                title="Edit staff profile, login password & assigned privileges"
                              >
                                <Edit className="w-4 h-4" />
                              </button>

                              {/* Delete Staff */}
                              <button
                                type="button"
                                id={`btn-del-worker-${item.id}`}
                                onClick={async () => {
                                  try {
                                    await deleteWorker(item.id);
                                    showToast(`Staff record for ${item.full_name} deleted`, 'info');
                                  } catch (err: any) {
                                    showToast(err?.message || 'Failed to delete worker record', 'error');
                                  }
                                }}
                                className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors cursor-pointer"
                                title="Delete staff account"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={isOwner ? 5 : 4} className="px-6 py-12 text-center text-stone-400 dark:text-stone-500">
                      No staff records found matching your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Workers Pagination */}
        {filteredWorkers.length > 0 && (
          <Pagination
            currentPage={workerPage}
            totalPages={totalWorkerPages}
            totalRecords={filteredWorkers.length}
            pageSize={workerPageSize}
            onPageChange={setWorkerPage}
            onPageSizeChange={setWorkerPageSize}
            pageSizeOptions={[10, 25, 50, 100, 'all']}
            itemName="workers"
            className="mt-4"
          />
        )}

        {/* Owner-Only Add / Edit Staff Modal with Granular Privileges */}
        {(isAddStaffModalOpen || isEditWorkerModalOpen) && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl w-full max-w-xl shadow-2xl p-6 sm:p-7 space-y-5 my-8 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-stone-800 sticky top-0 bg-white dark:bg-stone-900 z-10">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                      {isEditWorkerModalOpen ? 'Edit Staff Profile & Privileges' : 'Add Staff Member & Assign Privileges'}
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      Assign login credentials and operational permissions for the farm
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddStaffModalOpen(false);
                    setIsEditWorkerModalOpen(false);
                    setEditingWorkerId(null);
                  }}
                  className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveStaffForm} className="space-y-4">
                {/* 1. Personal Identity */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-stone-400 uppercase tracking-wider">1. Staff Information</h4>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={staffForm.full_name}
                      onChange={e => setStaffForm(prev => ({ ...prev, full_name: e.target.value }))}
                      placeholder="e.g. Samuel Kipchoge"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Phone Contact
                      </label>
                      <input
                        type="text"
                        value={staffForm.phone}
                        onChange={e => setStaffForm(prev => ({ ...prev, phone: e.target.value }))}
                        placeholder="+254 7..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Assigned Station / Barn
                      </label>
                      <input
                        type="text"
                        value={staffForm.location}
                        onChange={e => setStaffForm(prev => ({ ...prev, location: e.target.value }))}
                        placeholder="e.g. Barn 1 - Breeding Section"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. System Login Credentials */}
                <div className="space-y-3 pt-2 border-t border-stone-200 dark:border-stone-800">
                  <h4 className="text-xs font-bold text-stone-400 uppercase tracking-wider">2. System Login Credentials</h4>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Staff Username / Login ID
                      </label>
                      <input
                        type="text"
                        value={staffForm.username}
                        onChange={e => setStaffForm(prev => ({ ...prev, username: e.target.value }))}
                        placeholder="e.g. samuel"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                      />
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
                        Short sign-in identifier (optional fallback to email prefix).
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Staff Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={staffForm.email}
                        onChange={e => setStaffForm(prev => ({ ...prev, email: e.target.value }))}
                        placeholder="e.g. samuel@farm.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                      />
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
                        Primary system email identifier for sign-in.
                      </p>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                        Assigned Login Password *
                      </label>
                      <button
                        type="button"
                        onClick={handleGeneratePassword}
                        className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Generate Password</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      value={staffForm.password || ''}
                      onChange={e => setStaffForm(prev => ({ ...prev, password: e.target.value }))}
                      placeholder="e.g. password123"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                    />
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
                      The staff member will use this password to enter this farm account.
                    </p>
                  </div>
                </div>

                {/* 3. System Role */}
                <div className="space-y-2 pt-2 border-t border-stone-200 dark:border-stone-800">
                  <h4 className="text-xs font-bold text-stone-400 uppercase tracking-wider">3. System Role (RBAC)</h4>
                  <select
                    value={staffForm.role}
                    onChange={e => {
                      const newRole = e.target.value as UserRole;
                      setStaffForm(prev => ({ ...prev, role: newRole }));
                      if (newRole === 'Staff') {
                        applyPermissionPreset('staff');
                      } else if (newRole === 'Manager') {
                        applyPermissionPreset('manager');
                      } else if (newRole === 'Owner') {
                        applyPermissionPreset('all');
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  >
                    <option value="Staff">Staff — Daily tasks, animal records, feeding, health, breeding, small sales &amp; expenses</option>
                    <option value="Manager">Manager — Daily farm operations, schedules, supervision &amp; herd records</option>
                    <option value="Owner">Owner — Administrator with full system access &amp; role assignment</option>
                  </select>
                </div>

                {/* 4. Granular Privileges Checkboxes */}
                <div className="space-y-2.5 pt-2 border-t border-stone-200 dark:border-stone-800">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-stone-400 uppercase tracking-wider">4. Operational Privileges</h4>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyPermissionPreset('staff')}
                        className="px-2 py-1 text-[10px] rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 cursor-pointer font-medium"
                      >
                        Standard Staff
                      </button>
                      <button
                        type="button"
                        onClick={() => applyPermissionPreset('manager')}
                        className="px-2 py-1 text-[10px] rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 cursor-pointer font-medium"
                      >
                        Manager Preset
                      </button>
                      <button
                        type="button"
                        onClick={() => applyPermissionPreset('all')}
                        className="px-2 py-1 text-[10px] rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-pointer font-medium"
                      >
                        All Access
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-200 dark:border-stone-700">
                    {ALL_PRIVILEGES.map(p => {
                      const isChecked = staffForm.permissions.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className={`flex items-start gap-2.5 p-2 rounded-xl cursor-pointer select-none transition-colors border ${
                            isChecked
                              ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                              : 'bg-white dark:bg-stone-800/80 border-stone-200 dark:border-stone-700/60 hover:bg-stone-100/60'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => togglePermission(p.id)}
                            className="w-4 h-4 mt-0.5 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer accent-emerald-600 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 leading-tight">
                              {p.label}
                            </p>
                            <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-0.5 leading-tight">
                              {p.desc}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Modal Actions */}
                <div className="pt-3 border-t border-stone-200 dark:border-stone-800 flex items-center justify-end gap-2.5 sticky bottom-0 bg-white dark:bg-stone-900 z-10">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddStaffModalOpen(false);
                      setIsEditWorkerModalOpen(false);
                      setEditingWorkerId(null);
                    }}
                    className="px-4 py-2 text-xs font-semibold text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer"
                  >
                    {isEditWorkerModalOpen ? 'Save Changes & Privileges' : 'Add Staff Member'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------
  // HERD RECORDS: KIDS
  // -------------------------------------------------------------
  if ((activeTab as string) === 'kids') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-in fade-in duration-200">
        {/* Unified Subpage Switcher Navigation Header */}
        <HerdRecordsHeaderTemplate
          farmName={farmName}
          userName={user?.owner_name}
          activeTab="kids"
          onSelectTab={(tabId: string) => setActiveTab(tabId as TabType)}
          isOwner={isOwner}
        />

        {/* Kids Tracker Component */}
        <KidGrowthTracker />
      </div>
    );
  }

  // -------------------------------------------------------------
  // REDIRECTIONS FOR SECTIONS MOVED TO DEDICATED PAGES
  // -------------------------------------------------------------
  if ((activeTab as string) === 'breeding') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <HerdRecordsHeaderTemplate
          farmName={farmName}
          userName={user?.owner_name}
          activeTab="breeding"
          isOwner={isOwner}
        />
        <div className="max-w-3xl mx-auto bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-8 text-center space-y-4 shadow-sm">
          <Calendar className="w-12 h-12 text-emerald-600 mx-auto" />
          <h2 className="text-xl font-bold text-stone-900 dark:text-white">Breeding Records</h2>
          <p className="text-sm text-stone-600 dark:text-stone-400 max-w-lg mx-auto">
            Breeding cycles, buck conditioning, doe flushing, mating rosters, and pregnancy watchlists are maintained under the dedicated Breeding Management page.
          </p>
          <button
            type="button"
            onClick={() => onNavigate?.('breeding_estimator')}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <span>Open Breeding Management</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  if ((activeTab as string) === 'health') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <HerdRecordsHeaderTemplate
          farmName={farmName}
          userName={user?.owner_name}
          activeTab="health"
          isOwner={isOwner}
        />
        <div className="max-w-3xl mx-auto bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-8 text-center space-y-4 shadow-sm">
          <HeartPulse className="w-12 h-12 text-emerald-600 mx-auto" />
          <h2 className="text-xl font-bold text-stone-900 dark:text-white">Health &amp; Vet Records</h2>
          <p className="text-sm text-stone-600 dark:text-stone-400 max-w-lg mx-auto">
            Health inspections, clinical treatments, vaccination schedules, and mortality tracking are maintained under the dedicated Health &amp; Vet page.
          </p>
          <button
            type="button"
            onClick={() => onNavigate?.('health_vet')}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <span>Open Health &amp; Vet Page</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  if ((activeTab as string) === 'sales' || (activeTab as string) === 'milk') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <HerdRecordsHeaderTemplate
          farmName={farmName}
          userName={user?.owner_name}
          activeTab={activeTab}
          isOwner={isOwner}
        />
        <div className="max-w-3xl mx-auto bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-8 text-center space-y-4 shadow-sm">
          <DollarSign className="w-12 h-12 text-emerald-600 mx-auto" />
          <h2 className="text-xl font-bold text-stone-900 dark:text-white">Sales &amp; Milk Production Records</h2>
          <p className="text-sm text-stone-600 dark:text-stone-400 max-w-lg mx-auto">
            Commercial goat sales, milk yield recording, operating expenses, and analytical reports are maintained under the Financials &amp; Reports page.
          </p>
          <button
            type="button"
            onClick={() => onNavigate?.('reports')}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <span>Open Financials &amp; Reports</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // HERD RECORDS: GOATS REGISTRY (Contains all animals on the farm)
  // -------------------------------------------------------------
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <HerdRecordsHeaderTemplate
        farmName={farmName}
        userName={user?.owner_name}
        activeTab="goats"
        onSelectTab={(tabId: string) => setActiveTab(tabId as TabType)}
        isOwner={isOwner}
      />

      {/* Action Toolbar & Filters */}
      <div className="flex flex-col gap-3">
        {activeTab !== 'advisor' && (
          <div className="flex flex-col gap-2.5 bg-stone-50/80 dark:bg-stone-900/80 p-3 rounded-2xl border border-stone-200 dark:border-stone-800">
            {/* Toolbar Row */}
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
              {/* Shortened Search */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="input-record-search"
                  type="text"
                  placeholder="Search tag, breed, or name..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-9 py-2 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs sm:text-sm text-stone-800 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs"
                />
                {searchQuery && (
                  <button
                    id="btn-clear-search"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-full hover:bg-stone-100 dark:hover:bg-stone-700"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Actions: Primary Add + Import Dropdown + Export Dropdown + Batch Select */}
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
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 text-xs font-semibold rounded-xl transition-colors shadow-2xs cursor-pointer shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5 text-stone-500 dark:text-stone-400" />
                      <span>Import</span>
                      <ChevronDown className={`w-3 h-3 text-stone-400 transition-transform ${isImportMenuOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {isImportMenuOpen && (
                      <div className="absolute right-0 mt-1.5 w-48 rounded-xl bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 shadow-xl py-1 z-30 animate-in fade-in zoom-in-95 duration-100">
                        <button
                          type="button"
                          id={`btn-upload-${activeTab}-tab`}
                          onClick={() => {
                            setIsImportMenuOpen(false);
                            handleOpenTabExcelUpload(activeTab);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-xs text-stone-700 dark:text-stone-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors text-left cursor-pointer"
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
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 text-xs font-semibold rounded-xl transition-colors shadow-2xs cursor-pointer shrink-0"
                  >
                    <Download className="w-3.5 h-3.5 text-stone-500 dark:text-stone-400" />
                    <span>Export</span>
                    <ChevronDown className={`w-3 h-3 text-stone-400 transition-transform ${isExportMenuOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isExportMenuOpen && (
                    <div className="absolute right-0 mt-1.5 w-48 rounded-xl bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 shadow-xl py-1 z-30 animate-in fade-in zoom-in-95 duration-100">
                      <button
                        type="button"
                        id="btn-export-excel-tab"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          handleExportData(activeTab, 'excel');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-stone-700 dark:text-stone-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors text-left cursor-pointer"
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
                        : 'bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700'
                    }`}
                    title="Toggle batch selection checkboxes"
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>{isBulkMode ? 'Batch (Active)' : 'Batch Select'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Merged Single Filter Bar for Goats: Herd Status + Health Status + Breed + Clear All */}
            {activeTab === 'goats' && (
              <div className="flex flex-wrap items-center justify-between gap-y-2 gap-x-3 pt-2.5 border-t border-stone-200/70 dark:border-stone-800 text-xs">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  {/* Herd Status Chips with colored light and dark mode themes */}
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 mr-0.5 flex items-center gap-1">
                    <Filter className="w-3 h-3 text-emerald-600" />
                    Herd:
                  </span>
                  {[
                    { id: 'all', label: 'All Registered', count: totalHerdRegistered, colorClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800', activeClass: 'bg-emerald-700 text-white' },
                    { id: 'remaining', label: 'Remaining', count: remainingHeadCount, colorClass: 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800', activeClass: 'bg-teal-700 text-white' },
                    { id: 'Active', label: 'Active', count: goatCalculations.activeCount, colorClass: 'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800', activeClass: 'bg-sky-700 text-white' },
                    { id: 'Quarantine', label: 'Quarantine', count: goatCalculations.quarantineCount, colorClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800', activeClass: 'bg-amber-600 text-white' },
                    { id: 'Sold', label: 'Sold', count: soldCount, colorClass: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800', activeClass: 'bg-indigo-700 text-white' },
                    { id: 'Dead', label: 'Deceased', count: deceasedCount, colorClass: 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800', activeClass: 'bg-rose-700 text-white' },
                  ].map(pill => {
                    const isSelected = goatStatusFilter === pill.id;
                    const isZero = pill.count === 0;
                    return (
                      <button
                        key={pill.id}
                        id={`pill-goat-status-${pill.id.toLowerCase()}`}
                        type="button"
                        onClick={() => setGoatStatusFilter(pill.id as any)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                          isZero ? 'opacity-45 hover:opacity-80' : 'cursor-pointer'
                        } ${
                          isSelected
                            ? `${pill.activeClass} font-bold shadow-2xs border-transparent`
                            : `${pill.colorClass} hover:opacity-90`
                        }`}
                      >
                        <span>{pill.label}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                            isSelected
                              ? 'bg-black/25 text-white'
                              : 'bg-white/80 dark:bg-black/30 text-current'
                          }`}
                        >
                          {pill.count}
                        </span>
                      </button>
                    );
                  })}

                  {/* Hairline Divider between Herd and Health */}
                  <div className="h-4 w-px bg-stone-300 dark:bg-stone-700 mx-1 hidden sm:block" />

                  {/* Health Status Chips with colored light and dark mode themes */}
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 mr-0.5 flex items-center gap-1">
                    <HeartPulse className="w-3 h-3 text-rose-500" />
                    Health:
                  </span>
                  {[
                    { id: 'all', label: 'All Health', count: goats.length, dot: 'bg-emerald-500', colorClass: 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700', activeClass: 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900' },
                    { id: 'Healthy', label: 'Healthy', count: goatCalculations.healthCounts.Healthy, dot: 'bg-emerald-500', colorClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800', activeClass: 'bg-emerald-700 text-white' },
                    { id: 'Under Treatment', label: 'Under Treatment', count: goatCalculations.healthCounts['Under Treatment'], dot: 'bg-rose-500', colorClass: 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800', activeClass: 'bg-rose-600 text-white', isCritical: true },
                    { id: 'Critical', label: 'Critical', count: goatCalculations.healthCounts.Critical, dot: 'bg-rose-600', colorClass: 'bg-rose-100/80 dark:bg-rose-950/80 text-rose-900 dark:text-rose-200 border-rose-300 dark:border-rose-700', activeClass: 'bg-rose-700 text-white', isCritical: true },
                    { id: 'Observation', label: 'Observation', count: goatCalculations.healthCounts.Observation, dot: 'bg-amber-500', colorClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800', activeClass: 'bg-amber-600 text-white' },
                    { id: 'Pregnant', label: 'Pregnant', count: goatCalculations.healthCounts.Pregnant, dot: 'bg-teal-500', colorClass: 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800', activeClass: 'bg-teal-700 text-white' },
                  ].map(pill => {
                    const isSelected = goatHealthFilter === pill.id;
                    const isZero = pill.count === 0;
                    return (
                      <button
                        key={pill.id}
                        id={`pill-goat-health-${pill.id.toLowerCase().replace(/\s+/g, '-')}`}
                        type="button"
                        onClick={() => setGoatHealthFilter(pill.id as any)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                          isZero ? 'opacity-45 hover:opacity-80' : 'cursor-pointer'
                        } ${
                          isSelected
                            ? `${pill.activeClass} font-bold shadow-2xs border-transparent`
                            : `${pill.colorClass} hover:opacity-90`
                        }`}
                      >
                        {pill.dot && <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : pill.dot}`} />}
                        <span>{pill.label}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                            isSelected
                              ? 'bg-black/25 text-white'
                              : 'bg-white/80 dark:bg-black/30 text-current'
                          }`}
                        >
                          {pill.count}
                        </span>
                      </button>
                    );
                  })}

                  {/* Breed Selector */}
                  {availableBreeds.length > 0 && (
                    <div className="flex items-center gap-1.5 ml-1 pl-2 border-l border-stone-200 dark:border-stone-700">
                      <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                        Breed:
                      </span>
                      <select
                        id="select-goat-breed-filter"
                        value={goatBreedFilter}
                        onChange={e => setGoatBreedFilter(e.target.value)}
                        className="text-xs bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-2xs"
                      >
                        <option value="all">All Breeds ({goats.length})</option>
                        {availableBreeds.map(b => (
                          <option key={b} value={b}>
                            {b} ({goatCalculations.breedCounts.get(b) || 0})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Count Summary & "Clear all" button */}
                <div className="flex items-center gap-2.5 shrink-0 ml-auto">
                  <span className="text-stone-500 dark:text-stone-400 text-xs">
                    Showing <strong className="text-stone-800 dark:text-stone-200">{filteredGoats.length}</strong> of{' '}
                    <strong className="text-stone-800 dark:text-stone-200">{goats.length}</strong> goats
                  </span>
                  {(searchQuery || goatStatusFilter !== 'all' || goatHealthFilter !== 'all' || goatBreedFilter !== 'all') && (
                    <button
                      id="btn-reset-goat-filters"
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setGoatStatusFilter('all');
                        setGoatHealthFilter('all');
                        setGoatBreedFilter('all');
                      }}
                      className="inline-flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 font-semibold px-2 py-0.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      <span>Clear all</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Active Filter Tags */}
            {activeTab === 'goats' && (searchQuery || goatStatusFilter !== 'all' || goatHealthFilter !== 'all' || goatBreedFilter !== 'all') && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-stone-400 dark:text-stone-500">
                  Active Filters:
                </span>
                {searchQuery && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <span>Keyword: &ldquo;{searchQuery}&rdquo;</span>
                    <button type="button" onClick={() => setSearchQuery('')} className="hover:text-emerald-950 dark:hover:text-white">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {goatHealthFilter !== 'all' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                    <span>Health: {goatHealthFilter}</span>
                    <button type="button" onClick={() => setGoatHealthFilter('all')} className="hover:text-rose-950 dark:hover:text-white">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {goatStatusFilter !== 'all' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <span>Herd: {goatStatusFilter}</span>
                    <button type="button" onClick={() => setGoatStatusFilter('all')} className="hover:text-emerald-950 dark:hover:text-white">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {goatBreedFilter !== 'all' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700">
                    <span>Breed: {goatBreedFilter}</span>
                    <button type="button" onClick={() => setGoatBreedFilter('all')} className="hover:text-stone-900 dark:hover:text-white">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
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
            <div className="sticky top-16 z-20 bg-stone-900 dark:bg-stone-950 text-white border border-stone-800 dark:border-stone-700/80 rounded-2xl p-4 mb-4 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <Layers className="w-5 h-5 text-emerald-400" />
                </span>
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-2">
                    <span>Batch Selection Active</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500 text-stone-950">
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
                <div className="flex items-center gap-1.5 bg-stone-800 border border-stone-700 rounded-xl px-3 py-1">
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
                      await bulkUpdateGoats(selectedGoatIds, { status: bulkStatusTarget });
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
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-emerald-800 hover:bg-emerald-700 text-emerald-100 border border-emerald-600 transition-colors flex items-center gap-1.5"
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
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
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
              await updateGoat(id, { status: newStatus });
              showToast(`Updated status to "${newStatus}"`, 'success');
            }}
            onEditGoat={async (updatedGoat) => {
              await updateGoat(updatedGoat.id, updatedGoat);
              showToast(`Updated goat ${updatedGoat.tag_number}`, 'success');
            }}
            onDeleteGoat={isOwner ? async (id) => {
              await deleteGoat(id);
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
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
            <table className="w-full text-left text-sm border-collapse record-table-grid">
              <thead className="sticky top-0 z-20 select-none bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700 text-xs font-semibold text-stone-600 dark:text-stone-300 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Female Tag (Dam)</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Male Tag (Sire)</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Mating Date</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Gestation Period</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Expected Delivery</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Status</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/50 dark:divide-stone-800/80">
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
                          isEven ? 'bg-[#fbfbf9] dark:bg-stone-900/60' : 'bg-white dark:bg-stone-900'
                        } hover:bg-[#e7f3ec] dark:hover:bg-emerald-950/35`}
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
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium ${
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
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>Delivered ({item.kids_born || item.registered_kids?.length || (item.kid_tags ? item.kid_tags.length : 1)} kid{((item.kids_born || item.registered_kids?.length || (item.kid_tags ? item.kid_tags.length : 1)) === 1 ? '' : 's')})</span>
                              </span>
                              {item.actual_birth_date && (
                                <span className="block text-[11px] text-stone-500 dark:text-stone-400 font-mono mt-0.5">
                                  Born: {item.actual_birth_date}
                                </span>
                              )}
                            </div>
                          ) : isDue ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-700 animate-pulse">
                              <span>Due for Kidding</span>
                            </span>
                          ) : isDueSoon ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                              <span>Due in {diffDays}d</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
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
                                className="px-2 py-1 text-xs font-semibold rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 transition-all cursor-pointer"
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
                              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 transition-all shadow-2xs ring-2 ring-emerald-500/20 cursor-pointer animate-pulse"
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
                              onClick={async () => {
                                try {
                                  await deleteBreeding(item.id);
                                  showToast('Breeding record deleted', 'info');
                                } catch (err: any) {
                                  showToast(err?.message || 'Failed to delete breeding record', 'error');
                                }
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
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 rounded-xl text-xs font-semibold transition-colors shadow-2xs"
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
      )}

      {/* TAB 3: HEALTH */}
      {activeTab === 'health' && (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
            <table className="w-full text-left text-sm border-collapse record-table-grid">
              <thead className="sticky top-0 z-20 select-none bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700 text-xs font-semibold text-stone-600 dark:text-stone-300 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Goat Tag & Name</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Health Status</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Checkup Date</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Condition & Type</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Treatment / Medication</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Gestation / Ultrasound</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Attending Vet</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/50 dark:divide-stone-800/80">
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
                          isEven ? 'bg-[#fbfbf9] dark:bg-stone-900/60' : 'bg-white dark:bg-stone-900'
                        } hover:bg-[#e7f3ec] dark:hover:bg-emerald-950/35`}
                      >
                        <td className="px-6 py-[15px]">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-stone-900 dark:text-stone-100 font-mono text-sm">{item.goat_id}</span>
                            {matchedGoat?.name ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                <Tag className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" />
                                {matchedGoat.name}
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-6 py-[15px]">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${
                              isCritical
                                ? 'bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                                : isUnderTreatment
                                ? 'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                : 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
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
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border border-[#C3E6D6] dark:border-[#085041]">
                              {item.fetal_age_days}d fetal age
                            </span>
                          ) : item.is_pregnant ? (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border border-[#C3E6D6] dark:border-[#085041]">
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
                              onClick={async () => {
                                try {
                                  await deleteHealth(item.id);
                                  showToast('Health record deleted', 'info');
                                } catch (err: any) {
                                  showToast(err?.message || 'Failed to delete health record', 'error');
                                }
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
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 rounded-xl text-xs font-semibold transition-colors shadow-2xs"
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
      )}

      {/* TAB 4: MILK YIELD */}
      {activeTab === 'milk' && (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
            <table className="w-full text-left text-sm border-collapse record-table-grid">
              <thead className="sticky top-0 z-20 select-none bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700 text-xs font-semibold text-stone-600 dark:text-stone-300 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Doe Tag</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Log Date</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Morning Yield</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Evening Yield</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Total Daily Yield ({milkUnit})</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/50 dark:divide-stone-800/80">
                {filteredMilk.length > 0 ? (
                  filteredMilk.map((m, index) => {
                    const isEven = index % 2 === 1;
                    return (
                      <tr
                        key={m.id}
                        className={`transition-colors ${
                          isEven ? 'bg-[#fbfbf9] dark:bg-stone-900/60' : 'bg-white dark:bg-stone-900'
                        } hover:bg-[#e7f3ec] dark:hover:bg-emerald-950/35`}
                      >
                        <td className="px-6 py-[15px] font-bold text-stone-900 dark:text-stone-100">{m.goat_id}</td>
                        <td className="px-6 py-[15px] text-stone-600 dark:text-stone-400 font-mono text-xs">{m.date}</td>
                        <td className="px-6 py-[15px] font-mono text-xs text-stone-700 dark:text-stone-300">{formatMilk(m.morning_liters)}</td>
                        <td className="px-6 py-[15px] font-mono text-xs text-stone-700 dark:text-stone-300">{formatMilk(m.evening_liters)}</td>
                        <td className="px-6 py-[15px]">
                          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-mono">
                            {formatMilk(m.total_liters)}
                          </span>
                        </td>
                        <td className="px-6 py-[15px] text-right">
                          {isOwner ? (
                            <button
                              id={`btn-del-milk-${m.id}`}
                              onClick={async () => {
                                try {
                                  await deleteMilk(m.id);
                                  showToast('Milk log deleted', 'info');
                                } catch (err: any) {
                                  showToast(err?.message || 'Failed to delete milk log', 'error');
                                }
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
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 rounded-xl text-xs font-semibold transition-colors shadow-2xs"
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
      )}

      {/* TAB 5: SALES */}
      {activeTab === 'sales' && (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
            <table className="w-full text-left text-sm border-collapse record-table-grid">
              <thead className="sticky top-0 z-20 select-none bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700 text-xs font-semibold text-stone-600 dark:text-stone-300 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Goat Tag</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Buyer Name</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700">Sale Date</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700 text-right">Price ({currency})</th>
                  <th className="px-6 py-3.5 bg-[#f7f6f2] dark:bg-stone-800 border-b border-[#e5e5dc] dark:border-stone-700 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/50 dark:divide-stone-800/80">
                {filteredSales.length > 0 ? (
                  filteredSales.map((item, index) => {
                    const isEven = index % 2 === 1;
                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          isEven ? 'bg-[#fbfbf9] dark:bg-stone-900/60' : 'bg-white dark:bg-stone-900'
                        } hover:bg-[#e7f3ec] dark:hover:bg-emerald-950/35`}
                      >
                        <td className="px-6 py-[15px] font-bold text-stone-900 dark:text-stone-100">{item.goat_id}</td>
                        <td className="px-6 py-[15px] text-stone-700 dark:text-stone-300">
                          {item.buyer_name || <span className="italic text-[#b7bab2] text-xs font-normal">—</span>}
                        </td>
                        <td className="px-6 py-[15px] text-stone-600 dark:text-stone-400 font-mono text-xs">
                          {item.sale_date || <span className="italic text-[#b7bab2] text-xs font-normal">—</span>}
                        </td>
                        <td className="px-6 py-[15px] font-bold text-emerald-700 dark:text-emerald-400 font-mono text-right">
                          {formatCurrency(item.price)}
                        </td>
                        <td className="px-6 py-[15px] text-right">
                          {isOwner ? (
                            <button
                              id={`btn-del-sale-${item.id}`}
                              onClick={async () => {
                                try {
                                  await deleteSale(item.id);
                                  showToast('Sale record deleted', 'info');
                                } catch (err: any) {
                                  showToast(err?.message || 'Failed to delete sale record', 'error');
                                }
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
                    <td colSpan={5} className="px-6 py-12 text-center text-stone-400 dark:text-stone-500">
                      No sales records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}


      {/* TAB 7: FARM ADVISOR INSIGHTS */}
      {activeTab === 'advisor' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-stone-900 p-5 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-xs">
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

            <div className="bg-white dark:bg-stone-900 p-5 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-xs">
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

            <div className="bg-white dark:bg-stone-900 p-5 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-xs">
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
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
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
                  className="mt-1 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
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
                        ? 'border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-emerald-500/20'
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
                  className="mt-1 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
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
                        ? 'border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-emerald-500/20'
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
                  className="mt-1 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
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
                        className="text-emerald-600 focus:ring-emerald-500"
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
                        className="text-emerald-600 focus:ring-emerald-500"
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
                  className="mt-1 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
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
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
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
                    await bulkDeleteGoats(selectedGoatIds);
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
    </div>
  );
};
