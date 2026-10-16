import React, { useState, useMemo, useEffect } from 'react';
import {
  GoatRecord,
  HealthRecord,
  BreedingRecord,
  SaleRecord,
  QuarantineRoutineItem,
} from '../types';
import { useUnits } from '../context/UnitsContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import { useFarm } from '../context/FarmContext';
import { Pagination } from './Pagination';
import { getCompatibleMatingGroup } from '../utils/breedingHelper';
import {
  Search,
  Eye,
  Edit2,
  GitFork,
  MoreHorizontal,
  Settings,
  X,
  Check,
  Tag,
  Clock,
  Archive,
  ArrowRightLeft,
  Stethoscope,
  Trash2,
  Calendar,
  Weight,
  Layers,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  ShieldAlert,
  DollarSign,
  Activity,
  CheckCircle2,
  Filter,
  Sparkles,
  HeartPulse,
  Plus,
} from 'lucide-react';

interface GoatRecordsTableTemplateProps {
  goats: GoatRecord[];
  health: HealthRecord[];
  breeding: BreedingRecord[];
  sales: SaleRecord[];
  isBulkMode: boolean;
  selectedGoatIds: string[];
  onToggleSelectGoat: (id: string) => void;
  onSelectAllFiltered: (checked: boolean) => void;
  onUpdateGoatStatus: (id: string, newStatus: GoatRecord['status']) => void;
  onEditGoat: (goat: GoatRecord) => void;
  onDeleteGoat?: (id: string) => void;
  onViewPedigree: (goat: GoatRecord) => void;
  onNavigateToHealthWithGoat?: (goatTag: string) => void;
  onViewGoatRecord?: (goat: GoatRecord) => void;
  isOwner?: boolean;
}

