import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  X,
  Calendar,
  Activity,
  Search,
  Sparkles,
  CheckCircle2,
  Scale,
  Layers,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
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
  getGoatAgeInMonths,
} from '../utils/dateHelper';
import {
  normalizeGoatGroup,
  getGroupBadgeStyle,
  isBreedingEligible,
  MIN_DOE_BREEDING_AGE_MONTHS,
  MIN_BUCK_BREEDING_AGE_MONTHS,
  MIN_DOE_BREEDING_WEIGHT_KG,
  MIN_BUCK_BREEDING_WEIGHT_KG,
} from '../utils/breedingHelper';
import { useToast } from '../context/ToastContext';
import { useFarm } from '../context/FarmContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import { exportBrandedSectionPDF } from '../utils/pdfExport';
import { downloadBrandedExcel } from '../utils/excelExport';
import { OwnerExportMenu } from './OwnerExportMenu';

interface DoeFlushingBuckConditioningProps {
  goats: GoatRecord[];
  onCountsChange?: (counts: { doeFlushingCount: number; buckConditioningCount: number }) => void;
  doeRecords?: DoeFlushingRecord[];
  setDoeRecords?: React.Dispatch<React.SetStateAction<DoeFlushingRecord[]>>;
  buckRecords?: BuckConditioningRecord[];
  setBuckRecords?: React.Dispatch<React.SetStateAction<BuckConditioningRecord[]>>;
  matedDoeTags?: Set<string>;
  matedBuckTags?: Set<string>;
  initialGoatTag?: string;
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
  initialGoatTag,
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
    user,
    farmName,
  } = useFarm();

  // Map goats by tag for quick lookup
  const goatMap = useMemo(() => {
    const map = new Map<string, GoatRecord>();
    goats.forEach(g => {
      if (g.tag_number) map.set(g.tag_number.trim().toUpperCase(), g);
    });
    return map;
  }, [goats]);

  // Database records
  const doeRecords = propDoeRecords ?? farmDoeRecords;
  const buckRecords = propBuckRecords ?? farmBuckRecords;

  // Modals for Add / Edit Doe Flushing
  const [isDoeModalOpen, setIsDoeModalOpen] = useState(false);
  const [editingDoeRecord, setEditingDoeRecord] = useState<DoeFlushingRecord | null>(null);
  const [doeFormTag, setDoeFormTag] = useState('');
  const [doeFormStartDate, setDoeFormStartDate] = useState('');
  const [doeFormEndDate, setDoeFormEndDate] = useState('');
  const [doeFormFeeding, setDoeFormFeeding] = useState('');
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

  // Tags already enrolled in Pre-Breeding to prevent duplicate logging
  const enrolledDoeTags = useMemo(() => {
    return new Set((doeRecords || []).map(r => (r.doe_tag || '').replace(/^#+/, '').trim().toUpperCase()).filter(Boolean));
  }, [doeRecords]);

  const enrolledBuckTags = useMemo(() => {
    return new Set((buckRecords || []).map(r => (r.buck_tag || '').replace(/^#+/, '').trim().toUpperCase()).filter(Boolean));
  }, [buckRecords]);

  // Breeding-age does available to add to Pre-Breeding (strictly Active status only, excludes already logged or mated does)
  const activeDoes = useMemo(() => {
    const isExcluded = (tag: string) => {
      const clean = tag.replace(/^#+/, '').trim().toUpperCase();
      if (editingDoeRecord && (editingDoeRecord.doe_tag || '').replace(/^#+/, '').trim().toUpperCase() === clean) return false;
      return enrolledDoeTags.has(clean) || Boolean(matedDoeTags?.has(clean));
    };

    const qualified = goats.filter(g => {
      const tag = g.tag_number?.trim().toUpperCase();
      if (!tag || isExcluded(tag)) return false;
      const st = (g.status || 'Active').toLowerCase();
      if (st !== 'active') return false;
      return isBreedingEligible(g, 'Female');
    });
    if (qualified.length > 0) return qualified;

    return goats.filter(g => {
      const tag = g.tag_number?.trim().toUpperCase();
      if (!tag || isExcluded(tag)) return false;
      const st = (g.status || 'Active').toLowerCase();
      return g.gender === 'Female' && st === 'active';
    });
  }, [goats, enrolledDoeTags, matedDoeTags, editingDoeRecord]);

  // Breeding-age bucks available to add to Pre-Breeding (strictly Active status only, excludes already logged bucks)
  const activeBucks = useMemo(() => {
    const isExcluded = (tag: string) => {
      if (editingBuckRecord && editingBuckRecord.buck_tag.trim().toUpperCase() === tag) return false;
      return enrolledBuckTags.has(tag);
    };

    const qualified = goats.filter(g => {
      const tag = g.tag_number?.trim().toUpperCase();
      if (!tag || isExcluded(tag)) return false;
      const st = (g.status || 'Active').toLowerCase();
      if (st !== 'active') return false;
      return isBreedingEligible(g, 'Male');
    });
    if (qualified.length > 0) return qualified;

    return goats.filter(g => {
      const tag = g.tag_number?.trim().toUpperCase();
      if (!tag || isExcluded(tag)) return false;
      const st = (g.status || 'Active').toLowerCase();
      const isMale = g.gender === 'Male' || (g as any).sex === 'Male';
      return isMale && st === 'active';
    });
  }, [goats, enrolledBuckTags, editingBuckRecord]);

  // Active flushing does (excludes does already moved to mating)
  const activeFlushingDoes = useMemo(() => {
    return (doeRecords || []).filter(r => {
      const clean = (r.doe_tag || '').replace(/^#+/, '').trim().toUpperCase();
      return clean && !matedDoeTags?.has(clean);
    });
  }, [doeRecords, matedDoeTags]);

  // Report counts to parent
  useEffect(() => {
    if (onCountsChange) {
      const doeFlushingCount = activeFlushingDoes.filter(r => r.status === 'Ongoing').length;
      const buckConditioningCount = (buckRecords || []).filter(r => r.breeding_readiness === 'Conditioning').length;
      onCountsChange({ doeFlushingCount, buckConditioningCount });
    }
  }, [activeFlushingDoes, buckRecords, onCountsChange]);

  const [doeSearchQuery, setDoeSearchQuery] = useState('');
  const [doeStatusFilter, setDoeStatusFilter] = useState<'ALL' | 'Ongoing' | 'Passed'>('ALL');
  const [buckSearchQuery, setBuckSearchQuery] = useState('');
  const [buckStatusFilter, setBuckStatusFilter] = useState<'ALL' | 'Conditioning' | 'Passed'>('ALL');
  const [expandedDoeIds, setExpandedDoeIds] = useState<Record<string, boolean>>({});
  const [expandedBuckIds, setExpandedBuckIds] = useState<Record<string, boolean>>({});

  // Filtered Doe Records
  const filteredDoeRecords = useMemo(() => {
    return activeFlushingDoes.filter(r => {
      const matchSearch =
        doeSearchQuery.trim() === '' ||
        r.doe_tag.toLowerCase().includes(doeSearchQuery.toLowerCase()) ||
        r.feeding_program?.toLowerCase().includes(doeSearchQuery.toLowerCase());

      const matchStatus =
        doeStatusFilter === 'ALL'
          ? true
          : doeStatusFilter === 'Passed'
          ? r.status === 'Complete'
          : r.status === 'Ongoing';

      return matchSearch && matchStatus;
    });
  }, [activeFlushingDoes, doeSearchQuery, doeStatusFilter]);

  // Filtered Buck Records
  const filteredBuckRecords = useMemo(() => {
    return (buckRecords || []).filter(r => {
      const matchSearch =
        buckSearchQuery.trim() === '' ||
        r.buck_tag.toLowerCase().includes(buckSearchQuery.toLowerCase()) ||
        r.notes?.toLowerCase().includes(buckSearchQuery.toLowerCase());

      const matchStatus =
        buckStatusFilter === 'ALL'
          ? true
          : buckStatusFilter === 'Passed'
          ? r.breeding_readiness === 'Ready'
          : r.breeding_readiness === 'Conditioning';

      return matchSearch && matchStatus;
    });
  }, [buckRecords, buckSearchQuery, buckStatusFilter]);


  // Preselect matching doe or buck modal when navigated with initialGoatTag
  useEffect(() => {
    if (!initialGoatTag) return;
    const clean = initialGoatTag.replace(/^#+/, '').trim().toUpperCase();
    const matched = goatMap.get(clean);
    if (!matched) return;

    const today = new Date();
    const todayIso = today.toISOString().split('T')[0];

    if (matched.gender === 'Male') {
      const existingBuck = (buckRecords || []).find(
        r => (r.buck_tag || '').replace(/^#+/, '').trim().toUpperCase() === clean
      );
      if (existingBuck) {
        handleOpenEditBuck(existingBuck);
      } else {
        const end = new Date(today.getTime() + 35 * 24 * 60 * 60 * 1000);
        setEditingBuckRecord(null);
        setBuckFormTag(matched.tag_number);
        setBuckFormStartDate(todayIso);
        setBuckFormEndDate(end.toISOString().split('T')[0]);
        setBuckFormCondition('Good');
        setBuckFormHealth('Healthy');
        setBuckFormReadiness('Conditioning');
        setBuckFormNotes('');
        setIsBuckModalOpen(true);
      }
    } else if (matched.gender === 'Female') {
      const existingDoe = (doeRecords || []).find(
        r => (r.doe_tag || '').replace(/^#+/, '').trim().toUpperCase() === clean
      );
      if (existingDoe) {
        handleOpenEditDoe(existingDoe);
      } else {
        const end = new Date(today.getTime() + 21 * 24 * 60 * 60 * 1000);
        setEditingDoeRecord(null);
        setDoeFormTag(matched.tag_number);
        setDoeFormStartDate(todayIso);
        setDoeFormEndDate(end.toISOString().split('T')[0]);
        setDoeFormFeeding('');
        setDoeFormCondition('Moderate');
        setDoeFormStatus('Ongoing');
        setDoeFormNotes('');
        setIsDoeModalOpen(true);
      }
    }
  }, [initialGoatTag, goatMap, buckRecords, doeRecords]);

  // Open Doe Add (Clean - No Prepopulation)
  const handleOpenAddDoe = () => {
    setEditingDoeRecord(null);
    const today = new Date();
    const end = new Date(today.getTime() + 21 * 24 * 60 * 60 * 1000);
    setDoeFormTag('');
    setDoeFormStartDate(today.toISOString().split('T')[0]);
    setDoeFormEndDate(end.toISOString().split('T')[0]);
    setDoeFormFeeding('');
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
    setDoeFormFeeding(record.feeding_program || '');
    setDoeFormCondition(record.body_condition);
    setDoeFormStatus(record.status);
    setDoeFormNotes(record.notes || '');
    setIsDoeModalOpen(true);
  };

  // Save Doe Record
  const handleSaveDoe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doeFormTag.trim()) {
      showToast('Please select a doe tag number', 'error');
      return;
    }

    const matchedGoat = goatMap.get(doeFormTag.trim().toUpperCase());
    if (matchedGoat) {
      const ageMonths = getGoatAgeInMonths(matchedGoat.dob);
      if (ageMonths !== null && ageMonths < 12) {
        showToast(`Doe ${doeFormTag} is only ${ageMonths} months old. Must be at least 12 months (1 year) old for breeding.`, 'error');
        return;
      }
      const weight = matchedGoat.weight_kg ?? (matchedGoat as any).weight;
      if (typeof weight === 'number' && !isNaN(weight) && weight < 25) {
        showToast(`Doe ${doeFormTag} weighs ${weight}kg. Minimum breeding weight is 25 kg.`, 'error');
        return;
      }
    }

    const assignedGroup = matchedGoat?.group ? normalizeGoatGroup(matchedGoat.group) : undefined;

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
          group: assignedGroup,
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
                    group: assignedGroup,
                  }
                : r
            )
          );
        }
        showToast(`Updated Doe #${doeFormTag} flushing record.`, 'success');
      } else {
        await addDoeFlushingRecord({
          doe_tag: doeFormTag.trim().toUpperCase(),
          start_date: doeFormStartDate,
          end_date: doeFormEndDate,
          feeding_program: doeFormFeeding.trim(),
          body_condition: doeFormCondition,
          status: doeFormStatus,
          notes: doeFormNotes.trim() || undefined,
          group: assignedGroup,
        });
        showToast(`Enrolled Doe #${doeFormTag} in pre-breeding flushing.`, 'success');
      }
      setIsDoeModalOpen(false);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save flushing record', 'error');
    }
  };

  // Delete Doe Record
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

  // Open Buck Add (Clean - No Prepopulation)
  const handleOpenAddBuck = () => {
    setEditingBuckRecord(null);
    const today = new Date();
    const end = new Date(today.getTime() + 35 * 24 * 60 * 60 * 1000);
    setBuckFormTag('');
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
  const handleSaveBuck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buckFormTag.trim()) {
      showToast('Please select a buck tag number', 'error');
      return;
    }

    const matchedGoat = goatMap.get(buckFormTag.trim().toUpperCase());
    if (matchedGoat) {
      const ageMonths = getGoatAgeInMonths(matchedGoat.dob);
      if (ageMonths !== null && ageMonths < 12) {
        showToast(`Buck ${buckFormTag} is only ${ageMonths} months old. Must be at least 12 months (1 year) old for breeding.`, 'error');
        return;
      }
      const weight = matchedGoat.weight_kg ?? (matchedGoat as any).weight;
      if (typeof weight === 'number' && !isNaN(weight) && weight < 35) {
        showToast(`Buck ${buckFormTag} weighs ${weight}kg. Minimum breeding weight is 35 kg.`, 'error');
        return;
      }
    }

    const assignedGroup = matchedGoat?.group ? normalizeGoatGroup(matchedGoat.group) : undefined;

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
          group: assignedGroup,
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
                    group: assignedGroup,
                  }
                : r
            )
          );
        }
        showToast(`Updated Buck #${buckFormTag} conditioning record.`, 'success');
      } else {
        await addBuckConditioningRecord({
          buck_tag: buckFormTag.trim().toUpperCase(),
          start_date: buckFormStartDate,
          end_date: buckFormEndDate,
          body_condition: buckFormCondition,
          health_status: buckFormHealth,
          breeding_readiness: buckFormReadiness,
          notes: buckFormNotes.trim() || undefined,
          group: assignedGroup,
        });
        showToast(`Enrolled Buck #${buckFormTag} in conditioning.`, 'success');
      }
      setIsBuckModalOpen(false);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save buck conditioning record', 'error');
    }
  };

  // Delete Buck Record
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

  // Timeline calculation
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

  // Lookups for modal selections
  const selectedDoeGoatForModal = doeFormTag ? goatMap.get(doeFormTag.trim().toUpperCase()) : null;
  const selectedBuckGoatForModal = buckFormTag ? goatMap.get(buckFormTag.trim().toUpperCase()) : null;

  // Counts for passed conditioning
  const passedDoesCount = useMemo(() => {
    return activeFlushingDoes.filter(r => r.status === 'Complete').length;
  }, [activeFlushingDoes]);

  const ongoingDoesCount = useMemo(() => {
    return activeFlushingDoes.filter(r => r.status === 'Ongoing').length;
  }, [activeFlushingDoes]);

  const passedBucksCount = useMemo(() => {
    return (buckRecords || []).filter(r => r.breeding_readiness === 'Ready').length;
  }, [buckRecords]);

  const conditioningBucksCount = useMemo(() => {
    return (buckRecords || []).filter(r => r.breeding_readiness === 'Conditioning').length;
  }, [buckRecords]);

  return (
    <div className="space-y-6 w-full">
      {/* TWO SECTIONS: DOE FLUSHING & BUCK CONDITIONING */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start w-full">
        {/* ========================================================================= */}
        {/* SECTION 1: DOE FLUSHING                                                   */}
        {/* ========================================================================= */}
        <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4 w-full min-w-0">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white dark:border-stone-800">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-600" />
                <span>Doe Flushing</span>
                <span className="text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-semibold border border-white dark:border-stone-800">
                  {activeFlushingDoes.length}
                </span>
              </h3>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <OwnerExportMenu
                compact
                onExportPDF={async () => {
                  if (filteredDoeRecords.length === 0) {
                    showToast('No doe flushing records match the current filter.', 'info');
                    return;
                  }
                  const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                  const ok = await exportBrandedSectionPDF({
                    title: 'DOE FLUSHING PROGRAM',
                    subtitle: `${filteredDoeRecords.length} doe(s) enrolled`,
                    orientation: 'landscape',
                    farmName: resolvedFarmName,
                    userEmail: user?.email || 'farmlula7@gmail.com',
                    farmLocation: user?.location || 'Sidindi, Kenya',
                    farmLogo: user?.logo_url,
                    filename: 'doe_flushing_records',
                    kpis: [
                      { label: 'Total Does', value: String(filteredDoeRecords.length) },
                      { label: 'Ongoing Flushing', value: String(ongoingDoesCount) },
                      { label: 'Passed Conditioning', value: String(passedDoesCount) },
                    ],
                    sections: [
                      {
                        headers: ['NO', 'DOE TAG', 'BREED', 'GROUP', 'START DATE', 'END DATE', 'BCS', 'FEEDING PROGRAM', 'STATUS', 'NOTES'],
                        rows: filteredDoeRecords.map((record, idx) => {
                          const goat = goatMap.get(record.doe_tag.trim().toUpperCase());
                          return [
                            idx + 1,
                            record.doe_tag,
                            goat?.breed || '—',
                            goat?.group || record.group || '—',
                            record.start_date,
                            record.end_date,
                            record.body_condition,
                            record.feeding_program || '—',
                            record.status === 'Complete' ? 'Passed' : record.status,
                            record.notes || '—',
                          ];
                        }),
                        statusColumnIndexes: [8],
                        centerAlignColumnIndexes: [0, 3, 4, 5, 6],
                      },
                    ],
                  });
                  if (ok) showToast(`Exported ${filteredDoeRecords.length} doe flushing records to PDF.`, 'success');
                }}
                onExportExcel={async () => {
                  if (filteredDoeRecords.length === 0) {
                    showToast('No doe flushing records match the current filter.', 'info');
                    return;
                  }
                  const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                  const ok = await downloadBrandedExcel({
                    farmName: resolvedFarmName,
                    filename: 'doe_flushing_records',
                    sheets: [
                      {
                        sheetName: 'Doe Flushing',
                        title: 'Pre-Breeding Doe Flushing Program',
                        columns: [
                          { header: 'No', width: 7, align: 'center' },
                          { header: 'Doe Tag', width: 14, align: 'left', bold: true },
                          { header: 'Breed', width: 16, align: 'left' },
                          { header: 'Group', width: 10, align: 'center' },
                          { header: 'Start Date', width: 14, align: 'center' },
                          { header: 'End Date', width: 14, align: 'center' },
                          { header: 'Body Condition', width: 16, align: 'center' },
                          { header: 'Feeding Program', width: 32, align: 'left' },
                          { header: 'Status', width: 14, align: 'left', statusStyled: true },
                          { header: 'Notes', width: 28, align: 'left' },
                        ],
                        rows: filteredDoeRecords.map((record, idx) => {
                          const goat = goatMap.get(record.doe_tag.trim().toUpperCase());
                          return [
                            idx + 1,
                            record.doe_tag,
                            goat?.breed || '—',
                            goat?.group || record.group || '—',
                            record.start_date,
                            record.end_date,
                            record.body_condition,
                            record.feeding_program || '—',
                            record.status === 'Complete' ? 'Passed' : record.status,
                            record.notes || '—',
                          ];
                        }),
                      },
                    ],
                  });
                  if (ok) showToast(`Exported ${filteredDoeRecords.length} doe flushing records to Excel (.xlsx).`, 'success');
                }}
              />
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
          </div>

          {/* Search & Conditioning Status Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex-1 min-w-[140px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-emerald-600/70 dark:text-emerald-400/70" />
              <input
                type="text"
                value={doeSearchQuery}
                onChange={e => setDoeSearchQuery(e.target.value)}
                placeholder="Search tag or diet..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-emerald-50/30 dark:bg-emerald-950/30 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400"
              />
            </div>

            <div className="flex items-center gap-1 bg-emerald-50/70 dark:bg-emerald-950/40 border border-white dark:border-stone-800 p-1 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => setDoeStatusFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  doeStatusFilter === 'ALL'
                    ? 'bg-emerald-600 text-white shadow-2xs font-bold'
                    : 'text-stone-600 dark:text-stone-300 hover:text-emerald-800'
                }`}
              >
                All ({activeFlushingDoes.length})
              </button>
              <button
                type="button"
                onClick={() => setDoeStatusFilter('Ongoing')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  doeStatusFilter === 'Ongoing'
                    ? 'bg-emerald-600 text-white shadow-2xs font-bold'
                    : 'text-stone-600 dark:text-stone-300 hover:text-emerald-800'
                }`}
              >
                Ongoing ({ongoingDoesCount})
              </button>
              <button
                type="button"
                onClick={() => setDoeStatusFilter('Passed')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                  doeStatusFilter === 'Passed'
                    ? 'bg-emerald-600 text-white shadow-2xs font-bold'
                    : 'text-stone-600 dark:text-stone-300 hover:text-emerald-800'
                }`}
              >
                <CheckCircle2 className={`w-3 h-3 ${doeStatusFilter === 'Passed' ? 'text-white' : 'text-emerald-600'}`} />
                <span>Passed Conditioning ({passedDoesCount})</span>
              </button>
            </div>
          </div>

          <div className="w-full min-w-0">
            {filteredDoeRecords.length === 0 ? (
              <div className="py-10 text-center rounded-xl border border-dashed border-stone-200 dark:border-stone-800 p-6 space-y-2">
                <Sparkles className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto" />
                <p className="text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-300">
                  No flushing records found
                </p>
              </div>
            ) : (
              <>
                <div className="lg:hidden rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#131F1A] divide-y divide-stone-100 dark:divide-stone-800/80 overflow-hidden">
                  {filteredDoeRecords.map(record => {
                    const goat = goatMap.get(record.doe_tag.trim().toUpperCase());
                    const grp = goat?.group || record.group;
                    const age = formatGoatAge(goat?.dob);
                    const timeline = calculateTimeline(record.start_date, record.end_date);
                    const isPassed = record.status === 'Complete';
                    const isExpanded = !!expandedDoeIds[record.id];

                    return (
                      <div key={record.id} className="px-3.5 py-2.5 bg-white dark:bg-[#131F1A]">
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono font-bold text-sm text-black dark:text-white">
                                {record.doe_tag}
                              </span>
                              <span className={`text-[11px] font-bold ${isPassed ? 'text-stone-600 dark:text-stone-300' : 'text-amber-700 dark:text-amber-300'}`}>
                                · {isPassed ? 'Passed' : 'Ongoing'}
                              </span>
                            </div>
                            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              {goat?.breed ? `${goat.breed} · ` : ''}{grp ? `Grp ${grp} · ` : ''}BCS {record.body_condition} · {isPassed ? 'Completed' : timeline.remainingDays > 0 ? `${timeline.remainingDays}d left` : 'Ends Today'}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenEditDoe(record)}
                              className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-bold cursor-pointer"
                            >
                              Update
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpandedDoeIds(prev => ({ ...prev, [record.id]: !prev[record.id] }))}
                              aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
                              className="p-1.5 rounded-lg text-stone-500 hover:text-black dark:text-stone-400 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                            >
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="mt-2.5 pt-2.5 border-t border-dashed border-stone-200 dark:border-stone-800 space-y-2 text-xs">
                            <div className="grid grid-cols-2 gap-2 text-stone-600 dark:text-stone-300">
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Age</span>
                                <span className="font-mono font-medium text-black dark:text-white">{age}</span>
                              </div>
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Window</span>
                                <span className="font-mono text-black dark:text-white">{record.start_date} → {record.end_date}</span>
                              </div>
                            </div>
                            {record.feeding_program && (
                              <div className="text-stone-600 dark:text-stone-300">
                                <span className="font-semibold text-black dark:text-white">Diet: </span>{record.feeding_program}
                              </div>
                            )}
                            {record.notes && (
                              <div className="text-[11px] italic text-stone-500 dark:text-stone-400">{record.notes}</div>
                            )}
                            <div className="flex justify-end pt-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteDoe(record)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="hidden lg:block space-y-3">
                  {filteredDoeRecords.map(record => {
                    const goat = goatMap.get(record.doe_tag.trim().toUpperCase());
                    const grp = goat?.group || record.group;
                    const grpStyle = grp ? getGroupBadgeStyle(grp) : null;
                    const age = formatGoatAge(goat?.dob);
                    const timeline = calculateTimeline(record.start_date, record.end_date);
                    const isPassed = record.status === 'Complete';

                    return (
                      <div
                        key={record.id}
                        className="rounded-xl border border-white dark:border-stone-800 bg-white dark:bg-emerald-950/20 hover:border-stone-400 dark:hover:border-stone-600 transition-all p-3.5 sm:p-4 space-y-3 w-full min-w-0"
                      >
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold text-sm sm:text-base text-stone-900 dark:text-white">
                                {record.doe_tag}
                              </span>
                              {grp && grpStyle && (
                                <span className={`px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[11px] font-bold border ${grpStyle.badge}`}>
                                  Group {grp}
                                </span>
                              )}
                              {goat?.breed && (
                                <span className="text-xs text-stone-500 dark:text-stone-400">
                                  · {goat.breed}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[11px] font-medium bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                                Age: {age}
                              </span>

                              {isPassed ? (
                                <span className="inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[11px] font-bold bg-emerald-100 text-black border border-white dark:bg-emerald-950 dark:text-white">
                                  <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                  Passed Conditioning
                                </span>
                              ) : (
                                <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[11px] font-medium border bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                                  Ongoing Flushing
                                </span>
                              )}

                              <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[11px] font-medium border bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700">
                                BCS: {record.body_condition}
                              </span>
                            </div>
                          </div>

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

                        <div className="space-y-1.5 bg-emerald-50/50 dark:bg-emerald-950/30 p-2.5 rounded-xl border border-white dark:border-stone-800">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-stone-600 dark:text-stone-400 flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-stone-400" />
                              <span className="font-mono">{record.start_date}</span>
                              <span className="text-stone-400">➔</span>
                              <span className="font-mono">{record.end_date}</span>
                            </span>
                            <span className="font-mono font-bold text-xs text-stone-700 dark:text-stone-300">
                              {isPassed
                                ? 'Completed'
                                : timeline.remainingDays > 0
                                ? `${timeline.remainingDays}d remaining`
                                : 'Ends Today'}
                            </span>
                          </div>
                          <div className="w-full bg-stone-200 dark:bg-stone-700 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-emerald-600 h-full rounded-full transition-all"
                              style={{ width: `${isPassed ? 100 : timeline.percent}%` }}
                            />
                          </div>
                        </div>

                        {record.feeding_program && (
                          <div className="text-xs space-y-1 text-stone-700 dark:text-stone-300">
                            <div className="flex items-start gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                              <span className="font-medium text-stone-900 dark:text-white">Diet:</span>
                              <span className="text-stone-600 dark:text-stone-300 break-words flex-1">
                                {record.feeding_program}
                              </span>
                            </div>
                          </div>
                        )}

                        {record.notes && (
                          <div className="text-[11px] italic text-stone-500 dark:text-stone-400 pl-5">
                            {record.notes}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* SECTION 2: BUCK CONDITIONING                                              */}
        {/* ========================================================================= */}
        <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4 w-full min-w-0">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white dark:border-stone-800">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-teal-600" />
                <span>Buck Conditioning</span>
                <span className="text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300 font-semibold border border-white dark:border-stone-800">
                  {(buckRecords || []).length}
                </span>
              </h3>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <OwnerExportMenu
                compact
                onExportPDF={async () => {
                  if (filteredBuckRecords.length === 0) {
                    showToast('No buck conditioning records match the current filter.', 'info');
                    return;
                  }
                  const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                  const ok = await exportBrandedSectionPDF({
                    title: 'BUCK CONDITIONING PROGRAM',
                    subtitle: `${filteredBuckRecords.length} buck(s) tracked`,
                    orientation: 'landscape',
                    farmName: resolvedFarmName,
                    userEmail: user?.email || 'farmlula7@gmail.com',
                    farmLocation: user?.location || 'Sidindi, Kenya',
                    farmLogo: user?.logo_url,
                    filename: 'buck_conditioning_records',
                    kpis: [
                      { label: 'Total Bucks', value: String(filteredBuckRecords.length) },
                      { label: 'Conditioning', value: String(conditioningBucksCount) },
                      { label: 'Passed Conditioning', value: String(passedBucksCount) },
                    ],
                    sections: [
                      {
                        headers: ['NO', 'BUCK TAG', 'BREED', 'GROUP', 'START DATE', 'END DATE', 'BCS', 'HEALTH STATUS', 'READINESS', 'NOTES'],
                        rows: filteredBuckRecords.map((record, idx) => {
                          const goat = goatMap.get(record.buck_tag.trim().toUpperCase());
                          const isMoved = matedBuckTags?.has(record.buck_tag.trim().toUpperCase());
                          return [
                            idx + 1,
                            record.buck_tag,
                            goat?.breed || '—',
                            goat?.group || record.group || '—',
                            record.start_date,
                            record.end_date,
                            record.body_condition,
                            record.health_status,
                            isMoved ? 'Moved to Mating' : record.breeding_readiness,
                            record.notes || '—',
                          ];
                        }),
                        statusColumnIndexes: [7, 8],
                        centerAlignColumnIndexes: [0, 3, 4, 5, 6],
                      },
                    ],
                  });
                  if (ok) showToast(`Exported ${filteredBuckRecords.length} buck conditioning records to PDF.`, 'success');
                }}
                onExportExcel={async () => {
                  if (filteredBuckRecords.length === 0) {
                    showToast('No buck conditioning records match the current filter.', 'info');
                    return;
                  }
                  const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                  const ok = await downloadBrandedExcel({
                    farmName: resolvedFarmName,
                    filename: 'buck_conditioning_records',
                    sheets: [
                      {
                        sheetName: 'Buck Conditioning',
                        title: 'Pre-Breeding Buck Conditioning Program',
                        columns: [
                          { header: 'No', width: 7, align: 'center' },
                          { header: 'Buck Tag', width: 14, align: 'left', bold: true },
                          { header: 'Breed', width: 16, align: 'left' },
                          { header: 'Group', width: 10, align: 'center' },
                          { header: 'Start Date', width: 14, align: 'center' },
                          { header: 'End Date', width: 14, align: 'center' },
                          { header: 'Body Condition', width: 16, align: 'center' },
                          { header: 'Health Status', width: 18, align: 'left', statusStyled: true },
                          { header: 'Readiness', width: 18, align: 'left', statusStyled: true },
                          { header: 'Notes', width: 28, align: 'left' },
                        ],
                        rows: filteredBuckRecords.map((record, idx) => {
                          const goat = goatMap.get(record.buck_tag.trim().toUpperCase());
                          const isMoved = matedBuckTags?.has(record.buck_tag.trim().toUpperCase());
                          return [
                            idx + 1,
                            record.buck_tag,
                            goat?.breed || '—',
                            goat?.group || record.group || '—',
                            record.start_date,
                            record.end_date,
                            record.body_condition,
                            record.health_status,
                            isMoved ? 'Moved to Mating' : record.breeding_readiness,
                            record.notes || '—',
                          ];
                        }),
                      },
                    ],
                  });
                  if (ok) showToast(`Exported ${filteredBuckRecords.length} buck conditioning records to Excel (.xlsx).`, 'success');
                }}
              />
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
          </div>

          {/* Search & Conditioning Readiness Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex-1 min-w-[140px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-teal-600/70 dark:text-teal-400/70" />
              <input
                type="text"
                value={buckSearchQuery}
                onChange={e => setBuckSearchQuery(e.target.value)}
                placeholder="Search tag or notes..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-teal-50/30 dark:bg-teal-950/30 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400"
              />
            </div>

            <div className="flex items-center gap-1 bg-teal-50/70 dark:bg-teal-950/40 border border-white dark:border-stone-800 p-1 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => setBuckStatusFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  buckStatusFilter === 'ALL'
                    ? 'bg-teal-600 text-white shadow-2xs font-bold'
                    : 'text-stone-600 dark:text-stone-300 hover:text-teal-800'
                }`}
              >
                All ({(buckRecords || []).length})
              </button>
              <button
                type="button"
                onClick={() => setBuckStatusFilter('Conditioning')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  buckStatusFilter === 'Conditioning'
                    ? 'bg-teal-600 text-white shadow-2xs font-bold'
                    : 'text-stone-600 dark:text-stone-300 hover:text-teal-800'
                }`}
              >
                Conditioning ({conditioningBucksCount})
              </button>
              <button
                type="button"
                onClick={() => setBuckStatusFilter('Passed')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                  buckStatusFilter === 'Passed'
                    ? 'bg-teal-600 text-white shadow-2xs font-bold'
                    : 'text-stone-600 dark:text-stone-300 hover:text-teal-800'
                }`}
              >
                <CheckCircle2 className={`w-3 h-3 ${buckStatusFilter === 'Passed' ? 'text-white' : 'text-teal-600'}`} />
                <span>Passed Conditioning ({passedBucksCount})</span>
              </button>
            </div>
          </div>

          <div className="w-full min-w-0">
            {filteredBuckRecords.length === 0 ? (
              <div className="py-10 text-center rounded-xl border border-dashed border-stone-200 dark:border-stone-800 p-6 space-y-2">
                <Activity className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto" />
                <p className="text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-300">
                  No buck conditioning records found
                </p>
              </div>
            ) : (
              <>
                <div className="lg:hidden rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#131F1A] divide-y divide-stone-100 dark:divide-stone-800/80 overflow-hidden">
                  {filteredBuckRecords.map(record => {
                    const goat = goatMap.get(record.buck_tag.trim().toUpperCase());
                    const grp = goat?.group || record.group;
                    const age = formatGoatAge(goat?.dob);
                    const timeline = calculateTimeline(record.start_date, record.end_date);
                    const isMovedToMating = matedBuckTags?.has(record.buck_tag.trim().toUpperCase());
                    const isPassed = record.breeding_readiness === 'Ready';
                    const isExpanded = !!expandedBuckIds[record.id];
                    const statusLabel = isMovedToMating ? 'Moved to Mating' : isPassed ? 'Ready' : 'Conditioning';

                    return (
                      <div key={record.id} className="px-3.5 py-2.5 bg-white dark:bg-[#131F1A]">
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono font-bold text-sm text-black dark:text-white">
                                {record.buck_tag}
                              </span>
                              <span className={`text-[11px] font-bold ${isPassed || isMovedToMating ? 'text-stone-600 dark:text-stone-300' : 'text-amber-700 dark:text-amber-300'}`}>
                                · {statusLabel}
                              </span>
                            </div>
                            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              {goat?.breed ? `${goat.breed} · ` : ''}{grp ? `Grp ${grp} · ` : ''}{record.health_status} · BCS {record.body_condition}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenEditBuck(record)}
                              className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-bold cursor-pointer"
                            >
                              Update
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpandedBuckIds(prev => ({ ...prev, [record.id]: !prev[record.id] }))}
                              aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
                              className="p-1.5 rounded-lg text-stone-500 hover:text-black dark:text-stone-400 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                            >
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="mt-2.5 pt-2.5 border-t border-dashed border-stone-200 dark:border-stone-800 space-y-2 text-xs">
                            <div className="grid grid-cols-2 gap-2 text-stone-600 dark:text-stone-300">
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Age</span>
                                <span className="font-mono font-medium text-black dark:text-white">{age}</span>
                              </div>
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Window</span>
                                <span className="font-mono text-black dark:text-white">{record.start_date} → {record.end_date}</span>
                              </div>
                            </div>
                            <div className="text-stone-600 dark:text-stone-300">
                              <span className="font-semibold text-black dark:text-white">Status: </span>
                              {isPassed ? 'Ready' : timeline.remainingDays > 0 ? `${timeline.remainingDays}d remaining` : 'Ends Today'}
                            </div>
                            {record.notes && (
                              <div className="text-[11px] italic text-stone-500 dark:text-stone-400">{record.notes}</div>
                            )}
                            <div className="flex justify-end pt-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteBuck(record)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="hidden lg:block space-y-3">
                  {filteredBuckRecords.map(record => {
                    const goat = goatMap.get(record.buck_tag.trim().toUpperCase());
                    const grp = goat?.group || record.group;
                    const grpStyle = grp ? getGroupBadgeStyle(grp) : null;
                    const age = formatGoatAge(goat?.dob);
                    const timeline = calculateTimeline(record.start_date, record.end_date);
                    const isMovedToMating = matedBuckTags?.has(record.buck_tag.trim().toUpperCase());
                    const isPassed = record.breeding_readiness === 'Ready';

                    return (
                      <div
                        key={record.id}
                        className="rounded-xl border border-white dark:border-stone-800 bg-white dark:bg-teal-950/20 hover:border-stone-400 dark:hover:border-stone-600 transition-all p-3.5 sm:p-4 space-y-3 w-full min-w-0"
                      >
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold text-sm sm:text-base text-stone-900 dark:text-white">
                                {record.buck_tag}
                              </span>
                              {grp && grpStyle && (
                                <span className={`px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[11px] font-bold border ${grpStyle.badge}`}>
                                  Group {grp}
                                </span>
                              )}
                              {goat?.breed && (
                                <span className="text-xs text-stone-500 dark:text-stone-400">
                                  · {goat.breed}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[11px] font-medium bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                                Age: {age}
                              </span>

                              {isMovedToMating ? (
                                <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[11px] font-semibold bg-emerald-100 text-black border border-white dark:bg-emerald-950 dark:text-white">
                                  Moved to Mating
                                </span>
                              ) : isPassed ? (
                                <span className="inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[11px] font-bold bg-teal-100 text-black border border-white dark:bg-teal-950 dark:text-white">
                                  <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                  Passed Conditioning
                                </span>
                              ) : (
                                <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[11px] font-medium border bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                                  Conditioning
                                </span>
                              )}

                              <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[11px] font-medium border bg-stone-100 text-black border-stone-200 dark:bg-stone-800 dark:text-white dark:border-stone-700">
                                Health: {record.health_status}
                              </span>

                              <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[11px] font-medium border bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700">
                                BCS: {record.body_condition}
                              </span>
                            </div>
                          </div>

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

                        <div className="space-y-1.5 bg-teal-50/50 dark:bg-teal-950/30 p-2.5 rounded-xl border border-white dark:border-stone-800">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-stone-600 dark:text-stone-400 flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-stone-400" />
                              <span className="font-mono">{record.start_date}</span>
                              <span className="text-stone-400">➔</span>
                              <span className="font-mono">{record.end_date}</span>
                            </span>
                            <span className="font-mono font-bold text-xs text-stone-700 dark:text-stone-300">
                              {isPassed
                                ? 'Ready'
                                : timeline.remainingDays > 0
                                ? `${timeline.remainingDays}d remaining`
                                : 'Ends Today'}
                            </span>
                          </div>
                          <div className="w-full bg-stone-200 dark:bg-stone-700 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-teal-600 h-full rounded-full transition-all"
                              style={{ width: `${isPassed ? 100 : timeline.percent}%` }}
                            />
                          </div>
                        </div>

                        {record.notes && (
                          <div className="text-[11px] italic text-stone-500 dark:text-stone-400 pl-2">
                            {record.notes}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL: ADD / EDIT DOE FLUSHING                                            */}
      {/* ========================================================================= */}
      {isDoeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white dark:border-stone-800 shrink-0">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600" />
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
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Doe (Tag Number) *
                  </label>
                  {/* Picked automatically once Doe is selected */}
                  {selectedDoeGoatForModal?.group && (
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-white dark:border-stone-800">
                      Herd Group: Group {selectedDoeGoatForModal.group}
                    </span>
                  )}
                </div>

                <select
                  value={doeFormTag}
                  onChange={e => setDoeFormTag(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
                >
                  <option value="">-- Select Doe Tag --</option>
                  {activeDoes.map(d => {
                    const grp = d.group ? ` • Group ${d.group}` : '';
                    return (
                      <option key={d.id} value={d.tag_number}>
                        {d.tag_number.replace(/^#+/, '')} — {d.breed}{grp}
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
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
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
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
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
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400"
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
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400"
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
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400"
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
                  placeholder="Observation notes..."
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400"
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
                  disabled={!doeFormTag}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0F6E56] hover:bg-[#085041] shadow-2xs transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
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
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white dark:border-stone-800 shrink-0">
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
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Buck (Tag Number) *
                  </label>
                  {/* Picked automatically once Buck is selected */}
                  {selectedBuckGoatForModal?.group && (
                    <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 rounded border border-white dark:border-stone-800">
                      Herd Group: Group {selectedBuckGoatForModal.group}
                    </span>
                  )}
                </div>

                <select
                  value={buckFormTag}
                  onChange={e => setBuckFormTag(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
                >
                  <option value="">-- Select Buck Tag --</option>
                  {activeBucks.map(b => {
                    const grp = b.group ? ` • Group ${b.group}` : '';
                    return (
                      <option key={b.id} value={b.tag_number}>
                        {b.tag_number.replace(/^#+/, '')} — {b.breed}{grp}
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
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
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
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400 font-mono"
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
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400"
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
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400"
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
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400"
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
                  placeholder="Observation notes..."
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400"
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
                  disabled={!buckFormTag}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0F6E56] hover:bg-[#085041] shadow-2xs transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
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
