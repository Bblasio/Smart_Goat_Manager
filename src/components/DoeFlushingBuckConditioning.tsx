import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  X,
  Calendar,
  Clock,
  Heart,
  Activity,
  Search,
  Sparkles,
  Info,
  LayoutGrid,
  List
} from 'lucide-react';
import {
  GoatRecord,
  DoeFlushingRecord,
  BuckConditioningRecord,
  DoeBodyCondition,
  DoeFlushingStatus,
  BuckBodyCondition,
  BuckHealthStatus,
  BuckBreedingReadiness,
} from '../types';
import {
  formatGoatAge,
  isGoatKid,
  MIN_DOE_BREEDING_AGE_MONTHS,
  MIN_BUCK_BREEDING_AGE_MONTHS,
} from '../utils/dateHelper';
import { useToast } from '../context/ToastContext';
import { useFarm } from '../context/FarmContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';

interface DoeFlushingBuckConditioningProps {
  goats: GoatRecord[];
  onCountsChange?: (counts: { doeFlushingCount: number; buckConditioningCount: number }) => void;
  doeRecords?: DoeFlushingRecord[];
  setDoeRecords?: React.Dispatch<React.SetStateAction<DoeFlushingRecord[]>>;
  buckRecords?: BuckConditioningRecord[];
  setBuckRecords?: React.Dispatch<React.SetStateAction<BuckConditioningRecord[]>>;
  matedDoeTags?: Set<string>;
  matedBuckTags?: Set<string>;
}

