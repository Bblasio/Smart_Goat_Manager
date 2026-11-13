import React, { useState, useMemo, useEffect } from 'react';
import {
  GoatRecord,
  HealthRecord,
  BreedingRecord,
  SaleRecord,
  GoatGroup,
} from '../types';
import { useUnits } from '../context/UnitsContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import { Pagination } from './Pagination';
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
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight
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
  const [activeMenuGoatId, setActiveMenuGoatId] = useState<string | null>(null);
  const [expandedMobileGoatIds, setExpandedMobileGoatIds] = useState<Record<string, boolean>>({});
  const [quickViewGoat, setQuickViewGoat] = useState<GoatRecord | null>(null);

  const handleDeleteGoatWithConfirm = (goat: GoatRecord) => {
    if (!onDeleteGoat) return;
    confirmDelete({
      title: 'Delete Record?',
      itemName: `Goat ${goat.tag_number || goat.id}${goat.name ? ` (${goat.name})` : ''}`,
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
  const [quickEditGoat, setQuickEditGoat] = useState<GoatRecord | null>(null);
  const [sortField, setSortField] = useState<'tag' | 'status' | 'breed' | 'gender' | 'weight' | 'dob'>('tag');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Edit form state
  const [editTag, setEditTag] = useState('');
  const [editName, setEditName] = useState('');
  const [editBreed, setEditBreed] = useState('');
  const [editGender, setEditGender] = useState<'Male' | 'Female'>('Female');
  const [editWeight, setEditWeight] = useState<number | ''>('');
  const [editDob, setEditDob] = useState('');
  const [editStatus, setEditStatus] = useState<GoatRecord['status']>('Active');
  const [editGroup, setEditGroup] = useState<GoatGroup>('A');
  const [editSeller, setEditSeller] = useState('');
  const [editPrice, setEditPrice] = useState<number | ''>('');
  const [editPhotoUrl, setEditPhotoUrl] = useState<string | undefined>(undefined);

  const getGroupBadge = (grp?: string) => {
    const raw = (grp || 'A').toUpperCase();
    const g = (raw === 'B' || raw === 'C' || raw === 'D') ? raw : 'A';
    const styles: Record<string, string> = {
      A: 'bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300 border-purple-300 dark:border-purple-800',
      B: 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300 border-blue-300 dark:border-blue-800',
      C: 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border-amber-300 dark:border-amber-800',
      D: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
    };
    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border shadow-2xs ${styles[g]}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-current" />
        Group {g}
      </span>
    );
  };

  const getQuarantineProgress = (goat: GoatRecord) => {
    const start = goat.quarantine_start_date ? new Date(goat.quarantine_start_date) : new Date(goat.created_at || Date.now());
    const now = new Date();
    const diffDays = Math.max(0, Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
    const totalDays = goat.quarantine_days || 30;
    const currentDay = Math.min(totalDays, diffDays + 1);
    const daysLeft = Math.max(0, totalDays - currentDay);
    const routines = goat.quarantine_routines || [];
    const completedRoutines = routines.filter(r => r.completed).length;
    return { currentDay, totalDays, daysLeft, routinesCount: routines.length, completedRoutines };
  };

  const handleOpenEdit = (goat: GoatRecord) => {
    setQuickEditGoat(goat);
    setEditTag(goat.tag_number);
    setEditName(goat.name || '');
    setEditBreed(goat.breed);
    setEditGender(goat.gender);
    setEditWeight(goat.weight_kg || '');
    setEditDob(goat.dob || '');
    setEditStatus(goat.status);
    const rawGrp = (goat.group || 'A').toUpperCase();
    setEditGroup((rawGrp === 'B' || rawGrp === 'C' || rawGrp === 'D') ? (rawGrp as GoatGroup) : 'A');
    setEditSeller(goat.seller_name || '');
    setEditPrice(goat.purchase_price !== undefined ? goat.purchase_price : '');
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
      seller_name: editSeller.trim() || undefined,
      purchase_price: editPrice === '' ? undefined : Number(editPrice),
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

  // Helper to determine effective status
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

  // Helper for health info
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
          badgeLabel: 'Sick',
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
          subtitle: latest.condition?.includes('Routine') ? `${latest.condition} Checked: ${latest.checkup_date}` : gestWeeks,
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
      subtitle: `Checked: 2 Aug 2026`,
      date: '2026-08-02',
    };
  };

  // Helper for sale record
  const getSaleInfo = (goat: GoatRecord) => {
    const price = salesPriceMap.get(goat.tag_number.toUpperCase()) ?? salesPriceMap.get(goat.id.toUpperCase());
    if (price === undefined) return null;
    return formatCurrency(price);
  };

  // Date formatter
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

  // Deduplicate goats by ID to guarantee unique keys across herd lists
  const uniqueGoats = useMemo(() => {
    const seen = new Set<string>();
    return goats.filter(g => {
      if (!g || !g.id) return false;
      if (seen.has(g.id)) return false;
      seen.add(g.id);
      return true;
    });
  }, [goats]);

  // Sorting
  const sortedGoats = useMemo(() => {
    return [...uniqueGoats].sort((a, b) => {
      let comp = 0;
      if (sortField === 'tag') comp = a.tag_number.localeCompare(b.tag_number, undefined, { numeric: true });
      else if (sortField === 'status') comp = (a.status || '').localeCompare(b.status || '');
      else if (sortField === 'breed') comp = a.breed.localeCompare(b.breed);
      else if (sortField === 'gender') comp = a.gender.localeCompare(b.gender);
      else if (sortField === 'weight') comp = (a.weight_kg || 0) - (b.weight_kg || 0);
      else if (sortField === 'dob') comp = (a.dob || '').localeCompare(b.dob || '');
      return sortOrder === 'asc' ? comp : -comp;
    });
  }, [uniqueGoats, sortField, sortOrder]);

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Pagination for high responsiveness with large herds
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
  }, [uniqueGoats.length, sortField, sortOrder]);

  const paginatedGoats = useMemo(() => {
    if (pageSize === 'all') return sortedGoats;
    const start = (currentPage - 1) * pageSize;
    return sortedGoats.slice(start, start + pageSize);
  }, [sortedGoats, currentPage, pageSize]);

  const isAllSelected = uniqueGoats.length > 0 && selectedGoatIds.length === uniqueGoats.length;
  const isIndeterminate = selectedGoatIds.length > 0 && selectedGoatIds.length < uniqueGoats.length;

  return (
    <div className="w-full">
      {/* Mobile Card-per-Row Fallback (visible on screens < 768px) */}
      <div className="block md:hidden space-y-3 mb-4">
        {sortedGoats.length > 0 ? (
          paginatedGoats.map((goat, index) => {
            const effectiveStatus = getGoatEffectiveStatus(goat);
            const healthInfo = getGoatHealthInfo(goat);
            const salePrice = effectiveStatus === 'Sold' ? getSaleInfo(goat) : null;
            const isSelected = selectedGoatIds.includes(goat.id);
            const isExpanded = !!expandedMobileGoatIds[goat.id];

            return (
              <div
                key={`mobile-${goat.id}-${index}`}
                className={`p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/80 dark:border-emerald-800/50 shadow-xs transition-all ${
                  isSelected ? 'ring-2 ring-emerald-500/70' : ''
                }`}
              >
                {/* Primary Card View: Tag & Name, Health Status, Breed */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {isBulkMode && (
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelectGoat(goat.id)}
                        className="rounded border-stone-300 dark:border-stone-600 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                        title={`Select ${goat.tag_number}`}
                      />
                    )}
                    <div>
                      <div className="font-extrabold text-stone-900 dark:text-stone-100 font-mono text-sm tracking-tight flex items-center gap-1.5 flex-wrap">
                        <span>{goat.tag_number}</span>
                        {getGroupBadge(goat.group)}
                      </div>
                      <div className="mt-0.5">
                        {goat.name && goat.name !== 'Unnamed Goat' ? (
                          <span className="px-2 py-0.5 rounded-full border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-[11px] text-stone-700 dark:text-stone-300 font-medium inline-block">
                            {goat.name}
                          </span>
                        ) : (
                          <span className="italic text-[#b7bab2] text-xs">No name</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Health Status Pill (Primary Field) */}
                  <div className="flex flex-col items-end gap-1">
                    {healthInfo.status === 'Healthy' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a]" />
                        Healthy
                      </span>
                    )}
                    {healthInfo.status === 'Pregnant' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#E7F4EE] text-[#0F6E56] dark:bg-[#04342C] dark:text-[#5DCAA5] border border-[#C3E6D6] dark:border-[#085041]">
                        Pregnant
                      </span>
                    )}
                    {healthInfo.status === 'Sick' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#e11d48]" />
                        Critical
                      </span>
                    )}
                  </div>
                </div>

                {/* Primary Field: Breed & Origin */}
                <div className="mt-2.5 flex items-center justify-between text-xs text-stone-600 dark:text-stone-300 pt-2 border-t border-stone-100 dark:border-stone-800">
                  <div className="flex items-center gap-1.5">
                    <span className="text-stone-400 text-[11px] uppercase tracking-wide">Breed:</span>
                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                      {goat.breed || <span className="italic text-[#b7bab2] font-normal">—</span>}
                    </span>
                  </div>

                  {/* Tap to expand/collapse remaining fields */}
                  <button
                    type="button"
                    onClick={() => toggleMobileExpand(goat.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 p-1 rounded-md"
                  >
                    <span>{isExpanded ? 'Less' : 'Details'}</span>
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* Expanded Details Section */}
                {isExpanded && (
                  <div className="mt-2.5 pt-2.5 border-t border-dashed border-stone-200 dark:border-stone-800 space-y-2.5 text-xs animate-fade-in">
                    <div className="grid grid-cols-2 gap-2 text-stone-600 dark:text-stone-300">
                      <div>
                        <span className="text-stone-400 text-[10px] uppercase block">Herd Status</span>
                        <div className="mt-0.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              effectiveStatus === 'Active'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300'
                                : effectiveStatus === 'Pregnant'
                                ? 'bg-[#E7F4EE] text-[#0F6E56] dark:bg-[#04342C] dark:text-[#5DCAA5] border border-[#C3E6D6] dark:border-[#085041]'
                                : effectiveStatus === 'Sold'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300'
                                : effectiveStatus === 'Quarantine'
                                ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/90 dark:text-amber-300 border border-amber-300'
                                : 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300'
                            }`}
                          >
                            {effectiveStatus}
                          </span>
                          {effectiveStatus === 'Quarantine' && (() => {
                            const qInfo = getQuarantineProgress(goat);
                            return (
                              <div className="text-[10px] font-mono font-bold text-amber-800 dark:text-amber-300 mt-1">
                                Day {qInfo.currentDay} of {qInfo.totalDays} ({qInfo.daysLeft}d left)
                              </div>
                            );
                          })()}
                          {salePrice !== null && (
                            <span className="block text-[11px] font-mono text-amber-700 dark:text-amber-400 font-bold mt-0.5">
                              {salePrice}
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <span className="text-stone-400 text-[10px] uppercase block">Seller &amp; Cost</span>
                        <div className="font-semibold text-stone-800 dark:text-stone-200 mt-0.5 truncate">
                          {goat.seller_name || 'Vendor —'}
                        </div>
                        <div className="font-mono text-emerald-700 dark:text-emerald-400 font-bold text-[11px]">
                          {goat.purchase_price ? formatCurrency(goat.purchase_price) : '—'}
                        </div>
                      </div>

                      <div>
                        <span className="text-stone-400 text-[10px] uppercase block">Gender</span>
                        <span className="font-medium text-stone-800 dark:text-stone-200 mt-0.5 block">
                          {goat.gender === 'Female' ? '♀ Female' : '♂ Male'}
                        </span>
                      </div>

                      <div>
                        <span className="text-stone-400 text-[10px] uppercase block">Weight ({weightUnit})</span>
                        <span className="font-mono font-medium text-stone-800 dark:text-stone-200 mt-0.5 block">
                          {goat.weight_kg ? formatWeight(goat.weight_kg) : <span className="italic text-[#b7bab2] font-normal">—</span>}
                        </span>
                      </div>

                      <div>
                        <span className="text-stone-400 text-[10px] uppercase block">Date of Birth</span>
                        <span className="font-mono text-stone-800 dark:text-stone-200 mt-0.5 block">
                          {goat.dob ? formatDateDisplay(goat.dob) : <span className="italic text-[#b7bab2] font-normal">—</span>}
                        </span>
                      </div>
                    </div>

                    {/* Actions Row */}
                    <div className="flex items-center justify-between gap-1 pt-2 border-t border-stone-100 dark:border-stone-800">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (onViewGoatRecord) {
                              onViewGoatRecord(goat);
                            } else {
                              setQuickViewGoat(goat);
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          title="View complete records"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(goat)}
                            className="px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 text-xs font-semibold flex items-center gap-1"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onViewPedigree(goat)}
                          className="px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 text-xs font-semibold flex items-center gap-1"
                          title="Breeding record"
                        >
                          <GitFork className="w-3.5 h-3.5" />
                          <span>Pedigree</span>
                        </button>
                      </div>

                      {isOwner && onDeleteGoat && (
                        <button
                          type="button"
                          onClick={() => handleDeleteGoatWithConfirm(goat)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs"
                          title="Delete record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="p-8 text-center bg-white dark:bg-[#131F1A] border border-emerald-200/80 dark:border-emerald-800/50 rounded-2xl text-stone-500 text-sm">
            No goat records found matching your filters.
          </div>
        )}
      </div>

      {/* Table Container (visible on md+ with sticky header & 56px zebra rows) */}
      <div className="hidden md:block bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 rounded-3xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto max-h-[calc(100vh-230px)] overflow-y-auto">
          <table className="w-full text-left text-sm border-collapse record-table-grid">
            {/* Sticky Table Header (emerald-tinted with 1px bottom border) */}
            <thead className="sticky top-0 z-20 select-none">
              <tr className="border-b border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/90 text-[11px] font-bold text-emerald-900 dark:text-emerald-200 uppercase tracking-wider">
                {isBulkMode && (
                  <th className="px-4 py-3.5 w-12 text-center bg-emerald-50 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      ref={el => {
                        if (el) el.indeterminate = isIndeterminate;
                      }}
                      onChange={e => onSelectAllFiltered(e.target.checked)}
                      className="rounded border-emerald-300 dark:border-emerald-700 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                      title="Select All Records"
                    />
                  </th>
                )}

                <th
                  onClick={() => toggleSort('tag')}
                  className="px-6 py-3.5 cursor-pointer hover:text-emerald-700 dark:hover:text-white transition-colors bg-emerald-50 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800"
                >
                  <div className="flex items-center gap-1.5">
                    <span>TAG & NAME</span>
                    <span className="text-emerald-500 dark:text-emerald-400 font-mono text-[10px]">⇅</span>
                  </div>
                </th>

                <th className="px-5 py-3.5 bg-emerald-50 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>GROUP</span>
                  </div>
                </th>

                <th
                  onClick={() => toggleSort('status')}
                  className="px-6 py-3.5 cursor-pointer hover:text-emerald-700 dark:hover:text-white transition-colors bg-emerald-50 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800"
                >
                  <div className="flex items-center gap-1.5">
                    <span>HERD STATUS</span>
                    <span className="text-emerald-500 dark:text-emerald-400 font-mono text-[10px]">⇅</span>
                  </div>
                </th>

                <th
                  onClick={() => toggleSort('breed')}
                  className="px-6 py-3.5 cursor-pointer hover:text-emerald-700 dark:hover:text-white transition-colors bg-emerald-50 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800"
                >
                  <div className="flex items-center gap-1.5">
                    <span>BREED</span>
                    <span className="text-emerald-500 dark:text-emerald-400 font-mono text-[10px]">⇅</span>
                  </div>
                </th>

                <th className="px-5 py-3.5 bg-emerald-50 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800">
                  <span>ORIGIN &amp; PRICE</span>
                </th>

                <th
                  onClick={() => toggleSort('gender')}
                  className="px-6 py-3.5 cursor-pointer hover:text-emerald-700 dark:hover:text-white transition-colors bg-emerald-50 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800"
                >
                  <div className="flex items-center gap-1.5">
                    <span>GENDER</span>
                    <span className="text-emerald-500 dark:text-emerald-400 font-mono text-[10px]">⇅</span>
                  </div>
                </th>

                <th
                  onClick={() => toggleSort('weight')}
                  className="px-6 py-3.5 cursor-pointer hover:text-emerald-700 dark:hover:text-white transition-colors bg-emerald-50 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800"
                >
                  <div className="flex items-center gap-1.5">
                    <span>WEIGHT ({weightUnit.toUpperCase()})</span>
                    <span className="text-emerald-500 dark:text-emerald-400 font-mono text-[10px]">⇅</span>
                  </div>
                </th>

                <th className="px-6 py-3.5 bg-emerald-50 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800">
                  DATE OF BIRTH
                </th>

                <th className="px-6 py-3.5 text-right bg-emerald-50 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-center justify-end gap-2">
                    <span>ACTIONS</span>
                    <Settings className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                </th>
              </tr>
            </thead>

            {/* Table Body with 15px row padding, Zebra Striping (#fbfbf9), and #e7f3ec hover */}
            <tbody className="divide-y divide-stone-200/50 dark:divide-stone-800/80">
              {sortedGoats.length > 0 ? (
                paginatedGoats.map((goat, index) => {
                  const effectiveStatus = getGoatEffectiveStatus(goat);
                  const healthInfo = getGoatHealthInfo(goat);
                  const salePrice = effectiveStatus === 'Sold' ? getSaleInfo(goat) : null;
                  const isSelected = selectedGoatIds.includes(goat.id);

                  // Zebra striping: Even rows subtle emerald tint, odd rows pure white
                  const isEvenRow = index % 2 === 1;
                  const zebraBgClass = isEvenRow ? 'bg-emerald-50/25 dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]';

                  return (
                    <tr
                      key={`goat-row-${goat.id}-${index}`}
                      className={`transition-colors ${zebraBgClass} hover:bg-[#e7f3ec] dark:hover:bg-emerald-950/35 ${
                        isSelected ? 'ring-2 ring-emerald-500/70 ring-inset' : ''
                      }`}
                    >
                      {/* Column 1: Checkbox */}
                      {isBulkMode && (
                        <td className="px-4 py-[15px] text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => onToggleSelectGoat(goat.id)}
                            className="rounded border-stone-300 dark:border-stone-600 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                            title={`Select ${goat.tag_number}`}
                          />
                        </td>
                      )}

                      {/* Column 2: Tag & Name */}
                      <td className="px-6 py-[15px]">
                        <div>
                          <div className="font-extrabold text-stone-900 dark:text-stone-100 font-mono text-sm tracking-tight flex items-center gap-1.5">
                            <span>{goat.tag_number}</span>
                          </div>
                          <div className="mt-1">
                            {goat.name && goat.name !== 'Unnamed Goat' ? (
                              <span className="px-2.5 py-0.5 rounded-full border border-stone-300 dark:border-stone-700 bg-white/80 dark:bg-stone-800 text-[11px] text-stone-700 dark:text-stone-300 font-medium inline-block shadow-2xs">
                                {goat.name}
                              </span>
                            ) : (
                              <span className="italic text-[#b7bab2] text-xs">No name</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Column 3: Group Badge (A, B, C, D) */}
                      <td className="px-5 py-[15px]">
                        {getGroupBadge(goat.group)}
                      </td>

                      {/* Column 4: Herd Status (Static Badge + 30-Day Quarantine Protocol Countdown if in Quarantine) */}
                      <td className="px-6 py-[15px]">
                        <div className="flex flex-col gap-1 items-start">
                          {effectiveStatus === 'Active' && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 shadow-2xs">
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                              Active
                            </span>
                          )}
                          {effectiveStatus === 'Pregnant' && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#E7F4EE] text-[#0F6E56] dark:bg-[#04342C] dark:text-[#5DCAA5] border border-[#C3E6D6] dark:border-[#085041] shadow-none">
                              <span className="w-2 h-2 rounded-full bg-[#0F6E56] dark:bg-[#5DCAA5]" />
                              Pregnant
                            </span>
                          )}
                          {effectiveStatus === 'Sold' && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-800 shadow-2xs">
                              <span className="w-2 h-2 rounded-full bg-amber-500" />
                              Sold
                            </span>
                          )}
                          {effectiveStatus === 'Quarantine' && (() => {
                            const qInfo = getQuarantineProgress(goat);
                            return (
                              <div className="flex flex-col gap-1 items-start">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 dark:bg-amber-950/90 dark:text-amber-300 border border-amber-300 dark:border-amber-800 shadow-2xs">
                                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                                  30-Day Quarantine
                                </span>
                                <span className="text-[10px] font-mono font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/40 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800">
                                  Day {qInfo.currentDay} of {qInfo.totalDays} ({qInfo.daysLeft}d left)
                                </span>
                                {qInfo.routinesCount > 0 && (
                                  <span className="text-[10px] text-stone-500 dark:text-stone-400 font-medium">
                                    ✓ {qInfo.completedRoutines}/{qInfo.routinesCount} routines done
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                          {effectiveStatus === 'Dead' && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300 dark:border-rose-800 shadow-2xs">
                              <span className="w-2 h-2 rounded-full bg-rose-500" />
                              Dead
                            </span>
                          )}

                          {/* Price below if Sold */}
                          {effectiveStatus === 'Sold' && (
                            <span className="text-xs font-bold text-stone-900 dark:text-stone-100 font-mono mt-0.5">
                              {salePrice || formatCurrency(30000)}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Column 5: Breed */}
                      <td className="px-6 py-[15px] text-stone-700 dark:text-stone-300 font-medium">
                        {goat.breed || <span className="italic text-[#b7bab2] text-xs font-normal">—</span>}
                      </td>

                      {/* Column 6: Origin (Seller) & Price */}
                      <td className="px-5 py-[15px] text-xs">
                        <div className="font-semibold text-stone-800 dark:text-stone-200 truncate max-w-[130px]" title={goat.seller_name || 'Vendor'}>
                          {goat.seller_name || <span className="text-stone-400 font-normal italic">Vendor —</span>}
                        </div>
                        <div className="font-mono text-stone-600 dark:text-stone-400 mt-0.5">
                          {goat.purchase_price != null ? (
                            <span className="font-bold text-emerald-700 dark:text-emerald-400">
                              {formatCurrency(goat.purchase_price)}
                            </span>
                          ) : (
                            <span className="text-stone-400 italic text-[11px]">—</span>
                          )}
                        </div>
                      </td>

                      {/* Column 7: Gender */}
                      <td className="px-6 py-[15px]">
                        {goat.gender === 'Female' ? (
                          <span className="text-fuchsia-600 dark:text-fuchsia-400 font-semibold text-xs flex items-center gap-1">
                            <span>♀</span>
                            <span>Female</span>
                          </span>
                        ) : (
                          <span className="text-blue-600 dark:text-blue-400 font-semibold text-xs flex items-center gap-1">
                            <span>♂</span>
                            <span>Male</span>
                          </span>
                        )}
                      </td>

                      {/* Column 8: Weight */}
                      <td className="px-6 py-[15px] font-extrabold text-stone-900 dark:text-stone-100 font-mono text-xs">
                        {goat.weight_kg ? formatWeight(goat.weight_kg) : <span className="italic text-[#b7bab2] text-xs font-normal">—</span>}
                      </td>

                      {/* Column 9: Date of Birth */}
                      <td className="px-6 py-[15px] text-stone-600 dark:text-stone-400 font-mono text-xs whitespace-nowrap">
                        {goat.dob ? formatDateDisplay(goat.dob) : <span className="italic text-[#b7bab2] text-xs font-normal">—</span>}
                      </td>

                      {/* Column 10: 4 Action Buttons with Clear Plain-Word Tooltips */}
                      <td className="px-6 py-[15px] text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* 1. Eye Button: Complete Animal Records */}
                          <button
                            type="button"
                            onClick={() => {
                              if (onViewGoatRecord) {
                                onViewGoatRecord(goat);
                              } else {
                                setQuickViewGoat(goat);
                              }
                            }}
                            className="w-8 h-8 rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-100/90 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 flex items-center justify-center text-stone-700 dark:text-stone-300 transition-colors shadow-2xs cursor-pointer"
                            title="View complete records"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* 2. Pencil Button: Edit Goat (Owner Only) */}
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(goat)}
                              className="w-8 h-8 rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-100/90 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 flex items-center justify-center text-stone-700 dark:text-stone-300 transition-colors shadow-2xs"
                              title="Edit"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* 3. Pedigree Tree Button */}
                          <button
                            type="button"
                            onClick={() => onViewPedigree(goat)}
                            className="w-8 h-8 rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-100/90 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 flex items-center justify-center text-stone-700 dark:text-stone-300 transition-colors shadow-2xs"
                            title="Breeding record"
                          >
                            <GitFork className="w-4 h-4" />
                          </button>

                          {/* 4. More Options Button (...) */}
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setActiveMenuGoatId(activeMenuGoatId === goat.id ? null : goat.id)}
                              className="w-8 h-8 rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-100/90 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 flex items-center justify-center text-stone-700 dark:text-stone-300 transition-colors shadow-2xs"
                              title="More actions"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </button>

                            {/* Dropdown Menu matching the template */}
                            {activeMenuGoatId === goat.id && (
                              <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-[#131F1A] border border-emerald-200 dark:border-emerald-800/70 rounded-xl shadow-xl z-30 py-1 text-left animate-in fade-in zoom-in-95 duration-100">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUpdateGoatStatus(goat.id, 'Quarantine');
                                    setActiveMenuGoatId(null);
                                  }}
                                  className="w-full px-3.5 py-2 text-xs text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-2"
                                >
                                  <Archive className="w-3.5 h-3.5 text-stone-400" />
                                  <span>Archive</span>
                                </button>

                                {isOwner && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleOpenEdit(goat);
                                      setActiveMenuGoatId(null);
                                    }}
                                    className="w-full px-3.5 py-2 text-xs text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-2"
                                  >
                                    <ArrowRightLeft className="w-3.5 h-3.5 text-stone-400" />
                                    <span>Move Pen</span>
                                  </button>
                                )}

                                {onNavigateToHealthWithGoat && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onNavigateToHealthWithGoat(goat.tag_number);
                                      setActiveMenuGoatId(null);
                                    }}
                                    className="w-full px-3.5 py-2 text-xs text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-2"
                                  >
                                    <Stethoscope className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>Medical Log</span>
                                  </button>
                                )}

                                {isOwner && onDeleteGoat && (
                                  <>
                                    <div className="border-t border-stone-100 dark:border-stone-800 my-1" />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveMenuGoatId(null);
                                        handleDeleteGoatWithConfirm(goat);
                                      }}
                                      className="w-full px-3.5 py-2 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Delete Record</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-stone-500 dark:text-stone-400 text-sm">
                    No goat records found matching your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Responsive Numbered Pagination Controls */}
      {sortedGoats.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalRecords={sortedGoats.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[10, 25, 50, 100, 'all']}
          itemName="goats"
          className="mt-4"
        />
      )}

      {/* Quick View Modal */}
      {quickViewGoat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#131F1A] border border-emerald-200/90 dark:border-emerald-800/60 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-stone-900 dark:text-white font-mono">
                  {quickViewGoat.tag_number}
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {quickViewGoat.name && quickViewGoat.name !== 'Unnamed Goat' ? (
                    quickViewGoat.name
                  ) : (
                    <span className="italic text-[#b7bab2]">No name</span>
                  )}{' '}
                  • {quickViewGoat.breed || <span className="italic text-[#b7bab2]">—</span>}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickViewGoat(null)}
                className="p-2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-100 dark:border-stone-800">
                <span className="text-stone-400 font-semibold uppercase text-[10px]">Gender</span>
                <p className="font-bold text-stone-800 dark:text-stone-200 mt-0.5">{quickViewGoat.gender}</p>
              </div>
              <div className="p-3 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-100 dark:border-stone-800">
                <span className="text-stone-400 font-semibold uppercase text-[10px]">Current Status</span>
                <p className="font-bold text-stone-800 dark:text-stone-200 mt-0.5">{quickViewGoat.status}</p>
              </div>
              <div className="p-3 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-100 dark:border-stone-800">
                <span className="text-stone-400 font-semibold uppercase text-[10px]">Weight</span>
                <p className="font-bold text-stone-800 dark:text-stone-200 mt-0.5">
                  {quickViewGoat.weight_kg ? formatWeight(quickViewGoat.weight_kg) : formatWeight(45)}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-100 dark:border-stone-800">
                <span className="text-stone-400 font-semibold uppercase text-[10px]">Date of Birth</span>
                <p className="font-bold text-stone-800 dark:text-stone-200 mt-0.5 font-mono">
                  {formatDateDisplay(quickViewGoat.dob)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
              <button
                type="button"
                onClick={() => {
                  onViewPedigree(quickViewGoat);
                  setQuickViewGoat(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 flex items-center gap-1.5"
              >
                <GitFork className="w-3.5 h-3.5" />
                <span>Pedigree Tree</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleOpenEdit(quickViewGoat);
                  setQuickViewGoat(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit Goat</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Edit Modal */}
      {quickEditGoat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white dark:bg-[#131F1A] border border-emerald-200/90 dark:border-emerald-800/60 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
              <div className="flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-emerald-600" />
                <h3 className="text-base font-bold text-stone-900 dark:text-white">
                  Edit Goat: {quickEditGoat.tag_number}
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
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">Tag Number</label>
                <input
                  type="text"
                  value={editTag}
                  onChange={e => setEditTag(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">Breed</label>
                <input
                  type="text"
                  value={editBreed}
                  onChange={e => setEditBreed(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">Gender</label>
                <select
                  value={editGender}
                  onChange={e => setEditGender(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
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
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">Status</label>
                <select
                  value={editStatus}
                  onChange={e => setEditStatus(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="Active">Active</option>
                  <option value="Pregnant">Pregnant</option>
                  <option value="Quarantine">Quarantine</option>
                  <option value="Sold">Sold</option>
                  <option value="Dead">Dead (Deceased)</option>
                </select>
              </div>

              <div>
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">Herd Group</label>
                <select
                  value={editGroup}
                  onChange={e => setEditGroup(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
                >
                  <option value="A">Group A</option>
                  <option value="B">Group B</option>
                  <option value="C">Group C</option>
                  <option value="D">Group D</option>
                </select>
              </div>

              <div>
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">Seller / Vendor</label>
                <input
                  type="text"
                  value={editSeller}
                  onChange={e => setEditSeller(e.target.value)}
                  placeholder="e.g. Samuel Kiprop"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-stone-600 dark:text-stone-400 font-semibold mb-1">Purchase Price ({currency})</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={editPrice}
                  onChange={e => setEditPrice(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="0.00"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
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
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 shadow-xs"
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
