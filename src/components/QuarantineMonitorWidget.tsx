import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { GoatRecord, QuarantineRoutineItem } from '../types';
import {
  DEFAULT_QUARANTINE_ROUTINES,
  createInitialQuarantineRoutines,
  getQuarantineProgressPercentage,
  getQuarantineStatus,
  ensureArray,
} from '../utils/quarantineHelper';
import { QuarantineActionModal } from './QuarantineActionModal';
import { exportBrandedSectionPDF } from '../utils/pdfExport';
import { downloadBrandedExcel } from '../utils/excelExport';
import { OwnerExportMenu } from './OwnerExportMenu';
import {
  MapPin,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  Search,
  X,
  ShieldCheck,
  ShieldAlert,
  Plus,
  UserCheck,
  CheckSquare,
  Square,
  Stethoscope,
  Syringe,
  Activity,
  BookOpen,
  Clock,
  Layers,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface QuarantineMonitorWidgetProps {
  onNavigateToTasks?: () => void;
  onNavigateToHealth?: () => void;
  onNavigateToRecords?: () => void;
  onBack?: () => void;
  initialGoatTag?: string;
}

export const QuarantineMonitorWidget: React.FC<QuarantineMonitorWidgetProps> = ({
  onNavigateToTasks,
  onNavigateToHealth,
  onNavigateToRecords,
  onBack,
  initialGoatTag,
}) => {
  const {
    goats,
    sales,
    quarantineRecords,
    releaseGoatFromQuarantine,
    bulkReleaseFromQuarantine,
    updateQuarantineRoutine,
    bulkUpdateQuarantineRoutines,
    updateGoat,
    user,
    farmName,
    activeStaffUser,
    activeRole,
  } = useFarm();
  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();

  const canPerformBulkAction = activeRole === 'Vet' || activeRole === 'Owner';

  // Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_progress' | 'under_review' | 'ready'>('all');
  const [penFilter, setPenFilter] = useState<string>('all');
  const [dateRangeFilter, setDateRangeFilter] = useState<string>('30');

  const [isIsolateModalOpen, setIsIsolateModalOpen] = useState(false);
  const [selectedTaskGoatId, setSelectedTaskGoatId] = useState<string | null>(null);
  const [selectedGoatForClearance, setSelectedGoatForClearance] = useState<GoatRecord | null>(null);
  const [expandedMobileIds, setExpandedMobileIds] = useState<Record<string, boolean>>({});

  const toggleMobileExpand = (id: string) => {
    setExpandedMobileIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Bulk Action Selection & Modals State (Owner & Vet)
  const [selectedGoatIds, setSelectedGoatIds] = useState<string[]>([]);
  const [isBulkRoutineModalOpen, setIsBulkRoutineModalOpen] = useState(false);
  const [bulkRoutineIds, setBulkRoutineIds] = useState<string[]>([]);
  const [bulkActionCompleted, setBulkActionCompleted] = useState<boolean>(true);
  const [bulkRoutineNotes, setBulkRoutineNotes] = useState<string>('');
  const [isSubmittingBulkRoutine, setIsSubmittingBulkRoutine] = useState(false);

  const [isBulkClearanceModalOpen, setIsBulkClearanceModalOpen] = useState(false);
  const [bulkClearancePen, setBulkClearancePen] = useState<string>('Main General Herd Pen');
  const [bulkClearanceExaminer, setBulkClearanceExaminer] = useState<string>('');
  const [bulkClearanceNotes, setBulkClearanceNotes] = useState<string>('');
  const [isSubmittingBulkClearance, setIsSubmittingBulkClearance] = useState(false);

  // Clearance confirmation form state
  const [clearanceTargetGroup, setClearanceTargetGroup] = useState<string>('A');
  const [clearanceTargetPen, setClearanceTargetPen] = useState<string>('Main General Herd Pen');
  const [clearanceExaminer, setClearanceExaminer] = useState<string>('');
  const [clearanceNotes, setClearanceNotes] = useState<string>('');
  const [isSubmittingClearance, setIsSubmittingClearance] = useState(false);

  // Active user display name
  const currentUserName =
    user?.owner_name ||
    activeStaffUser?.full_name ||
    (activeRole === 'Owner' ? 'Farm Owner' : activeRole === 'Vet' ? 'Veterinary Officer' : 'Farm Staff');

  // Strictly real quarantined goats from farm database (NO PREPOPULATED DUMMY DATA)
  // Any animal sold: they are NOT supposed to be on the quarantine list even if they haven't finished activities
  const activeQuarantineGoats = useMemo(() => {
    const soldGoatKeys = new Set<string>();
    (sales || []).forEach(s => {
      const gTag = (s.goat_id || '').toUpperCase().trim();
      if (gTag) {
        soldGoatKeys.add(gTag);
        soldGoatKeys.add(gTag.replace(/^#/, ''));
      }
      const tagNum = ((s as any).tag_number || '').toUpperCase().trim();
      if (tagNum) {
        soldGoatKeys.add(tagNum);
        soldGoatKeys.add(tagNum.replace(/^#/, ''));
      }
    });

    const activeQuarantineKeys = new Set(
      quarantineRecords
        .filter(q => q.status === 'Active')
        .flatMap(q => [
          (q.goat_id || '').toUpperCase().trim(),
          (q.goat_id || '').toUpperCase().trim().replace(/^#/, ''),
        ])
    );

    return goats.filter(g => {
      // Exclude dead or deceased goats
      const st = (g.status || '').toLowerCase().trim();
      if (st === 'sold' || st === 'dead' || st === 'deceased' || Boolean(g.death_date)) return false;

      // STRICT RULE: Only animals explicitly in Quarantine status are included in Quarantine Monitor
      if (g.status !== 'Quarantine') return false;

      const gTag = (g.tag_number || '').toUpperCase().trim();
      const gTagClean = gTag.replace(/^#/, '');
      const gId = (g.id || '').toUpperCase().trim();

      // STRICT RULE: Any animal sold MUST NOT be on the quarantine list under any circumstances
      if (soldGoatKeys.has(gTag) || soldGoatKeys.has(gTagClean) || soldGoatKeys.has(gId)) return false;

      // Filter ghost tags
      if (/^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(gTag)) return false;

      return true;
    });
  }, [goats, quarantineRecords, sales]);

  // Live selected goat for individual task modal (always reflects up-to-date goats & quarantineRecords)
  const selectedGoatForTasks = useMemo(() => {
    if (!selectedTaskGoatId) return null;
    return activeQuarantineGoats.find(g => g.id === selectedTaskGoatId) || null;
  }, [selectedTaskGoatId, activeQuarantineGoats]);

  // Helper to extract quarantine details, pen, 30-day timeline, routines and progress for a goat
  const getGoatQuarantineInfo = (goat: GoatRecord) => {
    const goatTagClean = (goat.tag_number || '').toUpperCase().trim().replace(/^#/, '');
    const matchingRecord = quarantineRecords.find(
      q =>
        q.status === 'Active' &&
        ((q.goat_id || '').toUpperCase().trim().replace(/^#/, '') === goatTagClean ||
          q.goat_id === goat.id)
    );

    const penLocation = matchingRecord?.pen_location || 'Isolation Pen 1';
    const startDateStr =
      goat.quarantine_start_date?.split('T')[0] ||
      matchingRecord?.start_date ||
      new Date().toISOString().split('T')[0];

    // Calculate current day in the 30-day quarantine period
    const startMidnight = new Date(startDateStr).getTime();
    const todayMidnight = new Date(new Date().toISOString().split('T')[0]).getTime();
    const daysDiff = Math.floor((todayMidnight - startMidnight) / (1000 * 60 * 60 * 24));
    const daysElapsed = Math.max(1, Math.min(30, daysDiff + 1));
    const daysRemaining = Math.max(0, 30 - daysElapsed);

    // Routines array: goat's routines or record's routines or generated 30-day baseline routines
    const rawGoatRoutines = ensureArray<QuarantineRoutineItem>(goat.quarantine_routines);
    const rawRecordRoutines = ensureArray<QuarantineRoutineItem>(matchingRecord?.routines);

    const routines: QuarantineRoutineItem[] =
      rawGoatRoutines.length > 0
        ? rawGoatRoutines
        : rawRecordRoutines.length > 0
        ? rawRecordRoutines
        : createInitialQuarantineRoutines(startDateStr);

    const completedCount = routines.filter(r => r.completed).length;
    const totalCount = routines.length;
    const progressPercent = getQuarantineProgressPercentage(completedCount, totalCount);
    const status = getQuarantineStatus(completedCount, totalCount);
    const isAllCompleted = completedCount >= totalCount;

    return {
      matchingRecord,
      penLocation,
      startDateStr,
      daysElapsed,
      daysRemaining,
      routines,
      completedCount,
      totalCount,
      progressPercent,
      status,
      isAllCompleted,
      group: goat.group || matchingRecord?.group || 'A',
      reason: matchingRecord?.reason || goat.quarantine_reason || 'Biosecurity Intake Protocol',
    };
  };

  // Distinct pens dynamically extracted from real active quarantine records
  const availablePens = useMemo(() => {
    const pens = new Set<string>();
    activeQuarantineGoats.forEach(g => {
      const info = getGoatQuarantineInfo(g);
      if (info.penLocation) pens.add(info.penLocation);
    });
    return Array.from(pens);
  }, [activeQuarantineGoats, quarantineRecords]);

  // Filtered goats for table display
  const filteredGoats = useMemo(() => {
    return activeQuarantineGoats.filter(goat => {
      const info = getGoatQuarantineInfo(goat);

      // Search Filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesTag = (goat.tag_number || '').toLowerCase().includes(query);
        const matchesName = (goat.name || '').toLowerCase().includes(query);
        const matchesBreed = (goat.breed || '').toLowerCase().includes(query);
        const matchesPen = info.penLocation.toLowerCase().includes(query);
        if (!matchesTag && !matchesName && !matchesBreed && !matchesPen) {
          return false;
        }
      }

      // Status Filter
      if (statusFilter !== 'all') {
        if (statusFilter === 'in_progress' && info.status !== 'In progress') return false;
        if (statusFilter === 'under_review' && info.status !== 'Under review') return false;
        if (statusFilter === 'ready' && info.status !== 'Ready for clearance') return false;
      }

      // Pen Filter
      if (penFilter !== 'all') {
        if (info.penLocation.toLowerCase() !== penFilter.toLowerCase()) return false;
      }

      return true;
    });
  }, [activeQuarantineGoats, quarantineRecords, searchQuery, statusFilter, penFilter]);

  const [isolateDefaultTag, setIsolateDefaultTag] = useState<string>('');

  // Auto-open quarantine management or isolation modal when navigated with initialGoatTag
  useEffect(() => {
    if (!initialGoatTag) return;
    const clean = initialGoatTag.replace(/^#+/, '').trim().toUpperCase();
    const matchInQuarantine = activeQuarantineGoats.find(
      g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === clean
    );
    if (matchInQuarantine) {
      setSearchQuery(clean);
      setSelectedTaskGoatId(matchInQuarantine.id);
    } else {
      setIsolateDefaultTag(clean);
      setIsIsolateModalOpen(true);
    }
  }, [initialGoatTag]);

  // Bulk selection helpers (Owner & Vet)
  const effectiveSelectedIds = useMemo(() => {
    const activeSet = new Set(activeQuarantineGoats.map(g => g.id));
    return selectedGoatIds.filter(id => activeSet.has(id));
  }, [selectedGoatIds, activeQuarantineGoats]);

  const selectedGoatsList = useMemo(() => {
    const selSet = new Set(effectiveSelectedIds);
    return activeQuarantineGoats.filter(g => selSet.has(g.id));
  }, [activeQuarantineGoats, effectiveSelectedIds]);

  const readySelectedGoats = useMemo(() => {
    return selectedGoatsList.filter(g => getGoatQuarantineInfo(g).isAllCompleted);
  }, [selectedGoatsList, quarantineRecords]);

  const allFilteredSelected =
    filteredGoats.length > 0 && filteredGoats.every(g => effectiveSelectedIds.includes(g.id));

  const toggleSelectGoat = (goatId: string) => {
    setSelectedGoatIds(prev =>
      prev.includes(goatId) ? prev.filter(id => id !== goatId) : [...prev, goatId]
    );
  };

  const toggleSelectAllFiltered = () => {
    const visibleIds = filteredGoats.map(g => g.id);
    if (allFilteredSelected) {
      const visibleSet = new Set(visibleIds);
      setSelectedGoatIds(prev => prev.filter(id => !visibleSet.has(id)));
    } else {
      setSelectedGoatIds(prev => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleOpenBulkRoutineModal = () => {
    if (effectiveSelectedIds.length === 0) {
      const targets = filteredGoats.length > 0 ? filteredGoats : activeQuarantineGoats;
      if (targets.length === 0) return;
      setSelectedGoatIds(targets.map(g => g.id));
    }
    setBulkRoutineIds([]);
    setBulkActionCompleted(true);
    setBulkRoutineNotes('');
    setIsBulkRoutineModalOpen(true);
  };

  const toggleBulkRoutineId = (routineId: string) => {
    setBulkRoutineIds(prev =>
      prev.includes(routineId) ? prev.filter(id => id !== routineId) : [...prev, routineId]
    );
  };

  const handleSubmitBulkRoutines = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedGoatsList.length === 0 || bulkRoutineIds.length === 0) {
      showToast('Select at least one animal and one quarantine routine.', 'warning');
      return;
    }

    setIsSubmittingBulkRoutine(true);
    try {
      const targetIds = selectedGoatsList.map(g => g.id);
      await runWithLoading(
        () =>
          bulkUpdateQuarantineRoutines(
            targetIds,
            bulkRoutineIds,
            bulkActionCompleted,
            currentUserName,
            bulkRoutineNotes.trim() || undefined
          ),
        `Updating ${bulkRoutineIds.length} ${bulkRoutineIds.length === 1 ? 'routine' : 'routines'} for ${targetIds.length} ${targetIds.length === 1 ? 'animal' : 'animals'}...`,
        'Recording 30-day quarantine protocol'
      );

      showToast(
        `${bulkActionCompleted ? 'Recorded' : 'Reverted'} ${bulkRoutineIds.length} ${bulkRoutineIds.length === 1 ? 'routine' : 'routines'} for ${targetIds.length} ${targetIds.length === 1 ? 'animal' : 'animals'}.`,
        'success'
      );
      setIsBulkRoutineModalOpen(false);
    } catch (err: any) {
      showToast(err?.message || 'Failed to apply bulk quarantine update.', 'error');
    } finally {
      setIsSubmittingBulkRoutine(false);
    }
  };

  const handleOpenBulkClearanceModal = () => {
    if (readySelectedGoats.length === 0) {
      showToast('Only animals with all 6 routines completed can be cleared to herd.', 'warning');
      return;
    }
    setBulkClearancePen('Main General Herd Pen');
    setBulkClearanceExaminer(currentUserName);
    setBulkClearanceNotes('');
    setIsBulkClearanceModalOpen(true);
  };

  const handleConfirmBulkClearance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readySelectedGoats.length === 0) return;

    setIsSubmittingBulkClearance(true);
    try {
      const items = readySelectedGoats.map(goat => {
        const info = getGoatQuarantineInfo(goat);
        return {
          quarantineId: info.matchingRecord?.id,
          goatId: goat.id,
          goatTag: goat.tag_number,
          targetGroup: goat.group || info.matchingRecord?.group || info.group || 'A',
          examiner: bulkClearanceExaminer.trim() || currentUserName,
          targetPen: bulkClearancePen.trim() || 'Main General Herd Pen',
          notes: bulkClearanceNotes.trim() || undefined,
        };
      });

      await runWithLoading(
        () => bulkReleaseFromQuarantine(items),
        `Clearing ${items.length} ${items.length === 1 ? 'animal' : 'animals'} to General Herd...`,
        'Biosecurity 30-day isolation completed'
      );

      showToast(
        `Cleared ${items.length} ${items.length === 1 ? 'animal' : 'animals'} from quarantine to General Herd.`,
        'success'
      );
      setIsBulkClearanceModalOpen(false);
      setSelectedGoatIds([]);
    } catch (err: any) {
      showToast(err?.message || 'Failed to execute bulk herd clearance.', 'error');
    } finally {
      setIsSubmittingBulkClearance(false);
    }
  };

  // Strictly Real Stat Card Counts
  const totalInQuarantine = activeQuarantineGoats.length;
  const readyForClearanceCount = activeQuarantineGoats.filter(g => getGoatQuarantineInfo(g).isAllCompleted).length;

  // Handler: Tap routine checkbox to toggle completion
  // CRITICAL REQUIREMENT: DOES NOT MOVE THE ANIMAL TO HERD!
  const handleToggleRoutine = async (goatIdOrTag: string, routineId: string, currentCompleted: boolean) => {
    try {
      const cleanTarget = (goatIdOrTag || '').trim().toUpperCase().replace(/^#/, '');
      await runWithLoading(
        () => updateQuarantineRoutine(goatIdOrTag, routineId, !currentCompleted),
        !currentCompleted ? `Recording Routine for #${cleanTarget}...` : `Updating Routine for #${cleanTarget}...`,
        'Updating 30-day quarantine biosecurity ledger'
      );

      showToast(
        !currentCompleted
          ? `Routine marked complete for #${cleanTarget}`
          : `Routine marked pending for #${cleanTarget}`,
        'info'
      );
    } catch (err: any) {
      showToast(err?.message || 'Failed to update routine', 'error');
    }
  };

  // Open clearance modal
  const handleOpenClearance = (goat: GoatRecord) => {
    const info = getGoatQuarantineInfo(goat);
    if (!info.isAllCompleted) {
      showToast('All 6 quarantine activities across the 30-day protocol must be completed before herd clearance.', 'warning');
      return;
    }
    const resolvedGroup = goat.group || info.matchingRecord?.group || info.group || 'A';
    setSelectedGoatForClearance({ ...goat, group: resolvedGroup });
    setClearanceTargetGroup(resolvedGroup);
    setClearanceTargetPen('Main General Herd Pen');
    setClearanceExaminer(currentUserName);
    setClearanceNotes('');
  };

  // Submit Herd Clearance (Releases animal back into general herd)
  const handleConfirmClearance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGoatForClearance) return;

    const info = getGoatQuarantineInfo(selectedGoatForClearance);
    const tag = selectedGoatForClearance.tag_number;

    setIsSubmittingClearance(true);
    try {
      await runWithLoading(
        async () => {
          const targetGroup = selectedGoatForClearance.group || clearanceTargetGroup || 'A';
          const recId = info.matchingRecord?.id || 'temp-' + selectedGoatForClearance.id;
          await releaseGoatFromQuarantine(recId, tag, targetGroup);
        },
        `Clearing Goat #${tag} to General Herd...`,
        `Biosecurity 30-day isolation completed; Group ${selectedGoatForClearance.group || clearanceTargetGroup || 'A'}`
      );

      showToast(
        `Goat #${tag} cleared all biosecurity protocols and has been moved to General Herd (Group ${clearanceTargetGroup})!`,
        'success'
      );

      setSelectedGoatForClearance(null);
      if (selectedGoatForTasks?.id === selectedGoatForClearance.id) {
        setSelectedTaskGoatId(null);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to clear goat to herd.', 'error');
    } finally {
      setIsSubmittingClearance(false);
    }
  };

  return (
    <div id="biosecurity-quarantine-hub" className="space-y-6 animate-in fade-in duration-200">
      {/* ========================================================================= */}
      {/* 1. TOP HEADER & TABS (MATCHING PICTURE STRUCTURE)                        */}
      {/* ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="p-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 transition-colors shadow-2xs cursor-pointer shrink-0 inline-flex items-center justify-center"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F4C3A] dark:text-emerald-400 font-sans">
            Biosecurity &amp; Quarantine Hub
          </h1>
        </div>

        {/* Quick Actions: Export (Owner) + Bulk Action (Owner & Vet) + Isolate Animal (Owner) */}
        <div className="flex items-center gap-2 flex-wrap">
          <OwnerExportMenu
            onExportPDF={async () => {
              const list = filteredGoats.length > 0 ? filteredGoats : activeQuarantineGoats;
              if (list.length === 0) {
                showToast('No animals currently in quarantine to export.', 'info');
                return;
              }
              const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
              const ok = await exportBrandedSectionPDF({
                title: 'QUARANTINE & BIOSECURITY HUB',
                subtitle: `${list.length} isolated animal(s)`,
                orientation: 'landscape',
                farmName: resolvedFarmName,
                userEmail: user?.email || 'farmlula7@gmail.com',
                farmLocation: user?.location || 'Sidindi, Kenya',
                farmLogo: user?.logo_url,
                filename: 'quarantine_biosecurity_registry',
                sections: [
                  {
                    headers: ['NO', 'EAR TAG', 'BREED', 'GROUP', 'PEN LOCATION', 'START DATE', 'DAY PROGRESS', 'ROUTINES', 'STATUS', 'REASON'],
                    rows: list.map((goat, idx) => {
                      const info = getGoatQuarantineInfo(goat);
                      return [
                        idx + 1,
                        (goat.tag_number || '—').replace(/^#+/, ''),
                        goat.breed || '—',
                        info.group,
                        info.penLocation,
                        info.startDateStr,
                        `Day ${info.daysElapsed}/30 (${info.daysRemaining}d left)`,
                        `${info.completedCount}/${info.totalCount} (${info.progressPercent}%)`,
                        info.status,
                        info.reason,
                      ];
                    }),
                    statusColumnIndexes: [8],
                    centerAlignColumnIndexes: [0, 3, 5, 7],
                  },
                ],
              });
              if (ok) showToast(`Exported ${list.length} quarantine records to PDF.`, 'success');
            }}
            onExportExcel={async () => {
              const list = filteredGoats.length > 0 ? filteredGoats : activeQuarantineGoats;
              if (list.length === 0) {
                showToast('No animals currently in quarantine to export.', 'info');
                return;
              }
              const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
              const ok = await downloadBrandedExcel({
                farmName: resolvedFarmName,
                filename: 'quarantine_biosecurity_registry',
                sheets: [
                  {
                    sheetName: 'Quarantine Registry',
                    title: 'Quarantine & Biosecurity Isolation Registry',
                    columns: [
                      { header: 'No', width: 7, align: 'center' },
                      { header: 'Ear Tag', width: 14, align: 'left', bold: true },
                      { header: 'Breed', width: 16, align: 'left' },
                      { header: 'Group', width: 10, align: 'center' },
                      { header: 'Pen Location', width: 20, align: 'left' },
                      { header: 'Start Date', width: 14, align: 'center' },
                      { header: 'Days Elapsed', width: 14, align: 'center' },
                      { header: 'Days Remaining', width: 15, align: 'center' },
                      { header: 'Routines Done', width: 16, align: 'center' },
                      { header: 'Status', width: 20, align: 'left', statusStyled: true },
                      { header: 'Intake Reason', width: 30, align: 'left' },
                    ],
                    rows: list.map((goat, idx) => {
                      const info = getGoatQuarantineInfo(goat);
                      return [
                        idx + 1,
                        (goat.tag_number || '—').replace(/^#+/, ''),
                        goat.breed || '—',
                        info.group,
                        info.penLocation,
                        info.startDateStr,
                        `${info.daysElapsed} / 30`,
                        `${info.daysRemaining}d`,
                        `${info.completedCount}/${info.totalCount} (${info.progressPercent}%)`,
                        info.status,
                        info.reason,
                      ];
                    }),
                  },
                ],
              });
              if (ok) showToast(`Exported ${list.length} quarantine records to Excel (.xlsx).`, 'success');
            }}
          />

          {canPerformBulkAction && activeQuarantineGoats.length > 0 && (
            <button
              type="button"
              id="btn-bulk-action-quarantine"
              onClick={handleOpenBulkRoutineModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs sm:text-sm font-semibold rounded-xl shadow-2xs transition-colors cursor-pointer"
            >
              <Layers className="w-4 h-4" />
              <span>
                Bulk Action{effectiveSelectedIds.length > 0 ? ` (${effectiveSelectedIds.length})` : ''}
              </span>
            </button>
          )}

          {activeRole !== 'Vet' && (
            <button
              type="button"
              id="btn-isolate-animal-hub"
              onClick={() => setIsIsolateModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4 text-white" />
              <span>+ Isolate Animal</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. THREE STAT CARDS ROW (Hidden for Vet to simplify frontline view)       */}
      {/* ========================================================================= */}
      {activeRole !== 'Vet' && (
        <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-2xs overflow-hidden grid grid-cols-3 divide-x divide-stone-100 dark:divide-stone-800">
          <div className="px-3 py-2.5 sm:p-4">
            <span className="text-[10.5px] sm:text-xs font-bold text-stone-500 dark:text-stone-400 block truncate">
              In Quarantine
            </span>
            <div className="text-xl sm:text-3xl font-black text-black dark:text-white mt-0.5 tracking-tight font-mono tabular-nums">
              {totalInQuarantine}
            </div>
          </div>

          <div className="px-3 py-2.5 sm:p-4">
            <span className="text-[10.5px] sm:text-xs font-bold text-stone-500 dark:text-stone-400 block truncate">
              Observation
            </span>
            <div className="text-xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 mt-0.5 tracking-tight font-mono tabular-nums">
              {activeQuarantineGoats.filter(g => !getGoatQuarantineInfo(g).isAllCompleted).length}
            </div>
          </div>

          <div className="px-3 py-2.5 sm:p-4">
            <span className="text-[10.5px] sm:text-xs font-bold text-stone-500 dark:text-stone-400 block truncate">
              Ready
            </span>
            <div className="text-xl sm:text-3xl font-black text-black dark:text-white mt-0.5 tracking-tight font-mono tabular-nums">
              {readyForClearanceCount}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. MAIN CONTENT: QUARANTINE ANIMALS MONITOR                               */}
      {/* ========================================================================= */}
      <div className="space-y-4">
          {/* FILTER & SEARCH BAR */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-3 sm:p-3.5 shadow-2xs flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
            {/* Search Input */}
            <div className="flex-1 relative flex items-center">
              <Search className="w-4 h-4 text-emerald-600 dark:text-emerald-400 absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by tag number, breed or pen..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-transparent rounded-xl text-stone-900 dark:text-white placeholder-stone-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 text-xs cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter: Status, Pen, Date Range (Hidden for Vet to keep view simplified) */}
            {activeRole !== 'Vet' && (
              <>
                {/* Filter: Status */}
                <div className="px-3 py-1.5 border border-white dark:border-stone-800 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/30 flex flex-col justify-center min-w-[140px]">
                  <span className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-300 tracking-wide uppercase">
                    Status
                  </span>
                  <select
                    value={statusFilter}
                    onChange={e => setStatusFilter(e.target.value as any)}
                    className="text-xs font-semibold text-stone-800 dark:text-stone-200 bg-transparent border-none p-0 focus:outline-none cursor-pointer"
                  >
                    <option value="all">All</option>
                    <option value="in_progress">In progress</option>
                    <option value="under_review">Under review</option>
                    <option value="ready">Ready for clearance</option>
                  </select>
                </div>

                {/* Filter: Pen */}
                <div className="px-3 py-1.5 border border-white dark:border-stone-800 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/30 flex flex-col justify-center min-w-[140px]">
                  <span className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-300 tracking-wide uppercase">
                    Pen
                  </span>
                  <select
                    value={penFilter}
                    onChange={e => setPenFilter(e.target.value)}
                    className="text-xs font-semibold text-stone-800 dark:text-stone-200 bg-transparent border-none p-0 focus:outline-none cursor-pointer"
                  >
                    <option value="all">All</option>
                    {availablePens.map(pen => (
                      <option key={pen} value={pen}>
                        {pen}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Filter: Date Range */}
                <div className="px-3 py-1.5 border border-white dark:border-stone-800 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/30 flex items-center gap-2 min-w-[150px]">
                  <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div className="flex-1">
                    <span className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-300 tracking-wide uppercase block">
                      Date range
                    </span>
                    <select
                      value={dateRangeFilter}
                      onChange={e => setDateRangeFilter(e.target.value)}
                      className="text-xs font-semibold text-stone-800 dark:text-stone-200 bg-transparent border-none p-0 focus:outline-none cursor-pointer w-full"
                    >
                      <option value="30">Last 30 days</option>
                      <option value="14">Last 14 days</option>
                      <option value="7">Last 7 days</option>
                      <option value="all">All time</option>
                    </select>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* BULK ACTION BAR (Shown when 1+ animals selected by Owner or Vet) */}
          {canPerformBulkAction && effectiveSelectedIds.length > 0 && (
            <div className="bg-emerald-50 dark:bg-emerald-950/60 border border-white dark:border-stone-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-[#0F4C3A] text-white text-xs font-bold font-mono">
                  {effectiveSelectedIds.length} selected
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedGoatIds([])}
                  className="text-xs font-semibold text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer px-2 py-1 rounded-lg hover:bg-white/60 dark:hover:bg-stone-800/60"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleOpenBulkRoutineModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>Perform Routines</span>
                </button>
                {readySelectedGoats.length > 0 && (
                  <button
                    type="button"
                    onClick={handleOpenBulkClearanceModal}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Clear to Herd ({readySelectedGoats.length})</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* MAIN RECORD DISPLAY: Responsive Mobile Cards (sm:hidden) + Desktop Table (hidden sm:block) */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl overflow-hidden shadow-2xs">
            {activeQuarantineGoats.length === 0 ? (
              /* CLEAN EMPTY STATE */
              <div className="py-14 text-center">
                <div className="max-w-md mx-auto space-y-3 px-4">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-[#0F4C3A] dark:text-emerald-400 flex items-center justify-center mx-auto shadow-2xs">
                    <ShieldCheck className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-stone-900 dark:text-white">
                      No Animals in Quarantine
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                      All herd animals are currently in general production or pens. Click below to isolate an animal.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsIsolateModalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-white" />
                    <span>Isolate Animal to Quarantine</span>
                  </button>
                </div>
              </div>
            ) : filteredGoats.length === 0 ? (
              <div className="py-12 text-center text-stone-500">
                <Search className="w-8 h-8 text-stone-400 mx-auto mb-2" />
                <span className="font-bold block text-stone-800 dark:text-stone-200">
                  No matching quarantine animals found
                </span>
                <div className="mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                      setPenFilter('all');
                    }}
                    className="text-xs font-bold text-[#0F4C3A] hover:underline cursor-pointer"
                  >
                    Reset filters
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="lg:hidden divide-y divide-stone-100 dark:divide-stone-800/80">
                  {canPerformBulkAction && filteredGoats.length > 0 && (
                    <div className="px-3.5 py-2 bg-stone-50 dark:bg-stone-900/60 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={toggleSelectAllFiltered}
                        className="inline-flex items-center gap-2 min-h-[34px] text-xs font-bold text-black dark:text-white cursor-pointer"
                      >
                        {allFilteredSelected ? (
                          <CheckSquare className="w-4 h-4 text-black dark:text-white" />
                        ) : (
                          <Square className="w-4 h-4 text-stone-400" />
                        )}
                        <span>{allFilteredSelected ? 'Deselect All' : `Select All (${filteredGoats.length})`}</span>
                      </button>
                    </div>
                  )}
                  {filteredGoats.map(goat => {
                    const info = getGoatQuarantineInfo(goat);
                    const isSelected = effectiveSelectedIds.includes(goat.id);
                    const isExpanded = !!expandedMobileIds[goat.id];
                    const cleanTag = goat.tag_number.replace(/^#+/, '');

                    return (
                      <div key={goat.id} className={`px-3.5 py-2.5 ${isSelected ? 'bg-stone-50/90 dark:bg-stone-900/80' : 'bg-white dark:bg-[#131F1A]'}`}>
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {canPerformBulkAction && (
                              <button
                                type="button"
                                onClick={() => toggleSelectGoat(goat.id)}
                                aria-label={`Select ${goat.tag_number}`}
                                className="p-1 -ml-1 flex items-center justify-center text-stone-500 hover:text-black dark:hover:text-white cursor-pointer shrink-0"
                              >
                                {isSelected ? (
                                  <CheckSquare className="w-4 h-4 text-black dark:text-white" />
                                ) : (
                                  <Square className="w-4 h-4 text-stone-400" />
                                )}
                              </button>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-sm text-black dark:text-white font-mono">
                                  {cleanTag}
                                </span>
                                <span
                                  className={`text-[11px] font-bold ${
                                    info.status === 'Ready for clearance'
                                      ? 'text-stone-700 dark:text-stone-200'
                                      : info.status === 'Under review'
                                      ? 'text-blue-700 dark:text-blue-300'
                                      : 'text-amber-700 dark:text-amber-300'
                                  }`}
                                >
                                  · {info.status === 'Ready for clearance' ? 'Ready' : info.status === 'Under review' ? 'Under review' : `${info.progressPercent}% done`}
                                </span>
                              </div>
                              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                                {goat.breed || (goat.gender === 'Male' ? 'Buck' : 'Doe')} · Group {info.group} · <span className="font-mono tabular-nums">Day {info.daysElapsed}/30</span> · {info.penLocation}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {info.isAllCompleted ? (
                              <button
                                type="button"
                                onClick={() => handleOpenClearance(goat)}
                                className="min-h-[34px] px-3 py-1.5 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                              >
                                Review
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setSelectedTaskGoatId(goat.id)}
                                className="min-h-[34px] px-3 py-1.5 bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                              >
                                Action
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleMobileExpand(goat.id)}
                              aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
                              className="p-1.5 rounded-lg text-stone-500 hover:text-black dark:text-stone-400 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                            >
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="mt-2.5 pt-2.5 border-t border-dashed border-stone-200 dark:border-stone-800 space-y-2 text-xs">
                            <div className="grid grid-cols-2 gap-2.5 text-stone-600 dark:text-stone-300">
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Isolation Pen</span>
                                <span className="font-medium text-black dark:text-white inline-flex items-center gap-1 mt-0.5">
                                  <MapPin className="w-3 h-3 text-stone-400 shrink-0" />
                                  {info.penLocation}
                                </span>
                              </div>
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Routines</span>
                                <span className="font-mono font-bold text-black dark:text-white mt-0.5 block">
                                  {info.completedCount}/{info.totalCount} ({info.progressPercent}%)
                                </span>
                              </div>
                            </div>

                            <div className="w-full h-2 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  info.isAllCompleted
                                    ? 'bg-[#0F5A47]'
                                    : info.progressPercent < 50
                                    ? 'bg-amber-500'
                                    : 'bg-[#0F5A47]'
                                }`}
                                style={{ width: `${info.progressPercent}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="hidden lg:block overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
                  <table className="w-full text-left text-xs sm:text-sm border-collapse">
                    <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white">
                      <tr className="bg-[#0F6E56] text-white font-bold">
                        {canPerformBulkAction && (
                          <th className="py-3.5 pl-4 pr-2 w-10 text-white font-bold">
                            <button
                              type="button"
                              onClick={toggleSelectAllFiltered}
                              aria-label="Select all visible animals"
                              className="p-0.5 flex items-center justify-center cursor-pointer"
                            >
                              {allFilteredSelected ? (
                                <CheckSquare className="w-4 h-4 text-white" />
                              ) : (
                                <Square className="w-4 h-4 text-white/85" />
                              )}
                            </button>
                          </th>
                        )}
                        <th className="py-3.5 px-5 text-white font-bold">Animal</th>
                        <th className="py-3.5 px-5 text-white font-bold">Group</th>
                        <th className="py-3.5 px-5 text-white font-bold">Details</th>
                        <th className="py-3.5 px-5 text-white font-bold">Routines Progress</th>
                        <th className="py-3.5 px-5 text-white font-bold">Status</th>
                        <th className="py-3.5 px-5 text-right sm:text-left text-white font-bold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-[#131F1A] divide-white dark:divide-stone-800">
                      {filteredGoats.map((goat, rowIdx) => {
                        const info = getGoatQuarantineInfo(goat);
                        const isSelected = effectiveSelectedIds.includes(goat.id);
                        const photoSrc =
                          goat.photo_url ||
                          (goat.gender === 'Male'
                            ? 'https://images.unsplash.com/photo-1535083783855-76ae62b2914e?auto=format&fit=crop&w=160&q=80'
                            : 'https://images.unsplash.com/photo-1524024973431-2ad916746881?auto=format&fit=crop&w=160&q=80');

                        return (
                          <tr
                            key={goat.id}
                            className={`transition-colors ${
                              isSelected
                                ? 'bg-emerald-50/75 dark:bg-emerald-950/45'
                                : rowIdx % 2 === 1
                                ? 'bg-[#F4FBF8] dark:bg-[#101B16] hover:bg-stone-100/70 dark:hover:bg-stone-800/40'
                                : 'bg-white dark:bg-[#131F1A] hover:bg-stone-100/70 dark:hover:bg-stone-800/40'
                            }`}
                          >
                            {canPerformBulkAction && (
                              <td className="py-4 pl-4 pr-2 w-10">
                                <button
                                  type="button"
                                  onClick={() => toggleSelectGoat(goat.id)}
                                  aria-label={`Select ${goat.tag_number}`}
                                  className="p-0.5 flex items-center justify-center cursor-pointer"
                                >
                                  {isSelected ? (
                                    <CheckSquare className="w-4 h-4 text-[#0F4C3A] dark:text-emerald-400" />
                                  ) : (
                                    <Square className="w-4 h-4 text-stone-400 hover:text-stone-600" />
                                  )}
                                </button>
                              </td>
                            )}
                            {/* Column 1: Animal */}
                            <td className="py-4 px-5">
                              <div className="flex items-center gap-3">
                                <img
                                  src={photoSrc}
                                  alt={goat.tag_number}
                                  className="w-11 h-11 rounded-full object-cover border border-stone-200 dark:border-stone-700 shadow-2xs shrink-0"
                                  onError={e => {
                                    (e.target as HTMLElement).style.display = 'none';
                                  }}
                                />
                                <div>
                                  <span className="font-bold text-sm text-stone-900 dark:text-white block font-sans">
                                    {goat.tag_number}
                                  </span>
                                  <span className="text-xs text-stone-500 dark:text-stone-400 block font-normal">
                                    {goat.breed || (goat.gender === 'Male' ? 'Buck' : 'Doe')} · <span className="font-semibold text-stone-700 dark:text-stone-300">Group {info.group}</span>
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* Column 2: Animal Herd Group */}
                            <td className="py-4 px-5">
                              <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-black dark:bg-emerald-950/70 dark:text-white border border-white dark:border-stone-800 font-mono">
                                Group {info.group || goat.group || 'A'}
                              </span>
                            </td>

                            {/* Column 3: Details */}
                            <td className="py-4 px-5">
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5 text-xs text-stone-700 dark:text-stone-300 font-medium">
                                  <MapPin className="w-4 h-4 text-stone-500 dark:text-stone-400 shrink-0" />
                                  <span>{info.penLocation}</span>
                                </div>
                                <span className="text-[11px] text-stone-400 font-mono block pl-5">
                                  Day {info.daysElapsed} of 30 days
                                </span>
                              </div>
                            </td>

                            {/* Column 3: Routines Progress */}
                            <td className="py-4 px-5">
                              <div className="space-y-1.5 max-w-xs">
                                <div className="flex items-center gap-3">
                                  <div className="w-36 sm:w-48 h-2.5 bg-stone-200 dark:bg-stone-750 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all duration-300 ${
                                        info.isAllCompleted
                                          ? 'bg-[#0F5A47]'
                                          : info.progressPercent < 50
                                          ? 'bg-amber-500'
                                          : 'bg-[#0F5A47]'
                                      }`}
                                      style={{ width: `${info.progressPercent}%` }}
                                    />
                                  </div>
                                  <span className="text-xs font-bold text-stone-900 dark:text-white font-mono shrink-0">
                                    {info.progressPercent}%
                                  </span>
                                </div>
                                <span className="text-[11px] text-stone-500 dark:text-stone-400 block font-normal">
                                  {info.isAllCompleted
                                    ? 'All routines complete'
                                    : `${info.completedCount} of ${info.totalCount} routines complete`}
                                </span>
                              </div>
                            </td>

                            {/* Column 4: Status */}
                            <td className="py-4 px-5">
                              {info.status === 'Ready for clearance' ? (
                                <span className="inline-flex items-center px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold bg-emerald-100 text-black dark:bg-emerald-950/70 dark:text-white">
                                  Ready for clearance
                                </span>
                              ) : info.status === 'Under review' ? (
                                <span className="inline-flex items-center px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                                  Under review
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                                  In progress
                                </span>
                              )}
                            </td>

                            {/* Column 5: Actions */}
                            <td className="py-4 px-5 text-right sm:text-left">
                              {info.isAllCompleted ? (
                                <button
                                  type="button"
                                  id={`btn-review-clearance-${goat.id}`}
                                  onClick={() => handleOpenClearance(goat)}
                                  className="inline-flex items-center gap-1 px-4 py-2 bg-white dark:bg-stone-900 border border-white text-[#0F4C3A] dark:border-stone-800 dark:text-emerald-400 hover:bg-[#0F4C3A] hover:text-white text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
                                >
                                  <span>Review clearance</span>
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  id={`btn-view-tasks-${goat.id}`}
                                  onClick={() => setSelectedTaskGoatId(goat.id)}
                                  className="inline-flex items-center gap-1 px-4 py-2 bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
                                >
                                  <span>Action</span>
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* STATUS LEGEND */}
          <div className="flex flex-wrap items-center gap-6 text-xs text-stone-600 dark:text-stone-400 pt-2 px-1">
            <span className="font-bold text-stone-700 dark:text-stone-300">Status:</span>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
              <span>Ready for clearance</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span>In progress</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
              <span>Under review</span>
            </div>
          </div>
        </div>

      {/* ========================================================================= */}
      {/* 4. MODAL: QUARANTINE TASKS / ACTIVITIES DRAWER (30-DAY TIMELINE)          */}
      {/* ========================================================================= */}
      {selectedGoatForTasks && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in select-none">
          <div
            className="w-full max-w-xl bg-white dark:bg-stone-900 rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden flex flex-col max-h-[92vh]"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-[#0F4C3A] to-[#146B52] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center font-bold text-lg">
                  {selectedGoatForTasks.gender === 'Male' ? '♂' : '♀'}
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                    <span>30-Day Quarantine Protocol: {selectedGoatForTasks.tag_number.replace(/^#+/, '')}</span>
                    {selectedGoatForTasks.name && (
                      <span className="text-xs font-normal text-white/80">
                        (&ldquo;{selectedGoatForTasks.name}&rdquo;)
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-white/80">
                    {selectedGoatForTasks.breed} · Group {getGoatQuarantineInfo(selectedGoatForTasks).group} · {getGoatQuarantineInfo(selectedGoatForTasks).penLocation} · Day {getGoatQuarantineInfo(selectedGoatForTasks).daysElapsed} of 30
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTaskGoatId(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* Progress Summary Card */}
              {(() => {
                const info = getGoatQuarantineInfo(selectedGoatForTasks);
                return (
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 space-y-3">
                    <div className="flex items-center justify-between font-bold">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#0F4C3A] dark:text-emerald-400" />
                        <span className="text-stone-800 dark:text-stone-200">
                          30-Day Protocol Progress:
                        </span>
                      </div>
                      <span className="font-mono text-sm text-[#0F4C3A] dark:text-emerald-400">
                        {info.completedCount} of {info.totalCount} completed ({info.progressPercent}%)
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-3 bg-stone-200 dark:bg-stone-750 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          info.isAllCompleted
                            ? 'bg-[#0F4C3A]'
                            : info.progressPercent < 50
                            ? 'bg-amber-500'
                            : 'bg-[#0F4C3A]'
                        }`}
                        style={{ width: `${info.progressPercent}%` }}
                      />
                    </div>

                    {/* Explanatory Notice */}
                    {info.isAllCompleted ? (
                      <div className="p-2.5 rounded-xl bg-emerald-100/80 dark:bg-emerald-950/60 border border-white dark:border-stone-800 text-emerald-900 dark:text-emerald-200 text-xs flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          <strong>All 30-day activities performed!</strong> This animal is now authorized to be released into the general herd.
                        </span>
                      </div>
                    ) : (
                      <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>
                          <strong>Quarantine Active:</strong> Day {info.daysElapsed} of 30 · {info.completedCount} of {info.totalCount} routines completed.
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* List of 6 Interactive Activities Scheduled Across 30 Days */}
              <div className="space-y-2">
                <span className="font-bold text-stone-800 dark:text-stone-200 block text-xs">
                  Quarantine Activities Across 30 Days (Tap to check / uncheck):
                </span>
                {(() => {
                  const info = getGoatQuarantineInfo(selectedGoatForTasks);
                  const intakeDate = new Date(info.startDateStr);

                  return (
                    <div className="space-y-2">
                      {info.routines.map((routine) => {
                        const targetDate = new Date(intakeDate);
                        targetDate.setDate(targetDate.getDate() + routine.dayOffset);
                        const targetDateStr = targetDate.toISOString().split('T')[0];

                        return (
                          <div
                            key={routine.id}
                            onClick={() =>
                              handleToggleRoutine(
                                selectedGoatForTasks.id,
                                routine.id,
                                routine.completed
                              )
                            }
                            className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-all cursor-pointer ${
                              routine.completed
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-white dark:border-stone-800 text-emerald-950 dark:text-emerald-200'
                                : 'bg-white dark:bg-stone-850 border-stone-200 dark:border-stone-750 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              {routine.completed ? (
                                <CheckSquare className="w-5 h-5 text-emerald-600 shrink-0" />
                              ) : (
                                <Square className="w-5 h-5 text-stone-400 shrink-0" />
                              )}
                              <div>
                                <span
                                  className={`font-semibold block ${
                                    routine.completed
                                      ? 'line-through text-stone-500 dark:text-stone-400'
                                      : 'text-stone-900 dark:text-white'
                                  }`}
                                >
                                  {routine.name}
                                </span>
                                <span className="text-[11px] text-stone-500 dark:text-stone-400 font-mono">
                                  {routine.completed
                                    ? `Administered on ${routine.completed_date || targetDateStr} by ${
                                        routine.administered_by || currentUserName
                                      }`
                                    : `Scheduled: Day ${routine.dayOffset} of 30 (${targetDateStr})`}
                                </span>
                              </div>
                            </div>

                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded capitalize shrink-0 ${
                                routine.completed
                                  ? 'bg-emerald-200/80 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-200'
                                  : 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900'
                              }`}
                            >
                              {routine.completed ? 'Done' : `Day ${routine.dayOffset}`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Modal Footer: Move to Herd button (ONLY active when ALL activities complete) */}
            <div className="p-4 bg-stone-50 dark:bg-stone-850/80 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setSelectedTaskGoatId(null)}
                className="px-4 py-2 text-stone-600 dark:text-stone-400 hover:text-stone-900 font-semibold text-xs cursor-pointer"
              >
                Close
              </button>

              {(() => {
                const info = getGoatQuarantineInfo(selectedGoatForTasks);
                if (info.isAllCompleted) {
                  return (
                    <button
                      type="button"
                      id="btn-move-to-herd-active"
                      onClick={() => {
                        handleOpenClearance(selectedGoatForTasks);
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer animate-bounce"
                    >
                      <UserCheck className="w-4 h-4 text-white" />
                      <span>Review Clearance &amp; Move to Herd &rarr;</span>
                    </button>
                  );
                }
                return (
                  <button
                    type="button"
                    disabled
                    id="btn-move-to-herd-disabled"
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-stone-200 dark:bg-stone-800 text-stone-400 dark:text-stone-500 font-bold text-xs rounded-xl cursor-not-allowed opacity-60"
                    title="All 6 quarantine activities across the 30-day work must be completed to move animal to herd"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Move to Herd ({info.completedCount}/{info.totalCount} Complete)</span>
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. MODAL: HERD CLEARANCE & RE-INTEGRATION CONFIRMATION                     */}
      {/* ========================================================================= */}
      {selectedGoatForClearance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in select-none">
          <div
            className="w-full max-w-lg bg-white dark:bg-stone-900 rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden flex flex-col max-h-[92vh]"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-emerald-700 to-teal-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center font-bold">
                  <ShieldCheck className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    Herd Clearance Approval
                  </h3>
                  <p className="text-xs text-white/80">
                    Re-integrate Goat {selectedGoatForClearance.tag_number.replace(/^#+/, '')} into General Herd
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGoatForClearance(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleConfirmClearance} className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* Goat Identity Summary */}
              <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-white dark:border-stone-800 flex items-center justify-between">
                <div>
                  <span className="font-bold text-sm text-stone-900 dark:text-white block font-mono">
                    {selectedGoatForClearance.tag_number.replace(/^#+/, '')}
                    {selectedGoatForClearance.name && (
                      <span className="font-sans font-normal text-xs text-stone-600 dark:text-stone-300 ml-1.5">
                        (&ldquo;{selectedGoatForClearance.name}&rdquo;)
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] text-stone-500">
                    {selectedGoatForClearance.breed} · {selectedGoatForClearance.gender} · Completed 30-Day Protocol
                  </span>
                </div>
                <span className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[9px] sm:text-[11px] font-bold bg-emerald-600 text-white shadow-2xs">
                  All 6 Routines Verified
                </span>
              </div>

              {/* Destination Herd Group (Retained from Herd Registration) */}
              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Destination Herd Group
                </label>
                <div className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-white dark:border-stone-800">
                  <span className="px-3 py-1 rounded-lg bg-[#0F4C3A] text-white font-bold text-xs font-mono">
                    Group {selectedGoatForClearance.group || clearanceTargetGroup || 'A'}
                  </span>
                  <span className="text-xs text-stone-600 dark:text-stone-400">
                    Retained from animal registration
                  </span>
                </div>
              </div>

              {/* Destination Pen */}
              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Target Barn / General Pen *
                </label>
                <input
                  type="text"
                  required
                  value={clearanceTargetPen}
                  onChange={e => setClearanceTargetPen(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              {/* Attending Examiner */}
              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Attending Veterinary Examiner / Staff *
                </label>
                <input
                  type="text"
                  required
                  value={clearanceExaminer}
                  onChange={e => setClearanceExaminer(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              {/* Clearance Notes */}
              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Clinical Clearance Notes
                </label>
                <textarea
                  rows={2}
                  value={clearanceNotes}
                  onChange={e => setClearanceNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setSelectedGoatForClearance(null)}
                  className="px-4 py-2 rounded-xl text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800 font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingClearance}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <UserCheck className="w-4 h-4 text-white" />
                  <span>{isSubmittingClearance ? 'Releasing...' : 'Confirm Clearance & Move to Herd'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5B. MODAL: BULK QUARANTINE ROUTINES ACTION (OWNER & VET)                  */}
      {/* ========================================================================= */}
      {isBulkRoutineModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in select-none">
          <div
            className="w-full max-w-xl bg-white dark:bg-stone-900 rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden flex flex-col max-h-[92vh]"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-5 bg-gradient-to-r from-[#0F4C3A] to-[#146B52] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center">
                  <Layers className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    Bulk Quarantine Actions
                  </h3>
                  <p className="text-xs text-white/80">
                    {selectedGoatsList.length} {selectedGoatsList.length === 1 ? 'animal' : 'animals'} selected
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsBulkRoutineModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitBulkRoutines} className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* Selected Animals Chips */}
              <div className="flex flex-wrap gap-1.5">
                {selectedGoatsList.map(g => (
                  <span
                    key={g.id}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-white dark:border-stone-800 text-emerald-900 dark:text-emerald-200 font-bold font-mono text-[11px]"
                  >
                    <span>{g.tag_number.replace(/^#+/, '')}</span>
                    {selectedGoatsList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => toggleSelectGoat(g.id)}
                        className="text-emerald-700 hover:text-rose-600 cursor-pointer"
                        aria-label={`Remove ${g.tag_number}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>

              {/* Action Mode Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-stone-100 dark:bg-stone-800">
                <button
                  type="button"
                  onClick={() => setBulkActionCompleted(true)}
                  className={`py-2 rounded-lg font-bold transition-colors cursor-pointer ${
                    bulkActionCompleted
                      ? 'bg-[#0F4C3A] text-white shadow-2xs'
                      : 'text-stone-600 dark:text-stone-300'
                  }`}
                >
                  Mark Complete
                </button>
                <button
                  type="button"
                  onClick={() => setBulkActionCompleted(false)}
                  className={`py-2 rounded-lg font-bold transition-colors cursor-pointer ${
                    !bulkActionCompleted
                      ? 'bg-amber-600 text-white shadow-2xs'
                      : 'text-stone-600 dark:text-stone-300'
                  }`}
                >
                  Mark Pending
                </button>
              </div>

              {/* Routines Selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-800 dark:text-stone-200">
                    Select Routines ({bulkRoutineIds.length}/6)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setBulkRoutineIds(
                        bulkRoutineIds.length === DEFAULT_QUARANTINE_ROUTINES.length
                          ? []
                          : DEFAULT_QUARANTINE_ROUTINES.map(r => r.id)
                      )
                    }
                    className="text-xs font-bold text-[#0F4C3A] dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    {bulkRoutineIds.length === DEFAULT_QUARANTINE_ROUTINES.length ? 'Clear All' : 'Select All 6'}
                  </button>
                </div>

                <div className="space-y-2">
                  {DEFAULT_QUARANTINE_ROUTINES.map(routine => {
                    const checked = bulkRoutineIds.includes(routine.id);
                    return (
                      <div
                        key={routine.id}
                        onClick={() => toggleBulkRoutineId(routine.id)}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-all cursor-pointer ${
                          checked
                            ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-white dark:border-stone-800 text-emerald-950 dark:text-emerald-100'
                            : 'bg-white dark:bg-stone-850 border-stone-200 dark:border-stone-750 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          {checked ? (
                            <CheckSquare className="w-5 h-5 text-[#0F4C3A] dark:text-emerald-400 shrink-0" />
                          ) : (
                            <Square className="w-5 h-5 text-stone-400 shrink-0" />
                          )}
                          <span className="font-semibold">{routine.name}</span>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 shrink-0">
                          Day {routine.dayOffset}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Optional Notes */}
              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Clinical Notes (Optional)
                </label>
                <input
                  type="text"
                  value={bulkRoutineNotes}
                  onChange={e => setBulkRoutineNotes(e.target.value)}
                  placeholder="Batch ID, dosage, or remarks"
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsBulkRoutineModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800 font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingBulkRoutine || bulkRoutineIds.length === 0 || selectedGoatsList.length === 0}
                  className="px-5 py-2.5 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] disabled:opacity-50 text-white font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>
                    {isSubmittingBulkRoutine
                      ? 'Saving...'
                      : `Apply to ${selectedGoatsList.length} ${selectedGoatsList.length === 1 ? 'Animal' : 'Animals'}`}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5C. MODAL: BULK HERD CLEARANCE APPROVAL (OWNER & VET)                     */}
      {/* ========================================================================= */}
      {isBulkClearanceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in select-none">
          <div
            className="w-full max-w-lg bg-white dark:bg-stone-900 rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden flex flex-col max-h-[92vh]"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-5 bg-gradient-to-r from-emerald-700 to-teal-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    Bulk Herd Clearance
                  </h3>
                  <p className="text-xs text-white/80">
                    {readySelectedGoats.length} {readySelectedGoats.length === 1 ? 'animal' : 'animals'} ready for release
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsBulkClearanceModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmBulkClearance} className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {readySelectedGoats.map(g => (
                  <span
                    key={g.id}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-white dark:border-stone-800 text-emerald-900 dark:text-emerald-200 font-bold font-mono text-[11px]"
                  >
                    {g.tag_number.replace(/^#+/, '')} (Group {g.group || 'A'})
                  </span>
                ))}
              </div>

              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Target Barn / General Pen *
                </label>
                <input
                  type="text"
                  required
                  value={bulkClearancePen}
                  onChange={e => setBulkClearancePen(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Attending Veterinary Examiner / Staff *
                </label>
                <input
                  type="text"
                  required
                  value={bulkClearanceExaminer}
                  onChange={e => setBulkClearanceExaminer(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Clinical Clearance Notes
                </label>
                <textarea
                  rows={2}
                  value={bulkClearanceNotes}
                  onChange={e => setBulkClearanceNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsBulkClearanceModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800 font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingBulkClearance}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <UserCheck className="w-4 h-4 text-white" />
                  <span>
                    {isSubmittingBulkClearance
                      ? 'Releasing...'
                      : `Confirm Clearance (${readySelectedGoats.length})`}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. MODAL: QUICK QUARANTINE ACTION MODAL (+ ISOLATE ANIMAL)                */}
      {/* ========================================================================= */}
      <QuarantineActionModal
        isOpen={isIsolateModalOpen}
        onClose={() => {
          setIsIsolateModalOpen(false);
          setIsolateDefaultTag('');
        }}
        defaultGoatTag={isolateDefaultTag}
      />

      {/* WhatsApp-Style Floating Action Button for Vet Frontline */}
      {activeRole === 'Vet' && (
        <button
          type="button"
          id="btn-isolate-animal-fab"
          onClick={() => {
            setIsolateDefaultTag('');
            setIsIsolateModalOpen(true);
          }}
          aria-label="Isolate Animal"
          title="Isolate Animal"
          className="fixed bottom-20 right-4 sm:bottom-8 sm:right-8 z-40 w-11 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-[#25D366] hover:bg-[#20ba5a] active:scale-95 text-white flex items-center justify-center shadow-xl shadow-emerald-950/30 hover:shadow-2xl transition-all duration-150 cursor-pointer"
        >
          <Plus className="w-6 h-6 sm:w-8 sm:h-8 text-white stroke-[2.75]" />
        </button>
      )}
    </div>
  );
};
