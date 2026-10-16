import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import {
  Calendar,
  Sparkles,
  Heart,
  Activity,
  Clock,
  CheckCircle2,
  Baby,
  Info,
  Plus,
  Lock,
  Check,
  Trash2,
  Edit2,
  X,
  Search,
  LayoutGrid,
  List
} from 'lucide-react';
import {
  AppView,
  GoatRecord,
  HealthRecord,
  BreedingRecord,
  DoeFlushingRecord,
  BuckConditioningRecord,
  ConceptionStatus,
  MatingMethod
} from '../types';
import { RecordKiddingModal } from '../components/RecordKiddingModal';
import { DoeFlushingBuckConditioning } from '../components/DoeFlushingBuckConditioning';
import { Pagination } from '../components/Pagination';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import {
  formatGoatAge,
} from '../utils/dateHelper';
import {
  isGoatKid,
  isBreedingEligible,
  formatGoatAgeShort,
  MIN_BREEDING_AGE_MONTHS,
  MIN_BREEDING_AGE_DAYS,
  MIN_DOE_BREEDING_AGE_MONTHS,
  MIN_BUCK_BREEDING_AGE_MONTHS,
  checkGroupMatingCompatibility,
  getCompatibleMatingGroup,
} from '../utils/breedingHelper';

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
}

