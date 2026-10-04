import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Info,
  Calendar,
  Sparkles,
  Edit2,
  Trash2,
  X,
  FileText,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ChevronDown,
  History,
  Layers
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

const STORAGE_KEY_DOE_FLUSHING = 'sgm_doe_flushing_records';
const STORAGE_KEY_BUCK_CONDITIONING = 'sgm_buck_conditioning_records';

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
  // Only active does and bucks can be selected (status must be 'Active' only)
  const activeDoes = useMemo(() => {
    return goats.filter(
      g => g.gender === 'Female' && (g.status === 'Active' || !g.status || g.status.toLowerCase() === 'active')
    );
  }, [goats]);

  const activeBucks = useMemo(() => {
    return goats.filter(
      g => (g.gender === 'Male' || (g as any).sex === 'Male') && (g.status === 'Active' || !g.status || g.status.toLowerCase() === 'active')
    );
  }, [goats]);

  const allBucks = useMemo(() => {
    return goats.filter(g => g.gender === 'Male' || (g as any).sex === 'Male');
  }, [goats]);

  // Doe Flushing State (internal fallback if not provided via props)
  const [internalDoeRecords, setInternalDoeRecords] = useState<DoeFlushingRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_DOE_FLUSHING);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // ignore
    }
    // Default initial exception record (1 active doe currently flushing)
    const initialDam = goats.find(g => g.gender === 'Female' && g.status === 'Active');
    if (initialDam) {
      const today = new Date();
      const end = new Date(today.getTime() + 21 * 24 * 60 * 60 * 1000);
      return [
        {
          id: 'flush-default-1',
          doe_tag: initialDam.tag_number,
          start_date: today.toISOString().split('T')[0],
          end_date: end.toISOString().split('T')[0],
          feeding_program: 'High-energy concentrate (0.35kg/day)',
          body_condition: 'Moderate',
          status: 'Ongoing',
          created_at: new Date().toISOString(),
        },
      ];
    }
    return [];
  });

  const doeRecords = propDoeRecords ?? internalDoeRecords;
  const setDoeRecords = propSetDoeRecords ?? setInternalDoeRecords;

  // Buck Conditioning State (internal fallback if not provided via props)
  const [internalBuckRecords, setInternalBuckRecords] = useState<BuckConditioningRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_BUCK_CONDITIONING);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // ignore
    }
    // Default initial exception record (1 active buck currently conditioning)
    const initialBuck = goats.find(g => g.gender === 'Male' && g.status === 'Active');
    if (initialBuck) {
      const today = new Date();
      const end = new Date(today.getTime() + 35 * 24 * 60 * 60 * 1000);
      return [
        {
          id: 'cond-default-1',
          buck_tag: initialBuck.tag_number,
          start_date: today.toISOString().split('T')[0],
          end_date: end.toISOString().split('T')[0],
          body_condition: 'Good',
          health_status: 'Healthy',
          breeding_readiness: 'Conditioning',
          created_at: new Date().toISOString(),
        },
      ];
    }
    return [];
  });

  const buckRecords = propBuckRecords ?? internalBuckRecords;
  const setBuckRecords = propSetBuckRecords ?? setInternalBuckRecords;

  // Save to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DOE_FLUSHING, JSON.stringify(doeRecords));
    } catch {
      // ignore
    }
  }, [doeRecords]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_BUCK_CONDITIONING, JSON.stringify(buckRecords));
    } catch {
      // ignore
    }
  }, [buckRecords]);

  // Live Counts: "1 doe currently flushing · 1 buck currently conditioning"
  const doeFlushingCount = useMemo(() => {
    return doeRecords.filter(
      r => r.status === 'Ongoing' && (!matedDoeTags || !matedDoeTags.has(r.doe_tag.trim().toUpperCase()))
    ).length;
  }, [doeRecords, matedDoeTags]);

  const buckConditioningCount = useMemo(() => {
    return buckRecords.filter(
      r => r.breeding_readiness === 'Conditioning' && (!matedBuckTags || !matedBuckTags.has(r.buck_tag.trim().toUpperCase()))
    ).length;
  }, [buckRecords, matedBuckTags]);

  useEffect(() => {
    if (onCountsChange) {
      onCountsChange({
        doeFlushingCount,
        buckConditioningCount,
      });
    }
  }, [doeFlushingCount, buckConditioningCount, onCountsChange]);

  // View Filter: Active vs History
  const [doeViewFilter, setDoeViewFilter] = useState<'active' | 'history'>('active');
  const [buckViewFilter, setBuckViewFilter] = useState<'active' | 'history'>('active');

  const filteredDoeRecords = useMemo(() => {
    if (doeViewFilter === 'active') {
      return doeRecords.filter(
        r => r.status !== 'Complete' && (!matedDoeTags || !matedDoeTags.has(r.doe_tag.trim().toUpperCase()))
      );
    }
    return doeRecords.filter(
      r => r.status === 'Complete' || (matedDoeTags && matedDoeTags.has(r.doe_tag.trim().toUpperCase()))
    );
  }, [doeRecords, doeViewFilter, matedDoeTags]);

  const filteredBuckRecords = useMemo(() => {
    if (buckViewFilter === 'active') {
      return buckRecords.filter(
        r => r.breeding_readiness !== 'Ready' && (!matedBuckTags || !matedBuckTags.has(r.buck_tag.trim().toUpperCase()))
      );
    }
    return buckRecords.filter(
      r => r.breeding_readiness === 'Ready' || (matedBuckTags && matedBuckTags.has(r.buck_tag.trim().toUpperCase()))
    );
  }, [buckRecords, buckViewFilter, matedBuckTags]);

  // Info Modal Popovers (clean modal behind small info icon)
  const [infoModalType, setInfoModalType] = useState<'doe' | 'buck' | null>(null);

  // Modals for Add / Edit Doe Flushing
  const [isDoeModalOpen, setIsDoeModalOpen] = useState(false);
  const [editingDoeRecord, setEditingDoeRecord] = useState<DoeFlushingRecord | null>(null);
  const [doeFormTag, setDoeFormTag] = useState('');
  const [doeFormStartDate, setDoeFormStartDate] = useState('');
  const [doeFormEndDate, setDoeFormEndDate] = useState('');
  const [doeFormFeeding, setDoeFormFeeding] = useState('High-energy feed');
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

  // Detail / Notes Modal View
  const [detailModalData, setDetailModalData] = useState<{
    title: string;
    tag: string;
    notes?: string;
    dates: string;
    status: string;
  } | null>(null);

  // Open Doe Add
  const handleOpenAddDoe = () => {
    setEditingDoeRecord(null);
    const defaultTag = activeDoes[0]?.tag_number || '';
    const today = new Date();
    const end = new Date(today.getTime() + 21 * 24 * 60 * 60 * 1000);
    setDoeFormTag(defaultTag);
    setDoeFormStartDate(today.toISOString().split('T')[0]);
    setDoeFormEndDate(end.toISOString().split('T')[0]);
    setDoeFormFeeding('High-energy feed');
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

  // Save Doe Record
  const handleSaveDoe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!doeFormTag.trim()) return;

    // Enforce condition: animal must have Active status
    const isTagActive = activeDoes.some(
      d => d.tag_number.trim().toUpperCase() === doeFormTag.trim().toUpperCase()
    );
    if (!isTagActive) return;

    if (editingDoeRecord) {
      setDoeRecords(prev =>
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
    } else {
      const newRec: DoeFlushingRecord = {
        id: `flush-${Date.now()}`,
        doe_tag: doeFormTag.trim().toUpperCase(),
        start_date: doeFormStartDate,
        end_date: doeFormEndDate,
        feeding_program: doeFormFeeding.trim(),
        body_condition: doeFormCondition,
        status: doeFormStatus,
        notes: doeFormNotes.trim() || undefined,
        created_at: new Date().toISOString(),
      };
      setDoeRecords(prev => [newRec, ...prev]);
    }
    setIsDoeModalOpen(false);
  };

  // Delete Doe Record
  const handleDeleteDoe = (id: string) => {
    setDoeRecords(prev => prev.filter(r => r.id !== id));
  };

  // Open Buck Add
  const handleOpenAddBuck = () => {
    setEditingBuckRecord(null);
    const defaultTag = activeBucks[0]?.tag_number || allBucks[0]?.tag_number || '';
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

  // Save Buck Record
  const handleSaveBuck = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTag = buckFormTag.trim().toUpperCase();
    if (!cleanTag) return;

    if (editingBuckRecord) {
      setBuckRecords(prev =>
        prev.map(r =>
          r.id === editingBuckRecord.id
            ? {
                ...r,
                buck_tag: cleanTag,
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
    } else {
      const newRec: BuckConditioningRecord = {
        id: `cond-${Date.now()}`,
        buck_tag: cleanTag,
        start_date: buckFormStartDate,
        end_date: buckFormEndDate,
        body_condition: buckFormCondition,
        health_status: buckFormHealth,
        breeding_readiness: buckFormReadiness,
        notes: buckFormNotes.trim() || undefined,
        created_at: new Date().toISOString(),
      };
      setBuckRecords(prev => [newRec, ...prev]);
    }
    // Switch filter to 'active' view so newly added buck is immediately visible
    setBuckViewFilter('active');
    setIsBuckModalOpen(false);
  };

  // Delete Buck Record
  const handleDeleteBuck = (id: string) => {
    setBuckRecords(prev => prev.filter(r => r.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* Section Header: Section title + one-line subtitle, no explainer paragraph */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-stone-900 dark:text-white tracking-tight">
            Doe Flushing &amp; Buck Conditioning
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Active pre-breeding nutrition and health preparation records tracked per animal.
          </p>
        </div>
      </div>

      {/* Two Cards Side-by-Side: Doe Flushing Left, Buck Conditioning Right */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* ========================================================================= */}
        {/* CARD 1: DOE FLUSHING                                                      */}
        {/* ========================================================================= */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
          {/* Card Header: Icon + Title + (i) info icon + Add Button */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-100 dark:border-stone-800">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-stone-100 dark:bg-stone-800 text-[#0F6E56] dark:text-emerald-400 flex items-center justify-center">
                <Sparkles className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div className="flex items-center gap-1.5">
                <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                  Doe Flushing
                </h4>
                <button
                  type="button"
                  onClick={() => setInfoModalType('doe')}
                  className="p-1 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 transition-colors rounded-md"
                  title="Technical reference"
                  aria-label="Doe Flushing technical reference"
                >
                  <Info className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Active / History Switch */}
              <div className="inline-flex rounded-lg bg-stone-100 dark:bg-stone-800 p-0.5 text-xs font-medium text-stone-600 dark:text-stone-400">
                <button
                  type="button"
                  onClick={() => setDoeViewFilter('active')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    doeViewFilter === 'active'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-2xs font-semibold'
                      : 'hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  Active ({doeRecords.filter(r => r.status !== 'Complete' && (!matedDoeTags || !matedDoeTags.has(r.doe_tag.trim().toUpperCase()))).length})
                </button>
                <button
                  type="button"
                  onClick={() => setDoeViewFilter('history')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    doeViewFilter === 'history'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-2xs font-semibold'
                      : 'hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  History ({doeRecords.filter(r => r.status === 'Complete' || (matedDoeTags && matedDoeTags.has(r.doe_tag.trim().toUpperCase()))).length})
                </button>
              </div>

              <button
                type="button"
                id="btn-add-doe-flushing"
                onClick={handleOpenAddDoe}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white dark:bg-stone-100 dark:hover:bg-white dark:text-stone-900 text-xs sm:text-sm font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" strokeWidth={2} />
                <span>Add</span>
              </button>
            </div>
          </div>

          {/* Table 1: Doe Flushing Table */}
          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-stone-50 dark:bg-stone-850 text-stone-700 dark:text-stone-300 font-semibold text-xs sm:text-sm border-b border-stone-200 dark:border-stone-700">
                  <th className="py-3 px-3.5">Doe Tag</th>
                  <th className="py-3 px-3.5">Start Date</th>
                  <th className="py-3 px-3.5">End Date</th>
                  <th className="py-3 px-3.5">Feeding Program</th>
                  <th className="py-3 px-3.5">Condition</th>
                  <th className="py-3 px-3.5">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800 text-sm">
                {filteredDoeRecords.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-sm text-stone-400">
                      {doeViewFilter === 'active'
                        ? 'No does currently in active flushing. Click "+ Add" to record.'
                        : 'No completed doe flushing history.'}
                    </td>
                  </tr>
                ) : (
                  filteredDoeRecords.map(record => (
                    <tr
                      key={record.id}
                      className="hover:bg-stone-50/60 dark:hover:bg-stone-850/60 transition-colors"
                    >
                      <td className="py-3 px-3.5 font-mono font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100 whitespace-nowrap">
                        {record.doe_tag}
                      </td>
                      <td className="py-3 px-3.5 text-stone-600 dark:text-stone-400 whitespace-nowrap font-mono text-xs sm:text-sm">
                        {record.start_date}
                      </td>
                      <td className="py-3 px-3.5 text-stone-600 dark:text-stone-400 whitespace-nowrap font-mono text-xs sm:text-sm">
                        {record.end_date}
                      </td>
                      <td className="py-3 px-3.5 text-stone-700 dark:text-stone-300 text-sm truncate max-w-[160px]" title={record.feeding_program}>
                        {record.feeding_program}
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border ${
                            record.body_condition === 'Good'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                              : record.body_condition === 'Moderate'
                              ? 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700'
                              : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                          }`}
                        >
                          {record.body_condition}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        {matedDoeTags?.has(record.doe_tag.trim().toUpperCase()) ? (
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-stone-100 text-stone-700 border border-stone-300 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700" title="Moved to Mating Roster">
                            Moved to Mating
                          </span>
                        ) : (
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-medium border ${
                              record.status === 'Ongoing'
                                ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                                : record.status === 'Complete'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                : 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700'
                            }`}
                          >
                            {record.status}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditDoe(record)}
                            className="p-1.5 rounded text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                            title="Edit Record / Notes"
                          >
                            <Edit2 className="w-4 h-4" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDoe(record.id)}
                            className="p-1.5 rounded text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* CARD 2: BUCK CONDITIONING                                                 */}
        {/* ========================================================================= */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
          {/* Card Header: Icon + Title + (i) info icon + Add Button */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-100 dark:border-stone-800">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-stone-100 dark:bg-stone-800 text-[#0F6E56] dark:text-emerald-400 flex items-center justify-center">
                <Calendar className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div className="flex items-center gap-1.5">
                <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                  Buck Conditioning
                </h4>
                <button
                  type="button"
                  onClick={() => setInfoModalType('buck')}
                  className="p-1 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 transition-colors rounded-md"
                  title="Technical reference"
                  aria-label="Buck Conditioning technical reference"
                >
                  <Info className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Active / History Switch */}
              <div className="inline-flex rounded-lg bg-stone-100 dark:bg-stone-800 p-0.5 text-xs font-medium text-stone-600 dark:text-stone-400">
                <button
                  type="button"
                  onClick={() => setBuckViewFilter('active')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    buckViewFilter === 'active'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-2xs font-semibold'
                      : 'hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  Active ({buckRecords.filter(r => r.breeding_readiness !== 'Ready' && (!matedBuckTags || !matedBuckTags.has(r.buck_tag.trim().toUpperCase()))).length})
                </button>
                <button
                  type="button"
                  onClick={() => setBuckViewFilter('history')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    buckViewFilter === 'history'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-2xs font-semibold'
                      : 'hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  History ({buckRecords.filter(r => r.breeding_readiness === 'Ready' || (matedBuckTags && matedBuckTags.has(r.buck_tag.trim().toUpperCase()))).length})
                </button>
              </div>

              <button
                type="button"
                id="btn-add-buck-conditioning"
                onClick={handleOpenAddBuck}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white dark:bg-stone-100 dark:hover:bg-white dark:text-stone-900 text-xs sm:text-sm font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" strokeWidth={2} />
                <span>Add</span>
              </button>
            </div>
          </div>

          {/* Table 2: Buck Conditioning Table */}
          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-stone-50 dark:bg-stone-850 text-stone-700 dark:text-stone-300 font-semibold text-xs sm:text-sm border-b border-stone-200 dark:border-stone-700">
                  <th className="py-3 px-3.5">Buck Tag</th>
                  <th className="py-3 px-3.5">Start Date</th>
                  <th className="py-3 px-3.5">End Date</th>
                  <th className="py-3 px-3.5">Condition</th>
                  <th className="py-3 px-3.5">Health Status</th>
                  <th className="py-3 px-3.5">Readiness</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800 text-sm">
                {filteredBuckRecords.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-sm text-stone-400">
                      {buckViewFilter === 'active'
                        ? 'No bucks currently in conditioning. Click "+ Add" to record.'
                        : 'No completed buck conditioning history.'}
                    </td>
                  </tr>
                ) : (
                  filteredBuckRecords.map(record => (
                    <tr
                      key={record.id}
                      className="hover:bg-stone-50/60 dark:hover:bg-stone-850/60 transition-colors"
                    >
                      <td className="py-3 px-3.5 font-mono font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100 whitespace-nowrap">
                        {record.buck_tag}
                      </td>
                      <td className="py-3 px-3.5 text-stone-600 dark:text-stone-400 whitespace-nowrap font-mono text-xs sm:text-sm">
                        {record.start_date}
                      </td>
                      <td className="py-3 px-3.5 text-stone-600 dark:text-stone-400 whitespace-nowrap font-mono text-xs sm:text-sm">
                        {record.end_date}
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border ${
                            record.body_condition === 'Good'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                              : record.body_condition === 'Over'
                              ? 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700'
                              : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                          }`}
                        >
                          {record.body_condition}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border ${
                            record.health_status === 'Healthy'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                              : record.health_status === 'Under observation'
                              ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                              : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                          }`}
                        >
                          {record.health_status}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        {matedBuckTags?.has(record.buck_tag.trim().toUpperCase()) ? (
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-stone-100 text-stone-700 border border-stone-300 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700" title="Moved to Mating Roster">
                            Moved to Mating
                          </span>
                        ) : (
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-medium border ${
                              record.breeding_readiness === 'Conditioning'
                                ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                                : record.breeding_readiness === 'Ready'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                : 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700'
                            }`}
                          >
                            {record.breeding_readiness}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditBuck(record)}
                            className="p-1.5 rounded text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                            title="Edit Record / Notes"
                          >
                            <Edit2 className="w-4 h-4" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBuck(record.id)}
                            className="p-1.5 rounded text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL: ADD / EDIT DOE FLUSHING                                            */}
      {/* ========================================================================= */}
      {isDoeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-800">
              <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                {editingDoeRecord ? 'Edit Doe Flushing Record' : 'Add Doe to Flushing'}
              </h4>
              <button
                type="button"
                onClick={() => setIsDoeModalOpen(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDoe} className="p-5 space-y-4">
              {/* Doe select from active herd records only */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Doe (Tag Number) * <span className="font-normal text-stone-400 text-[11px]">(Active herd records)</span>
                </label>
                <select
                  value={doeFormTag}
                  onChange={e => setDoeFormTag(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                >
                  {activeDoes.map(d => (
                    <option key={d.id} value={d.tag_number}>
                      {d.tag_number} — {d.breed} {d.name ? `(${d.name})` : ''} (Active)
                    </option>
                  ))}
                </select>
              </div>

              {/* Start Date & End Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    value={doeFormStartDate}
                    onChange={e => setDoeFormStartDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    value={doeFormEndDate}
                    onChange={e => setDoeFormEndDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                  />
                </div>
              </div>

              {/* Feeding Program */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Feeding Program
                </label>
                <input
                  type="text"
                  value={doeFormFeeding}
                  onChange={e => setDoeFormFeeding(e.target.value)}
                  placeholder="e.g. High-energy feed, Grain flush (0.3kg), Lucerne"
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Body Condition & Status */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Body Condition
                  </label>
                  <select
                    value={doeFormCondition}
                    onChange={e => setDoeFormCondition(e.target.value as DoeBodyCondition)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Under">Under (BCS &lt; 2.5)</option>
                    <option value="Moderate">Moderate (BCS 2.5–3.0)</option>
                    <option value="Good">Good (BCS 3.0+)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Status
                  </label>
                  <select
                    value={doeFormStatus}
                    onChange={e => setDoeFormStatus(e.target.value as DoeFlushingStatus)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Not started">Not started</option>
                    <option value="Ongoing">Ongoing</option>
                    <option value="Complete">Complete</option>
                  </select>
                </div>
              </div>

              {/* Notes (shown in detail/edit view only) */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Notes (Internal Record)
                </label>
                <textarea
                  rows={2}
                  value={doeFormNotes}
                  onChange={e => setDoeFormNotes(e.target.value)}
                  placeholder="Additional health observation, mineral response, or ration notes..."
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsDoeModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0F6E56] hover:bg-[#0c5945] text-white text-xs font-semibold shadow-2xs"
                >
                  {editingDoeRecord ? 'Update Record' : 'Save Doe'}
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
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100 dark:border-stone-800">
              <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                {editingBuckRecord ? 'Edit Buck Conditioning Record' : 'Add Buck to Conditioning'}
              </h4>
              <button
                type="button"
                onClick={() => setIsBuckModalOpen(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBuck} className="p-5 space-y-4">
              {/* Buck select from active herd records or custom input */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Buck Tag Number * <span className="font-normal text-stone-400 text-[11px]">(Select or type tag)</span>
                </label>
                <div className="space-y-1.5">
                  {(activeBucks.length > 0 || allBucks.length > 0) && (
                    <select
                      value={buckFormTag}
                      onChange={e => setBuckFormTag(e.target.value)}
                      className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-500 font-mono"
                    >
                      <option value="">-- Select from herd bucks --</option>
                      {(activeBucks.length > 0 ? activeBucks : allBucks).map(b => (
                        <option key={b.id} value={b.tag_number}>
                          {b.tag_number} — {b.breed} {b.name ? `(${b.name})` : ''} ({b.status || 'Active'})
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    type="text"
                    value={buckFormTag}
                    onChange={e => setBuckFormTag(e.target.value.toUpperCase())}
                    placeholder="e.g. BK-125"
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-500 font-mono uppercase"
                  />
                </div>
              </div>

              {/* Conditioning Start & End Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Conditioning Start *
                  </label>
                  <input
                    type="date"
                    value={buckFormStartDate}
                    onChange={e => setBuckFormStartDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Conditioning End *
                  </label>
                  <input
                    type="date"
                    value={buckFormEndDate}
                    onChange={e => setBuckFormEndDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                  />
                </div>
              </div>

              {/* Body Condition */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Body Condition
                </label>
                <select
                  value={buckFormCondition}
                  onChange={e => setBuckFormCondition(e.target.value as BuckBodyCondition)}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="Under">Under (BCS &lt; 3.0)</option>
                  <option value="Good">Good (Target BCS 3.0–3.5)</option>
                  <option value="Over">Over (BCS &gt; 3.5)</option>
                </select>
              </div>

              {/* Health Status & Breeding Readiness */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Health Status
                  </label>
                  <select
                    value={buckFormHealth}
                    onChange={e => setBuckFormHealth(e.target.value as BuckHealthStatus)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Healthy">Healthy</option>
                    <option value="Under observation">Under observation</option>
                    <option value="Flagged">Flagged</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Breeding Readiness
                  </label>
                  <select
                    value={buckFormReadiness}
                    onChange={e => setBuckFormReadiness(e.target.value as BuckBreedingReadiness)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Not started">Not started</option>
                    <option value="Conditioning">Conditioning</option>
                    <option value="Ready">Ready</option>
                  </select>
                </div>
              </div>

              {/* Notes (shown in detail/edit view only) */}
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Notes (Internal Record)
                </label>
                <textarea
                  rows={2}
                  value={buckFormNotes}
                  onChange={e => setBuckFormNotes(e.target.value)}
                  placeholder="Hoof trim status, mineral boost, vigor, or vet check notes..."
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsBuckModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white dark:bg-stone-100 dark:hover:bg-white dark:text-stone-900 text-xs font-semibold shadow-2xs cursor-pointer"
                >
                  {editingBuckRecord ? 'Update Record' : 'Save Buck'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TECHNICAL REFERENCE MODAL (INFO POPUP BEHIND SMALL (i) ICON)               */}
      {/* ========================================================================= */}
      {infoModalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl w-full max-w-sm p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400" strokeWidth={1.75} />
                <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                  {infoModalType === 'doe' ? 'Doe Flushing Reference' : 'Buck Conditioning Reference'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setInfoModalType(null)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {infoModalType === 'doe' ? (
              <div className="text-xs text-stone-600 dark:text-stone-300 space-y-2 leading-relaxed">
                <div>
                  <strong className="text-stone-900 dark:text-white block font-semibold">Target Body Condition:</strong>
                  <span>BCS 2.5 – 3.0</span>
                </div>
                <div>
                  <strong className="text-stone-900 dark:text-white block font-semibold">Standard Duration:</strong>
                  <span>21 days prior to breeding start date.</span>
                </div>
                <div>
                  <strong className="text-stone-900 dark:text-white block font-semibold">Protocol Focus:</strong>
                  <span>Increasing energy intake through grains or legume forage to boost ovulation rate.</span>
                </div>
              </div>
            ) : (
              <div className="text-xs text-stone-600 dark:text-stone-300 space-y-2 leading-relaxed">
                <div>
                  <strong className="text-stone-900 dark:text-white block font-semibold">Target Body Condition:</strong>
                  <span>BCS 3.0 – 3.5</span>
                </div>
                <div>
                  <strong className="text-stone-900 dark:text-white block font-semibold">Standard Duration:</strong>
                  <span>35 days prior to joining date.</span>
                </div>
                <div>
                  <strong className="text-stone-900 dark:text-white block font-semibold">Protocol Focus:</strong>
                  <span>Soundness check, hoof trimming, and nutrition to support weight retention during rut.</span>
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setInfoModalType(null)}
                className="px-3.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-semibold hover:bg-stone-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* RECORD DETAIL / NOTES MODAL                                               */}
      {/* ========================================================================= */}
      {detailModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl w-full max-w-sm p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400" strokeWidth={1.75} />
                <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                  {detailModalData.title}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setDetailModalData(null)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between font-mono">
                <span className="text-stone-500">Animal Tag:</span>
                <span className="font-bold text-stone-900 dark:text-white">{detailModalData.tag}</span>
              </div>
              <div className="flex items-center justify-between font-mono">
                <span className="text-stone-500">Period:</span>
                <span className="text-stone-800 dark:text-stone-200">{detailModalData.dates}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Status:</span>
                <span className="font-semibold text-stone-800 dark:text-stone-200">{detailModalData.status}</span>
              </div>
              <div className="pt-2 border-t border-stone-100 dark:border-stone-800">
                <span className="text-stone-500 block mb-1 font-semibold">Notes:</span>
                <p className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 leading-relaxed text-xs">
                  {detailModalData.notes || 'No notes entered.'}
                </p>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailModalData(null)}
                className="px-3.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-semibold hover:bg-stone-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