export const DoeFlushingBuckConditioning: React.FC<DoeFlushingBuckConditioningProps> = ({
  goats,
  onCountsChange,
  doeRecords: propDoeRecords,
  setDoeRecords: propSetDoeRecords,
  buckRecords: propBuckRecords,
  setBuckRecords: propSetBuckRecords,
  matedDoeTags,
  matedBuckTags,
}) => {
  const { showToast } = useToast();
  const { confirmDelete } = useConfirmDialog();
  const {
    doeFlushingRecords: farmDoeRecords,
    buckConditioningRecords: farmBuckRecords,
    addDoeFlushingRecord,
    updateDoeFlushingRecord,
    deleteDoeFlushingRecord,
    addBuckConditioningRecord,
    updateBuckConditioningRecord,
    deleteBuckConditioningRecord,
  } = useFarm();

  // Map goats by tag for quick lookup
  const goatMap = useMemo(() => {
    const map = new Map<string, GoatRecord>();
    goats.forEach(g => {
      if (g.tag_number) map.set(g.tag_number.trim().toUpperCase(), g);
    });
    return map;
  }, [goats]);

  // Only mature breeding-age does (>= 8 months) can be enrolled in flushing
  const activeDoes = useMemo(() => {
    return goats.filter(
      g =>
        g.gender === 'Female' &&
        (g.status === 'Active' || !g.status || g.status.toLowerCase() === 'active') &&
        !isGoatKid(g.dob, MIN_DOE_BREEDING_AGE_MONTHS)
    );
  }, [goats]);

  // Only mature breeding-age bucks (>= 8 months) can be enrolled in conditioning
  const activeBucks = useMemo(() => {
    return goats.filter(
      g =>
        (g.gender === 'Male' || (g as any).sex === 'Male') &&
        (g.status === 'Active' || !g.status || g.status.toLowerCase() === 'active') &&
        !isGoatKid(g.dob, MIN_BUCK_BREEDING_AGE_MONTHS)
    );
  }, [goats]);

  // Pre-breeding Doe Flushing & Buck Conditioning records connected directly to database
  const doeRecords = propDoeRecords ?? farmDoeRecords;
  const buckRecords = propBuckRecords ?? farmBuckRecords;

  // Active flushing does strictly excludes does that have already been moved to mating
  const activeFlushingDoes = useMemo(() => {
    return (doeRecords || []).filter(r => !matedDoeTags?.has(r.doe_tag.trim().toUpperCase()));
  }, [doeRecords, matedDoeTags]);

  // Report counts to parent
  useEffect(() => {
    if (onCountsChange) {
      const doeFlushingCount = activeFlushingDoes.filter(r => r.status === 'Ongoing').length;
      const buckConditioningCount = (buckRecords || []).filter(r => r.breeding_readiness === 'Conditioning').length;
      onCountsChange({ doeFlushingCount, buckConditioningCount });
    }
  }, [activeFlushingDoes, buckRecords, onCountsChange]);

  // Search & Filter State
  const [doeSearchQuery, setDoeSearchQuery] = useState('');
  const [doeStatusFilter, setDoeStatusFilter] = useState<'ALL' | 'Ongoing' | 'Complete'>('ALL');

  const [buckSearchQuery, setBuckSearchQuery] = useState('');
  const [buckStatusFilter, setBuckStatusFilter] = useState<'ALL' | 'Conditioning' | 'Ready'>('ALL');

  // Filtered Doe Records
  const filteredDoeRecords = useMemo(() => {
    return activeFlushingDoes.filter(r => {
      const matchSearch =
        doeSearchQuery.trim() === '' ||
        r.doe_tag.toLowerCase().includes(doeSearchQuery.toLowerCase()) ||
        r.feeding_program?.toLowerCase().includes(doeSearchQuery.toLowerCase());
      const matchStatus = doeStatusFilter === 'ALL' || r.status === doeStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [activeFlushingDoes, doeSearchQuery, doeStatusFilter]);

  // Filtered Buck Records
  const filteredBuckRecords = useMemo(() => {
    return buckRecords.filter(r => {
      const matchSearch =
        buckSearchQuery.trim() === '' ||
        r.buck_tag.toLowerCase().includes(buckSearchQuery.toLowerCase()) ||
        r.notes?.toLowerCase().includes(buckSearchQuery.toLowerCase());
      const matchStatus = buckStatusFilter === 'ALL' || r.breeding_readiness === buckStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [buckRecords, buckSearchQuery, buckStatusFilter]);

  // Modals for Add / Edit Doe Flushing
  const [isDoeModalOpen, setIsDoeModalOpen] = useState(false);
  const [editingDoeRecord, setEditingDoeRecord] = useState<DoeFlushingRecord | null>(null);
  const [doeFormTag, setDoeFormTag] = useState('');
  const [doeFormStartDate, setDoeFormStartDate] = useState('');
  const [doeFormEndDate, setDoeFormEndDate] = useState('');
  const [doeFormFeeding, setDoeFormFeeding] = useState('High-energy concentrate (0.35kg/day)');
  const [doeFormCondition, setDoeFormCondition] = useState<DoeBodyCondition>('Moderate');
  const [doeFormStatus, setDoeFormStatus] = useState<DoeFlushingStatus>('Ongoing');
  const [doeFormNotes, setDoeFormNotes] = useState('');

  // Modals for Add / Edit Buck Conditioning
  const [isBuckModalOpen, setIsBuckModalOpen] = useState(false);
  const [editingBuckRecord, setEditingBuckRecord] = useState<BuckConditioningRecord | null>(null);
  const [buckFormTag, setBuckFormTag] = useState('');
  const [buckFormStartDate, setBuckFormStartDate] = useState('');
  const [buckFormEndDate, setBuckFormEndDate] = useState('');
  const [buckFormCondition, setBuckFormCondition] = useState<BuckBodyCondition>('Good');
  const [buckFormHealth, setBuckFormHealth] = useState<BuckHealthStatus>('Healthy');
  const [buckFormReadiness, setBuckFormReadiness] = useState<BuckBreedingReadiness>('Conditioning');
  const [buckFormNotes, setBuckFormNotes] = useState('');

  // Open Doe Add
  const handleOpenAddDoe = () => {
    setEditingDoeRecord(null);
    const defaultTag = activeDoes[0]?.tag_number || '';
    const today = new Date();
    const end = new Date(today.getTime() + 21 * 24 * 60 * 60 * 1000);
    setDoeFormTag(defaultTag);
    setDoeFormStartDate(today.toISOString().split('T')[0]);
    setDoeFormEndDate(end.toISOString().split('T')[0]);
    setDoeFormFeeding('High-energy concentrate (0.35kg/day)');
    setDoeFormCondition('Moderate');
    setDoeFormStatus('Ongoing');
    setDoeFormNotes('');
    setIsDoeModalOpen(true);
  };

  // Open Doe Edit
  const handleOpenEditDoe = (record: DoeFlushingRecord) => {
    setEditingDoeRecord(record);
    setDoeFormTag(record.doe_tag);
    setDoeFormStartDate(record.start_date);
    setDoeFormEndDate(record.end_date);
    setDoeFormFeeding(record.feeding_program);
    setDoeFormCondition(record.body_condition);
    setDoeFormStatus(record.status);
    setDoeFormNotes(record.notes || '');
    setIsDoeModalOpen(true);
  };

  // Save Doe Record to database
  const handleSaveDoe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doeFormTag.trim()) return;

    const matchedGoat = goatMap.get(doeFormTag.trim().toUpperCase());
    if (matchedGoat && isGoatKid(matchedGoat.dob, MIN_DOE_BREEDING_AGE_MONTHS)) {
      showToast(`Doe ${doeFormTag} must be at least 8 months old for breeding.`, 'error');
      return;
    }

    try {
      if (editingDoeRecord) {
        await updateDoeFlushingRecord(editingDoeRecord.id, {
          doe_tag: doeFormTag.trim().toUpperCase(),
          start_date: doeFormStartDate,
          end_date: doeFormEndDate,
          feeding_program: doeFormFeeding.trim(),
          body_condition: doeFormCondition,
          status: doeFormStatus,
          notes: doeFormNotes.trim() || undefined,
        });
        if (propSetDoeRecords) {
          propSetDoeRecords(prev =>
            prev.map(r =>
              r.id === editingDoeRecord.id
                ? {
                    ...r,
                    doe_tag: doeFormTag.trim().toUpperCase(),
                    start_date: doeFormStartDate,
                    end_date: doeFormEndDate,
                    feeding_program: doeFormFeeding.trim(),
                    body_condition: doeFormCondition,
                    status: doeFormStatus,
                    notes: doeFormNotes.trim() || undefined,
                  }
                : r
            )
          );
        }
        showToast(`Updated Doe #${doeFormTag} pre-breeding flushing record.`, 'success');
      } else {
        await addDoeFlushingRecord({
          doe_tag: doeFormTag.trim().toUpperCase(),
          start_date: doeFormStartDate,
          end_date: doeFormEndDate,
          feeding_program: doeFormFeeding.trim(),
          body_condition: doeFormCondition,
          status: doeFormStatus,
          notes: doeFormNotes.trim() || undefined,
        });
        showToast(`Saved Doe #${doeFormTag} to pre-breeding flushing in database.`, 'success');
      }
      setIsDoeModalOpen(false);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save pre-breeding flushing record', 'error');
    }
  };

  // Delete Doe Record with confirmation dialogue
  const handleDeleteDoe = (record: DoeFlushingRecord) => {
    confirmDelete({
      title: 'Delete Record?',
      itemName: `Doe Flushing: #${record.doe_tag}`,
      message: 'Are you sure you want to delete this record? This action cannot be undone.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      onConfirm: async () => {
        try {
          await deleteDoeFlushingRecord(record.id);
          if (propSetDoeRecords) {
            propSetDoeRecords(prev => prev.filter(r => r.id !== record.id));
          }
          showToast(`Doe #${record.doe_tag} removed from pre-breeding preparation.`, 'info');
        } catch (err: any) {
          showToast(err?.message || 'Failed to delete pre-breeding record', 'error');
        }
      },
    });
  };

  // Open Buck Add
  const handleOpenAddBuck = () => {
    setEditingBuckRecord(null);
    const defaultTag = activeBucks[0]?.tag_number || '';
    const today = new Date();
    const end = new Date(today.getTime() + 35 * 24 * 60 * 60 * 1000);
    setBuckFormTag(defaultTag);
    setBuckFormStartDate(today.toISOString().split('T')[0]);
    setBuckFormEndDate(end.toISOString().split('T')[0]);
    setBuckFormCondition('Good');
    setBuckFormHealth('Healthy');
    setBuckFormReadiness('Conditioning');
    setBuckFormNotes('');
    setIsBuckModalOpen(true);
  };

  // Open Buck Edit
  const handleOpenEditBuck = (record: BuckConditioningRecord) => {
    setEditingBuckRecord(record);
    setBuckFormTag(record.buck_tag);
    setBuckFormStartDate(record.start_date);
    setBuckFormEndDate(record.end_date);
    setBuckFormCondition(record.body_condition);
    setBuckFormHealth(record.health_status);
    setBuckFormReadiness(record.breeding_readiness);
    setBuckFormNotes(record.notes || '');
    setIsBuckModalOpen(true);
  };

  // Save Buck Record to database
  const handleSaveBuck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buckFormTag.trim()) return;

    const matchedGoat = goatMap.get(buckFormTag.trim().toUpperCase());
    if (matchedGoat && isGoatKid(matchedGoat.dob, MIN_BUCK_BREEDING_AGE_MONTHS)) {
      showToast(`Buck ${buckFormTag} must be at least 8 months old for breeding.`, 'error');
      return;
    }

    try {
      if (editingBuckRecord) {
        await updateBuckConditioningRecord(editingBuckRecord.id, {
          buck_tag: buckFormTag.trim().toUpperCase(),
          start_date: buckFormStartDate,
          end_date: buckFormEndDate,
          body_condition: buckFormCondition,
          health_status: buckFormHealth,
          breeding_readiness: buckFormReadiness,
          notes: buckFormNotes.trim() || undefined,
        });
        if (propSetBuckRecords) {
          propSetBuckRecords(prev =>
            prev.map(r =>
              r.id === editingBuckRecord.id
                ? {
                    ...r,
                    buck_tag: buckFormTag.trim().toUpperCase(),
                    start_date: buckFormStartDate,
                    end_date: buckFormEndDate,
                    body_condition: buckFormCondition,
                    health_status: buckFormHealth,
                    breeding_readiness: buckFormReadiness,
                    notes: buckFormNotes.trim() || undefined,
                  }
                : r
            )
          );
        }
        showToast(`Updated Buck #${buckFormTag} pre-breeding conditioning record.`, 'success');
      } else {
        await addBuckConditioningRecord({
          buck_tag: buckFormTag.trim().toUpperCase(),
          start_date: buckFormStartDate,
          end_date: buckFormEndDate,
          body_condition: buckFormCondition,
          health_status: buckFormHealth,
          breeding_readiness: buckFormReadiness,
          notes: buckFormNotes.trim() || undefined,
        });
        showToast(`Saved Buck #${buckFormTag} to pre-breeding conditioning in database.`, 'success');
      }
      setIsBuckModalOpen(false);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save buck conditioning record', 'error');
    }
  };

  // Delete Buck Record with confirmation dialogue
  const handleDeleteBuck = (record: BuckConditioningRecord) => {
    confirmDelete({
      title: 'Delete Record?',
      itemName: `Buck Conditioning: #${record.buck_tag}`,
      message: 'Are you sure you want to delete this record? This action cannot be undone.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      onConfirm: async () => {
        try {
          await deleteBuckConditioningRecord(record.id);
          if (propSetBuckRecords) {
            propSetBuckRecords(prev => prev.filter(r => r.id !== record.id));
          }
          showToast(`Buck #${record.buck_tag} removed from pre-breeding preparation.`, 'info');
        } catch (err: any) {
          showToast(err?.message || 'Failed to delete pre-breeding record', 'error');
        }
      },
    });
  };

  // Calculate days progress and remaining
  const calculateTimeline = (startDateStr: string, endDateStr: string) => {
    const start = new Date(startDateStr);
    const end = new Date(endDateStr);
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
    const elapsedDays = Math.max(0, Math.round((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
    const remainingDays = Math.round((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    const percent = Math.min(100, Math.max(0, Math.round((elapsedDays / totalDays) * 100)));

    return { totalDays, elapsedDays, remainingDays, percent };
  };

  return (
    <div className="space-y-6 w-full">
      {/* Pre-Breeding Protocol Brief & Guideline */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-50/90 via-teal-50/70 to-emerald-50/90 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 max-w-3xl">
            <div className="flex items-center gap-2">
              <span className="p-1 rounded-lg bg-[#0F6E56] text-white shadow-2xs">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
              <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                Pre-Breeding Protocol &amp; Conditioning Overview
              </h4>
            </div>
            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              Prepares breeding-age does and bucks (strictly ≥ 8 months) for high reproductive success. <strong>Doe Flushing</strong> enhances high-energy nutrition 2–3 weeks before mating to increase ovulation rates and multiple kidding. <strong>Buck Conditioning</strong> ensures optimal body condition (BCS 3.0–3.5), stamina, and sperm viability. Animals enrolled here become ready candidates for Mating services.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 text-xs font-mono font-semibold text-emerald-800 dark:text-emerald-300">
            <span className="px-2.5 py-1 rounded-xl bg-white/80 dark:bg-stone-900/80 border border-emerald-200 dark:border-emerald-800">
              {activeDoes.length} Mature Does
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-white/80 dark:bg-stone-900/80 border border-emerald-200 dark:border-emerald-800">
              {activeBucks.length} Mature Bucks
            </span>
          </div>
        </div>
      </div>

      {/* TWO SECTIONS: DOE FLUSHING & BUCK CONDITIONING */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start w-full">
        {/* ========================================================================= */}
        {/* SECTION 1: DOE FLUSHING                                                   */}
        {/* ========================================================================= */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4 w-full min-w-0">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100 dark:border-stone-800">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-stone-900 dark:text-white">
                  Doe Flushing
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  {filteredDoeRecords.length}
                </span>
              </div>
            </div>

            <button
              type="button"
              id="btn-add-doe-flushing"
              onClick={handleOpenAddDoe}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Doe</span>
            </button>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex-1 min-w-[140px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={doeSearchQuery}
                onChange={e => setDoeSearchQuery(e.target.value)}
                placeholder="Search tag or diet..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
            <div className="flex items-center gap-1">
              {(['ALL', 'Ongoing', 'Complete'] as const).map(tab => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setDoeStatusFilter(tab)}
                  className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors cursor-pointer ${
                    doeStatusFilter === tab
                      ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 font-bold'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:text-stone-900'
                  }`}
                >
                  {tab === 'ALL' ? 'All' : tab}
                </button>
              ))}
            </div>
          </div>

          {/* Doe Records List (Zero Sideways Scrolling) */}
          <div className="space-y-3 w-full min-w-0">
            {filteredDoeRecords.length === 0 ? (
              <div className="py-10 text-center rounded-xl border border-dashed border-stone-200 dark:border-stone-800 p-6 space-y-2">
                <Heart className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto" />
                <p className="text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-300">
                  No flushing records found
                </p>
              </div>
            ) : (
              filteredDoeRecords.map(record => {
                const goat = goatMap.get(record.doe_tag.trim().toUpperCase());
                const age = formatGoatAge(goat?.dob);
                const timeline = calculateTimeline(record.start_date, record.end_date);

                return (
                  <div
                    key={record.id}
                    className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-850 hover:border-emerald-300 dark:hover:border-emerald-700 transition-all p-3.5 sm:p-4 space-y-3 w-full min-w-0"
                  >
                    {/* Top Row: Tag, Age, Status, Actions */}
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-sm sm:text-base text-stone-900 dark:text-white">
                            {record.doe_tag}
                          </span>
                          {goat?.breed && (
                            <span className="text-xs text-stone-500 dark:text-stone-400">
                              · {goat.breed}
                            </span>
                          )}
                        </div>

                        {/* Badges */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                            Age: {age}
                          </span>

                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                              record.status === 'Ongoing'
                                ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                            }`}
                          >
                            {record.status}
                          </span>

                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                              record.body_condition === 'Good'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                : record.body_condition === 'Moderate'
                                ? 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700'
                                : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                            }`}
                          >
                            BCS: {record.body_condition}
                          </span>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenEditDoe(record)}
                          className="p-1.5 rounded-lg text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                          title="Edit"
                          aria-label={`Edit ${record.doe_tag}`}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDoe(record)}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          title="Delete"
                          aria-label={`Delete ${record.doe_tag}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Timeline & Progress Bar */}
                    <div className="space-y-1.5 bg-stone-50/70 dark:bg-stone-800/40 p-2.5 rounded-xl border border-stone-100 dark:border-stone-800">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-stone-600 dark:text-stone-400 flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-stone-400" />
                          <span className="font-mono">{record.start_date}</span>
                          <span className="text-stone-400">➔</span>
                          <span className="font-mono">{record.end_date}</span>
                        </span>
                        <span className="font-mono font-bold text-xs text-stone-700 dark:text-stone-300">
                          {timeline.remainingDays > 0
                            ? `${timeline.remainingDays}d remaining`
                            : timeline.remainingDays === 0
                            ? 'Ends Today'
                            : 'Completed'}
                        </span>
                      </div>
                      <div className="w-full bg-stone-200 dark:bg-stone-700 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-emerald-600 h-full rounded-full transition-all"
                          style={{ width: `${timeline.percent}%` }}
                        />
                      </div>
                    </div>

                    {/* Feeding Program */}
                    <div className="text-xs space-y-1 text-stone-700 dark:text-stone-300">
                      <div className="flex items-start gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                        <span className="font-medium text-stone-900 dark:text-white">Diet:</span>
                        <span className="text-stone-600 dark:text-stone-300 break-words flex-1">
                          {record.feeding_program}
                        </span>
                      </div>
                      {record.notes && (
                        <div className="flex items-start gap-1.5 text-stone-500 dark:text-stone-400 pl-5 text-[11px] italic">
                          <span>{record.notes}</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* SECTION 2: BUCK CONDITIONING                                              */}
        {/* ========================================================================= */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4 w-full min-w-0">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100 dark:border-stone-800">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-stone-900 dark:text-white">
                  Buck Conditioning
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                  {filteredBuckRecords.length}
                </span>
              </div>
            </div>

            <button
              type="button"
              id="btn-add-buck-conditioning"
              onClick={handleOpenAddBuck}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Buck</span>
            </button>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex-1 min-w-[140px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={buckSearchQuery}
                onChange={e => setBuckSearchQuery(e.target.value)}
                placeholder="Search buck tag..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
            <div className="flex items-center gap-1">
              {(['ALL', 'Conditioning', 'Ready'] as const).map(tab => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setBuckStatusFilter(tab)}
                  className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors cursor-pointer ${
                    buckStatusFilter === tab
                      ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 font-bold'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:text-stone-900'
                  }`}
                >
                  {tab === 'ALL' ? 'All' : tab}
                </button>
              ))}
            </div>
          </div>

          {/* Buck Records List (Zero Sideways Scrolling) */}
          <div className="space-y-3 w-full min-w-0">
            {filteredBuckRecords.length === 0 ? (
              <div className="py-10 text-center rounded-xl border border-dashed border-stone-200 dark:border-stone-800 p-6 space-y-2">
                <Activity className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto" />
                <p className="text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-300">
                  No buck conditioning records found
                </p>
              </div>
            ) : (
              filteredBuckRecords.map(record => {
                const goat = goatMap.get(record.buck_tag.trim().toUpperCase());
                const age = formatGoatAge(goat?.dob);
                const timeline = calculateTimeline(record.start_date, record.end_date);
                const isMovedToMating = matedBuckTags?.has(record.buck_tag.trim().toUpperCase());

                return (
                  <div
                    key={record.id}
                    className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-850 hover:border-teal-300 dark:hover:border-teal-700 transition-all p-3.5 sm:p-4 space-y-3 w-full min-w-0"
                  >
                    {/* Top Row: Tag, Age, Readiness, Actions */}
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-sm sm:text-base text-stone-900 dark:text-white">
                            {record.buck_tag}
                          </span>
                          {goat?.breed && (
                            <span className="text-xs text-stone-500 dark:text-stone-400">
                              · {goat.breed}
                            </span>
                          )}
                        </div>

                        {/* Badges */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                            Age: {age}
                          </span>

                          {isMovedToMating ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300">
                              Moved to Mating
                            </span>
                          ) : (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                                record.breeding_readiness === 'Conditioning'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                              }`}
                            >
                              {record.breeding_readiness}
                            </span>
                          )}

                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                              record.health_status === 'Healthy'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                            }`}
                          >
                            Health: {record.health_status}
                          </span>

                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium border bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700">
                            BCS: {record.body_condition}
                          </span>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenEditBuck(record)}
                          className="p-1.5 rounded-lg text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                          title="Edit"
                          aria-label={`Edit ${record.buck_tag}`}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBuck(record)}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          title="Delete"
                          aria-label={`Delete ${record.buck_tag}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Timeline & Progress Bar */}
                    <div className="space-y-1.5 bg-stone-50/70 dark:bg-stone-800/40 p-2.5 rounded-xl border border-stone-100 dark:border-stone-800">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-stone-600 dark:text-stone-400 flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-stone-400" />
                          <span className="font-mono">{record.start_date}</span>
                          <span className="text-stone-400">➔</span>
                          <span className="font-mono">{record.end_date}</span>
                        </span>
                        <span className="font-mono font-bold text-xs text-stone-700 dark:text-stone-300">
                          {timeline.remainingDays > 0
                            ? `${timeline.remainingDays}d remaining`
                            : timeline.remainingDays === 0
                            ? 'Ends Today'
                            : 'Ready'}
                        </span>
                      </div>
                      <div className="w-full bg-stone-200 dark:bg-stone-700 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-teal-600 h-full rounded-full transition-all"
                          style={{ width: `${timeline.percent}%` }}
                        />
                      </div>
                    </div>

                    {/* Notes */}
                    {record.notes && (
                      <div className="text-xs text-stone-600 dark:text-stone-300 flex items-start gap-1.5">
                        <Info className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                        <span className="break-words flex-1 italic">{record.notes}</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL: ADD / EDIT DOE FLUSHING                                            */}
      {/* ========================================================================= */}
      {isDoeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-800 shrink-0">
              <div className="flex items-center gap-2">
                <Heart className="w-4 h-4 text-emerald-600" />
                <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                  {editingDoeRecord ? 'Edit Doe Record' : 'Add Doe to Flushing'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsDoeModalOpen(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDoe} className="p-5 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Doe (Tag Number) *
                </label>
                <select
                  value={doeFormTag}
                  onChange={e => setDoeFormTag(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56] font-mono"
                >
                  {activeDoes.map(d => {
                    const age = formatGoatAge(d.dob);
                    return (
                      <option key={d.id} value={d.tag_number}>
                        {d.tag_number} — {d.breed} ({age})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    value={doeFormStartDate}
                    onChange={e => setDoeFormStartDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    value={doeFormEndDate}
                    onChange={e => setDoeFormEndDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                  Feeding Program *
                </label>
                <input
                  type="text"
                  value={doeFormFeeding}
                  onChange={e => setDoeFormFeeding(e.target.value)}
                  placeholder="e.g. High-energy concentrate (0.35kg/day)"
                  required
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    Body Condition (BCS)
                  </label>
                  <select
                    value={doeFormCondition}
                    onChange={e => setDoeFormCondition(e.target.value as DoeBodyCondition)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56]"
                  >
                    <option value="Under">Under (BCS &lt; 2.5)</option>
                    <option value="Moderate">Moderate (BCS 2.5–3.0)</option>
                    <option value="Good">Good (BCS 3.0+)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    Status
                  </label>
                  <select
                    value={doeFormStatus}
                    onChange={e => setDoeFormStatus(e.target.value as DoeFlushingStatus)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56]"
                  >
                    <option value="Ongoing">Ongoing</option>
                    <option value="Complete">Complete</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={doeFormNotes}
                  onChange={e => setDoeFormNotes(e.target.value)}
                  placeholder="Optional observation notes..."
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsDoeModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0F6E56] hover:bg-[#085041] shadow-2xs transition-all cursor-pointer"
                >
                  {editingDoeRecord ? 'Update Record' : 'Save Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: ADD / EDIT BUCK CONDITIONING                                       */}
      {/* ========================================================================= */}
      {isBuckModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-800 shrink-0">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-teal-600" />
                <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                  {editingBuckRecord ? 'Edit Buck Record' : 'Add Buck to Conditioning'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsBuckModalOpen(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBuck} className="p-5 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Buck Tag Number *
                </label>
                <select
                  value={buckFormTag}
                  onChange={e => setBuckFormTag(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56] font-mono"
                >
                  {activeBucks.map(b => {
                    const age = formatGoatAge(b.dob);
                    return (
                      <option key={b.id} value={b.tag_number}>
                        {b.tag_number} — {b.breed} ({age})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    value={buckFormStartDate}
                    onChange={e => setBuckFormStartDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    value={buckFormEndDate}
                    onChange={e => setBuckFormEndDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    Body Condition (BCS)
                  </label>
                  <select
                    value={buckFormCondition}
                    onChange={e => setBuckFormCondition(e.target.value as BuckBodyCondition)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56]"
                  >
                    <option value="Under">Under (BCS &lt; 3.0)</option>
                    <option value="Good">Good (BCS 3.0–3.5)</option>
                    <option value="Over">Over (BCS &gt; 3.5)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    Health Status
                  </label>
                  <select
                    value={buckFormHealth}
                    onChange={e => setBuckFormHealth(e.target.value as BuckHealthStatus)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56]"
                  >
                    <option value="Healthy">Healthy</option>
                    <option value="Under observation">Under observation</option>
                    <option value="Flagged">Flagged</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                  Breeding Readiness
                </label>
                <select
                  value={buckFormReadiness}
                  onChange={e => setBuckFormReadiness(e.target.value as BuckBreedingReadiness)}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56]"
                >
                  <option value="Conditioning">Conditioning</option>
                  <option value="Ready">Ready</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={buckFormNotes}
                  onChange={e => setBuckFormNotes(e.target.value)}
                  placeholder="Optional observation notes..."
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsBuckModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0F6E56] hover:bg-[#085041] shadow-2xs transition-all cursor-pointer"
                >
                  {editingBuckRecord ? 'Update Record' : 'Save Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
