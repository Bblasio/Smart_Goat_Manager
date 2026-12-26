import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import {
  GitMerge,
  Layers,
  Dna,
  Calendar,
  AlertTriangle,
  Activity,
  CheckCircle2,
  Baby,
  Trash2,
  X,
  Search,
  Check,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  AppView,
  GoatRecord,
  BreedingRecord,
  ConceptionStatus,
  MatingMethod,
} from '../types';
import { RecordKiddingModal } from '../components/RecordKiddingModal';
import { DoeFlushingBuckConditioning } from '../components/DoeFlushingBuckConditioning';
import { Pagination } from '../components/Pagination';
import { PeriodFilterControls } from '../components/DatePeriodFilterBar';
import { DateFilterState, createDefaultDateFilter, matchesDateFilter } from '../utils/dateFilter';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import { formatGoatAge, getGoatAgeInMonths } from '../utils/dateHelper';
import {
  isGoatKid,
  isBreedingEligible,
  normalizeGoatGroup,
  parseGoatGroup,
  getPermittedMatingGroups,
  getGroupBadgeStyle,
} from '../utils/breedingHelper';
import { exportBrandedSectionPDF } from '../utils/pdfExport';
import { downloadBrandedExcel } from '../utils/excelExport';
import { OwnerExportMenu } from '../components/OwnerExportMenu';

interface BreedPreset {
  name: string;
  defaultGestation: number;
}

const BREED_PRESETS: BreedPreset[] = [
  { name: 'Boer (Meat)', defaultGestation: 150 },
  { name: 'Galla / Boran', defaultGestation: 150 },
  { name: 'Saanen (Dairy)', defaultGestation: 151 },
  { name: 'Alpine (Dairy)', defaultGestation: 150 },
  { name: 'Toggenburg', defaultGestation: 151 },
  { name: 'Nubian / Anglo-Nubian', defaultGestation: 150 },
  { name: 'East African Dwarf / Pygmy', defaultGestation: 145 },
];

export type BreedingTab = 'pre_breeding' | 'mating_breeding' | 'pregnancy_kidding';

interface BreedingEstimatorViewProps {
  onNavigate?: (view: AppView, subTab?: string) => void;
  initialTab?: BreedingTab;
  initialGoatTag?: string;
  onBack?: () => void;
}