export const GoatRecordsTableTemplate: React.FC<GoatRecordsTableTemplateProps> = ({
  goats,
  health,
  breeding,
  sales,
  isBulkMode,
  selectedGoatIds,
  onToggleSelectGoat,
  onSelectAllFiltered,
  onUpdateGoatStatus,
  onEditGoat,
  onDeleteGoat,
  onViewPedigree,
  onNavigateToHealthWithGoat,
  onViewGoatRecord,
  isOwner = true,
}) => {
  const { formatWeight, weightUnit, formatCurrency, currency } = useUnits();
  const { confirmDelete } = useConfirmDialog();
  const { updateQuarantineRoutine, user, activeStaffUser } = useFarm();

  const [activeMenuGoatId, setActiveMenuGoatId] = useState<string | null>(null);
  const [expandedMobileGoatIds, setExpandedMobileGoatIds] = useState<Record<string, boolean>>({});
  const [quickViewGoat, setQuickViewGoat] = useState<GoatRecord | null>(null);
  const [routineModalGoat, setRoutineModalGoat] = useState<GoatRecord | null>(null);

  // Filter States
  const [filterGroup, setFilterGroup] = useState<'all' | 'A' | 'B' | 'C' | 'D'>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterGender, setFilterGender] = useState<'all' | 'Female' | 'Male'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Sorting
  const [sortField, setSortField] = useState<'tag' | 'status' | 'breed' | 'gender' | 'weight' | 'dob' | 'group' | 'price'>('tag');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Quick Edit form state
  const [quickEditGoat, setQuickEditGoat] = useState<GoatRecord | null>(null);
  const [editTag, setEditTag] = useState('');
  const [editName, setEditName] = useState('');
  const [editBreed, setEditBreed] = useState('');
  const [editGender, setEditGender] = useState<'Male' | 'Female'>('Female');
  const [editWeight, setEditWeight] = useState<number | ''>('');
  const [editDob, setEditDob] = useState('');
  const [editStatus, setEditStatus] = useState<GoatRecord['status']>('Active');
  const [editGroup, setEditGroup] = useState<string>('A');
  const [editSellerName, setEditSellerName] = useState('');
  const [editPurchasePrice, setEditPurchasePrice] = useState<number | ''>('');
  const [editPhotoUrl, setEditPhotoUrl] = useState<string | undefined>(undefined);

  const handleDeleteGoatWithConfirm = (goat: GoatRecord) => {
    if (!onDeleteGoat) return;
    confirmDelete({
      title: 'Delete Record?',
      itemName: `Goat #${goat.tag_number || goat.id}${goat.name ? ` (${goat.name})` : ''}`,
      message: 'Are you sure you want to delete this record? This action cannot be undone.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      onConfirm: () => onDeleteGoat(goat.id),
    });
  };

  const toggleMobileExpand = (goatId: string) => {
    setExpandedMobileGoatIds(prev => ({
      ...prev,
      [goatId]: !prev[goatId],
    }));
  };

  const handleOpenEdit = (goat: GoatRecord) => {
    setQuickEditGoat(goat);
    setEditTag(goat.tag_number);
    setEditName(goat.name || '');
    setEditBreed(goat.breed);
    setEditGender(goat.gender);
    setEditWeight(goat.weight_kg ?? '');
    setEditDob(goat.dob || '');
    setEditStatus(goat.status || 'Active');
    setEditGroup(goat.group || 'A');
    setEditSellerName(goat.seller_name || '');
    setEditPurchasePrice(goat.purchase_price != null ? goat.purchase_price : '');
    setEditPhotoUrl(goat.photo_url);
    setActiveMenuGoatId(null);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickEditGoat) return;
    onEditGoat({
      ...quickEditGoat,
      tag_number: editTag,
      name: editName,
      breed: editBreed,
      gender: editGender,
      weight_kg: editWeight === '' ? undefined : Number(editWeight),
      dob: editDob,
      status: editStatus,
      group: editGroup,
      seller_name: editSellerName.trim() || undefined,
      purchase_price: editPurchasePrice === '' ? undefined : Number(editPurchasePrice),
      photo_url: editPhotoUrl,
    });
    setQuickEditGoat(null);
  };

  // Memoized fast lookup maps for status, health and sales
  const breedingSet = useMemo(() => {
    const set = new Set<string>();
    for (const b of breeding) {
      if (b.female_id && (b.status === 'Active' || !b.status)) {
        set.add(b.female_id.toUpperCase());
      }
    }
    return set;
  }, [breeding]);

  const salesPriceMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sales) {
      if (s.goat_id) {
        map.set(s.goat_id.toUpperCase(), s.price || 0);
      }
    }
    return map;
  }, [sales]);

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

  const getGoatEffectiveStatus = (goat: GoatRecord): GoatRecord['status'] => {
    if (goat.status === 'Sold') return 'Sold';
    if (goat.status === 'Dead') return 'Dead';
    if (goat.status === 'Quarantine') return 'Quarantine';
    const tagUpper = goat.tag_number.toUpperCase();
    const idUpper = goat.id.toUpperCase();
    const isCurrentlyBreeding = breedingSet.has(tagUpper) || breedingSet.has(idUpper);
    if (isCurrentlyBreeding && goat.gender === 'Female') return 'Pregnant';
    if (goat.status === 'Pregnant' && !isCurrentlyBreeding) return 'Active';
    return goat.status || 'Active';
  };

  const getGoatHealthInfo = (goat: GoatRecord) => {
    const tagUpper = goat.tag_number.toUpperCase();
    const idUpper = goat.id.toUpperCase();
    const latest = latestHealthMap.get(tagUpper) || latestHealthMap.get(idUpper);
    const isBreeding = breedingSet.has(tagUpper) || breedingSet.has(idUpper);

    if (latest) {
      const isSick =
        latest.status === 'Under Treatment' ||
        latest.status === 'Critical' ||
        latest.condition?.toLowerCase().includes('sick') ||
        latest.condition?.toLowerCase().includes('fever') ||
        latest.condition?.toLowerCase().includes('mastitis');

      const isPreg =
        (goat.status === 'Pregnant' || isBreeding) &&
        (latest.checkup_type === 'Pregnancy Check' ||
          latest.is_pregnant ||
          goat.status === 'Pregnant' ||
          isBreeding);

      if (isSick) {
        return {
          status: 'Sick' as const,
          badgeLabel: 'Critical',
          subtitle: latest.condition || `Checked: ${formatDateDisplay(latest.checkup_date)}`,
          date: latest.checkup_date,
        };
      }

      if (isPreg) {
        let gestWeeks = '';
        if (latest.fetal_age_days) {
          gestWeeks = `Gestation: ${Math.round(latest.fetal_age_days / 7)} weeks`;
        } else {
          gestWeeks = `Checked: ${formatDateDisplay(latest.checkup_date)}`;
        }
        return {
          status: 'Pregnant' as const,
          badgeLabel: 'Pregnant',
          subtitle: latest.condition?.includes('Routine') ? `${latest.condition}` : gestWeeks,
          date: latest.checkup_date,
        };
      }

      return {
        status: 'Healthy' as const,
        badgeLabel: 'Healthy',
        subtitle: `Checked: ${formatDateDisplay(latest.checkup_date)}`,
        date: latest.checkup_date,
      };
    }

    if (isBreeding || goat.status === 'Pregnant') {
      return {
        status: 'Pregnant' as const,
        badgeLabel: 'Pregnant',
        subtitle: 'Gestation: Active cycle',
        date: undefined,
      };
    }

    return {
      status: 'Healthy' as const,
      badgeLabel: 'Healthy',
      subtitle: 'Routine Inspection',
      date: undefined,
    };
  };

  const getSaleInfo = (goat: GoatRecord) => {
    const price = salesPriceMap.get(goat.tag_number.toUpperCase()) ?? salesPriceMap.get(goat.id.toUpperCase());
    if (price === undefined) return null;
    return formatCurrency(price);
  };

  function formatDateDisplay(dStr?: string) {
    if (!dStr) return '—';
    try {
      const parts = dStr.split('-');
      if (parts.length === 3) {
        const year = parts[0];
        const monthNum = parseInt(parts[1], 10);
        const day = parseInt(parts[2], 10);
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${day} ${months[monthNum - 1] || parts[1]} ${year}`;
      }
      return dStr;
    } catch {
      return dStr;
    }
  }

  // Deduplicate goats by ID to guarantee unique keys
  const uniqueGoats = useMemo(() => {
    const seen = new Set<string>();
    return goats.filter(g => {
      if (!g || !g.id) return false;
      if (seen.has(g.id)) return false;
      seen.add(g.id);
      return true;
    });
  }, [goats]);

  // Overall Lineage Group & Quarantine Counts
  const groupStats = useMemo(() => {
    let groupA = 0;
    let groupB = 0;
    let groupC = 0;
    let groupD = 0;
    let inQuarantine = 0;
    let totalAssetValue = 0;

    uniqueGoats.forEach(g => {
      const grp = (g.group || 'A').toUpperCase();
      if (grp === 'A') groupA++;
      else if (grp === 'B') groupB++;
      else if (grp === 'C') groupC++;
      else if (grp === 'D') groupD++;

      if (g.status === 'Quarantine') inQuarantine++;
      if (g.purchase_price) totalAssetValue += Number(g.purchase_price);
    });

    return { groupA, groupB, groupC, groupD, inQuarantine, totalAssetValue };
  }, [uniqueGoats]);

  // Filter goats
  const filteredGoats = useMemo(() => {
    return uniqueGoats.filter(goat => {
      // 1. Group filter
      if (filterGroup !== 'all') {
        const gGroup = (goat.group || 'A').toUpperCase();
        if (gGroup !== filterGroup) return false;
      }

      // 2. Status filter
      if (filterStatus !== 'all') {
        const effStatus = getGoatEffectiveStatus(goat);
        if (effStatus !== filterStatus) return false;
      }

      // 3. Gender filter
      if (filterGender !== 'all') {
        if (goat.gender !== filterGender) return false;
      }

      // 4. Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const tag = (goat.tag_number || '').toLowerCase();
        const name = (goat.name || '').toLowerCase();
        const breed = (goat.breed || '').toLowerCase();
        const seller = (goat.seller_name || '').toLowerCase();
        const group = (goat.group || '').toLowerCase();
        return (
          tag.includes(q) ||
          name.includes(q) ||
          breed.includes(q) ||
          seller.includes(q) ||
          group.includes(q)
        );
      }

      return true;
    });
  }, [uniqueGoats, filterGroup, filterStatus, filterGender, searchQuery]);

  // Sorting
  const sortedGoats = useMemo(() => {
    return [...filteredGoats].sort((a, b) => {
      let comp = 0;
      if (sortField === 'tag') comp = a.tag_number.localeCompare(b.tag_number, undefined, { numeric: true });
      else if (sortField === 'status') comp = (a.status || '').localeCompare(b.status || '');
      else if (sortField === 'breed') comp = a.breed.localeCompare(b.breed);
      else if (sortField === 'gender') comp = a.gender.localeCompare(b.gender);
      else if (sortField === 'weight') comp = (a.weight_kg || 0) - (b.weight_kg || 0);
      else if (sortField === 'dob') comp = (a.dob || '').localeCompare(b.dob || '');
      else if (sortField === 'group') comp = (a.group || 'A').localeCompare(b.group || 'A');
      else if (sortField === 'price') comp = (a.purchase_price || 0) - (b.purchase_price || 0);
      return sortOrder === 'asc' ? comp : -comp;
    });
  }, [filteredGoats, sortField, sortOrder]);

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Pagination
  const [pageSize, setPageSize] = useState<number | 'all'>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const totalPages = pageSize === 'all' ? 1 : Math.max(1, Math.ceil(sortedGoats.length / pageSize));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [totalPages, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filteredGoats.length, sortField, sortOrder]);

  const paginatedGoats = useMemo(() => {
    if (pageSize === 'all') return sortedGoats;
    const start = (currentPage - 1) * pageSize;
    return sortedGoats.slice(start, start + pageSize);
  }, [sortedGoats, currentPage, pageSize]);

  const isAllSelected = filteredGoats.length > 0 && selectedGoatIds.length === filteredGoats.length;
  const isIndeterminate = selectedGoatIds.length > 0 && selectedGoatIds.length < filteredGoats.length;

  // Group Badge Styling Helper
  const getGroupBadge = (group?: string) => {
    const g = (group || 'A').toUpperCase();
    const partner = getCompatibleMatingGroup(g) || 'D';

    switch (g) {
      case 'A':
        return {
          pill: 'bg-purple-100 dark:bg-purple-950/80 text-purple-900 dark:text-purple-200 border-purple-300 dark:border-purple-800',
          dot: 'bg-purple-600',
          label: 'Group A',
          partnerLabel: 'Mates with D',
        };
      case 'B':
        return {
          pill: 'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-900 dark:text-indigo-200 border-indigo-300 dark:border-indigo-800',
          dot: 'bg-indigo-600',
          label: 'Group B',
          partnerLabel: 'Mates with C',
        };
      case 'C':
        return {
          pill: 'bg-sky-100 dark:bg-sky-950/80 text-sky-900 dark:text-sky-200 border-sky-300 dark:border-sky-800',
          dot: 'bg-sky-600',
          label: 'Group C',
          partnerLabel: 'Mates with B',
        };
      case 'D':
      default:
        return {
          pill: 'bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800',
          dot: 'bg-amber-600',
          label: 'Group D',
          partnerLabel: 'Mates with A',
        };
    }
  };

  return (
    <div className="w-full space-y-4">
      {/* 1. LINEAGE GROUP & QUARANTINE KPI SUMMARY HEADER */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        {/* Total Herd */}
        <button
          type="button"
          onClick={() => { setFilterGroup('all'); setFilterStatus('all'); }}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs ${
            filterGroup === 'all' && filterStatus === 'all'
              ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-950 border-stone-900 dark:border-white shadow-md'
              : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 text-stone-800 dark:text-stone-200 hover:border-stone-300'
          }`}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Total Herd
          </div>
          <div className="text-xl sm:text-2xl font-black mt-1 font-mono">
            {uniqueGoats.length}
          </div>
          <div className="text-[10px] text-stone-500 dark:text-stone-400 mt-0.5">
            Registered Livestock
          </div>
        </button>

        {/* Group A (Mates with D) */}
        <button
          type="button"
          onClick={() => setFilterGroup(filterGroup === 'A' ? 'all' : 'A')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs ${
            filterGroup === 'A'
              ? 'bg-purple-600 text-white border-purple-600 shadow-md ring-2 ring-purple-400'
              : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 text-stone-800 dark:text-stone-200 hover:border-purple-300'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
            <span className={filterGroup === 'A' ? 'text-purple-100' : 'text-purple-700 dark:text-purple-400'}>
              Group A
            </span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
              filterGroup === 'A' ? 'bg-white/20 text-white' : 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
            }`}>
              ↔ D
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-black mt-1 font-mono">
            {groupStats.groupA}
          </div>
          <div className={`text-[10px] mt-0.5 ${filterGroup === 'A' ? 'text-purple-100' : 'text-stone-500'}`}>
            Mates with Group D
          </div>
        </button>

        {/* Group B (Mates with C) */}
        <button
          type="button"
          onClick={() => setFilterGroup(filterGroup === 'B' ? 'all' : 'B')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs ${
            filterGroup === 'B'
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-400'
              : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 text-stone-800 dark:text-stone-200 hover:border-indigo-300'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
            <span className={filterGroup === 'B' ? 'text-indigo-100' : 'text-indigo-700 dark:text-indigo-400'}>
              Group B
            </span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
              filterGroup === 'B' ? 'bg-white/20 text-white' : 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
            }`}>
              ↔ C
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-black mt-1 font-mono">
            {groupStats.groupB}
          </div>
          <div className={`text-[10px] mt-0.5 ${filterGroup === 'B' ? 'text-indigo-100' : 'text-stone-500'}`}>
            Mates with Group C
          </div>
        </button>

        {/* Group C (Mates with B) */}
        <button
          type="button"
          onClick={() => setFilterGroup(filterGroup === 'C' ? 'all' : 'C')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs ${
            filterGroup === 'C'
              ? 'bg-sky-600 text-white border-sky-600 shadow-md ring-2 ring-sky-400'
              : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 text-stone-800 dark:text-stone-200 hover:border-sky-300'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
            <span className={filterGroup === 'C' ? 'text-sky-100' : 'text-sky-700 dark:text-sky-400'}>
              Group C
            </span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
              filterGroup === 'C' ? 'bg-white/20 text-white' : 'bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300'
            }`}>
              ↔ B
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-black mt-1 font-mono">
            {groupStats.groupC}
          </div>
          <div className={`text-[10px] mt-0.5 ${filterGroup === 'C' ? 'text-sky-100' : 'text-stone-500'}`}>
            Mates with Group B
          </div>
        </button>

        {/* Group D (Mates with A) */}
        <button
          type="button"
          onClick={() => setFilterGroup(filterGroup === 'D' ? 'all' : 'D')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs ${
            filterGroup === 'D'
              ? 'bg-amber-600 text-white border-amber-600 shadow-md ring-2 ring-amber-400'
              : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 text-stone-800 dark:text-stone-200 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
            <span className={filterGroup === 'D' ? 'text-amber-100' : 'text-amber-700 dark:text-amber-400'}>
              Group D
            </span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
              filterGroup === 'D' ? 'bg-white/20 text-white' : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
            }`}>
              ↔ A
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-black mt-1 font-mono">
            {groupStats.groupD}
          </div>
          <div className={`text-[10px] mt-0.5 ${filterGroup === 'D' ? 'text-amber-100' : 'text-stone-500'}`}>
            Mates with Group A
          </div>
        </button>

        {/* 30-Day Quarantine Bay */}
        <button
          type="button"
          onClick={() => setFilterStatus(filterStatus === 'Quarantine' ? 'all' : 'Quarantine')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs ${
            filterStatus === 'Quarantine'
              ? 'bg-yellow-600 text-white border-yellow-600 shadow-md ring-2 ring-yellow-400'
              : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 text-stone-800 dark:text-stone-200 hover:border-yellow-300'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
            <span className={filterStatus === 'Quarantine' ? 'text-yellow-100' : 'text-yellow-700 dark:text-yellow-400 flex items-center gap-1'}>
              <ShieldAlert className="w-3.5 h-3.5" /> Quarantine
            </span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
              filterStatus === 'Quarantine' ? 'bg-white/20 text-white' : 'bg-yellow-100 dark:bg-yellow-950 text-yellow-800 dark:text-yellow-300'
            }`}>
              30d
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-black mt-1 font-mono">
            {groupStats.inQuarantine}
          </div>
          <div className={`text-[10px] mt-0.5 ${filterStatus === 'Quarantine' ? 'text-yellow-100' : 'text-stone-500'}`}>
            Intake Protocols Active
          </div>
        </button>

        {/* Asset Valuation & Outflow Protection */}
        <div className="p-3.5 rounded-2xl border bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/40 text-left shadow-2xs col-span-2 sm:col-span-1 lg:col-span-1">
          <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
            <DollarSign className="w-3.5 h-3.5 text-emerald-600" /> Herd Value
          </div>
          <div className="text-lg sm:text-xl font-black mt-1 font-mono text-emerald-900 dark:text-emerald-200 truncate">
            {formatCurrency(groupStats.totalAssetValue)}
          </div>
          <div className="text-[10px] text-emerald-700/80 dark:text-emerald-400 mt-0.5">
            Mortality Loss Protected
          </div>
        </div>
      </div>

      {/* 2. ADVANCED SEARCH & FILTER BAR */}
      <div className="bg-white dark:bg-stone-900 p-3.5 rounded-2xl border border-stone-200/90 dark:border-stone-800 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            id="input-registry-search"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by tag, name, breed, seller vendor, or group..."
            className="w-full pl-9 pr-8 py-2 text-xs rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Group Filter */}
          <div className="flex items-center gap-1.5 bg-stone-50 dark:bg-stone-800 px-2.5 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs">
            <span className="text-stone-500 font-medium">Group:</span>
            <select
              id="select-filter-group"
              value={filterGroup}
              onChange={e => setFilterGroup(e.target.value as any)}
              className="bg-transparent font-bold text-stone-800 dark:text-white focus:outline-none cursor-pointer"
            >
              <option value="all">All Groups</option>
              <option value="A">Group A (Mates with D)</option>
              <option value="B">Group B (Mates with C)</option>
              <option value="C">Group C (Mates with B)</option>
              <option value="D">Group D (Mates with A)</option>
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5 bg-stone-50 dark:bg-stone-800 px-2.5 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs">
            <span className="text-stone-500 font-medium">Status:</span>
            <select
              id="select-filter-status"
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              className="bg-transparent font-bold text-stone-800 dark:text-white focus:outline-none cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Quarantine">Quarantine (30d)</option>
              <option value="Pregnant">Pregnant</option>
              <option value="Sold">Sold</option>
              <option value="Dead">Dead (Deceased)</option>
            </select>
          </div>

          {/* Gender Filter */}
          <div className="flex items-center gap-1.5 bg-stone-50 dark:bg-stone-800 px-2.5 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs">
            <span className="text-stone-500 font-medium">Gender:</span>
            <select
              id="select-filter-gender"
              value={filterGender}
              onChange={e => setFilterGender(e.target.value as any)}
              className="bg-transparent font-bold text-stone-800 dark:text-white focus:outline-none cursor-pointer"
            >
              <option value="all">All</option>
              <option value="Female">Doe (♀)</option>
              <option value="Male">Buck (♂)</option>
            </select>
          </div>

          {(filterGroup !== 'all' || filterStatus !== 'all' || filterGender !== 'all' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setFilterGroup('all');
                setFilterStatus('all');
                setFilterGender('all');
                setSearchQuery('');
              }}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* 3. MOBILE CARD VIEW (< 768px) */}
      <div className="block md:hidden space-y-3">
        {paginatedGoats.length > 0 ? (
          paginatedGoats.map((goat, index) => {
            const effectiveStatus = getGoatEffectiveStatus(goat);
            const healthInfo = getGoatHealthInfo(goat);
            const isSelected = selectedGoatIds.includes(goat.id);
            const isExpanded = !!expandedMobileGoatIds[goat.id];
            const groupBadge = getGroupBadge(goat.group);
            const routines = goat.quarantine_routines || [];
            const completedRoutines = routines.filter(r => r.completed).length;

            return (
              <div
                key={`mobile-${goat.id}-${index}`}
                className={`p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-xs transition-all ${
                  isSelected ? 'ring-2 ring-emerald-500' : ''
                }`}
              >
                {/* Header: Tag, Name, Group Badge, Status Badge */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {isBulkMode && (
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelectGoat(goat.id)}
                        className="rounded border-stone-300 dark:border-stone-600 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                        title={`Select #${goat.tag_number}`}
                      />
                    )}
                    <div>
                      <div className="font-extrabold text-stone-900 dark:text-stone-100 font-mono text-base tracking-tight flex items-center gap-2">
                        <span>#{goat.tag_number}</span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${groupBadge.pill}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${groupBadge.dot}`} />
                          {groupBadge.label} ({groupBadge.partnerLabel})
                        </span>
                      </div>
                      <div className="mt-0.5">
                        {goat.name && goat.name !== 'Unnamed Goat' ? (
                          <span className="px-2 py-0.5 rounded-full border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-[11px] text-stone-700 dark:text-stone-300 font-medium inline-block">
                            {goat.name}
                          </span>
                        ) : (
                          <span className="italic text-stone-400 text-xs">Unnamed Goat</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Effective Status Badge */}
                  <div>
                    {effectiveStatus === 'Active' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                        Active
                      </span>
                    )}
                    {effectiveStatus === 'Quarantine' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-300 border border-yellow-300">
                        <ShieldAlert className="w-3 h-3 text-yellow-600" />
                        Quarantine
                      </span>
                    )}
                    {effectiveStatus === 'Pregnant' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border border-purple-300">
                        Pregnant
                      </span>
                    )}
                    {effectiveStatus === 'Sold' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                        Sold
                      </span>
                    )}
                    {effectiveStatus === 'Dead' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300">
                        Deceased
                      </span>
                    )}
                  </div>
                </div>

                {/* Key Row: Breed, Gender, Seller, Price */}
                <div className="mt-3 pt-2.5 border-t border-stone-100 dark:border-stone-800 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-stone-400 text-[10px] uppercase font-bold block">Breed &amp; Gender</span>
                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                      {goat.breed} • {goat.gender === 'Female' ? '♀ Doe' : '♂ Buck'}
                    </span>
                  </div>
                  <div>
                    <span className="text-stone-400 text-[10px] uppercase font-bold block">Acquisition &amp; Price</span>
                    <span className="font-semibold text-stone-800 dark:text-stone-200 font-mono">
                      {goat.purchase_price ? formatCurrency(goat.purchase_price) : '—'}
                      {goat.seller_name ? ` (${goat.seller_name})` : ''}
                    </span>
                  </div>
                </div>

                {/* Quarantine Checklist Quick Button if Quarantined */}
                {effectiveStatus === 'Quarantine' && (
                  <div className="mt-2.5 p-2 rounded-xl bg-yellow-50 dark:bg-yellow-950/40 border border-yellow-200 dark:border-yellow-900/60 flex items-center justify-between text-xs">
                    <span className="text-yellow-900 dark:text-yellow-200 font-medium">
                      Intake Checkups: {completedRoutines}/6 Completed
                    </span>
                    <button
                      type="button"
                      onClick={() => setRoutineModalGoat(goat)}
                      className="px-2.5 py-1 rounded-lg bg-yellow-600 hover:bg-yellow-500 text-white text-[11px] font-semibold cursor-pointer shadow-2xs"
                    >
                      View Routines &rarr;
                    </button>
                  </div>
                )}

                {/* Mobile Expand / Collapse details */}
                <div className="mt-2.5 pt-2 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onViewGoatRecord ? onViewGoatRecord(goat) : setQuickViewGoat(goat)}
                      className="px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-200 font-semibold"
                    >
                      Dossier
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(goat)}
                        className="px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-200 font-semibold"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onViewPedigree(goat)}
                      className="px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-200 font-semibold"
                    >
                      Pedigree
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleMobileExpand(goat.id)}
                    className="text-stone-500 font-semibold flex items-center gap-1"
                  >
                    <span>{isExpanded ? 'Less' : 'More'}</span>
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {isExpanded && (
                  <div className="mt-2.5 pt-2 border-t border-dashed border-stone-200 dark:border-stone-800 space-y-1.5 text-xs text-stone-600 dark:text-stone-300">
                    <div>
                      <span className="text-stone-400 text-[10px] uppercase font-bold mr-1">Weight:</span>
                      <span className="font-mono">{goat.weight_kg ? formatWeight(goat.weight_kg) : '—'}</span>
                    </div>
                    <div>
                      <span className="text-stone-400 text-[10px] uppercase font-bold mr-1">DOB:</span>
                      <span className="font-mono">{formatDateDisplay(goat.dob)}</span>
                    </div>
                    {goat.seller_name && (
                      <div>
                        <span className="text-stone-400 text-[10px] uppercase font-bold mr-1">Vendor:</span>
                        <span>{goat.seller_name}</span>
                      </div>
                    )}
                    {goat.purchase_price && (
                      <div className="text-emerald-700 dark:text-emerald-400 font-medium">
                        Mortality Outflow Loss Protection: {formatCurrency(goat.purchase_price)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="p-8 text-center bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl text-stone-500 text-sm">
            No livestock found matching the current search &amp; group filters.
          </div>
        )}
      </div>

      {/* 4. DESKTOP MODERN REGISTRY TABLE (md+) */}
      <div className="hidden md:block bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 rounded-3xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="sticky top-0 z-20 select-none bg-stone-100/90 dark:bg-stone-800/90 backdrop-blur-xs border-b border-stone-200 dark:border-stone-700 text-[11px] font-bold text-stone-600 dark:text-stone-300 uppercase tracking-wider">
              <tr>
                {isBulkMode && (
                  <th className="px-4 py-3.5 w-12 text-center border-b border-stone-200 dark:border-stone-700">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      ref={el => {
                        if (el) el.indeterminate = isIndeterminate;
                      }}
                      onChange={e => onSelectAllFiltered(e.target.checked)}
                      className="rounded border-stone-300 dark:border-stone-600 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                      title="Select All Records"
                    />
                  </th>
                )}

                <th
                  onClick={() => toggleSort('tag')}
                  className="px-5 py-3.5 cursor-pointer hover:text-stone-900 dark:hover:text-white transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>TAG &amp; NAME</span>
                    <span className="text-stone-400 font-mono text-[10px]">⇅</span>
                  </div>
                </th>

                <th
                  onClick={() => toggleSort('group')}
                  className="px-5 py-3.5 cursor-pointer hover:text-stone-900 dark:hover:text-white transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>GENETIC GROUP &amp; MATING</span>
                    <span className="text-stone-400 font-mono text-[10px]">⇅</span>
                  </div>
                </th>

                <th
                  onClick={() => toggleSort('status')}
                  className="px-5 py-3.5 cursor-pointer hover:text-stone-900 dark:hover:text-white transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>HERD STATUS &amp; ISOLATION</span>
                    <span className="text-stone-400 font-mono text-[10px]">⇅</span>
                  </div>
                </th>

                <th
                  onClick={() => toggleSort('price')}
                  className="px-5 py-3.5 cursor-pointer hover:text-stone-900 dark:hover:text-white transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>SELLER &amp; PURCHASE PRICE</span>
                    <span className="text-stone-400 font-mono text-[10px]">⇅</span>
                  </div>
                </th>

                <th
                  onClick={() => toggleSort('breed')}
                  className="px-5 py-3.5 cursor-pointer hover:text-stone-900 dark:hover:text-white transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>BREED &amp; GENDER</span>
                    <span className="text-stone-400 font-mono text-[10px]">⇅</span>
                  </div>
                </th>

                <th
                  onClick={() => toggleSort('weight')}
                  className="px-5 py-3.5 cursor-pointer hover:text-stone-900 dark:hover:text-white transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>WEIGHT ({weightUnit.toUpperCase()})</span>
                    <span className="text-stone-400 font-mono text-[10px]">⇅</span>
                  </div>
                </th>

                <th className="px-5 py-3.5 text-right">
                  <span>ACTIONS</span>
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-stone-200/60 dark:divide-stone-800">
              {paginatedGoats.length > 0 ? (
                paginatedGoats.map((goat, index) => {
                  const effectiveStatus = getGoatEffectiveStatus(goat);
                  const isSelected = selectedGoatIds.includes(goat.id);
                  const isEvenRow = index % 2 === 1;
                  const groupBadge = getGroupBadge(goat.group);
                  const routines = goat.quarantine_routines || [];
                  const completedRoutines = routines.filter(r => r.completed).length;

                  return (
                    <tr
                      key={`desktop-row-${goat.id}-${index}`}
                      className={`transition-colors ${
                        isEvenRow ? 'bg-stone-50/50 dark:bg-stone-900/40' : 'bg-white dark:bg-stone-900'
                      } hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 ${
                        isSelected ? 'ring-2 ring-emerald-500 ring-inset' : ''
                      }`}
                    >
                      {/* Checkbox */}
                      {isBulkMode && (
                        <td className="px-4 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => onToggleSelectGoat(goat.id)}
                            className="rounded border-stone-300 dark:border-stone-600 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                            title={`Select #${goat.tag_number}`}
                          />
                        </td>
                      )}

                      {/* Tag & Name */}
                      <td className="px-5 py-3">
                        <div>
                          <div className="font-extrabold text-stone-900 dark:text-white font-mono text-sm tracking-tight flex items-center gap-2">
                            <span>#{goat.tag_number}</span>
                            {goat.name && goat.name !== 'Unnamed Goat' && (
                              <span className="px-2 py-0.5 rounded-full border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-[11px] text-stone-700 dark:text-stone-300 font-semibold font-sans">
                                {goat.name}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-stone-400 dark:text-stone-500 font-mono mt-0.5">
                            DOB: {formatDateDisplay(goat.dob)}
                          </div>
                        </div>
                      </td>

                      {/* Genetic Lineage Group & Mating Compatibility */}
                      <td className="px-5 py-3">
                        <div className="flex flex-col gap-1 items-start">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-bold border ${groupBadge.pill}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${groupBadge.dot}`} />
                            {groupBadge.label}
                          </span>
                          <span className="text-[10px] text-stone-500 dark:text-stone-400 font-medium">
                            Permitted: <strong>{groupBadge.partnerLabel}</strong>
                          </span>
                        </div>
                      </td>

                      {/* Herd Status & Isolation */}
                      <td className="px-5 py-3">
                        <div className="flex flex-col gap-1 items-start">
                          {effectiveStatus === 'Active' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                              Active Herd
                            </span>
                          )}

                          {effectiveStatus === 'Quarantine' && (
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-300 border border-yellow-300">
                                <ShieldAlert className="w-3.5 h-3.5 text-yellow-600" />
                                30-Day Quarantine
                              </span>
                              <button
                                type="button"
                                onClick={() => setRoutineModalGoat(goat)}
                                className="px-2 py-0.5 rounded-md bg-stone-100 hover:bg-yellow-100 dark:bg-stone-800 dark:hover:bg-yellow-950 text-stone-700 hover:text-yellow-800 dark:text-stone-300 dark:hover:text-yellow-300 text-[11px] font-bold border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
                                title="Inspect medical intake routines"
                              >
                                {completedRoutines}/6 Routines
                              </button>
                            </div>
                          )}

                          {effectiveStatus === 'Pregnant' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border border-purple-300">
                              Pregnant (Doe)
                            </span>
                          )}

                          {effectiveStatus === 'Sold' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                              Sold
                            </span>
                          )}

                          {effectiveStatus === 'Dead' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300">
                              Deceased
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Seller & Purchase Price (Mortality Outflow Risk) */}
                      <td className="px-5 py-3">
                        <div>
                          <div className="font-bold text-stone-900 dark:text-white font-mono text-xs flex items-center gap-1">
                            <span>{goat.purchase_price ? formatCurrency(goat.purchase_price) : '—'}</span>
                            {goat.purchase_price ? (
                              <span
                                className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-sans"
                                title="Purchase price is directly accounted as outflow loss if mortality occurs"
                              >
                                Asset
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate max-w-[150px]">
                            {goat.seller_name ? `From: ${goat.seller_name}` : 'Direct Farm Stock'}
                          </div>
                        </div>
                      </td>

                      {/* Breed & Gender */}
                      <td className="px-5 py-3">
                        <div className="font-semibold text-stone-800 dark:text-stone-200 text-xs">
                          {goat.breed}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400">
                          {goat.gender === 'Female' ? '♀ Doe (Female)' : '♂ Buck (Male)'}
                        </div>
                      </td>

                      {/* Weight */}
                      <td className="px-5 py-3 font-mono font-bold text-stone-800 dark:text-stone-200 text-xs">
                        {goat.weight_kg ? formatWeight(goat.weight_kg) : '—'}
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Complete Dossier */}
                          <button
                            type="button"
                            onClick={() => onViewGoatRecord ? onViewGoatRecord(goat) : setQuickViewGoat(goat)}
                            className="p-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition-colors shadow-2xs cursor-pointer"
                            title="View Complete Dossier"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {/* Intake Routines (Quarantine) */}
                          {effectiveStatus === 'Quarantine' && (
                            <button
                              type="button"
                              onClick={() => setRoutineModalGoat(goat)}
                              className="p-1.5 rounded-xl border border-yellow-300 dark:border-yellow-700 bg-yellow-50 dark:bg-yellow-950 text-yellow-800 dark:text-yellow-200 hover:bg-yellow-100 transition-colors shadow-2xs cursor-pointer"
                              title="30-Day Medical Intake Routines"
                            >
                              <ShieldAlert className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Edit Goat */}
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(goat)}
                              className="p-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition-colors shadow-2xs cursor-pointer"
                              title="Edit Goat &amp; Group"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Pedigree */}
                          <button
                            type="button"
                            onClick={() => onViewPedigree(goat)}
                            className="p-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition-colors shadow-2xs cursor-pointer"
                            title="Lineage &amp; Pedigree"
                          >
                            <GitFork className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete */}
                          {isOwner && onDeleteGoat && (
                            <button
                              type="button"
                              onClick={() => handleDeleteGoatWithConfirm(goat)}
                              className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs transition-colors cursor-pointer"
                              title="Delete Record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-stone-500 text-sm">
                    No goat records match the selected group, status, or search query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {sortedGoats.length > 0 && (
          <div className="p-4 border-t border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
            <div>
              Showing {sortedGoats.length === 0 ? 0 : (currentPage - 1) * (pageSize === 'all' ? sortedGoats.length : pageSize) + 1} to{' '}
              {pageSize === 'all' ? sortedGoats.length : Math.min(currentPage * pageSize, sortedGoats.length)} of {sortedGoats.length} goats
            </div>

            <div className="flex items-center gap-2">
              <span className="font-medium text-stone-600 dark:text-stone-400">Rows per page:</span>
              <select
                value={pageSize}
                onChange={e => setPageSize(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                className="px-2 py-1 bg-stone-100 dark:bg-stone-800 rounded-lg text-xs font-bold border border-stone-300 dark:border-stone-700"
              >
                <option value={15}>15</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value="all">All</option>
              </select>

              {pageSize !== 'all' && totalPages > 1 && (
                <div className="flex items-center gap-1 ml-2">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span className="font-bold px-2 text-stone-800 dark:text-stone-200">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 5. 30-DAY QUARANTINE INTAKE MEDICAL ROUTINES MODAL */}
      {routineModalGoat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 max-w-xl w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-yellow-100 dark:bg-yellow-950/60 text-yellow-800 dark:text-yellow-300 flex items-center justify-center font-bold">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-white">
                    30-Day Biosecurity Quarantine Protocols
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Goat #{routineModalGoat.tag_number} ({routineModalGoat.name || 'Unnamed'}) • Group {routineModalGoat.group || 'A'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRoutineModalGoat(null)}
                className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Acquisition & Protocol Card */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 text-xs">
              <div>
                <span className="text-stone-400 text-[10px] uppercase font-bold block">Vendor / Seller</span>
                <span className="font-semibold text-stone-800 dark:text-stone-200">
                  {routineModalGoat.seller_name || 'Direct / Farm'}
                </span>
              </div>
              <div>
                <span className="text-stone-400 text-[10px] uppercase font-bold block">Purchase Price</span>
                <span className="font-semibold text-stone-800 dark:text-stone-200 font-mono">
                  {routineModalGoat.purchase_price ? formatCurrency(routineModalGoat.purchase_price) : '—'}
                </span>
              </div>
              <div>
                <span className="text-stone-400 text-[10px] uppercase font-bold block">Quarantine Start</span>
                <span className="font-mono text-stone-800 dark:text-stone-200">
                  {formatDateDisplay(routineModalGoat.quarantine_start_date?.split('T')[0] || routineModalGoat.created_at?.split('T')[0])}
                </span>
              </div>
            </div>

            {/* Checklist of Medical Checkups */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 flex items-center justify-between">
                <span>Intake Medical Checklist (30 Days)</span>
                <span className="text-emerald-700 dark:text-emerald-400">
                  {(routineModalGoat.quarantine_routines || []).filter(r => r.completed).length} of 6 Completed
                </span>
              </div>

              <div className="space-y-2">
                {(routineModalGoat.quarantine_routines || []).map((routine: QuarantineRoutineItem) => {
                  return (
                    <div
                      key={routine.id}
                      className={`p-3 rounded-2xl border transition-all flex items-start justify-between gap-3 ${
                        routine.completed
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50'
                          : 'bg-stone-50 dark:bg-stone-800/50 border-stone-200 dark:border-stone-700'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={routine.completed}
                          onChange={async e => {
                            const newCompleted = e.target.checked;
                            await updateQuarantineRoutine(
                              routineModalGoat.tag_number,
                              routine.id,
                              newCompleted,
                              user?.owner_name || activeStaffUser?.full_name || 'Farm Staff',
                              routine.notes
                            );
                            // Update local modal goat representation
                            setRoutineModalGoat(prev => {
                              if (!prev) return null;
                              const updatedR = (prev.quarantine_routines || []).map(r =>
                                r.id === routine.id
                                  ? {
                                      ...r,
                                      completed: newCompleted,
                                      completed_date: newCompleted ? new Date().toISOString().split('T')[0] : undefined,
                                    }
                                  : r
                              );
                              return { ...prev, quarantine_routines: updatedR };
                            });
                          }}
                          className="mt-1 rounded border-stone-300 dark:border-stone-600 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                        />
                        <div>
                          <div className={`text-xs font-bold ${routine.completed ? 'text-emerald-950 dark:text-emerald-200 line-through' : 'text-stone-900 dark:text-white'}`}>
                            {routine.name}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                            Category: <span className="capitalize font-semibold">{routine.category}</span>
                            {routine.notes && ` • ${routine.notes}`}
                          </div>
                          {routine.completed && routine.completed_date && (
                            <div className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                              ✓ Completed on {formatDateDisplay(routine.completed_date)} by {routine.administered_by || 'Staff'}
                            </div>
                          )}
                        </div>
                      </div>

                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase shrink-0 ${
                        routine.completed
                          ? 'bg-emerald-200 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200'
                          : 'bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-300'
                      }`}>
                        {routine.completed ? 'Done' : `Day ${routine.dayOffset}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end pt-3 border-t border-stone-100 dark:border-stone-800">
              <button
                type="button"
                onClick={() => setRoutineModalGoat(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. QUICK EDIT MODAL */}
      {quickEditGoat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
              <div className="flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-emerald-600" />
                <h3 className="text-base font-bold text-stone-900 dark:text-white">
                  Edit Goat: #{quickEditGoat.tag_number}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQuickEditGoat(null)}
                className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">Tag Number *</label>
                <input
                  type="text"
                  value={editTag}
                  onChange={e => setEditTag(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  placeholder="e.g. Apollo"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">Breed *</label>
                <input
                  type="text"
                  value={editBreed}
                  onChange={e => setEditBreed(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">Gender *</label>
                <select
                  value={editGender}
                  onChange={e => setEditGender(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="Female">Female (Doe)</option>
                  <option value="Male">Male (Buck)</option>
                </select>
              </div>

              {/* Genetic Lineage Group (A, B, C, D) */}
              <div>
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">
                  Genetic Group (Mating)
                </label>
                <select
                  value={editGroup}
                  onChange={e => setEditGroup(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="A">Group A (Mates with D)</option>
                  <option value="B">Group B (Mates with C)</option>
                  <option value="C">Group C (Mates with B)</option>
                  <option value="D">Group D (Mates with A)</option>
                </select>
              </div>

              {/* Status */}
              <div>
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">Herd Status</label>
                <select
                  value={editStatus}
                  onChange={e => setEditStatus(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="Active">Active</option>
                  <option value="Quarantine">Quarantine (30-day)</option>
                  <option value="Pregnant">Pregnant</option>
                  <option value="Sold">Sold</option>
                  <option value="Dead">Dead (Deceased)</option>
                </select>
              </div>

              {/* Seller Name */}
              <div>
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">Seller / Vendor Name</label>
                <input
                  type="text"
                  value={editSellerName}
                  onChange={e => setEditSellerName(e.target.value)}
                  placeholder="e.g. Nairobi Livestock Market"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Purchase Price */}
              <div>
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">
                  Purchase Price ({currency})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editPurchasePrice}
                  onChange={e => setEditPurchasePrice(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="250"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">Weight ({weightUnit})</label>
                <input
                  type="number"
                  value={editWeight}
                  onChange={e => setEditWeight(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="45"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={editDob}
                  onChange={e => setEditDob(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100 dark:border-stone-800">
              <button
                type="button"
                onClick={() => setQuickEditGoat(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
