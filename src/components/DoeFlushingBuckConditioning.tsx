import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Edit2, Trash2, X } from 'lucide-react';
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
  // Only active does and bucks can be selected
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

  // Doe Flushing State
  const [internalDoeRecords, setInternalDoeRecords] = useState<DoeFlushingRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_DOE_FLUSHING);
      if (saved) return JSON.parse(saved);
    } catch {}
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

  // Buck Conditioning State
  const [internalBuckRecords, setInternalBuckRecords] = useState<BuckConditioningRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_BUCK_CONDITIONING);
      if (saved) return JSON.parse(saved);
    } catch {}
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
          notes: 'Regular check and mineral block access',
          created_at: new Date().toISOString(),
        },
      ];
    }
    return [];
  });

  const buckRecords = propBuckRecords ?? internalBuckRecords;
  const setBuckRecords = propSetBuckRecords ?? setInternalBuckRecords;

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DOE_FLUSHING, JSON.stringify(doeRecords));
    } catch {}
  }, [doeRecords]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_BUCK_CONDITIONING, JSON.stringify(buckRecords));
    } catch {}
  }, [buckRecords]);

  // Report counts to parent
  useEffect(() => {
    if (onCountsChange) {
      const doeFlushingCount = doeRecords.filter(r => r.status === 'Ongoing').length;
      const buckConditioningCount = buckRecords.filter(r => r.breeding_readiness === 'Conditioning').length;
      onCountsChange({ doeFlushingCount, buckConditioningCount });
    }
  }, [doeRecords, buckRecords, onCountsChange]);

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

  // Save Doe Record
  const handleSaveDoe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!doeFormTag.trim()) return;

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
    setIsBuckModalOpen(false);
  };

  // Delete Buck Record
  const handleDeleteBuck = (id: string) => {
    setBuckRecords(prev => prev.filter(r => r.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* Two Clean Cards Side-by-Side: Doe Flushing Left, Buck Conditioning Right */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* ========================================================================= */}
        {/* CARD 1: DOE FLUSHING                                                      */}
        {/* ========================================================================= */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-white">
                Doe Flushing
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Nutritional flushing to elevate body condition before mating.
              </p>
            </div>

            <button
              type="button"
              id="btn-add-doe-flushing"
              onClick={handleOpenAddDoe}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-medium shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Doe</span>
            </button>
          </div>

          {/* Simple Doe Flushing Table */}
          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-stone-50 dark:bg-stone-850 text-stone-700 dark:text-stone-300 font-medium text-xs border-b border-stone-200 dark:border-stone-700">
                  <th className="py-2.5 px-3">Doe Tag</th>
                  <th className="py-2.5 px-3">Start Date</th>
                  <th className="py-2.5 px-3">End Date</th>
                  <th className="py-2.5 px-3">Feeding Program</th>
                  <th className="py-2.5 px-3">Condition</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800 text-xs sm:text-sm">
                {doeRecords.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-stone-400">
                      No does currently in flushing. Click &quot;Add Doe&quot; to begin.
                    </td>
                  </tr>
                ) : (
                  doeRecords.map(record => (
                    <tr
                      key={record.id}
                      className="hover:bg-stone-50/60 dark:hover:bg-stone-850/60 transition-colors"
                    >
                      <td className="py-2.5 px-3 font-mono font-medium text-stone-900 dark:text-stone-100 whitespace-nowrap">
                        {record.doe_tag}
                      </td>
                      <td className="py-2.5 px-3 text-stone-600 dark:text-stone-400 whitespace-nowrap font-mono text-xs">
                        {record.start_date}
                      </td>
                      <td className="py-2.5 px-3 text-stone-600 dark:text-stone-400 whitespace-nowrap font-mono text-xs">
                        {record.end_date}
                      </td>
                      <td className="py-2.5 px-3 text-stone-700 dark:text-stone-300 text-xs truncate max-w-[140px]" title={record.feeding_program}>
                        {record.feeding_program}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium border ${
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
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {matedDoeTags?.has(record.doe_tag.trim().toUpperCase()) ? (
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[#E7F4EE] text-[#0F6E56] border border-[#1D9E75]/30 dark:bg-[#04342C] dark:text-[#5DCAA5]">
                            Moved to Mating
                          </span>
                        ) : (
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-medium border ${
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
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditDoe(record)}
                            className="p-1 rounded text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDoe(record.id)}
                            className="p-1 rounded text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
          <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-white">
                Buck Conditioning
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Pre-rut physical vigor, hooves, and fertility preparation.
              </p>
            </div>

            <button
              type="button"
              id="btn-add-buck-conditioning"
              onClick={handleOpenAddBuck}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-medium shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Buck</span>
            </button>
          </div>

          {/* Simple Buck Conditioning Table */}
          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-stone-50 dark:bg-stone-850 text-stone-700 dark:text-stone-300 font-medium text-xs border-b border-stone-200 dark:border-stone-700">
                  <th className="py-2.5 px-3">Buck Tag</th>
                  <th className="py-2.5 px-3">Start Date</th>
                  <th className="py-2.5 px-3">End Date</th>
                  <th className="py-2.5 px-3">Condition</th>
                  <th className="py-2.5 px-3">Health</th>
                  <th className="py-2.5 px-3">Readiness</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800 text-xs sm:text-sm">
                {buckRecords.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-stone-400">
                      No bucks currently in conditioning. Click &quot;Add Buck&quot; to begin.
                    </td>
                  </tr>
                ) : (
                  buckRecords.map(record => (
                    <tr
                      key={record.id}
                      className="hover:bg-stone-50/60 dark:hover:bg-stone-850/60 transition-colors"
                    >
                      <td className="py-2.5 px-3 font-mono font-medium text-stone-900 dark:text-stone-100 whitespace-nowrap">
                        {record.buck_tag}
                      </td>
                      <td className="py-2.5 px-3 text-stone-600 dark:text-stone-400 whitespace-nowrap font-mono text-xs">
                        {record.start_date}
                      </td>
                      <td className="py-2.5 px-3 text-stone-600 dark:text-stone-400 whitespace-nowrap font-mono text-xs">
                        {record.end_date}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium border ${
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
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium border ${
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
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {matedBuckTags?.has(record.buck_tag.trim().toUpperCase()) ? (
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[#E7F4EE] text-[#0F6E56] border border-[#1D9E75]/30 dark:bg-[#04342C] dark:text-[#5DCAA5]">
                            Moved to Mating
                          </span>
                        ) : (
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-medium border ${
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
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditBuck(record)}
                            className="p-1 rounded text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBuck(record.id)}
                            className="p-1 rounded text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
                {editingDoeRecord ? 'Edit Doe Record' : 'Add Doe to Flushing'}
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
              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                  Doe (Tag Number) *
                </label>
                <select
                  value={doeFormTag}
                  onChange={e => setDoeFormTag(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56] font-mono"
                >
                  {activeDoes.map(d => (
                    <option key={d.id} value={d.tag_number}>
                      {d.tag_number} — {d.breed} {d.name ? `(${d.name})` : ''}
                    </option>
                  ))}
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
                  Feeding Program
                </label>
                <input
                  type="text"
                  value={doeFormFeeding}
                  onChange={e => setDoeFormFeeding(e.target.value)}
                  placeholder="e.g. High-energy feed, Grain flush (0.35kg/day)"
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                    Body Condition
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

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsDoeModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-medium shadow-2xs cursor-pointer"
                >
                  {editingDoeRecord ? 'Update' : 'Save'}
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
                {editingBuckRecord ? 'Edit Buck Record' : 'Add Buck to Conditioning'}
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
              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                  Buck Tag Number *
                </label>
                <div className="space-y-1.5">
                  {(activeBucks.length > 0 || allBucks.length > 0) && (
                    <select
                      value={buckFormTag}
                      onChange={e => setBuckFormTag(e.target.value)}
                      className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56] font-mono"
                    >
                      <option value="">-- Select from herd bucks --</option>
                      {(activeBucks.length > 0 ? activeBucks : allBucks).map(b => (
                        <option key={b.id} value={b.tag_number}>
                          {b.tag_number} — {b.breed} {b.name ? `(${b.name})` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    type="text"
                    value={buckFormTag}
                    onChange={e => setBuckFormTag(e.target.value.toUpperCase())}
                    placeholder="or enter tag e.g. BK-101"
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56] font-mono uppercase"
                  />
                </div>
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
                    Body Condition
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
                  placeholder="Optional notes on hoof trim, vigor..."
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsBuckModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-medium shadow-2xs cursor-pointer"
                >
                  {editingBuckRecord ? 'Update' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