export const BreedingEstimatorView: React.FC<BreedingEstimatorViewProps> = ({ onNavigate, initialTab }) => {
  const {
    user,
    goats,
    breeding,
    health,
    kidGrowthRecords,
    addBreeding,
    updateBreeding,
    deleteBreeding,
    updateGoat,
    addHealth,
    activeRole,
    doeFlushingRecords,
    buckConditioningRecords,
    deleteDoeFlushingRecord,
    updateBuckConditioningRecord,
  } = useFarm();
  const isOwner = activeRole === 'Owner';
  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();
  const { confirmDelete } = useConfirmDialog();

  // Map goats by uppercase tag for quick lookup
  const goatMap = useMemo(() => {
    const map = new Map<string, GoatRecord>();
    goats.forEach(g => {
      if (g.tag_number) map.set(g.tag_number.trim().toUpperCase(), g);
    });
    return map;
  }, [goats]);

  // Tab 1: Synchronized Doe Flushing & Buck Conditioning records connected directly to database
  const doeRecords = doeFlushingRecords || [];
  const buckRecords = buckConditioningRecords || [];

  // Set of does currently on active mating roster (not delivered, and not failed)
  const matedDoeTags = useMemo(() => {
    return new Set(
      breeding
        .filter(b => b.status !== 'Delivered' && b.conception_status !== 'Failed')
        .map(b => b.female_id.trim().toUpperCase())
    );
  }, [breeding]);

  // Set of bucks currently on active mating roster (not delivered, and not failed)
  const matedBuckTags = useMemo(() => {
    return new Set(
      breeding
        .filter(b => b.status !== 'Delivered' && b.conception_status !== 'Failed')
        .map(b => b.male_id.trim().toUpperCase())
    );
  }, [breeding]);

  // All active mature does enrolled in Doe Flushing (strictly adults >= 8 months)
  const allFlushingDoes = useMemo(() => {
    const flushingTags = new Set(doeRecords.map(r => r.doe_tag.trim().toUpperCase()));
    const matched: GoatRecord[] = [];
    const matchedTags = new Set<string>();

    goats.forEach(g => {
      const t = g.tag_number?.trim().toUpperCase();
      if (
        t &&
        flushingTags.has(t) &&
        isBreedingEligible(g, 'Female', kidGrowthRecords)
      ) {
        matched.push(g);
        matchedTags.add(t);
      }
    });

    doeRecords.forEach(r => {
      const t = r.doe_tag.trim().toUpperCase();
      if (!matchedTags.has(t)) {
        const found = goatMap.get(t);
        if (found && isBreedingEligible(found, 'Female', kidGrowthRecords)) {
          matched.push(found);
          matchedTags.add(t);
        } else if (!found && !t.startsWith('KD-')) {
          matched.push({
            id: `flush-${t}`,
            tag_number: r.doe_tag,
            gender: 'Female',
            breed: 'Caprine',
            status: 'Active',
            created_at: r.created_at,
          } as GoatRecord);
          matchedTags.add(t);
        }
      }
    });

    return matched;
  }, [goats, doeRecords, goatMap, kidGrowthRecords]);

  // Available does awaiting mating: active flushing does that are NOT yet moved to the mating roster
  const availableFlushingDoes = useMemo(() => {
    return allFlushingDoes.filter(d => !matedDoeTags.has(d.tag_number.trim().toUpperCase()));
  }, [allFlushingDoes, matedDoeTags]);

  // When inputting mating: both Doe and Sire must be from Pre-Breeding Preparation (strictly adult bucks >= 8 months)
  const conditioningBucks = useMemo(() => {
    const conditioningTags = new Set(buckRecords.map(r => r.buck_tag.trim().toUpperCase()));
    const matched: GoatRecord[] = [];
    const matchedTags = new Set<string>();

    goats.forEach(g => {
      const t = g.tag_number?.trim().toUpperCase();
      if (
        t &&
        conditioningTags.has(t) &&
        isBreedingEligible(g, 'Male', kidGrowthRecords)
      ) {
        matched.push(g);
        matchedTags.add(t);
      }
    });

    buckRecords.forEach(r => {
      const t = r.buck_tag.trim().toUpperCase();
      if (!matchedTags.has(t)) {
        const found = goatMap.get(t);
        if (found && isBreedingEligible(found, 'Male', kidGrowthRecords)) {
          matched.push(found);
          matchedTags.add(t);
        } else if (!found && !t.startsWith('KD-')) {
          matched.push({
            id: `cond-${t}`,
            tag_number: r.buck_tag,
            gender: 'Male',
            breed: 'Caprine',
            status: 'Active',
            created_at: r.created_at,
          } as GoatRecord);
          matchedTags.add(t);
        }
      }
    });

    return matched;
  }, [goats, buckRecords, goatMap, kidGrowthRecords]);

  // Current Active Module Tab
  const [activeBreedingTab, setActiveBreedingTab] = useState<BreedingTab>(initialTab || 'pre_breeding');

  useEffect(() => {
    if (initialTab) {
      setActiveBreedingTab(initialTab);
    }
  }, [initialTab]);

  const pageDetails = useMemo(() => {
    switch (activeBreedingTab) {
      case 'pre_breeding':
        return {
          title: 'Pre-Breeding Preparation',
          description: 'Flushing does with high-energy nutrition and conditioning bucks for optimal reproductive soundness.',
        };
      case 'mating_breeding':
        return {
          title: 'Mating & Breeding',
          description: 'Record natural and hand-mating services, calculate expected parturition, and track pending conception cycles.',
        };
      case 'pregnancy_kidding':
        return {
          title: 'Pregnancy & Kidding',
          description: 'Monitor confirmed gestating does, countdown to expected kidding dates, and review delivered kidding records with newborn kids.',
        };
    }
  }, [activeBreedingTab]);

  // Tab 2 Mating Form States
  const [selectedDoeTag, setSelectedDoeTag] = useState<string>('');
  const [selectedSireTag, setSelectedSireTag] = useState<string>('');
  const [matingDate, setMatingDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [matingMethod, setMatingMethod] = useState<MatingMethod>('Natural');
  const [gestationDays, setGestationDays] = useState<number>(150);
  const [selectedBreedPreset, setSelectedBreedPreset] = useState<string>('Boer (Meat)');

  // Tab 2 Mated Table Filter (confirmed records are moved to Pregnancy & Kidding)
  const [matingTableFilter, setMatingTableFilter] = useState<'awaiting' | 'failed' | 'all'>('awaiting');
  const [matingSearchQuery, setMatingSearchQuery] = useState('');

  // Tab 3 Confirmed Pregnancy Filter
  const [pregnancyTabFilter, setPregnancyTabFilter] = useState<'active' | 'delivered'>('active');
  const [pregnancySearchQuery, setPregnancySearchQuery] = useState('');

  // Kidding & delivery state
  const [selectedBreedingForDelivery, setSelectedBreedingForDelivery] = useState<BreedingRecord | null>(null);
  const [selectedDeliveredRecord, setSelectedDeliveredRecord] = useState<BreedingRecord | null>(null);

  // Milestone Modal State
  const [selectedMilestoneRecord, setSelectedMilestoneRecord] = useState<BreedingRecord | null>(null);

  // Keep selectedSireTag in sync with available conditioned bucks from pre-breeding preparation
  useEffect(() => {
    if (conditioningBucks.length > 0) {
      if (!selectedSireTag || !conditioningBucks.some(b => b.tag_number.toUpperCase() === selectedSireTag.toUpperCase())) {
        setSelectedSireTag(conditioningBucks[0].tag_number);
      }
    } else {
      setSelectedSireTag('');
    }
  }, [conditioningBucks, selectedSireTag]);

  // Keep selectedDoeTag in sync with available eligible does
  useEffect(() => {
    if (availableFlushingDoes.length > 0) {
      if (!selectedDoeTag || !availableFlushingDoes.some(d => d.tag_number.toUpperCase() === selectedDoeTag.toUpperCase())) {
        setSelectedDoeTag(availableFlushingDoes[0].tag_number);
      }
    } else {
      setSelectedDoeTag('');
    }
  }, [availableFlushingDoes, selectedDoeTag]);

  // Selected Animals for Form
  const selectedDoeGoat = goatMap.get(selectedDoeTag.trim().toUpperCase());
  const selectedSireGoat = goatMap.get(selectedSireTag.trim().toUpperCase());

  // Handle doe selection change
  const handleDoeSelect = (doeTag: string) => {
    setSelectedDoeTag(doeTag);
    const doe = goats.find(g => g.tag_number === doeTag);
    if (doe) {
      const preset = BREED_PRESETS.find(p => doe.breed.toLowerCase().includes(p.name.toLowerCase().split(' ')[0]));
      if (preset) {
        setSelectedBreedPreset(preset.name);
        setGestationDays(preset.defaultGestation);
      }
    }
  };

  // Compute Conception & Kidding Dates for live estimator without timezone drift
  const formattedConceptionDate = matingDate || new Date().toISOString().split('T')[0];
  const parts = formattedConceptionDate.split('-').map(Number);
  const targetKiddingD = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + (gestationDays || 150)));
  const formattedKiddingDate = targetKiddingD.toISOString().split('T')[0];
  const kiddingTargetDate = targetKiddingD;

  // Save to Breeding Records handler
  const handleSaveToBreeding = async () => {
    if (!selectedDoeTag || !selectedSireTag) return;

    const cleanDoe = selectedDoeTag.trim().toUpperCase();
    const cleanSire = selectedSireTag.trim().toUpperCase();

    const selectedDoe = goats.find(g => g.tag_number.toUpperCase() === cleanDoe);
    if (selectedDoe && isGoatKid(selectedDoe, kidGrowthRecords)) {
      showToast(`Doe ${cleanDoe} is immature (under 8 months). Kids must not enter breeding.`, 'error');
      return;
    }

    const selectedSire = goats.find(g => g.tag_number.toUpperCase() === cleanSire);
    if (selectedSire && isGoatKid(selectedSire, kidGrowthRecords)) {
      showToast(`Buck ${cleanSire} is immature (under 8 months). Kids must not enter breeding.`, 'error');
      return;
    }

    // Genetic Lineage Group Mating Restriction (A mates with D, B mates with C)
    if (selectedDoe?.group && selectedSire?.group) {
      const groupCheck = checkGroupMatingCompatibility(selectedDoe.group, selectedSire.group);
      if (!groupCheck.compatible) {
        showToast(
          groupCheck.message || `Incompatible Lineage Groups: Doe is in Group ${selectedDoe.group} and Buck is in Group ${selectedSire.group}. Group ${selectedDoe.group} can only mate with Group ${getCompatibleMatingGroup(selectedDoe.group)}.`,
          'error'
        );
        return;
      }
    }

    const doeBreed = selectedDoe?.breed || selectedBreedPreset.split(' ')[0];

    const existing = breeding.find(
      b =>
        b.female_id.trim().toUpperCase() === cleanDoe &&
        (b.status === 'Active' || !b.status)
    );

    const recordPayload = {
      female_id: cleanDoe,
      male_id: cleanSire,
      mating_date: formattedConceptionDate,
      expected_birth: formattedKiddingDate,
      gestation_days: gestationDays,
      status: 'Active' as const,
      mating_method: matingMethod,
      breed: doeBreed,
      conception_status: 'Pending' as ConceptionStatus,
    };

    await runWithLoading(
      async () => {
        if (existing) {
          await updateBreeding(existing.id, recordPayload);
        } else {
          await addBreeding(recordPayload);
        }
      },
      `Scheduling mating for Doe ${cleanDoe}...`,
      'Calculating gestation timeline and recording breeding schedule'
    );

    // Remove doe from pre-breeding preparation list in database as she is now moved to mating
    const targetFlushing = doeFlushingRecords.find(r => r.doe_tag.trim().toUpperCase() === cleanDoe);
    if (targetFlushing) {
      await deleteDoeFlushingRecord(targetFlushing.id).catch(() => {});
    }

    // If buck was conditioning, mark readiness as Ready in database
    const targetCond = buckConditioningRecords.find(r => r.buck_tag.trim().toUpperCase() === cleanSire);
    if (targetCond && targetCond.breeding_readiness !== 'Ready') {
      await updateBuckConditioningRecord(targetCond.id, { breeding_readiness: 'Ready' }).catch(() => {});
    }

    showToast(`Doe ${cleanDoe} added to Mating Roster (Expected delivery: ${formattedKiddingDate}).`, 'success');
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

        const matchedGoat = goats.find(
          g => (g.tag_number || '').trim().toUpperCase() === cleanDam ||
               (g.id || '').trim().toUpperCase() === cleanDam ||
               (g.name || '').trim().toUpperCase() === cleanDam
        );
        if (matchedGoat && matchedGoat.status === 'Active') {
          await updateGoat(matchedGoat.id, { status: 'Pregnant' });
        }
      },
      `Confirming pregnancy for Doe ${doeTag}...`,
      'Updating gestation countdown and doe reproductive status'
    );

    showToast(`Pregnancy confirmed for Doe ${doeTag}!`, 'success');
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
          const matchedGoat = goats.find(
            g => (g.tag_number || '').trim().toUpperCase() === cleanDam ||
                 (g.id || '').trim().toUpperCase() === cleanDam ||
                 (g.name || '').trim().toUpperCase() === cleanDam
          );
          if (matchedGoat && matchedGoat.status === 'Active') {
            await updateGoat(matchedGoat.id, { status: 'Pregnant' });
          }
          showToast(`Pregnancy confirmed for Doe ${doeTag}!`, 'success');
        } else {
          const otherConfirmed = breeding.some(
            b => b.id !== recordId &&
                 (b.female_id || '').trim().toUpperCase() === cleanDam &&
                 (b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed') &&
                 b.status !== 'Delivered' && b.status !== 'Failed'
          );
          if (!otherConfirmed) {
            const matchedGoat = goats.find(
              g => (g.tag_number || '').trim().toUpperCase() === cleanDam ||
                   (g.id || '').trim().toUpperCase() === cleanDam ||
                   (g.name || '').trim().toUpperCase() === cleanDam
            );
            if (matchedGoat && matchedGoat.status === 'Pregnant') {
              await updateGoat(matchedGoat.id, { status: 'Active' });
            }
          }
          showToast(`Conception status updated to "${newStatus}" for Doe ${doeTag}.`, 'info');
        }
      },
      `Updating conception status to "${newStatus}"...`,
      'Updating dam reproductive records and gestation countdown'
    );
  };

  // Delete mating record with confirmation dialogue
  const handleDeleteMatingRecord = (recordId: string, doeTag: string) => {
    confirmDelete({
      title: 'Delete Record?',
      itemName: `Mating Record: Doe #${doeTag}`,
      message: 'Are you sure you want to delete this record? This action cannot be undone.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      onConfirm: async () => {
        await runWithLoading(
          () => deleteBreeding(recordId),
          `Deleting breeding record for Doe ${doeTag}...`,
          'Updating breeding schedule and cycle records'
        );
        const cleanDam = (doeTag || '').trim().toUpperCase();
        const otherConfirmed = breeding.some(
          b => b.id !== recordId &&
               (b.female_id || '').trim().toUpperCase() === cleanDam &&
               (b.conception_status === 'Confirmed' || (b as any).pregnancy_status === 'Confirmed') &&
               b.status !== 'Delivered' && b.status !== 'Failed'
          );
        if (!otherConfirmed) {
          const matchedGoat = goats.find(
            g => (g.tag_number || '').trim().toUpperCase() === cleanDam ||
                 (g.id || '').trim().toUpperCase() === cleanDam ||
                 (g.name || '').trim().toUpperCase() === cleanDam
          );
          if (matchedGoat && matchedGoat.status === 'Pregnant') {
            await updateGoat(matchedGoat.id, { status: 'Active' });
          }
        }
        showToast(`Mating record for Doe ${doeTag} removed.`, 'info');
      },
    });
  };

  // Delete confirmed pregnancy record from Pregnancy & Kidding sub-page with confirmation dialogue
  const handleDeleteConfirmedPregnancy = (record: BreedingRecord) => {
    confirmDelete({
      title: 'Delete Record?',
      itemName: `Pregnancy Record: Doe #${record.female_id}`,
      message: 'Are you sure you want to delete this record? This action cannot be undone.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      onConfirm: async () => {
        const cleanDam = (record.female_id || '').trim().toUpperCase();
        const synthGoatId = record.id.startsWith('synth-brd-') ? record.id.replace('synth-brd-', '') : null;

        await runWithLoading(
          async () => {
            if (!record.id.startsWith('synth-brd-')) {
              await deleteBreeding(record.id);
            }

            const otherBreeding = breeding.filter(
              b => (b.female_id || '').trim().toUpperCase() === cleanDam && b.id !== record.id
            );
            for (const b of otherBreeding) {
              await deleteBreeding(b.id);
            }

            const matchedGoat = goats.find(
              g => (synthGoatId && (g.id === synthGoatId || (g.tag_number || '').trim().toUpperCase() === synthGoatId.trim().toUpperCase())) ||
                   (g.tag_number || '').trim().toUpperCase() === cleanDam ||
                   (g.id || '').trim().toUpperCase() === cleanDam ||
                   (g.name || '').trim().toUpperCase() === cleanDam
            );
            if (matchedGoat) {
              await updateGoat(matchedGoat.id, { status: 'Active' });
            }
          },
          `Removing pregnancy record for Doe ${record.female_id}...`,
          'Restoring dam status to active herd'
        );

        showToast(`Doe ${record.female_id} status restored to Active.`, 'success');
      },
    });
  };

  // Tab 3: Confirmed pregnancies only
  const confirmedPregnancies = useMemo(() => {
    return breeding.filter(
      b => b.conception_status === 'Confirmed' || b.status === 'Delivered'
    );
  }, [breeding]);

  const activeConfirmedDoes = useMemo(() => {
    const list = [...confirmedPregnancies.filter(b => b.status === 'Active' || !b.status)];
    const existingTags = new Set(list.map(b => (b.female_id || '').trim().toUpperCase()));

    goats.forEach(g => {
      if (
        g.status === 'Pregnant' &&
        g.gender?.toLowerCase().startsWith('f') &&
        isBreedingEligible(g, 'Female', kidGrowthRecords)
      ) {
        const cleanTag = (g.tag_number || '').trim().toUpperCase();
        if (cleanTag && !existingTags.has(cleanTag)) {
          existingTags.add(cleanTag);
          list.push({
            id: `synth-brd-${g.id}`,
            female_id: g.tag_number,
            male_id: g.sire_tag || 'Herd Sire',
            mating_date: new Date(Date.now() - 45 * 24 * 3600 * 1000).toISOString().split('T')[0],
            expected_birth: new Date(Date.now() + 105 * 24 * 3600 * 1000).toISOString().split('T')[0],
            gestation_days: 150,
            status: 'Active',
            conception_status: 'Confirmed',
            notes: 'Active pregnant doe in herd records',
          });
        }
      }
    });

    return list;
  }, [confirmedPregnancies, goats, kidGrowthRecords]);

  const deliveredConfirmedRecords = useMemo(() => {
    return confirmedPregnancies.filter(b => b.status === 'Delivered');
  }, [confirmedPregnancies]);

  // Tab 2 Mated records partition (confirmed records are automatically moved to Pregnancy & Kidding)
  const pendingAndSuspectedMated = useMemo(() => {
    return breeding.filter(
      b => b.status !== 'Delivered' && b.conception_status !== 'Confirmed' && (b.conception_status === 'Pending' || b.conception_status === 'Suspected' || !b.conception_status)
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
          b.breed?.toLowerCase().includes(q)
      );
    }

    return list;
  }, [matingTableFilter, pendingAndSuspectedMated, failedMated, matingSearchQuery]);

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
    return list;
  }, [pregnancyTabFilter, activeConfirmedDoes, deliveredConfirmedRecords, pregnancySearchQuery]);

  // Mated records pagination
  const [matedPage, setMatedPage] = useState<number>(1);
  const [matedPageSize, setMatedPageSize] = useState<number | 'all'>(12);
  const totalMatedPages = matedPageSize === 'all' ? 1 : Math.max(1, Math.ceil(displayedMatedRecords.length / matedPageSize));

  useEffect(() => {
    if (matedPage > totalMatedPages) setMatedPage(1);
  }, [totalMatedPages, matedPage]);

  useEffect(() => {
    setMatedPage(1);
  }, [breeding.length, matingTableFilter, matingSearchQuery]);

  const paginatedMatedRecords = useMemo(() => {
    if (matedPageSize === 'all') return displayedMatedRecords;
    const start = (matedPage - 1) * matedPageSize;
    return displayedMatedRecords.slice(start, start + matedPageSize);
  }, [displayedMatedRecords, matedPage, matedPageSize]);

  // Pregnancy watchlist pagination
  const [pregnancyPage, setPregnancyPage] = useState<number>(1);
  const [pregnancyPageSize, setPregnancyPageSize] = useState<number | 'all'>(12);
  const totalPregnancyPages = pregnancyPageSize === 'all' ? 1 : Math.max(1, Math.ceil(displayedPregnancyRecords.length / pregnancyPageSize));

  useEffect(() => {
    if (pregnancyPage > totalPregnancyPages) setPregnancyPage(1);
  }, [totalPregnancyPages, pregnancyPage]);

  useEffect(() => {
    setPregnancyPage(1);
  }, [breeding.length, pregnancyTabFilter, pregnancySearchQuery]);

  const paginatedPregnancyRecords = useMemo(() => {
    if (pregnancyPageSize === 'all') return displayedPregnancyRecords;
    const start = (pregnancyPage - 1) * pregnancyPageSize;
    return displayedPregnancyRecords.slice(start, start + pregnancyPageSize);
  }, [displayedPregnancyRecords, pregnancyPage, pregnancyPageSize]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 w-full">
      {/* HEADER */}
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-stone-900 dark:text-white tracking-tight">
          {pageDetails.title}
        </h2>
        <p className="text-stone-600 dark:text-stone-400 text-sm mt-0.5 max-w-2xl font-normal">
          {pageDetails.description}
        </p>
      </div>

      {/* ========================================================================= */}
      {/* MODULE 1: PRE-BREEDING PREPARATION                                        */}
      {/* ========================================================================= */}
      {activeBreedingTab === 'pre_breeding' && (
        <DoeFlushingBuckConditioning
          goats={goats}
          doeRecords={doeRecords}
          buckRecords={buckRecords}
          matedDoeTags={matedDoeTags}
          matedBuckTags={matedBuckTags}
        />
      )}

      {/* ========================================================================= */}
      {/* MODULE 2: MATING & BREEDING                                               */}
      {/* ========================================================================= */}
      {activeBreedingTab === 'mating_breeding' && (
        <div className="space-y-6 w-full">
          {/* Section 1: Log Mating Event Form */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100 dark:border-stone-800">
              <div>
                <h3 className="text-lg font-bold text-stone-900 dark:text-white flex items-center gap-2">
                  <Heart className="w-5 h-5 text-rose-500" />
                  <span>Log Mating Event</span>
                </h3>
              </div>

              <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400 font-medium">
                <span>
                  <strong className="text-stone-900 dark:text-white font-mono">{availableFlushingDoes.length}</strong> does
                </span>
                <span>·</span>
                <span>
                  <strong className="text-stone-900 dark:text-white font-mono">{conditioningBucks.length}</strong> bucks
                </span>
              </div>
            </div>

            {availableFlushingDoes.length === 0 || conditioningBucks.length === 0 ? (
              <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                <div className="text-stone-700 dark:text-stone-200">
                  <span className="font-semibold text-stone-900 dark:text-white">
                    {availableFlushingDoes.length === 0 && conditioningBucks.length === 0
                      ? 'No does or bucks available in Pre-Breeding Preparation.'
                      : availableFlushingDoes.length === 0
                      ? 'No does available in Pre-Breeding Preparation.'
                      : 'No bucks available in Pre-Breeding Preparation.'}
                  </span>
                </div>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveBreedingTab('pre_breeding');
                      onNavigate('breeding_estimator', 'pre_breeding');
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0F6E56] hover:bg-[#0c5945] text-white text-sm font-semibold shrink-0 cursor-pointer"
                  >
                    Go to Pre-Breeding Preparation
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={e => { e.preventDefault(); handleSaveToBreeding(); }} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* 1. Doe Selection - strictly from Pre-Breeding Preparation */}
                  <div>
                    <label className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5">
                      Doe (Dam) *
                    </label>
                    <select
                      id="select-doe-tag"
                      value={selectedDoeTag}
                      onChange={e => handleDoeSelect(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 border border-stone-300 dark:border-stone-700 rounded-xl text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {availableFlushingDoes.map(d => {
                        const age = formatGoatAge(d.dob);
                        const grp = d.group || 'A';
                        return (
                          <option key={d.id} value={d.tag_number}>
                            #{d.tag_number} [Group {grp}] — {d.breed} ({age})
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* 2. Sire Selection - strictly from Pre-Breeding Preparation */}
                  <div>
                    <label className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5">
                      Sire (Buck) *
                    </label>
                    <select
                      id="select-sire-tag"
                      value={selectedSireTag}
                      onChange={e => setSelectedSireTag(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 border border-stone-300 dark:border-stone-700 rounded-xl text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {conditioningBucks.map(b => {
                        const age = formatGoatAge(b.dob);
                        const grp = b.group || 'A';
                        return (
                          <option key={b.id} value={b.tag_number}>
                            #{b.tag_number} [Group {grp}] — {b.breed} ({age})
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* 3. Mating Date */}
                  <div>
                    <label className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5">
                      Mating Date *
                    </label>
                    <input
                      id="input-mating-date"
                      type="date"
                      value={matingDate}
                      onChange={e => setMatingDate(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 border border-stone-300 dark:border-stone-700 rounded-xl text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  {/* 4. Mating Method */}
                  <div>
                    <label className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5">
                      Mating Method *
                    </label>
                    <select
                      value={matingMethod}
                      onChange={e => setMatingMethod(e.target.value as MatingMethod)}
                      className="w-full px-3.5 py-2.5 border border-stone-300 dark:border-stone-700 rounded-xl text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="Natural">Natural (Observed Pasture)</option>
                      <option value="Hand-mated">Hand-mated (Supervised)</option>
                      <option value="Pasture-mated">Pasture-mated (Extended)</option>
                      <option value="Artificial Insemination">Artificial Insemination (AI)</option>
                    </select>
                  </div>
                </div>

                {/* Selected Animal Cards with Lineage Group Compatibility */}
                {(() => {
                  const doeGroup = selectedDoeGoat?.group || 'A';
                  const sireGroup = selectedSireGoat?.group || 'A';
                  const matingComp = checkGroupMatingCompatibility(doeGroup, sireGroup);

                  return (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-stone-500">Selected Doe:</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-stone-900 dark:text-white">
                              {selectedDoeTag || 'None'}
                            </span>
                            <span className="px-2 py-0.5 rounded-md font-bold text-[11px] bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                              Group {doeGroup}
                            </span>
                            {selectedDoeGoat && (
                              <span className="px-2 py-0.5 rounded-md font-medium bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                                Age: {formatGoatAge(selectedDoeGoat.dob)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-stone-500">Selected Sire:</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-stone-900 dark:text-white">
                              {selectedSireTag || 'None'}
                            </span>
                            <span className="px-2 py-0.5 rounded-md font-bold text-[11px] bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                              Group {sireGroup}
                            </span>
                            {selectedSireGoat && (
                              <span className="px-2 py-0.5 rounded-md font-medium bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                                Age: {formatGoatAge(selectedSireGoat.dob)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Group Compatibility Banner */}
                      {!matingComp.compatible ? (
                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 flex items-center justify-between text-xs text-rose-900 dark:text-rose-200">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                            <span className="font-medium">
                              <strong>Restricted Lineage:</strong> {matingComp.message}
                            </span>
                          </div>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-200 dark:bg-rose-900 text-rose-900 dark:text-rose-200 uppercase">
                            Mating Blocked
                          </span>
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-300">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                          <span>
                            <strong>Genetic Compatibility Verified:</strong> Group {doeGroup} is permitted to mate with Group {sireGroup}.
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Action Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-stone-100 dark:border-stone-800 text-sm">
                  <div className="text-stone-600 dark:text-stone-300 text-xs sm:text-sm">
                    Gestation: <strong className="text-stone-900 dark:text-white font-bold">{gestationDays}d</strong> ·
                    Expected Delivery:{' '}
                    <strong className="text-emerald-700 dark:text-emerald-400 font-mono font-bold">
                      {kiddingTargetDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </strong>
                  </div>

                  <button
                    id="btn-save-breeding-record"
                    type="submit"
                    disabled={!selectedDoeTag || !selectedSireTag || !checkGroupMatingCompatibility(selectedDoeGoat?.group || 'A', selectedSireGoat?.group || 'A').compatible}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0F6E56] hover:bg-[#0c5945] text-white text-sm font-semibold rounded-xl transition-colors shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Heart className="w-4 h-4" />
                    <span>Log Mating &amp; Move to Roster</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Section 2: Mated Animals Roster */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-stone-100 dark:border-stone-800">
              <div>
                <h3 className="text-lg font-bold text-stone-900 dark:text-white flex items-center gap-2">
                  <Heart className="w-5 h-5 text-rose-500" />
                  <span>Mated Animals Roster</span>
                </h3>
              </div>

              {/* Filter controls & Search */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative min-w-[150px]">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={matingSearchQuery}
                    onChange={e => setMatingSearchQuery(e.target.value)}
                    placeholder="Filter tag..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800 p-1 rounded-xl text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setMatingTableFilter('awaiting')}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                      matingTableFilter === 'awaiting'
                        ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs font-bold'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                    }`}
                  >
                    Awaiting ({pendingAndSuspectedMated.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatingTableFilter('failed')}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                      matingTableFilter === 'failed'
                        ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs font-bold'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                    }`}
                  >
                    Failed ({failedMated.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatingTableFilter('all')}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                      matingTableFilter === 'all'
                        ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs font-bold'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                    }`}
                  >
                    All Mated ({pendingAndSuspectedMated.length + failedMated.length})
                  </button>
                </div>
              </div>
            </div>

            {/* Mated Animals Responsive Cards Grid */}
            <div className="w-full">
              {displayedMatedRecords.length === 0 ? (
                <div className="py-12 text-center rounded-xl border border-dashed border-stone-200 dark:border-stone-800 p-6 space-y-2">
                  <Heart className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto" />
                  <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
                    No mated records found
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 w-full">
                  {paginatedMatedRecords.map(rec => {
                    const doeGoat = goatMap.get(rec.female_id.trim().toUpperCase());
                    const sireGoat = goatMap.get(rec.male_id.trim().toUpperCase());
                    const doeAge = formatGoatAge(doeGoat?.dob);
                    const sireAge = formatGoatAge(sireGoat?.dob);

                    const mDate = new Date(rec.mating_date);
                    const tDate = new Date();
                    tDate.setHours(0, 0, 0, 0);
                    const mMidnight = new Date(mDate);
                    mMidnight.setHours(0, 0, 0, 0);
                    const daysAgo = Math.max(0, Math.floor((tDate.getTime() - mMidnight.getTime()) / (1000 * 60 * 60 * 24)));
                    const isConfirmed = rec.conception_status === 'Confirmed' || rec.status === 'Delivered';

                    return (
                      <div
                        key={rec.id}
                        className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-850 p-4 space-y-3.5 shadow-2xs hover:border-emerald-300 dark:hover:border-emerald-700 transition-all flex flex-col justify-between"
                      >
                        {/* Header: Doe Tag + Sire Tag + Method */}
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs text-stone-500 font-medium">Doe:</span>
                                <span className="font-mono font-bold text-base text-stone-900 dark:text-white">
                                  {rec.female_id}
                                </span>
                                <span className="text-xs text-stone-400">×</span>
                                <span className="text-xs text-stone-500 font-medium">Sire:</span>
                                <span className="font-mono font-bold text-sm text-stone-700 dark:text-stone-300">
                                  {rec.male_id}
                                </span>
                              </div>
                              <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                                Breed: {rec.breed || doeGoat?.breed || 'Standard'}
                              </div>
                            </div>

                            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700 shrink-0">
                              {rec.mating_method || 'Natural'}
                            </span>
                          </div>

                          {/* Age Indicators */}
                          <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                            <span className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-medium border border-stone-200 dark:border-stone-700">
                              Doe: {doeAge}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-medium border border-stone-200 dark:border-stone-700">
                              Sire: {sireAge}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full font-bold border ml-auto ${
                                rec.conception_status === 'Confirmed' || rec.status === 'Delivered'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800'
                                  : rec.conception_status === 'Suspected'
                                  ? 'bg-blue-50 text-blue-800 border-blue-300 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800'
                                  : rec.conception_status === 'Failed'
                                  ? 'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800'
                                  : 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800'
                              }`}
                            >
                              {rec.conception_status || 'Pending'}
                            </span>
                          </div>
                        </div>

                        {/* Dates */}
                        <div className="p-2.5 rounded-xl bg-stone-50/80 dark:bg-stone-800/50 border border-stone-100 dark:border-stone-800 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-stone-500">Mated:</span>
                            <span className="font-mono font-medium text-stone-800 dark:text-stone-200">
                              {rec.mating_date} ({daysAgo}d ago)
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-stone-500">Expected Delivery:</span>
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                              {rec.expected_birth}
                            </span>
                          </div>
                        </div>

                        {/* Actions Toolbar */}
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                          {isOwner ? (
                            !isConfirmed ? (
                              <button
                                type="button"
                                onClick={() => handleConfirmPregnancy(rec.id, rec.female_id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                                title="Confirm pregnancy"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Confirm Pregnancy</span>
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Confirmed</span>
                              </span>
                            )
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 text-xs font-medium border border-stone-200 dark:border-stone-700">
                              <span>Status: {rec.conception_status || 'Pending'}</span>
                            </span>
                          )}

                          <div className="flex items-center gap-1.5">
                            {isOwner ? (
                              <select
                                value={rec.conception_status || 'Pending'}
                                onChange={e => handleUpdateConceptionStatus(rec.id, e.target.value as ConceptionStatus, rec.female_id)}
                                className="px-2 py-1 border border-stone-200 dark:border-stone-700 rounded-lg text-xs bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-medium cursor-pointer"
                              >
                                <option value="Pending">Pending</option>
                                <option value="Suspected">Suspected</option>
                                <option value="Confirmed">Confirmed</option>
                                <option value="Failed">Failed</option>
                              </select>
                            ) : null}

                            {isOwner && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMatingRecord(rec.id, rec.female_id)}
                                className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Mated Records Pagination */}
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
                  className="mt-4"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODULE 3: PREGNANCY & KIDDING                                             */}
      {/* ========================================================================= */}
      {activeBreedingTab === 'pregnancy_kidding' && (
        <div className="space-y-6 w-full">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-stone-100 dark:border-stone-800">
              <div>
                <h3 className="text-lg font-bold text-stone-900 dark:text-white flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-emerald-600" />
                  <span>Pregnancy & Kidding</span>
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Track confirmed doe gestation cycles, birth deliveries, and delivered paired parents.
                </p>
              </div>

              {/* Filter controls & Search */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative min-w-[150px]">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={pregnancySearchQuery}
                    onChange={e => setPregnancySearchQuery(e.target.value)}
                    placeholder="Search tag..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-stone-800 p-1.5 rounded-xl text-xs sm:text-sm font-semibold">
                  <button
                    type="button"
                    id="filter-watchlist-active"
                    onClick={() => setPregnancyTabFilter('active')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      pregnancyTabFilter === 'active'
                        ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs font-bold'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                    }`}
                  >
                    Active ({activeConfirmedDoes.length})
                  </button>
                  <button
                    type="button"
                    id="filter-watchlist-delivered"
                    onClick={() => setPregnancyTabFilter('delivered')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      pregnancyTabFilter === 'delivered'
                        ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs font-bold'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                    }`}
                  >
                    Delivered ({deliveredConfirmedRecords.length})
                  </button>
                </div>
              </div>
            </div>

            {/* Confirmed Pregnancies & Delivered Kidding Grid */}
            <div className="w-full">
              {displayedPregnancyRecords.length === 0 ? (
                <div className="py-12 text-center rounded-xl border border-dashed border-stone-200 dark:border-stone-800 p-6 space-y-2">
                  <Calendar className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto" />
                  <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
                    {pregnancyTabFilter === 'delivered'
                      ? 'No delivered records'
                      : 'No confirmed pregnancies'}
                  </p>
                </div>
              ) : pregnancyTabFilter === 'delivered' ? (
                /* Dedicated Delivered Sub-Tab: Just show paired pairs, date kid was born, and gestation period */
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 w-full">
                  {paginatedPregnancyRecords.map(b => {
                    const doeGoat = goatMap.get(b.female_id.trim().toUpperCase());
                    const sireGoat = goatMap.get(b.male_id.trim().toUpperCase());
                    const birthDateStr = b.actual_birth_date || b.delivered_date || b.expected_birth;

                    // Calculate accurate gestation period from mating date to actual birth date
                    let actualGestation = Number(b.gestation_days) || 150;
                    if (b.mating_date && birthDateStr) {
                      try {
                        const mClean = b.mating_date.split('T')[0];
                        const dClean = birthDateStr.split('T')[0];
                        const mParts = mClean.split('-').map(Number);
                        const dParts = dClean.split('-').map(Number);
                        if (mParts.length === 3 && dParts.length === 3) {
                          const mTime = new Date(mParts[0], mParts[1] - 1, mParts[2]).getTime();
                          const dTime = new Date(dParts[0], dParts[1] - 1, dParts[2]).getTime();
                          const diff = Math.round((dTime - mTime) / (1000 * 60 * 60 * 24));
                          if (diff > 0 && diff >= 100 && diff <= 190) {
                            actualGestation = diff;
                          }
                        }
                      } catch {}
                    }

                    const formattedBirthDate = birthDateStr
                      ? (() => {
                          try {
                            const dClean = birthDateStr.split('T')[0];
                            const dParts = dClean.split('-').map(Number);
                            if (dParts.length === 3) {
                              return new Date(dParts[0], dParts[1] - 1, dParts[2]).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              });
                            }
                          } catch {}
                          return birthDateStr.split('T')[0];
                        })()
                      : 'Confirmed Delivered';

                    return (
                      <div
                        key={b.id}
                        className="rounded-2xl border border-emerald-200/90 dark:border-emerald-800/80 bg-white dark:bg-stone-850 p-4 space-y-3.5 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-2xs">
                              <CheckCircle2 className="w-3.5 h-3.5 text-white shrink-0" />
                              <span>Delivered</span>
                            </span>
                            {isOwner && (
                              <button
                                type="button"
                                id={`btn-del-delivered-${b.id}`}
                                onClick={() => handleDeleteConfirmedPregnancy(b)}
                                className="p-1 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                title="Delete record"
                                aria-label={`Delete record for Doe ${b.female_id}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          {/* Paired Parents: Dam & Sire */}
                          <div className="p-3 bg-stone-50 dark:bg-stone-800/60 rounded-xl border border-stone-200/80 dark:border-stone-700/80 space-y-2">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                              Paired Parents
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-[11px] text-stone-500 font-medium">Dam (Doe):</div>
                                <div className="font-mono font-bold text-sm text-stone-900 dark:text-white truncate">
                                  {b.female_id}
                                </div>
                                <div className="text-[11px] text-stone-500 truncate">
                                  {doeGoat?.breed || b.breed || 'Caprine'} {doeGoat?.name ? `(${doeGoat.name})` : ''}
                                </div>
                              </div>
                              <div className="text-stone-300 dark:text-stone-600 font-bold text-lg px-2">×</div>
                              <div className="min-w-0 text-right">
                                <div className="text-[11px] text-stone-500 font-medium">Sire (Buck):</div>
                                <div className="font-mono font-bold text-sm text-stone-900 dark:text-white truncate">
                                  {b.male_id}
                                </div>
                                <div className="text-[11px] text-stone-500 truncate">
                                  {sireGoat?.breed || 'Herd Sire'} {sireGoat?.name ? `(${sireGoat.name})` : ''}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Date Born & Gestation Period */}
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-emerald-600 shrink-0" />
                                <span>Date Kid Born</span>
                              </div>
                              <div className="font-bold font-mono text-stone-900 dark:text-white mt-1">
                                {formattedBirthDate}
                              </div>
                            </div>

                            <div className="p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/60">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300 flex items-center gap-1">
                                <Clock className="w-3 h-3 text-blue-600 shrink-0" />
                                <span>Gestation Period</span>
                              </div>
                              <div className="font-bold font-mono text-stone-900 dark:text-white mt-1">
                                {actualGestation} days
                              </div>
                            </div>
                          </div>

                          {/* Functional Registered Kids in Nursery Section */}
                          {(() => {
                            const cleanDamTag = (b.female_id || '').trim().toUpperCase();
                            const bKidTags = b.kid_tags || [];
                            const bRegKids = b.registered_kids || [];

                            const associatedKids: Array<{
                              tag: string;
                              name?: string;
                              gender?: string;
                              weight?: string | number;
                              breed?: string;
                            }> = [];

                            const seenTags = new Set<string>();

                            bRegKids.forEach(rk => {
                              const t = (rk.tag || '').trim().toUpperCase();
                              if (t && !seenTags.has(t)) {
                                seenTags.add(t);
                                associatedKids.push({
                                  tag: rk.tag,
                                  name: rk.name,
                                  gender: rk.gender,
                                  weight: rk.birthWeight,
                                  breed: rk.breed || b.breed,
                                });
                              }
                            });

                            bKidTags.forEach(kt => {
                              const t = (kt || '').trim().toUpperCase();
                              if (t && !seenTags.has(t)) {
                                seenTags.add(t);
                                const nurseryKid = kidGrowthRecords.find(k => (k.kid_tag || '').toUpperCase() === t);
                                const goatKid = goats.find(g => (g.tag_number || '').toUpperCase() === t);
                                associatedKids.push({
                                  tag: kt,
                                  name: nurseryKid?.kid_name || goatKid?.name,
                                  gender: nurseryKid?.gender || goatKid?.gender,
                                  weight: nurseryKid?.birth_weight_kg || goatKid?.weight_kg,
                                  breed: nurseryKid?.breed || goatKid?.breed || b.breed,
                                });
                              }
                            });

                            if (associatedKids.length === 0) {
                              kidGrowthRecords.forEach(k => {
                                if (k.dam_tag && k.dam_tag.trim().toUpperCase() === cleanDamTag) {
                                  if ((b.actual_birth_date && k.dob === b.actual_birth_date) || (b.delivered_date && k.dob === b.delivered_date)) {
                                    const t = (k.kid_tag || '').trim().toUpperCase();
                                    if (t && !seenTags.has(t)) {
                                      seenTags.add(t);
                                      associatedKids.push({
                                        tag: k.kid_tag,
                                        name: k.kid_name,
                                        gender: k.gender,
                                        weight: k.birth_weight_kg,
                                        breed: k.breed || b.breed,
                                      });
                                    }
                                  }
                                }
                              });
                            }

                            if (associatedKids.length === 0) {
                              goats.forEach(g => {
                                const isDam = (g.dam_tag && g.dam_tag.trim().toUpperCase() === cleanDamTag) ||
                                              ((g as any).dam_id && (g as any).dam_id.trim().toUpperCase() === cleanDamTag);
                                if (isDam && ((b.actual_birth_date && g.dob === b.actual_birth_date) || (b.delivered_date && g.dob === b.delivered_date))) {
                                  const t = (g.tag_number || '').trim().toUpperCase();
                                  if (t && !seenTags.has(t)) {
                                    seenTags.add(t);
                                    associatedKids.push({
                                      tag: g.tag_number,
                                      name: g.name,
                                      gender: g.gender,
                                      weight: g.weight_kg,
                                      breed: g.breed || b.breed,
                                    });
                                  }
                                }
                              });
                            }

                            return (
                              <div className="p-3 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-xl border border-emerald-200/70 dark:border-emerald-800/50 space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                                    <Baby className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>Delivered Kids ({associatedKids.length > 0 ? associatedKids.length : (b.kids_born || 1)})</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onNavigate?.('records', 'kids')}
                                    className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                                  >
                                    Kids List →
                                  </button>
                                </div>

                                {associatedKids.length > 0 ? (
                                  <div className="flex flex-wrap gap-1.5">
                                    {associatedKids.map((kid, kIdx) => (
                                      <button
                                        key={`k-${b.id}-${kid.tag}-${kIdx}`}
                                        type="button"
                                        onClick={() => onNavigate?.('records', 'kids')}
                                        title={`View ${kid.tag} in Kids Registry`}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-stone-800 border border-emerald-300 dark:border-emerald-700 text-xs text-stone-900 dark:text-stone-100 hover:border-emerald-500 shadow-2xs transition-colors cursor-pointer"
                                      >
                                        <span className="font-mono font-bold text-emerald-800 dark:text-emerald-300">{kid.tag}</span>
                                        {kid.name && <span className="text-[11px] text-stone-600 dark:text-stone-400">({kid.name})</span>}
                                        <span className="text-[10px] text-stone-500">
                                          {kid.gender === 'Male' ? '♂' : kid.gender === 'Female' ? '♀' : ''}
                                          {kid.weight ? ` · ${kid.weight}kg` : ''}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="text-stone-600 dark:text-stone-400">
                                      {b.kids_born || 1} kid(s) registered in nursery
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onNavigate?.('records', 'kids')}
                                      className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-[11px] cursor-pointer"
                                    >
                                      Open Kids List
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>

                        <div className="pt-2 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-xs">
                          <span className="text-stone-500">
                            Mated: <span className="font-mono font-medium">{b.mating_date || '—'}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedDeliveredRecord(b)}
                            className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                          >
                            Delivery Details &amp; Kids →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Active Pregnancies with corrected delivery calculation */
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 w-full">
                  {paginatedPregnancyRecords.map(b => {
                    const doeGoat = goatMap.get(b.female_id.trim().toUpperCase());
                    const doeAge = formatGoatAge(doeGoat?.dob);

                    const msPerDay = 1000 * 60 * 60 * 24;
                    const now = new Date();
                    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());

                    const mClean = (b.mating_date || '').split('T')[0];
                    const mParts = mClean ? mClean.split('-').map(Number) : [];
                    const mDate = mParts.length === 3 ? new Date(mParts[0], mParts[1] - 1, mParts[2]) : todayMidnight;

                    const gDays = Number(b.gestation_days) || 150;

                    let targetMidnight: Date;
                    if (b.expected_birth) {
                      const expClean = b.expected_birth.split('T')[0];
                      const expParts = expClean.split('-').map(Number);
                      targetMidnight = expParts.length === 3
                        ? new Date(expParts[0], expParts[1] - 1, expParts[2])
                        : new Date(mDate.getTime() + gDays * msPerDay);
                    } else {
                      targetMidnight = new Date(mDate.getTime() + gDays * msPerDay);
                    }

                    const currDay = Math.max(0, Math.floor((todayMidnight.getTime() - mDate.getTime()) / msPerDay));
                    const daysLeft = Math.ceil((targetMidnight.getTime() - todayMidnight.getTime()) / msPerDay);
                    const pct = Math.min(100, Math.max(0, Math.round((currDay / gDays) * 100)));
                    const isDue = daysLeft <= 0;
                    const isDueSoon = daysLeft <= 7 && daysLeft > 0;
                    const isOverdue = daysLeft < 0;

                    const winStart = new Date(targetMidnight.getTime() - 3 * msPerDay);
                    const winEnd = new Date(targetMidnight.getTime() + 3 * msPerDay);

                    return (
                      <div
                        key={b.id}
                        className={`rounded-xl border p-4 space-y-3.5 shadow-2xs transition-all flex flex-col justify-between ${
                          isOverdue
                            ? 'bg-rose-50/20 dark:bg-rose-950/10 border-rose-200 dark:border-rose-800'
                            : isDueSoon
                            ? 'bg-amber-50/20 dark:bg-amber-950/10 border-amber-200 dark:border-amber-800'
                            : 'bg-white dark:bg-stone-850 border-stone-200 dark:border-stone-800'
                        }`}
                      >
                        {/* Header: Doe Tag, Sire Tag */}
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono font-bold text-base text-stone-900 dark:text-white">
                                  {b.female_id}
                                </span>
                              </div>
                              <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                                Sire: <span className="font-mono">{b.male_id}</span> · Breed: {b.breed || doeGoat?.breed || 'Caprine'}
                              </div>
                            </div>

                            <span
                              className={`px-2.5 py-1 rounded-full text-xs font-bold font-mono shrink-0 shadow-2xs ${
                                isOverdue
                                  ? 'bg-rose-600 text-white'
                                  : isDueSoon
                                  ? 'bg-amber-500 text-white animate-pulse'
                                  : 'bg-emerald-600 text-white'
                              }`}
                            >
                              {isOverdue
                                ? `Overdue (${Math.abs(daysLeft)}d)`
                                : daysLeft === 0
                                ? 'Due Today!'
                                : `${daysLeft}d left`}
                            </span>
                          </div>

                          {/* Age indicator */}
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                              Age: {doeAge}
                            </span>
                            <span className="text-[11px] text-stone-500 font-mono">
                              {gDays}d Gestation
                            </span>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="space-y-1.5 bg-stone-50/80 dark:bg-stone-800/50 p-2.5 rounded-xl border border-stone-100 dark:border-stone-800">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-stone-700 dark:text-stone-300 font-semibold">
                              Day {currDay} of {gDays}d
                            </span>
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                              {pct}%
                            </span>
                          </div>
                          <div className="w-full bg-stone-200 dark:bg-stone-700 rounded-full h-2 overflow-hidden">
                            <div
                              className="bg-emerald-500 h-full rounded-full transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        {/* Due Date & Kidding Window */}
                        <div className="text-xs space-y-1 text-stone-600 dark:text-stone-300">
                          <div className="flex items-center justify-between">
                            <span className="text-stone-500">Expected Delivery:</span>
                            <span className="font-mono font-bold text-stone-900 dark:text-white">
                              {targetMidnight.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-stone-500">
                            <span>Delivery Window:</span>
                            <span className="font-mono">
                              {winStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} –{' '}
                              {winEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            </span>
                          </div>
                        </div>

                        {/* Actions Toolbar */}
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100 dark:border-stone-800 flex-wrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setSelectedMilestoneRecord(b)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-800 dark:text-stone-200 text-xs font-semibold transition-colors cursor-pointer"
                              title="Milestones"
                            >
                              <Activity className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Milestones</span>
                            </button>

                            {isDue ? (
                              <button
                                type="button"
                                id={`btn-birth-${b.id}`}
                                onClick={() => setSelectedBreedingForDelivery(b)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition-all cursor-pointer ring-2 ring-emerald-500/20"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Record Birth</span>
                              </button>
                            ) : (
                              <div className="flex items-center gap-1">
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-stone-100 dark:bg-stone-800 text-stone-500 border border-stone-200 dark:border-stone-700">
                                  <Lock className="w-3 h-3" />
                                  <span>{daysLeft}d</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setSelectedBreedingForDelivery(b)}
                                  className="text-xs font-semibold text-emerald-600 underline hover:text-emerald-700 cursor-pointer"
                                  title="Record delivery early"
                                >
                                  Early?
                                </button>
                              </div>
                            )}
                          </div>

                          {isOwner && (
                            <button
                              type="button"
                              id={`btn-del-pregnancy-${b.id}`}
                              onClick={() => handleDeleteConfirmedPregnancy(b)}
                              className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title="Delete"
                              aria-label={`Delete record for Doe ${b.female_id}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Pregnancy Watchlist Pagination */}
              {displayedPregnancyRecords.length > 0 && (
                <Pagination
                  currentPage={pregnancyPage}
                  totalPages={totalPregnancyPages}
                  totalRecords={displayedPregnancyRecords.length}
                  pageSize={pregnancyPageSize}
                  onPageChange={setPregnancyPage}
                  onPageSizeChange={setPregnancyPageSize}
                  pageSizeOptions={[6, 12, 24, 48, 'all']}
                  itemName="pregnancy records"
                  className="mt-4"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Pregnancy Milestones Modal */}
      {selectedMilestoneRecord && (() => {
        const b = selectedMilestoneRecord;
        const cDate = new Date(b.mating_date);
        const gDays = b.gestation_days || 150;
        const tDate = new Date(b.expected_birth || cDate.getTime() + gDays * 86400000);
        const tMid = new Date();
        tMid.setHours(0, 0, 0, 0);
        const cMid = new Date(cDate);
        cMid.setHours(0, 0, 0, 0);
        const elapsed = Math.max(0, Math.floor((tMid.getTime() - cMid.getTime()) / 86400000));
        const pct = Math.min(100, Math.round((elapsed / gDays) * 100));

        const milestonesList = [
          {
            day: 35,
            title: 'Ultrasound Pregnancy Check',
            date: new Date(cDate.getTime() + 35 * 86400000),
            desc: 'Real-time ultrasound scan to detect viable heartbeat.',
          },
          {
            day: 100,
            title: 'Nutritional Energy Ramp-Up',
            date: new Date(cDate.getTime() + 100 * 86400000),
            desc: 'Increase energy concentrate to support fetal growth.',
          },
          {
            day: 120,
            title: 'CD/T Vaccine Booster',
            date: new Date(cDate.getTime() + 120 * 86400000),
            desc: 'Administer Clostridium Types C & D and Tetanus booster.',
          },
          {
            day: 135,
            title: 'Maternity Pen Setup',
            date: new Date(cDate.getTime() + 135 * 86400000),
            desc: 'Clean and bed individual stall with dry straw.',
          },
          {
            day: 145,
            title: 'Delivery Watch (Day 145–150)',
            date: new Date(cDate.getTime() + 145 * 86400000),
            desc: 'Observe nesting behavior and physical signs of delivery.',
          },
        ];

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-in fade-in">
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl w-full max-w-lg p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-stone-900 dark:text-white">
                      Pregnancy Milestones: Doe {b.female_id}
                    </h4>
                    <p className="text-[11px] text-stone-500">Sire: {b.male_id} · Gestation: {gDays} Days</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMilestoneRecord(null)}
                  className="p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Progress Summary */}
              <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700/80 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-stone-700 dark:text-stone-300">
                    Day {elapsed} of {gDays}d
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-mono">{pct}%</span>
                </div>
                <div className="w-full bg-stone-200 dark:bg-stone-700 rounded-full h-2 overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full transition-all" style={{ width: `${pct}%` }} />
                </div>
                <div className="flex justify-between text-[10.5px] font-mono text-stone-500">
                  <span>Mated: {b.mating_date}</span>
                  <span>Expected: {b.expected_birth}</span>
                </div>
              </div>

              {/* Milestones list */}
              <div className="divide-y divide-stone-100 dark:divide-stone-800 max-h-[300px] overflow-y-auto pr-1">
                {milestonesList.map((m, idx) => {
                  const isPassed = elapsed >= m.day;
                  const isCurrent = Math.abs(elapsed - m.day) <= 5;

                  return (
                    <div key={idx} className="py-2.5 flex items-start gap-3">
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-bold font-mono ${
                          isPassed
                            ? 'bg-emerald-100 text-emerald-800'
                            : isCurrent
                            ? 'bg-amber-100 text-amber-800 ring-2 ring-amber-400'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-400'
                        }`}
                      >
                        {isPassed ? <Check className="w-3 h-3 text-emerald-600" /> : m.day}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h5
                            className={`text-xs font-bold ${
                              isCurrent
                                ? 'text-amber-900 dark:text-amber-300'
                                : isPassed
                                ? 'text-stone-900 dark:text-stone-100'
                                : 'text-stone-600 dark:text-stone-400'
                            }`}
                          >
                            {m.title}
                          </h5>
                          <span className="text-[10px] font-mono text-stone-400">
                            {m.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-500 mt-0.5 leading-relaxed">{m.desc}</p>
                      </div>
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
        const cleanDamTag = (b.female_id || '').trim().toUpperCase();
        const damGoat = goats.find(g => (g.tag_number || '').toUpperCase() === cleanDamTag || g.id === b.female_id);
        const sireGoat = goats.find(g => (g.tag_number || '').toUpperCase() === (b.male_id || '').trim().toUpperCase() || g.id === b.male_id);
        const bKidTags = b.kid_tags || [];
        const bRegKids = b.registered_kids || [];

        const associatedKids: Array<{
          tag: string;
          name?: string;
          gender?: string;
          weight?: string | number;
          breed?: string;
          notes?: string;
        }> = [];

        const seenTags = new Set<string>();

        bRegKids.forEach(rk => {
          const t = (rk.tag || '').trim().toUpperCase();
          if (t && !seenTags.has(t)) {
            seenTags.add(t);
            associatedKids.push({
              tag: rk.tag,
              name: rk.name,
              gender: rk.gender,
              weight: rk.birthWeight,
              breed: rk.breed || b.breed,
              notes: rk.notes,
            });
          }
        });

        bKidTags.forEach(kt => {
          const t = (kt || '').trim().toUpperCase();
          if (t && !seenTags.has(t)) {
            seenTags.add(t);
            const nurseryKid = kidGrowthRecords.find(k => (k.kid_tag || '').toUpperCase() === t);
            const goatKid = goats.find(g => (g.tag_number || '').toUpperCase() === t);
            associatedKids.push({
              tag: kt,
              name: nurseryKid?.kid_name || goatKid?.name,
              gender: nurseryKid?.gender || goatKid?.gender,
              weight: nurseryKid?.birth_weight_kg || goatKid?.weight_kg,
              breed: nurseryKid?.breed || goatKid?.breed || b.breed,
              notes: nurseryKid?.notes,
            });
          }
        });

        if (associatedKids.length === 0) {
          kidGrowthRecords.forEach(k => {
            if (k.dam_tag && k.dam_tag.trim().toUpperCase() === cleanDamTag) {
              if ((b.actual_birth_date && k.dob === b.actual_birth_date) || (b.delivered_date && k.dob === b.delivered_date)) {
                const t = (k.kid_tag || '').trim().toUpperCase();
                if (t && !seenTags.has(t)) {
                  seenTags.add(t);
                  associatedKids.push({
                    tag: k.kid_tag,
                    name: k.kid_name,
                    gender: k.gender,
                    weight: k.birth_weight_kg,
                    breed: k.breed || b.breed,
                    notes: k.notes,
                  });
                }
              }
            }
          });
        }

        if (associatedKids.length === 0) {
          goats.forEach(g => {
            const isDam = (g.dam_tag && g.dam_tag.trim().toUpperCase() === cleanDamTag) ||
                          ((g as any).dam_id && (g as any).dam_id.trim().toUpperCase() === cleanDamTag);
            if (isDam && ((b.actual_birth_date && g.dob === b.actual_birth_date) || (b.delivered_date && g.dob === b.delivered_date))) {
              const t = (g.tag_number || '').trim().toUpperCase();
              if (t && !seenTags.has(t)) {
                seenTags.add(t);
                associatedKids.push({
                  tag: g.tag_number,
                  name: g.name,
                  gender: g.gender,
                  weight: g.weight_kg,
                  breed: g.breed || b.breed,
                });
              }
            }
          });
        }

        return (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white dark:bg-stone-900 w-full max-w-xl rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xl p-6 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                    <Baby className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-stone-900 dark:text-white">
                      Kidding Delivery &amp; Newborn Records
                    </h3>
                    <p className="text-xs text-stone-500">
                      Dam {b.female_id} × Sire {b.male_id}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDeliveredRecord(null)}
                  className="p-1 rounded-lg text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Delivery Meta Details */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-700">
                  <span className="text-stone-500 text-[10px] uppercase font-bold tracking-wider">Birth Date</span>
                  <div className="font-mono font-bold text-sm text-stone-900 dark:text-white mt-0.5">
                    {b.actual_birth_date || b.delivered_date || '—'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-700">
                  <span className="text-stone-500 text-[10px] uppercase font-bold tracking-wider">Gestation Duration</span>
                  <div className="font-mono font-bold text-sm text-stone-900 dark:text-white mt-0.5">
                    {b.gestation_days || 150} days
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 col-span-2 sm:col-span-1">
                  <span className="text-emerald-800 dark:text-emerald-300 text-[10px] uppercase font-bold tracking-wider">Kids Delivered</span>
                  <div className="font-mono font-bold text-sm text-emerald-900 dark:text-emerald-200 mt-0.5">
                    {associatedKids.length > 0 ? associatedKids.length : (b.kids_born || 1)} Head
                  </div>
                </div>
              </div>

              {/* Registered Kids List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-stone-800 dark:text-stone-200 uppercase tracking-wider text-[11px]">
                    Kids Recorded in Nursery Registry ({associatedKids.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDeliveredRecord(null);
                      onNavigate?.('records', 'kids');
                    }}
                    className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                  >
                    Open Kids Registry →
                  </button>
                </div>

                {associatedKids.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto">
                    {associatedKids.map((kid, idx) => (
                      <div
                        key={`modal-kid-${kid.tag}-${idx}`}
                        className="p-3 rounded-xl bg-white dark:bg-stone-850 border border-emerald-200/80 dark:border-emerald-800/60 shadow-2xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-sm text-emerald-800 dark:text-emerald-300">
                            {kid.tag}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            kid.gender === 'Male'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          }`}>
                            {kid.gender === 'Male' ? '♂ Buck Kid' : '♀ Doe Kid'}
                          </span>
                        </div>
                        {kid.name && (
                          <div className="text-xs text-stone-700 dark:text-stone-300 font-medium">
                            Name: {kid.name}
                          </div>
                        )}
                        <div className="text-[11px] text-stone-500 flex items-center justify-between pt-0.5">
                          <span>Breed: {kid.breed || b.breed || 'Caprine'}</span>
                          {kid.weight && <span className="font-mono font-semibold">{kid.weight} kg</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-xs text-stone-500 text-center">
                    No kid tags explicitly bound. Kids are tracked in the Kids Nursery registry.
                  </div>
                )}
              </div>

              {b.notes && (
                <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200/80 dark:border-stone-700/60 text-xs text-stone-600 dark:text-stone-400">
                  <span className="font-bold text-stone-700 dark:text-stone-300 block mb-0.5">Kidding Notes:</span>
                  {b.notes}
                </div>
              )}

              <div className="pt-2 flex items-center justify-between gap-3 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDeliveredRecord(null);
                    onNavigate?.('records', 'kids');
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  View in Kids Nursery
                </button>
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
          showToast(`Birth confirmed for ${damTag}. Dam status is now Active.`, 'success');
        }}
      />
    </div>
  );
};