export const BreedingEstimatorView: React.FC<BreedingEstimatorViewProps> = ({ onNavigate, initialTab, initialGoatTag, onBack }) => {
  const {
    user,
    farmName,
    goats,
    breeding,
    kidGrowthRecords,
    addBreeding,
    updateBreeding,
    deleteBreeding,
    updateGoat,
    activeRole,
    doeFlushingRecords,
    buckConditioningRecords,
    deleteDoeFlushingRecord,
    updateBuckConditioningRecord,
  } = useFarm();
  const isOwner = activeRole === 'Owner';
  const isVetOrOwner = activeRole === 'Owner' || activeRole === 'Vet';
  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();
  const { confirmDelete } = useConfirmDialog();

  const resolveBreedingTab = (tab: any): BreedingTab => {
    if (typeof tab !== 'string') return 'pregnancy_kidding';
    const lower = tab.toLowerCase();
    if (lower === 'pregnancy_kidding' || lower === 'gestation' || lower === 'gestating' || lower === 'pregnancy') {
      return 'pregnancy_kidding';
    }
    if (lower === 'mating_breeding' || lower === 'mating' || lower === 'breeding') {
      return 'mating_breeding';
    }
    if (lower === 'pre_breeding' || lower === 'flushing') {
      return 'pre_breeding';
    }
    return 'pregnancy_kidding';
  };

  // Active Tab state driven by sidebar navigation
  const [activeBreedingTab, setActiveBreedingTab] = useState<BreedingTab>(() => resolveBreedingTab(initialTab));

  useEffect(() => {
    if (initialTab) {
      setActiveBreedingTab(resolveBreedingTab(initialTab));
    }
  }, [initialTab]);

  const pageDetails = useMemo(() => {
    switch (activeBreedingTab) {
      case 'pre_breeding':
        return {
          title: 'Pre-Breeding Preparation',
          description: 'Flushing does and conditioning bucks for reproductive readiness.',
        };
      case 'mating_breeding':
        return activeRole === 'Vet'
          ? {
              title: 'Ultrasound & Pregnancy Confirmation',
              description: 'Examine mated does and record pregnancy confirmation on the roster.',
            }
          : {
              title: 'Mating & Breeding',
              description: 'Record mating events and track conception cycles.',
            };
      case 'pregnancy_kidding':
      default:
        return {
          title: 'Pregnancy & Kidding',
          description: 'Monitor confirmed gestating does and delivery records.',
        };
    }
  }, [activeBreedingTab, activeRole]);

  // Map goats by uppercase tag for quick lookup
  const goatMap = useMemo(() => {
    const map = new Map<string, GoatRecord>();
    goats.forEach(g => {
      if (g.tag_number) {
        const raw = g.tag_number.trim().toUpperCase();
        const clean = raw.replace(/^#+/, '');
        map.set(raw, g);
        if (clean) map.set(clean, g);
      }
    });
    return map;
  }, [goats]);

  // Real database records
  const doeRecords = doeFlushingRecords || [];
  const buckRecords = buckConditioningRecords || [];

  // Active mated doe tags
  const matedDoeTags = useMemo(() => {
    return new Set(
      breeding
        .filter(b => b.status !== 'Delivered' && b.status !== 'Failed' && b.conception_status !== 'Failed')
        .map(b => (b.female_id || '').replace(/^#+/, '').trim().toUpperCase())
        .filter(Boolean)
    );
  }, [breeding]);

  // Active mated buck tags
  const matedBuckTags = useMemo(() => {
    return new Set(
      breeding
        .filter(b => b.status !== 'Delivered' && b.status !== 'Failed' && b.conception_status !== 'Failed')
        .map(b => (b.male_id || '').replace(/^#+/, '').trim().toUpperCase())
        .filter(Boolean)
    );
  }, [breeding]);

  // Set of Doe tags currently in flushing
  const flushingTags = useMemo(() => {
    return new Set(doeRecords.map(r => (r.doe_tag || '').replace(/^#+/, '').trim().toUpperCase()).filter(Boolean));
  }, [doeRecords]);

  // Set of Buck tags currently in conditioning
  const conditioningTags = useMemo(() => {
    return new Set(buckRecords.map(r => (r.buck_tag || '').replace(/^#+/, '').trim().toUpperCase()).filter(Boolean));
  }, [buckRecords]);

  // Does available for mating: strictly from pre-breeding flushing, excluding already mated does
  const availableDoes = useMemo(() => {
    const combinedDoes: GoatRecord[] = [];
    const seenTags = new Set<string>();

    // Strictly does enrolled in pre-breeding flushing
    doeRecords.forEach(r => {
      const tag = (r.doe_tag || '').replace(/^#+/, '').trim().toUpperCase();
      if (!tag || matedDoeTags.has(tag) || seenTags.has(tag)) return;
      seenTags.add(tag);
      const found = goatMap.get(tag);
      if (found) {
        combinedDoes.push(found);
      } else {
        combinedDoes.push({
          id: r.id || tag,
          tag_number: tag,
          name: '',
          breed: 'Boer',
          gender: 'Female' as const,
          group: r.group || 'A',
          status: 'Active' as const,
        } as GoatRecord);
      }
    });

    return combinedDoes;
  }, [doeRecords, matedDoeTags, goatMap]);

  // Bucks available for mating: strictly from pre-breeding conditioning
  const allConditionedBucks = useMemo(() => {
    const combinedBucks: GoatRecord[] = [];
    const seenTags = new Set<string>();

    // Strictly bucks enrolled in pre-breeding conditioning
    buckRecords.forEach(r => {
      const tag = r.buck_tag.trim().toUpperCase();
      if (!tag || seenTags.has(tag)) return;
      seenTags.add(tag);
      const found = goatMap.get(tag);
      if (found) {
        combinedBucks.push(found);
      } else {
        combinedBucks.push({
          id: r.id || tag,
          tag_number: tag,
          name: '',
          breed: 'Boer',
          gender: 'Male' as const,
          group: r.group || 'B',
          status: 'Active' as const,
        } as GoatRecord);
      }
    });

    return combinedBucks;
  }, [buckRecords, goatMap]);

  // Mating Form States (Strictly Zero Prepopulation)
  const [selectedDoeTag, setSelectedDoeTag] = useState<string>('');
  const [selectedSireTag, setSelectedSireTag] = useState<string>('');
  const [matingDate, setMatingDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [matingMethod, setMatingMethod] = useState<MatingMethod>('Natural');
  const [gestationDays, setGestationDays] = useState<number>(150);
  const [selectedBreedPreset, setSelectedBreedPreset] = useState<string>('Boer (Meat)');

  // Selected Doe and her registered group
  const selectedDoeGoat = selectedDoeTag ? goatMap.get(selectedDoeTag.trim().toUpperCase()) : null;
  const selectedDoeGroup = selectedDoeGoat?.group ? parseGoatGroup(selectedDoeGoat.group) : null;

  // Selected Sire and his registered group
  const selectedSireGoat = selectedSireTag ? goatMap.get(selectedSireTag.trim().toUpperCase()) : null;
  const selectedSireGroup = selectedSireGoat?.group ? parseGoatGroup(selectedSireGoat.group) : null;

  // Handle doe selection change and breed preset detection
  const handleDoeSelect = (doeTag: string) => {
    setSelectedDoeTag(doeTag);
    const doe = goatMap.get(doeTag.trim().toUpperCase());
    if (doe) {
      const preset = BREED_PRESETS.find(p => doe.breed.toLowerCase().includes(p.name.toLowerCase().split(' ')[0]));
      if (preset) {
        setSelectedBreedPreset(preset.name);
        setGestationDays(preset.defaultGestation);
      }
    }
  };

  const handleSireSelect = (sireTag: string) => {
    setSelectedSireTag(sireTag);
  };

  // Expected birth calculation
  const targetKiddingDateStr = useMemo(() => {
    const formatted = matingDate || new Date().toISOString().split('T')[0];
    const parts = formatted.split('-').map(Number);
    if (parts.length === 3) {
      const targetDate = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + (gestationDays || 150)));
      return targetDate.toISOString().split('T')[0];
    }
    return '';
  }, [matingDate, gestationDays]);

  // Log Mating to database
  const handleSaveToBreeding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoeTag || !selectedSireTag) return;

    const cleanDoe = selectedDoeTag.trim().toUpperCase();
    const cleanSire = selectedSireTag.trim().toUpperCase();


    const selectedDoe = goatMap.get(cleanDoe);
    if (selectedDoe && selectedDoe.dob) {
      const ageMonths = getGoatAgeInMonths(selectedDoe.dob);
      if (ageMonths !== null && ageMonths < 12) {
        showToast(`Doe ${cleanDoe} is only ${ageMonths} months old. Animals must be at least 12 months (1 year) old for breeding.`, 'error');
        return;
      }
    }
    if (selectedDoe && typeof selectedDoe.weight_kg === 'number' && selectedDoe.weight_kg < 25) {
      showToast(`Doe ${cleanDoe} weighs ${selectedDoe.weight_kg}kg. Minimum breeding weight for does is 25 kg.`, 'error');
      return;
    }

    const selectedSire = goatMap.get(cleanSire);
    if (selectedSire && selectedSire.dob) {
      const ageMonths = getGoatAgeInMonths(selectedSire.dob);
      if (ageMonths !== null && ageMonths < 12) {
        showToast(`Buck ${cleanSire} is only ${ageMonths} months old. Animals must be at least 12 months (1 year) old for breeding.`, 'error');
        return;
      }
    }
    if (selectedSire && typeof selectedSire.weight_kg === 'number' && selectedSire.weight_kg < 35) {
      showToast(`Buck ${cleanSire} weighs ${selectedSire.weight_kg}kg. Minimum breeding weight for bucks is 35 kg.`, 'error');
      return;
    }

    const doeBreed = selectedDoe?.breed || selectedBreedPreset.split(' ')[0];

    const recordPayload = {
      female_id: cleanDoe,
      male_id: cleanSire,
      mating_date: matingDate,
      expected_birth: targetKiddingDateStr,
      gestation_days: gestationDays,
      status: 'Active' as const,
      mating_method: matingMethod,
      breed: doeBreed,
      conception_status: 'Pending' as ConceptionStatus,
      sire_group: selectedSireGroup || undefined,
      dam_group: selectedDoeGroup || undefined,
    };

    await runWithLoading(
      async () => {
        await addBreeding(recordPayload);

        // Remove doe from pre-breeding preparation if enrolled (all matching records)
        const normalizedDoe = cleanDoe.replace(/^#+/, '');
        const matchingFlushings = doeRecords.filter(
          r => (r.doe_tag || '').replace(/^#+/, '').trim().toUpperCase() === normalizedDoe
        );
        for (const targetFlushing of matchingFlushings) {
          await deleteDoeFlushingRecord(targetFlushing.id).catch(() => {});
        }

        // Mark buck as Ready if currently conditioning (buck remains available to mate multiple does)
        const normalizedSire = cleanSire.replace(/^#+/, '');
        const targetCond = buckRecords.find(
          r => (r.buck_tag || '').replace(/^#+/, '').trim().toUpperCase() === normalizedSire
        );
        if (targetCond && targetCond.breeding_readiness !== 'Ready') {
          await updateBuckConditioningRecord(targetCond.id, { breeding_readiness: 'Ready' }).catch(() => {});
        }
      },
      `Logging mating: Sire #${cleanSire} x Dam #${cleanDoe}...`,
      'Synchronizing breeding record with database'
    );

    showToast(`Mating logged: #${cleanSire} × #${cleanDoe}. Expected: ${targetKiddingDateStr}`, 'success');
    setSelectedDoeTag('');
    setSelectedSireTag('');
  };

  // 1-Click Confirm Pregnancy from Mating & Breeding table
  const handleConfirmPregnancy = async (recordId: string, doeTag: string) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const cleanDam = (doeTag || '').trim().toUpperCase();

    await runWithLoading(
      async () => {
        await updateBreeding(recordId, {
          conception_status: 'Confirmed',
          confirmation_date: todayStr,
          status: 'Active',
        });

        const matchedGoat = goatMap.get(cleanDam);
        if (matchedGoat && matchedGoat.status === 'Active') {
          await updateGoat(matchedGoat.id, { status: 'Pregnant' });
        }
      },
      `Confirming pregnancy for Doe ${doeTag}...`,
      'Updating database record and dam reproductive status'
    );

    showToast(`Pregnancy confirmed for Doe ${doeTag}! Moved to Pregnancy & Kidding.`, 'success');
  };

  // Change conception status
  const handleUpdateConceptionStatus = async (recordId: string, newStatus: ConceptionStatus, doeTag: string) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const cleanDam = (doeTag || '').trim().toUpperCase();

    await runWithLoading(
      async () => {
        await updateBreeding(recordId, {
          conception_status: newStatus,
          confirmation_date: newStatus === 'Confirmed' ? todayStr : undefined,
        });

        if (newStatus === 'Confirmed') {
          const matchedGoat = goatMap.get(cleanDam);
          if (matchedGoat && matchedGoat.status === 'Active') {
            await updateGoat(matchedGoat.id, { status: 'Pregnant' });
          }
          showToast(`Pregnancy confirmed for Doe ${doeTag}!`, 'success');
        } else {
          const otherConfirmed = breeding.some(
            b => b.id !== recordId &&
                 b.female_id.trim().toUpperCase() === cleanDam &&
                 b.conception_status === 'Confirmed' &&
                 b.status !== 'Delivered' && b.status !== 'Failed'
          );
          if (!otherConfirmed) {
            const matchedGoat = goatMap.get(cleanDam);
            if (matchedGoat && matchedGoat.status === 'Pregnant') {
              await updateGoat(matchedGoat.id, { status: 'Active' });
            }
          }
          showToast(`Status updated to "${newStatus}" for Doe ${doeTag}.`, 'info');
        }
      },
      `Updating conception status...`,
      'Updating database record'
    );
  };

  // Delete mating record
  const handleDeleteMatingRecord = (recordId: string, doeTag: string) => {
    confirmDelete({
      title: 'Delete Mating Record?',
      itemName: `Mating: Doe #${doeTag}`,
      message: 'Are you sure you want to delete this record? This action cannot be undone.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      onConfirm: async () => {
        await runWithLoading(
          () => deleteBreeding(recordId),
          `Deleting mating record...`,
          'Removing record from database'
        );
        const cleanDam = (doeTag || '').trim().toUpperCase();
        const otherConfirmed = breeding.some(
          b => b.id !== recordId &&
               b.female_id.trim().toUpperCase() === cleanDam &&
               b.conception_status === 'Confirmed' &&
               b.status !== 'Delivered' && b.status !== 'Failed'
        );
        if (!otherConfirmed) {
          const matchedGoat = goatMap.get(cleanDam);
          if (matchedGoat && matchedGoat.status === 'Pregnant') {
            await updateGoat(matchedGoat.id, { status: 'Active' });
          }
        }
        showToast(`Mating record for Doe ${doeTag} deleted.`, 'info');
      },
    });
  };

  // Delete confirmed pregnancy record
  const handleDeleteConfirmedPregnancy = (record: BreedingRecord) => {
    confirmDelete({
      title: 'Delete Record?',
      itemName: `Pregnancy Record: Doe #${record.female_id}`,
      message: 'Are you sure you want to delete this record? This action cannot be undone.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      onConfirm: async () => {
        const cleanDam = (record.female_id || '').trim().toUpperCase();
        await runWithLoading(
          async () => {
            await deleteBreeding(record.id);
            const matchedGoat = goatMap.get(cleanDam);
            if (matchedGoat && matchedGoat.status === 'Pregnant') {
              await updateGoat(matchedGoat.id, { status: 'Active' });
            }
          },
          `Deleting record for Doe ${record.female_id}...`,
          'Removing pregnancy record and restoring active status'
        );
        showToast(`Record for Doe ${record.female_id} removed.`, 'success');
      },
    });
  };

  // Mated Records Table Filters
  const [matingTableFilter, setMatingTableFilter] = useState<'awaiting' | 'failed' | 'all'>('awaiting');
  const [matingSearchQuery, setMatingSearchQuery] = useState('');
  const [matingDateFilter, setMatingDateFilter] = useState<DateFilterState>(() => createDefaultDateFilter('all'));

  // Partitioned real records
  const pendingAndSuspectedMated = useMemo(() => {
    return breeding.filter(
      b =>
        b.status !== 'Delivered' &&
        b.status !== 'Failed' &&
        b.conception_status !== 'Confirmed' &&
        (b.conception_status === 'Pending' || b.conception_status === 'Suspected' || !b.conception_status)
    );
  }, [breeding]);

  const failedMated = useMemo(() => {
    return breeding.filter(b => b.conception_status === 'Failed' || b.status === 'Failed');
  }, [breeding]);

  const displayedMatedRecords = useMemo(() => {
    let list: BreedingRecord[] = [];
    if (matingTableFilter === 'awaiting') list = pendingAndSuspectedMated;
    else if (matingTableFilter === 'failed') list = failedMated;
    else list = pendingAndSuspectedMated.concat(failedMated);

    if (matingSearchQuery.trim() !== '') {
      const q = matingSearchQuery.toLowerCase();
      list = list.filter(
        b =>
          b.female_id.toLowerCase().includes(q) ||
          b.male_id.toLowerCase().includes(q) ||
          b.breed?.toLowerCase().includes(q) ||
          b.dam_group?.toLowerCase().includes(q) ||
          b.sire_group?.toLowerCase().includes(q)
      );
    }

    list = list.filter(b => matchesDateFilter(b.mating_date, matingDateFilter));

    return list;
  }, [matingTableFilter, pendingAndSuspectedMated, failedMated, matingSearchQuery, matingDateFilter]);

  // Mated pagination
  const [matedPage, setMatedPage] = useState<number>(1);
  const [matedPageSize, setMatedPageSize] = useState<number | 'all'>(12);
  const totalMatedPages = matedPageSize === 'all' ? 1 : Math.max(1, Math.ceil(displayedMatedRecords.length / matedPageSize));

  useEffect(() => {
    setMatedPage(1);
  }, [matingTableFilter, matingSearchQuery]);

  const paginatedMatedRecords = useMemo(() => {
    if (matedPageSize === 'all') return displayedMatedRecords;
    const start = (matedPage - 1) * matedPageSize;
    return displayedMatedRecords.slice(start, start + matedPageSize);
  }, [displayedMatedRecords, matedPage, matedPageSize]);

  // Real Confirmed Pregnancies only (Zero synthetic data)
  const confirmedPregnancies = useMemo(() => {
    return breeding.filter(b => b.conception_status === 'Confirmed' || b.status === 'Delivered');
  }, [breeding]);

  const activeConfirmedDoes = useMemo(() => {
    return confirmedPregnancies.filter(b => b.status === 'Active' || !b.status);
  }, [confirmedPregnancies]);

  const deliveredConfirmedRecords = useMemo(() => {
    return confirmedPregnancies.filter(b => b.status === 'Delivered');
  }, [confirmedPregnancies]);

  // Pregnancy View Filters
  const [pregnancyTabFilter, setPregnancyTabFilter] = useState<'active' | 'delivered'>('active');
  const [pregnancySearchQuery, setPregnancySearchQuery] = useState('');
  const [pregnancyDateFilter, setPregnancyDateFilter] = useState<DateFilterState>(() => createDefaultDateFilter('all'));

  const displayedPregnancyRecords = useMemo(() => {
    let list = pregnancyTabFilter === 'active' ? activeConfirmedDoes : deliveredConfirmedRecords;

    if (pregnancySearchQuery.trim() !== '') {
      const q = pregnancySearchQuery.toLowerCase();
      list = list.filter(
        b =>
          b.female_id.toLowerCase().includes(q) ||
          b.male_id.toLowerCase().includes(q) ||
          b.breed?.toLowerCase().includes(q)
      );
    }
    list = list.filter(b =>
      matchesDateFilter(
        pregnancyTabFilter === 'delivered' ? (b.actual_birth_date || b.mating_date) : b.mating_date,
        pregnancyDateFilter
      )
    );
    return list;
  }, [pregnancyTabFilter, activeConfirmedDoes, deliveredConfirmedRecords, pregnancySearchQuery, pregnancyDateFilter]);

  // Pregnancy pagination
  const [pregnancyPage, setPregnancyPage] = useState<number>(1);
  const [pregnancyPageSize, setPregnancyPageSize] = useState<number | 'all'>(12);
  const totalPregnancyPages = pregnancyPageSize === 'all' ? 1 : Math.max(1, Math.ceil(displayedPregnancyRecords.length / pregnancyPageSize));

  useEffect(() => {
    setPregnancyPage(1);
  }, [pregnancyTabFilter, pregnancySearchQuery]);

  const paginatedPregnancyRecords = useMemo(() => {
    if (pregnancyPageSize === 'all') return displayedPregnancyRecords;
    const start = (pregnancyPage - 1) * pregnancyPageSize;
    return displayedPregnancyRecords.slice(start, start + pregnancyPageSize);
  }, [displayedPregnancyRecords, pregnancyPage, pregnancyPageSize]);

  // Preselect or filter animal when navigated with initialGoatTag
  useEffect(() => {
    if (!initialGoatTag) return;
    const clean = initialGoatTag.replace(/^#+/, '').trim().toUpperCase();
    if (!clean) return;

    if (activeBreedingTab === 'mating_breeding') {
      const pendingMatch = pendingAndSuspectedMated.find(
        b =>
          (b.female_id || '').replace(/^#+/, '').trim().toUpperCase() === clean ||
          (b.male_id || '').replace(/^#+/, '').trim().toUpperCase() === clean
      );
      if (pendingMatch) {
        setMatingTableFilter('awaiting');
        setMatingSearchQuery(clean);
      } else {
        const matchedDoe = availableDoes.find(
          d => (d.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === clean
        );
        if (matchedDoe) {
          handleDoeSelect(matchedDoe.tag_number);
        } else {
          const matchedBuck = allConditionedBucks.find(
            b => (b.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === clean
          );
          if (matchedBuck) {
            handleSireSelect(matchedBuck.tag_number);
          } else {
            setMatingSearchQuery(clean);
          }
        }
      }
    } else if (activeBreedingTab === 'pregnancy_kidding') {
      setPregnancyTabFilter('active');
      setPregnancySearchQuery(clean);
    }
  }, [initialGoatTag, activeBreedingTab]);

  const [selectedBreedingForDelivery, setSelectedBreedingForDelivery] = useState<BreedingRecord | null>(null);
  const [selectedDeliveredRecord, setSelectedDeliveredRecord] = useState<BreedingRecord | null>(null);
  const [selectedMilestoneRecord, setSelectedMilestoneRecord] = useState<BreedingRecord | null>(null);
  const [expandedMatedIds, setExpandedMatedIds] = useState<Record<string, boolean>>({});
  const [expandedPregnancyIds, setExpandedPregnancyIds] = useState<Record<string, boolean>>({});

  return (
    <div className="w-full px-3.5 sm:px-5 lg:px-6 py-4 sm:py-6 space-y-6">
      {/* CLEAN HEADER WITHOUT TOP PILL BAR */}
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="p-2 rounded-xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 transition-colors shadow-2xs cursor-pointer shrink-0 inline-flex items-center justify-center"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-stone-900 dark:text-white tracking-tight">
            {pageDetails?.title || 'Pregnancy & Kidding'}
          </h2>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-0.5">
            {pageDetails?.description || 'Monitor confirmed gestating does and delivery records.'}
          </p>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SUB-MODULE 1: PRE-BREEDING PREPARATION & CONDITIONING                      */}
      {/* ========================================================================= */}
      {activeBreedingTab === 'pre_breeding' && (
        <DoeFlushingBuckConditioning
          goats={goats}
          doeRecords={doeRecords}
          buckRecords={buckRecords}
          matedDoeTags={matedDoeTags}
          matedBuckTags={matedBuckTags}
          initialGoatTag={initialGoatTag}
        />
      )}

      {/* ========================================================================= */}
      {/* SUB-MODULE 2: MATING & BREEDING                                            */}
      {/* ========================================================================= */}
      {activeBreedingTab === 'mating_breeding' && (
        <div className="space-y-6 w-full">
          {/* Section 1: Log Mating Event Form (Accessible across all user roles) */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 w-full">
            <div className="pb-3 border-b border-white dark:border-stone-800">
              <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-white flex items-center gap-2">
                <GitMerge className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <span>Log Mating Event</span>
              </h3>
            </div>

            <form onSubmit={handleSaveToBreeding} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Doe Selection */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                      Doe (Dam) *
                    </label>
                    {selectedDoeGroup && (
                      <span className={`px-2 py-0.5 rounded text-[11px] font-bold border ${getGroupBadgeStyle(selectedDoeGroup).badge}`}>
                        Group {selectedDoeGroup}
                      </span>
                    )}
                  </div>
                  <select
                    id="select-doe-tag"
                    value={selectedDoeTag}
                    onChange={e => handleDoeSelect(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-stone-400"
                  >
                    <option value="">
                      {availableDoes.length > 0 ? '-- Select Doe Tag (from Pre-Breeding) --' : '-- No does currently in Pre-Breeding --'}
                    </option>
                    {availableDoes.map(d => {
                      const grp = d.group ? ` • Group ${d.group}` : '';
                      return (
                        <option key={d.id} value={d.tag_number}>
                          {d.tag_number.replace(/^#+/, '')} — {d.breed}{grp}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* 2. Sire Selection */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                      Sire (Buck) *
                    </label>
                    {selectedSireGroup && (
                      <span className={`px-2 py-0.5 rounded text-[11px] font-bold border ${getGroupBadgeStyle(selectedSireGroup).badge}`}>
                        Group {selectedSireGroup}
                      </span>
                    )}
                  </div>
                  <select
                    id="select-sire-tag"
                    value={selectedSireTag}
                    onChange={e => handleSireSelect(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-stone-400"
                  >
                    <option value="">
                      {allConditionedBucks.length > 0 ? '-- Select Sire (Buck) Tag (from Pre-Breeding) --' : '-- No bucks currently in Pre-Breeding --'}
                    </option>
                    {allConditionedBucks.map(b => {
                      const grp = b.group ? ` • Group ${b.group}` : '';
                      return (
                        <option key={b.id} value={b.tag_number}>
                          {b.tag_number.replace(/^#+/, '')} — {b.breed}{grp}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* 3. Mating Date */}
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                    Mating Date *
                  </label>
                  <input
                    id="input-mating-date"
                    type="date"
                    value={matingDate}
                    onChange={e => setMatingDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>

                {/* 4. Mating Method */}
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                    Mating Method *
                  </label>
                  <select
                    value={matingMethod}
                    onChange={e => setMatingMethod(e.target.value as MatingMethod)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-xs bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400"
                  >
                    <option value="Natural">Natural (Pasture)</option>
                    <option value="Hand-mated">Hand-mated</option>
                    <option value="Pasture-mated">Pasture-mated</option>
                    <option value="Artificial Insemination">Artificial Insemination</option>
                  </select>
                </div>
              </div>

              {/* Gestation and Submit Action */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-stone-100 dark:border-stone-800">
                <div className="text-stone-600 dark:text-stone-300 text-xs">
                  Gestation: <strong className="text-stone-900 dark:text-white font-bold">{gestationDays}d</strong> ·
                  Expected Delivery: <strong className="text-emerald-700 dark:text-emerald-400 font-mono font-bold">{targetKiddingDateStr}</strong>
                </div>

                <button
                  id="btn-save-breeding-record"
                  type="submit"
                  disabled={!selectedDoeTag || !selectedSireTag}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0F6E56] hover:bg-[#0c5945] text-white text-xs font-bold rounded-xl transition-colors shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <GitMerge className="w-4 h-4" />
                  <span>Log Mating Record</span>
                </button>
              </div>
            </form>
          </div>

          {/* Section 2: Mated Animals Roster Table */}
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white dark:border-stone-800">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-white flex items-center gap-2">
                  <Layers className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <span>Mated Animals Roster</span>
                </h3>
              </div>

              {/* Search & Status Filters */}
              <div className="flex items-center gap-2 flex-wrap">
                <PeriodFilterControls
                  value={matingDateFilter}
                  onApply={setMatingDateFilter}
                  idPrefix="mating-period"
                />
                <div className="relative min-w-[140px]">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-emerald-600/70 dark:text-emerald-400" />
                  <input
                    type="text"
                    value={matingSearchQuery}
                    onChange={e => setMatingSearchQuery(e.target.value)}
                    placeholder="Search tag..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-emerald-50/40 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>

                <div className="flex items-center gap-1 bg-emerald-50/75 dark:bg-emerald-950/50 border border-white dark:border-stone-800 p-1 rounded-xl text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setMatingTableFilter('awaiting')}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      matingTableFilter === 'awaiting'
                        ? 'bg-emerald-600 text-white shadow-2xs font-bold'
                        : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    Awaiting ({pendingAndSuspectedMated.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatingTableFilter('failed')}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      matingTableFilter === 'failed'
                        ? 'bg-emerald-600 text-white shadow-2xs font-bold'
                        : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    Failed ({failedMated.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatingTableFilter('all')}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      matingTableFilter === 'all'
                        ? 'bg-emerald-600 text-white shadow-2xs font-bold'
                        : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    All
                  </button>
                </div>

                {isOwner && (
                  <OwnerExportMenu
                    compact
                    onExportPDF={async () => {
                      const list = displayedMatedRecords;
                      if (list.length === 0) {
                        showToast('No mating records match current filter.', 'info');
                        return;
                      }
                      const ok = await exportBrandedSectionPDF({
                        title: 'MATING & BREEDING ROSTER',
                        subtitle: `${list.length} mating event(s)`,
                        farmName: user?.farm_name || farmName || 'Lula Farm',
                        userEmail: user?.email || 'farmlula7@gmail.com',
                        farmLocation: user?.location || 'Sidindi, Kenya',
                        farmLogo: user?.logo_url,
                        filename: 'mating_breeding_roster',
                        sections: [
                          {
                            headers: ['NO', 'DAM TAG', 'DAM GRP', 'BREED', 'SIRE TAG', 'SIRE GRP', 'MATED DATE', 'EXPECTED DELIVERY', 'CONCEPTION STATUS'],
                            rows: list.map((b, i) => {
                              const dGoat = goatMap.get(b.female_id.trim().toUpperCase());
                              const sGoat = goatMap.get(b.male_id.trim().toUpperCase());
                              return [
                                i + 1,
                                b.female_id?.replace(/^#+/, '') || '—',
                                b.dam_group || dGoat?.group || '—',
                                dGoat?.breed || b.breed || '—',
                                b.male_id ? b.male_id.replace(/^#+/, '') : '—',
                                b.sire_group || sGoat?.group || '—',
                                b.mating_date || '—',
                                b.expected_birth || '—',
                                b.conception_status || 'Awaiting Ultrasound',
                              ];
                            }),
                            statusColumnIndexes: [8],
                          },
                        ],
                      });
                      if (ok) showToast(`Exported ${list.length} mating records to PDF.`, 'success');
                    }}
                    onExportExcel={async () => {
                      const list = displayedMatedRecords;
                      if (list.length === 0) {
                        showToast('No mating records match current filter.', 'info');
                        return;
                      }
                      const ok = await downloadBrandedExcel({
                        farmName: user?.farm_name || farmName || 'Lula Farm',
                        filename: 'mating_breeding_roster',
                        sheets: [
                          {
                            sheetName: 'Mated Roster',
                            title: 'Mating & Breeding Roster',
                            subtitle: `Filter: ${matingTableFilter} | Records: ${list.length}`,
                            columns: [
                              { header: 'No', width: 7, align: 'center' },
                              { header: 'Dam Tag', width: 15, align: 'left', bold: true },
                              { header: 'Dam Grp', width: 10, align: 'center' },
                              { header: 'Breed', width: 16, align: 'left' },
                              { header: 'Sire Tag', width: 15, align: 'left', bold: true },
                              { header: 'Sire Grp', width: 10, align: 'center' },
                              { header: 'Mated Date', width: 15, align: 'center' },
                              { header: 'Expected Delivery', width: 18, align: 'center' },
                              { header: 'Conception Status', width: 20, align: 'center', statusStyled: true },
                            ],
                            rows: list.map((b, i) => {
                              const dGoat = goatMap.get(b.female_id.trim().toUpperCase());
                              const sGoat = goatMap.get(b.male_id.trim().toUpperCase());
                              return [
                                i + 1,
                                b.female_id?.replace(/^#+/, '') || '—',
                                b.dam_group || dGoat?.group || '—',
                                dGoat?.breed || b.breed || '—',
                                b.male_id ? b.male_id.replace(/^#+/, '') : '—',
                                b.sire_group || sGoat?.group || '—',
                                b.mating_date || '—',
                                b.expected_birth || '—',
                                b.conception_status || 'Awaiting Ultrasound',
                              ];
                            }),
                          },
                        ],
                      });
                      if (ok) showToast(`Exported ${list.length} mating records to Excel (.xlsx).`, 'success');
                    }}
                  />
                )}
              </div>
            </div>

            {/* Mated Records Table */}
            {displayedMatedRecords.length === 0 ? (
              <div className="py-12 text-center rounded-xl border border-dashed border-stone-200 dark:border-stone-800 p-6 space-y-2">
                <GitMerge className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto" />
                <p className="text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-300">
                  No mating records found
                </p>
              </div>
            ) : (
              <>
                <div className="block lg:hidden rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#131F1A] divide-y divide-stone-100 dark:divide-stone-800/80 overflow-hidden">
                  {paginatedMatedRecords.map(b => {
                    const dGoat = goatMap.get(b.female_id.trim().toUpperCase());
                    const sGoat = goatMap.get(b.male_id.trim().toUpperCase());
                    const isExpanded = !!expandedMatedIds[b.id];
                    const statusText = b.conception_status === 'Pending' || !b.conception_status ? 'Awaiting Ultrasound' : b.conception_status;

                    return (
                      <div key={b.id} className="px-3.5 py-2.5 bg-white dark:bg-[#131F1A]">
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-sm text-black dark:text-white font-mono">
                                {b.female_id?.replace(/^#+/, '')}
                              </span>
                              <span
                                className={`text-[11px] font-bold ${
                                  b.conception_status === 'Failed'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : b.conception_status === 'Suspected'
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : 'text-stone-600 dark:text-stone-300'
                                }`}
                              >
                                · {statusText}
                              </span>
                            </div>
                            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              {dGoat?.breed || b.breed || 'Doe'} · Sire <span className="font-mono">{b.male_id ? b.male_id.replace(/^#+/, '') : '—'}</span> · Due <span className="font-mono tabular-nums">{b.expected_birth}</span>
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {isVetOrOwner && b.conception_status !== 'Confirmed' && (
                              <button
                                type="button"
                                id={`btn-confirm-preg-mob-${b.id}`}
                                onClick={() => handleConfirmPregnancy(b.id, b.female_id)}
                                className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-bold transition-colors cursor-pointer"
                              >
                                Confirm
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setExpandedMatedIds(prev => ({ ...prev, [b.id]: !prev[b.id] }))}
                              aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
                              className="p-1.5 rounded-lg text-stone-500 hover:text-black dark:text-stone-400 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                            >
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="mt-2.5 pt-2.5 border-t border-dashed border-stone-200 dark:border-stone-800 space-y-2.5 text-xs">
                            <div className="grid grid-cols-2 gap-2 text-stone-600 dark:text-stone-300">
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Sire (Buck)</span>
                                <span className="font-mono font-semibold text-black dark:text-white">{b.male_id ? b.male_id.replace(/^#+/, '') : '—'} ({sGoat?.breed || 'Sire'})</span>
                              </div>
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Mated Date</span>
                                <span className="font-mono font-semibold text-black dark:text-white">{b.mating_date}</span>
                              </div>
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Groups</span>
                                <span className="font-semibold text-black dark:text-white">♀ Grp {b.dam_group || dGoat?.group || '—'} × ♂ Grp {b.sire_group || sGoat?.group || '—'}</span>
                              </div>
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Expected Delivery</span>
                                <span className="font-mono font-bold text-black dark:text-white">{b.expected_birth}</span>
                              </div>
                            </div>

                            {(isVetOrOwner || isOwner) && (
                              <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                                {isVetOrOwner ? (
                                  <select
                                    value={b.conception_status || 'Pending'}
                                    onChange={e => handleUpdateConceptionStatus(b.id, e.target.value as ConceptionStatus, b.female_id)}
                                    className="px-2.5 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-xs font-semibold text-black dark:text-white"
                                  >
                                    <option value="Pending">Awaiting Ultrasound</option>
                                    <option value="Suspected">Suspected</option>
                                    <option value="Confirmed">Confirmed</option>
                                    <option value="Failed">Failed</option>
                                  </select>
                                ) : <div />}

                                {isOwner && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMatingRecord(b.id, b.female_id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold cursor-pointer"
                                    title="Delete record"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Delete</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="hidden lg:block overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto rounded-xl border border-white dark:border-stone-800">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold uppercase text-[10.5px]">
                      <tr>
                        <th className="py-2.5 px-3 text-white font-bold">Dam (Doe)</th>
                        <th className="py-2.5 px-3 text-white font-bold">Sire (Buck)</th>
                        <th className="py-2.5 px-3 text-white font-bold">Groups</th>
                        <th className="py-2.5 px-3 text-white font-bold">Mating Date</th>
                        <th className="py-2.5 px-3 text-white font-bold">Expected Delivery</th>
                        <th className="py-2.5 px-3 text-white font-bold">Conception Status</th>
                        <th className="py-2.5 px-3 text-right text-white font-bold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-[#131F1A] divide-white dark:divide-stone-800">
                      {paginatedMatedRecords.map((b, idx) => {
                        const dGoat = goatMap.get(b.female_id.trim().toUpperCase());
                        const sGoat = goatMap.get(b.male_id.trim().toUpperCase());

                        return (
                          <tr key={b.id} className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-stone-100/70 dark:hover:bg-stone-800/40 transition-colors`}>
                            <td className="py-2.5 px-3">
                              <div className="font-mono font-bold text-stone-900 dark:text-white">
                                {b.female_id}
                              </div>
                              <div className="text-[11px] text-stone-500">{dGoat?.breed || b.breed}</div>
                            </td>

                            <td className="py-2.5 px-3">
                              <div className="font-mono font-bold text-stone-900 dark:text-white">
                                {b.male_id}
                              </div>
                              <div className="text-[11px] text-stone-500">{sGoat?.breed || 'Sire'}</div>
                            </td>

                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[11px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50">
                                  ♀ Grp {b.dam_group || dGoat?.group || '—'}
                                </span>
                                <span className="text-stone-400">×</span>
                                <span className="inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[11px] font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50">
                                  ♂ Grp {b.sire_group || sGoat?.group || '—'}
                                </span>
                              </div>
                            </td>

                            <td className="py-2.5 px-3 font-mono text-stone-700 dark:text-stone-300">
                              {b.mating_date}
                            </td>

                            <td className="py-2.5 px-3 font-mono font-bold text-black dark:text-white">
                              {b.expected_birth}
                            </td>

                            <td className="py-2.5 px-3">
                              {isVetOrOwner ? (
                                <select
                                  value={b.conception_status || 'Pending'}
                                  onChange={e => handleUpdateConceptionStatus(b.id, e.target.value as ConceptionStatus, b.female_id)}
                                  className="px-2 py-1 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-semibold text-stone-900 dark:text-white"
                                >
                                  <option value="Pending">Pending (Awaiting Ultrasound)</option>
                                  <option value="Suspected">Suspected</option>
                                  <option value="Confirmed">Confirmed</option>
                                  <option value="Failed">Failed</option>
                                </select>
                              ) : (
                                <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                  b.conception_status === 'Confirmed'
                                    ? 'bg-emerald-100 text-black dark:bg-emerald-950/60 dark:text-white border border-white'
                                    : b.conception_status === 'Failed'
                                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300'
                                    : b.conception_status === 'Suspected'
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300'
                                    : 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300 border border-stone-200 dark:border-stone-700'
                                }`}>
                                  {b.conception_status === 'Pending' || !b.conception_status ? 'Awaiting Ultrasound' : b.conception_status}
                                </span>
                              )}
                            </td>

                            <td className="py-2.5 px-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {isVetOrOwner && b.conception_status !== 'Confirmed' && (
                                  <button
                                    type="button"
                                    id={`btn-confirm-preg-${b.id}`}
                                    onClick={() => handleConfirmPregnancy(b.id, b.female_id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-2xs transition-colors cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Confirm Pregnancy</span>
                                  </button>
                                )}
                                {isOwner && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMatingRecord(b.id, b.female_id)}
                                    className="p-1 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                    title="Delete record"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* Mated Pagination */}
            {displayedMatedRecords.length > 0 && (
              <Pagination
                currentPage={matedPage}
                totalPages={totalMatedPages}
                totalRecords={displayedMatedRecords.length}
                pageSize={matedPageSize}
                onPageChange={setMatedPage}
                onPageSizeChange={setMatedPageSize}
                pageSizeOptions={[6, 12, 24, 48, 'all']}
                itemName="mating records"
                className="mt-3"
              />
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-MODULE 3: PREGNANCY & KIDDING                                          */}
      {/* ========================================================================= */}
      {activeBreedingTab === 'pregnancy_kidding' && (
        <div className="space-y-6 w-full">
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 w-full">
            {/* Header Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white dark:border-stone-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPregnancyTabFilter('active')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    pregnancyTabFilter === 'active'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700'
                  }`}
                >
                  Active Pregnancies ({activeConfirmedDoes.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPregnancyTabFilter('delivered')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    pregnancyTabFilter === 'delivered'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700'
                  }`}
                >
                  Delivered Records ({deliveredConfirmedRecords.length})
                </button>
              </div>

              {/* Search & Owner Export */}
              <div className="flex items-center gap-2 flex-wrap">
                <PeriodFilterControls
                  value={pregnancyDateFilter}
                  onApply={setPregnancyDateFilter}
                  idPrefix="pregnancy-period"
                />
                <div className="relative min-w-[160px]">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-emerald-600/70 dark:text-emerald-400" />
                  <input
                    type="text"
                    value={pregnancySearchQuery}
                    onChange={e => setPregnancySearchQuery(e.target.value)}
                    placeholder="Search tag or breed..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-emerald-50/40 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
                {isOwner && (
                  <OwnerExportMenu
                    compact
                    onExportPDF={async () => {
                      const list = displayedPregnancyRecords;
                      if (list.length === 0) {
                        showToast('No pregnancy or kidding records match current filter.', 'info');
                        return;
                      }
                      const isDelivered = pregnancyTabFilter === 'delivered';
                      const ok = await exportBrandedSectionPDF({
                        title: isDelivered ? 'DELIVERED KIDDING RECORDS' : 'ACTIVE CONFIRMED PREGNANCIES',
                        subtitle: `${list.length} record(s)`,
                        farmName: user?.farm_name || farmName || 'Lula Farm',
                        userEmail: user?.email || 'farmlula7@gmail.com',
                        farmLocation: user?.location || 'Sidindi, Kenya',
                        farmLogo: user?.logo_url,
                        filename: isDelivered ? 'delivered_kidding_records' : 'active_pregnancies',
                        sections: [
                          {
                            headers: isDelivered
                              ? ['NO', 'DAM TAG', 'BREED', 'SIRE TAG', 'MATED DATE', 'KIDDING DATE', 'KIDS BORN', 'STATUS']
                              : ['NO', 'DAM TAG', 'BREED', 'SIRE TAG', 'MATED DATE', 'EXPECTED BIRTH', 'PROGRESS', 'STATUS'],
                            rows: list.map((b, i) => {
                              const dGoat = goatMap.get(b.female_id.trim().toUpperCase());
                              const gDays = b.gestation_days || 150;
                              const elapsed = Math.max(
                                0,
                                Math.floor((Date.now() - new Date(b.mating_date).getTime()) / 86400000)
                              );
                              const pct = Math.min(100, Math.max(0, Math.round((elapsed / gDays) * 100)));
                              const kidsCount = b.registered_kids?.length || b.kid_tags?.length || b.kids_born || 1;
                              return isDelivered
                                ? [
                                    i + 1,
                                    b.female_id?.replace(/^#+/, '') || '—',
                                    dGoat?.breed || b.breed || '—',
                                    b.male_id ? b.male_id.replace(/^#+/, '') : '—',
                                    b.mating_date || '—',
                                    b.actual_birth_date || b.expected_birth || '—',
                                    kidsCount,
                                    'Delivered',
                                  ]
                                : [
                                    i + 1,
                                    b.female_id?.replace(/^#+/, '') || '—',
                                    dGoat?.breed || b.breed || '—',
                                    b.male_id ? b.male_id.replace(/^#+/, '') : '—',
                                    b.mating_date || '—',
                                    b.expected_birth || '—',
                                    `Day ${elapsed}/${gDays} (${pct}%)`,
                                    b.status || 'Pregnant',
                                  ];
                            }),
                            statusColumnIndexes: [7],
                          },
                        ],
                      });
                      if (ok) showToast(`Exported ${list.length} records to PDF.`, 'success');
                    }}
                    onExportExcel={async () => {
                      const list = displayedPregnancyRecords;
                      if (list.length === 0) {
                        showToast('No pregnancy or kidding records match current filter.', 'info');
                        return;
                      }
                      const isDelivered = pregnancyTabFilter === 'delivered';
                      const ok = await downloadBrandedExcel({
                        farmName: user?.farm_name || farmName || 'Lula Farm',
                        filename: isDelivered ? 'delivered_kidding_records' : 'active_pregnancies',
                        sheets: [
                          {
                            sheetName: isDelivered ? 'Delivered Records' : 'Active Pregnancies',
                            title: isDelivered ? 'Delivered Kidding Records' : 'Active Confirmed Pregnancies',
                            subtitle: `Records: ${list.length}`,
                            columns: isDelivered
                              ? [
                                  { header: 'No', width: 7, align: 'center' },
                                  { header: 'Dam Tag', width: 15, align: 'left', bold: true },
                                  { header: 'Breed', width: 16, align: 'left' },
                                  { header: 'Sire Tag', width: 15, align: 'left' },
                                  { header: 'Mated Date', width: 15, align: 'center' },
                                  { header: 'Kidding Date', width: 16, align: 'center' },
                                  { header: 'Kids Born', width: 12, align: 'center' },
                                  { header: 'Status', width: 14, align: 'center', statusStyled: true },
                                ]
                              : [
                                  { header: 'No', width: 7, align: 'center' },
                                  { header: 'Dam Tag', width: 15, align: 'left', bold: true },
                                  { header: 'Breed', width: 16, align: 'left' },
                                  { header: 'Sire Tag', width: 15, align: 'left' },
                                  { header: 'Mated Date', width: 15, align: 'center' },
                                  { header: 'Expected Birth', width: 16, align: 'center' },
                                  { header: 'Gestation Progress', width: 20, align: 'center' },
                                  { header: 'Status', width: 14, align: 'center', statusStyled: true },
                                ],
                            rows: list.map((b, i) => {
                              const dGoat = goatMap.get(b.female_id.trim().toUpperCase());
                              const gDays = b.gestation_days || 150;
                              const elapsed = Math.max(
                                0,
                                Math.floor((Date.now() - new Date(b.mating_date).getTime()) / 86400000)
                              );
                              const pct = Math.min(100, Math.max(0, Math.round((elapsed / gDays) * 100)));
                              const kidsCount = b.registered_kids?.length || b.kid_tags?.length || b.kids_born || 1;
                              return isDelivered
                                ? [
                                    i + 1,
                                    b.female_id?.replace(/^#+/, '') || '—',
                                    dGoat?.breed || b.breed || '—',
                                    b.male_id ? b.male_id.replace(/^#+/, '') : '—',
                                    b.mating_date || '—',
                                    b.actual_birth_date || b.expected_birth || '—',
                                    kidsCount,
                                    'Delivered',
                                  ]
                                : [
                                    i + 1,
                                    b.female_id?.replace(/^#+/, '') || '—',
                                    dGoat?.breed || b.breed || '—',
                                    b.male_id ? b.male_id.replace(/^#+/, '') : '—',
                                    b.mating_date || '—',
                                    b.expected_birth || '—',
                                    `Day ${elapsed}/${gDays} (${pct}%)`,
                                    b.status || 'Pregnant',
                                  ];
                            }),
                          },
                        ],
                      });
                      if (ok) showToast(`Exported ${list.length} records to Excel (.xlsx).`, 'success');
                    }}
                  />
                )}
              </div>
            </div>

            {/* List / Cards */}
            {displayedPregnancyRecords.length === 0 ? (
              <div className="py-14 text-center rounded-xl border border-dashed border-stone-200 dark:border-stone-800 p-6 space-y-2">
                <Baby className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto" />
                <p className="text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-300">
                  {pregnancyTabFilter === 'active'
                    ? 'No active confirmed pregnancies in database'
                    : 'No delivered kidding records in database'}
                </p>
              </div>
            ) : (
              <>
                <div className="block lg:hidden rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#131F1A] divide-y divide-stone-100 dark:divide-stone-800/80 overflow-hidden">
                  {paginatedPregnancyRecords.map(b => {
                    const dGoat = goatMap.get(b.female_id.trim().toUpperCase());
                    const sGoat = goatMap.get(b.male_id.trim().toUpperCase());
                    const cDate = new Date(b.mating_date);
                    const gDays = b.gestation_days || 150;
                    const tMid = new Date();
                    tMid.setHours(0, 0, 0, 0);
                    const cMid = new Date(cDate);
                    cMid.setHours(0, 0, 0, 0);
                    const elapsed = Math.max(0, Math.floor((tMid.getTime() - cMid.getTime()) / 86400000));
                    const percent = Math.min(100, Math.max(0, Math.round((elapsed / gDays) * 100)));
                    const daysLeft = Math.max(0, gDays - elapsed);
                    const isExpanded = !!expandedPregnancyIds[b.id];

                    return (
                      <div key={b.id} className="px-3.5 py-2.5 bg-white dark:bg-[#131F1A]">
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-sm text-black dark:text-white font-mono">
                                {b.female_id?.replace(/^#+/, '')}
                              </span>
                              <span className={`text-[11px] font-bold ${b.status === 'Delivered' ? 'text-stone-600 dark:text-stone-300' : 'text-amber-700 dark:text-amber-300'}`}>
                                · {b.status === 'Delivered' ? 'Delivered' : `${daysLeft}d left`}
                              </span>
                            </div>
                            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              {dGoat?.breed || b.breed} · Sire <span className="font-mono">{b.male_id ? b.male_id.replace(/^#+/, '') : '—'}</span> · Due <span className="font-mono tabular-nums">{b.expected_birth}</span>
                              {b.status === 'Delivered' ? ` · ${b.registered_kids?.length || b.kid_tags?.length || b.kids_born || 1} kids` : ` · Day ${elapsed}/${gDays}`}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {b.status !== 'Delivered' ? (
                              <button
                                type="button"
                                onClick={() => setSelectedBreedingForDelivery(b)}
                                className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#0F6E56] hover:bg-[#085041] text-white text-xs font-bold transition-colors cursor-pointer"
                              >
                                Kidding
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setSelectedDeliveredRecord(b)}
                                className="min-h-[34px] px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-black dark:text-white text-xs font-bold cursor-pointer"
                              >
                                Details
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setExpandedPregnancyIds(prev => ({ ...prev, [b.id]: !prev[b.id] }))}
                              aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
                              className="p-1.5 rounded-lg text-stone-500 hover:text-black dark:text-stone-400 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                            >
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="mt-2.5 pt-2.5 border-t border-dashed border-stone-200 dark:border-stone-800 space-y-2.5 text-xs">
                            <div className="grid grid-cols-2 gap-2 text-stone-600 dark:text-stone-300">
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Groups</span>
                                <span className="font-semibold text-black dark:text-white">♀ Grp {b.dam_group || dGoat?.group || '—'} × ♂ Grp {b.sire_group || sGoat?.group || '—'}</span>
                              </div>
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Mated Date</span>
                                <span className="font-mono font-semibold text-black dark:text-white">{b.mating_date}</span>
                              </div>
                            </div>

                            {b.status !== 'Delivered' && (
                              <div className="space-y-1">
                                <div className="flex items-center justify-between font-mono text-[11px] font-bold">
                                  <span>Day {elapsed} of {gDays}d</span>
                                  <span>{percent}%</span>
                                </div>
                                <div className="w-full bg-stone-200 dark:bg-stone-700 rounded-full h-1.5 overflow-hidden">
                                  <div className="bg-[#0F6E56] h-full rounded-full transition-all" style={{ width: `${percent}%` }} />
                                </div>
                              </div>
                            )}

                            {b.status === 'Delivered' && (b.registered_kids || []).length > 0 && (
                              <div className="flex items-center gap-1 flex-wrap">
                                {(b.registered_kids || []).map((k, kIdx) => (
                                  <span key={kIdx} className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 font-mono text-[11px] font-bold text-black dark:text-white">
                                    {k.tag} {k.gender === 'Male' ? '♂' : '♀'} {k.birthWeight ? `(${k.birthWeight}kg)` : ''}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                              {b.status !== 'Delivered' ? (
                                <button
                                  type="button"
                                  onClick={() => setSelectedMilestoneRecord(b)}
                                  className="px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 text-black dark:text-white text-xs font-semibold cursor-pointer"
                                >
                                  Milestones
                                </button>
                              ) : <div />}

                              {isOwner && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteConfirmedPregnancy(b)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="hidden lg:grid lg:grid-cols-3 gap-4">
                  {paginatedPregnancyRecords.map(b => {
                    const dGoat = goatMap.get(b.female_id.trim().toUpperCase());
                    const sGoat = goatMap.get(b.male_id.trim().toUpperCase());

                    const cDate = new Date(b.mating_date);
                    const gDays = b.gestation_days || 150;
                    const tMid = new Date();
                    tMid.setHours(0, 0, 0, 0);
                    const cMid = new Date(cDate);
                    cMid.setHours(0, 0, 0, 0);
                    const elapsed = Math.max(0, Math.floor((tMid.getTime() - cMid.getTime()) / 86400000));
                    const percent = Math.min(100, Math.max(0, Math.round((elapsed / gDays) * 100)));
                    const daysLeft = Math.max(0, gDays - elapsed);

                    return (
                      <div
                        key={b.id}
                        className="rounded-2xl border border-white dark:border-stone-800 bg-white dark:bg-[#131F1A] p-4 space-y-3.5 shadow-2xs hover:border-stone-400 dark:hover:border-stone-600 transition-all flex flex-col justify-between"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono font-bold text-base text-stone-900 dark:text-white">
                                  {b.female_id}
                                </span>
                                <span className="text-xs text-stone-500">· {dGoat?.breed || b.breed}</span>
                              </div>
                              <div className="text-xs text-stone-500 mt-0.5">
                                Sire: {b.male_id ? b.male_id.replace(/^#+/, '') : 'Sire'} ({sGoat?.breed || 'Sire'})
                              </div>
                              <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 font-bold text-[10.5px] border border-amber-200 dark:border-amber-800/50">
                                  ♀ Grp {b.dam_group || dGoat?.group || '—'}
                                </span>
                                <span className="text-stone-400 text-xs">×</span>
                                <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/30 text-blue-800 dark:text-blue-300 font-bold text-[10.5px] border border-blue-200 dark:border-blue-800/50">
                                  ♂ Grp {b.sire_group || sGoat?.group || '—'}
                                </span>
                              </div>
                            </div>

                            {isOwner && (
                              <button
                                type="button"
                                onClick={() => handleDeleteConfirmedPregnancy(b)}
                                className="p-1 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                title="Delete record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          <div className="p-3 bg-emerald-50/45 dark:bg-emerald-950/30 rounded-xl border border-white dark:border-stone-800 space-y-2 text-xs">
                            <div className="flex items-center justify-between text-stone-600 dark:text-stone-300">
                              <span>Mated: <strong className="font-mono text-stone-900 dark:text-white">{b.mating_date}</strong></span>
                              <span>Due: <strong className="font-mono text-black dark:text-white">{b.expected_birth}</strong></span>
                            </div>

                            {b.status !== 'Delivered' && (
                              <div className="space-y-1">
                                <div className="flex items-center justify-between font-mono text-[11px] font-bold">
                                  <span>Day {elapsed} of {gDays}d</span>
                                  <span className="text-black dark:text-white">{daysLeft}d left</span>
                                </div>
                                <div className="w-full bg-stone-200 dark:bg-stone-700 rounded-full h-1.5 overflow-hidden">
                                  <div className="bg-emerald-600 h-full rounded-full transition-all" style={{ width: `${percent}%` }} />
                                </div>
                              </div>
                            )}
                          </div>

                          {b.status === 'Delivered' && (
                            <div className="p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-white dark:border-stone-800 space-y-1.5 text-xs">
                              <div className="flex items-center justify-between font-bold text-black dark:text-white">
                                <span>Delivered Kids</span>
                                <span className="font-mono font-bold text-xs">{b.registered_kids?.length || b.kid_tags?.length || b.kids_born || 1} Head</span>
                              </div>
                              <div className="flex items-center gap-1 flex-wrap">
                                {(b.registered_kids || []).map((k, kIdx) => (
                                  <span key={kIdx} className="px-2 py-0.5 rounded-md bg-white dark:bg-stone-800 font-mono text-[11px] font-bold border border-white dark:border-stone-800 text-stone-900 dark:text-white">
                                    {k.tag} {k.gender === 'Male' ? '♂' : '♀'} {k.birthWeight ? `(${k.birthWeight}kg)` : ''}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="pt-2 flex items-center justify-between gap-2 border-t border-stone-100 dark:border-stone-800">
                          {b.status !== 'Delivered' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setSelectedBreedingForDelivery(b)}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F6E56] hover:bg-[#0c5945] text-white text-xs font-bold transition-colors shadow-2xs cursor-pointer"
                              >
                                <Baby className="w-3.5 h-3.5" />
                                <span>Record Kidding</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedMilestoneRecord(b)}
                                className="px-2.5 py-2 rounded-xl bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700 text-xs font-medium cursor-pointer"
                              >
                                Milestones
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSelectedDeliveredRecord(b)}
                              className="w-full inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700 text-xs font-bold cursor-pointer"
                            >
                              <span>View Delivered Details</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Pregnancy Pagination */}
            {displayedPregnancyRecords.length > 0 && (
              <Pagination
                currentPage={pregnancyPage}
                totalPages={totalPregnancyPages}
                totalRecords={displayedPregnancyRecords.length}
                pageSize={pregnancyPageSize}
                onPageChange={setPregnancyPage}
                onPageSizeChange={setPregnancyPageSize}
                pageSizeOptions={[6, 12, 24, 48, 'all']}
                itemName="records"
                className="mt-3"
              />
            )}
          </div>
        </div>
      )}

      {/* Pregnancy Milestones Modal */}
      {selectedMilestoneRecord && (() => {
        const b = selectedMilestoneRecord;
        const cDate = new Date(b.mating_date);
        const gDays = b.gestation_days || 150;
        const tMid = new Date();
        tMid.setHours(0, 0, 0, 0);
        const cMid = new Date(cDate);
        cMid.setHours(0, 0, 0, 0);
        const elapsed = Math.max(0, Math.floor((tMid.getTime() - cMid.getTime()) / 86400000));
        const pct = Math.min(100, Math.round((elapsed / gDays) * 100));

        const milestonesList = [
          { day: 35, title: 'Ultrasound Check', date: new Date(cDate.getTime() + 35 * 86400000) },
          { day: 100, title: 'Energy Nutrition', date: new Date(cDate.getTime() + 100 * 86400000) },
          { day: 120, title: 'CD/T Vaccine Booster', date: new Date(cDate.getTime() + 120 * 86400000) },
          { day: 135, title: 'Maternity Stall Setup', date: new Date(cDate.getTime() + 135 * 86400000) },
          { day: 145, title: 'Parturition Watch', date: new Date(cDate.getTime() + 145 * 86400000) },
        ];

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-in fade-in">
            <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl w-full max-w-md p-5 shadow-xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white dark:border-stone-800">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-600" />
                  <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                    Milestones: Doe {b.female_id}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMilestoneRecord(null)}
                  className="p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700/80 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-stone-700 dark:text-stone-300">Day {elapsed} of {gDays}d</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-mono">{pct}%</span>
                </div>
                <div className="w-full bg-stone-200 dark:bg-stone-700 rounded-full h-1.5 overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full transition-all" style={{ width: `${pct}%` }} />
                </div>
              </div>

              <div className="divide-y divide-stone-100 dark:divide-stone-800 max-h-60 overflow-y-auto">
                {milestonesList.map((m, idx) => {
                  const isPassed = elapsed >= m.day;
                  return (
                    <div key={idx} className="py-2 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                          isPassed ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-100 dark:bg-stone-800 text-stone-400'
                        }`}>
                          {isPassed ? <Check className="w-3 h-3 text-emerald-600" /> : m.day}
                        </span>
                        <span className="font-semibold text-stone-800 dark:text-stone-200">{m.title}</span>
                      </div>
                      <span className="font-mono text-[10.5px] text-stone-400">
                        {m.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedMilestoneRecord(null)}
                  className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-800 dark:text-stone-200 text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Delivery & Newborn Kids Details Modal */}
      {selectedDeliveredRecord && (() => {
        const b = selectedDeliveredRecord;
        const kidsList = b.registered_kids || [];

        return (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white dark:bg-[#131F1A] w-full max-w-lg rounded-2xl border border-white dark:border-stone-800 shadow-2xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white dark:border-stone-800">
                <div className="flex items-center gap-2">
                  <Baby className="w-4 h-4 text-emerald-600" />
                  <h3 className="text-base font-bold text-stone-900 dark:text-white">
                    Delivery Details: {b.female_id?.replace(/^#+/, '')} × {b.male_id ? b.male_id.replace(/^#+/, '') : 'Sire'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDeliveredRecord(null)}
                  className="p-1 rounded-lg text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700">
                  <span className="text-stone-400 text-[10px] uppercase font-bold">Birth Date</span>
                  <div className="font-mono font-bold text-sm text-stone-900 dark:text-white mt-0.5">
                    {b.actual_birth_date || b.delivered_date || '—'}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700">
                  <span className="text-stone-400 text-[10px] uppercase font-bold">Kids Delivered</span>
                  <div className="font-mono font-bold text-sm text-stone-900 dark:text-white mt-0.5">
                    {kidsList.length > 0 ? kidsList.length : (b.kids_born || 1)} Head
                  </div>
                </div>
              </div>

              {/* Registered Kids List */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-stone-800 dark:text-stone-200 uppercase tracking-wider">
                  Delivered Kids ({kidsList.length})
                </span>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {kidsList.map((kid, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm text-stone-900 dark:text-white">{kid.tag}</span>
                        <span className={`px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold ${
                          kid.gender === 'Male' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        }`}>
                          {kid.gender === 'Male' ? '♂ Buck' : '♀ Doe'}
                        </span>
                      </div>
                      <span className="font-mono font-semibold text-stone-600 dark:text-stone-300">{kid.birthWeight} kg</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedDeliveredRecord(null)}
                  className="px-4 py-2 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Kidding & Newborn Registration Modal */}
      <RecordKiddingModal
        isOpen={!!selectedBreedingForDelivery}
        onClose={() => setSelectedBreedingForDelivery(null)}
        breedingRecord={selectedBreedingForDelivery}
        onSuccess={({ damTag }) => {
          setSelectedBreedingForDelivery(null);
          showToast(`Birth registered for ${damTag}. Dam restored to Active in herd.`, 'success');
        }}
      />
    </div>
  );
};
